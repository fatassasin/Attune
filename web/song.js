/* Songs: reading MIDI files, giving notes to hands, and working out how they are written on a staff.
   A song is {id,name,bpm:[[beat,bpm]],sig:[[beat,num,den]],key,notes:[[pitch,start,length,hand]]}; time is in quarter-note beats, hand 0 = right, 1 = left. */
(function (root) {
'use strict';
const near = (a, b) => Math.abs(a - b) < 1e-4, median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];

/* ---------- MIDI file ---------- */
function readMidi(buf) {
  const b = new Uint8Array(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength), str = (o, n) => String.fromCharCode(...b.subarray(o, o + n)), u32 = o => (b[o] << 24 | b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3]) >>> 0, u16 = o => b[o] << 8 | b[o + 1];
  let o = 0; if (str(0, 4) === 'RIFF') { o = 12; while (o + 8 < b.length && str(o, 4) !== 'data') o += 8 + (b[o + 4] | b[o + 5] << 8 | b[o + 6] << 16) + (b[o + 4] & 1); o += 8; }
  if (str(o, 4) !== 'MThd') throw new Error('不是 MIDI 文件');
  const div = u16(o + 12); let at = o + 8 + u32(o + 4);
  const smpte = div & 0x8000, ppq = smpte ? (256 - (div >> 8)) * (div & 255) / 2 : div || 480, out = { ppq, notes: [], tempo: [], sig: [], key: null, names: {} };
  for (let tr = 0; at + 8 <= b.length; tr++) {
    const id = str(at, 4), end = Math.min(b.length, at + 8 + u32(at + 4)); let i = at + 8, t = 0, run = 0; at = end; if (id !== 'MTrk') { tr--; continue; }
    const on = new Map(), prog = {}, vl = () => { let v = 0, c; do { c = b[i++]; v = v << 7 | c & 127; } while (c & 128 && i < end); return v; };
    const off = (k, t) => { const q = on.get(k); if (q && q.length) { const n = q.shift(); n.e = t; } };
    while (i < end) {
      t += vl(); let s = b[i]; if (s & 128) i++; else s = run; if (!(s & 128)) break;
      if (s === 0xff) {
        const ty = b[i++], n = vl(), d = i; i += n;
        if (ty === 0x51) out.tempo.push([t, 6e7 / (b[d] << 16 | b[d + 1] << 8 | b[d + 2] || 5e5)]);
        else if (ty === 0x58) out.sig.push([t, b[d] || 4, 2 ** b[d + 1]]);
        else if (ty === 0x59 && out.key === null) out.key = b[d] << 24 >> 24;
        else if (ty === 3 && !out.names[tr]) out.names[tr] = new TextDecoder().decode(b.subarray(d, d + n));
        else if (ty === 0x2f) break;
      } else if (s >= 0xf0) { const n = vl(); i += n; }
      else {
        run = s; const c = s & 15, ty = s >> 4;
        if (ty === 9 || ty === 8) {
          const p = b[i++], v = b[i++], k = c * 128 + p;
          if (ty === 9 && v) { if (c !== 9) { const n = { p, s: t, e: t, tr, c, v, prog: prog[c] || 0 }; out.notes.push(n); if (!on.has(k)) on.set(k, []); on.get(k).push(n); } } else off(k, t);
        } else if (ty === 12) prog[c] = b[i++]; else i += ty === 13 ? 1 : 2;
      }
    }
    on.forEach(q => q.forEach(n => { n.e = t; }));
  }
  if (!out.notes.length) throw new Error('这个 MIDI 里没有音符');
  return out;
}

