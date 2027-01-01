# 看 Attune 的打包进度（GitHub Actions），打完再等 AltStore 源更新。
# 用法：powershell -ExecutionPolicy Bypass -File .\tools\watch-ci.ps1   （不填 -RunId 就看最新一次打包）
param([string]$RunId = "")

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$OutputEncoding = [Text.Encoding]::UTF8
Set-Location (Split-Path -Parent $PSScriptRoot)

# 本机开着 Clash（7891）就走它，直连 GitHub 时好时坏
if (-not $env:HTTPS_PROXY) {
    $c = New-Object Net.Sockets.TcpClient
    try { if ($c.ConnectAsync("127.0.0.1", 7891).Wait(500)) { $env:HTTPS_PROXY = "http://127.0.0.1:7891" } } catch { } finally { $c.Dispose() }
}

$esc = [char]27
$source = "https://raw.githubusercontent.com/fatassasin/Attune/main/altstore.json"

# 中文和全角标点占两格；超出窗口宽度会折行，同一行就刷新不了
function Cells([string]$text) { $n = 0; foreach ($ch in $text.ToCharArray()) { $n += if ([int]$ch -ge 0x2E80) { 2 } else { 1 } }; $n }
function Fit([string]$text, [int]$max) {
    while ($text -and (Cells $text) -gt $max) { $text = $text.Substring(0, $text.Length - 1) }
    $text
}

function Bar([double]$pct, [string]$tail, [string]$color = "Green") {
    # 1.0 和 0.0 不能写成 1 和 0：PowerShell 会按整数算，小数全变成 0
    $pct = [Math]::Max(0.0, [Math]::Min(1.0, $pct))
    $room = [Console]::WindowWidth - 5
    $width = [Math]::Max(10, [Math]::Min(30, $room - (Cells $tail)))
    $done = [int][Math]::Round($pct * $width)
    Write-Host "$esc[2K`r  " -NoNewline
    Write-Host ("█" * $done) -NoNewline -ForegroundColor $color
    Write-Host ("─" * ($width - $done)) -NoNewline -ForegroundColor DarkGray
    Write-Host ("  " + (Fit $tail ($room - $width))) -NoNewline
}

function Fmt([TimeSpan]$t) { "{0}:{1:00}" -f [int][Math]::Floor($t.TotalMinutes), $t.Seconds }
function Utc($t) { ([DateTime]$t).ToUniversalTime() }

function Line([string]$text) { Write-Host ("$esc[2K`r" + (Fit $text ([Console]::WindowWidth - 1))) -NoNewline }

function GhRetry([string[]]$ghArgs) {
    for ($i = 1; $i -le 20; $i++) {
        try {
            $out = & gh.exe @ghArgs 2>$null
            if ($LASTEXITCODE -eq 0 -and $out) { return ($out | Out-String) }
        } catch { }
        Line "  连不上 GitHub，过几秒再试（第 $i 次）"
        Start-Sleep -Seconds 5
    }
    Write-Host ""
    Write-Host "  一直连不上 GitHub：看看网络或代理，再重新运行这个脚本。" -ForegroundColor Red
    exit 1
}

function StepName([string]$name) {
    if ($name -eq "Set up job") { return "准备 Mac" }
    if ($name -like "*checkout*") { return "下载代码" }
    if ($name -like "*upload-artifact*") { return "上传文件" }
    return $name
}

if (-not $RunId) {
    $RunId = (GhRetry @("run", "list", "--workflow", "build.yml", "--limit", "1", "--json", "databaseId", "--jq", ".[0].databaseId")).Trim()
}
$info = GhRetry @("run", "view", $RunId, "--json", "number,displayTitle,createdAt") | ConvertFrom-Json
$created = Utc $info.createdAt

# 上一次成功打包用的时间，当作这次的预计时间
$expected = [TimeSpan]::FromMinutes(13)
$prev = @((GhRetry @("run", "list", "--workflow", "build.yml", "--status", "success", "--limit", "5", "--json", "databaseId,startedAt,updatedAt") | ConvertFrom-Json) | ForEach-Object { $_ } | Where-Object { "$($_.databaseId)" -ne $RunId })
if ($prev.Count) { $expected = (Utc $prev[0].updatedAt) - (Utc $prev[0].startedAt) }

