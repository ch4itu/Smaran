import {
  BuildingTypeId,
  MapTypeId,
  TERRAIN_CODE,
} from './constants';
import {
  BuildingEntity,
  FactionId,
  NEUTRAL_FACTION,
  ResourceNode,
  ResourceType,
  WorldState,
} from './gameTypes';
import {DMath} from './detMath';

// Same maths on every browser (see detMath.ts).
const Math = DMath;

export interface MapGenCallbacks {
  placeBuildingDirect: (
    world: WorldState,
    faction: FactionId,
    type: BuildingTypeId,
    tx: number,
    ty: number,
    preBuilt: boolean,
    deferRebuild?: boolean,
  ) => BuildingEntity;
  spawnWildlife: (
    world: WorldState,
    kind: 'ram' | 'stag' | 'wild_boar',
    ownerFaction: FactionId,
    gx: number,
    gy: number,
  ) => void;
  spawnStartingBase: (
    world: WorldState,
    faction: FactionId,
    tx: number,
    ty: number,
    inwardDirX: number,
    inwardDirY: number,
  ) => void;
}

export interface BaseAnchor {
  factionId: FactionId;
  keepX: number;
  keepY: number;
  cx: number;
  cy: number;
  angle: number;
  inwardX: number;
  inwardY: number;
}

const G = TERRAIN_CODE.grass;
const SAND = TERRAIN_CODE.sand;
const FOREST = TERRAIN_CODE.forest;
const SHALLOWS = TERRAIN_CODE.shallows;
const COAST = TERRAIN_CODE.coastal_water;
const DEEP = TERRAIN_CODE.deep_water;

function isWaterCode(code: number): boolean {
  return code === COAST || code === DEEP || code === SHALLOWS;
}

function addResourceIfClear(
  world: WorldState,
  kind: ResourceNode['kind'],
  resourceType: ResourceType,
  gx: number,
  gy: number,
  amount: number,
  allowWater = false,
  resOcc?: Uint8Array,
): boolean {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const tx = Math.floor(gx);
  const ty = Math.floor(gy);
  if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1) return false;
  const idx = ty * w + tx;
  const tCode = world.terrain[idx];
  if (!allowWater && isWaterCode(tCode)) return false;
  if (allowWater && tCode !== COAST && tCode !== DEEP) return false;

  if (resOcc) {
    if (resOcc[idx]) return false;
    if (kind !== 'tree') {
      if (
        resOcc[idx - 1] ||
        resOcc[idx + 1] ||
        resOcc[idx - w] ||
        resOcc[idx + w]
      ) {
        return false;
      }
    }
  }

  for (let i = 0; i < world.buildings.length; i++) {
    const b = world.buildings[i];
    if (
      gx >= b.tx - 1.35 &&
      gx <= b.tx + b.size + 1.35 &&
      gy >= b.ty - 1.35 &&
      gy <= b.ty + b.size + 1.35
    ) {
      return false;
    }
  }
  if (!resOcc) {
    const minDist = kind === 'tree' ? 1.05 : 1.2;
    for (let i = 0; i < world.resources.length; i++) {
      const r = world.resources[i];
      if (Math.hypot(r.gx - gx, r.gy - gy) < minDist) return false;
    }
  }

  world.resources.push({
    id: `res_${world.nextEntityId++}`,
    kind,
    resourceType,
    gx,
    gy,
    amount,
    maxAmount: amount,
    variant: world.nextEntityId % 3,
  });
  if (resOcc) resOcc[idx] = 1;

  if (kind === 'tree' && world.terrain[idx] === G) {
    world.terrain[idx] = FOREST;
  }
  return true;
}

function addClusterAt(
  world: WorldState,
  cx: number,
  cy: number,
  kind: ResourceNode['kind'],
  count: number,
  spread: number,
  amount: number,
  allowWater = false,
  resOcc?: Uint8Array,
): void {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const resourceType: ResourceType =
    kind === 'tree'
      ? 'wood'
      : kind === 'berry' || kind === 'shoreFish' || kind === 'deepFish'
        ? 'food'
        : kind === 'gold'
          ? 'gold'
          : 'stone';

  for (let i = 0; i < count; i++) {
    const ang = (i / Math.max(1, count)) * Math.PI * 2 + (i % 2) * 0.42;
    const rad = count === 1 ? 0 : (0.55 + (i % 3) * 0.34) * spread;
    const gx = Math.max(
      2,
      Math.min(w - 3, Math.round(cx + Math.cos(ang) * rad) + 0.5),
    );
    const gy = Math.max(
      2,
      Math.min(h - 3, Math.round(cy + Math.sin(ang) * rad) + 0.5),
    );
    addResourceIfClear(world, kind, resourceType, gx, gy, amount, allowWater, resOcc);
  }
}

/**
 * Adds natural sandy beaches where land meets water, and coastal water rims around deep water.
 */
function smoothShorelines(world: WorldState): void {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const t = world.terrain;
  const copy = new Uint8Array(t);

  for (let y = 0; y < h; y++) {
    const yMin = Math.max(0, y - 2);
    const yMax = Math.min(h - 1, y + 2);
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (copy[idx] !== DEEP) continue;
      let nearLand = false;
      const xMin = Math.max(0, x - 2);
      const xMax = Math.min(w - 1, x + 2);
      for (let ny = yMin; ny <= yMax && !nearLand; ny++) {
        const rowOff = ny * w;
        for (let nx = xMin; nx <= xMax; nx++) {
          const nc = copy[rowOff + nx];
          if (nc === G || nc === SAND || nc === FOREST || nc === SHALLOWS) {
            nearLand = true;
            break;
          }
        }
      }
      if (nearLand) t[idx] = COAST;
    }
  }

  const copy2 = new Uint8Array(t);
  for (let y = 0; y < h; y++) {
    const yMin = Math.max(0, y - 1);
    const yMax = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (copy2[idx] !== G && copy2[idx] !== FOREST) continue;
      let nearWater = false;
      const xMin = Math.max(0, x - 1);
      const xMax = Math.min(w - 1, x + 1);
      for (let ny = yMin; ny <= yMax && !nearWater; ny++) {
        const rowOff = ny * w;
        for (let nx = xMin; nx <= xMax; nx++) {
          const nc = copy2[rowOff + nx];
          if (nc === COAST || nc === DEEP || nc === SHALLOWS) {
            nearWater = true;
            break;
          }
        }
      }
      if (nearWater) {
        t[idx] = SAND;
        world.elevation[idx] = 0;
      }
    }
  }
}

/**
 * Populates Shore Fish along coastal water adjacent to beaches and Deep Sea Fish in deep water.
 */
function populateWaterFish(
  world: WorldState,
  shoreTarget: number,
  deepTarget: number,
  resOcc?: Uint8Array,
): void {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const t = world.terrain;
  const shoreCandidates: Array<{x: number; y: number}> = [];
  const deepCandidates: Array<{x: number; y: number}> = [];
  const scanStep = w * h > 36000 ? 2 : 1;

  for (let y = 2; y < h - 2; y += scanStep) {
    for (let x = 2; x < w - 2; x += scanStep) {
      const code = t[y * w + x];
      if (code === COAST) {
        let touchesSand = false;
        for (let oy = -1; oy <= 1 && !touchesSand; oy++) {
          for (let ox = -1; ox <= 1 && !touchesSand; ox++) {
            if (t[(y + oy) * w + (x + ox)] === SAND) touchesSand = true;
          }
        }
        if (touchesSand) shoreCandidates.push({x, y});
      } else if (code === DEEP) {
        deepCandidates.push({x, y});
      }
    }
  }

  const cappedShore = Math.min(60, Math.max(8, shoreTarget));
  const cappedDeep = Math.min(54, Math.max(8, deepTarget));

  if (shoreCandidates.length > 0 && cappedShore > 0) {
    const stride = Math.max(1, Math.floor(shoreCandidates.length / cappedShore));
    let placed = 0;
    let guard = 0;
    for (
      let i = 0;
      i < shoreCandidates.length && placed < cappedShore && guard++ < 900;
      i += stride
    ) {
      const c = shoreCandidates[i];
      if (addResourceIfClear(world, 'shoreFish', 'food', c.x + 0.5, c.y + 0.5, 220, true, resOcc)) {
        placed++;
      }
    }
  }

  if (deepCandidates.length > 0 && cappedDeep > 0) {
    const stride = Math.max(1, Math.floor(deepCandidates.length / cappedDeep));
    let placed = 0;
    let guard = 0;
    for (
      let i = 0;
      i < deepCandidates.length && placed < cappedDeep && guard++ < 900;
      i += stride
    ) {
      const c = deepCandidates[i];
      if (addResourceIfClear(world, 'deepFish', 'food', c.x + 0.5, c.y + 0.5, 320, true, resOcc)) {
        placed++;
      }
    }
  }
}

