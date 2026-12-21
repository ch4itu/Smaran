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

  // ---------------------------------------------------------------- relics: winner's trophies, 16 by 16 by 20 voxels
  // A relic is a trophy for a Ludo Freeflow win, so it is drawn as one: bronze for Common (Ember), silver for Uncommon
  // (Compass), gold for Rare (Bell) and gold with a ruby for Legendary (Crest). The kind's emblem is on the cup's face
  // and the plinth's rim carries the rarity colour the pages use.
  const N = 16, C0 = 7.5, TALL = 20;
  const METAL = [[176, 108, 52], [196, 200, 208], [232, 170, 40], [232, 170, 40]];
  const EMBLEM = {
    1: ["..r..", ".rrr.", ".ryr.", "ryyyr", "ryyyr", ".rrr."], // a flame
    2: ["..r..", "..r..", "kkwkk", "..k..", "..k..", "....."], // a compass rose, north in red
    3: ["..r..", ".rrr.", ".rrr.", ".rrr.", "rrrrr", "..r.."], // a bell
    4: ["rr.gg", "rr.gg", ".....", "bb.yy", "bb.yy", "....."] // Ludo's four colours
  };
  const INKS = { r: RED, y: GOLD, k: INK, w: PAPER, g: GREEN, b: BLUE };
  function trophy(kind, rarity) {
    const metal = METAL[rarity], dark = shadeOf(metal, 0.72), rare = RARITY[rarity];
    const v = P.createVolume(N, N, TALL);
    v.fillCylinder(C0, C0, 0, 1, 6.2, shadeOf(INK, 1.6)); // the plinth
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) { const d = Math.hypot(x - C0, y - C0); if (d <= 6.2 && d > 4.9) v.set(x, y, 1, rare); }
    v.fillCylinder(C0, C0, 2, 2, 4.2, dark); // foot
    v.fillCylinder(C0, C0, 3, 5, 1.5, metal); // stem
    v.fillCylinder(C0, C0, 6, 6, 2.4, dark); // knot
    const bowl = (z) => 2.8 + (z - 7) * 0.32; // the cup widens to the rim
    for (let z = 7; z <= 16; z++) {
      const r = bowl(z);
      for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
        const d = Math.hypot(x - C0, y - C0);
        if (d > r) continue;
        if (z === 16 && d < r - 1.2) continue; // open at the top
        v.set(x, y, z, z === 16 ? dark : metal);
      }
    }
    for (const side of [-1, 1]) { // the handles
      const x = Math.round(C0 + side * 6.4);
      for (let z = 10; z <= 14; z++) { v.set(x, 7, z, metal); v.set(x, 8, z, metal); }
      for (const z of [10, 14]) { const xi = Math.round(C0 + side * 5.4); v.set(xi, 7, z, metal); v.set(xi, 8, z, metal); }
    }
    if (rarity === 3) v.fillBox(7, 7, 17, 8, 8, 18, RED); // the Legendary ruby on top
    const art = EMBLEM[kind];
    if (art) for (let row = 0; row < art.length; row++) for (let col = 0; col < 5; col++) {
      const c = INKS[art[row][col]];
      if (!c) continue;
      const x = 6 + col - 0, z = 14 - row;
      if (z < 7) continue;
      for (const dir of [1, -1]) { // paint the cup's surface front and back
        for (let y = dir > 0 ? N - 1 : 0; y >= 0 && y < N; y -= dir) if (v.get(x, y, z)) { v.set(x, y, z, c); break; }
      }
    }
    return v.build({ normals: true, name: "relic-" + kind + "-" + rarity, pivot: [8, 8, 0] });
  }
  const KIND_NAMES = { Ember: 1, Compass: 2, Bell: 3, Crest: 4 };
  function relicModel(relic) {
    const rarity = Math.min(Math.max((relic && relic.rarity) | 0, 0), 3);
    let kind = relic && Number(relic.kind);
    if (!EMBLEM[kind] && relic) for (const [word, k] of Object.entries(KIND_NAMES)) if (String(relic.name || relic.kindName || "").includes(word)) kind = k;
    return trophy(EMBLEM[kind] ? kind : rarity + 1, rarity);
  }
  // what a relic is, in words anyone understands: the trophy and how often a win brings it
  const ODDS = ["6 in 10 wins", "3 in 10 wins", "about 1 in 11 wins", "1 in 100 wins"];
  const MEDAL = ["Bronze", "Silver", "Gold", "Gold and ruby"];
  function relicMeaning(relic) {
    const r = Math.min(Math.max((relic && relic.rarity) | 0, 0), 3);
    return MEDAL[r] + " winner's trophy from Ludo Freeflow. Comes with " + ODDS[r] + ".";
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
    const art = 30, scale = Math.max(1, Math.round(size / art));
    const stack = P.createSpriteStack(canvas, { volume: relicModel(relic), size: art, scale, yaw: 0.3, pitch: 0.45, autoSpin: 0, interactive: false, shadow: false });
    canvas.style.width = canvas.style.height = size + "px";
    const still = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, seen = true, t0 = performance.now();
    const io = global.IntersectionObserver ? new IntersectionObserver((e) => { seen = e[0].isIntersecting; }) : null;
    if (io) io.observe(canvas);
    const tick = (now) => {
      if (!canvas.isConnected) { stop(); return; }
      if (seen && !document.hidden) stack.setPose({ yaw: 0.4 * Math.sin((now - t0) / 1400), pitch: 0.45 });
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

  global.SmaranVoxels = Object.freeze({ villageHouse, freeflowRelic, relicModel, relicMeaning, house, drawHouses, turnRelic, isFreeflowWinner });
})(globalThis);
