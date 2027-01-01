// Run: node tests/song.test.js
const assert = require('assert'), S = require('../web/song.js');
const vl = n => { const o = [n & 127]; while (n >>= 7) o.unshift(n & 127 | 128); return o; }, u32 = n => [n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255];
// events: [tick, ...bytes]
const track = ev => { let t = 0; const d = []; ev.slice().sort((a, b) => a[0] - b[0]).forEach(([at, ...b]) => { d.push(...vl(at - t), ...b); t = at; }); d.push(0, 0xff, 0x2f, 0); return [0x4d, 0x54, 0x72, 0x6b, ...u32(d.length), ...d]; };
const midi = (fmt, ppq, tracks) => Uint8Array.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, fmt, 0, tracks.length, ppq >> 8, ppq & 255, ...tracks.flatMap(track)]);
const note = (p, s, e, c = 0, v = 80) => [[s, 0x90 | c, p, v], [e, 0x80 | c, p, 0]];
const name = t => [0, 0xff, 3, t.length, ...Buffer.from(t)];

{ // two tracks, tempo, 3/4, key signature
  const m = midi(1, 480, [[[0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20], [0, 0xff, 0x58, 4, 3, 2, 24, 8], [0, 0xff, 0x59, 2, 0xff, 0], [1440, 0xff, 0x51, 3, 0x0f, 0x42, 0x40]], [...note(65, 0, 470), ...note(69, 480, 950), ...note(70, 960, 1910)], [...note(41, 0, 1430), ...note(48, 1440, 2870)]]);
  const s = S.fromMidi(m, 'x'), b = S.build(s);
  assert.deepEqual(s.sig, [[0, 3, 4]]); assert.equal(s.key, -1); assert.equal(s.bpm[0][1], 120); assert.equal(S.bpmAt(s, 3), 60);
  assert.equal(b.bars.length, 2); assert.deepEqual(b.groups[0].n.map(n => n.h).sort(), ['l', 'r']);
  assert.equal(S.spell(70, s.key).name, 'B♭'); assert.deepEqual(b.chords.r[2].w.map(w => [w.s, w.d]), [[2, 1], [3, 1]], 'long note is tied over the bar line');
}
{ // one track is split between hands; running status and velocity-0 note off
  const ev = []; for (let i = 0; i < 8; i++) { ev.push([i * 240, 0x90, 72 + (i % 3), 70], [i * 240 + 200, 0x90, 72 + (i % 3), 0]); if (i % 4 === 0) ev.push(...note(43, i * 240, i * 240 + 900), ...note(50, i * 240, i * 240 + 900)); }
  const b = S.build(S.fromMidi(midi(0, 480, [ev]), 'x')); assert(b.notes.every(n => (n.p < 60) === (n.h === 'l'))); assert.equal(b.chords.r.length, 8); assert.equal(b.chords.r[0].w[0].d, 0.5);
}
{ // sloppy timing snaps to the grid, triplets stay triplets
  const b = S.build(S.fromMidi(midi(1, 480, [[...note(72, 6, 230), ...note(74, 251, 470), ...note(76, 471, 620), ...note(77, 640, 790), ...note(79, 800, 950)]]), 'x'));
  assert.deepEqual(b.chords.r.map(c => +c.s.toFixed(3)), [0, 0.5, 1, 1.333, 1.667]); assert(b.chords.r[3].w[0].third);
}
{ // named hands win over pitch; drums and other instruments are left out; leading silence is trimmed
  const m = midi(1, 96, [[name('Left hand'), ...note(72, 768, 800)], [name('Right hand'), ...note(60, 768, 800, 1)], [[0, 0xc2, 40], ...note(80, 768, 900, 2)], [...note(38, 0, 20, 9)]]);
  const s = S.fromMidi(m, 'x'), b = S.build(s); assert.deepEqual(b.notes.map(n => [n.p, n.h, n.s]), [[60, 'r', 0], [72, 'l', 0]]);
}
assert.throws(() => S.fromMidi(Uint8Array.from([1, 2, 3, 4, 5]), 'x'), /不是 MIDI/); assert.throws(() => S.fromMidi(midi(0, 96, [[]]), 'x'), /没有音符/);
{ // damaged file: cut short, must not hang
  const m = midi(0, 96, [[...note(60, 0, 96), ...note(62, 96, 192)]]); for (let n = 14; n < m.length; n++) try { S.fromMidi(m.slice(0, n), 'x'); } catch (e) { assert(e.message, 'has a message'); }
}
for (const o of S.OURS) { // built-in songs fill their bars and both hands end together
  const b = S.build(o); for (const h of ['r', 'l']) { const e = Math.max(...b.chords[h].map(c => c.s + c.d)); assert(Math.abs(e - b.end) < 1e-6, `${o.name} ${h} ends at ${e}, not ${b.end}`); }
  b.all.forEach(c => c.w.forEach(w => { const bar = b.bars[S.barAt(b, w.s)]; assert(w.s + w.d <= bar.s + bar.d + 1e-3); }));
  console.log(o.name, b.bars.length, 'bars', b.notes.length, 'notes');
}
{ // a chord rolled quickly is one group, slower or repeated keys are not
  const g = (notes, bpm = 100) => S.build({ id: 'x', name: 'x', bpm: [[0, bpm]], sig: [[0, 4, 4]], key: 0, notes }).groups.map(q => q.n.length).join();
  assert(g([[70, 0, 3, 1], [84, 0, 0.5, 0], [87, 0, 0.5, 0], [77, 0.125, 2.8, 1], [80, 0.25, 2.7, 1], [85, 0.5, 0.5, 0]]) === '5,1');
  assert(g([[60, 0, 0.25, 0], [62, 0.25, 0.25, 0], [64, 0.5, 0.25, 0]]) === '1,1,1'); assert(g([[60, 0, 0.1, 0], [60, 0.125, 0.1, 0]]) === '1,1'); assert(g([[60, 0, 1, 0], [64, 0.125, 1, 0], [67, 0.25, 1, 0]], 40) === '2,1');
}
console.log('song tests pass');
