/* Screens, practice logic and the link to the iPad/iPhone side. */
(function () {
'use strict';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const app = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.app, tell = (what, o = {}) => app && app.postMessage({ do: what, ...o });
const SV = {
  A: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M4 20 12 4l8 16M7 15h10"/></svg>', B: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="4.5" height="10" rx="1.5"/><rect x="9.75" y="9" width="4.5" height="12" rx="1.5"/><rect x="16.5" y="5" width="4.5" height="7" rx="1.5"/></svg>', C: '<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="8" cy="18" rx="4.6" ry="3.4" transform="rotate(-18 8 18)"/><path d="M11 17V3h2.2c.5 3.5 5.3 4.5 4.8 9-1.2-2.5-3.3-3-4.8-3.2V17z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m15 4-8 8 8 8"/></svg>', re: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M5 8.5A8 8 0 1 1 4 13M5 3v6h6"/></svg>', pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>', play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
  set: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h7M17 7h3M4 17h3M13 17h7"/><circle cx="14" cy="7" r="2.6"/><circle cx="10" cy="17" r="2.6"/></svg>', hear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 9.500v5H8l5 4.500V5L8 9.500z" fill="currentColor"/><path d="M16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></svg>', mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg>' };
const MODES = [['A', '大字'], ['B', '瀑布'], ['C', '乐谱']], isB = p => [1, 3, 6, 8, 10].includes(p % 12), nm = p => Song.spell(p, sc ? sc.key : 0).name + (Math.floor(p / 12) - 1), white = p => Math.floor(p / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][p % 12];
const modes = `<div class="seg modes" role="group" aria-label="学习方式">${MODES.map(([k, n]) => `<button data-m="${k}">${SV[k]}${n}</button>`).join('')}</div>`;

/* ---------- saved things ---------- */
let kept = {}; try { kept = window.__store || JSON.parse(localStorage.attune || '{}'); } catch (e) { kept = {}; }
const pref = Object.assign({ theme: 't1', mode: 'B', hand: 'b', speed: 0.7, other: false, sense: 1, debug: false }, kept.pref), mineSongs = Array.isArray(kept.songs) ? kept.songs : [], past = kept.past || {}, tune = kept.tune || {};
let saver; const keep = () => { clearTimeout(saver); saver = setTimeout(flush, 300); }, flush = () => { const data = JSON.stringify({ pref, songs: mineSongs, past, tune }); if (app) tell('save', { data }); else try { localStorage.attune = data; } catch (e) { say('存不下了，请删掉几首曲子'); } };
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (song || free) setRun(false); flush(); } });
const songs = () => [...Song.OURS, ...mineSongs];

