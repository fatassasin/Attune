# Attune

听钢琴声、在屏幕琴键上显示该按哪个键的 iOS App（iPad Pro 和 iPhone）。

- `web/`：界面、听琴识别、MIDI 解析。`ear.js` 听琴，`song.js` 读曲子，`paint.js` 画三种学习形式，`learn.js` 排“认白键”练习的复习时间，`piano.js` 合成 App 的三种琴声，`app.js` 是界面和练习流程。
- `ios/`：Swift 外壳，负责麦克风、发声、选文件、存档、横竖屏。`project.yml` 由 XcodeGen 生成工程。
- `.github/workflows/build.yml`：在云端 Mac 上打包出没签名的 `Attune.ipa`，用 AltStore 或 iloader 签名安装。改了 `ios/project.yml` 里的版本号再上传，就会自动发布新版并更新 AltStore 源。
- `altstore.json`：AltStore 源，由打包流程生成，不要手改。`store/` 是图标、截图和更新说明。
- `tools/watch-ci.ps1`：在终端里看云端打包的进度条，`powershell -ExecutionPolicy Bypass -File .\tools\watch-ci.ps1`。
- `tools/device.py`：从连着电脑的 iPad / iPhone 里读 Attune 的调试记录，`python tools/device.py pull` 存到 `build/takes/`。`node tools/take.js` 把录音、该按的键和屏幕显示的键对在一起，再用现在的 `ear.js` 重听一遍。
- `tools/make-piano.js`：打包时在 Mac 上把 `piano.js` 的琴声存成小文件放进 App。
- `tests/`：`node tests/ear.test.js`（听琴准确率，用 Windows 自带的钢琴采样，只能在 Windows 上跑）、`node tests/song.test.js`（MIDI）、`node tests/learn.test.js`（复习安排）、`tests/app.check.js`（在浏览器里检查界面流程）、`tests/shots.html`（多设备拼版）。
- `two-styles.html`：定稿的界面设计。

用 AltStore 安装：在 AltStore 的 Sources 里添加 `https://raw.githubusercontent.com/fatassasin/Attune/main/altstore.json` 。

在电脑上试：在本文件夹运行 `python -m http.server 8767`，用 Chrome 打开 http://localhost:8767/web/index.html 。
