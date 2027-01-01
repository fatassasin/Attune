/* Screens, practice logic and the link to the iPad/iPhone side. */
(function () {
'use strict';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const app = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.app, tell = (what, o = {}) => app && app.postMessage({ do: what, ...o });
const SV = {
  A: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M4 20 12 4l8 16M7 15h10"/></svg>', B: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="4.5" height="10" rx="1.5"/><rect x="9.75" y="9" width="4.5" height="12" rx="1.5"/><rect x="16.5" y="5" width="4.5" height="7" rx="1.5"/></svg>', C: '<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="8" cy="18" rx="4.6" ry="3.4" transform="rotate(-18 8 18)"/><path d="M11 17V3h2.2c.5 3.5 5.3 4.5 4.8 9-1.2-2.5-3.3-3-4.8-3.2V17z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m15 4-8 8 8 8"/></svg>', re: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M5 8.5A8 8 0 1 1 4 13M5 3v6h6"/></svg>', pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>', play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
  set: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h7M17 7h3M4 17h3M13 17h7"/><circle cx="14" cy="7" r="2.6"/><circle cx="10" cy="17" r="2.6"/></svg>', mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg>' };
const MODES = [['A', '大字'], ['B', '瀑布'], ['C', '乐谱']], isB = p => [1, 3, 6, 8, 10].includes(p % 12), nm = p => Song.spell(p, sc ? sc.key : 0).name + (Math.floor(p / 12) - 1), white = p => Math.floor(p / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][p % 12];
const modes = `<div class="seg modes" role="group" aria-label="学习方式">${MODES.map(([k, n]) => `<button data-m="${k}">${SV[k]}${n}</button>`).join('')}</div>`;

/* ---------- saved things ---------- */
let kept = {}; try { kept = window.__store || JSON.parse(localStorage.attune || '{}'); } catch (e) { kept = {}; }
const pref = Object.assign({ theme: 't1', mode: 'B', hand: 'b', speed: 0.7, other: false, sense: 1, debug: false, sound: 'grand' }, kept.pref), mineSongs = Array.isArray(kept.songs) ? kept.songs : [], past = kept.past || {}, tune = kept.tune || {}, learn = new Teach.Learn(kept.learn);
if (!Piano.VOICES[pref.sound]) pref.sound = 'grand';
let saver; const keep = () => { clearTimeout(saver); saver = setTimeout(flush, 300); }, flush = () => { const data = JSON.stringify({ pref, songs: mineSongs, past, tune, learn: learn.data }); if (app) tell('save', { data }); else try { localStorage.attune = data; } catch (e) { say('存不下了，请删掉几首曲子'); } };
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) { setDemo(false); flush(); } });
const songs = () => [...Song.OURS, ...mineSongs];

/* ---------- page ---------- */
document.body.innerHTML = `
<main id="home" class="port"><div class="scr lib"><div class="top"><header><h1>Attune</h1><button class="ib" data-a="set" aria-label="设置">${SV.set}</button></header><div class="lab">用什么方式学</div>${modes}<button class="song keys" data-a="keys"><b>认白键</b><small></small></button></div>
<div class="list"><div class="lab"><span>我的曲子</span><button data-a="edit" hidden>编辑</button></div><div class="songs"></div></div>
<div class="foot"><button class="imp" data-a="import">导入 MIDI</button><button class="ib try" data-a="free" aria-label="试音">${SV.mic}</button></div></div></main>
<main id="play" hidden><div class="scr"><div class="con"><div class="info"><button class="ib back" data-a="back" aria-label="返回曲库">${SV.back}</button><button class="lcd" data-a="lcd"><b></b><span class="cnt"></span><span class="ear"><i><u></u><u></u><u></u><u></u><u></u></i><span class="st" aria-live="polite"></span></span></button></div>
<div class="ctl">${modes}<div class="seg hands" role="group" aria-label="练哪只手"><button data-h="l">左手</button><button data-h="b">双手</button><button data-h="r">右手</button></div><div class="spd" role="slider" tabindex="0" aria-label="速度" aria-valuemin="30" aria-valuemax="120"><i class="knob"></i><span class="spv"></span></div><button class="ib re" data-a="again" aria-label="重来">${SV.re}</button><button class="ib pl" data-a="demo"></button></div></div>
<div class="stage"><canvas></canvas><div class="quiz" hidden><p class="ask"></p><div class="pick"></div><p class="why"></p></div><div class="end" hidden><b></b><p></p><div><button class="imp more" data-a="again"></button><button class="imp quiet" data-a="back">返回</button></div></div></div><div class="kb"></div></div></main>
<dialog id="set"><div class="lab">外观</div><div class="looks"><button data-t="t1"><i class="t1"><u></u><u></u><u></u></i>碳黑</button><button data-t="t2"><i class="t2"><u></u><u></u><u></u></i>玻璃</button></div>
<div class="lab">App 的琴声</div><div class="seg sense">${Object.entries(Piano.VOICES).map(([k, v]) => `<button data-voice="${k}">${v.name}</button>`).join('')}</div><p class="about"></p>
<div class="lab">听琴的灵敏度</div><div class="seg sense"><button data-s="0.5">低</button><button data-s="1">中</button><button data-s="2">高</button></div><p>弹得轻听不到就调高，旁边吵就调低。</p>
<label class="sw"><span>单手练习时，App 弹另一只手<small>戴耳机最好，外放可能会被麦克风听进去。</small></span><input type="checkbox" id="other"></label><label class="sw dbg" hidden><span>调试记录<small>练琴时把麦克风的声音和屏幕上显示的键存在这台设备里，用来找出哪里听不准。只留最近 10 次。</small></span><input type="checkbox" id="debug"></label><button class="imp" data-a="shut">好了</button></dialog>
<div id="say" role="status"></div><input id="file" type="file" accept=".mid,.midi,audio/midi" hidden>`;
const home = $('#home'), play = $('#play'), stage = $('.stage'), canvas = $('canvas'), kb = $('.kb'), dlg = $('#set');
let sayer; function say(m) { const e = $('#say'); e.textContent = m; e.classList.add('on'); clearTimeout(sayer); sayer = setTimeout(() => e.classList.remove('on'), 3600); }