/* ---------- page ---------- */
document.body.innerHTML = `
<main id="home" class="port"><div class="scr lib"><div class="top"><header><h1>Attune</h1><button class="ib" data-a="set" aria-label="设置">${SV.set}</button></header><div class="lab">用什么方式学</div>${modes}</div>
<div class="list"><div class="lab"><span>我的曲子</span><button data-a="edit" hidden>编辑</button></div><div class="songs"></div></div>
<div class="foot"><button class="imp" data-a="import">导入 MIDI</button><button class="ib try" data-a="free" aria-label="试音">${SV.mic}</button></div></div></main>
<main id="play" hidden><div class="scr"><div class="con"><div class="info"><button class="ib back" data-a="back" aria-label="返回曲库">${SV.back}</button><button class="lcd" data-a="lcd"><b></b><span class="cnt"></span><span class="ear"><i><u></u><u></u><u></u><u></u><u></u></i><span class="st" aria-live="polite"></span></span></button></div>
<div class="ctl">${modes}<div class="seg hands" role="group" aria-label="练哪只手"><button data-h="l">左手</button><button data-h="b">双手</button><button data-h="r">右手</button></div><div class="spd" role="slider" tabindex="0" aria-label="速度" aria-valuemin="30" aria-valuemax="120"><i class="knob"></i><span class="spv"></span></div><button class="ib dm" data-a="demo" aria-label="听 App 弹一遍">${SV.hear}<span>示范</span></button><button class="ib re" data-a="again" aria-label="重来">${SV.re}</button><button class="ib pl" data-a="run"></button></div></div>
<div class="stage"><canvas></canvas><div class="end" hidden><b>弹完了</b><p></p><div><button class="imp" data-a="again">再来一遍</button><button class="imp quiet" data-a="back">回曲库</button></div></div></div><div class="kb"></div></div></main>
<dialog id="set"><div class="lab">外观</div><div class="looks"><button data-t="t1"><i class="t1"><u></u><u></u><u></u></i>碳黑</button><button data-t="t2"><i class="t2"><u></u><u></u><u></u></i>玻璃</button></div>
<div class="lab">听琴的灵敏度</div><div class="seg sense"><button data-s="0.5">低</button><button data-s="1">中</button><button data-s="2">高</button></div><p>弹得轻听不到就调高，旁边吵就调低。</p>
<label class="sw"><span>单手练习时，App 弹另一只手<small>戴耳机最好，外放可能会被麦克风听进去。</small></span><input type="checkbox" id="other"></label><label class="sw dbg" hidden><span>调试记录<small>练琴时把麦克风的声音和屏幕上显示的键存在这台设备里，用来找出哪里听不准。只留最近 10 次。</small></span><input type="checkbox" id="debug"></label><button class="imp" data-a="shut">好了</button></dialog>
<div id="say" role="status"></div><input id="file" type="file" accept=".mid,.midi,audio/midi" hidden>`;
const home = $('#home'), play = $('#play'), stage = $('.stage'), canvas = $('canvas'), kb = $('.kb'), dlg = $('#set');
let sayer; function say(m) { const e = $('#say'); e.textContent = m; e.classList.add('on'); clearTimeout(sayer); sayer = setTimeout(() => e.classList.remove('on'), 3600); }

/* ---------- home ---------- */
function thumb(s) { const ns = s.notes.filter(n => n[1] < 16), T = Math.max(4, ...ns.map(n => n[1] + n[2])), ps = ns.map(n => n[0]), lo = Math.min(...ps), hi = Math.max(...ps, lo + 12); return `<svg viewBox="0 0 96 34" fill="currentColor" aria-hidden="true">${ns.slice(0, 90).map(([p, b, d, h]) => `<rect x="${(b / T * 96).toFixed(1)}" y="${(30 - (p - lo) / (hi - lo) * 28).toFixed(1)}" width="${Math.max(1.5, Math.min(d, T - b) / T * 96 - 1).toFixed(1)}" height="2.8" rx="1"${h ? ' opacity=".6"' : ''}/>`).join('')}</svg>`; }
const note = s => { const p = past[s.id]; return !p ? (s.when ? '导入于 ' + s.when : '还没开始') : p.bar ? `练到第 ${p.bar + 1} 小节` : p.clean ? '全部弹对过' : p.done ? '弹完过' : '还没开始'; };
let editing = false;
function drawHome() {
  const box = $('.songs'); box.textContent = ''; if (!mineSongs.length) editing = false; $('[data-a=edit]').hidden = !mineSongs.length; $('[data-a=edit]').textContent = editing ? '完成' : '编辑';
  songs().forEach(s => { const row = document.createElement('div'), b = document.createElement('button'), n = document.createElement('b'), m = document.createElement('small'); row.className = 'row'; b.className = 'song' + (kept.last === s.id || pref.last === s.id ? ' on' : ''); b.dataset.song = s.id; n.textContent = s.name; m.textContent = note(s); b.append(n, m); b.insertAdjacentHTML('beforeend', thumb(s)); row.append(b); if (editing && s.when) { const x = document.createElement('button'); x.className = 'del'; x.dataset.del = s.id; x.textContent = '删除'; x.setAttribute('aria-label', '删除 ' + s.name); row.append(x); } box.append(row); });
}
function addMidi(name, bytes) {
  let s; try { s = Song.fromMidi(bytes, name.replace(/\.(midi?|kar)$/i, '')); Song.build(s); } catch (e) { return say(e.message && /[一-龥]/.test(e.message) ? e.message : '这个文件读不出来，可能坏了'); }
  s.id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e3); const d = new Date(); s.when = `${d.getMonth() + 1} 月 ${d.getDate()} 日`; mineSongs.push(s); flush(); if (song || free) leave(); drawHome(); $('.songs').lastChild.scrollIntoView({ block: 'nearest' }); say(`已导入《${s.name}》`);
}

