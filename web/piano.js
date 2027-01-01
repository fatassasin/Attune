/* The App's own piano. A struck string is a set of slightly sharp overtones that die away at different speeds;
   each note is built from those, the thud of the hammer and the sound of the room. Three ways of voicing it. */
(function (root) {
'use strict';
const RATE = 44100;
/* bright: where the hammer stops exciting overtones (Hz)   edge: how steeply   felt: attack (s)   thud: hammer noise
   body: weight of the low end   hold: length of the sound   room: how much room, and its length (s)   drift: cents between strings   lean: how much the first overtones outweigh the rest */
const VOICES = {
  warm: { name: '暖', about: '毡音，软、近、安静', bright: 950, edge: 1.15, felt: 0.009, thud: 0.5, body: 1.5, hold: 0.85, room: 0.16, tail: 0.9, drift: 0.7, gain: 1.05, lean: 0.8 },
  grand: { name: '厚', about: '三角钢琴，低音足、声音大', bright: 1900, edge: 1.2, felt: 0.0035, thud: 0.34, body: 1.35, hold: 1.15, room: 0.2, tail: 1.6, drift: 0.9, gain: 1, lean: 0.7 },
  clear: { name: '润', about: '亮一点，圆，不刺', bright: 2900, edge: 1.35, felt: 0.0025, thud: 0.22, body: 1.1, hold: 1, room: 0.12, tail: 1.1, drift: 1.2, gain: 0.95, lean: 0.55 }
};
const random = seed => () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* adds a decaying sine, two speeds of decay: loud and short first, then soft and long */
function ring(out, from, f, amp, phase, fast, slow, share) {
  const w = 2 * Math.PI * f / RATE, c = Math.cos(w), s = Math.sin(w), a = Math.exp(-1 / (fast * RATE)), b = Math.exp(-1 / (slow * RATE));
  let x = Math.cos(phase), y = Math.sin(phase), p = amp * (1 - share), q = amp * share;
  for (let i = from; i < out.length; i++) { out[i] += y * (p + q); const n = x * c - y * s; y = x * s + y * c; x = n; p *= a; q *= b; if (p + q < 1e-6) break; }
}

function room(dry, wet, tail, seed) {
  if (!wet) return dry; const r = random(seed), lens = [1103, 1327, 1559, 1801, 2087, 2383, 2677, 3001], lines = lens.map(n => new Float32Array(n)), low = new Float32Array(8), g = lens.map(n => 10 ** (-3 * n / RATE / tail)), out = new Float32Array(dry.length), sign = lens.map(() => r() < 0.5 ? -1 : 1);
  for (let i = 0; i < dry.length; i++) {
    let sum = 0, mix = 0; for (let k = 0; k < 8; k++) { const v = lines[k][i % lens[k]]; low[k] += 0.34 * (v - low[k]); sum += low[k]; mix += sign[k] * v; }
    for (let k = 0; k < 8; k++) lines[k][i % lens[k]] = dry[i] * 0.35 + g[k] * (low[k] - sum / 4);
    out[i] = dry[i] + wet * mix;
  }
  return out;
}

/* one key, struck and held; mono, 44100 per second */
function note(pitch, voice, seconds = 5) {
  const v = VOICES[voice], r = random(pitch * 131 + voice.length), f0 = 440 * 2 ** ((pitch - 69) / 12), lead = 64;
  let out = new Float32Array(Math.round(seconds * RATE));
  const B = 0.00022 * 2 ** ((pitch - 48) / 9.5) + 0.00012 * 2 ** ((36 - pitch) / 7), strings = pitch < 32 ? 1 : pitch < 46 ? 2 : 3;
  /* the hammer is softer against long strings, so low notes start duller than the same colour would be high up */
  const top = v.bright * (0.75 + 0.55 * f0 / (f0 + 260)) + f0 * 0.55, hold = v.hold * 5.2 * 2 ** ((48 - pitch) / 25);
  for (let n = 1; n <= 48; n++) {
    const f = n * f0 * Math.sqrt(1 + B * n * n); if (f > 9500) break;
    const strike = 0.25 + 0.75 * Math.abs(Math.sin(Math.PI * n / 7.7)), colour = Math.exp(-((f / top) ** v.edge)), low = 1 / (1 + (70 / f) ** 2), body = 1 + (v.body - 1) * Math.exp(-(((Math.log2(f / 210)) / 1.3) ** 2)) * 1.6;
    const amp = strike * colour * low * body * n ** -v.lean * (n > 1 ? 2 ** (-Math.max(0, pitch - 64) / 13) : 1.35) * (0.85 + 0.3 * r()), life = hold / (1 + (f / 1500) ** 1.15 + 0.07 * (n - 1));
    for (let s = 0; s < strings; s++) { const cents = strings === 1 ? 0 : (s - (strings - 1) / 2) * v.drift * (0.7 + 0.6 * r()); ring(out, lead, f * 2 ** (cents / 1200), amp / strings, r() * 0.9, Math.max(0.03, life * 0.28), Math.max(0.06, life), 0.42); }
  }
  /* felt on string: the sound swells in instead of starting at once */
  const rise = v.felt * RATE * (pitch > 84 ? 0.7 : 1); for (let i = lead; i < out.length && i < lead + rise * 6; i++) out[i] *= 1 - Math.exp(-(((i - lead) / rise) ** 1.6));
  let peak = 0; for (let i = lead; i < lead + RATE * 0.4; i++) peak = Math.max(peak, Math.abs(out[i]));
  { /* hammer and case */ const t = new Float32Array(Math.round(0.25 * RATE)); [88, 131, 187, 262, 371, 520].forEach((f, i) => ring(t, 0, f * (0.94 + 0.12 * r()), 0.9 / (1 + i * 0.55), r() * 6.28, 0.022, 0.05, 0.3)); let a = 0, b = 0; for (let i = 0; i < t.length; i++) { a += 0.09 * (r() * 2 - 1 - a); b += 0.09 * (a - b); t[i] += b * 5 * Math.exp(-i / RATE / 0.011); }
    let m = 0; for (const x of t) m = Math.max(m, Math.abs(x)); const k = v.thud * peak / m * (pitch > 72 ? 0.8 : 0.55); for (let i = 0; i < t.length; i++) out[lead + i] += t[i] * k * Math.min(1, i / (0.0015 * RATE)); }
  out = room(out, v.room, v.tail, 7);
  /* the same loudness on every key: the ear hears the middle best, so low keys are given more */
  let e = 0; const len = Math.round(0.5 * RATE); for (let i = 0; i < len; i++) e += out[i] * out[i]; const loud = Math.sqrt(e / len), want = 0.135 * v.gain * 2 ** ((60 - pitch) / 60) * (pitch > 84 ? 2 ** ((84 - pitch) / 24) : 1);
  const g = want / loud, fade = 0.5 * RATE; for (let i = 0; i < out.length; i++) { const x = out[i] * g * Math.min(1, (out.length - i) / fade); out[i] = Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh((Math.abs(x) - 0.7) / 0.25)); }
  return out;
}

/* lets go of the key after `held` seconds: the dampers take a moment */
function damp(sound, held, rate = RATE) { const n = Math.min(sound.length, Math.round((held + 1.1) * rate)), out = sound.slice(0, n), at = Math.round(held * rate), k = Math.exp(-1 / (0.2 * rate)); let g = 1; for (let i = at; i < n; i++) { out[i] *= g * Math.min(1, (n - i) / (0.05 * rate)); g *= k; } return out; }

const api = { RATE, VOICES, note, damp };
if (typeof module !== 'undefined') module.exports = api; else root.Piano = api;
})(this);
