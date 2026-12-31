"""Edit two-styles.html: paper-grey carbon keys, darker glass black keys, three left-hand marks."""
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


between(".t1 .k.w{border-radius", ".ph .t1 .ib{width:38px", """.t1 .k.w{border-radius:4px 4px 11px 11px;background:linear-gradient(#a19f99,#aba9a3);box-shadow:inset 0 -13px 0 #75736e,inset 0 -15px 2px #c3c1bb,inset 2px 0 3px #bdbbb5,inset -2px 0 3px #85837e;color:#1b1b1a;padding-bottom:26px}
.t1 .k.b{border-radius:2px 2px 8px 8px;background:linear-gradient(95deg,#2b2e30,#0b0c0d 34%,#101213);box-shadow:inset 0 -11px 0 #020202,inset 0 -12.5px 0 #6a7176,inset 1.5px 0 1px #50565a,6px 8px 9px rgba(0,0,0,.5);color:#fff}
.ph .t1 .k.w{padding-bottom:19px}
.t1 .k.r{background:#fff;color:#000;box-shadow:inset 0 -13px 0 #c9cccd,0 0 0 1.5px #fff,0 0 28px 5px rgba(255,255,255,.75)}
.t1 .k.w.r{z-index:1}.t1 .k.b.r{z-index:3;padding-bottom:17px}
.t1 .k.l{--m:#fff;--ml:#000;--mg:0 0 20px 3px rgba(255,255,255,.7),0 2px 7px rgba(0,0,0,.55)}
.t1 .k.ok,.t1 .k.bad{transform:translateY(5px);background:#7e7c77;box-shadow:inset 0 9px 13px rgba(0,0,0,.55),inset 0 -3px 0 #4d4b48}
.t1 .k.ok em{background:#fff;color:#000}.t1 .k.bad em{background:#000;color:#fff}
""")

between(".t2 .k.b{border-radius", ".ph .t2 .con{", """.t2 .k.b{border-radius:0 0 10px 10px;background:linear-gradient(100deg,rgba(62,68,73,.94),rgba(22,25,28,.94) 40%,rgba(30,34,37,.94));box-shadow:inset 1.5px 0 1px rgba(255,255,255,.5),inset -1px 0 1px rgba(255,255,255,.22),inset 0 -9px 9px -6px rgba(255,255,255,.55),0 6px 12px rgba(30,36,40,.4);color:#fff}
.t2 .k.w.r{background:#000;color:#fff;box-shadow:0 0 0 2.5px #fff,inset 0 -12px 12px -7px rgba(255,255,255,.55),0 8px 22px 3px rgba(0,0,0,.5);z-index:1}
.t2 .k.b.r{background:#fff;color:#000;z-index:3;box-shadow:0 0 0 3.5px #000,0 8px 18px 4px rgba(0,0,0,.45)}
.t2 .k.w.l{--m:#000;--ml:#fff;--mg:0 0 0 2px #fff,0 5px 14px rgba(0,0,0,.45)}
.t2 .k.b.l{--m:#fff;--ml:#000;--mg:0 2px 8px rgba(0,0,0,.5)}
.t2 .k.ok,.t2 .k.bad{transform:scale(.965);transform-origin:50% 0;background:rgba(120,130,137,.62)}
.t2 .k.ok em{background:#000;color:#fff}.t2 .k.bad em{background:#fff;color:#000}
/* left hand: three marks, all drawn over the resting key */
.k.l::after{content:"";position:absolute}
.k.l em{color:var(--ml)}
.k.w.l{z-index:1}.k.b.l{z-index:3}
.k.half::after{left:0;right:0;bottom:0;height:37%;background:var(--m);border-radius:9px 9px 11px 11px;box-shadow:var(--mg)}
.k.b.half::after{height:52%;border-radius:7px}
.k.dot::after{left:50%;bottom:9px;width:min(calc(100% - 5px),38px);aspect-ratio:1;transform:translateX(-50%);border-radius:50%;background:var(--m);box-shadow:var(--mg)}
.k.b.dot::after{bottom:6px;width:calc(100% - 3px);aspect-ratio:auto;height:44px;border-radius:99px}
.scr .k.w.l.dot,.demo .k.w.l.dot{padding-bottom:16px}.scr .k.b.l.dot,.demo .k.b.l.dot{padding-bottom:12px}
.ph .k.w.dot::after{bottom:5px;width:min(calc(100% - 6px),34px)}.ph .scr .k.w.l.dot{padding-bottom:11px}
.ph .k.b.dot::after{height:38px;bottom:4px}.ph .scr .k.b.l.dot{padding-bottom:8px}
.k.ring::after{inset:2px;border:5px solid var(--m);border-radius:5px 5px 11px 11px;box-shadow:0 0 14px 1px var(--m)}
.k.ring em{color:inherit}
.k.ok em,.k.bad em{border-radius:50%;width:32px;height:32px;line-height:32px;text-align:center;font-size:18px}
.k.b.ok em,.k.b.bad em{width:22px;height:22px;line-height:22px;font-size:13px}
.ph .k.w.ok em,.ph .k.w.bad em{width:28px;height:28px;line-height:28px;font-size:16px}
""")
swap(".k.b.r em,.k.b.l em,.k.b.ok em{", ".k.b.r em,.k.b.l em{")