/* ---------- home ---------- */
function thumb(s) { const ns = s.notes.filter(n => n[1] < 16), T = Math.max(4, ...ns.map(n => n[1] + n[2])), ps = ns.map(n => n[0]), lo = Math.min(...ps), hi = Math.max(...ps, lo + 12); return `<svg viewBox="0 0 96 34" fill="currentColor" aria-hidden="true">${ns.slice(0, 90).map(([p, b, d, h]) => `<rect x="${(b / T * 96).toFixed(1)}" y="${(30 - (p - lo) / (hi - lo) * 28).toFixed(1)}" width="${Math.max(1.5, Math.min(d, T - b) / T * 96 - 1).toFixed(1)}" height="2.8" rx="1"${h ? ' opacity=".6"' : ''}/>`).join('')}</svg>`; }
const note = s => { const p = past[s.id]; return !p ? (s.when ? '导入于 ' + s.when : '还没开始') : p.bar ? `练到第 ${p.bar + 1} 小节` : p.clean ? '全部弹对过' : p.done ? '弹完过' : '还没开始'; };
let editing = false;
const whites = () => Teach.ORDER.slice().sort((a, b) => a - b);
function drawKeys() {
  const b = $('.keys'), n = learn.known, due = learn.due(); $('small', b).textContent = !learn.keys.length ? '从中央 C 开始，每天几分钟' : n + due === 0 ? '刚学了几个，接着练' : `认得 ${n} 个${due ? `，有 ${due} 题该复习` : '，现在没有要复习的'}`;
  const old = $('svg', b); if (old) old.remove(); b.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 96 34" fill="currentColor" aria-hidden="true">${whites().map((p, i) => `<rect x="${(i * 3.31).toFixed(2)}" y="5" width="2.5" height="24" rx="1" opacity="${(0.16 + 0.84 * learn.firm(p)).toFixed(2)}"/>`).join('')}</svg>`);
}
function drawHome() {
  drawKeys();
  const box = $('.songs'); box.textContent = ''; if (!mineSongs.length) editing = false; $('[data-a=edit]').hidden = !mineSongs.length; $('[data-a=edit]').textContent = editing ? '完成' : '编辑';
  songs().forEach(s => { const row = document.createElement('div'), b = document.createElement('button'), n = document.createElement('b'), m = document.createElement('small'); row.className = 'row'; b.className = 'song' + (kept.last === s.id || pref.last === s.id ? ' on' : ''); b.dataset.song = s.id; n.textContent = s.name; m.textContent = note(s); b.append(n, m); b.insertAdjacentHTML('beforeend', thumb(s)); row.append(b); if (editing && s.when) { const x = document.createElement('button'); x.className = 'del'; x.dataset.del = s.id; x.textContent = '删除'; x.setAttribute('aria-label', '删除 ' + s.name); row.append(x); } box.append(row); });
}
function addMidi(name, bytes) {
  let s; try { s = Song.fromMidi(bytes, name.replace(/\.(midi?|kar)$/i, '')); Song.build(s); } catch (e) { return say(e.message && /[一-龥]/.test(e.message) ? e.message : '这个文件读不出来，可能坏了'); }
  s.id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e3); const d = new Date(); s.when = `${d.getMonth() + 1} 月 ${d.getDate()} 日`; mineSongs.push(s); flush(); if (song || free || quiz) leave(); drawHome(); $('.songs').lastChild.scrollIntoView({ block: 'nearest' }); say(`已导入《${s.name}》`);
}

