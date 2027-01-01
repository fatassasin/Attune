// Shows what happened in a debug recording, and hears it again with the listener as it is now.
// Run: node tools/take.js [build/takes/<name>] [--all] [--wav]     (the newest take when no name is given)
//   --all  also lists every analysis of every onset      --wav  writes <name>.wav next to it
const fs = require('fs'), path = require('path'), { Ear } = require('../web/ear.js');
const dir = path.join(__dirname, '..', 'build', 'takes'), args = process.argv.slice(2), all = args.includes('--all');
const named = args.find(a => !a.startsWith('--')), newest = () => fs.readdirSync(dir).filter(f => f.endsWith('.jsonl')).sort().at(-1);
const base = (named || path.join(dir, newest())).replace(/\.(jsonl|pcm|wav)$/, '');
const NM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], nm = p => NM[p % 12] + (Math.floor(p / 12) - 1), names = ps => ps.map(nm).join('+') || '-';
const lines = fs.readFileSync(base + '.jsonl', 'utf8').split('\n').flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
const raw = fs.readFileSync(base + '.pcm'), rate = (lines.find(l => l.rate) || { rate: 48000 }).rate, head = lines.find(l => l.pref) || { pref: {} };
const pcm = Float32Array.from({ length: raw.length >> 1 }, (_, i) => raw.readInt16LE(i * 2) / 32768), sec = n => (n / rate).toFixed(2).padStart(7);
const peak = pcm.reduce((a, v) => Math.max(a, Math.abs(v)), 0), version = (lines.find(l => l.app) || {}).app;
console.log(`${path.basename(base)}  Attune ${version}  ${head.song}  ${(pcm.length / rate).toFixed(1)} s at ${rate} Hz, loudest ${(20 * Math.log10(peak || 1e-9)).toFixed(0)} dBFS, sense ${head.pref.sense}, hand ${head.pref.hand}`);
console.log('tuning it had learned:', Object.entries(head.tune || {}).map(([p, c]) => `${nm(+p)} ${c.toFixed(0)}`).join(', ') || 'none');

// hear it again, wanting at every moment what the app wanted
const again = [], ear = new Ear(rate, { hit: (p, v) => again.push({ n: at(), hit: p, v }), wrong: p => again.push({ n: at(), wrong: p }), heard: (ps, last) => last && again.push({ n: at(), heard: ps }) }), at = () => ear.done * ear.m;
ear.gain = head.pref.sense || 1; ear.tune = { ...head.tune }; ear.trace = all ? o => again.push({ n: at(), see: { at: o.at * ear.m, pass: o.pass, top: o.top, floor: o.floor, keys: [...o.s].map((v, i) => [21 + i, v, o.cents[i]]).filter(k => k[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 8) } }) : null;
const tones = lines.filter(l => l.tone), wants = lines.filter(l => l.want !== undefined); ear.want = wants.length ? wants[0].want : null; let w = 1;
for (let i = 0; i < pcm.length; i += 128) { while (wants[w] && wants[w].n <= i) ear.want = wants[w++].want; ear.mask.clear(); for (const k of tones) if (k.n <= i && i - k.n < rate * 0.7) ear.mask.add(k.tone); ear.push(pcm.subarray(i, i + 128)); }
const own = e => tones.some(k => (k.tone === e.hit || k.tone === e.wrong) && e.n >= k.n && e.n - k.n < rate * 0.7);

const keys = k => k.map(([p, v, c]) => `${nm(p)} ${v.toFixed(2)}${c ? (c > 0 ? '+' : '') + c : ''}`).join('  ');
const tell = (e, who) => e.want !== undefined ? `wants ${e.want ? names(e.want) : 'anything'}` : e.hit ? `${who} ${nm(e.hit)}  ${(+e.v).toFixed(2)}` : e.wrong ? `${who} WRONG ${nm(e.wrong)}` : e.heard ? `${who} ${names(e.heard)}` : e.show ? `screen: ${e.show.map(s => nm(parseInt(s)) + s.replace(/^\d+/, '').trim().replace(/^(.+)$/, '($1)')).join(' ') || 'no keys lit'}   "${e.say}"` : e.touch ? `touched ${nm(e.touch)}` : e.tone ? `app plays ${nm(e.tone)}` : e.mic ? `microphone ${e.mic}` : e.see ? (all ? `${who} onset ${sec(e.see.at).trim()} pass ${e.see.pass} top ${e.see.top.toPrecision(2)} floor ${e.see.floor.toPrecision(2)}: ${keys(e.see.keys)}` : null) : null;
[...lines.map(e => [e, 'app heard']), ...again.filter(e => !own(e)).map(e => [e, '      now'])].sort((a, b) => a[0].n - b[0].n).forEach(([e, who]) => { const t = tell(e, who); if (t) console.log(sec(e.n), t); });

const sum = es => { const o = {}; es.forEach(e => { const k = e.hit ? 'hit' : e.wrong ? 'wrong' : e.heard ? 'heard' : null; if (k) o[k] = (o[k] || 0) + 1; }); return JSON.stringify(o); };
console.log('\nthen', sum(lines), ' now', sum(again.filter(e => !own(e))));
const slow = []; wants.forEach((q, i) => { const end = wants[i + 1] ? wants[i + 1].n : pcm.length; if (q.want && q.want.length && end - q.n > rate * 4) slow.push(`${sec(q.n).trim()}s ${names(q.want)} waited ${((end - q.n) / rate).toFixed(1)}s`); });
if (slow.length) console.log('keys that were waited for longer than 4 s:\n  ' + slow.join('\n  '));
if (args.includes('--wav')) { const h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + raw.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(raw.length, 40); fs.writeFileSync(base + '.wav', Buffer.concat([h, raw])); console.log('wrote', base + '.wav'); }