# picker in the top bar, samples under each style
swap('<button id="auto"', '<div class="pick" role="group" aria-label="左手该按的样式"><span>左手样式</span><button data-l="half">半键</button><button data-l="dot">圆点</button><button data-l="ring">描边</button></div><button id="auto"')
swap(".top button{margin-left:auto;", ".top #auto{")
swap(".top a:hover", ".pick{margin-left:auto;display:flex;align-items:center;gap:6px}.pick span{white-space:nowrap;margin-right:4px}\n.pick button{min-height:40px;padding:0 14px;border-radius:6px;white-space:nowrap;font-weight:600}.pick button[aria-pressed=true]{box-shadow:inset 0 0 0 2px #000}\n.top a:hover")
between("<h3>琴键的几种状态</h3>", "</div></div></div></div></section>`", """<h3>左手该按，三种样式</h3><div class="demo ${t}" style="background:none">${[['half','半键'],['dot','圆点'],['ring','描边']].map(([c,l])=>`<div class="pair"><span class="k w l ${c}"><em>C</em></span><span class="k b l ${c}"><em>B♭</em></span><p>${l}</p></div>`).join('')}</div>
<h3 class="h2nd">其他状态</h3><div class="demo ${t}" style="background:none">${[['w','白键',''],['b','黑键',''],['w r','右手白键','E'],['b r','右手黑键','F♯'],['w ok','按对了','✓'],['w bad','按错了','✕']].map(([c,l,x])=>`<div><span class="k ${c}"><em>${x}</em></span>${l}</div>`).join('')}""")
swap(".demo{align-items:flex-end}", ".demo{align-items:flex-end}\n.demo .pair{display:grid;grid-template-columns:auto auto;gap:0 7px;align-items:start;margin-right:16px}.demo .pair p{grid-column:1/3}.note .h2nd{margin-top:22px}")

swap("auto=false,hold=0,mode='A'", "auto=false,hold=0,lh='half',mode='A'")
swap("c+=hits.has(p)?' ok':' '+n.h;", "c+=hits.has(p)?' ok':n.h==='l'?' l '+lh:' r';")
swap("$$('[data-h]').forEach", "$$('[data-l]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===lh));$$('[data-h]').forEach")
swap("if(b.dataset.m)mode=b.dataset.m;", "if(b.dataset.m)mode=b.dataset.m;else if(b.dataset.l)lh=b.dataset.l;")

# falling notes and duration bars follow the chosen mark
between("function slab(", "function big(s)", """function slab(x,k,X,Y,w,h,hd,r=TH[k].r){if(h<=0||w<=0)return;const on=k==='t1',ink=on?'#fff':'#08090a';
 const solid=(X,Y,w,h,r)=>{r=Math.min(r,w/2,h/2);x.beginPath();x.roundRect(X,Y,w,h,r);x.shadowColor=on?'#0c0d0e':'rgba(20,26,30,.3)';x.shadowBlur=18;x.shadowOffsetX=on?7:0;x.shadowOffsetY=8;if(on){const g=x.createLinearGradient(X,Y,X+w,Y+h);g.addColorStop(0,'#fff');g.addColorStop(1,'#cfd4d7');x.fillStyle=g}else x.fillStyle=ink;x.fill();noSh(x)};
 if(hd==='r')return solid(X,Y,w,h,r);
 if(lh==='ring'){r=Math.min(r,w/2,h/2);x.beginPath();x.roundRect(X+1.5,Y+1.5,Math.max(1,w-3),Math.max(1,h-3),r);x.fillStyle=on?'#33373a':'rgba(255,255,255,.7)';x.fill();x.strokeStyle=ink;x.lineWidth=h<20?2:3.5;x.stroke();return}
 if(h<20)return solid(X,Y+h/2-2.5,w,5,3);
 const head=Math.min(h,lh==='dot'?w:w*1.1);if(h>head)solid(X+w/2-3,Y,6,h-head+4,3);solid(X,Y+h-head,w,head,lh==='dot'?w:r)}
""")
between("if(c.h==='l'){x.fillStyle='#fff';x.beginPath()", "x.font=`800 ${fs}px", "")
swap("const cy=y1-(P?12:9);", "const nh=y1-y0,cy=c.h==='l'&&lh!=='ring'?y1-Math.min(nh,lh==='dot'?nw:nw*1.1)/2+fs*.36:y1-(P?12:9);")
swap("x.fillStyle=k==='t1'?'#000':(c.h==='r'?'#fff':'#000');", "x.fillStyle=(c.h==='l'&&lh==='ring')!==(k==='t1')?'#000':'#fff';")
swap("if(ri){x.lineJoin", "if(ri&&lh==='ring'){x.lineJoin")

swap("底板是碳黑，黑键纯黑，白键是中灰，该按的键才发白光。右手整块亮白，左手是黑白斜纹。", "底板是碳黑，黑键纯黑，白键是柔和的纸灰，只有该按的键发白光。右手亮整块键，左手的样式可以在页面顶部切换。")
swap("左手同样是黑白斜纹，换风格不用重新认。", "该按的键会反色：白键变黑，黑键变白。")

PAGE.write_text(s, encoding="utf8")
print("updated", PAGE.name)