/* ---------- hands ---------- */
function giveHands(notes, names) {
  const by = new Map(); notes.forEach(n => { const k = n.tr + ':' + n.c; if (!by.has(k)) by.set(k, []); by.get(k).push(n); });
  let parts = [...by.entries()].map(([k, ns]) => ({ ns, name: (names[k.split(':')[0]] || '').toLowerCase(), avg: ns.reduce((a, n) => a + n.p, 0) / ns.length }));
  /* a full band score: keep only the piano, otherwise there is far more than two hands can play */
  if (parts.length > 2) { const pn = parts.filter(p => p.ns[0].prog < 8 || /piano|钢琴/.test(p.name)); if (pn.length && pn.length < parts.length) parts = pn; }
  const L = /left|\bl\.?h\b|左/, R = /right|\br\.?h\b|右/;
  if (parts.length > 1 && parts.some(p => L.test(p.name)) && parts.some(p => R.test(p.name))) parts.forEach(p => p.ns.forEach(n => { n.h = L.test(p.name) ? 1 : 0; }));
  else if (parts.length === 2 && Math.abs(parts[0].avg - parts[1].avg) > 3) { const low = parts[0].avg < parts[1].avg ? parts[0] : parts[1]; parts.forEach(p => p.ns.forEach(n => { n.h = p === low ? 1 : 0; })); }
  else splitHands(parts.flatMap(p => p.ns));
  return parts.flatMap(p => p.ns);
}
/* one track for both hands: at each moment pick the split that moves each hand least and asks no hand to stretch too far */
function splitHands(ns) {
  ns.sort((a, b) => a.s - b.s || a.p - b.p); let r = 69, l = 50;
  for (let i = 0; i < ns.length;) {
    let j = i; while (j < ns.length && ns[j].s - ns[i].s < 1e-3) j++;
    const g = ns.slice(i, j); let best = 1e9, cut = 0; i = j;
    for (let c = 0; c <= g.length; c++) {
      const lo = g.slice(0, c), hi = g.slice(c), mid = a => (a[0].p + a.at(-1).p) / 2, wide = a => a.length ? Math.max(0, a.at(-1).p - a[0].p - 12) * 4 + Math.max(0, a.length - 5) * 9 : 0;
      const cost = (lo.length ? Math.abs(mid(lo) - l) + Math.max(0, mid(lo) - 60) * 1.5 : 0) + (hi.length ? Math.abs(mid(hi) - r) + Math.max(0, 57 - mid(hi)) * 1.5 : 0) + wide(lo) + wide(hi) + (g.length > 1 && (!c || c === g.length) ? 5 : 0);
      if (cost < best) { best = cost; cut = c; }
    }
    g.forEach((n, k) => { n.h = k < cut ? 1 : 0; });
    if (cut) l = l * 0.6 + 0.4 * (g[0].p + g[cut - 1].p) / 2; if (cut < g.length) r = r * 0.6 + 0.4 * (g[cut].p + g.at(-1).p) / 2;
  }
}

/* ---------- rhythm ---------- */
function snap(ns) {
  const beats = new Map(); ns.forEach(n => { const k = Math.floor(n.s + 0.06); if (!beats.has(k)) beats.set(k, []); beats.get(k).push(n); });
  beats.forEach((g, k) => {
    let grid = 4, best = 1e9;
    for (const q of [4, 3, 8, 6]) { const err = Math.max(...g.map(n => Math.abs(n.s - Math.round(n.s * q) / q))); if (err < 0.03) { grid = q; break; } const c = err * (q === 4 ? 0.8 : q > 4 ? 1.6 : 1); if (c < best) { best = c; grid = q; } }
    g.forEach(n => { const e = n.s + n.d; n.s = Math.round(n.s * grid) / grid; n.d = Math.max(1 / grid, Math.round((e - n.s) * grid) / grid); });
  });
}
const SCALE = [0, 2, 4, 5, 7, 9, 11];
function guessKey(ns) { const w = Array(12).fill(0); ns.forEach(n => { w[n.p % 12] += Math.min(2, n.d); }); let best = -1, key = 0; for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) { const s = SCALE.reduce((a, d) => a + w[(d + k * 7 + 84) % 12], 0); if (s > best * 1.01) { best = s; key = k; } } return key; }