function placeNeutralTradeBuoy(
  world: WorldState,
  cb: MapGenCallbacks,
  idealX: number,
  idealY: number,
): void {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const bx = Math.max(3, Math.min(w - 4, Math.floor(idealX)));
  const by = Math.max(3, Math.min(h - 4, Math.floor(idealY)));

  for (let rad = 0; rad <= 14; rad++) {
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        if (Math.abs(ox) !== rad && Math.abs(oy) !== rad) continue;
        const tx = bx + ox;
        const ty = by + oy;
        if (tx < 3 || ty < 3 || tx >= w - 3 || ty >= h - 3) continue;
        const code = world.terrain[ty * w + tx];
        if (code !== DEEP && code !== COAST) continue;
        const overlapsBld = world.buildings.some(
          (b) => Math.hypot(b.tx + b.size * 0.5 - (tx + 0.5), b.ty + b.size * 0.5 - (ty + 0.5)) < 4,
        );
        if (overlapsBld) continue;
        const overlapsRes = world.resources.some(
          (r) => Math.hypot(r.gx - (tx + 0.5), r.gy - (ty + 0.5)) < 1.5,
        );
        if (overlapsRes) continue;
        cb.placeBuildingDirect(world, NEUTRAL_FACTION, 'tradeBuoy', tx, ty, true, true);
        return;
      }
    }
  }
}

function placeNeutralOverlandWaypost(
  world: WorldState,
  cb: MapGenCallbacks,
  idealX: number,
  idealY: number,
): void {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const bx = Math.max(3, Math.min(w - 5, Math.floor(idealX)));
  const by = Math.max(3, Math.min(h - 5, Math.floor(idealY)));

  for (let rad = 0; rad <= 16; rad++) {
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        if (Math.abs(ox) !== rad && Math.abs(oy) !== rad) continue;
        const tx = bx + ox;
        const ty = by + oy;
        if (tx < 3 || ty < 3 || tx + 2 > w - 3 || ty + 2 > h - 3) continue;
        let landOk = true;
        for (let dy = 0; dy < 2 && landOk; dy++) {
          for (let dx = 0; dx < 2 && landOk; dx++) {
            const c = world.terrain[(ty + dy) * w + (tx + dx)];
            if (isWaterCode(c)) landOk = false;
          }
        }
        if (!landOk) continue;
        const overlapsBld = world.buildings.some(
          (b) =>
            tx < b.tx + b.size + 1 &&
            tx + 2 > b.tx - 1 &&
            ty < b.ty + b.size + 1 &&
            ty + 2 > b.ty - 1,
        );
        if (overlapsBld) continue;
        for (let i = world.resources.length - 1; i >= 0; i--) {
          const r = world.resources[i];
          if (r.gx >= tx - 0.5 && r.gx <= tx + 2.5 && r.gy >= ty - 0.5 && r.gy <= ty + 2.5) {
            if (r.kind === 'tree') {
              world.resources.splice(i, 1);
            } else {
              landOk = false;
              break;
            }
          }
        }
        if (!landOk) continue;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            if (world.terrain[(ty + dy) * w + (tx + dx)] === FOREST) {
              world.terrain[(ty + dy) * w + (tx + dx)] = G;
            }
          }
        }
        cb.placeBuildingDirect(world, NEUTRAL_FACTION, 'overlandWaypost', tx, ty, true, true);
        return;
      }
    }
  }
}

function placeGoldenCrownstone(
  world: WorldState,
  idealX: number,
  idealY: number,
  minSpacing = 6,
): boolean {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const bx = Math.max(3, Math.min(w - 4, Math.floor(idealX)));
  const by = Math.max(3, Math.min(h - 4, Math.floor(idealY)));

  for (let rad = 0; rad <= 16; rad++) {
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        if (Math.abs(ox) !== rad && Math.abs(oy) !== rad) continue;
        const tx = bx + ox;
        const ty = by + oy;
        if (tx < 3 || ty < 3 || tx >= w - 3 || ty >= h - 3) continue;
        const c = world.terrain[ty * w + tx];
        if (isWaterCode(c)) continue;
        const gx = tx + 0.5;
        const gy = ty + 0.5;
        const overlapsBld = world.buildings.some(
          (b) =>
            gx >= b.tx - 0.8 &&
            gx <= b.tx + b.size + 0.8 &&
            gy >= b.ty - 0.8 &&
            gy <= b.ty + b.size + 0.8,
        );
        if (overlapsBld) continue;
        const nearOtherCrown = world.crownstones.some(
          (cs) => Math.hypot(cs.gx - gx, cs.gy - gy) < minSpacing,
        );
        if (nearOtherCrown) continue;
        const overlapsMineral = world.resources.some(
          (r) => r.kind !== 'tree' && Math.hypot(r.gx - gx, r.gy - gy) < 1.2,
        );
        if (overlapsMineral) continue;
        for (let i = world.resources.length - 1; i >= 0; i--) {
          const r = world.resources[i];
          if (r.kind === 'tree' && Math.hypot(r.gx - gx, r.gy - gy) < 1.3) {
            world.resources.splice(i, 1);
          }
        }
        if (world.terrain[ty * w + tx] === FOREST) {
          world.terrain[ty * w + tx] = G;
        }
        world.crownstones.push({
          id: `cs_${world.nextEntityId++}`,
          gx,
          gy,
          carrierUnitId: null,
          garrisonedBuildingId: null,
          ownerFaction: NEUTRAL_FACTION,
        });
        return true;
      }
    }
  }
  return false;
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy;
  if (len2 <= 0.0001) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

/**
 * Orders faction IDs around the elliptical ring so teammates sit adjacently
 * (e.g., 2v2 puts T1 together on one side and T2 together opposite; 3v3 splits semicircles).
 */
function orderFactionsForRing(world: WorldState): FactionId[] {
  const factions = world.factions;
  if (factions.length <= 2) return factions.map((f) => f.id);

  const p0Team = factions[0].team;
  const ordered: FactionId[] = [];
  const placed = new Set<FactionId>();

  const pushMatching = (pred: (f: (typeof factions)[number]) => boolean) => {
    for (const f of factions) {
      if (!placed.has(f.id) && pred(f)) {
        placed.add(f.id);
        ordered.push(f.id);
      }
    }
  };

  if (p0Team !== 'FFA') {
    pushMatching((f) => f.team === p0Team);
  } else {
    pushMatching((f) => f.id === 0);
  }

  for (const t of [1, 2, 3, 4] as const) {
    if (t !== p0Team) {
      pushMatching((f) => f.team === t);
    }
  }
  pushMatching(() => true);
  return ordered;
}