/* ---------- practice ---------- */
let song = null, sc = null, free = false, t = 0, gi = 0, hits = new Set(), bad = null, badAt = 0, heard = null, heardAt = -1e4, over = false, slips = 0, wanted = [], glow = new Map(), freeSet = [], dirty = true, view = null, mic = 'off', quietTill = 0, startedAt = 0, demo = false, demoFrom = 0, struck = 0, hold = 0, quiz = null;
const mine = h => pref.hand === 'b' || h === pref.hand, need = g => g ? g.n.filter(n => mine(n.h)) : [];
/* debug recording: every line carries the position in the recorded sound it belongs to */
let rec = false, pos = 0, shown = '';
const log = o => { if (rec) tell('log', { line: JSON.stringify({ n: ear.it ? ear.it.base + ear.it.done * ear.it.m : pos, ...o }) }); };
const seen = e => o => { if (rec) log({ see: { at: e.base + o.at * e.m, pass: o.pass, top: +o.top.toPrecision(3), floor: +o.floor.toPrecision(3), keys: [...o.s].map((v, i) => [21 + i, +v.toFixed(3), o.cents[i]]).filter(k => k[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 8) } }); };
const ear = { it: null, make(rate) { const e = new Ear(rate, { hit: (p, v, w) => { log({ hit: p, v: +v.toFixed(3) }); if (w === wanted && !over) press(p, true); }, wrong: p => { log({ wrong: p }); if (!over && !demo && performance.now() > quietTill) press(p, true); }, heard: (ps, last) => { if (last) log({ heard: ps }); if (quiz) { if (last && performance.now() > quietTill) hearQuiz(ps); } else if (free) { ps.forEach(p => { heard = p; }); heardAt = performance.now(); if (last) { freeSet = ps; ui(); } } } }); e.rate = rate; e.base = pos; e.tune = tune; e.trace = seen(e); e.gain = pref.sense; e.want = wanted; return this.it = e; } };
function sound(x, rate) { const e = ear.it && ear.it.rate === rate ? ear.it : ear.make(rate); e.push(x); }
function aim() { wanted = quiz ? quizWants() : free ? null : over || demo || !song ? [] : need(sc.groups[gi]).map(n => n.p); if (ear.it) ear.it.want = wanted; log({ want: wanted, gi }); }
/* d: seconds until the key is let go */
function tone(p, v, d = 1.4) { log({ tone: p }); quietTill = performance.now() + 450; if (ear.it) { const e = ear.it; e.mask.add(p); clearTimeout(tone[p]); tone[p] = setTimeout(() => e.mask.delete(p), 700); } if (app) tell('tone', { p, v, d, s: pref.sound }); else Web.play(p, v, d); }
function sample() { clearTimeout(sample.t); const tune = [[48, 0], [55, 0.28], [64, 0.56], [67, 0.84], [72, 1.12], [60, 1.12]], from = performance.now(); let i = 0; const go = () => { while (tune[i] && performance.now() - from >= tune[i][1] * 1000) tone(tune[i++][0], 0.75, 2.4 - tune[i - 1][1]); if (tune[i]) sample.t = setTimeout(go, 20); }; go(); }
/* in a chord of four or more, one key the microphone could not make out does not hold the player up */
function press(p, fromMic) {
  if (!fromMic) tone(p, 0.8); if (demo) return; heard = p; heardAt = performance.now(); if (quiz) return pressQuiz(p, fromMic);
  if (free) { freeSet = [p]; return ui(); } if (over) return;
  const g = sc.groups[gi], q = need(g); if (!q.length) return ui();
  if (q.some(n => n.p === p)) { hits.add(p); bad = null; if (q.every(n => hits.has(n.p))) next(); else if (fromMic && q.length > 3 && hits.size === q.length - 1) { const at = gi; setTimeout(() => { if (song && gi === at && !over && hits.size === q.length - 1) { next(); ui(); } }, 350); } }
  else if (!glow.has(p)) { if (bad !== p) slips++; bad = p; badAt = performance.now(); }
  ui();
}
/* the next notes are listened for at once; the keys just played stay down a moment so the player sees they were right */
function next() { const g = sc.groups[gi], till = performance.now() + 240; need(g).forEach(n => glow.set(n.p, { till, h: n.h })); if (pref.other) g.n.forEach(n => { if (!mine(n.h)) tone(n.p, 0.5, held(n)); }); gi++; hits.clear(); bad = null; aim(); mark(); }
function mark() { const g = sc.groups[gi], p = past[song.id] || (past[song.id] = {}), b = g ? Song.barAt(sc, g.s) : 0; if (p.bar !== b) { p.bar = b; keep(); } }
function seek(b) { t = Math.max(0, Math.min(sc.end, b)); gi = sc.groups.findIndex(g => g.s >= t - 1e-3); if (gi < 0) gi = sc.groups.length - 1; startedAt = Math.max(startedAt, gi); hits.clear(); glow.clear(); bad = null; over = false; if (demo) { struck = sc.notes.findIndex(n => n.s >= t - 1e-3); if (struck < 0) struck = sc.notes.length; demoFrom = t; } aim(); ui(); }
/* the App plays the song itself. Stopped half way, the player goes on from there; played to the end, it goes back to where it began */
function setDemo(on, back) {
  if (!song || on === demo) return; const was = startedAt; if (on && over) seek(0);
  demo = on; if (app) { tell('out', { on }); hold = on ? performance.now() + 1500 : 0; if (!on) quietTill = performance.now() + 700; } seek(back ? demoFrom : t); startedAt = was; if (!on) mark();
}
const held = n => Math.max(0.16, n.d * 60 / (Song.bpmAt(song, n.s) * pref.speed));
function strike(n) {
  if (!mine(n.h)) return pref.other && tone(n.p, 0.4, held(n));
  tone(n.p, n.h === 'l' ? 0.58 : 0.8, held(n)); glow.set(n.p, { till: performance.now() + Math.max(90, held(n) * 1000 - 50), h: n.h });
}
function again() { if (quiz) return round(); startedAt = 0; slips = 0; heard = null; seek(0); startedAt = 0; mark(); ui(); }
function finish() { over = true; const p = past[song.id] || (past[song.id] = {}); p.bar = 0; p.done = (p.done || 0) + 1; if (!slips && !startedAt && pref.hand === 'b') p.clean = true; keep(); aim(); $('.end b').textContent = '弹完了'; $('.more').textContent = '再来一遍'; $('.end p').textContent = slips ? `弹错 ${slips} 次` : '一个都没弹错'; ui(); }

function open(id) {
  const keys = id === 'keys'; free = id === null; song = free || keys ? null : songs().find(s => s.id === id); if (!free && !keys && !song) return; quiz = keys ? {} : null; sc = song ? Song.build(song) : null; if (song) pref.last = id;
  if (sc && ['l', 'r'].includes(pref.hand) && !sc.chords[pref.hand].length) pref.hand = 'b';
  freeSet = []; heard = null; slips = 0; over = demo = false; hits.clear(); glow.clear(); view = null; gi = 0; t = 0;
  home.hidden = true; play.hidden = false; play.classList.toggle('free', free || keys); $('.lcd b').textContent = free ? '试音' : keys ? '认白键' : song.name; startedAt = 0; if (keys) round(); else if (!free) seek(past[song.id] && past[song.id].bar ? sc.bars[Math.min(past[song.id].bar, sc.bars.length - 1)].s : 0); else aim();
  tell('orient', { land: true }); tell('awake', { on: true }); listen(true); aim(); keep(); layout(); ui();
}
function leave() { demo = false; listen(false); tell('awake', { on: false }); tell('orient', { land: false }); song = sc = quiz = null; free = false; play.hidden = true; home.hidden = false; layout(); drawHome(); ui(); }

/* ---------- learning the white keys ---------- */
/* quiz: {q: the question, at, missAt, done: when it was answered, stay: how long the answer is shown, no: wrong answers, asked, right, was: keys known before} */
const ASK = { new: '新的键，弹一下', b: '亮着的键叫什么？', a: '按这个音', c: '亮着的键在谱上哪里？', d: '' }, LET = [0, 2, 4, 5, 7, 9, 11], fits = p => quiz.q.kind === 'd' ? p % 12 === quiz.q.p % 12 : p === quiz.q.p;
function round() { over = false; quiz = { asked: 0, right: 0, was: learn.known }; heard = null; nextQuiz(); }
function nextQuiz() {
  if (quiz.asked >= Teach.ROUND) { over = true; quiz.q = null; quiz.done = 0; keep(); aim(); const n = learn.known - quiz.was; $('.end b').textContent = `答对 ${quiz.right} / ${Teach.ROUND}`; $('.more').textContent = '再来一轮'; $('.end p').textContent = (n > 0 ? `又记住了 ${n} 个键。` : '') + '琴键上的字母越清楚，你记得越牢。'; return ui(); }
  const met = learn.keys.length; Object.assign(quiz, { q: learn.next(), at: performance.now(), missAt: 0, done: 0, stay: 0, no: [] }); bad = null; quiz.help = quiz.q.kind === 'new' ? 2 : 2 - Math.min(2, learn.link(quiz.q.kind, quiz.q.p).level); aim(); if (!view || !view.P && quiz.q.p && !view.keys.has(quiz.q.p)) layout(); else ui();
}
const quizWants = () => over || !quiz.q || quiz.done || 'bc'.includes(quiz.q.kind) ? [] : quiz.q.kind === 'd' ? null : [quiz.q.p];
function missQuiz(p) { const now = performance.now(); quiz.missAt = quiz.missAt || now; if (p !== undefined) { bad = p; badAt = now; } ui(); }
function endQuiz(fromMic, p) { /* a wrong key followed at once by the right one was a slip of the finger or of the ear */
  const now = performance.now(), q = quiz.q, right = !quiz.missAt || fromMic && now - quiz.missAt < 700; bad = null; quiz.done = now; quiz.at2 = p === undefined ? q.p : p;
  if (q.kind === 'new') { learn.meet(q.p); quiz.stay = 1300; } else { learn.answer(q, right, (right ? now : quiz.missAt) - quiz.at); quiz.asked++; if (right) quiz.right++; quiz.stay = right ? 1000 : 2000; } keep(); aim(); ui();
}
function pressQuiz(p, fromMic) { const q = quiz.q; if (!q || quiz.done || over || 'bc'.includes(q.kind)) return ui(); if (fits(p)) endQuiz(fromMic, p); else if (q.kind === 'new') { bad = p; badAt = performance.now(); ui(); } else missQuiz(p); }
function hearQuiz(ps) { const p = ps.find(fits); heard = p === undefined ? ps[0] : p; heardAt = performance.now(); pressQuiz(heard, true); }
function pickQuiz(i) { const q = quiz && quiz.q; if (!q || quiz.done) return; const p = q.kind === 'b' ? LET[i] : q.dots[i]; if (q.kind === 'b' ? p === q.p % 12 : p === q.p) { tone(q.p, 0.8); endQuiz(false); } else { if (!quiz.no.includes(p)) quiz.no.push(p); missQuiz(); } }
/* how a key of the keyboard looks during a question. Letters help at first and go away as the key gets known */
function quizKey(p, c, x) {
  const q = quiz.q, h = p >= 60 ? 'r' : 'l', L = Teach.letter(p), met = learn.keys.includes(p); x = '';
  if (over || !q) { const f = learn.firm(p); return [c + (met ? ' met' : ''), met ? L : '', f]; }
  if (quiz.done) return p === quiz.at2 ? [c + ' ' + h + ' ok', L] : [c, ''];
  if (bad === p) return [c + ' bad', '✕'];
  if (q.kind === 'new' || 'bc'.includes(q.kind) ? p === q.p : quiz.missAt && fits(p)) return [c + ' ' + h, quiz.missAt ? L : q.kind === 'b' ? '?' : q.kind === 'c' ? '' : L];
  return [c, quiz.help && p === 60 && q.kind !== 'b' ? 'C4' : quiz.help > 1 && q.kind === 'a' && met ? L : ''];
}
function drawQuiz() {
  const q = quiz.q, e = $('.quiz'), box = $('.pick'); e.hidden = !q || over; if (!q || over || !view) return; const k = q.kind, shut = quiz.done, lay = Paint.lessonBox(view);
  const name = Teach.letter(q.p); $('.ask').textContent = quiz.missAt && !shut ? { b: `它叫 ${name}，点一下`, c: '在这里，点一下' }[k] || `${name} 在这里，按一下` : k === 'd' ? `按一个 ${name}，哪个都行` : ASK[k]; const at = shut ? quiz.at2 : q.p, tell = shut || quiz.missAt || k === 'new'; $('.why').textContent = tell ? (isB(at) ? '' : `${Teach.letter(at)} 在${Teach.where(at)}。谱上：${Teach.place(at)}`) : '';
  e.style.top = view.ins + 'px'; const key = k + q.p + quiz.at + view.w; if (box.dataset.k !== key) { box.dataset.k = key; box.textContent = ''; box.className = 'pick ' + k; (k === 'b' ? LET : k === 'c' ? q.dots : []).forEach((p, i) => { const b = document.createElement('button'); b.dataset.n = i; if (k === 'b') b.textContent = Teach.letter(p); else b.setAttribute('aria-label', Teach.place(p)); box.append(b); }); }
  const r = k === 'c' ? [lay.c0, lay.top, lay.c1 - lay.c0, lay.h] : [lay.lx - lay.lw / 2, lay.cy - lay.lh / 2, lay.lw, lay.lh]; ['left', 'top', 'width', 'height'].forEach((n, i) => { box.style[n] = r[i] - (i === 1 ? view.ins : 0) + 'px'; });
  $$('button', box).forEach((b, i) => { const p = k === 'b' ? LET[i] : q.dots[i], yes = tell && (k === 'b' ? p === q.p % 12 : p === q.p); b.classList.toggle('yes', !!yes); b.classList.toggle('no', quiz.no.includes(p)); }); box.classList.toggle('shut', k === 'b' && !!shut);
}

/* ---------- microphone ---------- */
const Web = { ac: null, made: new Map(), wake() { if (!this.ac) { this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.out = this.ac.createDynamicsCompressor(); this.out.threshold.value = -6; this.out.ratio.value = 12; this.out.connect(this.ac.destination); } this.ac.resume(); return this.ac; },
  play(p, v, d) { const c = this.wake(), k = pref.sound + p; let b = this.made.get(k); if (!b) { const x = Piano.note(p, pref.sound); b = c.createBuffer(1, x.length, Piano.RATE); b.copyToChannel(x, 0); this.made.set(k, b); } const s = c.createBufferSource(), g = c.createGain(), n = c.currentTime; s.buffer = b; g.gain.setValueAtTime(v, n); g.gain.setTargetAtTime(0, n + d, 0.2); s.connect(g); g.connect(this.out); s.start(); s.stop(n + d + 1.4); },
  async start() { try { this.wake(); const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (!song && !free && !quiz) return s.getTracks().forEach(q => q.stop()); this.s = s; const src = this.ac.createMediaStreamSource(s), n = this.ac.createScriptProcessor(1024, 1, 1); n.onaudioprocess = e => sound(e.inputBuffer.getChannelData(0), this.ac.sampleRate); src.connect(n); n.connect(this.ac.destination); this.n = n; fromApp.mic('on'); } catch (e) { fromApp.mic('denied'); } }, stop() { if (this.n) this.n.disconnect(); if (this.s) this.s.getTracks().forEach(q => q.stop()); this.n = this.s = null; } };
function listen(on) {
  if (app && on && pref.debug) { rec = true; pos = 0; shown = ''; tell('take', { on: true, line: JSON.stringify({ n: 0, song: song ? song.name : quiz ? '认白键' : '试音', key: sc ? sc.key : 0, pref, tune, screen: [innerWidth, innerHeight] }) }); } else if (!on && rec) { rec = false; tell('take', { on: false }); }
  if (app) tell('mic', { on }); else if (on) Web.start(); else Web.stop(); if (!on) mic = 'off'; ear.it = null;
}
window.fromApp = {
  pcm(b64, rate, at = 0) { pos = at; const s = atob(b64), n = s.length >> 1, x = new Float32Array(n); for (let i = 0; i < n; i++) { const v = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; x[i] = (v > 32767 ? v - 65536 : v) / 32768; } if (song || free || quiz) sound(x, rate); },
  mic(state) { mic = state; if (state === 'play') hold = 0; log({ mic: state }); ui(); }, midi(name, b64) { const s = atob(b64); addMidi(name, Uint8Array.from(s, c => c.charCodeAt(0))); }, say, sound };

/* ---------- drawing ---------- */
function ui() {
  dirty = true; const th = pref.theme; document.documentElement.className = th; [$('.scr', home), $('.scr', play), dlg].forEach(e => { e.classList.toggle('t1', th === 't1'); e.classList.toggle('t2', th === 't2'); });
  const on = (sel, f) => $$(sel).forEach(b => b.setAttribute('aria-pressed', !!f(b))); on('[data-m]', b => b.dataset.m === pref.mode); on('[data-h]', b => b.dataset.h === pref.hand); on('[data-t]', b => b.dataset.t === th); on('[data-s]', b => +b.dataset.s === pref.sense); on('[data-voice]', b => b.dataset.voice === pref.sound); $('.about').textContent = Piano.VOICES[pref.sound].about; $('#other').checked = pref.other;
  if (play.hidden) return;
  const q = song && !over && !demo ? need(sc.groups[gi]) : [], left = q.filter(n => !hits.has(n.p)).sort((a, b) => Math.abs(a.p - bad) - Math.abs(b.p - bad));
  if (view) view.keys.forEach((o, p) => {
    const n = q.find(z => z.p === p), gl = glow.get(p); let c = 'k ' + (isB(p) ? 'b' : 'w'), x = p % 12 === 0 ? 'C' + (p / 12 - 1) : ''; const lab = m => m.replace(/([♯♭])/, '\n$1');
    if (quiz) { let f; [c, x, f] = quizKey(p, c, x); if (f !== undefined) o.b.style.setProperty('--f', (0.3 + 0.7 * f).toFixed(2)); } else if (free) { if (freeSet.includes(p)) { c += ' r ok'; x = lab(Song.spell(p, 0).name); } } else if (gl) { c += ' ' + gl.h + ' ok'; x = lab(Song.spell(p, sc.key).name); } else if (n) { c += ' ' + n.h + (hits.has(p) ? ' ok' : ''); x = lab(n.name); } else if (bad === p) { c += ' bad'; x = '✕'; }
    if (o.b.className !== c) o.b.className = c; if (o.b.firstChild.textContent !== x) o.b.firstChild.textContent = x;
  });
  document.body.classList.toggle('miss', bad !== null); if (quiz) drawQuiz(); else $('.quiz').hidden = true;
  $('.st').textContent = quiz && mic !== 'denied' ? (heard === null ? (mic === 'on' ? '在听' : '可以直接点屏幕') : '听到 ' + nm(heard)) : demo ? 'App 在弹' : mic === 'denied' ? '没有麦克风权限' : over ? '弹完了' : bad !== null && left.length ? `听到 ${nm(bad)}，该按 ${nm(left[0].p)}` : free && freeSet.length ? '听到 ' + freeSet.map(nm).join(' ') : heard === null ? (mic === 'on' ? '在听' : '麦克风没开') : '听到 ' + nm(heard); $('.scr', play).classList.toggle('rec', rec);
  if (rec && view) { const o = { show: [...view.keys].filter(([, k]) => k.b.className.length > 3).map(([p, k]) => p + k.b.className.slice(3)), say: $('.st').textContent, demo }, line = JSON.stringify(o); if (line !== shown) { shown = line; log(o); } }
  $('.cnt').textContent = sc ? `第 ${Song.barAt(sc, sc.groups[gi] ? Math.max(0, sc.groups[gi].s) : t) + 1} / ${sc.bars.length} 小节 ` : quiz ? `认得 ${learn.known} 个 ` : '';
  const sp = Math.round(pref.speed * 100); $('.spv').textContent = '速度 ' + sp + '%'; $('.spd').setAttribute('aria-valuenow', sp); $('.spd').setAttribute('aria-valuetext', sp + '%'); $('.knob').style.setProperty('--rot', ((dial ? dial.v : pref.speed) - 0.75) * 300 + 'deg');
  const pl = $('.pl'); pl.setAttribute('aria-label', demo ? '停下' : '让 App 弹'); if (pl.dataset.v !== String(demo)) { pl.dataset.v = demo; pl.innerHTML = demo ? SV.pause : SV.play; } $('.end').hidden = !over;
}
function range(P) { /* show the usual keys; widen or move only when the song needs it */
  let lo = P ? 36 : 43, hi = P ? 84 : 72; if (quiz) { const ks = learn.keys.concat(quiz.q ? quiz.q.p : 60); return P ? [36, 84] : [Math.min(48, ...ks.map(p => p - p % 12)), Math.max(72, ...ks.map(p => p % 12 ? p - p % 12 + 12 : p))]; } if (!sc) return P ? [21, 108] : [36, 84]; if (sc.low >= lo && sc.high <= hi) return [lo, hi]; const n = white(hi) - white(lo);
  lo = sc.low; hi = sc.high; while (isB(lo)) lo--; while (isB(hi)) hi++; const wh = (p, d) => { do p += d; while (isB(p)); return p; };
  for (let i = 0; white(hi) - white(lo) < n && i < 60; i++) if (i % 2 ? hi < 108 : lo <= 21) hi = Math.min(108, wh(hi, 1)); else lo = Math.max(21, wh(lo, -1)); return [lo, hi];
}
function layout() {
  const { clientWidth: W, clientHeight: H } = document.documentElement, P = Math.min(W, H) >= 600; home.classList.toggle('wide', W >= 700); play.className = (P ? 'pad' : 'ph') + (free ? ' free' : '') + (quiz ? ' free keys' : '') + (W < (P ? 1100 : 640) ? ' slim' : W < (P ? 1340 : 800) ? ' snug' : '') + (P && W < 900 ? ' small' : ''); if (play.hidden) return;
  const cs = getComputedStyle(document.documentElement), px = n => parseFloat(cs.getPropertyValue(n)) || 0, w = kb.clientWidth, [lo, hi] = range(P), a = white(lo), kw = w / (white(hi) - a + 1), k = pref.theme, c = canvas, con = $('.con');
  kb.textContent = ''; kb.style.setProperty('--kf', Math.max(9, Math.min(22, kw * 0.56)) + 'px'); kb.style.setProperty('--bf', Math.max(8, Math.min(15, kw * 0.42)) + 'px'); kb.classList.toggle('thin', kw < 24);
  view = { P, k, x: c.getContext('2d'), w: stage.clientWidth, h: stage.clientHeight, keys: new Map(), sl: Math.max(P ? 0 : 30, px('--sl')), sr: Math.max(P ? 0 : 26, px('--sr')), ins: k === 't2' ? con.offsetTop + con.offsetHeight + (P ? 12 : 10) : 0, flip: -1e4 };
  for (let p = lo; p <= hi; p++) { const b = document.createElement('button'), i = white(p) - a, bl = isB(p), x = bl ? (i + 1) * kw - kw * 0.29 : i * kw, kk = bl ? kw * 0.58 : kw, gap = bl ? 0 : k === 't1' ? Math.min(2, kw * 0.05) : Math.min(1, kw * 0.03); b.className = 'k ' + (bl ? 'b' : 'w'); b.style.left = x + gap + 'px'; b.style.width = kk - gap * 2 + 'px'; b.setAttribute('aria-label', nm(p)); b.append(document.createElement('em')); b.onpointerdown = e => { e.preventDefault(); press(p); }; b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(p); } }; kb.append(b); view.keys.set(p, { b, x: x + kk / 2 + kb.offsetLeft - stage.offsetLeft, w: kk }); }
  view.q = Math.min(3, devicePixelRatio || 1); c.width = Math.round(view.w * view.q); c.height = Math.round(view.h * view.q); dirty = true; ui();
}
function render() { const v = view, x = v.x; x.setTransform(v.q, 0, 0, v.q, 0, 0); x.clearRect(0, 0, v.w, v.h); if (quiz) Paint.lesson(v, quiz); else if (free) Paint.freeView(v, freeSet, mic === 'denied' ? '请在系统设置里允许 Attune 使用麦克风' : '弹一个音，看看听得准不准'); else { Paint.draw(v, pref.mode, { sc, t, gi, hand: pref.hand }); if (v.again) dirty = true; } }

