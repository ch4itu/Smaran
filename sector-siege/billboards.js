// Sector Siege billboards: four big boards around every arena, just outside the battlefield (one at the middle of
// each side, raised on two legs, facing the arena), so pilots see them over the walls without them ever getting in
// the way; and a long banner on the outer face of every base wall (eight, the same walls on every map), facing the
// battlefield. They are scenery only: nothing in the match or in the arena program knows about them.
//
// What they show is set here, in BOARDS, and nowhere else: only whoever controls this repository changes them.
// Each board and banner turns to the next ad every 15 seconds, out of step so neighbours show different ads. The ads are drawn here (canvas), in the game's own field-ops colours; no pictures are loaded from
// anywhere. MagicBlock and Solana appear as words only, until they say their logos may be used.
//
// The game's renderer calls SS_FRAME(scene, camera) before each frame (options.js uses it for distance culling);
// this file wraps it to add the boards to the battle scene once, the first time that scene is drawn.
(function () {
  const BOARDS = [
    { title: 'SMARAN', line: 'One name. One password. Every game.', sub: 'No wallet. No seed phrase. Free.', accent: '#e9a23b', site: 'ch4itu.github.io/Smaran' },
    { title: 'LUDO FREEFLOW', line: 'Nobody waits for a turn.', sub: 'Four friends roll at the same time.', accent: '#c8553d', stripes: ['#c8553d', '#4a7fb5', '#d9a23a', '#5f9a5b'], site: 'ch4itu.github.io/Smaran' },
    { title: 'BUILT ON SOLANA', line: 'Powered by MagicBlock', sub: 'Every move instant. Zero fees.', accent: '#b9a2e0', site: 'solana.com  ·  magicblock.app' },
    { title: 'MAGIC OVER', line: 'Real-time cricket duels.', sub: 'Six balls. One over. Your timing.', accent: '#7ea65a', site: 'ch4itu.github.io/Smaran' },
    { title: 'SMARANWORLD', line: 'Keep your own village.', sub: 'A shared world, built by its players.', accent: '#d08a4e', site: 'ch4itu.github.io/Smaran' },
    { title: 'SOVEREIGN VALE', line: 'Medieval real-time strategy.', sub: 'Build. Defend. Conquer.', accent: '#a8885a', site: 'ch4itu.github.io/Smaran' },
  ];
  const EDGE = 262;          // metres from the arena's centre (the battlefield ends about 240 m out)
  const W = 44, H = 22;      // board size in metres
  const LIFT = 16;           // bottom edge above the ground
  const TURN_MS = 15000;

  function draw(ad) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#1e1c19'; g.fillRect(0, 0, 1024, 512);
    // a worn frame and an accent band, like painted steel
    g.fillStyle = '#2a2722'; g.fillRect(0, 0, 1024, 24); g.fillRect(0, 488, 1024, 24);
    if (ad.stripes) ad.stripes.forEach((s, i) => { g.fillStyle = s; g.fillRect(i * 256, 24, 256, 18); });
    else { g.fillStyle = ad.accent; g.fillRect(0, 24, 1024, 18); }
    g.fillStyle = ad.accent; g.fillRect(56, 112, 10, 250);
    g.textBaseline = 'alphabetic';
    const fit = (text, weight, size, max) => { let s = size; do { g.font = `${weight} ${s}px system-ui, sans-serif`; s -= 4; } while (g.measureText(text).width > max && s > 20); };
    g.fillStyle = '#ffffff'; fit(ad.title, 900, 112, 880); g.fillText(ad.title, 96, 200);
    g.fillStyle = ad.accent; fit(ad.line, 800, 56, 880); g.fillText(ad.line, 96, 282);
    g.fillStyle = '#d9cfc0'; fit(ad.sub, 600, 40, 880); g.fillText(ad.sub, 96, 344);
    g.fillStyle = '#8f8577'; g.font = '600 30px system-ui, sans-serif'; g.fillText(ad.site, 96, 440);
    return c;
  }

  // a banner: long and low, the title and the line side by side
  function drawBanner(ad) {
    const c = document.createElement('canvas');
    c.width = 2048; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#1e1c19'; g.fillRect(0, 0, 2048, 256);
    if (ad.stripes) ad.stripes.forEach((s, i) => { g.fillStyle = s; g.fillRect(0, i * 64, 28, 64); });
    else { g.fillStyle = ad.accent; g.fillRect(0, 0, 28, 256); }
    g.fillStyle = '#2a2722'; g.fillRect(28, 0, 2020, 10); g.fillRect(28, 246, 2020, 10);
    g.textBaseline = 'middle';
    const fit = (text, weight, size, max) => { let s = size; do { g.font = `${weight} ${s}px system-ui, sans-serif`; s -= 4; } while (g.measureText(text).width > max && s > 20); };
    g.fillStyle = '#ffffff'; fit(ad.title, 900, 120, 900); g.fillText(ad.title, 80, 132);
    const x = 80 + g.measureText(ad.title).width + 60;
    g.fillStyle = ad.accent; fit(ad.line, 800, 70, 2000 - x); g.fillText(ad.line, x, 136);
    return c;
  }
  // the base walls, read from the game's own map (every map has the same eight)
  function baseWalls() {
    const H = globalThis.SS_DATA && globalThis.SS_DATA.Hn;
    const map = H && (H.ironworks || Object.values(H)[0]);
    return map && Array.isArray(map.obstacles) ? map.obstacles.filter(o => o.kind === 'base_wall') : [];
  }

  let textures = null, bannerTextures = null, boards = [];
  function build(scene, T) {
    if (!textures) textures = BOARDS.map(ad => {
      const t = new T.CanvasTexture(draw(ad));
      if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
    const group = new T.Group();
    group.name = 'ss-billboards';
    const steel = new T.MeshLambertMaterial({ color: '#4a443a' });
    const back = new T.MeshLambertMaterial({ color: '#2a2722' });
    const leg = new T.BoxGeometry(1.2, LIFT + H, 1.2), frame = new T.BoxGeometry(W + 1.6, H + 1.6, 0.8), face = new T.PlaneGeometry(W, H);
    // middle of each side, facing the centre: the plane faces +z, so each board turns towards (0, 0)
    [[0, -EDGE, 0], [EDGE, 0, -Math.PI / 2], [0, EDGE, Math.PI], [-EDGE, 0, Math.PI / 2]].forEach(([x, z, ry], i) => {
      const b = new T.Group();
      b.position.set(x, 0, z); b.rotation.y = ry;
      for (const s of [-1, 1]) { const l = new T.Mesh(leg, steel); l.position.set(s * (W / 2 - 4), (LIFT + H) / 2, -0.9); b.add(l); }
      const f = new T.Mesh(frame, back); f.position.set(0, LIFT + H / 2, -0.45); b.add(f);
      const mat = new T.MeshBasicMaterial({ map: textures[i % textures.length], toneMapped: true, fog: true });
      const m = new T.Mesh(face, mat); m.position.set(0, LIFT + H / 2, 0.01); b.add(m);
      b.userData.ssBoard = { mat, shift: i };
      group.add(b);
    });
    // banners: on the outer face of each base wall (away from its own base, towards the battlefield), just off the
    // surface so it never flickers, a little narrower and lower than the wall
    if (!bannerTextures) bannerTextures = BOARDS.map(ad => {
      const t = new T.CanvasTexture(drawBanner(ad));
      if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
    baseWalls().forEach((w, i) => {
      const alongX = w.w >= w.d, len = (alongX ? w.w : w.d) - 3, tall = Math.min(3.4, w.h - 1.2);
      const mat = new T.MeshBasicMaterial({ map: bannerTextures[(i + 1) % bannerTextures.length], toneMapped: true, fog: true });
      const m = new T.Mesh(new T.PlaneGeometry(len, tall), mat);
      // the plane faces +z; turn it to face out of the base
      const out = alongX ? -Math.sign(w.z) : -Math.sign(w.x);
      if (alongX) { m.position.set(w.x, w.y, w.z + out * (w.d / 2 + 0.06)); m.rotation.y = out > 0 ? 0 : Math.PI; }
      else { m.position.set(w.x + out * (w.w / 2 + 0.06), w.y, w.z); m.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2; }
      m.userData.ssBoard = { mat, shift: i + 1, banner: true };
      group.add(m);
    });
    // never culled for distance: a board is one big object, cheap to draw
    group.traverse(o => { if (o.isMesh) { o.userData.ssR = 99; o.matrixAutoUpdate = true; } });
    scene.add(group);
    boards = group.children.map(b => b.userData.ssBoard);
    scene.userData.ssBoards = true;
  }

  let turnAt = 0, step = 0;
  function turn(now) {
    if (now - turnAt < TURN_MS) return;
    turnAt = now; step++;
    for (const b of boards) { const set = b.banner ? bannerTextures : textures, t = set[(step + b.shift) % set.length]; if (b.mat.map !== t) { b.mat.map = t; b.mat.needsUpdate = true; } }
  }

  const before = globalThis.SS_FRAME;
  globalThis.SS_FRAME = (scene, cam) => {
    // only the battle scene: the game's camera there sees 380 m (menus and previews see less)
    if (scene && scene.isScene && cam && cam.isPerspectiveCamera && cam.far >= 300 && !scene.userData.ssBoards && globalThis.SS_THREE) {
      try { build(scene, globalThis.SS_THREE); } catch (e) { scene.userData.ssBoards = true; }
    }
    if (boards.length) turn(performance.now());
    if (before) before(scene, cam);
  };
  globalThis.SS_BILLBOARDS = { ads: BOARDS.map(b => b.title), get placed() { return boards.filter(b => !b.banner).length; }, get banners() { return boards.filter(b => b.banner).length; } };
})();