function computeSymmetricalBaseAnchors(
  world: WorldState,
  mapType: MapTypeId,
): BaseAnchor[] {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const n = world.factions.length;
  const ringOrder = orderFactionsForRing(world);
  const centerX = w * 0.5;
  const centerY = h * 0.5;

  // Always stay at least 14 tiles from every map edge (10 on tiny 64-tile custom side)
  const edgePadX = w >= 80 ? 14 : 10;
  const edgePadY = h >= 80 ? 14 : 10;

  // Proportional elliptical ring scaled cleanly to mapWidth and mapHeight
  const ringScale =
    mapType === 'walled_courtyard'
      ? 0.35
      : mapType === 'inland_sound'
        ? 0.37
        : 0.36;
  const rx = Math.max(12, Math.min(w * ringScale, w * 0.5 - edgePadX));
  const ry = Math.max(12, Math.min(h * ringScale, h * 0.5 - edgePadY));

  const anchors: BaseAnchor[] = [];
  const startAngle = (3 * Math.PI) / 4; // SW corner in isometric screen space

  if (n === 2) {
    // Place opposing 4×4 Keep Halls at opposite ends of the scaled ellipse (SW vs NE)
    const diagX = rx * 0.94;
    const diagY = ry * 0.94;
    const coords = [
      {
        fid: ringOrder[0],
        kx: Math.max(edgePadX, Math.min(w - edgePadX - 4, Math.round(centerX - diagX - 2))),
        ky: Math.max(edgePadY, Math.min(h - edgePadY - 4, Math.round(centerY + diagY - 2))),
        ang: startAngle,
      },
      {
        fid: ringOrder[1],
        kx: Math.max(edgePadX, Math.min(w - edgePadX - 4, Math.round(centerX + diagX - 2))),
        ky: Math.max(edgePadY, Math.min(h - edgePadY - 4, Math.round(centerY - diagY - 2))),
        ang: -Math.PI / 4,
      },
    ];
    for (const c of coords) {
      const cx = c.kx + 2;
      const cy = c.ky + 2;
      const dx = centerX - cx;
      const dy = centerY - cy;
      const d = Math.max(1, Math.hypot(dx, dy));
      anchors.push({
        factionId: c.fid,
        keepX: c.kx,
        keepY: c.ky,
        cx,
        cy,
        angle: c.ang,
        inwardX: dx / d,
        inwardY: dy / d,
      });
    }
  } else {
    for (let i = 0; i < n; i++) {
      const fid = ringOrder[i];
      const ang = startAngle + (i / n) * Math.PI * 2;
      const rawCx = centerX + Math.cos(ang) * rx;
      const rawCy = centerY + Math.sin(ang) * ry;
      const keepX = Math.max(
        edgePadX,
        Math.min(w - edgePadX - 4, Math.round(rawCx - 2)),
      );
      const keepY = Math.max(
        edgePadY,
        Math.min(h - edgePadY - 4, Math.round(rawCy - 2)),
      );
      const cx = keepX + 2;
      const cy = keepY + 2;
      const dx = centerX - cx;
      const dy = centerY - cy;
      const d = Math.max(1, Math.hypot(dx, dy));
      anchors.push({
        factionId: fid,
        keepX,
        keepY,
        cx,
        cy,
        angle: ang,
        inwardX: dx / d,
        inwardY: dy / d,
      });
    }
  }

  for (const a of anchors) {
    const f = world.factions[a.factionId];
    if (f) {
      f.baseGx = a.cx;
      f.baseGy = a.cy;
    }
  }
  return anchors;
}

/**
 * Places balanced starting resource clusters (woodlines, berries, main gold seam, stone quarry)
 * around a faction's Keep Hall oriented cleanly relative to its inward direction.
 */
function populateBaseStartingResources(
  world: WorldState,
  a: BaseAnchor,
  mapType: MapTypeId,
  resOcc: Uint8Array,
): void {
  const n = world.factions.length;
  const minDim = Math.min(world.mapWidth, world.mapHeight);
  const compact = n >= 5 && minDim <= 80;
  const inX = a.inwardX;
  const inY = a.inwardY;
  const tanX = -inY;
  const tanY = inX;

  const tight = mapType === 'walled_courtyard' || mapType === 'archipelago_isles' || compact;
  const rWood = tight ? 5.8 : 7.0;
  const rBerry = tight ? 4.9 : 5.8;
  const rGold = tight ? 5.4 : 6.6;
  const rStone = tight ? 5.6 : 7.0;

  if (mapType !== 'deepwood_pass') {
    const woodCount = tight ? 10 : 12;
    addClusterAt(
      world,
      a.cx - inX * rWood + tanX * 3.2,
      a.cy - inY * rWood + tanY * 3.2,
      'tree',
      woodCount,
      2.3,
      160,
      false,
      resOcc,
    );
    addClusterAt(
      world,
      a.cx - inX * (rWood * 0.85) - tanX * 3.9,
      a.cy - inY * (rWood * 0.85) - tanY * 3.9,
      'tree',
      woodCount,
      2.3,
      160,
      false,
      resOcc,
    );
  }

  addClusterAt(
    world,
    a.cx + inX * (rBerry * 0.65) + tanX * 4.2,
    a.cy + inY * (rBerry * 0.65) + tanY * 4.2,
    'berry',
    4,
    1.2,
    175,
    false,
    resOcc,
  );
  addClusterAt(
    world,
    a.cx + inX * (rGold * 0.55) - tanX * 4.5,
    a.cy + inY * (rGold * 0.55) - tanY * 4.5,
    'gold',
    4,
    1.3,
    750,
    false,
    resOcc,
  );
  addClusterAt(
    world,
    a.cx - inX * (rStone * 0.35) + tanX * 5.2,
    a.cy - inY * (rStone * 0.35) + tanY * 5.2,
    'stone',
    3,
    1.2,
    550,
    false,
    resOcc,
  );
}

/**
 * Populates proportional neutral forest groves, secondary Gold seams, Stone quarries,
 * Berry thickets & Wild Highland Stag herds across the full scaled map using areaScale.
 */