let last = performance.now(), dragging = null;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.12, (now - last) / 1000)); last = now; if (play.hidden || !view) return; if (stage.clientWidth !== view.w || stage.clientHeight !== view.h) layout();
  if (demo && !dragging && now > hold) {
    t = Math.min(sc.end, t + dt * Song.bpmAt(song, t) / 60 * pref.speed); dirty = true;
    while (sc.notes[struck] && sc.notes[struck].s <= t + 1e-6) { const n = sc.notes[struck++]; gi = n.g; strike(n); ui(); }
    if (t >= sc.end) { setDemo(false, true); say('该你弹了'); }
  } else if (song && !over && !dragging) {
    const g = sc.groups[gi], o = t, v = dt * Song.bpmAt(song, t) / 60 * pref.speed, back = gi ? sc.groups[gi - 1].s : 0;
    if (t < back) t = Math.min(back, t + Math.max(v, (back - t) * dt * 16)); else t = Math.min(g ? g.s : sc.end, t + v); if (o !== t) dirty = true;
    if (g && t >= g.s && !need(g).length) { next(); ui(); } if (!g && t >= sc.end) finish();
  }
  if (quiz && !over && quiz.done && now > quiz.done + quiz.stay) nextQuiz();
  let ch = false; glow.forEach((g, p) => { if (now > g.till) { glow.delete(p); ch = true; } }); if (bad !== null && now - badAt > 1600) { bad = null; ch = true; } if (ch) ui();
  const lv = ear.it && mic === 'on' ? Math.min(1, ear.it.level * 14 * pref.sense) : 0, age = now - heardAt, amp = Math.max(lv, age < 440 ? 1 - age / 440 : 0); if (Math.abs(amp - (frame.amp || 0)) > 0.01) { frame.amp = amp; $$('.ear u').forEach((u, i) => { u.style.transform = `scaleY(${0.3 + (0.7 - Math.abs(2 - i) * 0.2) * amp})`; }); }
  if (dirty) { dirty = false; render(); }
}