Write-Host ""
Write-Host "  Attune 第 $($info.number) 次打包" -ForegroundColor Cyan
Write-Host ("  " + $info.displayTitle) -ForegroundColor DarkGray
Write-Host ("  预计 " + (Fmt $expected) + "（按上一次的时间算）")
Write-Host ""

# ── 第一段：GitHub 上打包 ──
while ($true) {
    $run = GhRetry @("run", "view", $RunId, "--json", "status,conclusion,updatedAt,jobs") | ConvertFrom-Json
    $steps = @($run.jobs | ForEach-Object { $_.steps } | Where-Object { $_ -and $_.name -notlike "Post *" -and $_.name -ne "Complete job" })
    $begun = @($steps | Where-Object { $_.status -in @("completed", "in_progress") })
    $doneSteps = @($steps | Where-Object { $_.status -eq "completed" }).Count

    if ($run.status -eq "completed") {
        $from = if ($begun.Count) { Utc $begun[0].startedAt } else { $created }
        $elapsed = (Utc $run.updatedAt) - $from
        break
    }
    if (-not $begun.Count) {
        Bar 0 ("排队中，等 GitHub 分一台 Mac  已等 " + (Fmt ([DateTime]::UtcNow - $created))) "Yellow"
        Start-Sleep -Seconds 5
        continue
    }

    $elapsed = [DateTime]::UtcNow - (Utc $begun[0].startedAt)
    $now = $steps | Where-Object { $_.status -eq "in_progress" } | Select-Object -First 1
    $current = if ($now) { StepName $now.name } else { "收尾中" }
    # 各步长短差很多，所以按时间估算；没打完最多显示 99%
    $pct = [Math]::Min(0.99, $elapsed.TotalSeconds / [Math]::Max(1, $expected.TotalSeconds))
    Bar $pct (("{0,3:0}%" -f ($pct * 100)) + "  " + (Fmt $elapsed) + "  $doneSteps/$($steps.Count) $current")
    Start-Sleep -Seconds 3
}

if ($run.conclusion -ne "success") {
    $bad = $steps | Where-Object { $_.conclusion -eq "failure" } | Select-Object -First 1
    $where = if ($bad) { "停在：" + (StepName $bad.name) } else { $run.conclusion }
    Bar 1 ("没打成  " + (Fmt $elapsed) + "  $where") "Red"
    Write-Host ""
    Write-Host ""
    Write-Host "  告诉 Claude 一声，它会去看原因。" -ForegroundColor Red
    exit 1
}
Bar 1 ("100%  " + (Fmt $elapsed) + "  打包完成")
Write-Host ""
Write-Host ""

# ── 第二段：等 AltStore 源更新（GitHub 的文件缓存最多晚 5 分钟左右）──
$latest = (GhRetry @("api", "repos/fatassasin/Attune/contents/altstore.json", "-H", "Accept: application/vnd.github.raw") | ConvertFrom-Json).apps[0].versions[0]
$name = "$($latest.version)（$($latest.buildVersion)）"
if ((Utc $latest.date) -lt $created) {
    Write-Host "  版本号没变，AltStore 里还是 $name。" -ForegroundColor Yellow
    exit 0
}
$waitStart = [DateTime]::UtcNow
$ready = $false
while (([DateTime]::UtcNow - $waitStart).TotalMinutes -lt 10) {
    try {
        $seen = (& curl.exe -sfL --max-time 15 $source 2>$null | Out-String | ConvertFrom-Json).apps[0].versions[0]
        if ($seen.version -eq $latest.version -and $seen.buildVersion -eq $latest.buildVersion) { $ready = $true; break }
    } catch { }
    Line ("  等 AltStore 源更新  " + (Fmt ([DateTime]::UtcNow - $waitStart)))
    Start-Sleep -Seconds 10
}
if ($ready) {
    Line "  AltStore 源已有 $name"
    Write-Host ""
    Write-Host "  打开 AltStore 就能安装或更新 Attune。" -ForegroundColor Green
} else {
    Line "  已经发布，但源 10 分钟还没刷新"
    Write-Host ""
    Write-Host "  过一会儿在 AltStore 里下拉刷新。"
}