/* ---------- practice ---------- */
let song = null, sc = null, free = false, t = 0, gi = 0, hits = new Set(), bad = null, badAt = 0, heard = null, heardAt = -1e4, run = true, over = false, slips = 0, wanted = [], glow = new Map(), freeSet = [], dirty = true, view = null, mic = 'off', quietTill = 0, startedAt = 0, demo = false, demoFrom = 0, struck = -1;
const mine = h => pref.hand === 'b' || h === pref.hand, need = g => g ? g.n.filter(n => mine(n.h)) : [];
/* debug recording: every line carries the position in the recorded sound it belongs to */
let rec = false, pos = 0, shown = '';
const log = o => { if (rec) tell('log', { line: JSON.stringify({ n: ear.it ? ear.it.base + ear.it.done * ear.it.m : pos, ...o }) }); };
const seen = e => o => { if (rec) log({ see: { at: e.base + o.at * e.m, pass: o.pass, top: +o.top.toPrecision(3), floor: +o.floor.toPrecision(3), keys: [...o.s].map((v, i) => [21 + i, +v.toFixed(3), o.cents[i]]).filter(k => k[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 8) } }); };
const ear = { it: null, make(rate) { const e = new Ear(rate, { hit: (p, v, w) => { log({ hit: p, v: +v.toFixed(3) }); if (w === wanted && run && !over) press(p, true); }, wrong: p => { log({ wrong: p }); if (run && !over && !demo && performance.now() > quietTill) press(p, true); }, heard: (ps, last) => { if (last) log({ heard: ps }); if (free) { ps.forEach(p => { heard = p; }); heardAt = performance.now(); if (last) { freeSet = ps; ui(); } } } }); e.rate = rate; e.base = pos; e.tune = tune; e.trace = seen(e); e.gain = pref.sense; e.want = free ? null : wanted; return this.it = e; } };
function sound(x, rate) { const e = ear.it && ear.it.rate === rate ? ear.it : ear.make(rate); e.push(x); }
function aim() { wanted = free ? null : over || demo || !song ? [] : need(sc.groups[gi]).map(n => n.p); if (ear.it) ear.it.want = wanted; log({ want: wanted, gi }); }
function tone(p, v) { log({ tone: p }); quietTill = performance.now() + 450; if (ear.it) { const e = ear.it; e.mask.add(p); clearTimeout(tone[p]); tone[p] = setTimeout(() => e.mask.delete(p), 700); } if (app) return tell('tone', { p, v }); if (!Web.ac) return; const c = Web.ac, n = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v * 0.3, n + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, n + 1.1); g.connect(c.destination);[['triangle', 1], ['sine', 2]].forEach(([w, m]) => { const o = c.createOscillator(); o.type = w; o.frequency.value = 440 * 2 ** ((p - 69) / 12) * m; o.connect(g); o.start(); o.stop(n + 1.1); }); }
/* in a chord of four or more, one key the microphone could not make out does not hold the player up */
function press(p, fromMic) {
  if (!fromMic) tone(p, 0.5); if (demo) return; heard = p; heardAt = performance.now();
  if (free) { freeSet = [p]; return ui(); } if (over) return; if (!fromMic) run = true;
  const g = sc.groups[gi], q = need(g); if (!q.length) return ui();
  if (q.some(n => n.p === p)) { hits.add(p); bad = null; if (q.every(n => hits.has(n.p))) next(); else if (fromMic && q.length > 3 && hits.size === q.length - 1) { const at = gi; setTimeout(() => { if (song && gi === at && run && !over && hits.size === q.length - 1) { next(); ui(); } }, 350); } }
  else if (!glow.has(p)) { if (bad !== p) slips++; bad = p; badAt = performance.now(); }
  ui();
}
/* the next notes are listened for at once; the keys just played stay down a moment so the player sees they were right */
function next() { const g = sc.groups[gi], till = performance.now() + 240; need(g).forEach(n => glow.set(n.p, { till, h: n.h })); if (pref.other) g.n.forEach(n => { if (!mine(n.h)) tone(n.p, 0.3); }); gi++; hits.clear(); bad = null; aim(); mark(); }
function mark() { const g = sc.groups[gi], p = past[song.id] || (past[song.id] = {}), b = g ? Song.barAt(sc, g.s) : 0; if (p.bar !== b) { p.bar = b; keep(); } }
function seek(b) { t = Math.max(0, Math.min(sc.end, b)); gi = sc.groups.findIndex(g => g.s >= t - 1e-3); if (gi < 0) gi = sc.groups.length - 1; startedAt = Math.max(startedAt, gi); hits.clear(); glow.clear(); bad = null; over = false; if (demo) { struck = gi - 1; demoFrom = t; } aim(); ui(); }
/* the App plays the song itself, then goes back to where the player was */
function setDemo(on) {
  if (!song || on === demo) return; const was = startedAt; if (on && over) seek(0);
  demo = on; if (on) run = true; seek(on ? t : demoFrom); startedAt = was; ui();
}
function strike(g) {
  const now = performance.now(), beat = 60000 / (Song.bpmAt(song, g.s) * pref.speed);
  need(g).forEach(n => { tone(n.p, n.h === 'l' ? 0.24 : 0.34); glow.set(n.p, { till: now + Math.max(90, n.d * beat - 50), h: n.h }); }); if (pref.other) g.n.forEach(n => { if (!mine(n.h)) tone(n.p, 0.2); });
}
function again() { startedAt = 0; slips = 0; heard = null; seek(0); startedAt = 0; run = true; mark(); ui(); }
function finish() { over = true; const p = past[song.id] || (past[song.id] = {}); p.bar = 0; p.done = (p.done || 0) + 1; if (!slips && !startedAt && pref.hand === 'b') p.clean = true; keep(); aim(); $('.end p').textContent = slips ? `弹错 ${slips} 次` : '一个都没弹错'; ui(); }
function setRun(v) { run = v; ui(); }

