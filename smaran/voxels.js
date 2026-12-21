/*! Smaran voxels: the village house and the Freeflow Winner relic as sprite-stacked voxel models, drawn with ply2d.
 * Project code: MIT (https://github.com/ch4itu/Smaran). Needs ply2d (window.ply2d), inlined before this file by
 * login/build.py, so a page that uses it loads nothing from outside. Defines the global SmaranVoxels. */
(function (global) {
  "use strict";
  const P = global.ply2d;
  if (!P || typeof P.createVolume !== "function" || typeof P.createSpriteStack !== "function") return;

  // the arcade palette (arcade.css): flat, matte colours, no glass, chrome or glow
  const INK = [30, 30, 30], PAPER = [252, 248, 236], RED = [184, 48, 43], GREEN = [47, 138, 58], GOLD = [232, 163, 23], BLUE = [47, 95, 176];
  const STONE = [128, 120, 104], WOOD = [139, 94, 52], WOOD_DARK = [92, 62, 38], WINDOW = [58, 66, 72];
  const RARITY = [[138, 143, 152], [63, 155, 110], [61, 111, 209], [201, 150, 43]]; // as relics.js draws them
  const shadeOf = (c, k) => c.map((v) => Math.round(v * k));
  const ISO_YAW = Math.PI / 4; // square to SmaranWorld's isometric map

  // ---------------------------------------------------------------- village house: 10 by 10 by 11 voxels
  // A timber cottage on a stone step under a pitched roof: gold when the village has a keeper, white while it waits.
  function villageHouse(kept) {
    const roof = kept ? GOLD : PAPER, ridge = shadeOf(roof, 0.82);
    const v = P.createVolume(10, 10, 11);
    v.fillBox(0, 0, 0, 9, 9, 0, STONE); // the step
    v.fillBox(1, 1, 1, 8, 8, 5, WOOD); // walls
    for (const z of [1, 5]) v.fillBox(1, 1, z, 8, 8, z, WOOD_DARK); // sill and lintel beams
    for (const [x, y] of [[1, 1], [8, 1], [1, 8], [8, 8]]) v.fillBox(x, y, 1, x, y, 5, WOOD_DARK); // corner posts
    v.fillBox(4, 8, 1, 5, 8, 3, INK); // the door, on the side that faces the viewer
    for (const x of [2, 7]) v.fillBox(x, 8, 3, x, 8, 4, WINDOW);
    for (const y of [3, 6]) v.fillBox(8, y, 3, 8, y, 4, WINDOW);
    for (let k = 0; k < 5; k++) { // pitched roof over timber gables, overhanging front and back
      const z = 6 + k;
      if (k < 3) v.fillBox(k + 2, 1, z, 7 - k, 8, z, WOOD);
      v.fillBox(k, 0, z, Math.min(k + 1, 4), 9, z, roof).fillBox(Math.max(8 - k, 5), 0, z, 9 - k, 9, z, roof);
      if (k === 4) v.fillBox(4, 0, z, 5, 9, z, ridge);
    }
    v.fillBox(4, 1, 7, 5, 1, 8, WINDOW).fillBox(4, 8, 7, 5, 8, 8, WINDOW); // gable windows
    v.fillBox(7, 3, 8, 7, 3, 10, STONE); // chimney
    return v.build({ normals: true, name: kept ? "village-house-kept" : "village-house", pivot: [5, 5, 0] });
  }

  // ---------------------------------------------------------------- Freeflow Winner relic: 12 by 12 by 13 voxels
  // A pawn on a four-colour Ludo board: the board in Ludo's red, green, gold and blue, the pawn in the relic's rarity.
  function freeflowRelic(rarity) {
    const pawn = RARITY[Math.min(Math.max(rarity | 0, 0), 3)], rim = shadeOf(pawn, 0.72);
    const v = P.createVolume(12, 12, 13);
    v.fillBox(0, 0, 0, 11, 11, 1, shadeOf(INK, 1.5)); // the plinth
    v.fillBox(0, 0, 2, 5, 5, 2, RED);
    v.fillBox(6, 0, 2, 11, 5, 2, GREEN);
    v.fillBox(6, 6, 2, 11, 11, 2, GOLD);
    v.fillBox(0, 6, 2, 5, 11, 2, BLUE);
    v.fillBox(5, 0, 2, 6, 11, 2, PAPER); // the paths home cross in the middle
    v.fillBox(0, 5, 2, 11, 6, 2, PAPER);
    v.fillCylinder(5.5, 5.5, 3, 3, 3.6, rim); // the pawn: foot, body, collar, head
    v.fillCylinder(5.5, 5.5, 4, 6, 2.6, pawn);
    v.fillCylinder(5.5, 5.5, 7, 7, 3.1, rim);
    v.fillSphere(5.5, 5.5, 9.6, 2.6, pawn);
    return v.build({ normals: true, name: "freeflow-winner", pivot: [6, 6, 0] });
  }

  // ---------------------------------------------------------------- relics by kind: 16 by 16 by 18 voxels
  // Each relic stands on a round dark plinth whose rim shows its rarity (grey, green, blue, gold), so the four kinds
  // read at a glance: Ember a flame, Compass a standing compass, Bell a bell, Crest a shield in Ludo's four colours.
  const N = 16, C0 = 7.5;
  function plinth(v, rare) {
    v.fillCylinder(C0, C0, 0, 1, 6.6, shadeOf(INK, 1.6));
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
      const d = Math.hypot(x - C0, y - C0);
      if (d <= 6.6 && d > 5.2) v.set(x, y, 2, rare);
    }
  }
  // a shape in the upright x-z plane, four voxels thick (y 6 to 9): paint(x, z) gives a colour or null
  function upright(v, paint) {
    for (let x = 0; x < N; x++) for (let z = 0; z < 18; z++) { const c = paint(x, z); if (c) for (let y = 6; y <= 9; y++) v.set(x, y, z, c); }
  }
  function ember(v, rare) {
    plinth(v, rare);
    for (let z = 3; z < 17; z++) {
      const t = (z - 3) / 13; // 0 at the foot, 1 at the tip
      const r = t < 0.3 ? 2.6 + t * 4.6 : 4 * (1 - (t - 0.3) / 0.7) + 0.4;
      const sway = Math.sin(t * 3.2) * 0.9 * t;
      const c = t < 0.35 ? RED : t < 0.7 ? GOLD : [250, 226, 150];
      for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
        const d = Math.hypot(x - C0 - sway, y - C0);
        if (d <= r) v.set(x, y, z, d > r - 1.1 && t < 0.7 ? shadeOf(c, 0.85) : c);
      }
    }
  }
  function compass(v, rare) {
    plinth(v, rare);
    v.fillBox(6, 6, 3, 9, 9, 4, WOOD_DARK); // the post
    const cz = 10.5;
    upright(v, (x, z) => {
      const dx = x - C0, dz = z - cz, d = Math.hypot(dx, dz);
      if (d > 5.9) return null;
      if (d > 4.7) return rare; // the rim
      if (Math.abs(dx) < 0.6 && Math.abs(dz) < 0.6) return GOLD; // the pin
      if (Math.abs(dx) <= 1 && dz > 0 && Math.abs(dx) <= 1.6 - dz / 3) return RED; // north half of the needle
      if (Math.abs(dx) <= 1 && dz < 0 && Math.abs(dx) <= 1.6 + dz / 3) return INK;
      if ((Math.abs(dx) < 0.6 || Math.abs(dz) < 0.6) && d > 3.6) return shadeOf(PAPER, 0.8); // the four marks
      return PAPER;
    });
  }
  function bell(v, rare) {
    plinth(v, rare);
    const body = GOLD, dark = shadeOf(GOLD, 0.78);
    for (let z = 3; z < 15; z++) {
      const r = z <= 4 ? 5.4 : z <= 6 ? 4.4 : z <= 11 ? 3.7 : z === 12 ? 3.2 : 2.2;
      for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
        const d = Math.hypot(x - C0, y - C0);
        if (d <= r) v.set(x, y, z, z === 4 || z === 10 ? dark : body);
      }
    }
    for (let x = 6; x <= 9; x++) for (const z of [15, 16]) v.set(x, 7, z, rare), v.set(x, 8, z, rare); // the hanger
    v.set(6, 7, 17, rare); v.set(9, 7, 17, rare); v.set(6, 8, 17, rare); v.set(9, 8, 17, rare);
  }
  function crest(v, rare) {
    plinth(v, rare);
    v.fillBox(6, 6, 3, 9, 9, 3, WOOD_DARK);
    upright(v, (x, z) => {
      const dx = x - C0, top = 16, foot = 4;
      if (z < foot || z > top) return null;
      const half = z >= 9 ? 6 : 6 - (9 - z) * 1.25; // straight sides, then a point
      if (Math.abs(dx) > half) return null;
      if (Math.abs(dx) > half - 1 || z === top) return rare;
      const left = dx < 0, high = z >= 11;
      return high ? (left ? RED : GREEN) : (left ? BLUE : GOLD);
    });
  }
  const KIND_ART = { 1: ember, 2: compass, 3: bell, 4: crest };
  const KIND_NAMES = { Ember: 1, Compass: 2, Bell: 3, Crest: 4 };
  function relicModel(relic) {
    const rarity = Math.min(Math.max((relic && relic.rarity) | 0, 0), 3);
    let kind = relic && Number(relic.kind);
    if (!KIND_ART[kind] && relic) for (const [word, k] of Object.entries(KIND_NAMES)) if (String(relic.name || relic.kindName || '').includes(word)) kind = k;
    if (!KIND_ART[kind]) return freeflowRelic(rarity);
    const v = P.createVolume(N, N, 18);
    KIND_ART[kind](v, RARITY[rarity]);
    return v.build({ normals: true, name: "relic-" + kind + "-" + rarity, pivot: [8, 8, 0] });
  }

  // ---------------------------------------------------------------- drawing
  // One still frame of a model, cropped to what it covers. ax, ay: where the model's ground centre falls in it.
  const baked = new Map();
  function bake(key, make) {
    if (baked.has(key)) return baked.get(key);
    const volume = make(), full = document.createElement("canvas");
    const stack = P.createSpriteStack(full, { volume, scale: 1, yaw: ISO_YAW, shadow: false, autoSpin: 0, interactive: false, pauseOffscreen: false, reducedMotion: true });
    stack.render();
    stack.destroy();
    const w = full.width, h = full.height, px = full.getContext("2d").getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const out = document.createElement("canvas");
    out.width = Math.max(1, x1 - x0 + 1); out.height = Math.max(1, y1 - y0 + 1);
    if (x1 >= 0) out.getContext("2d").drawImage(full, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    const sprite = { image: out, ax: w * 0.5 - x0, ay: h * 0.5 + volume.h * 0.3 - y0 }; // ply2d puts the pivot here
    baked.set(key, sprite);
    return sprite;
  }
  const house = (kept) => bake(kept ? "house-kept" : "house", () => villageHouse(kept));

  // Draws houses at map points, back to front: marks = [{ px, py, kept }], px and py where the village stands.
  function drawHouses(ctx, marks) {
    const list = marks.slice().sort((a, b) => a.py - b.py || a.px - b.px);
    for (const m of list) {
      const s = house(m.kept);
      ctx.drawImage(s.image, Math.round(m.px - s.ax), Math.round(m.py - s.ay));
    }
  }

  // A relic that gently rocks on a canvas of size by size CSS pixels, its face always toward the viewer (a full turn
  // shows flat relics edge on). Returns ply2d's controller; destroy() stops it. It rests while the page is hidden or off
  // screen, and stands still for anyone who asks their device for reduced motion.
  function turnRelic(canvas, relic, size = 72) {
    const art = 28, scale = Math.max(1, Math.round(size / art));
    const stack = P.createSpriteStack(canvas, { volume: relicModel(relic), size: art, scale, yaw: 0.3, autoSpin: 0, interactive: false, shadow: false });
    canvas.style.width = canvas.style.height = size + "px";
    const still = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, seen = true, t0 = performance.now();
    const io = global.IntersectionObserver ? new IntersectionObserver((e) => { seen = e[0].isIntersecting; }) : null;
    if (io) io.observe(canvas);
    const tick = (now) => {
      if (!canvas.isConnected) { stop(); return; }
      if (seen && !document.hidden) stack.setPose({ yaw: 0.7 * Math.sin((now - t0) / 1400) });
      raf = requestAnimationFrame(tick);
    };
    function stop() { cancelAnimationFrame(raf); raf = 0; if (io) io.disconnect(); }
    if (!still) raf = requestAnimationFrame(tick);
    const destroy = stack.destroy.bind(stack);
    return Object.assign(Object.create(stack), { destroy() { stop(); destroy(); } });
  }

  // Whether a relic is a Freeflow Winner: the same rule relics.js uses to tell which game a relic came from, the earner's
  // last drawn achievement requested before the relic was made. SMARAN PLAY has two Freeflow Winner achievements for
  // game "ludo-freeflow": 2 (ACH_LUDO_WIN, read from the Smaran profile) and 6 (ACH_LUDO_BOARD, the board claim, read
  // from the Ludo leaderboard where there is no profile program, as on mainnet and its rehearsal).
  const FREEFLOW_GAME = "ludo-freeflow", FREEFLOW_WINNER = [2, 6];
  function isFreeflowWinner(relic, achievements) {
    let best = null;
    for (const a of achievements ?? []) {
      if (a.player !== relic.origin || a.state !== "relic-minted" || a.requestedAt > relic.mintedAt) continue;
      if (!best || a.requestedAt > best.requestedAt) best = a;
    }
    return !!best && best.game === FREEFLOW_GAME && FREEFLOW_WINNER.includes(best.achievement);
  }

  global.SmaranVoxels = Object.freeze({ villageHouse, freeflowRelic, relicModel, house, drawHouses, turnRelic, isFreeflowWinner });
})(globalThis);
