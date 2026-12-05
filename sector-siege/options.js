// Sector Siege options: the background music picker and the cockpit crosshair.
//
// Music: the three tracks that came with the game (grid_runner, acid_bass, nitro_circuit) are embedded in the page
// (build.py puts them in globalThis.SS_TRACK_DATA as base64 MP3), plus the fanfare made in the browser (music.js).
// Only the chosen track is decoded, and the last one is let go, so a phone holds one track in memory at a time.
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
    { id: 'fanfare', label: 'FANFARE' },
  ];
  const KEY = 'ss-music';
  const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: v => { try { localStorage.setItem(KEY, v); } catch {} } };
  const has = id => id === 'fanfare' || !!(globalThis.SS_TRACK_DATA || {})[id];
  const current = () => { const id = store.get(); return TRACKS.find(t => t.id === id && has(id)) || TRACKS.find(t => has(t.id)); };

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

  async function load(ctx, fanfare) {
    const t = current();
    if (held && held.id === t.id && held.ctx === ctx) return held.result;
    held = null; // let the previous track go before decoding the next
    let result;
    if (t.id === 'fanfare') {
      const b = fanfare(ctx);
      result = { buffer: b, loopStartSec: 0, loopEndSec: b.duration };
    } else {
      try {
        const b = await decode(ctx, bytes(globalThis.SS_TRACK_DATA[t.id]));
        result = { buffer: b, ...seamless(b) };
      } catch (err) {
        const b = fanfare(ctx); // a phone that cannot decode MP3 still gets music
        result = { buffer: b, loopStartSec: 0, loopEndSec: b.duration };
      }
    }
    held = { id: t.id, ctx, result };
    return result;
  }

  function next() {
    const list = TRACKS.filter(t => has(t.id)), i = list.indexOf(current());
    const t = list[(i + 1) % list.length];
    store.set(t.id);
    try { globalThis.SS_MUSIC_RELOAD?.(); } catch {}
    return t.label;
  }

  globalThis.SS_TRACKS = { load, next, label: () => current().label, list: TRACKS };

  // ---- cockpit crosshair
  if (typeof document === 'undefined') return;
  const css = document.createElement('style');
  css.textContent = `#ssCross{position:fixed;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;z-index:30;display:none}
#ssCross:before,#ssCross:after{content:"";position:absolute;background:rgba(255,255,255,.85);box-shadow:0 0 3px rgba(0,0,0,.8)}
#ssCross:before{left:16px;top:0;width:2px;height:34px;clip-path:polygon(0 0,100% 0,100% 38%,0 38%,0 62%,100% 62%,100% 100%,0 100%)}
#ssCross:after{top:16px;left:0;height:2px;width:34px;clip-path:polygon(0 0,38% 0,38% 100%,0 100%,0 0,62% 0,100% 0,100% 100%,62% 100%)}
#ssCross i{position:absolute;left:15px;top:15px;width:4px;height:4px;border-radius:50%;background:#f8d34a;box-shadow:0 0 3px rgba(0,0,0,.8)}`;
  const cross = document.createElement('div');
  cross.id = 'ssCross'; cross.innerHTML = '<i></i>';
  const mount = () => { document.head.appendChild(css); document.body.appendChild(cross); };
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
  let shown = false;
  (function frame() {
    const on = !!globalThis.SS_FPS_T && performance.now() - globalThis.SS_FPS_T < 250;
    if (on !== shown) { shown = on; cross.style.display = on ? 'block' : 'none'; }
    requestAnimationFrame(frame);
  })();
})();
