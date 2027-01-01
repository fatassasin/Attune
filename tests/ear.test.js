// How well the listener hears struck keys. Run: node tests/ear.test.js
const { Ear } = require('../web/ear.js'), { loadPiano, render, synth, knock, room, rng } = require('./piano.js');
const piano = loadPiano(), verbose = process.argv.includes('-v');
const NM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], nm = p => NM[p % 12] + (Math.floor(p / 12) - 1);

// Plays `notes`; `want(time)` is what the app expects. Returns events with their time.
function listen(notes, want, seconds, { timbre, seed = 1, rate = 48000, echo, noise, level = 0.3, cents = 0, thud = 0 }) {
  /* a piano that is off by `cents` is the same sound played a little faster or slower */
  const rand = rng(seed), k = 2 ** (cents / 1200), ns = notes.map(n => ({ ...n, t: n.t * k })), dry = timbre === 'synth' ? synth(ns, seconds * k, rand, rate / k) : render(piano, ns, seconds * k, rate / k);
  if (thud) knock(dry, notes, rand, thud, rate);
  const wet = room(dry.map(v => v * level), rand, { rate, echo, noise }), ev = [];
  let now = 0;
  const ear = new Ear(rate, { hit: p => ev.push({ t: now, k: 'hit', p }), wrong: p => ev.push({ t: now, k: 'wrong', p }), heard: (ps, last) => last && ev.push({ t: now, k: 'heard', ps }) });
  for (let i = 0; i < wet.length; i += 1024) { now = (i + 1024) / rate; ear.want = want(now); ear.push(wet.subarray(i, i + 1024)); }
  return ev;
}
const results = [];
function score(name, ok, all, min, extra = '') { const r = all ? ok / all : 1; results.push(r >= min); console.log(`${r >= min ? 'ok  ' : 'FAIL'} ${name}: ${ok}/${all} (${(r * 100).toFixed(1)}%, need ${min * 100}%) ${extra}`); }