function open(id) {
  free = id === null; song = free ? null : songs().find(s => s.id === id); if (!free && !song) return; sc = song ? Song.build(song) : null; if (song) pref.last = id;
  if (sc && ['l', 'r'].includes(pref.hand) && !sc.chords[pref.hand].length) pref.hand = 'b';
  freeSet = []; heard = null; slips = 0; over = demo = false; run = true; hits.clear(); glow.clear(); view = null; gi = 0; t = 0;
  home.hidden = true; play.hidden = false; play.classList.toggle('free', free); $('.lcd b').textContent = free ? '试音' : song.name; startedAt = 0; if (!free) seek(past[song.id] && past[song.id].bar ? sc.bars[Math.min(past[song.id].bar, sc.bars.length - 1)].s : 0); else aim();
  tell('orient', { land: true }); tell('awake', { on: true }); listen(true); aim(); keep(); layout(); ui();
}
function leave() { demo = false; listen(false); tell('awake', { on: false }); tell('orient', { land: false }); song = sc = null; free = false; play.hidden = true; home.hidden = false; layout(); drawHome(); ui(); }

/* ---------- microphone ---------- */
const Web = { ac: null, async start() { try { this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(); this.ac.resume(); const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (!song && !free) return s.getTracks().forEach(q => q.stop()); this.s = s; const src = this.ac.createMediaStreamSource(s), n = this.ac.createScriptProcessor(1024, 1, 1); n.onaudioprocess = e => sound(e.inputBuffer.getChannelData(0), this.ac.sampleRate); src.connect(n); n.connect(this.ac.destination); this.n = n; fromApp.mic('on'); } catch (e) { fromApp.mic('denied'); } }, stop() { if (this.n) this.n.disconnect(); if (this.s) this.s.getTracks().forEach(q => q.stop()); this.n = this.s = null; } };
function listen(on) {
  if (app && on && pref.debug) { rec = true; pos = 0; shown = ''; tell('take', { on: true, line: JSON.stringify({ n: 0, song: song ? song.name : '试音', key: sc ? sc.key : 0, pref, tune, screen: [innerWidth, innerHeight] }) }); } else if (!on && rec) { rec = false; tell('take', { on: false }); }
  if (app) tell('mic', { on }); else if (on) Web.start(); else Web.stop(); if (!on) mic = 'off'; ear.it = null;
}
window.fromApp = {
  pcm(b64, rate, at = 0) { pos = at; const s = atob(b64), n = s.length >> 1, x = new Float32Array(n); for (let i = 0; i < n; i++) { const v = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; x[i] = (v > 32767 ? v - 65536 : v) / 32768; } if (song || free) sound(x, rate); },
  mic(state) { mic = state; log({ mic: state }); ui(); }, midi(name, b64) { const s = atob(b64); addMidi(name, Uint8Array.from(s, c => c.charCodeAt(0))); }, say, sound };

