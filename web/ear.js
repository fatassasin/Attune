/* Listens to a piano and reports which keys were struck.
   Each onset is analysed on its own: what was already ringing is subtracted, and the
   remainder is explained as a sum of piano notes (non-negative least squares). */
(function (root) {
'use strict';
const LO = 21, HI = 108, N = HI - LO + 1, FFT = 4096, TOP = 4800, PASSES = [0.09, 0.15, 0.24], POW = 0.6;
const TIMBRE = [[1.15, 0.00015], [0.35, 0.0003]], learned = {};
/* a key this far above another wanted key is mostly hidden inside its overtones, so less proof is asked of it */
const OVER = [12, 19, 24, 28, 31, 34, 36];
/* Few pianos are exactly in tune, and the same error is more hertz the higher the key. Keys from SEEK up are looked
   for at every offset in CENTS; the offsets found are remembered in `tune` and used for the keys around them. */
const SEEK = 40, STEP = 10, CENTS = Array.from({ length: 11 }, (_, i) => (i - 5) * STEP);

function makeFft(n) {
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= (i >> b & 1) << (bits - 1 - b); rev[i] = r; }
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= n; s *= 2) { const h = s / 2, st = n / s; for (let i = 0; i < n; i += s) for (let k = 0; k < h; k++) { const c = cos[k * st], d = sin[k * st], a = i + k, b = a + h, x = re[b] * c + im[b] * d, y = im[b] * c - re[b] * d; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  };
}
const hann = n => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n));

class Ear {
  /* cb.hit(pitch, level) a wanted key was struck; cb.wrong(pitch) another key was; cb.heard(pitches) when nothing is wanted */
  constructor(rate, cb = {}) {
    this.cb = cb; this.tune = {}; this.now = null; this.want = null; this.mask = new Set(); this.gain = 1;
    const m = this.m = Math.max(1, Math.round(rate / 16000)), fs = this.fs = rate / m, taps = m > 1 ? 10 * m + 1 : 1;
    this.fir = Float64Array.from({ length: taps }, (_, i) => { const x = i - (taps - 1) / 2, c = 0.44 / m; return (x ? Math.sin(2 * Math.PI * c * x) / (Math.PI * x) : 2 * c) * (0.54 + 0.46 * Math.cos(2 * Math.PI * x / taps)); });
    if (m === 1) this.fir[0] = 1;
    this.tail = new Float32Array(taps - 1); this.phase = 0;
    this.size = 1 << 16; this.buf = new Float32Array(this.size); this.n = 0; this.done = 0;
    this.fft = makeFft(FFT); this.sfft = makeFft(512); this.swin = hann(512); this.re = new Float64Array(FFT); this.im = new Float64Array(FFT);
    this.bins = Math.min(FFT / 2, Math.ceil(TOP / fs * FFT));
    this.dict = learned[fs] = learned[fs] || PASSES.map(s => this.learn(Math.round(s * fs)));
    this.hist = []; this.flux = []; this.floor = 1e-4; this.onsets = []; this.prev = -1e9; this.level = 0;
  }

  learn(L) {
    const K = N * TIMBRE.length, B = this.bins, A = new Float32Array(K * B), df = this.fs / FFT, ratio = FFT / L;
    const lobe = d => { const u = Math.abs(d) / ratio; if (u >= 2) return 0; if (u < 1e-6) return 1; if (Math.abs(u - 1) < 1e-6) return 0.5; return Math.abs(Math.sin(Math.PI * u) / (Math.PI * u) / (1 - u * u)); };
    for (let i = 0; i < N; i++) TIMBRE.forEach(([slope, stiff], v) => {
      const p = LO + i, f = 440 * 2 ** ((p - 69) / 12), Bq = stiff * 2 ** ((p - 48) / 10), row = (i * TIMBRE.length + v) * B, mag = new Float64Array(B);
      for (let h = 1; h <= 20; h++) {
        const fh = h * f * Math.sqrt(1 + Bq * h * h) / df; if (fh >= B) break;
        const a = h ** -slope * (p < 48 && h === 1 ? 0.4 : 1), w = 2 * ratio + 1;
        for (let k = Math.max(0, Math.ceil(fh - w)); k <= Math.min(B - 1, fh + w); k++) mag[k] += a * lobe(k - fh);
      }
      let s = 0; for (let k = 0; k < B; k++) { mag[k] = mag[k] ** POW; s += mag[k] ** 2; }
      s = Math.sqrt(s) || 1; for (let k = 0; k < B; k++) A[row + k] = mag[k] / s;
    });
    const G = new Float32Array(K * K);
    for (let i = 0; i < K; i++) for (let j = i; j < K; j++) { let s = 0; const a = i * B, b = j * B; for (let k = 0; k < B; k++) s += A[a + k] * A[b + k]; G[i * K + j] = G[j * K + i] = s; }
    return { L, A, G, K, win: hann(L) };
  }

