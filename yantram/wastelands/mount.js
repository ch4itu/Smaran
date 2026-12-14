// Yantram Wastelands inside the Yantram page: no frame, no second page. menu.js calls
//   YT_WASTES.start(match, onEvent)  puts the game over the whole page with that match (map, mode, AI level, mech,
//                                    loadout, squad) and starts it; onEvent gets "victory" and "exit"
//   YT_WASTES.stop()                 takes the game away again, with its styles, timers and React root
// The game's code (wastelands.js) runs once, on the first match. Its stylesheet (the <style id="ytWastesCss"> that
// build.py adds, switched off with media="not all") and its menu and HUD styling are only on while it is up, so they
// never touch Classic. Best levels stay in this browser's storage under the game's own key, as before.
(() => {
  let host = null, root = null, skinOff = null, booted = false, onEvent = null;

  function start(match, events) {
    if (host) return false;
    if (!booted) {
      if (typeof globalThis.YT_WASTES_BOOT !== 'function') throw new Error('wastelands.js is missing');
      globalThis.YT_WASTES_BOOT();
      booted = true;
    }
    window.YT_MATCH = match;
    onEvent = events;
    // the game reports here; a short delay so the root is never unmounted from inside its own click handler
    globalThis.YT_WASTES_EVENT = e => setTimeout(() => { if (host && onEvent) onEvent(e); }, 0);
    const css = document.getElementById('ytWastesCss');
    if (css) { document.head.appendChild(css); css.media = 'all'; }
    skinOff = globalThis.YT_WASTES_SKIN ? globalThis.YT_WASTES_SKIN() : null;
    host = document.createElement('div');
    host.id = 'ytWastes';
    host.tabIndex = -1;
    host.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;overflow:hidden;background:#16140f;z-index:2147483646;outline:none';
    document.body.appendChild(host);
    root = globalThis.YT_WASTES_APP.mount(host);
    host.focus({ preventScroll: true });
    return true;
  }

  function stop() {
    try { root && root.unmount(); } catch (e) { console.error(e); }
    root = null;
    if (host) host.remove();
    host = null;
    try { skinOff && skinOff(); } catch {}
    skinOff = null;
    const css = document.getElementById('ytWastesCss');
    if (css) css.media = 'not all';
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch {}
    window.YT_MATCH = null;
    globalThis.YT_WASTES_EVENT = null;
    onEvent = null;
  }

  globalThis.YT_WASTES = { start, stop, running: () => !!host };
})();
