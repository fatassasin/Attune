// Renders test piano audio from the piano samples Windows ships in gm.dls.
const fs = require('fs');

function chunks(b, o, end) {
  const out = [];
  while (o + 8 <= end) {
    const id = b.toString('latin1', o, o + 4), size = b.readUInt32LE(o + 4), at = o + 8;
    out.push(id === 'LIST' || id === 'RIFF'
      ? { id, type: b.toString('latin1', at, at + 4), kids: chunks(b, at + 4, at + size) }
      : { id, at, size });
    o = at + size + (size & 1);
  }
  return out;
}

function loadPiano(path = 'C:/Windows/System32/drivers/gm.dls', program = 0) {
  const b = fs.readFileSync(path), root = chunks(b, 0, b.length)[0].kids;
  const list = (k, t) => k.find(c => c.type === t), leaf = (k, id) => k.find(c => c.id === id);
  const waves = list(root, 'wvpl').kids.map(w => {
    const f = leaf(w.kids, 'fmt '), d = leaf(w.kids, 'data'), s = leaf(w.kids, 'wsmp');
    const bits = b.readUInt16LE(f.at + 14), n = d.size / (bits / 8), pcm = new Float32Array(n);
    for (let i = 0; i < n; i++) pcm[i] = bits === 16 ? b.readInt16LE(d.at + i * 2) / 32768 : (b[d.at + i] - 128) / 128;
    return { rate: b.readUInt32LE(f.at + 4), pcm, smp: s && wsmp(b, s.at) };
  });
  const ptbl = leaf(root, 'ptbl');
  const n = b.readUInt32LE(ptbl.at + 4);
  if (n !== waves.length) throw new Error('unexpected wave table');
  const ins = list(root, 'lins').kids.find(i => {
    const h = leaf(i.kids, 'insh');
    return b.readUInt32LE(h.at + 4) === 0 && b.readUInt32LE(h.at + 8) === program;
  });
  const regions = list(ins.kids, 'lrgn').kids.map(r => {
    const h = leaf(r.kids, 'rgnh'), s = leaf(r.kids, 'wsmp'), w = leaf(r.kids, 'wlnk');
    const wave = waves[b.readUInt32LE(w.at + 8)];
    return { lo: b.readUInt16LE(h.at), hi: b.readUInt16LE(h.at + 2), wave, smp: s ? wsmp(b, s.at) : wave.smp };
  });
  return regions;
}

function wsmp(b, o) {
  const loops = b.readUInt32LE(o + 16), at = o + b.readUInt32LE(o);
  return { root: b.readUInt16LE(o + 4), fine: b.readInt16LE(o + 6), loop: loops ? [b.readUInt32LE(at + 8), b.readUInt32LE(at + 12)] : null };
}

// notes: [{p, t, d, v}] in seconds; returns mono Float32Array
function render(regions, notes, seconds, rate = 48000) {
  const out = new Float32Array(Math.ceil(seconds * rate));
  for (const { p, t, d = 1, v = 0.5 } of notes) {
    const r = regions.find(q => p >= q.lo && p <= q.hi);
    if (!r) throw new Error('no sample for ' + p);
    const { pcm } = r.wave, step = r.wave.rate / rate * 2 ** ((p - r.smp.root + r.smp.fine / 100) / 12);
    const tau = 0.35 + 2.4 * 2 ** ((60 - p) / 14), from = Math.round(t * rate);
    let x = 0;
    for (let i = from; i < out.length; i++) {
      const s = (i - from) / rate, rel = s > d ? Math.exp(-(s - d) / 0.09) : 1;
      if (rel < 1e-4) break;
      const k = Math.floor(x);
      if (k + 1 >= pcm.length) break;
      out[i] += v * rel * Math.exp(-s / tau) * (pcm[k] + (pcm[k + 1] - pcm[k]) * (x - k));
      x += step;
      if (r.smp.loop && x >= r.smp.loop[0] + r.smp.loop[1]) x -= r.smp.loop[1];
    }
  }
  return out;
}

// A second timbre: stretched partials, hammer noise, random partial levels.
function synth(notes, seconds, rand, rate = 48000) {
  const out = new Float32Array(Math.ceil(seconds * rate));
  for (const { p, t, d = 1, v = 0.5 } of notes) {
    const f = 440 * 2 ** ((p - 69) / 12), B = 0.00012 * 2 ** ((p - 48) / 9), from = Math.round(t * rate), slope = 0.75 + rand() * 0.7;
    const parts = [];
    for (let h = 1; h <= 16; h++) {
      const fh = h * f * Math.sqrt(1 + B * h * h);
      if (fh < rate * 0.45) parts.push([fh, (0.35 + rand() * 0.9) * h ** -slope * (p < 45 && h === 1 ? 0.3 : 1), rand() * 6.28, (0.4 + 2 * 2 ** ((60 - p) / 14)) / (1 + 0.25 * h)]);
    }
    for (let i = from; i < out.length; i++) {
      const s = (i - from) / rate, rel = s > d ? Math.exp(-(s - d) / 0.09) : 1;
      if (rel < 1e-4) break;
      let y = s < 0.02 ? (rand() - 0.5) * 0.35 * Math.exp(-s / 0.005) : 0;
      for (const [fh, a, ph, tau] of parts) y += a * Math.exp(-s / tau) * Math.sin(6.2832 * fh * s + ph);
      out[i] += v * 0.35 * rel * Math.min(1, s / 0.002) * y;
    }
  }
  return out;
}

// The thud of key, hammer and case under a note: as loud for high keys as for low ones, so it covers the high ones.
function knock(out, notes, rand, loud, rate = 48000) {
  for (const { p, t, v = 0.5 } of notes) {
    const from = Math.round(t * rate), modes = [95, 140, 210, 320, 450, 640, 880, 1250].map(f => [f * (0.9 + rand() * 0.2), (0.3 + rand()) * (f / 95) ** -0.5, rand() * 6.28, 0.012 + 0.05 * rand() * (95 / f) ** 0.4]);
    let lp = 0;
    for (let i = from; i < out.length && i < from + rate * 0.3; i++) {
      const s = (i - from) / rate; lp += 0.3 * (rand() - 0.5 - lp);
      let y = lp * 2 * Math.exp(-s / 0.008);
      for (const [f, a, ph, tau] of modes) y += a * Math.exp(-s / tau) * Math.sin(6.2832 * f * s + ph);
      out[i] += (0.3 + 0.7 * v) * loud * 0.12 * Math.min(1, s / 0.001) * y;
    }
  }
  return out;
}

// Room echo plus background noise, at levels a tablet mic would pick up.
function room(x, rand, { echo = 0.25, noise = 0.0015, rate = 48000 } = {}) {
  const y = Float32Array.from(x);
  for (const [ms, g] of [[11, 0.5], [23, -0.4], [37, 0.32], [61, -0.25], [97, 0.18], [151, 0.12], [233, 0.08]]) {
    const k = Math.round(ms * rate / 1000);
    for (let i = k; i < x.length; i++) y[i] += echo * g * 2 * x[i - k];
  }
  let lp = 0;
  for (let i = 0; i < y.length; i++) { lp += 0.05 * (rand() - 0.5 - lp); y[i] += noise * ((rand() - 0.5) + 6 * lp); }
  return y;
}

const rng = seed => () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

module.exports = { loadPiano, render, synth, knock, room, rng };
