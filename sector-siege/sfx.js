// Sector Siege weapon and explosion sounds, made in the browser (no audio files).
// The game's own versions were a few oscillators and a noise burst each. These are rendered once into small buffers:
// a gun has a sharp crack, a mechanical thump, a mid-range bark and a short outdoor slap; an explosion has a crack, a
// fireball that darkens as it rolls, a deep sub boom, a long wide rumble and falling debris. Three takes of each are
// kept and played at a slightly different speed every time, so repeated shots never sound like one sample.
// A gentle compressor on the effects bus keeps a big fight loud without clipping.
// build.py points the game's playMinigunChatter, playGunshotBlast, playArcadeLaser, playMissileLaunch,
// playBoomExplosion, playChainBlast, playChiptuneExplosion and playKillCrunch here, keeping their cooldown keys.
(function () {
  const TAU = Math.PI * 2;
  const TAKES = 3;

  // a tiny seeded random, so each take is different but the same every session
  const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
  const lpCoef = (fc, sr) => 1 - Math.exp(-TAU * fc / sr);

  // what each sound is: length in seconds, peak level, and how to draw it (r: random, sr: sample rate, L/R: out)
  const SOUNDS = {
    gatling: { dur: 0.16, peak: 0.32, draw: gun({ crack: 0.55, body: [170, 62, 60, 0.8], bark: [1500, 55, 0.65], ring: 0.07, tail: [14, 0.12], echo: 0 }) },
    cannon: { dur: 0.75, peak: 0.5, draw: gun({ crack: 0.75, body: [120, 38, 9, 1.1], bark: [900, 16, 0.75], ring: 0.03, tail: [7, 0.3], echo: 0.3 }) },
    plasma: { dur: 0.36, peak: 0.38, draw: plasma },
    missile: { dur: 0.95, peak: 0.45, draw: missile },
    boom: { dur: 1.4, peak: 0.6, draw: blast({ big: 0 }) },
    bigBoom: { dur: 2.3, peak: 0.72, draw: blast({ big: 1 }) },
    chain: { dur: 2.9, peak: 0.8, draw: blast({ big: 2 }) },
    kill: { dur: 0.8, peak: 0.55, draw: kill },
  };

  // ---- guns: crack, thump, bark, a little metal ring and a short room or outdoor slap
  function gun(o) {
    return (r, sr, L, R) => {
      const n = L.length, [f0, f1, fd, bg] = o.body, [bf, bd, bgain] = o.bark;
      const aHi = lpCoef(6000, sr), aB1 = lpCoef(bf * 1.8, sr), aB2 = lpCoef(bf * 0.55, sr), aT = lpCoef(1800, sr);
      let hp = 0, b1 = 0, b2 = 0, tl = 0, tr = 0, ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, w = r(), w2 = r();
        hp += (w - hp) * aHi;
        const crack = (w - hp) * Math.exp(-t * 420) * o.crack;
        ph += (f1 + (f0 - f1) * Math.exp(-t * fd * 0.9)) / sr;
        const body = Math.sin(TAU * ph) * Math.exp(-t * fd * 0.75) * Math.min(1, t / 0.0008) * bg;
        b1 += (w - b1) * aB1; b2 += (b1 - b2) * aB2;
        const bark = (b1 - b2) * 2.2 * Math.exp(-t * bd) * bgain;
        const ring = (Math.sin(TAU * 2350 * t) + Math.sin(TAU * 3170 * t) * 0.7) * Math.exp(-t * 70) * o.ring;
        tl += (w - tl) * aT; tr += (w2 - tr) * aT;
        const tail = Math.exp(-t * o.tail[0]) * Math.min(1, t / 0.01) * o.tail[1];
        const y = crack + body + bark + ring;
        L[i] = y + tl * tail; R[i] = y + tr * tail;
      }
      if (o.echo) slap(L, R, sr, o.echo);
    };
  }

  // two darker, quieter copies at 70 ms and 125 ms, one leaning each way: the shot bouncing off the arena walls
  function slap(L, R, sr, g) {
    const d1 = Math.round(sr * 0.07), d2 = Math.round(sr * 0.125), a = lpCoef(1400, sr), n = L.length;
    const srcL = L.slice(), srcR = R.slice();
    let el = 0, er = 0;
    for (let i = 0; i < n; i++) {
      el += ((i >= d1 ? srcL[i - d1] : 0) - el) * a;
      er += ((i >= d2 ? srcR[i - d2] : 0) - er) * a;
      L[i] += el * g + er * g * 0.4; R[i] += er * g + el * g * 0.4;
    }
  }

  // ---- plasma: a round falling "thwomp" with a bit of FM shimmer, a sub kick and a soft air whoosh
  function plasma(r, sr, L, R) {
    const n = L.length, aW = lpCoef(2200, sr);
    let ph = 0, mph = 0, sph = 0, wl = 0, wr = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, f = 150 + 520 * Math.exp(-t * 16);
      mph += f * 1.5 / sr; ph += f / sr; sph += (45 + 60 * Math.exp(-t * 40)) / sr;
      const idx = 2.6 * Math.exp(-t * 14);
      const tone = Math.sin(TAU * ph + idx * Math.sin(TAU * mph)) * Math.exp(-t * 11) * Math.min(1, t / 0.002) * 0.6;
      const sub = Math.sin(TAU * sph) * Math.exp(-t * 18) * 0.7;
      wl += (r() - wl) * aW; wr += (r() - wr) * aW;
      const air = Math.exp(-t * 20) * Math.min(1, t / 0.004) * 0.35;
      L[i] = tone + sub + wl * air; R[i] = tone + sub + wr * air;
    }
  }

  // ---- missile: an ignition pop, then a rising whoosh that flies from one side to the other over a low rumble
  function missile(r, sr, L, R) {
    const n = L.length, aR = lpCoef(160, sr);
    let ph = 0, lo = 0, bp = 0, band = 0, rum = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, w = r();
      ph += (60 + 90 * Math.exp(-t * 30)) / sr;
      const pop = Math.sin(TAU * ph) * Math.exp(-t * 22) * 0.9 + w * Math.exp(-t * 300) * 0.5;
      // a resonant band whose centre climbs from 500 Hz to 2.6 kHz
      const fc = 500 + 2100 * (1 - Math.exp(-t * 3)), f = 2 * Math.sin(Math.PI * fc / sr), q = 0.35;
      lo += f * band; const hi = w - lo - q * band; band += f * hi; bp = band;
      const whoosh = bp * Math.min(1, t / 0.04) * Math.exp(-t * 3.4) * 0.55;
      rum += (w - rum) * aR;
      const rumble = rum * 3 * Math.min(1, t / 0.03) * Math.exp(-t * 4);
      const pan = Math.min(1, t / 0.7);
      L[i] = pop + rumble + whoosh * (1.2 - pan); R[i] = pop + rumble + whoosh * (0.2 + pan);
    }
  }

  // ---- explosions: crack, a fireball that darkens as it rolls, a sub boom, a wide rumble and falling debris
  function blast(o) {
    return (r, sr, L, R) => {
      const n = L.length, big = o.big;
      const decay = [4, 2.7, 2.2][big], rumDecay = [1.9, 1.25, 1][big], subG = [1, 1.2, 1.3][big];
      const aRum = lpCoef(110, sr), aHi = lpCoef(5000, sr);
      let f1l = 0, f2l = 0, f1r = 0, f2r = 0, rl = 0, rr = 0, hp = 0, ph = 0, ph2 = 0, a = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, wl = r(), wr = r();
        if ((i & 15) === 0) a = lpCoef(170 + 3600 * Math.exp(-t * (6 / (1 + big * 0.6))), sr);
        hp += (wl - hp) * aHi;
        const crack = (wl - hp) * Math.exp(-t * 260) * 0.8;
        f1l += (wl - f1l) * a; f2l += (f1l - f2l) * a; f1r += (wr - f1r) * a; f2r += (f1r - f2r) * a;
        const fire = Math.min(1, t / 0.004) * Math.exp(-t * decay) * 1.6;
        ph += (30 + 45 * Math.exp(-t * 6)) / sr;
        let sub = Math.sin(TAU * ph) * Math.exp(-t * 3.4) * Math.min(1, t / 0.003) * subG;
        if (big && t > 0.13) { const u = t - 0.13; ph2 += (34 + 36 * Math.exp(-u * 7)) / sr; sub += Math.sin(TAU * ph2) * Math.exp(-u * 3) * Math.min(1, u / 0.004) * 0.8; }
        rl += (wl - rl) * aRum; rr += (wr - rr) * aRum;
        const rum = Math.min(1, t / 0.06) * Math.exp(-t * rumDecay) * 5;
        L[i] = crack + f2l * fire + sub + rl * rum; R[i] = crack + f2r * fire + sub + rr * rum;
      }
      // debris: small bright knocks scattered left and right, thinning out
      const hits = [14, 26, 40][big];
      for (let k = 0; k < hits; k++) {
        const t0 = 0.08 + Math.pow((r() + 1) / 2, 1.7) * (n / sr) * 0.7, s0 = Math.floor(t0 * sr), pan = (r() + 1) / 2;
        const g = 0.12 * Math.exp(-t0 * 1.6) * (0.5 + (r() + 1) / 4), f = 900 + 1800 * (r() + 1) / 2;
        for (let i = 0; i < sr * 0.02 && s0 + i < n; i++) {
          const y = Math.sin(TAU * f * i / sr) * Math.exp(-i / sr * 260) * g;
          L[s0 + i] += y * (1 - pan) * 2; R[s0 + i] += y * pan * 2;
        }
      }
    };
  }

  // ---- a confirmed kill: a metal crunch, a short blast under it and the game's own reward ding on top
  function kill(r, sr, L, R) {
    const n = L.length, aB1 = lpCoef(3200, sr), aB2 = lpCoef(1100, sr);
    let b1 = 0, b2 = 0, ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, w = r();
      b1 += (w - b1) * aB1; b2 += (b1 - b2) * aB2;
      const crunch = (b1 - b2) * 2.4 * Math.exp(-t * 24) * (1 + 0.5 * Math.sin(TAU * 38 * t));
      ph += (45 + 80 * Math.exp(-t * 18)) / sr;
      const thump = Math.sin(TAU * ph) * Math.exp(-t * 7) * 0.9;
      const ding = t > 0.05 ? Math.sin(TAU * 1174.66 * (t - 0.05)) * Math.exp(-(t - 0.05) * 9) * Math.min(1, (t - 0.05) / 0.003) * 0.3 : 0;
      L[i] = crunch + thump + ding; R[i] = crunch * 0.9 + thump + ding;
    }
  }

  // render one take: draw, soft-saturate, normalise to the sound's peak, and fade the last 10 ms
  function render(name, take, sr) {
    const def = SOUNDS[name], n = Math.round(def.dur * sr), L = new Float32Array(n), R = new Float32Array(n);
    def.draw(rng(0x51e9e + take * 7919 + name.length * 104729), sr, L, R);
    let pk = 0;
    for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * 1.3); R[i] = Math.tanh(R[i] * 1.3); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
    const g = def.peak / (pk || 1), fade = Math.round(sr * 0.01);
    for (let i = 0; i < n; i++) { const f = i > n - fade ? (n - i) / fade : 1; L[i] *= g * f; R[i] *= g * f; }
    return [L, R];
  }

  // takes are rendered at 48 kHz while the page is idle (the menus), one take at a time so a frame never waits long;
  // Web Audio resamples them to the device's rate. A sound needed before its turn is rendered on the spot.
  const SR = 48000, takes = new Map(), bufs = new Map();
  const take = (name, k) => { const key = name + k; if (!takes.has(key)) takes.set(key, render(name, k, SR)); return takes.get(key); };
  function buffer(ctx, name) {
    const k = Math.floor(Math.random() * TAKES), key = name + k;
    let b = bufs.get(key);
    if (!b || b.ctx !== ctx) {
      const [L, R] = take(name, k);
      b = { ctx, buf: ctx.createBuffer(2, L.length, SR) };
      b.buf.getChannelData(0).set(L); b.buf.getChannelData(1).set(R); bufs.set(key, b);
    }
    return b.buf;
  }
  function warm() {
    const jobs = [];
    for (const name of Object.keys(SOUNDS)) for (let k = 0; k < TAKES; k++) jobs.push([name, k]);
    const idle = typeof requestIdleCallback === 'function' ? f => requestIdleCallback(f, { timeout: 2000 }) : f => setTimeout(f, 60);
    const next = () => { const j = jobs.shift(); if (!j) return; try { take(j[0], j[1]); } catch {} idle(next); };
    idle(next);
  }
  if (typeof window !== 'undefined') setTimeout(warm, 1500);

  // the game's audio object (a) decides cooldown, mute and the voice limit through begin(key), as before
  function play(a, name, key) {
    const g = a.begin(key);
    if (!g) return;
    try {
      const { ctx, out, now } = g;
      if (!a.__ssComp && a.master) {
        const c = ctx.createDynamicsCompressor();
        c.threshold.value = -12; c.knee.value = 8; c.ratio.value = 4; c.attack.value = 0.003; c.release.value = 0.25;
        out.disconnect(); out.connect(c); c.connect(a.master); a.__ssComp = c;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer(ctx, name);
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * 0.045;
      src.onended = () => { a.activeVoices = Math.max(0, a.activeVoices - 1); try { src.disconnect(); } catch {} };
      src.connect(out);
      src.start(now);
      a.activeVoices += 1; // counted only once it is really playing
    } catch {}
  }

  const SS_SFX = { play, render, SOUNDS };
  if (typeof globalThis !== 'undefined') globalThis.SS_SFX = SS_SFX;
  if (typeof module !== 'undefined' && module.exports) module.exports = SS_SFX;
})();
