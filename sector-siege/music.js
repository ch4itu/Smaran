// Sector Siege background music: an original epic combat loop, made in the browser (no audio files).
// Late-90s breakbeat and a deep gliding bass under cinematic strings, a brass theme, war drums and a big hall, in
// E minor at 118 BPM. 16 bars (32.5 s): the first 8 build, the second 8 carry the theme; it loops seamlessly.
// Smooth by design: no white-noise hats or wind, every note fades in, drums are dark and round, a soft limiter on top.
// It replaces the game's own loop (function Ite) at build time; the game plays whatever buffer Ite returns.
function Ite(t) {
  const SR = 24000, bpm = 118, beat = 60 / bpm, step = beat / 4, barLen = beat * 4, bars = 16, n = Math.round(SR * barLen * bars);
  const buf = t.createBuffer(2, n, SR), L = buf.getChannelData(0), R = buf.getChannelData(1);
  const TAU = Math.PI * 2, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const dry = new Float32Array(n * 2), send = new Float32Array(n * 2);
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
  const put = (s, l, r, fx) => { const i = ((s % n) + n) % n; dry[i * 2] += l; dry[i * 2 + 1] += r; if (fx) { send[i * 2] += l * fx; send[i * 2 + 1] += r * fx; } };
  const cos01 = (x, a) => x <= 0 ? 0 : x >= a ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x / a);
  // Em, Cmaj7, Am, B (two bars each), twice
  const prog = [[52, 59, 64, 67], [48, 55, 59, 64], [45, 52, 57, 60], [47, 51, 54, 59]];
  const roots = [40, 36, 33, 35];
  const chordAt = b => prog[Math.floor(b / 2) % 4], rootAt = b => roots[Math.floor(b / 2) % 4];
  // a continuous voice runs round the loop twice; its end crossfades into its start over 60 ms so the seam is silent
  const XF = Math.round(SR * 0.06);
  const stem = gen => {
    const start = new Float32Array(XF * 2);
    for (let s = 0; s < n * 2 + XF; s++) {
      const i = s % n, v = gen(i);
      if (s < n) continue;
      if (s < 2 * n) { dry[i * 2] += v[0]; dry[i * 2 + 1] += v[1]; send[i * 2] += v[0] * v[2]; send[i * 2 + 1] += v[1] * v[2]; if (i < XF) { start[i * 2] = v[0]; start[i * 2 + 1] = v[1]; } continue; }
      const w = 1 - (s - 2 * n) / XF;
      dry[i * 2] += (v[0] - start[i * 2]) * w; dry[i * 2 + 1] += (v[1] - start[i * 2 + 1]) * w;
    }
  };

  // ---- drums: a two-bar breakbeat, dark and round. K kick, S snare, g ghost, h soft shaker
  const pat = ['K.h.S.hgh.K.S.h.', 'K.h.S.h.hKK.S.hg'];
  const kick = (s0, vel) => {
    let ph = 0;
    for (let i = 0; i < SR * 0.5; i++) {
      const x = i / SR; ph += (44 + 100 * Math.exp(-x * 34)) / SR;
      const y = Math.sin(TAU * ph) * Math.exp(-x * 6.5) * Math.min(1, x / 0.002) * 0.6 * vel;
      put(s0 + i, y, y, 0.04);
    }
  };
  const snare = (s0, vel) => {
    let ph = 0, a = 0, b = 0;
    for (let i = 0; i < SR * 0.35; i++) {
      const x = i / SR; a += (rnd() - a) * 0.22; b += (a - b) * 0.35; // dark noise
      ph += (180 - 30 * Math.min(1, x * 15)) / SR;
      const y = (Math.sin(TAU * ph) * Math.exp(-x * 22) * 0.34 + b * Math.exp(-x * 13) * 0.5) * Math.min(1, x / 0.0015) * vel;
      put(s0 + i, y * 0.95, y, 0.45);
    }
  };
  const shaker = (s0, vel) => {
    let a = 0, b = 0, prev = 0;
    for (let i = 0; i < SR * 0.06; i++) {
      const x = i / SR; a += (rnd() - a) * 0.3; b = 0.85 * (b + a - prev); prev = a; // band-limited, not hissy
      const y = b * Math.exp(-x * 55) * cos01(x, 0.004) * 0.05 * vel;
      put(s0 + i, y * 0.8, y * 1.1, 0.15);
    }
  };
  const tom = (s0, vel, f0) => {
    let ph = 0;
    for (let i = 0; i < SR * 0.7; i++) {
      const x = i / SR; ph += (f0 + f0 * 0.8 * Math.exp(-x * 18)) / SR;
      const y = Math.sin(TAU * ph) * Math.exp(-x * 5) * Math.min(1, x / 0.002) * 0.42 * vel;
      put(s0 + i, y, y, 0.5);
    }
  };
  for (let b = 0; b < bars; b++) {
    const p = pat[b % 2], fill = b % 8 === 7, intro = b < 2;
    for (let k = 0; k < 16; k++) {
      const s0 = Math.round((b * 16 + k) * step * SR), c = p[k], swing = k % 2 ? Math.round(step * 0.12 * SR) : 0;
      if (fill && k >= 8) { if (k % 2 === 0) tom(s0, 0.6 + (k - 8) * 0.06, [98, 82, 73, 65][(k - 8) / 2]); continue; }
      if (c === 'K') kick(s0, k === 0 ? 1 : 0.85);
      if (intro) continue;
      if (c === 'S') snare(s0, 1);
      if (c === 'g') snare(s0 + swing, 0.28);
      if (c === 'h' || (c === '.' && k % 2 === 1)) shaker(s0 + swing, c === 'h' ? 1 : 0.5);
    }
  }
  // war drums: a big low boom at the start of each half
  for (const b of [0, 8]) tom(Math.round(b * barLen * SR), 1.3, 48);

  // ---- bass: legato, gliding, low-passed: a rolling line, never a buzz
  const riff = [0, null, null, 0, null, 7, null, 0, 10, null, 7, null, 5, null, 3, null];
  {
    let ph = 0, f = hz(rootAt(0) - 12), lp = 0, lp2 = 0, target = f;
    stem(i => {
      const pos = i / SR, b = Math.floor(pos / barLen), k = Math.floor(pos / step) % 16, off = riff[k];
      if (off !== null) target = hz(rootAt(b) - 12 + (b % 4 === 3 && off === 10 ? 12 : off));
      f += (target - f) * 0.004;
      ph += f / SR; ph -= Math.floor(ph);
      lp += (Math.sin(TAU * ph) + Math.sin(TAU * ph * 2) * 0.25 + Math.sin(TAU * ph * 3) * 0.06 - lp) * 0.08; lp2 += (lp - lp2) * 0.08;
      const y = lp2 * 0.3;
      return [y, y, 0];
    });
  }

  // ---- strings: big detuned chords that swell in, softly bowed, quieter in the build and full in the theme
  const TN = 2048, table = new Float32Array(TN + 1);
  for (let i = 0; i <= TN; i++) { const p = i / TN * TAU; table[i] = (Math.sin(p) + Math.sin(2 * p) * 0.4 + Math.sin(3 * p) * 0.18 + Math.sin(4 * p) * 0.08 + Math.sin(5 * p) * 0.04) * 0.6; }
  const wave = ph => { const x = (ph - Math.floor(ph)) * TN, i = x | 0; return table[i] + (table[i + 1] - table[i]) * (x - i); };
  for (let c = 0; c < bars / 2; c++) {
    const start = c * 2 * barLen - 0.4, len = 2 * barLen + 0.1, rel = 1.3, lvl = c < 4 ? 0.6 + c * 0.1 : 1;
    const notes = [...chordAt(c * 2), chordAt(c * 2)[0] + 12];
    notes.forEach((m, k) => {
      for (const [d, pan] of [[-0.0035, 0.25], [0.004, 0.75]]) {
        const f = hz(m) * (1 + d);
        let ph = (k * 0.29 + c * 0.17 + pan) % 1;
        const s0 = Math.floor(start * SR), s1 = Math.ceil((start + len + rel) * SR);
        for (let s = s0; s < s1; s++) {
          const x = s / SR - start, e = cos01(x, 1.2) * (x > len ? 1 - cos01(x - len, rel) : 1);
          ph += f * (1 + 0.002 * Math.sin(TAU * 5.3 * x + k)) / SR;
          const y = wave(ph) * e * 0.04 * lvl;
          put(s, y * (1 - pan) * 2, y * pan * 2, 0.7);
        }
      }
    });
  }

  // ---- brass theme over the second half (MIDI note, start in beats from bar 8, length in beats), an octave doubled
  const theme = [[76, 0, 2], [79, 2, 1], [78, 3, 1], [76, 4, 4], [72, 8, 2], [74, 10, 1], [76, 11, 1], [71, 12, 4],
    [69, 16, 2], [72, 18, 2], [76, 20, 2], [74, 22, 2], [71, 24, 2], [75, 26, 2], [78, 28, 4]];
  for (const [m, b0, beats] of theme) {
    for (const [oct, g] of [[0, 1], [-12, 0.55]]) {
      const f = hz(m + oct), start = (32 + b0) * beat, len = beats * beat - 0.08;
      let ph = 0;
      const s0 = Math.floor(start * SR), s1 = Math.ceil((start + len + 0.7) * SR);
      for (let s = s0; s < s1; s++) {
        const x = s / SR - start, e = cos01(x, 0.12) * (x > len ? 1 - cos01(x - len, 0.7) : 1), vib = 1 + 0.004 * Math.sin(TAU * 5 * x) * cos01(x, 0.6);
        ph += f * vib / SR;
        const p = TAU * ph, br = 0.4 + 0.6 * e;
        const y = (Math.sin(p) + Math.sin(2 * p) * 0.5 * br + Math.sin(3 * p) * 0.28 * br * br + Math.sin(4 * p) * 0.1 * br * br) * e * 0.06 * g;
        put(s, y * 0.55, y * 0.45, 0.6);
      }
    }
  }

  // ---- in the build: a soft echoing pulse of the chord tones, rising into the theme
  for (let b = 2; b < 8; b++) {
    const ch = chordAt(b);
    for (let k = 2; k < 16; k += 4) {
      const s0 = Math.round((b * 16 + k) * step * SR), f = hz(ch[(k >> 2) % 4] + 12);
      for (let i = 0; i < SR * 0.5; i++) {
        const x = i / SR, e = Math.exp(-x * 7) * cos01(x, 0.006);
        const y = (Math.sin(TAU * f * x) + Math.sin(TAU * f * 2 * x) * 0.2) * e * 0.035 * (0.6 + b * 0.06);
        put(s0 + i, y * 1.1, y * 0.9, 0.9);
      }
    }
  }

  // ---- a dotted-eighth echo and a big dark hall on the send, run round the loop twice so the tails wrap
  const dl = Math.round(step * 3 * SR), eL = new Float32Array(dl), eR = new Float32Array(dl);
  const cl = [1557, 1617, 1491, 1422, 1277, 1356].map(d => Math.round(d * SR / 44100 * 1.7)), cb = cl.map(d => new Float32Array(d)), ci = cl.map(() => 0), cf = cl.map(() => 0);
  const al = [556, 441].map(d => Math.round(d * SR / 44100)), ab = al.map(d => new Float32Array(d)), ai = [0, 0];
  let ei = 0, el = 0, er = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let s = 0; s < n; s++) {
      const sl = send[s * 2], sr = send[s * 2 + 1];
      const yl = eL[ei], yr = eR[ei];
      el += (yr - el) * 0.35; er += (yl - er) * 0.35;
      eL[ei] = sl * 0.5 + el * 0.38; eR[ei] = sr * 0.5 + er * 0.38;
      if (++ei === dl) ei = 0;
      const into = (sl + sr) * 0.5;
      let hall = 0;
      for (let k = 0; k < 6; k++) { const y = cb[k][ci[k]]; cf[k] = y * 0.45 + cf[k] * 0.55; cb[k][ci[k]] = into + cf[k] * 0.88; if (++ci[k] === cb[k].length) ci[k] = 0; hall += y; }
      hall *= 0.12;
      for (let k = 0; k < 2; k++) { const y = ab[k][ai[k]], v = hall + y * 0.5; ab[k][ai[k]] = v; if (++ai[k] === ab[k].length) ai[k] = 0; hall = y - v * 0.5; }
      if (pass === 1) {
        L[s] = Math.tanh((dry[s * 2] + yl * 0.35 + hall * 0.9) * 1.4) * 0.35;
        R[s] = Math.tanh((dry[s * 2 + 1] + yr * 0.35 + hall * 0.9) * 1.4) * 0.35;
      }
    }
  }
  return buf;
}
module.exports = Ite;
