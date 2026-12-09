// Sector Siege billboards: four big boards around every arena, just outside the battlefield (one at the middle of
// each side, raised on two legs, facing the arena), so pilots see them over the walls without them ever getting in
// the way; and a long banner on the outer face of every base wall (eight, the same walls on every map), facing the
// battlefield. They are scenery only: nothing in the match or in the arena program knows about them.
//
// What they show comes from the owner's ads account on MagicBlock's rollup (programs/ads), which only the owner's
// Smaran account can change, from the ads dashboard (ads/index.html); until it is read, and if it is empty or can't be
// read, the built-in ads in ads/ads.js.
// Each board and banner turns to the next ad every 15 seconds, out of step so neighbours show different ads. Ads are
// words and colours only, drawn on canvas (ads/ads.js); no pictures are loaded from anywhere.
//
// The game's renderer calls SS_FRAME(scene, camera) before each frame (options.js uses it for distance culling);
// this file wraps it to add the boards to the battle scene once, the first time that scene is drawn.
(function () {
  // the ads: built in (ads/ads.js), replaced by the owner's ads from the rollup once they are read (see load below)
  const A = globalThis.SmaranAds;
  let BOARDS = A.shown([]);
  const EDGE = 262;          // metres from the arena's centre (the battlefield ends about 240 m out)
  const W = 44, H = 22;      // board size in metres
  const LIFT = 16;           // bottom edge above the ground
  const TURN_MS = 15000;

  const draw = ad => A.drawBoard(ad), drawBanner = ad => A.drawBanner(ad);

  // the base walls, read from the game's own map (every map has the same eight)
  function baseWalls() {
    const H = globalThis.SS_DATA && globalThis.SS_DATA.Hn;
    const map = H && (H.ironworks || Object.values(H)[0]);
    return map && Array.isArray(map.obstacles) ? map.obstacles.filter(o => o.kind === 'base_wall') : [];
  }

  let textures = null, bannerTextures = null, boards = [];
  function build(scene, T) {
    if (!textures) textures = texturesFor(T, draw);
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
    if (!bannerTextures) bannerTextures = texturesFor(T, drawBanner);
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

  function texturesFor(T, drawFn) {
    return BOARDS.map(ad => {
      const t = new T.CanvasTexture(drawFn(ad));
      if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
  }
  // the owner's ads from the rollup (programs/ads): read when the page opens and again before each new battle scene
  // if a minute has passed; when they differ from what is shown, the boards and banners are drawn again
  let loadedAt = 0, shownJson = JSON.stringify(BOARDS);
  async function load() {
    loadedAt = Date.now();
    try {
      const erUrl = (globalThis.SMARAN_CONFIG && globalThis.SMARAN_CONFIG.network && globalThis.SMARAN_CONFIG.network !== 'devnet') ? null : A.ER;
      if (!erUrl) return; // the ads account is on Devnet only for now
      const got = A.decode(await A.readAccount(A.ACCOUNTS.siege, erUrl));
      if (!got) return;
      const next = A.shown(got.ads), json = JSON.stringify(next);
      if (json === shownJson) return;
      BOARDS = next; shownJson = json;
      const T = globalThis.SS_THREE;
      if (textures && T) {
        const old = [...textures, ...bannerTextures];
        textures = texturesFor(T, draw); bannerTextures = texturesFor(T, drawBanner);
        for (const b of boards) { const set = b.banner ? bannerTextures : textures; b.mat.map = set[(step + b.shift) % set.length]; b.mat.needsUpdate = true; }
        old.forEach(t => t.dispose());
      }
    } catch (e) { /* the built-in or last ads stay */ }
  }
  load();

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
      if (Date.now() - loadedAt > 60000) load();
      try { build(scene, globalThis.SS_THREE); } catch (e) { scene.userData.ssBoards = true; }
    }
    if (boards.length) turn(performance.now());
    if (before) before(scene, cam);
  };
  globalThis.SS_BILLBOARDS = { get ads() { return BOARDS.map(b => b.title); }, reload: load, get placed() { return boards.filter(b => !b.banner).length; }, get banners() { return boards.filter(b => b.banner).length; } };
})();
