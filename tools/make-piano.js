// Writes the App's piano notes to piano/, every third key in each voice. Runs on a Mac: node tools/make-piano.js
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { RATE, VOICES, note } = require('../web/piano.js');
const dir = path.join(__dirname, '..', 'piano'); fs.mkdirSync(dir, { recursive: true });

function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2); return b;
}
for (const voice of Object.keys(VOICES)) for (let p = 21; p <= 108; p += 3) {
  const raw = path.join(dir, `${voice}-${p}.wav`); fs.writeFileSync(raw, wav(note(p, voice)));
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', raw, raw.replace('.wav', '.m4a')]); fs.unlinkSync(raw);
}
const files = fs.readdirSync(dir); console.log(files.length, 'notes,', Math.round(files.reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0) / 1024), 'KB');