/* ---------- drawing ---------- */
function ui() {
  dirty = true; const th = pref.theme; document.documentElement.className = th; [$('.scr', home), $('.scr', play), dlg].forEach(e => { e.classList.toggle('t1', th === 't1'); e.classList.toggle('t2', th === 't2'); });
  const on = (sel, f) => $$(sel).forEach(b => b.setAttribute('aria-pressed', !!f(b))); on('[data-m]', b => b.dataset.m === pref.mode); on('[data-h]', b => b.dataset.h === pref.hand); on('[data-t]', b => b.dataset.t === th); on('[data-s]', b => +b.dataset.s === pref.sense); $('#other').checked = pref.other;
  if (play.hidden) return;
  const q = song && !over && !demo ? need(sc.groups[gi]) : [], left = q.filter(n => !hits.has(n.p)).sort((a, b) => Math.abs(a.p - bad) - Math.abs(b.p - bad));
  if (view) view.keys.forEach((o, p) => {
    const n = q.find(z => z.p === p), gl = glow.get(p); let c = 'k ' + (isB(p) ? 'b' : 'w'), x = p % 12 === 0 ? 'C' + (p / 12 - 1) : ''; const lab = m => m.replace(/([♯♭])/, '\n$1');
    if (free) { if (freeSet.includes(p)) { c += ' r ok'; x = lab(Song.spell(p, 0).name); } } else if (gl) { c += ' ' + gl.h + ' ok'; x = lab(Song.spell(p, sc.key).name); } else if (n) { c += ' ' + n.h + (hits.has(p) ? ' ok' : ''); x = lab(n.name); } else if (bad === p) { c += ' bad'; x = '✕'; }
    if (o.b.className !== c) o.b.className = c; if (o.b.firstChild.textContent !== x) o.b.firstChild.textContent = x;
  });
  document.body.classList.toggle('miss', bad !== null);
  $('.st').textContent = demo && run ? 'App 在弹' : mic === 'denied' ? '没有麦克风权限' : over ? '弹完了' : !run ? '已暂停' : bad !== null && left.length ? `听到 ${nm(bad)}，该按 ${nm(left[0].p)}` : free && freeSet.length ? '听到 ' + freeSet.map(nm).join(' ') : heard === null ? (mic === 'on' ? '在听' : '麦克风没开') : '听到 ' + nm(heard); $('.scr', play).classList.toggle('rec', rec);
  if (rec && view) { const o = { show: [...view.keys].filter(([, k]) => k.b.className.length > 3).map(([p, k]) => p + k.b.className.slice(3)), say: $('.st').textContent, run, demo }, line = JSON.stringify(o); if (line !== shown) { shown = line; log(o); } }
  $('.cnt').textContent = sc ? `第 ${Song.barAt(sc, sc.groups[gi] ? Math.max(0, sc.groups[gi].s) : t) + 1} / ${sc.bars.length} 小节 ` : '';
  const sp = Math.round(pref.speed * 100); $('.spv').textContent = '速度 ' + sp + '%'; $('.spd').setAttribute('aria-valuenow', sp); $('.spd').setAttribute('aria-valuetext', sp + '%'); $('.knob').style.setProperty('--rot', ((dial ? dial.v : pref.speed) - 0.75) * 300 + 'deg'); $('.dm').setAttribute('aria-pressed', demo);
  const pl = $('.pl'); pl.setAttribute('aria-label', run ? '暂停' : '继续'); if (pl.dataset.v !== String(run)) { pl.dataset.v = run; pl.innerHTML = run ? SV.pause : SV.play; } $('.end').hidden = !over;
}
function range(P) { /* show the usual keys; widen or move only when the song needs it */
  let lo = P ? 36 : 43, hi = P ? 84 : 72; if (!sc) return P ? [21, 108] : [36, 84]; if (sc.low >= lo && sc.high <= hi) return [lo, hi]; const n = white(hi) - white(lo);
  lo = sc.low; hi = sc.high; while (isB(lo)) lo--; while (isB(hi)) hi++; const wh = (p, d) => { do p += d; while (isB(p)); return p; };
  for (let i = 0; white(hi) - white(lo) < n && i < 60; i++) if (i % 2 ? hi < 108 : lo <= 21) hi = Math.min(108, wh(hi, 1)); else lo = Math.max(21, wh(lo, -1)); return [lo, hi];
}
function layout() {
  const { clientWidth: W, clientHeight: H } = document.documentElement, P = Math.min(W, H) >= 600; home.classList.toggle('wide', W >= 700); play.className = (P ? 'pad' : 'ph') + (free ? ' free' : '') + (W < (P ? 1100 : 640) ? ' slim' : W < (P ? 1340 : 800) ? ' snug' : '') + (P && W < 900 ? ' small' : ''); if (play.hidden) return;
  const cs = getComputedStyle(document.documentElement), px = n => parseFloat(cs.getPropertyValue(n)) || 0, w = kb.clientWidth, [lo, hi] = range(P), a = white(lo), kw = w / (white(hi) - a + 1), k = pref.theme, c = canvas, con = $('.con');
  kb.textContent = ''; kb.style.setProperty('--kf', Math.max(9, Math.min(22, kw * 0.56)) + 'px'); kb.style.setProperty('--bf', Math.max(8, Math.min(15, kw * 0.42)) + 'px'); kb.classList.toggle('thin', kw < 24);
  view = { P, k, x: c.getContext('2d'), w: stage.clientWidth, h: stage.clientHeight, keys: new Map(), sl: Math.max(P ? 0 : 30, px('--sl')), sr: Math.max(P ? 0 : 26, px('--sr')), ins: k === 't2' ? con.offsetTop + con.offsetHeight + (P ? 12 : 10) : 0, flip: -1e4 };
  for (let p = lo; p <= hi; p++) { const b = document.createElement('button'), i = white(p) - a, bl = isB(p), x = bl ? (i + 1) * kw - kw * 0.29 : i * kw, kk = bl ? kw * 0.58 : kw, gap = bl ? 0 : k === 't1' ? Math.min(2, kw * 0.05) : Math.min(1, kw * 0.03); b.className = 'k ' + (bl ? 'b' : 'w'); b.style.left = x + gap + 'px'; b.style.width = kk - gap * 2 + 'px'; b.setAttribute('aria-label', nm(p)); b.append(document.createElement('em')); b.onpointerdown = e => { e.preventDefault(); press(p); }; b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(p); } }; kb.append(b); view.keys.set(p, { b, x: x + kk / 2 + kb.offsetLeft - stage.offsetLeft, w: kk }); }
  view.q = Math.min(3, devicePixelRatio || 1); c.width = Math.round(view.w * view.q); c.height = Math.round(view.h * view.q); dirty = true; ui();
}
function render() { const v = view, x = v.x; x.setTransform(v.q, 0, 0, v.q, 0, 0); x.clearRect(0, 0, v.w, v.h); if (free) Paint.freeView(v, freeSet, mic === 'denied' ? '请在系统设置里允许 Attune 使用麦克风' : '弹一个音，看看听得准不准'); else { Paint.draw(v, pref.mode, { sc, t, gi, hand: pref.hand }); if (v.again) dirty = true; } }