for (const timbre of ['real', 'synth']) {
  const o = { timbre }, range = [...Array(61)].map((_, i) => 36 + i);
  { // right single keys
    let ok = 0, all = 0, lat = [], miss = [];
    for (const v of [0.12, 0.6]) for (const p of range) { const ev = listen([{ p, t: 0.5, v }], () => [p], 1.1, { ...o, seed: p }), h = ev.find(e => e.k === 'hit'); all++; if (h) { ok++; lat.push(h.t - 0.5); } else miss.push(nm(p) + (v < 0.3 ? ' soft' : '')); }
    lat.sort((a, b) => a - b); score(`${timbre} single key heard`, ok, all, 0.97, `median ${(lat[lat.length >> 1] * 1000).toFixed(0)} ms, slowest ${(lat.at(-1) * 1000).toFixed(0)} ms ${verbose ? miss : ''}`);
  }
  for (const [label, ds, min] of [['neighbour', [-2, -1, 1, 2], 0.95], ['third to seventh', [-7, -5, -4, -3, 3, 4, 5, 7], 0.95], ['octave', [-12, 12], 0.6]]) {
    let ok = 0, told = 0, all = 0, bad = [];
    for (const p of range) for (const d of ds) { const ev = listen([{ p: p + d, t: 0.5 }], () => [p], 1.1, { ...o, seed: p + 7 }); all++; if (!ev.some(e => e.k === 'hit')) ok++; else bad.push(`${nm(p + d)} for ${nm(p)}`); if (ev.some(e => e.k === 'wrong' && e.p === p + d)) told++; }
    score(`${timbre} wrong key refused, ${label}`, ok, all, min, `named correctly ${told} ${verbose ? bad.slice(0, 20) : ''}`);
  }
  { // chords, and the same chord with one key left out
    const rand = rng(5); let ok = 0, all = 0, part = 0, partAll = 0, miss = [];
    const shapes = [[0, 4], [0, 7], [0, 12], [0, 4, 7], [0, 3, 7], [0, 5, 9], [0, 4, 7, 10], [-24, 0, 4, 7], [-19, -12, 0, 4], [-24, -17, 0, 4, 7], [-24, -12, 0, 3, 7, 12]];
    for (const sh of shapes) for (let i = 0; i < 12; i++) {
      const root = 52 + Math.floor(rand() * 20), q = sh.map(d => root + d), play = q.map(p => ({ p, t: 0.5 + rand() * 0.02, v: 0.3 + rand() * 0.3 }));
      const got = new Set(listen(play, () => q, 1.1, { ...o, seed: i }).filter(e => e.k === 'hit').map(e => e.p)); all++; if (got.size === q.length) ok++; else miss.push(q.filter(p => !got.has(p)).map(nm) + ' of ' + q.map(nm).join('+'));
      const drop = Math.floor(rand() * q.length), g2 = new Set(listen(play.filter((_, j) => j !== drop), () => q, 1.1, { ...o, seed: i }).filter(e => e.k === 'hit').map(e => e.p)); partAll++; if (!g2.has(q[drop])) part++;
    }
    score(`${timbre} whole chord heard`, ok, all, 0.9, verbose ? miss.join(' | ') : ''); score(`${timbre} missing chord key noticed`, part, partAll, 0.6);
  }
  { // a tune with pedal: every key keeps ringing, some keys repeat
    const tune = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62], bass = { 0: [48, 55], 4: [47, 55], 8: [48, 55], 12: [55] };
    let ok = 0, all = 0, wrong = 0;
    for (const gap of [0.6, 0.35, 0.22]) for (let seed = 1; seed < 5; seed++) {
      const notes = [], due = []; tune.forEach((p, i) => { const t = 0.5 + i * gap, ps = [p, ...(bass[i] || [])]; ps.forEach(q => notes.push({ p: q, t, d: 3, v: 0.35 + 0.2 * rng(seed * 100 + i)() })); due.push({ t, ps }); });
      const ev = listen(notes, now => due[Math.max(0, due.findIndex(d => now < d.t + gap + 0.02) < 0 ? due.length - 1 : due.findIndex(d => now < d.t + gap + 0.02))].ps, 1 + tune.length * gap, { ...o, seed });
      due.forEach(d => d.ps.forEach(p => { all++; if (ev.some(e => e.k === 'hit' && e.p === p && e.t > d.t && e.t < d.t + gap + 0.05)) ok++; })); wrong += ev.filter(e => e.k === 'wrong').length;
    }
    score(`${timbre} tune with pedal`, ok, all, 0.9, `false "wrong key" ${wrong}`);
  }
  for (const cents of [-35, 0, 35]) { // a quiet piano out of tune, with the thud of its keys: C3 to B7
    let ok = 0, no = 0, all = 0; const t = { ...o, cents, thud: 1, level: 0.1 };
    for (let p = 48; p < 108; p += 2) { all++; if (listen([{ p, t: 0.5, v: 0.4 }], () => [p], 1.1, { ...t, seed: p }).some(e => e.k === 'hit')) ok++; if (!listen([{ p: p + (p % 4 ? 1 : -1), t: 0.5, v: 0.4 }], () => [p], 1.1, { ...t, seed: p }).some(e => e.k === 'hit')) no++; }
    score(`${timbre} piano off by ${cents} cents, keys heard`, ok, all, 0.97); score(`${timbre} piano off by ${cents} cents, next key refused`, no, all, 0.95);
  }
  { // C6 to B7 struck together with the left hand
    let ok = 0, all = 0; for (const l of [[48], [48, 55], [45, 52, 57], [36, 48, 52, 55]]) for (let p = 84; p < 108; p += 3) { all++; if (listen([p, ...l].map((q, i) => ({ p: q, t: 0.5 + i * 0.004, v: 0.4 })), () => [p, ...l], 1.1, { ...o, thud: 1, level: 0.1, seed: p }).some(e => e.k === 'hit' && e.p === p)) ok++; }
    score(`${timbre} high key over a left-hand chord`, ok, all, 0.9);
  }
  { // a chord whose lower notes follow so fast that the first are not judged yet, over keys the pedal still holds
    let ok = 0, all = 0; for (const [now, roll] of [[[70, 84, 87], [77, 80]], [[78, 89], [80, 85]], [[77, 87], [80, 84]]]) for (const gap of [0.06, 0.075, 0.1]) for (let seed = 0; seed < 4; seed++) { const q = [...now, ...roll], ring = [87, 85].map((p, i) => ({ p, t: 0.2 + i * 0.3, d: 3, v: 0.3 })), ev = listen([...ring, ...now.map(p => ({ p, t: 1, d: 3, v: 0.4 })), ...roll.map((p, i) => ({ p, t: 1 + gap * (i + 1), d: 3, v: 0.35 }))], t => t < 0.9 ? [] : q, 1.8, { ...o, thud: 1, level: 0.12, seed }); all++; if (q.every(p => ev.some(e => e.k === 'hit' && e.p === p))) ok++; }
    score(`${timbre} rolled high chord heard whole`, ok, all, 0.85);
  }
  { // free listening names the key
    let ok = 0; for (const p of range) { const ev = listen([{ p, t: 0.5 }], () => null, 1.1, { ...o, seed: p }), h = ev.find(e => e.k === 'heard'); if (h && h.ps.length === 1 && h.ps[0] === p) ok++; else if (verbose) console.log('  free', nm(p), h && h.ps.map(nm).join('+')); }
    score(`${timbre} free listening names one key`, ok, range.length, 0.85);
  }
}
{ // silence, noise, talking-like sound must not count
  let n = 0; for (let s = 0; s < 6; s++) n += listen([], () => [60, 64, 67], 4, { timbre: 'real', seed: s, noise: 0.004 }).length;
  score('quiet room gives nothing', n ? 0 : 1, 1, 1, `events ${n}`);
}
{ const t = Date.now(), ear = new Ear(48000), start = Date.now() - t, x = room(render(piano, [...Array(20)].map((_, i) => ({ p: 50 + i, t: i * 0.25 })), 5), rng(1)); ear.want = [60, 64]; const u = Date.now(); for (let i = 0; i < x.length; i += 1024) ear.push(x.subarray(i, i + 1024)); console.log(`start ${start} ms; 5 s of sound takes ${Date.now() - u} ms`); }
process.exit(results.every(Boolean) ? 0 : 1);
