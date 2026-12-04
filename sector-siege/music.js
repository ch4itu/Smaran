// Sector Siege background music: an original epic combat loop, made in the browser (no audio files).
// Late-90s breakbeat and a deep gliding bass under a driving string ostinato, a choir, low brass swells, a taiko
// ensemble, a marching snare and a horn fanfare, in a big hall. Em, C, G, D at 118 BPM: heroic, not gloomy.
// 16 bars (32.5 s): the first 8 build, the second 8 carry the theme and end on a timpani roll into the loop's first boom; it loops seamlessly.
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
  // Em, C, G, D (two bars each), twice: the heroic minor progression, rising back into Em
  const prog = [[52, 59, 64, 67], [48, 55, 60, 64], [55, 59, 62, 67], [50, 57, 62, 66]];
  const roots = [40, 36, 43, 38];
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
      if (fill && k >= 8 && b === bars - 1) continue; // the last bar ends on a timpani roll instead (below)
      if (fill && k >= 8) { if (k % 2 === 0) tom(s0, 0.6 + (k - 8) * 0.06, [98, 82, 73, 65][(k - 8) / 2]); continue; }
      if (c === 'K') kick(s0, k === 0 ? 1 : 0.85);
      if (intro) continue;
      if (c === 'S') snare(s0, 1);
      if (c === 'g') snare(s0 + swing, 0.28);
      if (c === 'h' || (c === '.' && k % 2 === 1)) shaker(s0 + swing, c === 'h' ? 1 : 0.5);
    }
  }
  // a marching snare under the theme: soft sixteenths with accents, a roll into each phrase
  const march = 'A.ssA.s.A.ssA.ss';
  for (let b = 8; b < bars - 1; b++) {
    for (let k = 0; k < 16; k++) {
      const c = b % 2 && k >= 12 ? 's' : march[k];
      if (c === '.') continue;
      snare(Math.round((b * 16 + k) * step * SR), c === 'A' ? 0.42 : 0.2);
    }
  }
  // war drums: a big low boom at the start of each half
  for (const b of [0, 8]) tom(Math.round(b * barLen * SR), 1.3, 48);

  // ---- bass: legato, gliding, low-passed: a rolling line, never a buzz
  const riff = [0, null, null, 0, null, 7, null, 0, 12, null, 7, null, 5, null, 7, null];
  {
    let ph = 0, f = hz(rootAt(0) - 12), lp = 0, lp2 = 0, target = f;
    stem(i => {
      const pos = i / SR, b = Math.floor(pos / barLen), k = Math.floor(pos / step) % 16, off = riff[k];
      if (off !== null) target = hz(rootAt(b) - 12 + off);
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
        let e = 0, inc = 0;
        for (let s = s0; s < s1; s++) {
          if (((s - s0) & 15) === 0) { // envelope and vibrato move slowly: work them out every 16 samples
            const x = s / SR - start; e = cos01(x, 1.2) * (x > len ? 1 - cos01(x - len, rel) : 1) * 0.04 * lvl;
            inc = f * (1 + 0.002 * Math.sin(TAU * 5.3 * x + k)) / SR;
          }
          ph += inc;
          const y = wave(ph) * e;
          put(s, y * (1 - pan) * 2, y * pan * 2, 0.7);
        }
      }
    });
  }

  // ---- brass theme over the second half (MIDI note, start in beats from bar 8, length in beats)
  // a horn fanfare: a short pickup, a leap up, a long held note; each phrase starts higher than the last
  const theme = [[64, 0, 1.5], [71, 1.5, 0.5], [76, 2, 4], [74, 6, 1], [71, 7, 1],
    [72, 8, 1.5], [76, 9.5, 0.5], [79, 10, 3], [76, 13, 1], [72, 14, 2],
    [74, 16, 1.5], [79, 17.5, 0.5], [83, 18, 4], [81, 22, 1], [79, 23, 1],
    [78, 24, 1.5], [81, 25.5, 0.5], [86, 26, 4], [83, 30, 2]];
  for (const [m, b0, beats] of theme) {
    // horns, low horns an octave down, and trumpets an octave up joining for the last two phrases
    for (const [oct, g] of [[0, 1], [-12, 0.6], [12, b0 >= 16 ? 0.22 : 0]]) {
      if (!g) continue;
      const top = oct > 0 ? 0.25 : 1; // the trumpets an octave up keep their upper harmonics soft, so they shine without glare
      const f = hz(m + oct), start = (32 + b0) * beat, len = beats * beat - 0.08;
      let ph = 0;
      const s0 = Math.floor(start * SR), s1 = Math.ceil((start + len + 0.7) * SR);
      for (let s = s0; s < s1; s++) {
        const x = s / SR - start, e = cos01(x, 0.12) * (x > len ? 1 - cos01(x - len, 0.7) : 1), vib = 1 + 0.004 * Math.sin(TAU * 5 * x) * cos01(x, 0.6);
        ph += f * vib / SR;
        const p = TAU * ph, br = 0.4 + 0.6 * e;
        const y = (Math.sin(p) + Math.sin(2 * p) * 0.5 * br + (Math.sin(3 * p) * 0.28 + Math.sin(4 * p) * 0.1) * br * br * top) * e * 0.11 * g;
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

  // ---- a wavetable for any harmonic recipe (index 1 = fundamental), normalised
  const mkTable = amps => {
    const t = new Float32Array(TN + 1); let pk = 0;
    for (let i = 0; i <= TN; i++) { const p = i / TN * TAU; let v = 0; for (let h = 1; h < amps.length; h++) if (amps[h]) v += Math.sin(h * p) * amps[h]; t[i] = v; pk = Math.max(pk, Math.abs(v)); }
    for (let i = 0; i <= TN; i++) t[i] /= pk;
    return t;
  };
  const look = (t, ph) => { const x = (ph - Math.floor(ph)) * TN, i = x | 0; return t[i] + (t[i + 1] - t[i]) * (x - i); };

  // ---- string ostinato: short, low, driving sixteenths on the chord root, from bar 2 to the end
  const ost = [0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 7, 0, 12, 7];
  for (let b = 2; b < bars; b++) {
    const lvl = b < 8 ? 0.45 + (b - 2) * 0.07 : 1.25;
    for (let k = 0; k < 16; k++) {
      const s0 = Math.round((b * 16 + k) * step * SR), f = hz(rootAt(b) + 12 + ost[k]), acc = k % 4 === 0 ? 1 : 0.72, dur = 0.16;
      for (const [d, pan] of [[-0.003, 0.35], [0.003, 0.65]]) {
        let ph = pan;
        for (let i = 0; i < SR * dur; i++) {
          const x = i / SR; ph += f * (1 + d) / SR;
          const y = wave(ph) * Math.exp(-x * 22) * cos01(x, 0.006) * 0.14 * acc * lvl;
          put(s0 + i, y * (1 - pan) * 2, y * pan * 2, 0.35);
        }
      }
    }
  }

  // ---- choir: a soft "aah" on the chords, entering at bar 4 and full under the theme
  const formants = [[800, 80, 1], [1150, 90, 0.5], [2900, 120, 0.06]];
  const choirTable = f => { const a = [0]; for (let h = 1; h * f < 3400; h++) { let v = 0; for (const [F, bw, g] of formants) v += g / (1 + ((h * f - F) / bw) ** 2); a.push((v + 0.02) / Math.sqrt(h)); } return mkTable(a); };
  for (let c = 2; c < bars / 2; c++) {
    const start = c * 2 * barLen - 0.6, len = 2 * barLen + 0.2, rel = 1.4, lvl = c < 4 ? 0.5 : 1;
    const notes = [...chordAt(c * 2).slice(1), chordAt(c * 2)[0] + 12];
    notes.forEach((m, k) => {
      const f0 = hz(m), tb = choirTable(f0);
      for (const [d, pan, vr] of [[-0.004, 0.2, 5.1], [0, 0.5, 5.6], [0.0045, 0.8, 4.8]]) {
        let ph = (k * 0.31 + pan) % 1;
        const s0 = Math.floor(start * SR), s1 = Math.ceil((start + len + rel) * SR);
        let e = 0, inc = 0;
        for (let s = s0; s < s1; s++) {
          if (((s - s0) & 15) === 0) {
            const x = s / SR - start; e = cos01(x, 0.9) * (x > len ? 1 - cos01(x - len, rel) : 1) * 0.022 * lvl;
            inc = f0 * (1 + d + 0.005 * Math.sin(TAU * vr * x + k + pan * 3) * cos01(x, 1)) / SR;
          }
          ph += inc;
          const y = look(tb, ph) * e;
          put(s, y * (1 - pan) * 2, y * pan * 2, 0.9);
        }
      }
    });
  }

  // ---- low brass swells at each chord change of the theme: root, fifth and octave, opening up as they swell
  const dark = mkTable([0, 1, 0.45, 0.15, 0.05]);
  const bright = mkTable([0, 1, 0.7, 0.55, 0.42, 0.33, 0.26, 0.2, 0.15, 0.11, 0.08, 0.06, 0.04]);
  for (const b of [8, 10, 12, 14]) {
    const r = rootAt(b) - 12, start = b * barLen, len = 1.5, rel = 1.2;
    for (const [m, g] of [[r, 1], [r + 7, 0.7], [r + 12, 0.6]]) {
      for (const d of [-0.003, 0.003]) {
        const f = hz(m) * (1 + d); let ph = d > 0 ? 0.5 : 0;
        const s0 = Math.floor(start * SR), s1 = Math.ceil((start + len + rel) * SR);
        for (let s = s0; s < s1; s++) {
          const x = s / SR - start, sw = cos01(x, 0.35), e = sw * (x > len ? 1 - cos01(x - len, rel) : 1), open = sw * Math.exp(-Math.max(0, x - 0.35) * 1.2);
          ph += f / SR;
          const y = (look(dark, ph) * (1 - open) + look(bright, ph) * open) * e * 0.07 * g;
          put(s, y * (d < 0 ? 1.1 : 0.9), y * (d < 0 ? 0.9 : 1.1), 0.5);
        }
      }
    }
  }

  // ---- taiko ensemble: deep drums with a skin slap, on the beat in the build, a full rhythm under the theme
  const taiko = (s0, vel) => {
    let ph = 0, a = 0, a2 = 0;
    for (let i = 0; i < SR * 1.1; i++) {
      const x = i / SR; ph += (52 + 46 * Math.exp(-x * 26)) / SR; a += (rnd() - a) * 0.09; a2 += (a - a2) * 0.09;
      const y = (Math.sin(TAU * ph) * Math.exp(-x * 4.2) * 0.45 + a2 * Math.exp(-x * 30) * 2.2) * Math.min(1, x / 0.0015) * vel;
      put(s0 + i, y, y, 0.55);
    }
  };
  const taikoPat = [[0, 1], [3, 0.55], [6, 0.75], [8, 0.9], [12, 0.65], [14, 0.8], [16, 1], [19, 0.55], [22, 0.75], [24, 0.9], [26, 0.6], [28, 0.75], [30, 0.85]];
  for (let b = 4; b < bars; b += 2) {
    for (const [k, v] of taikoPat) {
      if (b < 8 && k % 8) continue;
      if (b === bars - 2 && k >= 24) continue; // room for the timpani roll
      taiko(Math.round((b * 16 + k) * step * SR), (b < 8 ? 0.6 : 1) * v);
    }
  }

  // ---- a timpani roll on D that swells through the last two beats and lands on the loop's first boom
  for (let j = 0; j < 16; j++) {
    const s0 = Math.round(((bars - 1) * 16 + 8 + j / 2) * step * SR), vel = 0.15 + 0.85 * (j / 15) ** 1.6;
    for (let i = 0; i < SR * 0.9; i++) {
      const x = i / SR, e = Math.exp(-x * 3.2) * Math.min(1, x / 0.003);
      const y = (Math.sin(TAU * 73.4 * x) + Math.sin(TAU * 110.1 * x) * 0.45 + Math.sin(TAU * 145.3 * x) * 0.25 * Math.exp(-x * 4)) * e * 0.16 * vel;
      put(s0 + i, y, y, 0.5);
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
      for (let k = 0; k < 6; k++) { const y = cb[k][ci[k]]; cf[k] = y * 0.6 + cf[k] * 0.4; cb[k][ci[k]] = into + cf[k] * 0.88; if (++ci[k] === cb[k].length) ci[k] = 0; hall += y; }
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
