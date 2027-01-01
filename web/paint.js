/* Draws the three ways of learning: rolling letters (A), falling notes (B) and the score (C).
   `v` is the view: {x,w,h,ins,P,k,keys,sl,sr}; `st` the practice state: {sc,t,gi,hand,speed}. */
(function (root) {
'use strict';
const HAND = { r: '#fff', l: '#b0b4b7' }, INK = { t1: { r: '#fff', l: '#b0b4b7' }, t2: { r: '#08090a', l: '#687076' } };
const TH = { t1: { fg: '#eef0f1', line: 'rgba(255,255,255,.13)', r: 8 }, t2: { fg: '#08090a', line: 'rgba(0,0,0,.14)', r: 12 } };
const SANS = '"SF Pro Display",-apple-system,"PingFang SC","Segoe UI","Noto Sans SC",sans-serif', MUS = '"Apple Symbols","Segoe UI Symbol","Noto Music",serif', SER = 'ui-serif,"Times New Roman",serif';
const still = matchMedia('(prefers-reduced-motion:reduce)'), near = (a, b) => Math.abs(a - b) < 1e-3, mix = (a, b, q) => a + (b - a) * q;
let st = null;
const mine = h => st.hand === 'b' || h === st.hand, due = () => st.sc.groups[st.gi], passed = c => !due() || c.s < due().s - 1e-4, lead = c => due() && c.s > due().s - 1e-3 && c.s < due().e + 1e-3;
const names = c => c.names || (c.names = c.n.map(p => Song.spell(p, st.sc.key).name)), wide = c => c.wide || (c.wide = names(c).reduce((a, n) => a + (n.length > 1 ? 1.5 : 1), 0) * (c.n.length > 1 ? 0.95 : 1));

function box(x, X, Y, w, h, r, c) { x.beginPath(); x.roundRect(X, Y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); x.fillStyle = c; x.fill(); }
function type(x, str, X, Y, size, col) { x.font = `800 ${size}px ${SANS}`; x.textAlign = 'center'; x.fillStyle = col; x.fillText(str, X, Y + x.measureText('E').actualBoundingBoxAscent / 2); }
function from(list, s) { let lo = 0, hi = list.length; while (lo < hi) { const m = lo + hi >> 1; if (list[m].s < s) lo = m + 1; else hi = m; } return lo; }

/* ---------- 瀑布 ---------- */
const fallScale = v => (v.P ? 88 : 50) * Math.max(1, Math.min(3, 0.5 / st.sc.tight));
function slab(x, k, X, Y, w, h, hd) { if (h <= 0 || w <= 0) return; const on = k === 't1', r = Math.min(TH[k].r, w / 2, h / 2); x.beginPath(); x.roundRect(X, Y, w, h, r); x.shadowColor = on ? '#0c0d0e' : 'rgba(20,26,30,.42)'; x.shadowBlur = on ? 18 : 12; x.shadowOffsetX = on ? 7 : 0; x.shadowOffsetY = on ? 8 : 4; x.fillStyle = HAND[hd]; x.fill(); x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetX = x.shadowOffsetY = 0; }
function fall(v) {
  const { x, w, h, P, k } = v, { sc, t } = st, ppb = fallScale(v), Y = b => h - (b - t) * ppb, far = t + h / ppb;
  for (let i = Song.barAt(sc, Math.max(0, t)); i < sc.bars.length; i++) { const y = Y(sc.bars[i].s); if (y < 0) break; if (y < h - 4) { x.fillStyle = TH[k].line; x.fillRect(0, y, w, 1.5); } }
  sc.longest = sc.longest || Math.max(...sc.notes.map(n => n.d));
  for (let i = from(sc.notes, t - sc.longest - 0.5); i < sc.notes.length && sc.notes[i].s < far; i++) {
    const n = sc.notes[i], o = v.keys.get(n.p), y1 = Y(n.s) - 5, y0 = Math.min(Y(n.s + n.d) + 3, y1 - 6); if (y1 < 0 || y0 >= h || !o) continue;
    const nw = Math.min(o.w * 0.8, P ? 36 : 40), fs = Math.min(P ? 18 : 16, nw * (n.name.length > 1 ? 0.52 : 0.72)); x.globalAlpha = mine(n.h) ? 1 : 0.3; slab(x, k, o.x - nw / 2, y0, nw, y1 - y0, n.h);
    if (n.s >= t - 0.02 && y1 - y0 > fs + 5) { x.font = `800 ${fs}px ${SANS}`; x.textAlign = 'center'; x.fillStyle = '#111314'; x.fillText(n.name, o.x, y1 - Math.min(P ? 12 : 10, (y1 - y0 - fs * 0.72) / 2)); }
  }
  x.globalAlpha = 1;
}

/* ---------- 大字: letters roll past a fixed point ---------- */
/* spread the letters until neighbours no longer touch, ignoring the few densest spots */
function rollScale() { const sc = st.sc; if (!sc.roll) { const a = ['r', 'l'].flatMap(h => sc.chords[h].slice(0, -1).map(c => 0.62 * Math.min(2.7, wide(c)) / c.next)).sort((x, y) => x - y); sc.roll = Math.max(1, Math.min(8, a[Math.floor(a.length * 0.93)] || 1)); } return sc.roll; }
function fade(v, L, R) { const { x, w, h } = v; x.globalCompositeOperation = 'destination-out'; [[0, L, 1, 0], [w - R, w, 0, 1]].forEach(([a, b, p, q]) => { const g = x.createLinearGradient(a, 0, b, 0); g.addColorStop(0, `rgba(0,0,0,${p})`); g.addColorStop(1, `rgba(0,0,0,${q})`); x.fillStyle = g; x.fillRect(a, 0, b - a, h); }); x.globalCompositeOperation = 'source-over'; }
function big(v) {
  const { x, w, P, k } = v, { sc, t } = st, H = Math.min(v.h - v.ins, w * 0.62), top = v.ins + (v.h - v.ins - H) / 2, xc = w * 0.4, F = H * 0.5, rest = H * 0.3, K = rollScale(), pin = P ? 150 : v.sl + 92, L0 = P ? 110 : v.sl + 46, at = b => { const d = (b - t) * K, a = Math.abs(d); return xc + Math.sign(d) * (a < 1 ? a * F : F + (a - 1) * rest); };
  x.globalAlpha = 0.5; [top + (P ? 14 : 8), top + H - (P ? 24 : 16)].forEach(y => box(x, xc - 1.5, y, 3, P ? 12 : 8, 1.5, TH[k].fg));
  [['r', H * 0.56, H * 0.21, 0.33], ['l', H * 0.27, H * 0.15, 0.77]].forEach(([hd, B, sm, yy]) => {
    const al = mine(hd) ? 1 : 0.3, cy = top + H * yy, by = cy + B * 0.37 + H * 0.045, bh = P ? 8 : 5, cs = sc.chords[hd]; let edge = -1e9;
    for (let i = Math.max(0, from(cs, t - 1) - 6); i < cs.length; i++) {
      const c = cs[i], d = (c.s - t) * K, len = Math.min(c.d, c.next), end = c.s + len - t, X = at(c.s), E = at(c.s + len); if (X > w + 160) break; if (E < -40) continue;
      const nw = wide(c), squeeze = Math.min(1, 2.7 / nw), held = end > 0.02 && c.s - t <= 0.02, sz = mix(B, sm, Math.pow(Math.min(1, Math.abs(d)), 0.75)) * squeeze, half = sz * 0.36 * nw, Xp = held ? Math.max(X, pin + (hd === 'l' ? half * 0.4 : 0)) : X, out = held ? Math.min(1, end * K / 0.35) : 1;
      x.globalAlpha = al * (held ? 0.25 + 0.75 * out : d < 0 ? 0.22 : 0.5); const clear = held || Xp - half > (d > 0 ? edge : L0 - 34); if (clear) edge = Math.max(edge, Xp + half); if (clear) type(x, names(c).join(' '), Xp, cy, sz, INK[k][hd]);
      const a = Math.min(X - half, Xp - half); box(x, a, by, Math.max(4, E - sm * squeeze * 0.36 * nw - (P ? 12 : 8) - a), bh, bh / 2, INK[k][hd]);
    }
  });
  x.globalAlpha = 1; fade(v, P ? 90 : v.sl + 26, P ? 170 : 100); x.globalAlpha = 0.75; x.font = `600 ${P ? 18 : 13}px ${SANS}`; x.textAlign = 'left'; x.fillStyle = TH[k].fg; [['r', '右手', 0.33], ['l', '左手', 0.77]].forEach(([h, n, y]) => { if (sc.chords[h].length) x.fillText(n, P ? 28 : Math.max(18, v.sl), top + H * y + (P ? 6 : 4)); }); x.globalAlpha = 1;
}
function freeView(v, heard, idle) {
  const { x, w, h, P, k } = v, cy = v.ins + (h - v.ins) / 2;
  if (!heard.length) { x.globalAlpha = 0.6; x.font = `600 ${P ? 24 : 16}px ${SANS}`; x.textAlign = 'center'; x.fillStyle = TH[k].fg; x.fillText(idle, w / 2, cy); x.globalAlpha = 1; return; }
  type(x, heard.map(p => Song.spell(p, 0).name).join(' '), w / 2, cy, Math.min((h - v.ins) * 0.56, w * 1.1 / Math.max(2, heard.length * 1.3)), INK[k].r);
}

/* ---------- learning the white keys: the staff on the left, the letter on the right, the keyboard below ---------- */
const stepOf = p => Math.floor(p / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][p % 12];
function lessonBox(v) {
  const { w, P } = v, side = P ? Math.max(36, w * 0.05) : Math.max(30, v.sl), above = v.ins + (P ? 74 : 32), h = v.h - above - (P ? 66 : 28), sw = (w - side * 2) * 0.58, g = Math.min(h / 15, P ? 26 : 14, sw / 18), cy = above + h / 2, x1 = side + sw, rest = w - side - x1 - (P ? 40 : 20);
  return { g, cy, top: above, h, x0: side, x1, yT: cy - g, yB: cy + 5 * g, c0: side + g * 4.4, c1: x1 - g * 0.8, lx: x1 + (P ? 40 : 20) + rest / 2, lw: Math.min(rest, P ? 440 : 330), lh: Math.min(h, P ? 250 : 150) };
}
function lesson(v, z) {
  const { x, k, P } = v, L = lessonBox(v), { g, yT, yB, x0, x1 } = L, q = z.q; if (!q) return; const lw = P ? 1.6 : 1.1, rail = k === 't1' ? 'rgba(255,255,255,.34)' : 'rgba(8,9,10,.42)', fg = TH[k].fg, told = z.done || z.missAt || q.kind === 'new', at = z.done ? z.at2 : q.p;
  [yT, yB].forEach(y => { for (let i = 0; i < 5; i++) box(x, x0, y - i * g - lw / 2, x1 - x0, lw, 0, rail); }); [x0, x1 - lw].forEach(X => box(x, X, yT - 4 * g, lw, yB - yT + 4 * g, 0, rail));
  clef(x, '𝄞', x0 + g * 0.8, yT + g * 1.55, yT - g * 5.4, fg); clef(x, '𝄢', x0 + g * 0.8, yB - g * 0.8, yB - g * 4, fg);
  const dot = (p, X, al, big) => { const s = stepOf(p), y = yT - (s - BASE.G) / 2 * g, line = n => box(x, X - g * 1.25, yT - (n - BASE.G) / 2 * g - lw / 2, g * 2.5, lw, 0, fg); x.globalAlpha = al; if (s === 35) line(35); for (let n = 47; n <= s; n += 2) line(n); for (let n = 23; n >= s; n -= 2) line(n); x.save(); x.translate(X, y); x.rotate(-0.35); x.beginPath(); x.ellipse(0, 0, g * 0.72 * big, g * 0.5 * big, 0, 0, 7); x.fillStyle = INK[k][p >= 60 ? 'r' : 'l']; x.fill(); x.restore(); x.globalAlpha = 1; };
  if (q.kind === 'c') q.dots.forEach((p, i) => dot(p, L.c0 + (L.c1 - L.c0) * (i + 0.5) / 4, told && p !== q.p ? 0.16 : 1, told && p === q.p ? 1.16 : 1)); else if ((told || q.kind === 'a') && at >= 36 && at <= 84) dot(at, (L.c0 + L.c1) / 2, 1, 1.16);
  if (q.kind === 'b' && !z.done) return; const known = told || q.kind === 'd'; x.globalAlpha = known ? 1 : 0.2; type(x, known ? 'CDEFGAB'[stepOf(at) % 7] : '?', L.lx, L.cy, Math.min(L.h * 0.78, L.lw * 0.8), INK[k].r); x.globalAlpha = 1;
}

/* ---------- 乐谱 ---------- */
const BASE = { G: 37, F: 25 }; /* staff step of the bottom line */
const flags = d => d >= 0.6 ? (d < 0.99 && !near(d, 2 / 3) ? 1 : 0) : d > 0.3 && !near(d, 0.375) ? 1 : d > 0.15 ? 2 : 3;
const dotted = d => [3, 1.5, 0.75, 0.375].some(q => near(q, d));
function plan(v) { /* where every bar, column, note, rest, accidental and beam goes */
  const { sc } = st, H = v.h - v.ins, key = [sc, v.w, H, v.P, v.sl, v.sr]; if (v.plan && v.plan.key.every((q, i) => q === key[i])) return v.plan;
  const step = {}; let hiR = 45, loR = BASE[sc.clef.r], hiL = BASE[sc.clef.l] + 8, loL = BASE[sc.clef.l]; const offR = BASE[sc.clef.r], offL = BASE[sc.clef.l]; hiR = offR + 8;
  sc.notes.forEach(n => { const s = Song.spell(n.p, sc.key).step; if (n.h === 'r') { hiR = Math.max(hiR, s); loR = Math.min(loR, s); } else { hiL = Math.max(hiL, s); loL = Math.min(loL, s); } });
  let up = Math.min(7, Math.max(0, (hiR - offR - 8) / 2 - 1)), dn = Math.min(7, Math.max(0, (offL - loL) / 2 - 1)); const D = Math.min(18, Math.max(8.4, 4 + (offR - loR) / 2 + (hiL - offL - 8) / 2 + 2)), pre = 4.2 + 2.6 + (sc.key ? 0.25 : 0) + Math.abs(sc.key) * 0.95;
 const cl = v.P ? 44 : Math.max(30, v.sl + 8), xr = v.w - (v.P ? 36 : Math.max(30, v.sr));
  /* columns, in staff spaces */
  const bars = sc.bars.map((b, i) => ({ b, i, set: new Map([[0, 0]]), items: { r: [], l: [] }, sig: i && (b.num !== sc.bars[i - 1].num || b.den !== sc.bars[i - 1].den) }));
  for (const h of ['r', 'l']) {
    if (!sc.chords[h].length) continue; const clefBase = BASE[sc.clef[h]];
    sc.chords[h].forEach(c => c.w.forEach((q, j) => { const B = bars[Song.barAt(sc, q.s)], o = q.s - B.b.s; B.items[h].push({ c, s: q.s, o, d: q.d, third: q.third, first: !j, tie: j < c.w.length - 1, pitches: c.n }); }));
    bars.forEach(B => {
      const acc = {}, sig = Song.keyAcc(sc.key), its = B.items[h];
      its.forEach(q => { q.heads = q.pitches.map(p => { const s = Song.spell(p, sc.key), had = acc[s.step] !== undefined ? acc[s.step] : sig[s.step % 7]; acc[s.step] = s.acc; return { y: (s.step - clefBase) / 2, step: s.step, acc: q.first && had !== s.acc ? s.acc : null }; }).sort((a, b) => a.step - b.step); q.mid = 4 / 2; });
      /* silence between notes becomes rests */
      const rests = []; let p = 0; const gap = (a, z) => { while (z - a > 0.12) { const d = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25].find(q => q <= z - a + 1e-3) || z - a; rests.push({ rest: true, o: a, s: B.b.s + a, d: a === 0 && near(z, B.b.d) ? 'bar' : d, dots: dotted(d) }); a += d; if (d < 0.2) break; } };
      if (!its.length) rests.push({ rest: true, o: 0, s: B.b.s, d: 'bar' }); else { its.forEach(q => { gap(p, q.o); p = q.o + q.d; }); gap(p, B.b.d); }
      /* beams join short notes inside one beat */
      const beat = B.b.den === 8 && B.b.num % 3 === 0 ? 1.5 : 1; let run = [];
      const close = () => { if (run.length > 1) { const a = run.reduce((m, q) => m + (q.heads[0].y + q.heads.at(-1).y) / 2, 0) / run.length; run.forEach(q => { q.beam = run; q.up = a < 2; }); } run = []; };
      its.forEach(q => { const f = flags(q.d), last = run.at(-1); if (!f) return close(); if (last && (Math.floor(last.o / beat + 1e-3) !== Math.floor(q.o / beat + 1e-3) || last.o + last.d < q.o - 0.01)) close(); run.push(q); }); close();
      its.forEach(q => { if (!q.beam) q.up = (q.heads[0].y + q.heads.at(-1).y) / 2 < 2; const a = q.heads.some(e => e.acc !== null) ? 0.85 : 0, k = +q.o.toFixed(3); B.set.set(k, Math.max(B.set.get(k) || 0, a)); });
      rests.forEach(q => { if (q.d !== 'bar') { const k = +q.o.toFixed(3); if (!B.set.has(k)) B.set.set(k, 0); } }); B.items[h] = its.concat(rests);
    });
  }
  bars.forEach(B => { const os = [...B.set.keys()].sort((a, b) => a - b); let X = 1.5 + (B.sig ? 2.4 : 0); B.col = os.map((o, i) => { X += B.set.get(o); const c = [o, X]; X += Math.max(1.75, 2.35 * Math.pow((os[i + 1] || B.b.d) - o, 0.6)); return c; }); B.col.push([B.b.d, X]); B.w = X; });
  /* the letters above and below keep clear of stems that point their way */
  bars.forEach(B => { B.items.r.forEach(q => { if (!q.rest && q.up && q.d < 3.99) up = Math.max(up, Math.min(4, q.heads.at(-1).y - 1.2)); }); B.items.l.forEach(q => { if (!q.rest && !q.up && q.d < 3.99) dn = Math.max(dn, Math.min(4, (q.beam ? 2.9 : 2.5) - q.heads[0].y)); }); });
  let g = Math.min(H / (D + 9.4 + up + dn), v.P ? 23 : 12.5);
  const widest = Math.max(...bars.map(B => B.w)), room = (xr - cl) / g - pre; if (widest > room) g = Math.max(g * 0.6, (xr - cl) / (widest + pre));
  const avail = xr - cl - pre * g, most = v.P ? 4 : 2, pages = []; let pg = null;
  bars.forEach(B => { if (!pg || pg.bars.length >= most || (pg.w + B.w) * g > avail) pages.push(pg = { bars: [], w: 0 }); pg.bars.push(B); pg.w += B.w; });
  pages.forEach((p, i) => { p.i = i; let X = cl + pre * g; const z = Math.min(avail / p.w, pages.length > 1 && i === pages.length - 1 ? g * 1.5 : 1e9); p.bars.forEach(B => { B.page = p; B.x = X; B.z = z; X += B.w * z; }); p.end = X; });
  const top = v.ins + (H - (4 + D + up + dn) * g) / 2 + up * g;
  return v.plan = { key, g, D, up, dn, top, yT: top + 4 * g, yB: top + (4 + D) * g, cl, xr, pages, bars };
}
function xOf(L, b) { const B = L.bars[Song.barAt(st.sc, b)], o = b - B.b.s, c = B.col; let i = 0; while (i < c.length - 2 && c[i + 1][0] <= o + 1e-4) i++; const [a, p] = c[i], [e, q] = c[i + 1]; return B.x + B.z * (p + (q - p) * Math.max(0, Math.min(1, (o - a) / (e - a || 1)))); }
function clef(x, ch, X, bot, top, col) { x.font = `100px ${MUS}`; x.textAlign = 'left'; const m = x.measureText(ch), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = (bot - top) / h; x.save(); x.translate(X + m.actualBoundingBoxLeft * k, bot - m.actualBoundingBoxDescent * k); x.scale(k, k); x.fillStyle = col; x.fillText(ch, 0, 0); x.restore(); }
function accidental(x, a, X, Y, g, col) { /* drawn, so that it looks the same on every device */
  x.fillStyle = x.strokeStyle = col; const ln = (a, b, c, d, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(X + a * g, Y + b * g); x.lineTo(X + c * g, Y + d * g); x.stroke(); };
  if (a === 1) { ln(-0.17, -1.25, -0.17, 1.35, g * 0.09); ln(0.17, -1.35, 0.17, 1.25, g * 0.09); ln(-0.42, -0.3, 0.42, -0.56, g * 0.24); ln(-0.42, 0.56, 0.42, 0.3, g * 0.24); }
  else if (a === 0) { ln(-0.24, -1.3, -0.24, 0.6, g * 0.09); ln(0.24, -0.6, 0.24, 1.3, g * 0.09); ln(-0.24, -0.36, 0.24, -0.52, g * 0.22); ln(-0.24, 0.52, 0.24, 0.36, g * 0.22); }
  else { ln(-0.3, -1.7, -0.3, 0.62, g * 0.09); x.lineWidth = g * 0.17; x.beginPath(); x.moveTo(X - 0.3 * g, Y - 0.2 * g); x.bezierCurveTo(X + 0.1 * g, Y - 0.72 * g, X + 0.62 * g, Y - 0.2 * g, X - 0.28 * g, Y + 0.56 * g); x.stroke(); }
}
function rest(x, q, X, yb, g, col) {
  x.fillStyle = x.strokeStyle = col; const d = q.d;
  if (d === 'bar' || d >= 3.99) box(x, X - g * 0.62, yb - g * 3, g * 1.24, g * 0.52, 1, col); else if (d >= 2) box(x, X - g * 0.62, yb - g * 2.5, g * 1.24, g * 0.5, 1, col);
  else if (d >= 1) { x.beginPath(); x.moveTo(X - g * 0.28, yb - g * 3.45); x.lineTo(X + g * 0.36, yb - g * 2.55); x.quadraticCurveTo(X - g * 0.12, yb - g * 2.1, X + g * 0.44, yb - g * 1.3); x.bezierCurveTo(X - g * 0.2, yb - g * 1.62, X - g * 0.36, yb - g * 1.05, X + g * 0.12, yb - g * 0.55); x.bezierCurveTo(X - g * 0.75, yb - g * 0.95, X - g * 0.5, yb - g * 1.85, X + g * 0.06, yb - g * 1.6); x.lineTo(X - g * 0.38, yb - g * 2.2); x.quadraticCurveTo(X + g * 0.12, yb - g * 2.65, X - g * 0.28, yb - g * 3.45); x.fill(); }
  else { const n = d > 0.4 ? 1 : 2; x.lineWidth = g * 0.12; x.beginPath(); x.moveTo(X + g * 0.42, yb - g * 2.75); x.lineTo(X - g * 0.05 - (n - 1) * g * 0.12, yb - g * (n > 1 ? 0.2 : 1)); x.stroke(); for (let i = 0; i < n; i++) { const a = X - g * (0.28 + i * 0.16), b = yb - g * (2.62 - i); x.beginPath(); x.arc(a, b, g * 0.21, 0, 7); x.fill(); x.beginPath(); x.moveTo(a, b + g * 0.16); x.quadraticCurveTo(a + g * 0.42, b + g * 0.3, a + g * (0.68 - i * 0.02), b - g * 0.12); x.stroke(); } }
  if (q.dots) { x.beginPath(); x.arc(X + g * 0.85, yb - g * 2.4, g * 0.15, 0, 7); x.fill(); }
}
function sheet(v) {
  const { x, k, P } = v, { sc, t } = st, L = plan(v), { g, top, yT, yB, cl } = L, on = k === 't1', lw = P ? 1.5 : 1.1, fg = TH[k].fg, rail = on ? 'rgba(255,255,255,.3)' : 'rgba(8,9,10,.36)', d0 = due(), cur = d0 ? d0.s : Math.min(t, sc.end - 0.01), B0 = L.bars[Song.barAt(sc, cur)], pg = B0.page, base = { r: yT, l: yB }, px = xOf(L, Math.min(cur, sc.end - 1e-3));
  if (v.pg !== pg) { v.flip = still.matches || !v.pg ? -1e4 : performance.now(); v.pg = pg; }
  const show = Math.min(1, (performance.now() - v.flip) / 260); if (show < 1) v.again = true;
  const lbT = top - g * (1.6 + L.up), lbB = yB + g * (1.7 + L.dn);
  pg.bars.forEach((B, i) => {
    if (i) box(x, B.x, top, lw, yB - top, 0, rail); const X0 = B.x + B.z * B.col[0][1];
    if (Math.abs(X0 - px) > g * 1.9) { x.globalAlpha = 0.55 * show; x.font = `600 ${Math.max(10, g * 0.72)}px ${SANS}`; x.textAlign = 'left'; x.fillStyle = fg; x.fillText(B.i + 1, (i ? B.x + g * 0.3 : X0 - g * 0.4), top - g * 0.5); x.globalAlpha = 1; }
    if (B.sig && i) time(x, B, B.x + B.z * 1.5, g, base, fg);
    for (const h of ['r', 'l']) {
      const yb = base[h], col = INK[k][h], m = mine(h), done = new Set();
      B.items[h].slice().sort((a, b) => b.o - a.o).forEach(q => {
        const xx = q.d === 'bar' ? B.x + B.z * B.w / 2 : xOf(L, q.s) - 0;
        if (q.rest) { x.globalAlpha = show * (m ? 0.5 : 0.2); rest(x, q, xx, yb, g, col); return; }
        const c = q.c, now = q.first && lead(c) && t >= c.s - 0.02, over = passed(c), held = over && q.s + q.d > t + 0.02 && q.s <= t + 0.02;
        q.al = show * (m ? (over ? (held ? 0.7 : 0.3) : 1) : 0.25); q.x = xx; x.globalAlpha = q.al; head(x, q, xx, yb, g, now ? 1.2 : 1, col, rail, lw, L);
        if (q.tie) { const y = yb - (q.up ? q.heads[0] : q.heads.at(-1)).y * g + (q.up ? 1 : -1) * g * 0.7, nx = Math.min(pg.end, q.s + q.d >= B.b.s + B.b.d - 1e-3 ? (L.bars[B.i + 1] && L.bars[B.i + 1].page === pg ? xOf(L, q.s + q.d) : pg.end) : xOf(L, q.s + q.d)), s = q.up ? 1 : -1; x.strokeStyle = col; x.lineWidth = g * 0.13; x.beginPath(); x.moveTo(xx + g * 0.3, y); x.quadraticCurveTo((xx + nx) / 2, y + s * g * 0.75, nx - g * 0.3, y); x.stroke(); }
        if (now) { x.globalAlpha = m ? show : 0.25; type(x, names(c).join(' '), xx, h === 'r' ? lbT : lbB, g * 1.55 * Math.min(1, 3 / wide(c)), col); }
        if (q.beam && !done.has(q.beam) && q === q.beam[0]) { done.add(q.beam); beam(x, q.beam, yb, g, col, L); }
      });
    }
  });
  x.globalAlpha = 1; [['r', sc.clef.r], ['l', sc.clef.l]].forEach(([h, c]) => { const y = base[h]; if (c === 'G') clef(x, '𝄞', cl + g * 0.75, y + g * 1.55, y - g * 5.4, fg); else clef(x, '𝄢', cl + g * 0.75, y - g * 0.8, y - g * 4, fg);
    const order = sc.key > 0 ? [8, 5, 9, 6, 3, 7, 4] : [4, 7, 3, 6, 2, 5, 1]; for (let i = 0; i < Math.abs(sc.key); i++) accidental(x, Math.sign(sc.key), cl + g * (4.4 + i * 0.95), y - g * (order[i] - (c === 'F' ? 2 : 0)) / 2, g * 0.92, fg); });
  time(x, pg.bars[0], cl + g * (5.2 + (sc.key ? 0.25 : 0) + Math.abs(sc.key) * 0.95), g, base, fg);
  const bx = cl - g * 0.35, mid = (top + yB) / 2; x.fillStyle = fg; x.beginPath(); x.moveTo(bx, top); x.bezierCurveTo(bx - g * 1.3, top + g * 1.8, bx + g * 0.35, mid - g * 1.6, bx - g * 0.85, mid); x.bezierCurveTo(bx + g * 0.35, mid + g * 1.6, bx - g * 1.3, yB - g * 1.8, bx, yB); x.bezierCurveTo(bx - g * 0.85, yB - g * 1.9, bx + g * 0.75, mid + g * 1.7, bx - g * 0.85, mid); x.bezierCurveTo(bx + g * 0.75, mid - g * 1.7, bx - g * 0.85, top + g * 1.9, bx, top); x.fill();
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = rail; [yT, yB].forEach(y => { for (let i = 0; i < 5; i++) x.fillRect(cl, y - i * g - lw / 2, pg.end - cl, lw); }); [cl, pg.end - lw * 1.4].forEach(q => x.fillRect(q, top, lw * 1.4, yB - top));
  const bw = g * 2.7, bp = Math.min(pg.end, xOf(L, Math.max(pg.bars[0].b.s + pg.bars[0].col[0][0], Math.min(t, pg.bars.at(-1).b.s + pg.bars.at(-1).b.d - 1e-3)))); box(x, bp - bw / 2, top - g * (2.55 + L.up), bw, yB - top + g * (5.1 + L.up + L.dn), g * 0.7, on ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.62)'); x.globalCompositeOperation = 'source-over';
}
function time(x, B, X, g, base, fg) { x.fillStyle = fg; x.font = `700 ${g * 2.7}px ${SER}`; x.textAlign = 'center'; for (const h of ['r', 'l']) { x.fillText(B.b.den, X, base[h] - g * 0.08); x.fillText(B.b.num, X, base[h] - g * 2.08); } }
const stemX = (q, rx, sw) => q.x + (q.up ? rx * 0.96 - sw : -rx * 0.96);
function head(x, q, X, yb, g, z, col, rail, lw, L) {
  const d = q.d, open = d > 1.2 && !near(d, 1.5), whole = d >= 3.99, rx = g * z * 0.7 * (whole ? 1.1 : 1), ry = g * z * 0.43, sw = g * 0.1, ys = q.heads.map(e => yb - e.y * g), lo = Math.max(...ys), hi = Math.min(...ys);
  const al = x.globalAlpha, line = y => box(x, X - g * 1.15, y - lw / 2, g * 2.3, lw, 0, rail); x.globalAlpha = Math.max(al, 0.6); for (let y = yb + g; y <= lo + 1; y += g) line(y); for (let y = yb - g * 5; y >= hi - 1; y -= g) line(y); x.globalAlpha = al;
  x.fillStyle = col; if (!whole) { const sx = stemX(q, rx, sw), f = flags(d); if (!q.beam) { const e = q.up ? hi - g * 3.3 : lo + g * 3.3, a = Math.min(e, q.up ? lo - g * 0.1 : hi + g * 0.1), b = Math.max(e, q.up ? lo - g * 0.1 : hi + g * 0.1); x.beginPath(); x.roundRect(sx, a, sw, b - a, sw / 2); x.fill();
    for (let i = 0; i < f; i++) { const s = q.up ? 1 : -1, y = e + s * i * g * 0.75; x.beginPath(); x.moveTo(sx, y); x.bezierCurveTo(sx + g * 0.1, y + s * g, sx + g * 1.2, y + s * g * 1.25, sx + g * 0.72, y + s * g * 2.6); x.bezierCurveTo(sx + g * 0.95, y + s * g * 1.7, sx + g * 0.4, y + s * g * 1.35, sx, y + s * g * 1.15); x.fill(); } } }
  let sh = false, na = 0; const order = q.up ? q.heads : q.heads.slice().reverse();
  order.forEach((e, i) => { const y = yb - e.y * g; sh = i > 0 && Math.abs(e.step - order[i - 1].step) === 1 && !sh; const hx = X + (sh ? (q.up ? 1 : -1) * rx * 1.85 : 0);
    x.fillStyle = col; x.save(); x.translate(hx, y); x.rotate(-0.4); x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, 7); if (open) x.ellipse(0, 0, whole ? rx * 0.5 : rx * 0.86, whole ? ry * 0.86 : ry * 0.42, whole ? 0.9 : -0.22, 0, 7); x.fill('evenodd'); x.restore();
    if (dotted(d)) { x.beginPath(); x.arc(X + rx + g * 0.42 + (sh && q.up ? rx * 1.8 : 0), y - (Number.isInteger(e.y) ? g * 0.25 : 0), g * 0.17, 0, 7); x.fill(); }
    if (e.acc !== null) accidental(x, e.acc, X - rx - g * (0.62 + (na++ % 2) * 0.85), y, g * 0.88, col); });
}
function beam(x, run, yb, g, col, L) {
  const up = run[0].up, s = up ? -1 : 1, rx = g * 0.7, sw = g * 0.1, tip = q => yb - (up ? q.heads.at(-1) : q.heads[0]).y * g, a = run[0], z = run.at(-1), xa = xOf(L, a.s), xz = xOf(L, z.s); run.forEach(q => { q.x = xOf(L, q.s); });
  const slope = Math.max(-0.22, Math.min(0.22, (tip(z) - tip(a)) * 0.5 / (xz - xa || 1))); let c = tip(a) + s * g * 3.1; const need = Math.min(...run.map(q => s * (c + slope * (q.x - xa) - tip(q)))); if (need < g * 2.5) c += s * (g * 2.5 - need);
  const sx = q => stemX(q, rx, sw), Y = X => c + slope * (X - xa), th = g * 0.42, bar = (X1, X2, i) => { const o = -s * i * g * 0.68; x.beginPath(); x.moveTo(X1, Y(X1) + o); x.lineTo(X2, Y(X2) + o); x.lineTo(X2, Y(X2) + o - s * th); x.lineTo(X1, Y(X1) + o - s * th); x.fill(); };
  const al = Math.max(...run.map(q => q.al || 0)); x.fillStyle = col;
  run.forEach(q => { x.globalAlpha = q.al || al; const X = sx(q), b = yb - (up ? q.heads[0] : q.heads.at(-1)).y * g, y = Y(X); x.fillRect(X, Math.min(y, b), sw, Math.abs(b - y)); });
  /* each stretch between two notes takes the shade of the note on its left, so what was played fades with it */
  run.forEach((q, i) => { const n = run[i + 1], f = flags(q.d), X = sx(q); x.globalAlpha = q.al; if (n) { const both = Math.min(f, flags(n.d)), X2 = sx(n) + (i === run.length - 2 ? sw : 0); for (let j = 0; j < both; j++) bar(X, X2, j); for (let j = both; j < f; j++) if (!i || flags(run[i - 1].d) <= j) bar(X, X + g * 0.75, j); } else for (let j = Math.min(f, flags(run[i - 1].d)); j < f; j++) bar(X - g * 0.75, X + sw, j); });
  if (run.every(q => q.third)) { x.globalAlpha = al * 0.8; x.font = `italic 700 ${g * 1.05}px ${SER}`; x.textAlign = 'center'; const X = (sx(a) + sx(z)) / 2; x.fillText(run.length > 3 ? '6' : '3', X, Y(X) + (up ? -g * 0.35 : g * 1.15)); }
}

/* ---------- finger on the stage ---------- */
/* how many beats one pixel of dragging is worth */
const drag = (v, mode, dx, dy) => mode === 'B' ? dy / fallScale(v) : mode === 'A' ? -dx / (Math.min(v.h - v.ins, v.w * 0.62) * 0.4 * rollScale()) : 0;
function tapBar(v, X) { const L = plan(v), B = (v.pg || L.pages[0]).bars.filter(b => b.x <= X).at(-1); return B ? B.b.s : v.pg.bars[0].b.s; }
function draw(v, mode, state) { st = state; v.again = false; (mode === 'A' ? big : mode === 'B' ? fall : sheet)(v); }
root.Paint = { draw, freeView, lesson, lessonBox, drag, tapBar };
})(window);