function fromMidi(buf, name) {
  const m = readMidi(buf), ns = giveHands(m.notes, m.names).map(n => ({ p: n.p, s: n.s / m.ppq, d: Math.max(0.05, (n.e - n.s) / m.ppq), h: n.h })).filter(n => n.p >= 21 && n.p <= 108);
  if (!ns.length) throw new Error('这个 MIDI 里没有钢琴音域内的音符');
  snap(ns); const sig = m.sig.map(([t, a, b]) => [t / m.ppq, a, b]).filter((s, i, a) => !a[i + 1] || !near(a[i + 1][0], s[0]));
  if (!sig.length || sig[0][0] > 0) sig.unshift([0, 4, 4]);
  /* leave out whole silent bars before the music starts */
  const first = Math.min(...ns.map(n => n.s)), len = sig[0][1] * 4 / sig[0][2], skip = sig.length > 1 && sig[1][0] <= first ? 0 : Math.floor(first / len) * len;
  const seen = new Set(), notes = []; ns.sort((a, b) => a.s - b.s || b.d - a.d).forEach(n => { const k = n.p + '@' + n.s.toFixed(3); if (!seen.has(k)) { seen.add(k); notes.push([n.p, +(n.s - skip).toFixed(4), +n.d.toFixed(4), n.h]); } });
  const tempo = m.tempo.map(([t, q]) => [t / m.ppq - skip, q]); let bpm = tempo.filter(q => q[0] > 0), from = tempo.filter(q => q[0] <= 0).at(-1); bpm.unshift([0, from ? from[1] : 120]);
  return { name, bpm: bpm.map(([t, q]) => [+t.toFixed(3), +q.toFixed(2)]), sig: sig.map(([t, a, b], i) => [i ? t - skip : 0, a, b]), key: m.key || guessKey(ns), notes };
}

/* ---------- spelling ---------- */
const SH = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'], STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
function spell(p, key) { let n = (key < 0 ? FL : SH)[p % 12]; if (key >= 6 && p % 12 === 5) n = 'E♯'; const o = Math.floor(p / 12); return { name: n, step: o * 7 + STEP[n[0]], acc: n[1] === '♯' ? 1 : n[1] === '♭' ? -1 : 0 }; }
const FIFTHS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'], keyAcc = key => { const a = Array(7).fill(0); for (let i = 0; i < Math.abs(key); i++) a[STEP[(key > 0 ? FIFTHS : FIFTHS.slice().reverse())[i]]] = Math.sign(key); return a; };

/* ---------- everything the screens draw ---------- */
const VALUES = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.375, 0.25, 0.125];
function split(s, d, bars) { /* a length becomes tied written values that never cross a bar line */
  const out = []; let guard = 0;
  while (d > 0.06 && guard++ < 64) {
    const i = bars.findIndex(b => s < b.s + b.d - 1e-4), room = i < 0 ? d : Math.min(d, bars[i].s + bars[i].d - s), third = !near(s * 8, Math.round(s * 8)) || !near(room * 8, Math.round(room * 8));
    let v = third ? ([1 / 6, 1 / 3, 2 / 3].filter(q => q <= room + 1e-3).at(-1) || room) : VALUES.find(q => q <= room + 1e-4) || room;
    out.push({ s, d: v, third }); s += v; d -= v;
  }
  return out;
}
function build(song) {
  const notes = song.notes.map(([p, s, d, h]) => ({ p, s, d, h: h ? 'l' : 'r' })).sort((a, b) => a.s - b.s || a.p - b.p), key = song.key || 0;
  let end = Math.max(...notes.map(n => n.s + n.d)); const bars = [];
  for (let s = 0, i = 0; s < end - 1e-3;) { while (song.sig[i + 1] && song.sig[i + 1][0] <= s + 1e-3) i++; const [, num, den] = song.sig[i], nx = song.sig[i + 1]; let d = num * 4 / den; if (nx && nx[0] < s + d - 1e-3) d = nx[0] - s; bars.push({ s, d, num, den }); s += d; }
  end = bars.at(-1).s + bars.at(-1).d;
  /* a chord rolled from the bottom up is pressed as one: its keys are due together, in any order */
  const rolled = (g, n) => n.s - g.e < 0.17 && n.s - g.s < 0.3 && (n.s - g.s) * 60 / bpmAt(song, g.s) < 0.2 && !g.n.some(q => q.p === n.p);
  const chords = { r: [], l: [] }, groups = [];
  notes.forEach(n => { n.name = spell(n.p, key).name; const cs = chords[n.h], c = cs.at(-1); if (c && near(c.s, n.s)) { c.n.push(n.p); c.d = Math.max(c.d, n.d); } else cs.push({ s: n.s, d: n.d, h: n.h, n: [n.p] }); const g = groups.at(-1); if (g && (near(g.e, n.s) || rolled(g, n))) { g.n.push(n); g.e = n.s; } else groups.push({ s: n.s, e: n.s, n: [n] }); n.g = groups.length - 1; });
  const all = [...chords.r, ...chords.l].sort((a, b) => a.s - b.s);
  for (const h of ['r', 'l']) {
    const cs = chords[h]; cs.forEach((c, i) => { const gap = (cs[i + 1] ? cs[i + 1].s : end) - c.s; c.next = gap; let d = Math.min(c.d, gap); if (gap <= 0.5 && d > gap * 0.4 || d > gap * 0.7) d = cs[i + 1] || near(d, gap) ? gap : d; c.w = split(c.s, d, bars); });
  }
  const gaps = all.map(c => c.next).sort((a, b) => a - b), low = Math.min(...notes.map(n => n.p)), high = Math.max(...notes.map(n => n.p)), avg = h => { const a = notes.filter(n => n.h === h).map(n => n.p); return a.length ? median(a) : null; };
  return { song, notes, chords, all, groups, bars, end, key, low, high, tight: gaps[Math.floor(gaps.length * 0.1)] || 1, clef: { r: avg('r') !== null && avg('r') < 55 ? 'F' : 'G', l: avg('l') !== null && avg('l') > 64 ? 'G' : 'F' } };
}
const barAt = (sc, b) => { let lo = 0, hi = sc.bars.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; if (sc.bars[m].s <= b + 1e-3) lo = m; else hi = m - 1; } return lo; };
const bpmAt = (song, b) => { let v = song.bpm[0][1]; for (const [s, q] of song.bpm) if (s <= b + 1e-6) v = q; return v; };