function populateScaledNeutralExpansions(
  world: WorldState,
  mapType: MapTypeId,
  bases: BaseAnchor[],
  cb: MapGenCallbacks,
  resOcc: Uint8Array,
  hash: (x: number, y: number) => number,
): void {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const areaScale = (w * h) / (128 * 128);
  if (areaScale <= 0.65) return;

  const minBaseClear = Math.max(12, Math.min(18, Math.min(w, h) * 0.14));
  const isClearOfBases = (x: number, y: number): boolean => {
    for (const b of bases) {
      if (Math.hypot(x - b.cx, y - b.cy) < minBaseClear) return false;
    }
    return true;
  };
  const isLandSpot = (x: number, y: number): boolean => {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (tx < 4 || ty < 4 || tx >= w - 4 || ty >= h - 4) return false;
    return !isWaterCode(world.terrain[ty * w + tx]);
  };

  // Cap neutral clusters cleanly so even 400x400 generates in < 80ms and runs at locked 60 FPS!
  const extraGroves =
    mapType === 'deepwood_pass'
      ? 0
      : Math.min(44, Math.max(4, Math.round(10 * areaScale)));
  const extraMinerals = Math.min(34, Math.max(4, Math.round(8 * areaScale)));
  const extraBerries = Math.min(16, Math.max(2, Math.round(4 * areaScale)));
  const extraStags = Math.min(22, Math.max(2, Math.round(5 * areaScale)));

  const treesPerGrove = areaScale > 4 ? 12 : areaScale > 2 ? 14 : 15;
  const maxTotalTrees = 920;
  let currentTrees = world.resources.filter((r) => r.kind === 'tree').length;

  for (let i = 0; i < extraGroves && currentTrees < maxTotalTrees; i++) {
    const rx = 6 + hash(i * 17.3 + 1.1, 3.7) * (w - 12);
    const ry = 6 + hash(5.3, i * 23.1 + 2.9) * (h - 12);
    if (!isLandSpot(rx, ry) || !isClearOfBases(rx, ry)) continue;
    const before = world.resources.length;
    addClusterAt(world, rx, ry, 'tree', treesPerGrove, 3.1, 160, false, resOcc);
    currentTrees += world.resources.length - before;
  }

  for (let i = 0; i < extraMinerals; i++) {
    const rx = 7 + hash(i * 31.7 + 4.3, 11.9) * (w - 14);
    const ry = 7 + hash(13.1, i * 19.7 + 7.1) * (h - 14);
    if (!isLandSpot(rx, ry) || !isClearOfBases(rx, ry)) continue;
    const isGold = i % 2 === 0;
    addClusterAt(
      world,
      rx,
      ry,
      isGold ? 'gold' : 'stone',
      isGold ? 4 : 3,
      1.5,
      isGold ? 850 : 650,
      false,
      resOcc,
    );
  }

  for (let i = 0; i < extraBerries; i++) {
    const rx = 7 + hash(i * 41.3 + 9.2, 21.7) * (w - 14);
    const ry = 7 + hash(29.3, i * 37.9 + 14.5) * (h - 14);
    if (!isLandSpot(rx, ry) || !isClearOfBases(rx, ry)) continue;
    addClusterAt(world, rx, ry, 'berry', 4, 1.3, 175, false, resOcc);
  }

  for (let i = 0; i < extraStags; i++) {
    const rx = 7 + hash(i * 53.1 + 2.4, 41.1) * (w - 14);
    const ry = 7 + hash(47.7, i * 43.3 + 8.6) * (h - 14);
    if (!isLandSpot(rx, ry) || !isClearOfBases(rx, ry)) continue;
    cb.spawnWildlife(world, 'stag', NEUTRAL_FACTION, rx, ry);
  }
}

