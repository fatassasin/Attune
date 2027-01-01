/* Learning the white keys: which letter a key is, and where it sits on the staff.
   Every link (key and letter, dot and key, key and dot, letter and key) is remembered on its own. A link answered well
   comes back after a longer and longer time; one that was missed comes back at once. */
(function (root) {
'use strict';
const SEC = 1000, MIN = 60 * SEC, DAY = 24 * 60 * MIN;
/* how long a link rests after it was known, by how often it was known in a row */
const REST = [12 * SEC, 40 * SEC, 4 * MIN, 20 * 60 * MIN, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY, 80 * DAY], KNOWN = 3, ROUND = 20;
/* middle C first, then outwards, so that each new key is next to one already known */
const ORDER = [60, 62, 64, 65, 67, 69, 71, 72, 59, 57, 55, 53, 52, 50, 48, 74, 76, 77, 79, 81, 83, 84, 47, 45, 43, 41, 40, 38, 36];
/* b: a key lights up, say its letter   a: a dot on the staff, press its key   c: a key lights up, find its dot   d: a letter, press it anywhere */
const KINDS = ['b', 'a', 'c', 'd'], LETTER = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
const letter = p => LETTER[p % 12], step = p => Math.floor(p / 12) * 7 + 'CDEFGAB'.indexOf(letter(p)), id = (kind, p) => kind + (kind === 'd' ? p % 12 : p);

const WHERE = { C: '两个黑键的左边', D: '两个黑键的中间', E: '两个黑键的右边', F: '三个黑键的左边', G: '三个黑键里左边那条缝', A: '三个黑键里右边那条缝', B: '三个黑键的右边' }, NUM = ['', '一', '二', '三', '四', '五'];
function place(p) { /* the name of its line or space */
  if (p === 60) return '两行谱正中间的短线，叫中央 C'; const high = p > 60, n = step(p) - (high ? 37 : 25), s = high ? '高音谱' : '低音谱';
  if (p === 67) return '高音谱第二线，谱号绕着它转'; if (p === 53) return '低音谱第四线，谱号两个点夹着它';
  if (n >= 0 && n <= 8) return s + '第' + NUM[(n >> 1) + 1] + (n % 2 ? '间' : '线'); const k = n < 0 ? -n : n - 8; return s + (n < 0 ? '下面' : '上面') + (k === 1 ? '，紧挨着谱' : `加${NUM[k >> 1]}条短线${k % 2 ? '再过去' : ''}`);
}

class Learn {
  constructor(saved, now = Date.now, rand = Math.random) { const s = saved || {}; this.keys = (s.keys || []).filter(p => ORDER.includes(p)); this.links = s.links || {}; this.now = now; this.rand = rand; this.last = null; this.lastKind = ''; }
  get data() { return { keys: this.keys, links: this.links }; }
  link(kind, p) { return this.links[id(kind, p)]; }
  /* 0 to 1: how firmly a key is known; the weakest of its links counts most */
  firm(p) { if (!this.keys.includes(p)) return 0; const l = KINDS.map(k => Math.min(1, (this.link(k, p) || { level: 0 }).level / 5)); return 0.5 * Math.min(...l) + 0.5 * l.reduce((a, b) => a + b) / l.length; }
  get known() { return this.keys.filter(p => KINDS.every(k => this.link(k, p).level >= KNOWN)).length; }
  due(at = this.now()) { return this.all().filter(q => q.link.due <= at).length; }
  all() { const seen = new Set(), out = []; this.keys.forEach(p => KINDS.forEach(k => { const i = id(k, p); if (!seen.has(i)) { seen.add(i); out.push({ kind: k, p, link: this.links[i] }); } })); return out; }

  next() {
    const now = this.now(), all = this.all(), weak = all.filter(q => q.link.level < KNOWN).length, fresh = ORDER.find(p => !this.keys.includes(p));
    const other = all.filter(q => q.p !== this.last), pool = other.length ? other : all, due = pool.filter(q => q.link.due <= now).sort((a, b) => a.link.level - b.link.level || a.link.due - b.link.due);
    let q; if (fresh && weak < 9 && !due.length) q = { kind: 'new', p: fresh };
    else { const from = due.length ? due : pool.slice().sort((a, b) => a.link.due - b.link.due), few = from.slice(0, 4), turn = few.filter(z => z.kind !== this.lastKind); q = (turn.length ? turn : few)[0]; if (q.kind === 'd') { /* any known key with that letter */ const same = this.keys.filter(p => p % 12 === q.p % 12); q = { ...q, p: same[Math.floor(this.rand() * same.length)] }; } }
    this.last = q.p; this.lastKind = q.kind; return q.kind === 'c' ? { kind: q.kind, p: q.p, dots: this.dots(q.p) } : { kind: q.kind, p: q.p };
  }
  /* four places to choose from: the right one and the ones it is easily taken for */
  dots(p) { const i = ORDER.slice().sort((a, b) => a - b), at = i.indexOf(p), near = [1, -1, 2, -2, 3, -3, 4, -4].map(d => i[at + d]).filter(q => q !== undefined).slice(0, 5), out = [p]; while (out.length < 4) out.push(near.splice(Math.floor(this.rand() * near.length), 1)[0]); for (let k = 3; k > 0; k--) { const j = Math.floor(this.rand() * (k + 1)); [out[k], out[j]] = [out[j], out[k]]; } return out; }

  meet(p) { const now = this.now(); if (!this.keys.includes(p)) this.keys.push(p); KINDS.forEach((k, i) => { const n = id(k, p); if (!this.links[n]) this.links[n] = { level: 0, due: now + i * 4 * SEC }; }); }
  /* ms: how long the answer took. A slow answer was worked out, not known, so it does not earn a longer rest */
  answer(q, right, ms) {
    const l = this.link(q.kind, q.p), now = this.now(); if (!l) return;
    if (!right) { l.level = Math.max(0, Math.min(l.level, 4) - 2); l.due = now + 8 * SEC; return; }
    if (l.due > now + REST[l.level] * 0.25) return; /* asked early to fill the time: its real turn still comes */
    if (ms < 5000 || l.level < 1) l.level = Math.min(REST.length - 1, l.level + 1); l.due = now + REST[l.level] * (0.9 + 0.2 * this.rand());
  }
}
const api = { Learn, ORDER, KINDS, ROUND, KNOWN, REST, letter, step, where: p => WHERE[letter(p)], place };
if (typeof module !== 'undefined') module.exports = api; else root.Teach = api;
})(this);