let last = performance.now(), dragging = null;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.12, (now - last) / 1000)); last = now; if (play.hidden || !view) return; if (stage.clientWidth !== view.w || stage.clientHeight !== view.h) layout();
  if (demo && run && !dragging) {
    t = Math.min(sc.end, t + dt * Song.bpmAt(song, t) / 60 * pref.speed); dirty = true;
    while (sc.groups[struck + 1] && sc.groups[struck + 1].s <= t + 1e-6) { gi = ++struck; strike(sc.groups[gi]); ui(); }
    if (t >= sc.end) { setDemo(false); say('该你弹了'); }
  } else if (song && run && !over && !dragging) {
    const g = sc.groups[gi], o = t, v = dt * Song.bpmAt(song, t) / 60 * pref.speed, back = gi ? sc.groups[gi - 1].s : 0;
    if (t < back) t = Math.min(back, t + Math.max(v, (back - t) * dt * 16)); else t = Math.min(g ? g.s : sc.end, t + v); if (o !== t) dirty = true;
    if (g && t >= g.s && !need(g).length) { next(); ui(); } if (!g && t >= sc.end) finish();
  }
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
  if (d.m) { pref.mode = d.m; if (view) view.pg = null; } else if (d.h) { if (sc && d.h !== 'b' && !sc.chords[d.h].length) return say(d.h === 'l' ? '这首曲子没有左手' : '这首曲子没有右手'); pref.hand = d.h; hits.clear(); bad = null; if (sc) aim(); } else if (d.t) { pref.theme = d.t; ui(); layout(); } else if (d.s) { pref.sense = +d.s; if (ear.it) ear.it.gain = pref.sense; }
  else if (d.song) return open(d.song); else if (d.del) { if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = '确定删除'; return; } const i = mineSongs.findIndex(s => s.id === d.del); if (i >= 0) mineSongs.splice(i, 1); delete past[d.del]; flush(); return drawHome(); }
  else if (a === 'set') dlg.showModal(); else if (a === 'shut') return dlg.close(); else if (a === 'edit') { editing = !editing; return drawHome(); } else if (a === 'import') { if (app) tell('pick'); else $('#file').click(); return; } else if (a === 'free') return open(null); else if (a === 'back') return leave();
  else if (a === 'demo') return setDemo(!demo); else if (a === 'again') return again(); else if (a === 'run') run = !run; else if (a === 'lcd') { if (mic === 'denied') tell('settings'); return; } else return;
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
window.Attune = { get state() { return { t, gi, hits, bad, run, over, slips, demo, glow, tune, sc, song, free, wanted, view, pref, mic, past }; }, open, leave, setDemo, press, seek, sound, addMidi, layout, ui, render, frame };
drawHome(); ui(); layout(); requestAnimationFrame(frame); tell('ready');
})();