export function generateSymmetricalMap(
  world: WorldState,
  mapType: MapTypeId,
  cb: MapGenCallbacks,
): {bases: BaseAnchor[]; playerBase: BaseAnchor} {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const minDim = Math.min(w, h);
  const avgDim = (w + h) * 0.5;
  const sc = avgDim / 60;
  const scMin = minDim / 60;
  const areaScale = (w * h) / (128 * 128);
  const n = world.factions.length;
  const resOcc = new Uint8Array(w * h);
  const seed = world.mapSeed || Math.floor(Math.random() * 10000) + 17;
  world.mapSeed = seed;
  const hash = (x: number, y: number) => {
    const nVal = Math.sin(x * 127.1 + y * 311.7 + seed * 19.3) * 43758.5453;
    return nVal - Math.floor(nVal);
  };

  world.terrain.fill(G);
  world.elevation.fill(0);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(y, h - 1 - y);
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const sx = Math.min(x, w - 1 - x);
      world.terrainTint[rowOff + x] = hash(x * 0.4, y * 0.4) * 0.6 + hash(sx, sy) * 0.4;
    }
  }

  const bases = computeSymmetricalBaseAnchors(world, mapType);
  const centerX = w * 0.5;
  const centerY = h * 0.5;
  const minDistToAnyBase = (x: number, y: number): number => {
    let best = Infinity;
    for (let i = 0; i < bases.length; i++) {
      const a = bases[i];
      const d = Math.hypot(x - a.cx, y - a.cy);
      if (d < best) best = d;
    }
    return best;
  };

  // ==========================================================================
  // 1. SHAPE TERRAIN & ELEVATION PER MAP TYPE FOR ALL N (2..6) FACTIONS & W×H
  // ==========================================================================
  if (mapType === 'highland_steppe') {
    const flatRad = Math.max(9.5, Math.min(18, 10 * Math.sqrt(scMin)));
    const hillRx2 = w * 0.135;
    const hillRy2 = h * 0.135;
    const hillRx1 = w * 0.245;
    const hillRy1 = h * 0.245;
    // Symmetrical flanking sunlit highland plateaus & natural rocky ridge escarpments
    const flankHills: Array<{x: number; y: number; rx: number; ry: number; peak: 1 | 2}> = [
      {x: w * 0.26, y: h * 0.26, rx: w * 0.085, ry: h * 0.085, peak: 1},
      {x: w * 0.74, y: h * 0.74, rx: w * 0.085, ry: h * 0.085, peak: 1},
      {x: w * 0.5, y: h * 0.18, rx: w * 0.075, ry: h * 0.065, peak: 1},
      {x: w * 0.5, y: h * 0.82, rx: w * 0.075, ry: h * 0.065, peak: 1},
    ];
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      const dy2 = (y - centerY) / Math.max(1, hillRy2);
      const dy1 = (y - centerY) / Math.max(1, hillRy1);
      for (let x = 0; x < w; x++) {
        if (minDistToAnyBase(x, y) < flatRad) {
          world.elevation[rowOff + x] = 0;
          continue;
        }
        const wob = (hash(x * 0.14, y * 0.14) - 0.5) * 0.16;
        const dx2 = (x - centerX) / Math.max(1, hillRx2);
        const dx1 = (x - centerX) / Math.max(1, hillRx1);
        if (dx2 * dx2 + dy2 * dy2 + wob < 1) {
          world.elevation[rowOff + x] = 2;
        } else if (dx1 * dx1 + dy1 * dy1 + wob < 1) {
          world.elevation[rowOff + x] = 1;
        } else {
          let onFlank = 0;
          for (let fi = 0; fi < flankHills.length; fi++) {
            const fh = flankHills[fi];
            const fdx = (x - fh.x) / Math.max(1, fh.rx);
            const fdy = (y - fh.y) / Math.max(1, fh.ry);
            if (fdx * fdx + fdy * fdy + wob * 0.75 < 1) {
              onFlank = fh.peak;
              break;
            }
          }
          if (onFlank > 0) {
            world.elevation[rowOff + x] = onFlank;
          } else if (areaScale > 1.4 && hash(Math.floor(x / 10), Math.floor(y / 10)) > 0.82) {
            // Rolling secondary highland ridges on Large/Giant/Colossal Steppe maps
            world.elevation[rowOff + x] = 1;
          }
        }
      }
    }
  } else if (mapType === 'deepwood_pass') {
    const gladeRad = Math.max(9.2, Math.min(16, 9.2 * Math.sqrt(scMin)));
    const roadHalfW = Math.max(2.3, Math.min(4.8, 2.2 * Math.sqrt(scMin)));
    const centerRx = Math.max(6.5, w * 0.11);
    const centerRy = Math.max(6.5, h * 0.11);
    const northBendX = Math.round(w * 0.25);
    const northBendY = Math.round(h * 0.25);
    const southBendX = Math.round(w * 0.75);
    const southBendY = Math.round(h * 0.75);

    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      const cyNorm = (y - centerY) / Math.max(1, centerRy);
      for (let x = 0; x < w; x++) {
        const cxNorm = (x - centerX) / Math.max(1, centerRx);
        const inCenter = cxNorm * cxNorm + cyNorm * cyNorm < 1;
        let isClear = inCenter || minDistToAnyBase(x, y) < gladeRad;

        if (!isClear) {
          for (let i = 0; i < bases.length; i++) {
            const a = bases[i];
            const next = bases[(i + 1) % bases.length];
            if (pointToSegmentDist(x, y, a.cx, a.cy, centerX, centerY) < roadHalfW) {
              isClear = true;
              break;
            }
            if (
              bases.length > 2 &&
              pointToSegmentDist(x, y, a.cx, a.cy, next.cx, next.cy) < roadHalfW * 0.92
            ) {
              isClear = true;
              break;
            }
          }
          if (!isClear && bases.length === 2) {
            const b0 = bases[0];
            const b1 = bases[1];
            const dNorth = Math.min(
              pointToSegmentDist(x, y, b0.cx, b0.cy, northBendX, northBendY),
              pointToSegmentDist(x, y, northBendX, northBendY, b1.cx, b1.cy),
            );
            const dSouth = Math.min(
              pointToSegmentDist(x, y, b0.cx, b0.cy, southBendX, southBendY),
              pointToSegmentDist(x, y, southBendX, southBendY, b1.cx, b1.cy),
            );
            if (dNorth < roadHalfW || dSouth < roadHalfW) isClear = true;
          }
        }

        world.terrain[rowOff + x] = isClear ? G : FOREST;
        if (cxNorm * cxNorm + cyNorm * cyNorm < 0.68) world.elevation[rowOff + x] = 1;
      }
    }
  } else if (mapType === 'walled_courtyard') {
    const hillRx = Math.max(6, w * 0.12);
    const hillRy = Math.max(6, h * 0.12);
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      const ny = (y - centerY) / Math.max(1, hillRy);
      for (let x = 0; x < w; x++) {
        const nx = (x - centerX) / Math.max(1, hillRx);
        if (nx * nx + ny * ny < 1 && minDistToAnyBase(x, y) > 13) {
          world.elevation[rowOff + x] = 1;
        }
      }
    }
  } else if (mapType === 'inland_sound') {
    const bayFrac = n === 2 ? 0.235 : n >= 5 ? 0.21 : 0.225;
    const bayRx = w * bayFrac;
    const bayRy = h * bayFrac;
    const safeBaseLandRad = Math.max(9.0, Math.min(16, 8.8 * Math.sqrt(scMin)));

    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      const ny = (y - centerY) / Math.max(1, bayRy);
      for (let x = 0; x < w; x++) {
        if (minDistToAnyBase(x, y) < safeBaseLandRad) {
          world.terrain[rowOff + x] = G;
          continue;
        }
        const wob = (hash(x * 0.12, y * 0.12) - 0.5) * 0.14;
        const nx = (x - centerX) / Math.max(1, bayRx);
        const dNorm = Math.hypot(nx, ny) + wob;
        if (dNorm < 0.72) {
          world.terrain[rowOff + x] = DEEP;
        } else if (dNorm < 1.0) {
          world.terrain[rowOff + x] = COAST;
        } else {
          world.terrain[rowOff + x] = G;
          if (dNorm > 1.25 && minDistToAnyBase(x, y) > safeBaseLandRad + 3) {
            if (hash(Math.floor(x / 6), Math.floor(y / 6)) > 0.74) {
              world.elevation[rowOff + x] = 1;
            }
          }
        }
      }
    }
    smoothShorelines(world);
  } else if (mapType === 'twin_fords') {
    if (n === 2) {
      // Diagonal river from (0,0) to (w,h) separating SW base from NE base (works on non-square W×H too!)
      const diagDenom = Math.max(1, Math.hypot(w, h));
      const riverHalfW = Math.max(5.5, Math.min(16, 6.2 * scMin));
      const deepHalfW = riverHalfW * 0.44;
      const fordHalfW = Math.max(2.3, Math.min(5.2, 2.2 * Math.sqrt(sc)));
      const isle1X = Math.round(w * 0.32);
      const isle1Y = Math.round(h * 0.32);
      const isle2X = Math.round(w * 0.68);
      const isle2Y = Math.round(h * 0.68);
      const isleRad = Math.max(4.6, Math.min(13, 4.6 * scMin));

      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const diagDist = Math.abs(x * h - y * w) / diagDenom;
          const dIsle1 = Math.hypot(x - isle1X, y - isle1Y);
          const dIsle2 = Math.hypot(x - isle2X, y - isle2Y);
          const uvSum = u + v;
          const fordDistTiles =
            Math.min(Math.abs(uvSum - 0.62), Math.abs(uvSum - 1.0), Math.abs(uvSum - 1.38)) *
            avgDim *
            0.5;
          const onFord = fordDistTiles < fordHalfW;

          if (dIsle1 < isleRad || dIsle2 < isleRad) {
            world.terrain[rowOff + x] = G;
            if (dIsle1 < isleRad * 0.48 || dIsle2 < isleRad * 0.48) {
              world.elevation[rowOff + x] = 1;
            }
          } else if (diagDist < riverHalfW) {
            world.terrain[rowOff + x] = onFord ? SHALLOWS : diagDist < deepHalfW ? DEEP : COAST;
          } else {
            world.terrain[rowOff + x] = G;
          }
        }
      }
      smoothShorelines(world);
      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const diagDist = Math.abs(x * h - y * w) / diagDenom;
          const uvSum = u + v;
          const fordDistTiles =
            Math.min(Math.abs(uvSum - 0.62), Math.abs(uvSum - 1.0), Math.abs(uvSum - 1.38)) *
            avgDim *
            0.5;
          if (diagDist < riverHalfW + 0.8 && fordDistTiles < fordHalfW) {
            world.terrain[rowOff + x] = SHALLOWS;
            world.elevation[rowOff + x] = 0;
          }
        }
      }
    } else {
      const safeBaseRad = Math.max(9.0, Math.min(16, 8.8 * Math.sqrt(scMin)));
      const innerRx = w * 0.12;
      const innerRy = h * 0.12;
      const outerRx = w * 0.21;
      const outerRy = h * 0.21;
      const fordHalfW = Math.max(2.3, Math.min(4.6, 2.1 * Math.sqrt(scMin)));
      const diagDenom = Math.max(1, Math.hypot(w, h));
      const branchHalfW = Math.max(3.6, Math.min(8.5, 3.6 * Math.sqrt(scMin)));

      const isOnSpokeFord = (x: number, y: number): boolean => {
        for (let i = 0; i < bases.length; i++) {
          const a = bases[i];
          if (pointToSegmentDist(x, y, a.cx, a.cy, centerX, centerY) < fordHalfW) {
            return true;
          }
        }
        return false;
      };

      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          if (minDistToAnyBase(x, y) < safeBaseRad) {
            world.terrain[rowOff + x] = G;
            continue;
          }
          const dInner = Math.hypot((x - centerX) / Math.max(1, innerRx), (y - centerY) / Math.max(1, innerRy));
          const dOuter = Math.hypot((x - centerX) / Math.max(1, outerRx), (y - centerY) / Math.max(1, outerRy));
          if (dInner < 1.0) {
            world.terrain[rowOff + x] = G;
            if (dInner < 0.55) world.elevation[rowOff + x] = 1;
          } else if (dOuter < 1.0) {
            world.terrain[rowOff + x] = dInner > 1.28 && dOuter < 0.86 ? DEEP : COAST;
          } else {
            const diagDist = Math.abs(x * h - y * w) / diagDenom;
            if (diagDist < branchHalfW) {
              world.terrain[rowOff + x] = diagDist < branchHalfW * 0.45 ? DEEP : COAST;
            } else {
              world.terrain[rowOff + x] = G;
            }
          }
        }
      }
      smoothShorelines(world);
      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          if (!isWaterCode(world.terrain[rowOff + x])) continue;
          const dInner = Math.hypot((x - centerX) / Math.max(1, innerRx), (y - centerY) / Math.max(1, innerRy));
          const dOuter = Math.hypot((x - centerX) / Math.max(1, outerRx), (y - centerY) / Math.max(1, outerRy));
          const diagDist = Math.abs(x * h - y * w) / diagDenom;
          const dRingNorm = Math.hypot((x - centerX) / Math.max(1, w * 0.34), (y - centerY) / Math.max(1, h * 0.34));
          const onOuterCross = diagDist < branchHalfW + 1.2 && Math.abs(dRingNorm - 1.0) * minDim * 0.34 < fordHalfW;
          if ((dInner >= 0.88 && dOuter <= 1.12 && isOnSpokeFord(x, y)) || onOuterCross) {
            world.terrain[rowOff + x] = SHALLOWS;
            world.elevation[rowOff + x] = 0;
          }
        }
      }
    }
  } else if (mapType === 'archipelago_isles') {
    world.terrain.fill(DEEP);
    let minPairDist = Math.hypot(w, h);
    for (let i = 0; i < bases.length; i++) {
      for (let j = i + 1; j < bases.length; j++) {
        const d = Math.hypot(bases[i].cx - bases[j].cx, bases[i].cy - bases[j].cy);
        if (d < minPairDist) minPairDist = d;
      }
    }
    const baseIsleRad = Math.max(
      8.0,
      Math.min(26, minPairDist * 0.34, minDim * 0.21),
    );
    const centerIsleRad = Math.max(5.2, Math.min(16, minDim * 0.11));

    const neutralIsles: Array<{x: number; y: number; rad: number}> =
      n === 2
        ? [
            {x: Math.round(w * 0.3), y: Math.round(h * 0.3), rad: Math.max(6.2, Math.min(15, minDim * 0.1))},
            {x: Math.round(w * 0.7), y: Math.round(h * 0.7), rad: Math.max(6.2, Math.min(15, minDim * 0.1))},
            ...(areaScale >= 1.5 ? [{x: Math.round(centerX), y: Math.round(centerY), rad: centerIsleRad}] : []),
          ]
        : [{x: centerX, y: centerY, rad: centerIsleRad}];

    // Add extra neutral treasure islands on Large/Giant/Colossal Archipelago maps
    if (areaScale >= 2.2) {
      const extraIsleSpots: Array<[number, number]> = [
        [w * 0.5, h * 0.22],
        [w * 0.5, h * 0.78],
        [w * 0.22, h * 0.5],
        [w * 0.78, h * 0.5],
      ];
      const extraRad = Math.max(5.5, Math.min(12, minDim * 0.08));
      for (const [ix, iy] of extraIsleSpots) {
        if (minDistToAnyBase(ix, iy) > baseIsleRad + extraRad + 7) {
          neutralIsles.push({x: Math.round(ix), y: Math.round(iy), rad: extraRad});
        }
      }
    }

    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const wobble = (hash(x * 0.2, y * 0.2) - 0.5) * 1.8 * Math.sqrt(scMin);
        let isLand = false;
        for (let i = 0; i < bases.length; i++) {
          const a = bases[i];
          if (Math.hypot(x - a.cx, y - a.cy) + wobble < baseIsleRad) {
            isLand = true;
            break;
          }
        }
        if (isLand) {
          world.terrain[rowOff + x] = G;
        } else {
          for (let i = 0; i < neutralIsles.length; i++) {
            const ni = neutralIsles[i];
            const dn = Math.hypot(x - ni.x, y - ni.y) + wobble * 0.6;
            if (dn < ni.rad) {
              world.terrain[rowOff + x] = G;
              if (dn < ni.rad * 0.45) world.elevation[rowOff + x] = 1;
              break;
            }
          }
        }
      }
    }
    smoothShorelines(world);
    for (const a of bases) {
      for (let oy = -5; oy <= 5; oy++) {
        for (let ox = -5; ox <= 5; ox++) {
          if (Math.hypot(ox, oy) <= 5.2) {
            const tx = Math.floor(a.cx + ox);
            const ty = Math.floor(a.cy + oy);
            if (tx >= 2 && ty >= 2 && tx < w - 2 && ty < h - 2) {
              world.terrain[ty * w + tx] = G;
              world.elevation[ty * w + tx] = 0;
            }
          }
        }
      }
    }
  }

  // ==========================================================================
  // 2. SPAWN SYMMETRICAL STARTING BASES FOR ALL N (2..6) FACTIONS
  // ==========================================================================
  for (const a of bases) {
    cb.spawnStartingBase(world, a.factionId, a.keepX, a.keepY, a.inwardX, a.inwardY);
  }

  // ==========================================================================
  // 3. MAP-SPECIFIC STARTING FORTIFICATIONS, RESOURCES & WILDLIFE
  // ==========================================================================
  if (mapType === 'walled_courtyard') {
    const wallRad =
      n >= 5
        ? Math.min(12, Math.max(8, Math.round(8.2 * Math.sqrt(scMin))))
        : Math.min(14, Math.max(9, Math.round(9.8 * Math.sqrt(scMin))));

    for (const a of bases) {
      const minX = Math.max(2, Math.floor(a.cx - wallRad));
      const maxX = Math.min(w - 3, Math.floor(a.cx + wallRad));
      const minY = Math.max(2, Math.floor(a.cy - wallRad));
      const maxY = Math.min(h - 3, Math.floor(a.cy + wallRad));
      const gateCenterX = Math.floor((minX + maxX) * 0.5) - 1;
      const gateCenterY = Math.floor((minY + maxY) * 0.5) - 1;

      const horizGateY = a.inwardY >= 0 ? maxY - 1 : minY;
      const vertGateX = a.inwardX >= 0 ? maxX - 1 : minX;
      cb.placeBuildingDirect(world, a.factionId, 'fortressGate', gateCenterX, horizGateY, true, true);
      cb.placeBuildingDirect(world, a.factionId, 'fortressGate', vertGateX, gateCenterY, true, true);

      const overlapsGate = (tx: number, ty: number) =>
        world.buildings.some(
          (b) =>
            b.type === 'fortressGate' &&
            tx >= b.tx &&
            tx < b.tx + b.size &&
            ty >= b.ty &&
            ty < b.ty + b.size,
        );

      for (let x = minX; x <= maxX; x++) {
        if (!overlapsGate(x, minY)) {
          cb.placeBuildingDirect(world, a.factionId, 'fortressWall', x, minY, true, true);
        }
        if (!overlapsGate(x, maxY)) {
          cb.placeBuildingDirect(world, a.factionId, 'fortressWall', x, maxY, true, true);
        }
      }
      for (let y = minY + 1; y < maxY; y++) {
        if (!overlapsGate(minX, y)) {
          cb.placeBuildingDirect(world, a.factionId, 'fortressWall', minX, y, true, true);
        }
        if (!overlapsGate(maxX, y)) {
          cb.placeBuildingDirect(world, a.factionId, 'fortressWall', maxX, y, true, true);
        }
      }
      populateBaseStartingResources(world, a, mapType, resOcc);
    }

    addClusterAt(world, centerX - 3, centerY + 2, 'gold', 6, 2.0, 950, false, resOcc);
    addClusterAt(world, centerX + 3, centerY - 2, 'gold', 6, 2.0, 950, false, resOcc);
    addClusterAt(world, centerX + 3, centerY + 4, 'stone', 5, 1.8, 750, false, resOcc);
    addClusterAt(world, centerX - 3, centerY - 4, 'stone', 5, 1.8, 750, false, resOcc);
    for (let i = 0; i < bases.length; i++) {
      const a = bases[i];
      const next = bases[(i + 1) % bases.length];
      const mx = (a.cx + next.cx) * 0.5;
      const my = (a.cy + next.cy) * 0.5;
      addClusterAt(world, mx, my, 'tree', 12, 2.6, 130, false, resOcc);
      cb.spawnWildlife(world, 'stag', NEUTRAL_FACTION, (a.cx + centerX) * 0.5, (a.cy + centerY) * 0.5);
    }
    populateScaledNeutralExpansions(world, mapType, bases, cb, resOcc, hash);
  } else if (mapType === 'deepwood_pass') {
    for (const a of bases) {
      populateBaseStartingResources(world, a, mapType, resOcc);
    }
    // Pass 1: Dense pine trees lining the edges of every glade & pass so corridors look lush on ALL sizes up to 400x400!
    const maxTrees = 960;
    let treeCount = 0;
    const edgeStride = avgDim >= 260 ? 3 : avgDim >= 180 ? 2 : 1;
    for (let y = 2; y < h - 2 && treeCount < maxTrees * 0.65; y += edgeStride) {
      for (let x = 2; x < w - 2 && treeCount < maxTrees * 0.65; x += edgeStride) {
        if (world.terrain[y * w + x] !== FOREST) continue;
        // Check if bordering a cleared grass pass/glade
        const touchesGrass =
          world.terrain[(y - 1) * w + x] === G ||
          world.terrain[(y + 1) * w + x] === G ||
          world.terrain[y * w + (x - 1)] === G ||
          world.terrain[y * w + (x + 1)] === G ||
          (y > 3 && world.terrain[(y - 2) * w + x] === G) ||
          (y < h - 4 && world.terrain[(y + 2) * w + x] === G);
        if (touchesGrass) {
          if (addResourceIfClear(world, 'tree', 'wood', x + 0.5, y + 0.5, 180, false, resOcc)) {
            treeCount++;
          }
        }
      }
    }
    // Pass 2: Distributed interior woodland canopy scaled dynamically so generation stays < 60ms at 400x400
    const interiorStride = Math.max(2, Math.ceil(Math.sqrt((w * h) / 380)));
    for (let y = 2; y < h - 2 && treeCount < maxTrees; y += interiorStride) {
      for (let x = 2; x < w - 2 && treeCount < maxTrees; x += interiorStride) {
        if (world.terrain[y * w + x] !== FOREST) continue;
        if (addResourceIfClear(world, 'tree', 'wood', x + 0.5, y + 0.5, 180, false, resOcc)) {
          treeCount++;
        }
      }
    }
    addClusterAt(world, centerX, centerY, 'gold', 6, 2.0, 950, false, resOcc);
    addClusterAt(world, centerX + 3, centerY - 3, 'stone', 4, 1.6, 700, false, resOcc);
    for (const a of bases) {
      cb.spawnWildlife(
        world,
        'stag',
        NEUTRAL_FACTION,
        a.cx + a.inwardX * 6.5,
        a.cy + a.inwardY * 6.5,
      );
    }
    populateScaledNeutralExpansions(world, mapType, bases, cb, resOcc, hash);
  } else if (mapType === 'inland_sound') {
    for (const a of bases) {
      populateBaseStartingResources(world, a, mapType, resOcc);
      cb.spawnWildlife(
        world,
        'stag',
        NEUTRAL_FACTION,
        a.cx - a.inwardX * 4.5,
        a.cy - a.inwardY * 4.5,
      );
    }
    for (let i = 0; i < bases.length; i++) {
      const a = bases[i];
      const next = bases[(i + 1) % bases.length];
      const midAng = Math.atan2(
        Math.sin(a.angle) + Math.sin(next.angle),
        Math.cos(a.angle) + Math.cos(next.angle),
      );
      const mx = centerX + Math.cos(midAng) * (w * 0.36);
      const my = centerY + Math.sin(midAng) * (h * 0.36);
      addClusterAt(world, mx, my, i % 2 === 0 ? 'gold' : 'stone', 4, 1.5, 800, false, resOcc);
      addClusterAt(world, mx + 4, my - 3, 'tree', 10, 2.4, 130, false, resOcc);
    }
    populateScaledNeutralExpansions(world, mapType, bases, cb, resOcc, hash);
    populateWaterFish(world, Math.round(18 * Math.sqrt(areaScale)), Math.round(16 * Math.sqrt(areaScale)), resOcc);
    placeNeutralTradeBuoy(world, cb, centerX, centerY);
    placeNeutralTradeBuoy(world, cb, centerX + w * 0.08, centerY + h * 0.08);
    placeNeutralTradeBuoy(world, cb, centerX - w * 0.08, centerY - h * 0.08);
  } else if (mapType === 'twin_fords') {
    for (const a of bases) {
      populateBaseStartingResources(world, a, mapType, resOcc);
      cb.spawnWildlife(
        world,
        'stag',
        NEUTRAL_FACTION,
        a.cx + a.inwardX * 5.0 - a.inwardY * 4.5,
        a.cy + a.inwardY * 5.0 + a.inwardX * 4.5,
      );
    }
    if (n === 2) {
      const i1x = Math.round(w * 0.32);
      const i1y = Math.round(h * 0.32);
      const i2x = Math.round(w * 0.68);
      const i2y = Math.round(h * 0.68);
      addClusterAt(world, i1x, i1y, 'gold', 4, 1.4, 900, false, resOcc);
      addClusterAt(world, i2x, i2y, 'gold', 4, 1.4, 900, false, resOcc);
      addClusterAt(world, i1x - 1, i1y + 2, 'stone', 3, 1.3, 700, false, resOcc);
      addClusterAt(world, i2x + 1, i2y - 2, 'stone', 3, 1.3, 700, false, resOcc);
    } else {
      addClusterAt(world, centerX - 1.5, centerY - 1.5, 'gold', 6, 1.8, 950, false, resOcc);
      addClusterAt(world, centerX + 2, centerY + 2, 'stone', 5, 1.6, 750, false, resOcc);
      for (let i = 0; i < bases.length; i++) {
        const a = bases[i];
        const next = bases[(i + 1) % bases.length];
        addClusterAt(world, (a.cx + next.cx) * 0.5, (a.cy + next.cy) * 0.5, 'tree', 12, 2.5, 130, false, resOcc);
      }
    }
    populateScaledNeutralExpansions(world, mapType, bases, cb, resOcc, hash);
    populateWaterFish(world, Math.round(16 * Math.sqrt(areaScale)), Math.round(12 * Math.sqrt(areaScale)), resOcc);
    placeNeutralTradeBuoy(world, cb, Math.round(w * 0.12), Math.round(h * 0.12));
    placeNeutralTradeBuoy(world, cb, Math.round(w * 0.88), Math.round(h * 0.88));
  } else if (mapType === 'archipelago_isles') {
    for (const a of bases) {
      populateBaseStartingResources(world, a, mapType, resOcc);
      cb.spawnWildlife(
        world,
        'stag',
        NEUTRAL_FACTION,
        a.cx + a.inwardX * 3.8 + a.inwardY * 3.2,
        a.cy + a.inwardY * 3.8 - a.inwardX * 3.2,
      );
    }
    if (n === 2) {
      const m1x = Math.round(w * 0.3);
      const m1y = Math.round(h * 0.3);
      const m2x = Math.round(w * 0.7);
      const m2y = Math.round(h * 0.7);
      addClusterAt(world, m1x, m1y, 'gold', 5, 1.6, 950, false, resOcc);
      addClusterAt(world, m2x, m2y, 'gold', 5, 1.6, 950, false, resOcc);
      addClusterAt(world, m1x - 2, m1y + 2, 'stone', 4, 1.4, 750, false, resOcc);
      addClusterAt(world, m2x + 2, m2y - 2, 'stone', 4, 1.4, 750, false, resOcc);
      if (areaScale >= 1.5) {
        addClusterAt(world, centerX - 1.5, centerY - 1.5, 'gold', 5, 1.8, 1000, false, resOcc);
        addClusterAt(world, centerX + 2, centerY + 2, 'stone', 4, 1.6, 800, false, resOcc);
      }
    } else {
      addClusterAt(world, centerX - 1.5, centerY - 1.5, 'gold', 6, 1.8, 1000, false, resOcc);
      addClusterAt(world, centerX + 2, centerY + 2, 'stone', 5, 1.6, 800, false, resOcc);
      addClusterAt(world, centerX - 2, centerY + 2, 'tree', 8, 1.8, 150, false, resOcc);
    }
    populateScaledNeutralExpansions(world, mapType, bases, cb, resOcc, hash);
    populateWaterFish(world, Math.round(22 * Math.sqrt(areaScale)), Math.round(20 * Math.sqrt(areaScale)), resOcc);
    placeNeutralTradeBuoy(world, cb, Math.round(w * 0.12), Math.round(h * 0.12));
    placeNeutralTradeBuoy(world, cb, Math.round(w * 0.87), Math.round(h * 0.87));
    placeNeutralTradeBuoy(world, cb, w * 0.5, h * 0.22);
  } else {
    // Highland Steppe
    for (const a of bases) {
      populateBaseStartingResources(world, a, mapType, resOcc);
      cb.spawnWildlife(
        world,
        'stag',
        NEUTRAL_FACTION,
        a.cx + a.inwardX * 8.5,
        a.cy + a.inwardY * 8.5,
      );
      cb.spawnWildlife(
        world,
        'stag',
        NEUTRAL_FACTION,
        a.cx + a.inwardX * 9.5 - a.inwardY * 2.5,
        a.cy + a.inwardY * 9.5 + a.inwardX * 2.5,
      );
    }
    for (let i = 0; i < bases.length; i++) {
      const a = bases[i];
      const next = bases[(i + 1) % bases.length];
      const mx = (a.cx + next.cx) * 0.5;
      const my = (a.cy + next.cy) * 0.5;
      addClusterAt(world, mx, my, 'tree', 14, 2.9, 130, false, resOcc);
      addClusterAt(
        world,
        (mx + centerX) * 0.5,
        (my + centerY) * 0.5,
        i % 2 === 0 ? 'gold' : 'stone',
        4,
        1.5,
        750,
        false,
        resOcc,
      );
    }
    addClusterAt(world, centerX - 2, centerY + 2, 'gold', 6, 1.8, 900, false, resOcc);
    addClusterAt(world, centerX + 2.5, centerY - 2.5, 'stone', 5, 1.6, 700, false, resOcc);
    populateScaledNeutralExpansions(world, mapType, bases, cb, resOcc, hash);
  }

  // ==========================================================================
  // 4. NEUTRAL OVERLAND WAYPOSTS & 5 GOLDEN CROWNSTONES SPREAD ACROSS W×H
  // ==========================================================================
  if (mapType === 'archipelago_isles' && n === 2) {
    placeNeutralOverlandWaypost(world, cb, Math.round(w * 0.3), Math.round(h * 0.3));
    placeNeutralOverlandWaypost(world, cb, Math.round(w * 0.7) - 2, Math.round(h * 0.7) - 2);
  } else if (mapType === 'archipelago_isles') {
    placeNeutralOverlandWaypost(world, cb, centerX, centerY);
  } else {
    placeNeutralOverlandWaypost(world, cb, w * 0.14, h * 0.14);
    placeNeutralOverlandWaypost(world, cb, w * 0.84, h * 0.84);
  }

  // Spread the 5 Golden Crownstones across the full scaled map so Crownstone Victory stays consistent
  const crownMinSpacing = Math.max(6, Math.min(28, minDim * 0.14));
  const crownTargets: Array<[number, number]> = [
    [centerX, centerY],
    [w * 0.25, h * 0.25],
    [w * 0.75, h * 0.75],
    [w * 0.25, h * 0.75],
    [w * 0.75, h * 0.25],
  ];
  for (const [cx, cy] of crownTargets) {
    if (world.crownstones.length >= 5) break;
    placeGoldenCrownstone(world, cx, cy, crownMinSpacing);
  }
  const fallbackSpots: Array<[number, number]> = [
    ...bases.map((a): [number, number] => [
      centerX + (a.cx - centerX) * 0.5,
      centerY + (a.cy - centerY) * 0.5,
    ]),
    ...bases.map((a): [number, number] => [a.cx + a.inwardX * 5, a.cy + a.inwardY * 5]),
  ];
  for (const [fx, fy] of fallbackSpots) {
    if (world.crownstones.length >= 5) break;
    placeGoldenCrownstone(world, fx, fy, 3);
  }

  // Spawn 2 high-food (~340 Food) Highland Boars (wild_boar) safely on dry grass ~10-14 tiles from each Keep Hall!
  for (const a of bases) {
    const isTight = mapType === 'archipelago_isles' || mapType === 'walled_courtyard';
    const boarDist1 = isTight ? 7.8 : 11.4;
    const boarDist2 = isTight ? 8.8 : 12.8;
    const tanX = -a.inwardY;
    const tanY = a.inwardX;
    const candidates: Array<[number, number]> = [
      [
        a.cx + a.inwardX * (boarDist1 * 0.78) + tanX * (boarDist1 * 0.62),
        a.cy + a.inwardY * (boarDist1 * 0.78) + tanY * (boarDist1 * 0.62),
      ],
      [
        a.cx + a.inwardX * (boarDist2 * 0.55) - tanX * (boarDist2 * 0.84),
        a.cy + a.inwardY * (boarDist2 * 0.55) - tanY * (boarDist2 * 0.84),
      ],
    ];
    for (const [bx, by] of candidates) {
      const clampedX = Math.max(4, Math.min(w - 5, bx));
      const clampedY = Math.max(4, Math.min(h - 5, by));
      cb.spawnWildlife(world, 'wild_boar', NEUTRAL_FACTION, clampedX, clampedY);
    }
  }

  // Strict post-spawn validation: zero land wildlife on water/shallows/sand/forest/buildings
  validateMapWildlife(world);

  const playerBase = bases.find((b) => b.factionId === 0) ?? bases[0];
  return {bases, playerBase};
}

