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
    const out = H.half + 52, spots = [];
    for (let i = -5; i <= 5; i++) {
      const along = i * 56 + (r() - 0.5) * 16, off = out + r() * 30;
      spots.push([along, -off, 0], [along, off, Math.PI], [-off, along, Math.PI / 2], [off, along, -Math.PI / 2]);
    }
    spots.forEach(([x, z, ry], i) => {
      if (Math.abs(x) < H.half + 38 && Math.abs(z) < H.half + 38) return;
      // a sideways step along the wall, for pieces built from several parts
      const sx = Math.cos(ry), sz = -Math.sin(ry), at = d => [x + sx * d, z + sz * d];
      if (mapId === 'ironworks') {
        const k = i % 4;
        if (k === 0) { // red and white striped refinery stack
          const h = 46 + r() * 22;
          for (let b = 0; b < 6; b++) cyl({ x, y: (b + 0.5) * h / 6, z, rt: 2.2 - b * 0.15, rb: 2.4 - b * 0.15, h: h / 6 }, b % 2 ? '#e8e2d8' : '#b8452f');
        } else if (k === 1) { // cooling tower: wide base, pinched waist, flared lip
          const h = 30 + r() * 10, w = 13 + r() * 4;
          cyl({ x, y: h * 0.3, z, rt: w * 0.72, rb: w, h: h * 0.6 }, '#c9c2b6');
          cyl({ x, y: h * 0.8, z, rt: w * 0.8, rb: w * 0.72, h: h * 0.4 }, '#d8d2c6');
        } else if (k === 2) { // factory hall with a sawtooth roof
          const w = 34 + r() * 16, h = 13 + r() * 6;
          box({ x, y: h / 2, z, w, h, d: 18, ry }, pick(['#8f5a3f', '#7d6d5f', '#9a6b4b']));
          for (let t = -2; t <= 2; t++) { const [px, pz] = at(t * w / 5); box({ x: px, y: h + 2, z: pz, w: w / 5 - 1, h: 4, d: 17, ry, rx: 0.5 }, '#5d6670'); }
        } else { // gas holder sphere-ish and a pipe rack
          const [ax, az] = at(-8), [bx, bz] = at(10);
          cyl({ x: ax, y: 9, z: az, rt: 7, rb: 9, h: 18 }, '#b9c1c7'); cyl({ x: ax, y: 19, z: az, rt: 3, rb: 7, h: 4 }, '#c9d0d5');
          box({ x: bx, y: 6, z: bz, w: 22, h: 2, d: 3, ry }, '#a3482f'); box({ x: bx, y: 3, z: bz, w: 1.2, h: 6, d: 1.2, ry }, '#55504a');
        }
      } else if (mapId === 'canals') {
        const k = i % 4;
        if (k === 0 || k === 2) { // stacked shipping containers in harbour colours
          const cols = ['#b8452f', '#2f6c9a', '#3f7d58', '#d08a2e', '#8a8f96', '#6b4a8a'];
          for (let a = -2; a <= 2; a++) for (let lvl = 0; lvl < 1 + Math.floor(r() * 4); lvl++) {
            const [px, pz] = at(a * 6.4); box({ x: px, y: 1.3 + lvl * 2.7, z: pz, w: 6, h: 2.6, d: 12.5, ry }, pick(cols));
          }
        } else if (k === 1) { // ship-to-shore gantry crane, its boom out over the water
          const [ax, az] = at(-7), [bx, bz] = at(7);
          for (const [px, pz] of [[ax, az], [bx, bz]]) box({ x: px, y: 16, z: pz, w: 1.6, h: 32, d: 1.6, ry }, '#c94a2c');
          box({ x, y: 31, z, w: 18, h: 2.2, d: 2.2, ry }, '#c94a2c');
          box({ x: x - Math.sin(ry) * 14, y: 30, z: z - Math.cos(ry) * 14, w: 2, h: 1.6, d: 40, ry }, '#d55a33');
        } else { // a ship: hull, deck and bridge
          box({ x, y: 3, z, w: 44, h: 6, d: 9, ry }, '#2c3b4d'); box({ x, y: 6.4, z, w: 44, h: 0.8, d: 9, ry }, '#9b3b2c');
          const [px, pz] = at(15); box({ x: px, y: 10.5, z: pz, w: 9, h: 8, d: 8, ry }, '#e9e6df');
          cyl({ x: px, y: 16, z: pz, rt: 0.8, rb: 1, h: 4 }, '#c94a2c');
        }
      } else if (mapId === 'spaceport') {
        const k = i % 4;
        if (k === 0 && i % 8 === 0) { // a rocket on its launch gantry
          const [gx, gz] = at(9);
          cyl({ x, y: 22, z, rt: 3, rb: 3, h: 40 }, '#eeeeea'); cyl({ x, y: 46, z, rt: 0.2, rb: 3, h: 8 }, '#c94a2c');
          for (const b of [8, 20, 32]) cyl({ x, y: b, z, rt: 3.05, rb: 3.05, h: 1.2 }, '#20242b');
          cyl({ x: x + 4, y: 6, z, rt: 1.3, rb: 1.3, h: 12 }, '#e3e3df'); cyl({ x: x - 4, y: 6, z, rt: 1.3, rb: 1.3, h: 12 }, '#e3e3df');
          box({ x: gx, y: 26, z: gz, w: 4, h: 52, d: 4, ry }, '#a7442e');
        } else if (k === 1 || k === 0) { // radar dish on a mast
          cyl({ x, y: 7, z, rt: 0.9, rb: 1.4, h: 14 }, '#c8ccd0'); cyl({ x, y: 17, z, rt: 8, rb: 1.2, h: 5, rx: 0.6 }, '#e8eaec');
        } else if (k === 2) { // hangar hall with a striped door
          const w = 30 + r() * 12;
          box({ x, y: 9, z, w, h: 18, d: 22, ry }, '#c7cbd1'); box({ x, y: 19, z, w: w + 1, h: 2, d: 23, ry }, '#5e6a78');
          box({ x: x - Math.sin(ry) * 11.2, y: 6, z: z - Math.cos(ry) * 11.2, w: w * 0.6, h: 11, d: 0.6, ry }, '#d9a23b');
        } else { // fuel tanks
          for (const d of [-7, 0, 7]) { const [px, pz] = at(d); cyl({ x: px, y: 6, z: pz, rt: 3, rb: 3, h: 12 }, '#e8e6e0'); cyl({ x: px, y: 12.5, z: pz, rt: 1, rb: 3, h: 1.5 }, '#c94a2c'); }
        }
      } else { // canyon: layered mesas and buttes in red, ochre and cream strata
        const strata = ['#9c4a2b', '#b8673a', '#c98a52', '#ddb88a', '#a85a33'];
        const w = 30 + r() * 30, layers = 3 + Math.floor(r() * 3);
        let y = 0;
        for (let l = 0; l < layers; l++) {
          const h = 6 + r() * 7, rb = w * (1 - l * 0.14), rt = rb * (0.9 - r() * 0.08);
          cyl({ x, y: y + h / 2, z, rt, rb, h, seg: 7, ry: r() * 3 }, strata[(l + i) % strata.length]);
          y += h;
        }
        if (r() > 0.6) { const [px, pz] = at(w * 0.9); cyl({ x: px, y: 14, z: pz, rt: 3.5, rb: 6, h: 28, seg: 6 }, '#a14d2c'); }
      }
    });
    // one mesh: positions, normals and a colour per vertex, lighter towards the top of each piece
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
      for (let v = 0; v < cnt; v++) { const k = 0.72 + 0.28 * ((p[v * 3 + 1] - lo) / Math.max(1, hi - lo)); C[(o + v) * 3] = rgb[0] * k; C[(o + v) * 3 + 1] = rgb[1] * k; C[(o + v) * 3 + 2] = rgb[2] * k; }
      o += cnt;
    }
    const G = flat[0][0].constructor, A = flat[0][0].attributes.position.constructor;
    const geo = new G();
    geo.setAttribute('position', new A(P, 3)); geo.setAttribute('normal', new A(N, 3)); geo.setAttribute('color', new A(C, 3)); geo.setAttribute('uv', new A(UV, 2));
    geo.computeBoundingSphere();
    for (const [f] of flat) f.dispose();
    return geo;
  };

  // each map's own wall colour: plain concrete, harbour blue-grey, hangar white, sandstone
  const WALLS = { ironworks: '#ece7df', canals: '#d6e0e8', spaceport: '#f6f6f3', canyon: '#efcfa6' };
  globalThis.SS_WALL = obstacles => {
    const maps = (globalThis.SS_DATA && globalThis.SS_DATA.Hn) || {};
    const id = Object.keys(maps).find(k => maps[k].obstacles === obstacles);
    return WALLS[id] || '#fbf4ea';
  };

  // build.py calls this the moment the game has made its maps, before anything is drawn: it sets each arena's light
  // and adds its new cover (SS_COVER, from data/cover.json; the arena program has the same pieces)
  globalThis.SS_PREP = maps => {
    for (const [id, p] of Object.entries(PALETTES)) if (maps[id] && maps[id].atmosphere) Object.assign(maps[id].atmosphere, p);
    for (const [id, list] of Object.entries(globalThis.SS_COVER || {})) if (maps[id]) maps[id].obstacles.push(...list.map(o => ({ ...o })));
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
${M} .border-cyan-400,${M} [class~="border-cyan-400"]{border-color:#e9a23b!important}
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
${M} :is(h1,h2,h3)[class*="text-cyan"],${M} :is(h1,h2,h3){color:#fff!important}`;

  // ---- what each round button does, written under it (touch buttons by their action, desktop dials by their title)
  const caps = document.createElement('style');
  const cap = (sel, text) => `${sel.split(',').map(x => x + '::after').join(',')}{content:"${text}"}`;
  caps.textContent = `[data-ss=transform]::after,[data-ss=special]::after,[data-ss=heavy]::after,[data-ss=fire]::after,
button[title^="Transform ("]::after,[title$="(C / Shift)"]::after,[title$="(V / Alt / Right-Click)"]::after,[title$="(Space / F / Left-Click)"]::after{
position:absolute;top:calc(100% + 2px);left:50%;transform:translateX(-50%);font:800 8px/1 system-ui,-apple-system,sans-serif;letter-spacing:.06em;
color:#f1f5f9;text-shadow:0 1px 2px #000,0 0 4px #000;white-space:nowrap;pointer-events:none}
${cap('[data-ss=transform],button[title^="Transform ("]', 'TRANSFORM')}${cap('[data-ss=special],[title$="(C / Shift)"]', 'SPECIAL')}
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
  const mount = () => { document.head.appendChild(menus); document.head.appendChild(caps); document.head.appendChild(css); document.body.appendChild(cross); };
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
  let shown = false;
  (function frame() {
    const on = !!globalThis.SS_FPS_T && performance.now() - globalThis.SS_FPS_T < 250;
    if (on !== shown) { shown = on; cross.style.display = on ? 'block' : 'none'; }
    requestAnimationFrame(frame);
  })();
})();
