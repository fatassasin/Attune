// Writes one recording per group of notes, for playing a whole song into the app. Run: node tests/make-take.js ode
const fs = require('fs'), S = require('../web/song.js'), { loadPiano, render, room, rng } = require('./piano.js');
const id = process.argv[2] || 'ode', sc = S.build(S.OURS.find(s => s.id === id)), piano = loadPiano(), rand = rng(3), out = [];
sc.groups.forEach(g => out.push(room(render(piano, g.n.map(n => ({ p: n.p, t: 0.12 + rand() * 0.025, d: 0.35, v: 0.08 + rand() * 0.1 })), 0.6), rand)));
fs.mkdirSync('tests/midi', { recursive: true }); fs.writeFileSync(`tests/midi/${id}.f32`, Buffer.concat(out.map(a => Buffer.from(a.buffer)))); console.log(id, out.length, 'groups');
