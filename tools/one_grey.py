"""Edit two-styles.html: settle the carbon white keys on one cool grey and drop the colour picker."""
import pathlib

PAGE = pathlib.Path(__file__).resolve().parent.parent / "two-styles.html"
GREY = "#b2b7ba"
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


swap("body{--wk:#c1bfb9}", "body{--wk:%s}" % GREY)
between(".cols{display:grid", ".ph .t1 .ib{width:38px", "")
between("const COL=", "const SV=", "")
swap("${t==='t1'?cols:''}", "")
swap("lh='half',wk='#c1bfb9',", "lh='half',")
between("document.body.style.setProperty('--wk',wk);", "$$('[data-l]').forEach(b=>b.setAttribute", "")
swap("else if(b.dataset.c)wk=b.dataset.c;", "")
swap("白键有四种颜色，点下面的琴键就能整套换上。", "白键是偏冷的雾灰。")

PAGE.write_text(s, encoding="utf8")
print("updated", PAGE.name)
