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
      bgColor: '#cddbe6', fogColor: '#cddbe6', fogNear: 120, fogFar: 270, groundTint: '#f6e6d0', sunColor: '#ffe6bd', sunIntensity: 5.4,
      ambientColor: '#fff2e2', ambientIntensity: 1.85, hemiSkyColor: '#cfe4f6', hemiGroundColor: '#86705a', sunOffset: [40, 46, 26] },
    canals: { fogNear: 120, fogFar: 270, ambientIntensity: 2.1, hemiGroundColor: '#86a0b0', sunIntensity: 5.0, sunOffset: [28, 46, 22] },
    spaceport: { zenithColor: '#2c3a7a', midSkyColor: '#7b6aa8', horizonColor: '#f1ac7c', skirtColor: '#4a4058', backdropColor: '#6a587a',
      bgColor: '#e9b08a', fogColor: '#e9b08a', fogNear: 120, fogFar: 270, groundTint: '#e4e7ee', sunColor: '#ffd9a8', sunIntensity: 5.2,
      ambientColor: '#f8ece0', ambientIntensity: 2.0, hemiSkyColor: '#e4d6cc', hemiGroundColor: '#6e665e', sunOffset: [38, 40, -24] },
    canyon: { fogNear: 120, fogFar: 270, ambientIntensity: 2.15, sunOffset: [16, 52, 12] },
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
