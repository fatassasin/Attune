// Draws the app icon: three keys in the hand colours, the middle one pressed. Run: node tools/make-icon.js
const fs = require('fs'), zlib = require('zlib'), N = 1024, px = new Float64Array(N * N * 3);
const cl = v => Math.max(0, Math.min(1, v)), box = (x, y, cx, cy, w, h, r) => { const a = Math.abs(x - cx) - w / 2 + r, b = Math.abs(y - cy) - h / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
const KEYS = [{ x: 262, y: 500, c: 0xb0 }, { x: 512, y: 532, c: 0xde, down: true }, { x: 762, y: 500, c: 0xff }];
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  let v = 46 - 16 * ((x + y) / (2 * N));
  for (const k of KEYS) { const s = box(x - 16, y - 24, k.x, k.y, 220, 640, 44); v *= 1 - (k.down ? 0.35 : 0.62) * cl(1 - s / 60) ** 2; const l = box(x + 12, y + 14, k.x, k.y, 220, 640, 44); v += 14 * cl(1 - l / 46) ** 2; }
  for (const k of KEYS) {
    const d = box(x, y, k.x, k.y, 220, 640, 44), a = cl(0.5 - d); if (!a) continue; const lip = k.down ? 14 : 48, face = box(x, y, k.x, k.y - lip / 2, 220, 640 - lip, 44);
    let c = k.c * (0.95 + 0.05 * (y - k.y + 320) / 640); if (face > 0) c = k.c * 0.68; else { c += 14 * cl(1 + (face + 3) / 5) * (k.down ? 0 : 1); if (k.down) c *= 1 - 0.38 * cl(1 - (y - (k.y - 320)) / 120) ** 2; }
    v = v * (1 - a) + Math.min(255, c) * a;
  }
  for (let i = 0; i < 3; i++) px[(y * N + x) * 3 + i] = v + (v < 90 ? i * 1.1 : 0);
}
const raw = Buffer.alloc(N * (N * 3 + 1)); for (let y = 0; y < N; y++) for (let x = 0; x < N * 3; x++) raw[y * (N * 3 + 1) + 1 + x] = Math.round(px[y * N * 3 + x]);
const crc = b => { let c = ~0; for (const q of b) { c ^= q; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; }, chunk = (t, d) => { const h = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(h)); return Buffer.concat([l, h, e]); };
const head = Buffer.alloc(13); head.writeUInt32BE(N, 0); head.writeUInt32BE(N, 4); head[8] = 8; head[9] = 2;
const dir = 'ios/Attune/Assets.xcassets'; fs.mkdirSync(dir + '/AppIcon.appiconset', { recursive: true }); fs.mkdirSync(dir + '/Launch.colorset', { recursive: true });
fs.writeFileSync(dir + '/AppIcon.appiconset/icon.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
const info = { author: 'xcode', version: 1 }, put = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n');
put(dir + '/Contents.json', { info }); put(dir + '/AppIcon.appiconset/Contents.json', { images: [{ filename: 'icon.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }], info });
put(dir + '/Launch.colorset/Contents.json', { colors: [{ idiom: 'universal', color: { 'color-space': 'srgb', components: { red: '0x26', green: '0x29', blue: '0x2B', alpha: '1.000' } } }], info });
