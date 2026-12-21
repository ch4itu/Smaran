/*! Smaran voxels: the village house as a sprite-stacked voxel model (relics keep their own art, relics.js), drawn with ply2d.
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

  global.SmaranVoxels = Object.freeze({ villageHouse, house, drawHouses, isFreeflowWinner });
})(globalThis);