function isStrictGrassWildlifeTile(world: WorldState, tx: number, ty: number): boolean {
  const w = world.mapWidth;
  const h = world.mapHeight;
  if (tx < 2 || ty < 2 || tx >= w - 2 || ty >= h - 2) return false;
  const idx = ty * w + tx;
  if (world.terrain[idx] !== G) return false;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const nc = world.terrain[(ty + oy) * w + (tx + ox)];
      if (isWaterCode(nc)) return false;
    }
  }
  const gx = tx + 0.5;
  const gy = ty + 0.5;
  for (let i = 0; i < world.buildings.length; i++) {
    const b = world.buildings[i];
    if (
      gx >= b.tx - 0.65 &&
      gx <= b.tx + b.size + 0.65 &&
      gy >= b.ty - 0.65 &&
      gy <= b.ty + b.size + 0.65
    ) {
      return false;
    }
  }
  for (let i = 0; i < world.resources.length; i++) {
    const r = world.resources[i];
    if (Math.hypot(r.gx - gx, r.gy - gy) < 1.15) return false;
  }
  return true;
}

function validateMapWildlife(world: WorldState): void {
  for (let i = world.wildlife.length - 1; i >= 0; i--) {
    const wl = world.wildlife[i];
    const tx = Math.floor(wl.gx);
    const ty = Math.floor(wl.gy);
    if (isStrictGrassWildlifeTile(world, tx, ty)) continue;

    let relocated = false;
    for (let rad = 1; rad <= 14 && !relocated; rad++) {
      for (let oy = -rad; oy <= rad && !relocated; oy++) {
        for (let ox = -rad; ox <= rad && !relocated; ox++) {
          if (Math.abs(ox) !== rad && Math.abs(oy) !== rad) continue;
          const nx = tx + ox;
          const ny = ty + oy;
          if (isStrictGrassWildlifeTile(world, nx, ny)) {
            wl.gx = nx + 0.5;
            wl.gy = ny + 0.5;
            wl.targetGx = wl.gx;
            wl.targetGy = wl.gy;
            relocated = true;
          }
        }
      }
    }
    if (!relocated) {
      world.wildlife.splice(i, 1);
    }
  }
}