/* ---------- songs that come with the app ---------- */
const LET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pitch = s => LET[s[0]] + (s[1] === '#' ? 1 : 0) + 12 * (+s.at(-1) + 1);
function tune(str, h) { let t = 0; const o = []; str.trim().split(/\s+/).forEach(k => { const [n, d = 1] = k.split(':'); if (n !== '-') n.split('+').forEach(p => o.push([pitch(p), t, +d, h])); t += +d; }); return o; }
const OURS = [
  { id: 'ode', name: '欢乐颂', bpm: [[0, 104]], sig: [[0, 4, 4]], key: 0, notes: [...tune('E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2', 0), ...tune('C3+G3:4 B2+G3:4 C3+G3:4 C3+G3:2 G2+B2:2 C3+G3:4 B2+G3:4 C3+G3:4 G2+B2:2 C3+G3:2', 1)] },
  { id: 'star', name: '小星星', bpm: [[0, 100]], sig: [[0, 4, 4]], key: 0, notes: [...tune('C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2', 0), ...tune('C3:4 F3:2 C3:2 F3:2 C3:2 G2:2 C3:2 C3:2 F3:2 C3:2 G2:2 C3:2 F3:2 C3:2 G2:2 C3:4 F3:2 C3:2 F3:2 C3:2 G2:2 C3:2', 1)] },
  { id: 'elise', name: '致爱丽丝（开头）', bpm: [[0, 70]], sig: [[0, 3, 8]], key: 0, notes: [
    ...tune('-:1 E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.5 -:.25 C4:.25 E4:.25 A4:.25 B4:.5 -:.25 E4:.25 G#4:.25 B4:.25 C5:.5 -:.25 E4:.25 E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.5 -:.25 C4:.25 E4:.25 A4:.25 B4:.5 -:.25 E4:.25 C5:.25 B4:.25 A4:1.5', 0),
    ...tune('-:3 A2:.25 E3:.25 A3:.25 -:.75 E2:.25 E3:.25 G#3:.25 -:.75 A2:.25 E3:.25 A3:.25 -:.75 -:1.5 A2:.25 E3:.25 A3:.25 -:.75 E2:.25 E3:.25 G#3:.25 -:.75 A2:.25 E3:.25 A3:1', 1)] }];

const api = { readMidi, fromMidi, build, spell, keyAcc, barAt, bpmAt, OURS, STEP };
if (typeof module !== 'undefined') module.exports = api; else root.Song = api;
})(this);
