// Sector Siege options: the background music picker, the arenas' colours, button captions and the cockpit crosshair.
//
// Music: the three tracks that came with the game (grid_runner, acid_bass, nitro_circuit) are embedded in the page
// (build.py puts them in globalThis.SS_TRACK_DATA as base64 MP3). Only the chosen track is decoded, and the last one is let go, so a phone holds one track in memory at a time.
// Each track is trimmed of the MP3's silent edges and its end is crossfaded into its start, so it loops without a gap.
// The choice is kept on this device. The game's music player calls Ite(ctx), which build.py points at SS_TRACKS.load.
//
// Crosshair: in the cockpit view (camera FPS) a small crosshair sits in the middle of the screen. The camera code
// marks each frame it draws in cockpit view (SS_FPS_T), so the crosshair hides by itself in menus and other views.
(function () {
  const TRACKS = [
    { id: 'grid_runner', label: 'GRID RUNNER' },
    { id: 'acid_bass', label: 'ACID BASS' },
    { id: 'nitro_circuit', label: 'NITRO CIRCUIT' },
  ];
  const KEY = 'ss-music';
  const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: v => { try { localStorage.setItem(KEY, v); } catch {} } };
  const has = id => !!(globalThis.SS_TRACK_DATA || {})[id];
  const current = () => { const id = store.get(); return TRACKS.find(t => t.id === id && has(id)) || TRACKS.find(t => has(t.id)) || TRACKS[0]; };

  let held = null; // { id, ctx, result }: the one decoded track kept for reuse

  function bytes(b64) {
    const s = atob(b64), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }
  function decode(ctx, ab) {
    return new Promise((ok, no) => { const p = ctx.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); });
  }
  // trim the silent edges and crossfade the end into the start: returns the loop points in seconds
  function seamless(buf) {
    const sr = buf.sampleRate, n = buf.length, ch = [];
    for (let c = 0; c < buf.numberOfChannels; c++) ch.push(buf.getChannelData(c));
    const loud = i => ch.some(d => Math.abs(d[i]) > 0.003);
    let s = 0; while (s < Math.min(n, sr) && !loud(s)) s++;
    let e = n - 1; while (e > n - 8 * sr && e > s && !loud(e)) e--;
    if (e - s < sr) return { loopStartSec: 0, loopEndSec: buf.duration };
    const cf = Math.min(Math.round(0.6 * sr), Math.floor((e - s) / 4));
    for (const d of ch) for (let i = 0; i < cf; i++) { const t = i / cf; d[e - cf + i] = d[e - cf + i] * Math.cos(t * Math.PI / 2) + d[s + i] * Math.sin(t * Math.PI / 2); }
    return { loopStartSec: (s + cf) / sr, loopEndSec: e / sr };
  }

  async function load(ctx) {
    const t = current();
    if (!has(t.id)) return null;
    if (held && held.id === t.id && held.ctx === ctx) return held.result;
    held = null; // let the previous track go before decoding the next
    try {
      const b = await decode(ctx, bytes(globalThis.SS_TRACK_DATA[t.id]));
      held = { id: t.id, ctx, result: { buffer: b, ...seamless(b) } };
      return held.result;
    } catch (err) { return null; } // a browser that cannot decode the MP3 plays the game without music
  }

  function next() {
    const list = TRACKS.filter(t => has(t.id)), i = list.indexOf(current());
    const t = list[(i + 1) % list.length];
    store.set(t.id);
    try { globalThis.SS_MUSIC_RELOAD?.(); } catch {}
    return t.label;
  }

  globalThis.SS_TRACKS = { load, next, label: () => current().label, list: TRACKS };

  // ---- clearer, warmer light for each arena: a cleaner sky, a higher sun and stronger fill light, so walls and
  // ground read in colour instead of dark brown. Natural tones, no neon.
  const PALETTES = {
    ironworks: { zenithColor: '#2a66b0', midSkyColor: '#74ade0', horizonColor: '#cfe0ec', skirtColor: '#7a7468', backdropColor: '#8d9caa',
      bgColor: '#cddbe6', fogColor: '#cddbe6', fogNear: 150, fogFar: 360, groundTint: '#ece9e4', sunColor: '#ffe6bd', sunIntensity: 5.4,
      ambientColor: '#fff2e2', ambientIntensity: 1.85, hemiSkyColor: '#cfe4f6', hemiGroundColor: '#86705a', sunOffset: [40, 46, 26] },
    canals: { fogNear: 150, fogFar: 360, groundTint: '#dfe8ee', ambientIntensity: 2.1, hemiGroundColor: '#86a0b0', sunIntensity: 5.0, sunOffset: [28, 46, 22] },
    spaceport: { zenithColor: '#2c3a7a', midSkyColor: '#7b6aa8', horizonColor: '#f1ac7c', skirtColor: '#4a4058', backdropColor: '#6a587a',
      bgColor: '#e9b08a', fogColor: '#e9b08a', fogNear: 150, fogFar: 360, groundTint: '#e4e7ee', sunColor: '#ffd9a8', sunIntensity: 5.2,
      ambientColor: '#f8ece0', ambientIntensity: 2.0, hemiSkyColor: '#e4d6cc', hemiGroundColor: '#6e665e', sunOffset: [38, 40, -24] },
    canyon: { fogNear: 150, fogFar: 360, ambientIntensity: 2.15, sunOffset: [16, 52, 12] },
  };
  // ---- each map's skyline beyond the outer wall, with its own character: refinery stacks and cooling towers
  // (Ironworks), container stacks, gantry cranes and ships (Canals), a rocket on its gantry, radar dishes and hangars
  // (Spaceport), layered red mesas and buttes (Canyon). Built from the game's own box and cylinder makers, merged into
  // one mesh with a colour per piece (lighter towards the top), and lit, so they read as buildings, not flat cut-outs.
  const SRGB = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  globalThis.SS_SKYLINE = (mapId, H) => {
    let seed = { ironworks: 4101, canals: 4202, spaceport: 4303, canyon: 4404 }[mapId] || 1;
    const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const pick = a => a[Math.floor(r() * a.length)];
    const parts = [];
    const box = (o, c) => parts.push([H.box(o), c]);
    const cyl = (o, c) => parts.push([H.cyl({ seg: 12, ...o }), c]);
    // a local frame at a spot, facing the arena: a = sideways along the wall, f = towards the arena, y = up.
    // Only ry and rz are used for turning (rz first, about the facing axis), so pieces stay upright.
    const frame = (x, z, ry) => {
      const sx = Math.cos(ry), sz = -Math.sin(ry), fx = Math.sin(ry), fz = Math.cos(ry);
      const L = (a, f) => [x + sx * a + fx * f, z + sz * a + fz * f];
      return {
        b: (a, f, y, w, h, d, c, rz = 0, ex = 0) => { const [px, pz] = L(a, f); box({ x: px, y, z: pz, w, h, d, ry: ry + ex, rz }, c); },
        c: (a, f, y, rt, rb, h, c, o = {}) => { const [px, pz] = L(a, f); cyl({ x: px, y, z: pz, rt, rb, h, ...o, ry: ry + (o.ry || 0) }, c); },
      };
    };
    // rows of windows on the face of a block that looks at the arena; a few of them lit
    const windows = (F, a0, f0, w, y0, floors, fh, glass, lit, pitch = 3.2) => {
      const n = Math.max(1, Math.round(w / pitch)), cw = w / n;
      for (let k = 0; k < floors; k++) for (let j = 0; j < n; j++) {
        if (r() < 0.07) continue;
        F.b(a0 - w / 2 + cw * (j + 0.5), f0 + 0.12, y0 + fh * (k + 0.55), cw * 0.6, fh * 0.46, 0.26, lit && r() < 0.22 ? lit : glass);
      }
    };
    // a sphere (or dome) from stacked rings
    const ball = (F, a, f, y, rad, c, top = false, n = 6) => {
      for (let i = top ? n / 2 : 0; i < n; i++) {
        const a0 = -Math.PI / 2 + Math.PI * i / n, a1 = a0 + Math.PI / n;
        const y0 = rad * Math.sin(a0), y1 = rad * Math.sin(a1);
        F.c(a, f, y + (y0 + y1) / 2, rad * Math.cos(a1), rad * Math.cos(a0), y1 - y0, c);
      }
    };
    // a lattice tower: four legs, rings of braces and cross bracing on the arena face
    const lattice = (F, a, f, h, w, c, top = 0) => {
      for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.b(a + p * w / 2, f + q * w / 2, h / 2, 0.55, h, 0.55, c);
      const step = 5, diag = Math.hypot(w, step), ang = Math.atan2(step, w);
      for (let y = step, k = 0; y < h; y += step, k++) {
        for (const q of [-1, 1]) F.b(a, f + q * w / 2, y, w, 0.3, 0.3, c);
        for (const p of [-1, 1]) F.b(a + p * w / 2, f, y, 0.3, 0.3, w, c);
        F.b(a, f + w / 2, y - step / 2, diag, 0.25, 0.25, c, k % 2 ? ang : -ang);
      }
      if (top) F.b(a, f, h + 0.3, w + 1.2, 0.6, w + 1.2, c);
    };
    // a gabled house whose gable faces the arena: body, a 45-degree roof and the gable triangle
    const gabled = (F, a, f, w, h, d, wall, roof, glass, lit) => {
      const hw = w / 2;
      F.b(a, f, h / 2, w, h, d, wall);
      F.b(a, f, h, hw * Math.SQRT2, hw * Math.SQRT2, d, wall, Math.PI / 4);
      for (const s of [-1, 1]) F.b(a + s * hw / 2, f, h + hw / 2 + 0.2, hw * Math.SQRT2 + 0.6, 0.35, d + 0.5, roof, -s * Math.PI / 4);
      const floors = Math.max(1, Math.floor((h - 1) / 3.4));
      windows(F, a, f + d / 2, w * 0.8, 1, floors, 3.4, glass, lit, w / 2);
      F.b(a, f + d / 2 + 0.1, h + hw * 0.45, 1, 1.2, 0.24, glass);
    };
    const stack = (F, a, f, y0, prof, c) => { // a column of frustums following a radius profile [[y, r], ...]
      for (let k = 0; k < prof.length - 1; k++) {
        const [ya, ra] = prof[k], [yb, rb2] = prof[k + 1];
        F.c(a, f, y0 + (ya + yb) / 2, rb2, ra, yb - ya, typeof c === 'function' ? c(k) : c);
      }
    };

    const near = [], far = [], out = H.half + 54;
    for (let i = -5; i <= 5; i++) {
      const along = i * 56 + (r() - 0.5) * 14, off = out + r() * 22;
      near.push([along, -off, 0], [along, off, Math.PI], [-off, along, Math.PI / 2], [off, along, -Math.PI / 2]);
    }
    for (let i = -3; i <= 3; i++) {
      const along = i * 92 + (r() - 0.5) * 30, off = H.half + 150 + r() * 50;
      far.push([along, -off, 0], [along, off, Math.PI], [-off, along, Math.PI / 2], [off, along, -Math.PI / 2]);
    }
    const ok = ([x, z]) => !(Math.abs(x) < H.half + 40 && Math.abs(z) < H.half + 40);

    const B = {
      ironworks: {
        near: [
          F => { // brick factory hall: window rows, a north-light sawtooth roof and a chimney
            const w = 34 + r() * 16, d = 20, h = 12 + r() * 5, brick = pick(['#9a5a3e', '#8a4e36', '#a8694a']);
            F.b(0, 0, 0.7, w + 0.5, 1.4, d + 0.5, '#5a4034'); F.b(0, 0, h / 2, w, h, d, brick);
            windows(F, 0, d / 2, w * 0.9, 1.6, 2, (h - 2) / 2, '#2b3138', '#f2c46b');
            const n = Math.round(w / 6), tw = w / n;
            for (let t = 0; t < n; t++) {
              const a = -w / 2 + tw * (t + 0.5);
              F.b(a - tw * 0.1, 0, h + 1.5, tw * 1.05, 0.45, d, '#6d747b', 0.48);
              F.b(a + tw / 2 - 0.3, 0, h + 1.5, 0.35, 3, d - 0.4, '#38434d');
            }
            const ch = 34 + r() * 16;
            F.c(w / 2 - 4, -d / 4, ch / 2, 1.5, 2.3, ch, brick);
            F.c(w / 2 - 4, -d / 4, ch - 3, 1.62, 1.62, 1.2, '#e8e2d8'); F.c(w / 2 - 4, -d / 4, ch + 0.4, 1.8, 1.8, 0.8, '#3b3d40');
          },
          F => { // refinery: distillation columns with platform rings, a flare stack and a pipe rack
            [[-10, 30], [-2, 42], [6, 26]].forEach(([a, h0]) => {
              const h = h0 + r() * 8, rad = 1.8 + r() * 0.8;
              F.c(a, 0, h / 2, rad, rad, h, '#d9d5cc');
              for (let y = 7; y < h; y += 8) F.c(a, 0, y, rad + 0.35, rad + 0.35, 0.5, '#555b61');
              F.c(a, 0, h + 0.8, 0.3, rad, 1.6, '#b9b4aa');
            });
            F.c(16, -3, 26, 0.55, 0.9, 52, '#8c9399'); F.c(16, -3, 52.6, 0.7, 0.7, 1.4, '#c94a2c'); F.c(16, -3, 54.3, 0.1, 0.8, 2.2, '#ffb347');
            for (let a = -18; a <= 24; a += 7) { F.b(a, 6, 3.5, 0.5, 7, 0.5, '#6d6258'); F.b(a, 6, 7, 0.5, 0.5, 4, '#6d6258'); }
            for (const [y, f, c] of [[7.6, 5, '#a3482f'], [7.6, 6.4, '#c9c2b6'], [7.6, 7.7, '#7d8890']]) F.c(3, f, y, 0.5, 0.5, 44, c, { rz: Math.PI / 2 });
          },
          F => { // a pair of cooling towers: hyperbolic shells, a dark rim, a pump house
            for (const [a, s] of [[-13, 1], [13, 0.82]]) {
              const W = (13 + r() * 2) * s, h = (36 + r() * 6) * s;
              const prof = []; for (let k = 0; k <= 7; k++) { const t = k / 7; prof.push([t * h, W * (0.64 + 0.36 * Math.pow((t - 0.72) / 0.72, 2))]); }
              stack(F, a, 0, 0, prof, '#d3ccc0');
              F.c(a, 0, h + 0.3, prof[7][1] + 0.2, prof[7][1] + 0.2, 0.6, '#7d7870');
            }
            F.b(0, 12, 3, 12, 6, 7, '#8f5a3f'); windows(F, 0, 15.5, 10, 0.5, 1, 5, '#2b3138', null);
          },
          F => { // gas holder in its rust-red guide frame, and a water tower on legs
            const R = 11 + r() * 2, h = 18 + r() * 6;
            F.c(-6, 0, h / 2, R, R, h, '#7e8a86', { seg: 16 }); F.c(-6, 0, h + 0.6, R * 0.6, R, 1.2, '#6c7774', { seg: 16 });
            for (let k = 0; k < 10; k++) { const t = k / 10 * Math.PI * 2; F.b(-6 + Math.cos(t) * (R + 0.9), Math.sin(t) * (R + 0.9), (h + 6) / 2, 0.7, h + 6, 0.7, '#a3482f'); }
            for (const y of [h * 0.35, h * 0.7, h + 5.5]) F.c(-6, 0, y, R + 1, R + 1, 0.45, '#a3482f', { seg: 16 });
            for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.b(16 + p * 2.6, q * 2.6, 9, 0.45, 18, 0.45, '#55504a');
            F.c(16, 0, 21, 4, 4, 6, '#b9b2a6'); F.c(16, 0, 25, 0.3, 4.3, 2.2, '#6d747b');
          },
          F => { // grain-style silos with a headhouse and an inclined conveyor
            for (let k = 0; k < 4; k++) { F.c(-6 + k * 6.6, 0, 12, 3.2, 3.2, 24, '#d8d0c2'); F.c(-6 + k * 6.6, 0, 25.2, 0.5, 3.3, 2.4, '#8c8f93'); }
            F.b(3.9, 0, 28.5, 24, 5, 6, '#9a6b4b'); windows(F, 3.9, 3, 22, 26.5, 1, 4, '#2b3138', '#f2c46b');
            F.b(-17, 0, 14, Math.hypot(20, 28), 1.6, 2.4, '#7a6f62', Math.atan2(28, 20));
            F.b(-27, 0, 1.5, 6, 3, 6, '#5e6670');
          },
        ],
        far: F => r() < 0.5 ? (lattice(F, 0, 0, 44 + r() * 14, 5, '#8a8f96', 1), F.b(0, 0, 40, 18, 0.6, 1, '#8a8f96'))
          : (() => { const h = 60 + r() * 25; for (let b = 0; b < 7; b++) F.c(0, 0, (b + 0.5) * h / 7, 2.8 - b * 0.18, 3 - b * 0.18, h / 7, b % 2 ? '#e8e2d8' : '#b8452f'); })(),
      },
      canals: {
        near: [
          F => { // a row of narrow gabled canal houses in old harbour colours
            const n = 5 + Math.floor(r() * 3); let a = -n * 3.6;
            for (let k = 0; k < n; k++) {
              const w = 6 + r() * 2;
              gabled(F, a + w / 2, (r() - 0.5) * 1.5, w, 10 + Math.floor(r() * 3) * 3.4, 12, pick(['#8e3b2e', '#a8553a', '#c99a5b', '#e3d6bf', '#5f7f86', '#7b4a3a', '#b9763f']), pick(['#3b3532', '#5a3a30', '#2f3d44']), '#26323a', '#f2c46b');
              a += w + 0.2;
            }
          },
          F => { // brick warehouse with loading doors, a hoist beam and a parapet
            const w = 38 + r() * 10, h = 15 + r() * 4, d = 22;
            F.b(0, 0, h / 2, w, h, d, '#8a4632'); F.b(0, 0, h + 0.6, w + 0.6, 1.2, d + 0.6, '#6e3828');
            windows(F, 0, d / 2, w * 0.92, 5, 3, (h - 5) / 3, '#26323a', '#f2c46b', 4.2);
            for (const a of [-w / 3, 0, w / 3]) F.b(a, d / 2 + 0.1, 2.3, 4, 4.6, 0.3, '#2f4a3f');
            F.b(0, d / 2 + 1.4, h - 1.5, 0.6, 0.6, 3, '#3b3d40'); F.b(0, 0, h + 3, 10, 4, 8, '#9b5a3e');
            gabled(F, 0, 0, 10, h + 5, 8, '#9b5a3e', '#3b3532', '#26323a', null);
          },
          F => { // ship-to-shore crane: A-frame legs, braces, machinery house and boom; containers beside it
            for (const p of [-7, 7]) for (const q of [-6, 6]) F.b(p, q, 15, 1.4, 30, 1.4, '#c94a2c');
            for (const q of [-6, 6]) { F.b(0, q, 29.5, 16, 1.4, 1.4, '#c94a2c'); F.b(0, q, 15, Math.hypot(14, 26), 0.7, 0.7, '#c94a2c', Math.atan2(26, 14)); }
            F.b(0, 0, 32, 10, 4, 8, '#e0dcd3'); F.b(0, -14, 30.5, 3, 2, 50, '#d55a33');
            F.b(0, 4, 38, 1, 12, 1, '#c94a2c'); F.b(0, -14, 34, 0.25, 0.25, 50, '#3b3d40', 0, 0);
            const cols = ['#b8452f', '#2f6c9a', '#3f7d58', '#d08a2e', '#8a8f96', '#6b4a8a'];
            for (let a = 12; a <= 30; a += 6.3) for (let l = 0; l < 1 + Math.floor(r() * 4); l++) F.b(a, 0, 1.3 + l * 2.7, 6, 2.6, 12.5, pick(cols));
          },
          F => { // red and white lighthouse with gallery and lantern, and the keeper's cottage
            const h = 30 + r() * 6, bands = 6;
            for (let b = 0; b < bands; b++) { const t0 = b / bands, t1 = (b + 1) / bands; F.c(0, 0, (t0 + t1) / 2 * h, 4 - 1.5 * t1, 4 - 1.5 * t0, h / bands, b % 2 ? '#f1eee8' : '#c0392b'); }
            F.c(0, 0, h + 0.3, 3.6, 3.6, 0.6, '#2d2f33'); F.c(0, 0, h + 2.2, 1.9, 1.9, 3.2, '#ffe3a0'); F.c(0, 0, h + 4.6, 0.3, 2.4, 1.8, '#2d2f33');
            gabled(F, 12, 2, 9, 5.5, 8, '#f1eee8', '#a8553a', '#26323a', '#f2c46b');
          },
          F => { // a cargo ship: hull with a pointed bow, deck containers, bridge block and funnel
            const L = 52;
            F.b(0, 0, 3.5, L, 7, 11, '#2c3b4d'); F.b(L / 2, 0, 3.5, 7.8, 7, 7.8, '#2c3b4d', 0, Math.PI / 4);
            F.b(0, 0, 0.6, L + 0.2, 1.2, 11.2, '#9b3b2c'); F.b(0, 0, 7.2, L, 0.4, 11, '#6d6258');
            const cols = ['#b8452f', '#2f6c9a', '#3f7d58', '#d08a2e', '#8a8f96'];
            for (let a = -6; a <= 22; a += 6.2) for (const f of [-2.7, 2.7]) for (let l = 0; l < 1 + Math.floor(r() * 3); l++) F.b(a, f, 8.7 + l * 2.6, 6, 2.5, 5.2, pick(cols));
            F.b(-18, 0, 12, 9, 9, 10, '#e9e6df'); windows(F, -18, 5, 8, 10, 2, 3, '#26323a', '#f2c46b', 2);
            F.b(-18, 0, 16.8, 13, 0.6, 10.6, '#d9d5cc'); F.c(-23, 0, 18, 1.4, 1.7, 7, '#c94a2c'); F.c(-23, 0, 21.8, 1.45, 1.45, 0.8, '#1e2226');
          },
        ],
        far: F => {
          if (r() < 0.55) { // wind turbine
            const h = 58 + r() * 12; F.c(0, 0, h / 2, 0.9, 1.6, h, '#eeeeea'); F.b(0, 1, h + 0.6, 2, 2, 5, '#eeeeea');
            const t0 = r() * 2; for (let k = 0; k < 3; k++) { const t = t0 + k * 2.094; F.b(Math.sin(t) * 12, 3.6, h + 0.6 + Math.cos(t) * 12, 1, 24, 0.35, '#f4f4f0', -t); }
          } else { // hill town with a church spire
            for (let k = 0; k < 7; k++) gabled(F, -24 + k * 8 + r() * 2, (r() - 0.5) * 10, 7, 7 + r() * 6, 9, pick(['#c99a5b', '#e3d6bf', '#a8553a', '#d9c7a6']), '#5a3a30', '#26323a', null);
            F.b(6, -8, 13, 5, 26, 5, '#b9a888'); F.c(6, -8, 32, 0.1, 3.6, 12, '#3f4a4f', { seg: 4, ry: Math.PI / 4 });
          }
        },
      },
      spaceport: {
        near: [
          F => { // air traffic control tower: tapered shaft, flared glass cab, roof and mast
            const h = 34 + r() * 8;
            F.c(0, 0, h / 2, 2.6, 3.6, h, '#e6e3dc'); F.b(0, 3, h / 2, 0.8, h * 0.8, 0.5, '#28323f');
            F.c(0, 0, h + 0.8, 7, 4, 1.6, '#cfccc4'); F.c(0, 0, h + 3.2, 6.8, 6.4, 3.2, '#28323f', { seg: 16 }); F.c(0, 0, h + 2.4, 6.85, 6.85, 0.35, '#ffcf8a', { seg: 16 });
            F.c(0, 0, h + 5.3, 7.4, 7.2, 1, '#5e6a78', { seg: 16 }); F.c(0, 0, h + 9.5, 0.15, 0.25, 7.5, '#9aa3ad'); F.c(0, 0, h + 13.4, 0.35, 0.35, 0.6, '#ff5a3c');
            F.b(12, 0, 3.5, 14, 7, 10, '#cfd3d8'); windows(F, 12, 5, 12, 0.6, 2, 3.2, '#28323f', '#ffcf8a');
          },
          F => { // arched hangar with ribs, a striped door and a lit strip along the base
            const R = 11 + r() * 3, L = 36 + r() * 10;
            F.c(0, 0, 0, R, R, L, '#c7cbd1', { rz: Math.PI / 2, seg: 20 });
            for (let a = -L / 2 + 3; a < L / 2; a += 6) F.c(a, 0, 0, R + 0.25, R + 0.25, 0.7, '#5e6a78', { rz: Math.PI / 2, seg: 20 });
            F.b(L / 2 + 0.1, 0, R * 0.38, 0.4, R * 0.75, R * 1.3, '#d9a23b'); F.b(L / 2 + 0.2, 0, R * 0.38, 0.4, 1, R * 1.3, '#2b2f36');
            F.b(0, R * 0.62, 1.6, L * 0.8, 0.5, 0.3, '#ffcf8a');
          },
          F => { // launch complex: rocket with boosters and fins, a lattice service tower and its arms
            const h = 42 + r() * 6;
            F.c(0, 0, 4 + h / 2, 3, 3, h, '#eeeeea'); for (const y of [12, 24, 36]) F.c(0, 0, 4 + y, 3.05, 3.05, 1.3, '#20242b');
            F.c(0, 0, 4 + h + 4, 0.2, 3, 8, '#c94a2c');
            for (const s of [-1, 1]) { F.c(s * 4.4, 0, 4 + 12, 1.4, 1.4, 24, '#e3e3df'); F.c(s * 4.4, 0, 4 + 25.5, 0.1, 1.4, 3, '#c94a2c'); F.b(s * 3.4, 0, 6, 2.2, 4, 0.3, '#20242b', -s * 0.35); }
            F.b(0, 0, 2, 16, 4, 16, '#6b6f75');
            lattice(F, 0, -9, h + 10, 5, '#a7442e', 1);
            for (const y of [18, 34, h]) F.b(0, -5, 4 + y, 1, 1, 6, '#a7442e');
          },
          F => { // radomes and a big tracking dish
            for (const [a, rad] of [[-12, 6], [2, 4.5]]) { F.c(a, 0, 1.5, rad + 0.5, rad + 0.5, 3, '#9aa3ad'); ball(F, a, 0, 3, rad, '#f1f1ee', true, 8); }
            F.c(16, 0, 7, 1, 1.6, 14, '#c8ccd0'); F.b(16, 0, 14.5, 4, 2, 3, '#9aa3ad');
            F.c(16, 0, 19, 9, 1.5, 4, '#e8eaec', { rz: 0.55, seg: 16 }); F.c(16, 0, 19, 0.2, 0.2, 9, '#5e6a78', { rz: 0.55 });
          },
          F => { // fuel farm: spherical tanks on legs joined by pipes
            for (const a of [-12, 0, 12]) {
              for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.b(a + p * 2.8, q * 2.8, 3, 0.5, 6, 0.5, '#6b6f75');
              ball(F, a, 0, 9, 4.6, '#efede6', false, 8); F.c(a, 0, 9, 4.65, 4.65, 0.4, '#c94a2c', { seg: 16 });
            }
            F.c(0, 5.5, 2, 0.5, 0.5, 30, '#9aa3ad', { rz: Math.PI / 2 });
          },
        ],
        far: F => r() < 0.6 ? (() => { const R = 44 + r() * 24, h = 22 + r() * 14; stack(F, 0, 0, 0, [[0, R], [h * 0.35, R * 0.86], [h * 0.75, R * 0.7], [h, R * 0.62]], k => ['#5d4f70', '#6a587a', '#7a6488'][k]); F.c(0, 0, h + 0.8, R * 0.58, R * 0.62, 1.6, '#86709a', { seg: 9 }); })()
          : (lattice(F, 0, 0, 50 + r() * 20, 4, '#9aa3ad', 1), F.c(0, 0, 70, 0.3, 0.3, 1, '#ff5a3c')),
      },
      canyon: {
        near: [
          F => { // a layered mesa with a leaning spire
            const strata = ['#9c4a2b', '#b8673a', '#c98a52', '#ddb88a', '#a85a33'], w = 22 + r() * 18, layers = 3 + Math.floor(r() * 3);
            let y = 0;
            for (let l = 0; l < layers; l++) { const h = 5 + r() * 6, rb = w * (1 - l * 0.13), rt = rb * (0.92 - r() * 0.06); F.c(0, 0, y + h / 2, rt, rb, h, strata[l % 5], { seg: 7, ry: r() * 3 }); y += h; }
            F.c(w * 0.8, 0, 14, 2.6, 5, 28, '#a14d2c', { seg: 6 }); F.c(w * 0.8, 0, 28.6, 3.6, 3, 1.4, '#6b3a24', { seg: 6 });
          },
          F => { // hoodoos: thin rock towers with hard caprocks
            const n = 4 + Math.floor(r() * 4);
            for (let k = 0; k < n; k++) {
              const a = (k - n / 2) * 6 + r() * 3, f = (r() - 0.5) * 10, h = 12 + r() * 16, rad = 1.6 + r() * 1.4;
              stack(F, a, f, 0, [[0, rad * 1.7], [h * 0.3, rad * 1.1], [h * 0.55, rad * 1.3], [h * 0.8, rad * 0.8], [h, rad]], j => ['#c98a52', '#b8673a', '#ddb88a', '#a85a33'][j]);
              F.c(a, f, h + 0.7, rad * 1.5, rad * 1.3, 1.4, '#6b3a24', { seg: 7 });
            }
          },
          F => { // a natural rock arch
            const span = 22 + r() * 10, h = 16 + r() * 6;
            for (const s of [-1, 1]) stack(F, s * span / 2, 0, 0, [[0, 6], [h * 0.5, 4.2], [h, 4.6]], j => ['#b8673a', '#c98a52'][j]);
            F.b(0, 0, h + 2.5, span + 9, 5, 8, '#c98a52'); F.b(0, 0, h + 5.4, span * 0.7, 1.6, 7, '#ddb88a'); F.b(0, 0, h + 0.2, span * 0.55, 1.6, 6.4, '#a85a33');
          },
          F => { // an old mining outpost: headframe with its wheel, sheds, a wooden water tank and spoil heap
            for (const s of [-1, 1]) F.b(s * 3.2, 0, 11, 0.8, 22.5, 0.8, '#6b4a33', s * 0.15);
            F.b(0, -5, 10, 0.8, 22, 0.8, '#6b4a33', 0); F.b(0, 0, 21.5, 8, 0.8, 1.2, '#6b4a33');
            F.c(0, 0.8, 22.5, 2.6, 2.6, 0.5, '#2f2b28', { rz: Math.PI / 2, seg: 14 });
            for (const [a, w] of [[11, 9], [21, 7]]) { F.b(a, 0, 2.2, w, 4.4, 7, '#8d8a84'); F.b(a, 0, 4.9, w + 1, 0.3, 7.6, '#9b5a3a', 0.12); }
            for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.b(-12 + p * 1.8, q * 1.8, 4, 0.4, 8, 0.4, '#6b4a33');
            F.c(-12, 0, 10, 2.6, 2.6, 4, '#7a5236'); F.c(-12, 0, 12.6, 0.2, 2.9, 1.2, '#4b3a2c');
            F.c(-24, 2, 3, 0.8, 9, 6, '#b99876', { seg: 9 });
          },
          F => { // a wide butte
            const w = 34 + r() * 20; F.c(0, 0, 9, w * 0.82, w, 18, '#b8673a', { seg: 8 }); F.c(0, 0, 19.5, w * 0.78, w * 0.82, 3, '#ddb88a', { seg: 8 });
          },
        ],
        far: F => {
          const strata = ['#9c4a2b', '#b8673a', '#c98a52', '#ddb88a', '#a85a33'], w = 40 + r() * 34, layers = 3 + Math.floor(r() * 3);
          let y = 0; for (let l = 0; l < layers; l++) { const h = 8 + r() * 8, rb = w * (1 - l * 0.14), rt = rb * 0.9; F.c(0, 0, y + h / 2, rt, rb, h, strata[(l + 1) % 5], { seg: 7, ry: r() * 3 }); y += h; }
        },
      },
    }[mapId];
    if (B) {
      // neighbours along a wall are always different kinds; each wall starts at a different kind
      near.forEach((s, i) => { if (ok(s)) B.near[(Math.floor(i / 4) + (i % 4) * 2) % B.near.length](frame(...s)); });
      far.forEach(s => { if (ok(s)) B.far(frame(...s)); });
    }
    // canal banks: a stone quay kerb on both sides of every canal, a wet dark band at the
    // waterline and mooring bollards, with gaps where bridges cross and ramps come down.
    // Decoration only: the arena's own collision is unchanged.
    if (mapId === 'canals') {
      const M = (globalThis.SS_DATA && globalThis.SS_DATA.Hn && globalThis.SS_DATA.Hn.canals) || {};
      const gaps = [...(M.bridges || []).map(b => [b.x, b.z, b.w / 2 + 1, b.d / 2 + 1]),
        ...(M.ramps || []).map(p => { const e = Math.max(p.w, p.d) / 2 + 2; return [p.x, p.z, e, e]; })];
      const open = (x, z) => !gaps.some(([gx, gz, hx, hz]) => Math.abs(x - gx) < hx && Math.abs(z - gz) < hz);
      const STEP = 4;
      for (const c of M.canals || []) {
        const alongZ = c.d > c.w, len = alongZ ? c.d : c.w, half = (alongZ ? c.w : c.d) / 2;
        for (const side of [-1, 1]) {
          for (let s = -len / 2 + STEP / 2, k = 0; s < len / 2; s += STEP, k++) {
            const x = alongZ ? c.x + side * (half + 0.8) : c.x + s, z = alongZ ? c.z + s : c.z + side * (half + 0.8);
            if (!open(x, z)) continue;
            const wx = alongZ ? c.x + side * (half - 0.7) : x, wz = alongZ ? z : c.z + side * (half - 0.7);
            box({ x, y: 0.3, z, w: alongZ ? 1.6 : STEP, h: 0.6, d: alongZ ? STEP : 1.6 }, k % 2 ? '#bdb5a8' : '#c7c0b3');
            box({ x: wx, y: 0.08, z: wz, w: alongZ ? 1.4 : STEP, h: 0.05, d: alongZ ? STEP : 1.4 }, '#4a5a62');
            if (k % 4 === 2) cyl({ x, y: 0.95, z, rt: 0.32, rb: 0.42, h: 0.7, seg: 8 }, '#3b3d40');
          }
        }
        // kerbs across the two ends of each canal
        for (const end of [-1, 1]) for (let s = -half + 2; s < half; s += STEP) {
          const x = alongZ ? c.x + s : c.x + end * (len / 2 + 0.8), z = alongZ ? c.z + end * (len / 2 + 0.8) : c.z + s;
          if (open(x, z)) box({ x, y: 0.3, z, w: alongZ ? STEP : 1.6, h: 0.6, d: alongZ ? 1.6 : STEP }, '#c7c0b3');
        }
      }
    }
    // one mesh: positions, normals and a colour per vertex, lighter towards the top of each piece
    const atm = (globalThis.SS_DATA && globalThis.SS_DATA.Hn && globalThis.SS_DATA.Hn[mapId] && globalThis.SS_DATA.Hn[mapId].atmosphere) || {};
    const HAZE = SRGB(atm.fogColor || '#c8d2da');
    let n = 0;
    const flat = parts.map(([g, c]) => { const f = g.index ? g.toNonIndexed() : g; if (!f.attributes.normal) f.computeVertexNormals(); n += f.attributes.position.count; return [f, SRGB(c)]; });
    if (!n) return null;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), UV = new Float32Array(n * 2);
    let o = 0;
    for (const [f, rgb] of flat) {
      const p = f.attributes.position.array, q = f.attributes.normal.array, cnt = f.attributes.position.count;
      let lo = Infinity, hi = -Infinity;
      for (let v = 0; v < cnt; v++) { lo = Math.min(lo, p[v * 3 + 1]); hi = Math.max(hi, p[v * 3 + 1]); }
      P.set(p, o * 3); N.set(q, o * 3);
      for (let v = 0; v < cnt; v++) {
        const k = 0.72 + 0.28 * ((p[v * 3 + 1] - lo) / Math.max(1, hi - lo));
        // light distance haze towards the map's own fog colour (the scene fog is off for this mesh, it would wash it out)
        const t = Math.min(0.5, Math.max(0, (Math.hypot(p[v * 3], p[v * 3 + 2]) - 260) / 380));
        for (let ch = 0; ch < 3; ch++) C[(o + v) * 3 + ch] = rgb[ch] * k * (1 - t) + HAZE[ch] * t;
      }
      o += cnt;
    }
    const G = flat[0][0].constructor, A = flat[0][0].attributes.position.constructor;
    const geo = new G();
    geo.setAttribute('position', new A(P, 3)); geo.setAttribute('normal', new A(N, 3)); geo.setAttribute('color', new A(C, 3)); geo.setAttribute('uv', new A(UV, 2));
    geo.computeBoundingSphere();
    for (const [f] of flat) f.dispose();
    return geo;
  };

  // ---- distance culling for phones: the game draws hundreds of small separate objects (turrets, crates, posts,
  // labels), each a draw call, and on a phone that is what drops frames. Four times a second, small static objects far
  // from the camera are left out of the frame (under 1.6 m beyond 170 m, under 4.5 m beyond 240 m), where fog already
  // hides most of them. Things that move (mechs, units, shots, drones) keep their shape at fighting range and lose
  // only fine detail further out (see below). Measured on Spaceport from the player's camera: about 440 draw calls
  // down to about 200; with about a dozen squads around, the moving-detail rule saves a further share.
  let cullAt = 0;
  const moved = new WeakMap();
  globalThis.SS_FRAME = (scene, cam) => {
    if (!scene || !cam || !scene.isScene || !cam.isPerspectiveCamera) return;
    const now = performance.now();
    if (now - cullAt < 250) return;
    cullAt = now;
    const cx = cam.position.x, cz = cam.position.z;
    scene.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.frustumCulled === false || !o.geometry) return;
      const e = o.matrixWorld.elements, m = moved.get(o);
      let mover = m === true;
      if (!mover && m && (Math.abs(m[0] - e[12]) > .05 || Math.abs(m[1] - e[14]) > .05)) { moved.set(o, true); mover = true; }
      if (!m) moved.set(o, [e[12], e[14]]);
      let r = o.userData.ssR;
      if (r === undefined) {
        const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
        const sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
        r = o.userData.ssR = (g.boundingSphere ? g.boundingSphere.radius : 99) * sc;
      }
      const d = Math.hypot(e[12] - cx, e[14] - cz);
      // moving things (mechs, tanks, gunships, shots) keep their shape at fighting range and lose only fine detail
      // further out: under 0.8 m beyond 70 m, under 1.6 m beyond 140 m, under 3 m beyond 220 m
      const mask = (mover ? (r < .8 && d > 70) || (r < 1.6 && d > 140) || (r < 3 && d > 220) : (r < 1.6 && d > 170) || (r < 4.5 && d > 240)) ? 2 : 1;
      if (o.layers.mask !== mask) o.layers.mask = mask;
    });
  };

  // is the mech or its chase camera under an overpass deck? (then the camera must not rise over walls: it would end up
  // inside the deck). A 3 m margin around each deck.
  globalThis.SS_UNDER = (mapId, mx, mz, cx, cz) => {
    const ov = (globalThis.SS_DATA && globalThis.SS_DATA.Hn && globalThis.SS_DATA.Hn[mapId] && globalThis.SS_DATA.Hn[mapId].overpasses) || [];
    const inside = (x, z) => ov.some(o => Math.abs(x - o.x) < o.w / 2 + 3 && Math.abs(z - o.z) < o.d / 2 + 3);
    return inside(mx, mz) || inside(cx, cz);
  };

  // each map's own wall colour: plain concrete, harbour blue-grey, hangar white, sandstone
  const WALLS = { ironworks: '#ece7df', canals: '#d6e0e8', spaceport: '#f6f6f3', canyon: '#efcfa6' };
  globalThis.SS_WALL = obstacles => {
    const maps = (globalThis.SS_DATA && globalThis.SS_DATA.Hn) || {};
    const id = Object.keys(maps).find(k => maps[k].obstacles === obstacles);
    return WALLS[id] || '#fbf4ea';
  };

  // build.py calls this the moment the game has made its maps, before anything is drawn: it sets each arena's light
  // and gives it its own layout: new cover and squad routes (SS_COVER, from data/cover.json; the arena program has the same)
  globalThis.SS_PREP = maps => {
    for (const [id, p] of Object.entries(PALETTES)) if (maps[id] && maps[id].atmosphere) Object.assign(maps[id].atmosphere, p);
    for (const [id, m] of Object.entries(globalThis.SS_COVER || {})) {
      if (!maps[id]) continue;
      maps[id].obstacles.push(...m.cover.map(o => ({ ...o })));
      // the map's own squad routes (roads are drawn along them); Canals keeps the game's own
      if (m.blueLanes) { maps[id].blueLanes = m.blueLanes; maps[id].redLanes = m.redLanes; }
      // the third and fourth corners' roads, drawn on every map (the program drives them in four-pilot rooms)
      if (m.cornerLanes) maps[id].ssCornerLanes = m.cornerLanes;
    }
  };

  if (typeof document === 'undefined') return;


  // ---- menus in field-ops colours: warm charcoal panels, sand text, amber for the main action, muted green for
  // online, brick red for joining; no glow and no purple gradient. Only inside the game's menus (they carry
  // data-playground-modal); the in-match HUD keeps its own colours.
  const M = '[data-playground-modal]';
  const menus = document.createElement('style');
  menus.textContent = `
${M} [class*="bg-slate-9"]{background-color:rgba(30,28,25,.95)!important}
${M} [class*="bg-slate-950"]{background-color:#161513!important}
${M} [class*="bg-slate-8"]{background-color:#2a2722!important}
${M} [class*="hover:bg-slate-"]:hover{background-color:#36322b!important}
${M} [class*="border-cyan"],${M} [class*="border-amber"],${M} [class*="border-slate"],${M} [class*="border-sky"]{border-color:#4a443a!important}
${M} .border-cyan-400,${M} [class~="border-cyan-400"],${M} .border-amber-400,${M} [class~="border-amber-400"]{border-color:#e9a23b!important}
${M} [class*="bg-cyan-500/"],${M} [class*="bg-amber-500/"]{background-color:#3a342b!important}
${M} [class*="text-cyan"],${M} [class*="text-sky"]{color:#f0b45a!important}
${M} [class*="text-amber"]{color:#d4b98a!important}
${M} [class*="text-rose"]{color:#e59a87!important}
${M} [class*="bg-cyan-400"]{background-color:#e9a23b!important;color:#1b1916!important}
${M} [class*="hover:bg-cyan-300"]:hover{background-color:#f3b65a!important}
${M} [class*="from-indigo"]{background-image:none!important;background-color:#3f5c4c!important;border-color:#5f8a73!important;color:#eef5f0!important}
${M} [class*="from-indigo"]:hover{background-color:#4a6b59!important}
${M} [class*="bg-rose-500"]{background-color:#b5523f!important}
${M} [class*="border-rose"]{border-color:#6e3a2f!important}
${M} [class*="shadow-[0_0"],${M} [class*="drop-shadow"]{box-shadow:0 4px 14px rgba(0,0,0,.35)!important;filter:none!important}
${M} input:focus{border-color:#e9a23b!important}
${M} [class*="from-cyan"]{background-image:none!important;background-color:#e9a23b!important;border-color:#f3b65a!important;color:#1b1916!important}
${M} [class*="bg-emerald-400"]{background-color:#8fae5a!important;color:#171a12!important}
${M} [class*="bg-emerald-500/"],${M} [class*="bg-emerald-950"]{background-color:rgba(64,76,44,.55)!important}
${M} [class*="border-emerald"]{border-color:#8fae5a!important}${M} [class*="text-emerald"]{color:#cfe0b0!important}
${M} :is(h1,h2,h3)[class*="text-cyan"],${M} :is(h1,h2,h3){color:#fff!important}`;

  // ---- what each round button does, written under it (touch buttons by their action, desktop dials by their title)
  const caps = document.createElement('style');
  const cap = (sel, text) => `${sel.split(',').map(x => x + '::after').join(',')}{content:"${text}"}`;
  caps.textContent = `[data-ss=transform]::after,[data-ss=special]::after,[data-ssh=pill]::after,[data-ss=heavy]::after,[data-ss=fire]::after,
button[title^="Transform ("]::after,[title$="(C / Shift)"]::after,[title$="(V / Alt / Right-Click)"]::after,[title$="(Space / F / Left-Click)"]::after{
position:absolute;top:calc(100% + 2px);left:50%;transform:translateX(-50%);font:800 8px/1 system-ui,-apple-system,sans-serif;letter-spacing:.06em;
color:#f1f5f9;text-shadow:0 1px 2px #000,0 0 4px #000;white-space:nowrap;pointer-events:none}
${cap('[data-ss=transform],button[title^="Transform ("]', 'TRANSFORM')}${cap('[data-ss=special],[title$="(C / Shift)"],[data-ssh=pill]', 'SPECIAL')}
${cap('[data-ss=heavy],[title$="(V / Alt / Right-Click)"]', 'MISSILES')}${cap('[data-ss=fire]', 'HOLD TO FIRE')}${cap('[title$="(Space / F / Left-Click)"]', 'GUN HEAT')}
[data-ss=squads]::before{content:"SEND A SQUAD";font:800 8px/1 system-ui,-apple-system,sans-serif;letter-spacing:.08em;color:#e2e8f0;text-shadow:0 1px 2px #000,0 0 4px #000;margin:0 0 -2px 2px}`;

  // ---- cockpit crosshair
  const css = document.createElement('style');
  css.textContent = `#ssCross{position:fixed;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;z-index:30;display:none}
#ssCross:before,#ssCross:after{content:"";position:absolute;background:rgba(255,255,255,.85);box-shadow:0 0 3px rgba(0,0,0,.8)}
#ssCross:before{left:16px;top:0;width:2px;height:34px;clip-path:polygon(0 0,100% 0,100% 38%,0 38%,0 62%,100% 62%,100% 100%,0 100%)}
#ssCross:after{top:16px;left:0;height:2px;width:34px;clip-path:polygon(0 0,38% 0,38% 100%,0 100%,0 0,62% 0,100% 0,100% 100%,62% 100%)}
#ssCross i{position:absolute;left:15px;top:15px;width:4px;height:4px;border-radius:50%;background:#f8d34a;box-shadow:0 0 3px rgba(0,0,0,.8)}`;
  const cross = document.createElement('div');
  cross.id = 'ssCross'; cross.innerHTML = '<i></i>';

  // ---- the match screen in the same field-ops colours as the menus: warm charcoal panels, sand text, amber for
  // your squads and special, brick for missiles, muted olive for armour and auto-fire, steel blue only where it
  // means your side. No neon glows. (The menus' own rules are more specific and win inside them.)
  const hud = document.createElement('style');
  hud.textContent = `
body [class*="shadow-[0_0"]{box-shadow:0 2px 8px rgba(0,0,0,.35)!important}
body [class*="bg-slate-950/"],body [class*="bg-slate-9"]{background-color:rgba(28,26,23,.88)!important}
body [class*="border-slate"]{border-color:#4a443a!important}
body [class*="border-cyan"]{border-color:#c99a4e!important}
body [class*="text-cyan"]{color:#f0d9a8!important}
body [class*="bg-cyan-400/"],body [class*="bg-cyan-500/"]{background-color:rgba(233,162,59,.2)!important}
body [class*="border-sky"]{border-color:#7f93a3!important}
body [class*="text-sky"]{color:#a9c2d6!important}
body [class*="bg-emerald-400"]{background-color:#8fae5a!important}
body [class*="bg-emerald-950"],body [class*="bg-emerald-500/"]{background-color:rgba(48,56,34,.9)!important}
body [class*="border-emerald"]{border-color:#8fae5a!important}
body [class*="text-emerald"]{color:#dfe9c8!important}
body [class*="border-orange"]{border-color:#d0663f!important}
body [class*="text-orange"]{color:#f0a37e!important}
body [class*="from-cyan"]{background-image:none!important;background-color:#e3d3b3!important}
body [class*="ring-cyan"]{--tw-ring-color:#c99a4e!important}
body svg circle[stroke="#00e5ff"]{stroke:#e9a23b}
body svg circle[stroke="#38bdf8"]{stroke:#a9c2d6}
body svg circle[stroke="#f97316"]{stroke:#d0663f}
body svg circle[stroke="rgba(30, 41, 59, 0.85)"]{stroke:rgba(58,52,43,.9)}
[data-ss=squads] button{box-shadow:0 2px 8px rgba(0,0,0,.35)!important}
[data-ss=squads] button[style*="0, 229, 255"]{border-color:#e9a23b!important}`;
  // the colours go in at once (this script runs in the page head, before the game draws its menu), so the game's
  // own neon colours never show, not even for a moment while the rest of the page loads; only the crosshair waits
  // for the page body
  (document.head || document.documentElement).append(hud, menus, caps, css);
  if (document.body) document.body.appendChild(cross); else addEventListener('DOMContentLoaded', () => document.body.appendChild(cross));
  let shown = false;
  (function frame() {
    const on = !!globalThis.SS_FPS_T && performance.now() - globalThis.SS_FPS_T < 250;
    if (on !== shown) { shown = on; cross.style.display = on ? 'block' : 'none'; }
    requestAnimationFrame(frame);
  })();
})();
