"""Edit two-styles.html: four lighter colours for the carbon style's white keys."""
import pathlib

PAGE = pathlib.Path(__file__).resolve().parent.parent / "two-styles.html"
s = PAGE.read_text(encoding="utf8")


def swap(old, new):
    global s
    assert s.count(old) == 1, (s.count(old), old[:90])
    s = s.replace(old, new)


def between(start, end, new):
    global s
    i = s.index(start)
    j = s.index(end, i)
    s = s[:i] + new + s[j:]


between(".t1 .k.w{border-radius", ".t1 .k.b{border-radius", """.t1 .k.w{border-radius:4px 4px 11px 11px;background:linear-gradient(color-mix(in srgb,var(--wk),#000 7%),var(--wk));box-shadow:inset 0 -13px 0 color-mix(in srgb,var(--wk),#000 30%),inset 0 -15px 2px color-mix(in srgb,var(--wk),#fff 55%),inset 2px 0 3px color-mix(in srgb,var(--wk),#fff 45%),inset -2px 0 3px color-mix(in srgb,var(--wk),#000 20%);color:#1b1b1a;padding-bottom:26px}
""")
between(".t1 .k.r{background:#fff", ".t2 .k", "@@") if False else None
between(".t1 .k.r{background:#fff", ".ph .t1 .ib{width:38px", """.t1 .k.w.r{background:linear-gradient(#17191a,#050606);color:#fff;z-index:1;box-shadow:inset 0 -13px 0 #2c2f31,inset 0 -14.5px 0 #6a7176,0 0 0 2.5px #fff,0 6px 18px 3px rgba(0,0,0,.6)}
.t1 .k.b.r{background:#fff;color:#000;z-index:3;padding-bottom:17px;box-shadow:inset 0 -11px 0 #cfd3d5,0 0 0 3.5px #000,0 7px 16px 3px rgba(0,0,0,.5)}
.t1 .k.w.l{--m:#0b0c0d;--ml:#fff;--mg:0 0 0 2px #fff,0 5px 14px rgba(0,0,0,.5)}
.t1 .k.b.l{--m:#fff;--ml:#000;--mg:0 2px 8px rgba(0,0,0,.55)}
.t1 .k.ok,.t1 .k.bad{transform:translateY(5px);background:color-mix(in srgb,var(--wk),#000 30%);box-shadow:inset 0 9px 13px rgba(0,0,0,.45),inset 0 -3px 0 color-mix(in srgb,var(--wk),#000 55%)}
.t1 .k.ok em{background:#000;color:#fff}.t1 .k.bad em{background:#fff;color:#000}
.cols{display:grid;grid-template-columns:repeat(4,1fr);gap:22px;margin-bottom:38px}
.cols button{text-align:left;padding:14px;border-radius:16px;box-shadow:inset 0 0 0 1px #4a4f53}
.cols button[aria-pressed=true]{box-shadow:inset 0 0 0 3px #fff}
.cols .kb{display:block;height:138px;background:#08090a;overflow:hidden;border-radius:4px}
.cols .k.w{padding-bottom:20px;font-size:18px}.cols .k.b.r{font-size:14px;padding-bottom:14px}
.cols b{display:block;margin-top:12px;font-size:19px;line-height:1.4}.cols small{color:#b9c0c5;font-size:14px}
@media(max-width:900px){.cols{grid-template-columns:1fr 1fr;gap:12px}.cols button{padding:9px}}
""")
swap("#t1{background:#232527;", "body{--wk:#c1bfb9}\n#t1{background:#232527;")

swap("const SV=", """const COL=[['浅纸灰','#c1bfb9','比上一版亮，最接近纸灰'],['燕麦','#d0c9ba','偏暖偏黄，像旧书页'],['雾灰','#c6ccd0','偏冷，和碳黑最统一'],['宣纸白','#e2dfd8','最白，仍带一点纸色']];
const mini=c=>{let o='';for(let i=0;i<7;i++){const d=i===0?' l half':i===4?' r':'';o+=`<span class="k w${d}" style="left:calc(${i*100/7}% + 1.5px);width:calc(${100/7}% - 3px)"><em>${i===0?'C':i===4?'G':''}</em></span>`}[0,1,3,4,5].forEach(i=>{const d=i===5;o+=`<span class="k b${d?' r':''}" style="left:${(i+1)*100/7-4.2}%;width:8.4%"><em>${d?'A♯':''}</em></span>`});return `<span class="kb t1" style="--wk:${c}">${o}</span>`};
const cols=`<div class="cols" role="group" aria-label="白键颜色">${COL.map(([n,c,d])=>`<button data-c="${c}">${mini(c)}<b>${n}</b><small>${d}</small></button>`).join('')}</div>`;
const SV=""")
swap('</div>\n<div class="r"><div class="fit" data-w="1238"', '</div>${t===\'t1\'?cols:\'\'}\n<div class="r"><div class="fit" data-w="1238"')
swap("lh='half',mode='A'", "lh='half',wk='#c1bfb9',mode='A'")
swap("$$('[data-l]').forEach(b=>b.setAttribute", "document.body.style.setProperty('--wk',wk);$$('[data-c]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===wk));$$('[data-l]').forEach(b=>b.setAttribute")
swap("else if(b.dataset.l)lh=b.dataset.l;", "else if(b.dataset.l)lh=b.dataset.l;else if(b.dataset.c)wk=b.dataset.c;")
swap("白键是柔和的纸灰，只有该按的键发白光。右手亮整块键，左手的样式可以在页面顶部切换。", "白键有四种颜色，点下面的琴键就能整套换上。该按的键会反色：白键变黑，黑键变白。")

PAGE.write_text(s, encoding="utf8")
print("updated", PAGE.name)