/* ---------- touch ---------- */
canvas.addEventListener('pointerdown', e => { if (!song || over) return; dragging = { x: e.clientX, y: e.clientY, t, moved: false, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { const d = dragging; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.hypot(dx, dy) < 8) return; d.moved = true; if (pref.mode !== 'C') seek(d.t + Paint.drag(view, pref.mode, dx, dy)); });
const drop = e => { const d = dragging; if (!d) return; dragging = null; if (pref.mode === 'C' && e.type === 'pointerup') { const dx = e.clientX - d.x; if (Math.abs(dx) > 60 && view.plan) { const pg = view.plan.pages[view.pg.i + (dx < 0 ? 1 : -1)]; if (pg) seek(pg.bars[0].b.s); } else if (!d.moved) seek(Paint.tapBar(view, e.clientX - canvas.getBoundingClientRect().left)); } if (d.moved || pref.mode === 'C') mark(); };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === dlg) return dlg.close(); if (!b) return; const d = b.dataset, a = d.a;
  if (d.m) { pref.mode = d.m; if (view) view.pg = null; } else if (d.h) { if (sc && d.h !== 'b' && !sc.chords[d.h].length) return say(d.h === 'l' ? '这首曲子没有左手' : '这首曲子没有右手'); pref.hand = d.h; hits.clear(); bad = null; if (sc) aim(); } else if (d.t) { pref.theme = d.t; ui(); layout(); } else if (d.voice) { pref.sound = d.voice; sample(); } else if (d.n !== undefined) return pickQuiz(+d.n); else if (d.s) { pref.sense = +d.s; if (ear.it) ear.it.gain = pref.sense; }
  else if (d.song) return open(d.song); else if (d.del) { if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = '确定删除'; return; } const i = mineSongs.findIndex(s => s.id === d.del); if (i >= 0) mineSongs.splice(i, 1); delete past[d.del]; flush(); return drawHome(); }
  else if (a === 'set') dlg.showModal(); else if (a === 'shut') return dlg.close(); else if (a === 'edit') { editing = !editing; return drawHome(); } else if (a === 'import') { if (app) tell('pick'); else $('#file').click(); return; } else if (a === 'free') return open(null); else if (a === 'keys') return open('keys'); else if (a === 'back') return leave();
  else if (a === 'demo') return setDemo(!demo); else if (a === 'again') return again(); else if (a === 'lcd') { if (mic === 'denied') tell('settings'); return; } else return;
  keep(); ui();
});
/* the speed knob is turned: the finger goes round its middle, 270 degrees from slowest to fastest */
let dial = null; const spd = $('.spd'), setSpeed = v => { const was = pref.speed; pref.speed = Math.round(Math.max(0.3, Math.min(1.2, v)) * 20) / 20; if (was !== pref.speed) { tell('tick'); keep(); } ui(); };
const angle = e => { const b = $('.knob').getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return Math.hypot(x, y) < 7 ? null : Math.atan2(y, x) * 180 / Math.PI; };
spd.addEventListener('pointerdown', e => { e.preventDefault(); dial = { id: e.pointerId, a: angle(e), v: pref.speed }; spd.setPointerCapture(e.pointerId); spd.classList.add('on'); });
spd.addEventListener('pointermove', e => { const d = dial; if (!d || d.id !== e.pointerId) return; const a = angle(e); if (a !== null && d.a !== null) { const by = ((a - d.a + 540) % 360) - 180; d.v = Math.max(0.3, Math.min(1.2, d.v + by / 300)); setSpeed(d.v); } d.a = a; });
['pointerup', 'pointercancel'].forEach(k => spd.addEventListener(k, () => { dial = null; spd.classList.remove('on'); ui(); }));
spd.addEventListener('keydown', e => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); setSpeed(pref.speed + by * 0.05); } });
$('.dbg').hidden = !app; $('#debug').checked = pref.debug; $('#debug').onchange = e => { pref.debug = e.target.checked; keep(); };
$('#other').onchange = e => { pref.other = e.target.checked; keep(); }; $('#file').onchange = async e => { const f = e.target.files[0]; if (f) addMidi(f.name, new Uint8Array(await f.arrayBuffer())); e.target.value = ''; };
/* while an iPhone turns, sizes and safe areas arrive a little after the resize event */
let late; const resized = () => { layout(); clearTimeout(late); late = setTimeout(layout, 400); }; addEventListener('resize', resized); new ResizeObserver(resized).observe(document.documentElement);
window.Attune = { get state() { return { quiz, learn, t, gi, hits, bad, over, slips, demo, glow, tune, sc, song, free, wanted, view, pref, mic, past }; }, open, leave, setDemo, press, seek, sound, aimQuiz: aim, addMidi, layout, ui, render, frame };
drawHome(); ui(); layout(); requestAnimationFrame(frame); tell('ready');
})();
