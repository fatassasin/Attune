// The white-key lessons: what is asked when. Run: node tests/learn.test.js
const assert = require('assert'), { Learn, ORDER, KINDS, letter, step, place, where } = require('../web/learn.js'), { rng } = require('./piano.js');
const DAY = 864e5;

assert.deepStrictEqual([60, 62, 64, 65, 67, 69, 71].map(letter).join(''), 'CDEFGAB'); assert.strictEqual(step(64), 37); assert.strictEqual(step(43), 25); assert.strictEqual(new Set(ORDER).size, 29);
assert.strictEqual(place(64), '高音谱第一线'); assert.strictEqual(place(65), '高音谱第一间'); assert.strictEqual(place(77), '高音谱第五线'); assert.strictEqual(place(57), '低音谱第五线'); assert.strictEqual(place(43), '低音谱第一线'); assert.strictEqual(place(59), '低音谱上面，紧挨着谱'); assert.strictEqual(place(81), '高音谱上面加一条短线'); assert.strictEqual(place(83), '高音谱上面加一条短线再过去'); assert.strictEqual(place(40), '低音谱下面加一条短线'); ORDER.forEach(p => assert(where(p) && place(p) && !/undefined/.test(place(p))));

// A learner who forgets along the usual spaced-repetition curve. s: days until 9 in 10 are still remembered. It starts at
// 0.1, a quarter of what that model gives a badly learnt card, because the keys are easy to mix up.
function course(days, minutes, seed) {
  let t = Date.UTC(2027, 0, 1); const r = rng(seed), mem = {}, L = new Learn(null, () => t, r), log = [];
  const recall = (k, now) => { const m = mem[k]; return m ? 1 / Math.sqrt(1 + 19 / 81 * (now - m.at) / DAY / m.s) : 0; };
  for (let d = 0; d < days; d++) {
    const end = t + minutes * 6e4; let n = 0, ok = 0, back = false;
    while (t < end) {
      const q = L.next(); assert(q.p >= 36 && q.p <= 84); if (q.kind === 'c') { assert.strictEqual(new Set(q.dots).size, 4); assert(q.dots.includes(q.p)); }
      if (q.kind === 'new') { t += 6000; L.meet(q.p); KINDS.forEach(k => mem[k + q.p] = mem[k + q.p] || { at: t, s: 0.1 }); continue; }
      const k = q.kind + q.p, chance = Math.max(recall(k, t), q.kind === 'b' ? 0.14 : q.kind === 'c' ? 0.25 : 0), right = r() < chance, ms = 1200 + (1 - chance) * 5000; t += ms + 900; n++; if (right) ok++;
      const m = mem[k] = mem[k] || { at: t, s: 0.1 }; if (right) m.s *= 1.05 + 12 * (1 - recall(k, t)); else m.s = Math.max(0.05, m.s * 0.4); m.at = t; L.answer(q, right, ms);
    }
    log.push({ day: d + 1, asked: n, right: Math.round(ok / Math.max(1, n) * 100), met: L.keys.length, known: L.known }); t += DAY - minutes * 6e4;
  }
  return { log, L };
}
const { log, L } = course(30, 8, 3); console.log('8 minutes a day:'); log.filter(d => [1, 2, 3, 5, 7, 14, 21, 30].includes(d.day)).forEach(d => console.log(`  day ${d.day}: ${d.asked} asked, ${d.right}% right, met ${d.met}, known ${d.known} of 29`));
assert(log[0].met >= 3 && log[0].met <= 14, 'first day pace'); assert(log[29].known >= 20, 'most keys known after a month'); assert(log.every(d => d.right > 60), 'never mostly wrong');

{ // a miss comes back soon, a known one later; the same key is not asked twice in a row; what is saved can be read again
  let t = 1e12; const A = new Learn(null, () => t, rng(1)); let prev = null; for (let i = 0; i < 200; i++) { const q = A.next(); if (A.keys.length > 1) assert(q.p !== prev, 'same key twice'); prev = q.p; if (q.kind === 'new') A.meet(q.p); else A.answer(q, i % 7 > 0, 1500); t += 3000; }
  const q = { kind: 'a', p: 60 }, l = A.link('a', 60); l.level = 5; l.due = t; A.answer(q, true, 1500); assert(l.level === 6 && l.due > t + 10 * DAY); A.answer(q, false, 1500); assert(l.level === 2 && l.due <= t + 1e4); l.due = t; A.answer(q, true, 9000); assert(l.level === 2, 'a slow answer stays'); l.level = 3; l.due = t + 1e9; A.answer(q, true, 900); assert(l.level === 3, 'too early earns nothing');
  const B = new Learn(JSON.parse(JSON.stringify(A.data)), () => t, rng(1)); assert(B.keys.length === A.keys.length && B.known === A.known && B.next()); assert.strictEqual(new Learn({}).next().p, 60);
}
console.log('lesson tests pass');