  /* notes that were struck before the one that completed a group do not count for the next group */
  get want() { return this.wanted; }
  set want(v) { this.past = { keys: this.wanted || [], till: this.done }; this.wanted = v; this.after = this.now ? this.now.at : -Infinity; }

  push(x) {
    const { fir, m } = this, T = fir.length, all = new Float32Array(this.tail.length + x.length);
    all.set(this.tail); all.set(x, this.tail.length);
    let i = this.phase;
    for (; i + T <= all.length; i += m) { let s = 0; for (let k = 0; k < T; k++) s += fir[k] * all[i + k]; this.buf[this.n++ % this.size] = s; }
    const keep = all.length - (T - 1); this.phase = i - keep; this.tail = all.slice(keep);
    while (this.n - this.done >= 128) { this.done += 128; this.step(this.done); }
  }

  at(i) { return i < 0 || i < this.n - this.size ? 0 : this.buf[i % this.size]; }

  /* one 8 ms step: look for the start of a note, then analyse it as enough sound arrives */
  step(n) {
    const { re, im } = this; let e = 0;
    re.fill(0, 0, 512); im.fill(0, 0, 512);
    for (let i = 0; i < 512; i++) { const s = this.at(n - 512 + i); re[i] = s * this.swin[i]; if (i >= 256) e += s * s; }
    const r = Math.sqrt(e / 256); this.level = Math.max(r, this.level * 0.93);
    this.floor = Math.max(2e-5, r < this.floor ? this.floor * 0.9 + r * 0.1 : this.floor * 1.0015);
    this.sfft(re, im);
    const now = new Float32Array(200), ref = this.floor * 30 / this.gain; for (let k = 2; k < 200; k++) now[k] = Math.log1p(Math.hypot(re[k], im[k]) / ref);
    const old = this.hist.length > 2 ? this.hist[this.hist.length - 3] : now; let f = 0;
    for (let k = 2; k < 200; k++) { const d = now[k] - Math.max(old[k], old[k - 1], k < 199 ? old[k + 1] : 0); if (d > 0) f += d; }
    this.hist.push(now); if (this.hist.length > 4) this.hist.shift();
    this.flux.push(f); if (this.flux.length > 40) this.flux.shift();
    const q = this.flux, c = q.length - 3, v = q[c];
    if (c > 3 && v > 5 && v >= q[c - 1] && v >= q[c - 2] && v >= q[c - 3] && v > q[c + 1] && v > q[c + 2]) {
      let mean = 0; for (let i = 0; i < c - 3; i++) mean += q[i]; mean /= Math.max(1, c - 3);
      const at = n - 2 * 128 - 300;
      if (v > mean * 1.6 + 5 && at - this.prev > 0.055 * this.fs) { this.onsets.push({ at, prev: this.prev, pass: 0, found: new Set() }); this.prev = at; }
    }
    /* notes of a rolled chord come faster than one can be judged, so several are followed at once */
    for (const o of this.onsets) { this.now = o; while (o.pass < PASSES.length && n >= o.at + this.dict[o.pass].L) this.analyse(o, o.pass++); }
    this.now = null; if (this.onsets.length && this.onsets[0].pass === PASSES.length) this.onsets = this.onsets.filter(o => o.pass < PASSES.length);
  }

  spectrum(from, len, win) {
    const { re, im } = this; re.fill(0); im.fill(0); let s = 0;
    for (let i = 0; i < len; i++) { re[i] = this.at(from + i) * win[i]; s += win[i]; }
    this.fft(re, im); const out = new Float64Array(this.bins); for (let k = 0; k < this.bins; k++) out[k] = 2 * Math.hypot(re[k], im[k]) / s; return out;
  }

  /* how many cents the piano is off around key p */
  off(p) { let s = 0, w = 0.6; for (const q in this.tune) { const g = Math.exp(-(((p - q) / 10) ** 2)); s += g * this.tune[q]; w += g; } return Math.max(-40, Math.min(40, s / w)); }

  /* strengths of all 88 keys for the sound that began at `at` */
  solve(at, prev, d, wanted) {
    const a = this.spectrum(at, d.L, d.win), lb = Math.round(Math.max(0.045 * this.fs, Math.min(d.L, at - prev))), b = this.spectrum(at - lb, lb, lb === d.L ? d.win : hann(lb));
    const B = this.bins, K = d.K, y = new Float64Array(B); let top = 0;
    for (let k = 3; k < B; k++) { const v = a[k] * a[k] - 1.2 * b[k] * b[k]; y[k] = v > 0 ? Math.sqrt(v) : 0; if (y[k] > top) top = y[k]; }
    const cut = Math.max(top * 0.004, this.floor * 0.12); let en = 0;
    for (let k = 0; k < B; k++) { y[k] = y[k] > cut ? y[k] ** POW : 0; en += y[k] * y[k]; }
    const x = new Float64Array(K), c = new Float64Array(K), want = wanted && new Set(wanted), norm = Math.sqrt(en) || 1;
    const bent = CENTS.map(z => { if (!z) return y; const o = new Float64Array(B), q = 2 ** (z / 1200); for (let k = 3; k < B; k++) { const u = k * q, j = Math.floor(u); if (j + 1 < B) o[k] = y[j] + (y[j + 1] - y[j]) * (u - j); } return o; });
    const fit = (i, y) => { let s = 0; const r = i * B; for (let k = 3; k < B; k++) if (y[k]) s += d.A[r + k] * y[k]; return s / norm; }, cents = new Float64Array(N), like = new Float64Array(N), V = TIMBRE.length;
    for (let i = 0; i < N; i++) {
      const off = this.off(LO + i), home = Math.round(off / STEP) + 5; let z = home;
      if (LO + i >= SEEK) { let m = -1; CENTS.forEach((ct, j) => { const v = fit(i * V, bent[j]) * (1 - Math.abs(ct - off) * 0.003); if (v > m) { m = v; z = j; } }); like[i] = m; }
      cents[i] = CENTS[z]; for (let v = 0; v < V; v++) c[i * V + v] = fit(i * V + v, bent[z]);
    }
    /* two keys bent towards each other until they meet are one sound: only the better match stays */
    const out = new Uint8Array(N); for (let i = 1; i < N; i++) if (like[i] && like[i - 1] && 100 + cents[i] - cents[i - 1] < 75) out[like[i] > like[i - 1] ? i - 1 : i] = 1;
    const lam = Float64Array.from({ length: K }, (_, i) => out[i / V | 0] ? 9 : want && want.has(LO + (i / TIMBRE.length | 0)) ? 0.01 : 0.05);
    for (let it = 0; it < 60; it++) { let ch = 0; for (let i = 0; i < K; i++) { const v = Math.max(0, x[i] + c[i] - lam[i]), dx = v - x[i]; if (dx) { x[i] = v; const r = i * K; for (let j = 0; j < K; j++) c[j] -= dx * d.G[r + j]; ch = Math.max(ch, Math.abs(dx)); } } if (ch < 1e-3) break; }
    const s = new Float64Array(N); for (let i = 0; i < K; i++) s[i / TIMBRE.length | 0] += x[i];
    /* a key struck again while it still sounds can partly cancel itself, so what was ringing is told as well */
    const rings = p => { const f = 440 * 2 ** ((p - 69 + cents[p - LO] / 100) / 12) * FFT / this.fs, k = Math.round(f); let m = 0; for (let j = Math.max(0, k - 1); j <= Math.min(B - 1, k + 1); j++) m = Math.max(m, b[j]); return m > top * 0.5 && m > this.floor * 3; };
    return { s, top, cents, rings };
  }

  analyse(o, pass) {
    if (!pass || o.at > this.after) o.want = this.want; const want = o.want;
    const { s, top, cents, rings } = this.solve(o.at, o.prev, this.dict[pass], want), last = pass === PASSES.length - 1, alone = this.onsets.at(-1) === o;
    let mx = 0, mi = 0; for (let i = 0; i < N; i++) if (s[i] > mx && !this.mask.has(LO + i)) { mx = s[i]; mi = i; }
    if (this.trace) this.trace({ pass, s, top, mx, cents, at: o.at, floor: this.floor });
    if (top < this.floor * 0.8 || mx < 0.22) return;
    if (!want) {
      const got = []; for (let i = 0; i < N; i++) if (s[i] > Math.max(0.17, mx * 0.4) && !this.mask.has(LO + i)) got.push(LO + i);
      if (pass > 0 && got.length && this.cb.heard) this.cb.heard(got, last); return;
    }
    const need = [0.26, 0.2, 0.17][pass]; let best = 0;
    for (const p of want) { const v = s[p - LO], again = pass && rings(p) && (v > 0.1 && v > mx * 0.25 || [12, 19, 24].includes(LO + mi - p)); if (v > best) best = v; const under = pass && want.some(q => OVER.includes(p - q));
      if (!o.found.has(p) && (again || (under ? v > 0.03 && v > mx * 0.08 : pass && p >= 79 && want.length > 1 ? v > 0.1 && v > mx * 0.18 : v > need && v > mx * 0.35))) { o.found.add(p); if (this.cb.hit) this.cb.hit(p, v, want); } }
    if (last && alone) for (const p of o.found) if (p >= SEEK && s[p - LO] > 0.3 && s[p - LO] > mx * 0.6) { const was = this.tune[p]; this.tune[p] = was === undefined ? cents[p - LO] : was * 0.7 + cents[p - LO] * 0.3; }
    if (last && alone && want === this.want && !o.found.size && mx > 0.35 && mx > best * 2.5 && !(o.at < this.past.till + 0.3 * this.fs && this.past.keys.includes(LO + mi)) && this.cb.wrong) this.cb.wrong(LO + mi);
  }
}
if (typeof module !== 'undefined') module.exports = { Ear, LO, HI }; else root.Ear = Ear;
})(this);
