import {
  BUILDING_DEFS,
  BuildingTypeId,
  EraIndex,
  getConfig,
  MAP_DEFS,
  TechId,
  UNIT_DEFS,
  UnitTypeId,
} from './constants';
import {
  addTeamMessage,
  assignLandTradeRoute,
  assignMerchantTradeRoute,
  canAdvanceEra,
  canAfford,
  canPlaceBuilding,
  eliminateFaction,
  findNearestPassableTile,
  findPath,
  getCitadelUniqueUnit,
  getEffectiveBuildingCost,
  getEffectiveCroplandCapacity,
  getFaction,
  getSovereignLocation,
  getTransportCapacity,
  isAllied,
  isCrownGuardActive,
  isHostile,
  isInfiniteResources,
  issueSmartCommand,
  isTreatyActive,
  queueEraAdvance,
  queueTech,
  queueUnit,
  startBuildOrder,
  ungarrisonBuilding,
  ungarrisonSettlersFromBuilding,
  simRandom,
} from './gameEngine';
import {
  BuildingEntity,
  FactionId,
  PLAYER_FACTION,
  ResourceNode,
  ResourceType,
  UnitEntity,
  WildlifeEntity,
  WorldState,
} from './gameTypes';
import {DMath} from './detMath';

// Same maths on every browser (see detMath.ts).
const Math = DMath;

const CORRIDOR_BUILDINGS = new Set<BuildingTypeId>([
  'keepHall',
  'garrisonHall',
  'paddock',
  'fletcherYard',
  'fortressGate',
  'artificerYard',
  'citadel',
]);

function hasCorridorClearance(
  world: WorldState,
  fid: FactionId,
  type: BuildingTypeId,
  tx: number,
  ty: number,
  minGap: number,
): boolean {
  if (minGap <= 0) return true;
  if (
    type === 'timberFence' ||
    type === 'fortressWall' ||
    type === 'fortressGate' ||
    type === 'cropland' ||
    type === 'fishWeir'
  ) {
    return true;
  }
  const size = BUILDING_DEFS[type].size;
  const selfNeedsCorridor = CORRIDOR_BUILDINGS.has(type);

  for (const eb of world.buildings) {
    if (eb.faction !== fid) continue;
    const ebDef = BUILDING_DEFS[eb.type];
    if (ebDef.isWalkable) continue;
    const otherNeedsCorridor = CORRIDOR_BUILDINGS.has(eb.type);
    if (!selfNeedsCorridor && !otherNeedsCorridor) continue;

    // Chebyshev footprint gap: requires at least `minGap` clear tiles between bounding boxes
    const gapX = Math.max(eb.tx - (tx + size), tx - (eb.tx + eb.size));
    const gapY = Math.max(eb.ty - (ty + size), ty - (eb.ty + eb.size));
    if (Math.max(gapX, gapY) < minGap) {
      return false;
    }
  }
  return true;
}

function findAiBuildSpot(
  world: WorldState,
  fid: FactionId,
  anchorX: number,
  anchorY: number,
  type: BuildingTypeId,
  customMinRad?: number,
  customMaxRad?: number,
): {tx: number; ty: number} | null {
  const maxDim = Math.max(world.mapWidth, world.mapHeight);
  const wharfMaxRad = Math.min(54, Math.max(28, Math.round(maxDim * 0.22)));
  const minRad = customMinRad ?? 3;
  const maxRad = customMaxRad ?? (type === 'timberWharf' ? wharfMaxRad : 18);
  const steps = type === 'timberWharf' ? 36 : 20;

  // Pass 1: Strict 2-tile clear corridor around Keep Hall, Garrison Hall, Paddock, Fletcher Yard & Fortress Gates
  // Pass 2: Graceful 1-tile fallback on tight islands
  // Pass 3: Unconstrained fallback so AI never stalls on tiny maps
  const gaps = type === 'timberWharf' || type === 'cropland' ? [1, 0] : [2, 1, 0];
  for (const minGap of gaps) {
    for (let rad = minRad; rad <= maxRad; rad++) {
      for (let step = 0; step < steps; step++) {
        const ang = (step / steps) * Math.PI * 2 + rad * 0.31;
        const tx = Math.round(anchorX + Math.cos(ang) * rad);
        const ty = Math.round(anchorY + Math.sin(ang) * rad);
        if (!canPlaceBuilding(world, type, tx, ty)) continue;
        if (!hasCorridorClearance(world, fid, type, tx, ty, minGap)) continue;
        return {tx, ty};
      }
    }
  }
  return null;
}

/**
 * Allied AI factions avoid harvesting trees, gold, stone, or berries within 12 tiles
 * of the human player's starting Keep Hall so allies never steal home resources!
 */
function isInPlayerHomeSanctuary(
  world: WorldState,
  fid: FactionId,
  gx: number,
  gy: number,
): boolean {
  for (const h of world.factions) {
    if (!h.isHuman || h.id === fid || !isAllied(world, fid, h.id)) continue;
    if (Math.hypot(gx - h.baseGx, gy - h.baseGy) < 12.0) return true;
  }
  return false;
}

function findAiSafeResource(
  world: WorldState,
  fid: FactionId,
  gx: number,
  gy: number,
  resourceType: ResourceType,
  preferredKind?: ResourceNode['kind'],
  maxRadius = 38,
): ResourceNode | null {
  let bestSame: ResourceNode | null = null;
  let bestSameD = maxRadius;
  let bestAny: ResourceNode | null = null;
  let bestAnyD = maxRadius;
  let fallback: ResourceNode | null = null;
  let fallbackD = maxRadius;

  for (const r of world.resources) {
    if (r.amount <= 0) continue;
    if (r.kind === 'deepFish') continue;
    if (r.resourceType !== resourceType) continue;
    const d = Math.hypot(r.gx - gx, r.gy - gy);
    if (d >= maxRadius) continue;

    if (isInPlayerHomeSanctuary(world, fid, r.gx, r.gy)) {
      if (d < fallbackD) {
        fallbackD = d;
        fallback = r;
      }
      continue;
    }

    if (preferredKind && r.kind === preferredKind && d < bestSameD) {
      bestSameD = d;
      bestSame = r;
    }
    if (d < bestAnyD) {
      bestAnyD = d;
      bestAny = r;
    }
  }
  return bestSame ?? bestAny ?? fallback;
}

function findAiSafeWildlife(
  world: WorldState,
  fid: FactionId,
  gx: number,
  gy: number,
  maxRadius = 18,
): WildlifeEntity | null {
  let best: WildlifeEntity | null = null;
  let bestScore = Infinity;
  for (const a of world.wildlife) {
    if (a.foodAmount <= 0) continue;
    const d = Math.hypot(a.gx - gx, a.gy - gy);
    if (d > maxRadius) continue;
    if (isInPlayerHomeSanctuary(world, fid, a.gx, a.gy)) continue;
    // Strongly prefer Highland Rams & nearby carcasses; hunt live Highland Boars once Rams are gathered
    const bonus =
      (a.kind === 'ram' ? -5 : 0) +
      (!a.alive ? -4 : a.kind === 'wild_boar' ? 2.5 : 0) +
      (a.ownerFaction === fid ? -2 : 0);
    if (d + bonus < bestScore) {
      bestScore = d + bonus;
      best = a;
    }
  }
  return best;
}

function getSettlerAssignedResource(world: WorldState, u: UnitEntity): ResourceType | null {
  if (u.order.type === 'gatherCropland' || u.order.type === 'gatherWildlife') return 'food';
  if (u.order.type === 'gatherNode') {
    const node = world.resources.find((r) => r.id === u.order.targetId);
    return node?.resourceType ?? u.lastGatherResourceType ?? null;
  }
  if (u.order.type === 'returnResource') {
    return u.carryType ?? u.lastGatherResourceType ?? null;
  }
  return null;
}

function chooseNeededResourceByEraRatio(
  world: WorldState,
  fid: FactionId,
  aiWorkers: UnitEntity[],
): ResourceType {
  const f = getFaction(world, fid);
  if (!f) return 'food';

  const isTotalWar = world.gameMode === 'total_war' || isInfiniteResources(world);
  // Target Era-based resource ratios
  let wFood = 0.55;
  let wWood = 0.45;
  let wGold = 0.0;
  let wStone = 0.0;

  if (isTotalWar) {
    wFood = 0.35;
    wWood = 0.35;
    wGold = 0.2;
    wStone = 0.1;
  } else if (f.era === 0) {
    // Settlement Era: ~55% Food, ~45% Wood
    wFood = 0.55;
    wWood = 0.45;
    wGold = 0.0;
    wStone = 0.0;
  } else if (f.era === 1) {
    // Frontier Era: ~40% Food, ~35% Wood, ~20% Gold, ~5% Stone
    wFood = 0.4;
    wWood = 0.35;
    wGold = 0.2;
    wStone = 0.05;
  } else {
    // Bastion / Sovereign Era: ~35% Food, ~30% Wood, ~25% Gold, ~10% Stone
    wFood = 0.35;
    wWood = 0.3;
    wGold = 0.25;
    wStone = 0.1;
  }

  // Dynamic adaptation if a needed resource drops critically low
  if (!isTotalWar) {
    if (f.resources.food < 120) wFood += 0.26;
    if (f.resources.wood < 120) wWood += 0.24;
    if (f.era >= 1 && f.resources.gold < 100) wGold += 0.22;
    if (f.era >= 2 && f.resources.stone < 125) wStone += 0.15;
  }

  const totalWeight = Math.max(0.01, wFood + wWood + wGold + wStone);
  const targets: Record<ResourceType, number> = {
    food: wFood / totalWeight,
    wood: wWood / totalWeight,
    gold: wGold / totalWeight,
    stone: wStone / totalWeight,
  };

  const counts: Record<ResourceType, number> = {food: 0, wood: 0, gold: 0, stone: 0};
  let totalGatherers = 0;
  for (const w of aiWorkers) {
    const res = getSettlerAssignedResource(world, w);
    if (res) {
      counts[res]++;
      totalGatherers++;
    }
  }
  const denom = Math.max(1, totalGatherers + 1);

  let bestRes: ResourceType = 'food';
  let bestDeficit = -Infinity;
  const order: ResourceType[] = ['food', 'wood', 'gold', 'stone'];
  for (const res of order) {
    if (targets[res] <= 0) continue;
    const deficit = targets[res] - counts[res] / denom;
    if (deficit > bestDeficit) {
      bestDeficit = deficit;
      bestRes = res;
    }
  }
  return bestRes;
}

function assignSettlerToResource(
  world: WorldState,
  fid: FactionId,
  w: UnitEntity,
  wantRes: ResourceType,
  baseGx: number,
  baseGy: number,
): boolean {
  if (wantRes === 'food') {
    // Prioritize Highland Rams & Wildlife first, then Berry Thickets & Shore Fish, then Croplands!
    const ramOrWild = findAiSafeWildlife(world, fid, baseGx, baseGy, 16);
    if (ramOrWild) {
      w.order = {type: 'gatherWildlife', targetId: ramOrWild.id, gx: ramOrWild.gx, gy: ramOrWild.gy};
      w.currentOrder = 'GATHER';
      w.lastGatherTargetId = ramOrWild.id;
      w.lastGatherKind = 'wildlife';
      w.lastGatherResourceType = 'food';
      w.path = findPath(world, w.gx, w.gy, ramOrWild.gx, ramOrWild.gy, fid, 'land');
      return true;
    }
    const berry = findAiSafeResource(world, fid, baseGx, baseGy, 'food', 'berry', 26);
    if (berry) {
      w.order = {type: 'gatherNode', targetId: berry.id, gx: berry.gx, gy: berry.gy};
      w.currentOrder = 'GATHER';
      w.lastGatherTargetId = berry.id;
      w.lastGatherKind = 'node';
      w.lastGatherResourceType = 'food';
      w.lastGatherNodeKind = berry.kind;
      w.path = findPath(world, w.gx, w.gy, berry.gx, berry.gy, fid, 'land');
      return true;
    }
    const shoreFish = findAiSafeResource(world, fid, baseGx, baseGy, 'food', 'shoreFish', 24);
    if (shoreFish) {
      const landPt =
        findNearestPassableTile(world, shoreFish.gx, shoreFish.gy, fid, 'land', 3) ?? {
          gx: shoreFish.gx,
          gy: shoreFish.gy,
        };
      w.order = {type: 'gatherNode', targetId: shoreFish.id, gx: shoreFish.gx, gy: shoreFish.gy};
      w.currentOrder = 'GATHER';
      w.lastGatherTargetId = shoreFish.id;
      w.lastGatherKind = 'node';
      w.lastGatherResourceType = 'food';
      w.lastGatherNodeKind = shoreFish.kind;
      w.path = findPath(world, w.gx, w.gy, landPt.gx, landPt.gy, fid, 'land');
      return true;
    }
    const crop = world.buildings.find(
      (b) => b.faction === fid && b.type === 'cropland' && b.built && (b.foodLeft ?? 0) > 0,
    );
    if (crop) {
      const cx = crop.tx + crop.size * 0.5;
      const cy = crop.ty + crop.size * 0.5;
      w.order = {type: 'gatherCropland', targetId: crop.id, gx: cx, gy: cy};
      w.currentOrder = 'GATHER';
      w.lastGatherTargetId = crop.id;
      w.lastGatherKind = 'cropland';
      w.lastGatherResourceType = 'food';
      w.path = findPath(world, w.gx, w.gy, cx, cy, fid, 'land');
      return true;
    }
  }

  const expandScan = Math.max(46, Math.round(Math.hypot(world.mapWidth, world.mapHeight) * 0.35));
  const node = findAiSafeResource(world, fid, baseGx, baseGy, wantRes, undefined, expandScan);
  if (node) {
    w.order = {type: 'gatherNode', targetId: node.id, gx: node.gx, gy: node.gy};
    w.currentOrder = 'GATHER';
    w.lastGatherTargetId = node.id;
    w.lastGatherKind = 'node';
    w.lastGatherResourceType = node.resourceType;
    w.lastGatherNodeKind = node.kind;
    w.path = findPath(world, w.gx, w.gy, node.gx, node.gy, fid, 'land');
    return true;
  }

  // Fallback to wood or food if gold/stone depleted locally
  const fallbackRes: ResourceType = wantRes === 'wood' ? 'food' : 'wood';
  const fbNode = findAiSafeResource(world, fid, baseGx, baseGy, fallbackRes, undefined, expandScan + 12);
  if (fbNode) {
    w.order = {type: 'gatherNode', targetId: fbNode.id, gx: fbNode.gx, gy: fbNode.gy};
    w.currentOrder = 'GATHER';
    w.lastGatherTargetId = fbNode.id;
    w.lastGatherKind = 'node';
    w.lastGatherResourceType = fbNode.resourceType;
    w.lastGatherNodeKind = fbNode.kind;
    w.path = findPath(world, w.gx, w.gy, fbNode.gx, fbNode.gy, fid, 'land');
    return true;
  }
  return false;
}

// ============================================================================
// PILLAR 1A: 3-SECOND ZERO-IDLE ECONOMIC WATCHDOG & SMART DROP-OFFS
// ============================================================================

export function runAiEcoWatchdog(world: WorldState, fid: FactionId): void {
  const f = getFaction(world, fid);
  if (!f || f.isHuman || f.eliminated || f.resigned) return;

  const aiKeep = world.buildings.find(
    (b) => b.faction === fid && b.type === 'keepHall' && b.built,
  );
  const baseGx = aiKeep ? aiKeep.tx + aiKeep.size * 0.5 : f.baseGx;
  const baseGy = aiKeep ? aiKeep.ty + aiKeep.size * 0.5 : f.baseGy;

  const aiWorkers = world.units.filter(
    (u) => u.faction === fid && u.type === 'settler' && !u.dying && !u.garrisonedInId,
  );
  if (aiWorkers.length === 0) return;

  // 1. Auto-reseed any depleted AI Croplands immediately
  for (const b of world.buildings) {
    if (b.faction === fid && b.type === 'cropland' && b.built && (b.foodLeft ?? 0) <= 0) {
      if (isInfiniteResources(world) || f.resources.wood >= 60) {
        if (!isInfiniteResources(world)) f.resources.wood -= 60;
        b.foodLeft = getEffectiveCroplandCapacity(world, fid);
        b.cropAge = 0;
      }
    }
  }

  // 2. Proactive Highland Cottages whenever pop headroom (popCap - popUsed) <= 4
  if (f.popCap - f.popCurrent <= 4 && f.popCap < world.popCapLimit) {
    const pendingCottages = world.buildings.filter(
      (b) => b.faction === fid && b.type === 'cottage' && !b.built,
    ).length;
    if (
      pendingCottages < 2 &&
      (isInfiniteResources(world) || canAfford(f, BUILDING_DEFS.cottage.cost))
    ) {
      const builder =
        aiWorkers.find((w) => w.currentOrder === 'NONE') ??
        aiWorkers.find((w) => w.order.type !== 'build' && w.order.type !== 'repair');
      if (builder) {
        const spot = findAiBuildSpot(world, fid, baseGx, baseGy, 'cottage');
        if (spot) {
          startBuildOrder(world, fid, 'cottage', spot.tx, spot.ty, [builder.id]);
        }
      }
    }
  }

  // 3. Smart Drop-Off Building Placement (> 8 tiles from existing drop-off)
  const dropOffCheckTypes: Array<{res: ResourceType; camp: BuildingTypeId}> = [
    {res: 'wood', camp: 'sawmill'},
    {res: 'gold', camp: 'oreDepot'},
    {res: 'stone', camp: 'oreDepot'},
    {res: 'food', camp: 'granary'},
  ];
  let builtDropOffThisCycle = false;
  for (const item of dropOffCheckTypes) {
    if (builtDropOffThisCycle) break;
    if (item.res === 'gold' && f.era < 1) continue;
    if (item.res === 'stone' && f.era < 1) continue;
    if (!isInfiniteResources(world) && !canAfford(f, BUILDING_DEFS[item.camp].cost)) continue;

    // Look for an active gatherer's node or nearest active patch of this resource
    let targetNode: ResourceNode | null = null;
    for (const w of aiWorkers) {
      if (w.order.type === 'gatherNode' && w.order.targetId) {
        const n = world.resources.find(
          (r) => r.id === w.order.targetId && r.amount > 0 && r.resourceType === item.res,
        );
        if (n && n.kind !== 'deepFish') {
          targetNode = n;
          break;
        }
      }
    }
    if (!targetNode && (item.res === 'wood' || item.res === 'gold' || item.res === 'stone')) {
      targetNode = findAiSafeResource(world, fid, baseGx, baseGy, item.res, undefined, 28);
    }
    if (!targetNode) continue;

    // Check distance to nearest friendly built OR under-construction drop-off accepting `item.res`
    let nearestDropD = Infinity;
    for (const b of world.buildings) {
      if (b.faction !== fid) continue;
      if (BUILDING_DEFS[b.type].dropOffFor?.includes(item.res)) {
        const d = Math.hypot(
          b.tx + b.size * 0.5 - targetNode.gx,
          b.ty + b.size * 0.5 - targetNode.gy,
        );
        if (d < nearestDropD) nearestDropD = d;
      }
    }

    if (nearestDropD > 8.0) {
      // Pick closest available settler to build a fresh Sawmill / Ore Depot / Granary right beside the patch
      const builder = aiWorkers
        .filter((w) => w.order.type !== 'build' && w.order.type !== 'repair')
        .sort(
          (a, b) =>
            Math.hypot(a.gx - targetNode!.gx, a.gy - targetNode!.gy) -
            Math.hypot(b.gx - targetNode!.gx, b.gy - targetNode!.gy),
        )[0];
      if (builder) {
        const spot = findAiBuildSpot(world, fid, targetNode.gx, targetNode.gy, item.camp, 1, 5);
        if (spot) {
          startBuildOrder(world, fid, item.camp, spot.tx, spot.ty, [builder.id]);
          builtDropOffThisCycle = true;
        }
      }
    }
  }

  // 4. Zero-Idle Watchdog: immediately assign EVERY Settler with currentOrder === 'NONE'
  const unfinishedBld = world.buildings.find((b) => b.faction === fid && !b.built);
  const damagedCore = world.buildings.find(
    (b) =>
      b.faction === fid &&
      b.built &&
      (b.type === 'keepHall' || b.type === 'citadel') &&
      b.hp < b.maxHp * 0.9,
  );

  for (const w of aiWorkers) {
    if (w.currentOrder !== 'NONE' && w.order.type !== 'idle') continue;
    if (unfinishedBld) {
      const cx = unfinishedBld.tx + unfinishedBld.size * 0.5;
      const cy = unfinishedBld.ty + unfinishedBld.size * 0.5;
      w.order = {type: 'build', targetId: unfinishedBld.id, gx: cx, gy: cy};
      w.currentOrder = 'BUILD';
      w.path = findPath(world, w.gx, w.gy, cx, cy, fid, 'land');
      continue;
    }
    if (damagedCore) {
      const cx = damagedCore.tx + damagedCore.size * 0.5;
      const cy = damagedCore.ty + damagedCore.size * 0.5;
      w.order = {type: 'repair', targetId: damagedCore.id, gx: cx, gy: cy};
      w.currentOrder = 'REPAIR';
      w.path = findPath(world, w.gx, w.gy, cx, cy, fid, 'land');
      continue;
    }
    const wantRes = chooseNeededResourceByEraRatio(world, fid, aiWorkers);
    assignSettlerToResource(world, fid, w, wantRes, baseGx, baseGy);
  }
}

// ============================================================================
// PILLAR 1B: SETTLER RAID SURVIVAL (GARRISON & 6-SECOND AUTO-RETURN)
// ============================================================================

export function runAiRaidSurvival(world: WorldState, fid: FactionId, dt: number): void {
  const f = getFaction(world, fid);
  if (!f || f.isHuman || f.eliminated || f.resigned || isTreatyActive(world)) return;

  const shelters = world.buildings.filter(
    (b) =>
      b.faction === fid &&
      b.built &&
      (b.type === 'keepHall' || b.type === 'citadel' || b.type === 'stoneSpire'),
  );
  const openWorkers = world.units.filter(
    (u) => u.faction === fid && u.type === 'settler' && !u.dying && !u.garrisonedInId,
  );
  const hostileCombat = world.units.filter(
    (u) =>
      isHostile(world, u.faction, fid) &&
      !u.dying &&
      !u.garrisonedInId &&
      u.type !== 'settler' &&
      u.type !== 'highSovereign' &&
      !UNIT_DEFS[u.type].isLandCivilian &&
      !UNIT_DEFS[u.type].isNavalCivilian,
  );

  // 1. Check threatened Settlers and garrison (or flee behind military!)
  let anyThreatActive = false;
  if (hostileCombat.length > 0 && openWorkers.length > 0) {
    const friendlyMil = world.units.filter(
      (u) =>
        u.faction === fid &&
        !u.dying &&
        !u.garrisonedInId &&
        u.type !== 'settler' &&
        u.type !== 'highSovereign' &&
        UNIT_DEFS[u.type].domain === 'land',
    );
    const reservedCount = new Map<string, number>();

    for (const w of openWorkers) {
      if (w.order.type === 'garrisonBuilding') continue;
      let nearestFoe: UnitEntity | null = null;
      let nearestD = w.hitFlashTimer > 0 || w.hp < w.maxHp ? 10.0 : 7.5;
      for (const foe of hostileCombat) {
        const d = Math.hypot(foe.gx - w.gx, foe.gy - w.gy);
        if (d < nearestD) {
          nearestD = d;
          nearestFoe = foe;
        }
      }
      if (!nearestFoe) continue;
      anyThreatActive = true;

      // Nearest friendly Keep Hall, Citadel, or Stone Spire with open garrison slots
      const shelter = shelters
        .filter((b) => {
          const cap = BUILDING_DEFS[b.type].garrisonCap ?? 0;
          const used = b.garrisonedUnitIds.length + (reservedCount.get(b.id) ?? 0);
          if (used >= cap) return false;
          return Math.hypot(b.tx + b.size * 0.5 - w.gx, b.ty + b.size * 0.5 - w.gy) <= 16;
        })
        .sort(
          (a, b) =>
            Math.hypot(a.tx + a.size * 0.5 - w.gx, a.ty + a.size * 0.5 - w.gy) -
            Math.hypot(b.tx + b.size * 0.5 - w.gx, b.ty + b.size * 0.5 - w.gy),
        )[0];

      if (shelter) {
        const cx = shelter.tx + shelter.size * 0.5;
        const cy = shelter.ty + shelter.size * 0.5;
        w.order = {type: 'garrisonBuilding', targetId: shelter.id, gx: cx, gy: cy};
        w.currentOrder = 'GARRISON';
        w.path = findPath(world, w.gx, w.gy, cx, cy, fid, 'land');
        reservedCount.set(shelter.id, (reservedCount.get(shelter.id) ?? 0) + 1);
        f.aiSettlersGarrisonedForRaid = true;
        f.aiRaidClearTimer = 0;
      } else {
        // No shelter within reach: flee behind friendly military or away from attacker!
        const awayX = w.gx - nearestFoe.gx;
        const awayY = w.gy - nearestFoe.gy;
        const len = Math.max(0.1, Math.hypot(awayX, awayY));
        let fleeX = Math.max(2, Math.min(world.mapWidth - 3, w.gx + (awayX / len) * 7.5));
        let fleeY = Math.max(2, Math.min(world.mapHeight - 3, w.gy + (awayY / len) * 7.5));
        if (friendlyMil.length > 0) {
          const guard = friendlyMil.sort(
            (a, b) => Math.hypot(a.gx - w.gx, a.gy - w.gy) - Math.hypot(b.gx - w.gx, b.gy - w.gy),
          )[0];
          fleeX = Math.max(2, Math.min(world.mapWidth - 3, guard.gx + (awayX / len) * 2.5));
          fleeY = Math.max(2, Math.min(world.mapHeight - 3, guard.gy + (awayY / len) * 2.5));
        }
        const safePt = findNearestPassableTile(world, fleeX, fleeY, fid, 'land', 5);
        if (safePt) {
          w.order = {type: 'move', gx: safePt.gx, gy: safePt.gy};
          w.currentOrder = 'MOVE';
          w.path = findPath(world, w.gx, w.gy, safePt.gx, safePt.gy, fid, 'land');
        }
      }
    }
  }

  // 2. Check shelters holding garrisoned AI Settlers -> auto-ungarrison 6 seconds after nearby threats clear!
  const sheltersWithSettlers = shelters.filter((b) =>
    b.garrisonedUnitIds.some((uid) =>
      world.units.some((u) => u.id === uid && u.type === 'settler' && !u.dying),
    ),
  );
  if (sheltersWithSettlers.length === 0) {
    f.aiSettlersGarrisonedForRaid = false;
    f.aiRaidClearTimer = 0;
    return;
  }

  let hostileNearShelters = anyThreatActive;
  if (!hostileNearShelters) {
    for (const sBld of sheltersWithSettlers) {
      const sx = sBld.tx + sBld.size * 0.5;
      const sy = sBld.ty + sBld.size * 0.5;
      if (hostileCombat.some((foe) => Math.hypot(foe.gx - sx, foe.gy - sy) < 12.0)) {
        hostileNearShelters = true;
        break;
      }
    }
  }

  if (hostileNearShelters) {
    f.aiRaidClearTimer = 0;
  } else {
    f.aiRaidClearTimer += dt;
    if (f.aiRaidClearTimer >= 6.0) {
      f.aiRaidClearTimer = 0;
      f.aiSettlersGarrisonedForRaid = false;
      const baseKeep = shelters.find((b) => b.type === 'keepHall') ?? shelters[0];
      const baseGx = baseKeep ? baseKeep.tx + baseKeep.size * 0.5 : f.baseGx;
      const baseGy = baseKeep ? baseKeep.ty + baseKeep.size * 0.5 : f.baseGy;
      const allWorkers = world.units.filter(
        (u) => u.faction === fid && u.type === 'settler' && !u.dying,
      );
      for (const sBld of sheltersWithSettlers) {
        const released = ungarrisonSettlersFromBuilding(world, sBld);
        for (const w of released) {
          if (w.order.type === 'idle' || w.currentOrder === 'NONE') {
            const wantRes = chooseNeededResourceByEraRatio(world, fid, allWorkers);
            assignSettlerToResource(world, fid, w, wantRes, baseGx, baseGy);
          }
        }
      }
    }
  }
}

// ============================================================================
// PILLAR 2: 4-STAGE AMPHIBIOUS INVASION STATE MACHINE (ZERO STALLED BARGES)
// ============================================================================

function findStagingBeachNearWharf(
  world: WorldState,
  fid: FactionId,
  wharf: BuildingEntity,
): {landGx: number; landGy: number; waterGx: number; waterGy: number} | null {
  const wx = wharf.tx + wharf.size * 0.5;
  const wy = wharf.ty + wharf.size * 0.5;
  const waterPt = findNearestPassableTile(world, wx, wy, fid, 'naval', 6);
  if (!waterPt) return null;
  const landPt =
    findNearestPassableTile(world, waterPt.gx, waterPt.gy, fid, 'land', 5) ??
    findNearestPassableTile(world, wx, wy, fid, 'land', 6);
  if (!landPt) return null;
  return {
    landGx: landPt.gx,
    landGy: landPt.gy,
    waterGx: waterPt.gx,
    waterGy: waterPt.gy,
  };
}

/**
 * Evaluates candidate enemy shoreline beaches around (targetGx, targetGy),
 * preferring open beaches AWAY from enemy Highland Citadels and Stone Spires
 * and reachable via water A* pathfinding!
 */
function pickSafeEnemyLandingBeach(
  world: WorldState,
  fid: FactionId,
  barge: UnitEntity,
  targetGx: number,
  targetGy: number,
): {beachGx: number; beachGy: number; waterGx: number; waterGy: number} | null {
  const hostileDefenses = world.buildings.filter(
    (b) =>
      isHostile(world, b.faction, fid) &&
      b.built &&
      (b.type === 'citadel' || b.type === 'stoneSpire'),
  );

  let best: {beachGx: number; beachGy: number; waterGx: number; waterGy: number} | null = null;
  let bestScore = -Infinity;

  const scaleRad = Math.max(1, Math.min(2.2, Math.min(world.mapWidth, world.mapHeight) / 128));
  const radii = [
    Math.round(9 * scaleRad),
    Math.round(14 * scaleRad),
    Math.round(20 * scaleRad),
    Math.round(26 * scaleRad),
  ];
  for (const rad of radii) {
    const steps = 16;
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2 + rad * 0.17;
      const cx = Math.max(2, Math.min(world.mapWidth - 3, targetGx + Math.cos(ang) * rad));
      const cy = Math.max(2, Math.min(world.mapHeight - 3, targetGy + Math.sin(ang) * rad));
      const landPt = findNearestPassableTile(world, cx, cy, fid, 'land', 3);
      if (!landPt) continue;
      const waterPt = findNearestPassableTile(world, landPt.gx, landPt.gy, fid, 'naval', 4);
      if (!waterPt) continue;
      if (Math.hypot(landPt.gx - waterPt.gx, landPt.gy - waterPt.gy) > 3.1) continue;

      let defensePenalty = 0;
      for (const dBld of hostileDefenses) {
        const dx = dBld.tx + dBld.size * 0.5 - landPt.gx;
        const dy = dBld.ty + dBld.size * 0.5 - landPt.gy;
        const dd = Math.hypot(dx, dy);
        if (dd < 11.5) {
          defensePenalty += (dBld.type === 'citadel' ? 52 : 28) * (1 - dd / 12.0);
        }
      }

      const distToTarget = Math.hypot(landPt.gx - targetGx, landPt.gy - targetGy);
      const distFromBarge = Math.hypot(waterPt.gx - barge.gx, waterPt.gy - barge.gy);
      const score = 100 - defensePenalty - distToTarget * 1.15 - distFromBarge * 0.18;
      if (score > bestScore) {
        // Verify water A* reachability for top candidate
        const path = findPath(world, barge.gx, barge.gy, waterPt.gx, waterPt.gy, fid, 'naval');
        if (path.length > 0) {
          const end = path[path.length - 1];
          if (Math.hypot(end.gx - waterPt.gx, end.gy - waterPt.gy) <= 6.5) {
            bestScore = score;
            best = {
              beachGx: landPt.gx,
              beachGy: landPt.gy,
              waterGx: waterPt.gx,
              waterGy: waterPt.gy,
            };
          }
        }
      }
    }
  }

  if (best) return best;

  // Fallback near target
  const landFallback = findNearestPassableTile(world, targetGx, targetGy, fid, 'land', 12);
  if (!landFallback) return null;
  const waterFallback = findNearestPassableTile(
    world,
    landFallback.gx,
    landFallback.gy,
    fid,
    'naval',
    7,
  );
  if (!waterFallback) return null;
  return {
    beachGx: landFallback.gx,
    beachGy: landFallback.gy,
    waterGx: waterFallback.gx,
    waterGy: waterFallback.gy,
  };
}

function selectMixedAmphibiousSquad(
  world: WorldState,
  fid: FactionId,
  candidates: UnitEntity[],
  desiredSize: number,
  era: EraIndex,
): UnitEntity[] {
  const siege = candidates.filter((u) => UNIT_DEFS[u.type].category === 'siege');
  const rangedOrCav = candidates.filter(
    (u) => UNIT_DEFS[u.type].category === 'ranged' || UNIT_DEFS[u.type].category === 'cavalry',
  );
  const infantry = candidates.filter((u) => UNIT_DEFS[u.type].category === 'infantry');
  const other = candidates.filter(
    (u) =>
      UNIT_DEFS[u.type].category !== 'siege' &&
      UNIT_DEFS[u.type].category !== 'ranged' &&
      UNIT_DEFS[u.type].category !== 'cavalry' &&
      UNIT_DEFS[u.type].category !== 'infantry',
  );

  const picked: UnitEntity[] = [];
  const used = new Set<string>();
  const takeFrom = (arr: UnitEntity[], limit: number) => {
    for (const u of arr) {
      if (picked.length >= desiredSize || limit <= 0) break;
      if (used.has(u.id)) continue;
      used.add(u.id);
      picked.push(u);
      limit--;
    }
  };

  // Mix 1-2 siege engines in Bastion/Sovereign Era, plus balanced infantry + archers/cavalry
  if (era >= 2) takeFrom(siege, desiredSize >= 8 ? 2 : 1);
  takeFrom(infantry, Math.ceil(desiredSize * 0.45));
  takeFrom(rangedOrCav, Math.ceil(desiredSize * 0.45));
  takeFrom(infantry, desiredSize);
  takeFrom(rangedOrCav, desiredSize);
  takeFrom(siege, desiredSize);
  takeFrom(other, desiredSize);
  return picked;
}

function updateAiAmphibiousMachine(
  world: WorldState,
  fid: FactionId,
  dt: number,
  aiMilitary: UnitEntity[],
  aiWarships: UnitEntity[],
  baseGx: number,
  baseGy: number,
  targetBld: BuildingEntity,
): void {
  const f = getFaction(world, fid);
  if (!f) return;
  const op = f.aiAmphibious;
  const mapDef = MAP_DEFS[world.mapType];
  const diff = f.difficulty;

  const desiredSquad = diff === 'hard' ? 10 : diff === 'moderate' ? 7 : 4;
  const minLaunchSquad = diff === 'hard' ? 6 : diff === 'moderate' ? 5 : 4;
  const desiredBarges = diff === 'easy' ? 1 : 2;
  const desiredEscorts = diff === 'hard' ? 4 : diff === 'moderate' ? 3 : 2;
  const nextCooldown = diff === 'hard' ? 18 : diff === 'moderate' ? 30 : 52;
  const cap = getTransportCapacity(world, fid);

  const aiWharf = world.buildings.find(
    (b) => b.faction === fid && b.type === 'timberWharf' && b.built,
  );
  const allBarges = world.units.filter(
    (u) => u.faction === fid && u.type === 'transportBarge' && !u.dying,
  );

  // On hybrid maps (Inland Sound / Twin Fords), wait until Frontier Era or when player flared/requiresTransport
  if (!mapDef.requiresTransport && f.era < 1 && op.stage === 'IDLE') return;

  op.stageTimer += dt;

  // STAGE 0: IDLE — check readiness and start STAGING
  if (op.stage === 'IDLE') {
    op.cooldown = Math.max(0, op.cooldown - dt);
    if (op.cooldown > 0 || !aiWharf) return;

    const homeTroops = aiMilitary.filter(
      (u) => !u.garrisonedInId && Math.hypot(u.gx - baseGx, u.gy - baseGy) < 28,
    );
    if (homeTroops.length < minLaunchSquad) return;

    const staging = findStagingBeachNearWharf(world, fid, aiWharf);
    if (!staging) return;

    const squad = selectMixedAmphibiousSquad(world, fid, homeTroops, desiredSquad, f.era);
    if (squad.length < minLaunchSquad) return;

    op.stage = 'STAGING';
    op.stageTimer = 0;
    op.stagingGx = staging.landGx;
    op.stagingGy = staging.landGy;
    op.stagingWaterGx = staging.waterGx;
    op.stagingWaterGy = staging.waterGy;
    op.targetFactionId = targetBld.faction;
    op.squadUnitIds = squad.map((u) => u.id);
    op.bargeIds = allBarges.slice(0, desiredBarges).map((b) => b.id);
    op.escortShipIds = [];

    for (const u of squad) {
      u.order = {type: 'move', gx: staging.landGx, gy: staging.landGy};
      u.currentOrder = 'MOVE';
      u.path = findPath(world, u.gx, u.gy, staging.landGx, staging.landGy, fid, 'land');
    }
    return;
  }

  // STAGE 1: STAGING — rally 4-10 land units at coastal staging point & ensure 1-2 Transport Barges
  if (op.stage === 'STAGING') {
    const aliveSquad = op.squadUnitIds
      .map((id) => world.units.find((u) => u.id === id && !u.dying && !u.garrisonedInId))
      .filter((u): u is UnitEntity => Boolean(u));
    op.squadUnitIds = aliveSquad.map((u) => u.id);

    if (aliveSquad.length < 3) {
      op.stage = 'IDLE';
      op.cooldown = 10;
      return;
    }

    // Ensure 1-2 Transport Barges are trained at Timber Wharf
    if (allBarges.length < desiredBarges && aiWharf && aiWharf.queue.length < 3) {
      const queuedBarges = aiWharf.queue.filter((q) => q.id === 'transportBarge').length;
      if (allBarges.length + queuedBarges < desiredBarges) {
        queueUnit(world, aiWharf, 'transportBarge');
      }
    }

    // Keep squad rallying to staging shore
    let nearStageCount = 0;
    for (const u of aliveSquad) {
      const d = Math.hypot(u.gx - op.stagingGx, u.gy - op.stagingGy);
      if (d <= 6.8) {
        nearStageCount++;
      } else if (u.order.type === 'idle' || u.path.length === 0) {
        u.order = {type: 'move', gx: op.stagingGx, gy: op.stagingGy};
        u.currentOrder = 'MOVE';
        u.path = findPath(world, u.gx, u.gy, op.stagingGx, op.stagingGy, fid, 'land');
      }
    }

    // Move available barges to staging water while staging completes
    const activeBarges = allBarges
      .filter((b) => b.order.type !== 'unloadTransport')
      .slice(0, desiredBarges);
    op.bargeIds = activeBarges.map((b) => b.id);
    for (const b of activeBarges) {
      if (Math.hypot(b.gx - op.stagingWaterGx, b.gy - op.stagingWaterGy) > 3.2) {
        b.order = {type: 'move', gx: op.stagingWaterGx, gy: op.stagingWaterGy};
        b.currentOrder = 'MOVE';
        b.path = findPath(world, b.gx, b.gy, op.stagingWaterGx, op.stagingWaterGy, fid, 'naval');
      }
    }

    if (
      activeBarges.length >= 1 &&
      (nearStageCount >= Math.min(4, aliveSquad.length) || op.stageTimer >= 12)
    ) {
      op.stage = 'EMBARKING';
      op.stageTimer = 0;
    } else if (op.stageTimer >= 28) {
      op.stage = 'IDLE';
      op.cooldown = 12;
    }
    return;
  }

  // STAGE 2: EMBARKING — Strict 15-second embark timeout (zero stalled transports!)
  if (op.stage === 'EMBARKING') {
    const barges = (
      op.bargeIds.length > 0
        ? op.bargeIds
            .map((id) => world.units.find((u) => u.id === id && u.type === 'transportBarge' && !u.dying))
            .filter((b): b is UnitEntity => Boolean(b))
        : allBarges.slice(0, desiredBarges)
    );
    if (barges.length === 0) {
      op.stage = 'IDLE';
      op.cooldown = 12;
      return;
    }
    op.bargeIds = barges.map((b) => b.id);

    // Pull barges close to staging shore
    for (const b of barges) {
      if (
        b.order.type !== 'unloadTransport' &&
        Math.hypot(b.gx - op.stagingWaterGx, b.gy - op.stagingWaterGy) > 2.6
      ) {
        b.order = {type: 'move', gx: op.stagingWaterGx, gy: op.stagingWaterGy};
        b.currentOrder = 'MOVE';
        b.path = findPath(world, b.gx, b.gy, op.stagingWaterGx, op.stagingWaterGy, fid, 'naval');
      }
    }

    // Order unembarked staged units to board barges with remaining capacity
    const unembarked = op.squadUnitIds
      .map((id) => world.units.find((u) => u.id === id && !u.dying && !u.garrisonedInId))
      .filter((u): u is UnitEntity => Boolean(u));

    const openBarges = barges.filter((b) => b.garrisonedUnitIds.length < cap);
    if (openBarges.length > 0 && unembarked.length > 0) {
      let cursor = 0;
      for (const soldier of unembarked) {
        const barge = openBarges[cursor % openBarges.length];
        cursor++;
        if (soldier.order.type !== 'boardTransport' || soldier.order.targetId !== barge.id) {
          const shorePt =
            findNearestPassableTile(world, barge.gx, barge.gy, fid, 'land', 6) ?? {
              gx: op.stagingGx,
              gy: op.stagingGy,
            };
          soldier.order = {type: 'boardTransport', targetId: barge.id, gx: shorePt.gx, gy: shorePt.gy};
          soldier.currentOrder = 'BOARD';
          soldier.path = findPath(world, soldier.gx, soldier.gy, shorePt.gx, shorePt.gy, fid, 'land');
        }
      }
    }

    const totalAboard = barges.reduce((sum, b) => sum + b.garrisonedUnitIds.length, 0);
    const totalCap = barges.length * cap;
    const allFull = totalAboard >= totalCap;
    const targetReached = totalAboard >= Math.min(desiredSquad, totalCap);
    const readyEarly = totalAboard >= 4 && (unembarked.length === 0 || allFull || targetReached);
    // Strict 15-second embark timeout: depart immediately if >= 2 units aboard!
    const timedOutWithTroops = op.stageTimer >= 15.0 && totalAboard >= 2;

    if (readyEarly || timedOutWithTroops) {
      const loadedBarges = barges.filter((b) => b.garrisonedUnitIds.length > 0);
      if (loadedBarges.length === 0) {
        op.stage = 'IDLE';
        op.cooldown = 12;
        return;
      }

      const tGx = targetBld.tx + targetBld.size * 0.5;
      const tGy = targetBld.ty + targetBld.size * 0.5;
      const beach = pickSafeEnemyLandingBeach(world, fid, loadedBarges[0], tGx, tGy);
      if (!beach) {
        op.stage = 'IDLE';
        op.cooldown = 16;
        return;
      }

      op.targetBeachGx = beach.beachGx;
      op.targetBeachGy = beach.beachGy;
      op.targetWaterGx = beach.waterGx;
      op.targetWaterGy = beach.waterGy;
      op.bargeIds = loadedBarges.map((b) => b.id);

      // Issue escorted crossing orders via water A*
      for (const barge of loadedBarges) {
        barge.order = {type: 'unloadTransport', gx: beach.beachGx, gy: beach.beachGy};
        barge.currentOrder = 'UNLOAD';
        barge.path = findPath(world, barge.gx, barge.gy, beach.waterGx, beach.waterGy, fid, 'naval');
      }

      // Assign 2-4 escort warships (and Bombard Caravels on Hard to bombard coastal defenses!)
      const escorts = aiWarships
        .filter((s) => s.type !== 'bombardCaravel')
        .sort(
          (a, b) =>
            Math.hypot(a.gx - loadedBarges[0].gx, a.gy - loadedBarges[0].gy) -
            Math.hypot(b.gx - loadedBarges[0].gx, b.gy - loadedBarges[0].gy),
        )
        .slice(0, desiredEscorts);
      op.escortShipIds = escorts.map((s) => s.id);
      for (const esc of escorts) {
        esc.order = {type: 'attackMove', gx: beach.waterGx, gy: beach.waterGy};
        esc.currentOrder = 'ATTACK_MOVE';
        esc.path = findPath(world, esc.gx, esc.gy, beach.waterGx, beach.waterGy, fid, 'naval');
      }

      if (diff === 'hard') {
        const bombards = aiWarships.filter((s) => s.type === 'bombardCaravel');
        if (bombards.length > 0) {
          const coastalDefense = world.buildings
            .filter(
              (b) =>
                isHostile(world, b.faction, fid) &&
                (b.type === 'citadel' || b.type === 'stoneSpire' || b.type === 'timberWharf'),
            )
            .sort(
              (a, b) =>
                Math.hypot(a.tx - beach.beachGx, a.ty - beach.beachGy) -
                Math.hypot(b.tx - beach.beachGx, b.ty - beach.beachGy),
            )[0];
          if (coastalDefense) {
            const dWater = findNearestPassableTile(
              world,
              coastalDefense.tx + coastalDefense.size * 0.5,
              coastalDefense.ty + coastalDefense.size * 0.5,
              fid,
              'naval',
              11,
            );
            if (dWater) {
              for (const caravel of bombards) {
                caravel.order = {type: 'attackBuilding', targetId: coastalDefense.id};
                caravel.currentOrder = 'ATTACK';
                caravel.path = findPath(world, caravel.gx, caravel.gy, dWater.gx, dWater.gy, fid, 'naval');
              }
            }
          }
        }
      }

      op.stage = 'ESCORTED_CROSSING';
      op.stageTimer = 0;
      return;
    }

    // Abort cleanly if 18s pass and < 2 units boarded
    if (op.stageTimer >= 18.0) {
      op.stage = 'IDLE';
      op.cooldown = 12;
    }
    return;
  }

  // STAGE 3: ESCORTED_CROSSING — sail escorted to enemy beach and disembark
  if (op.stage === 'ESCORTED_CROSSING') {
    const barges = op.bargeIds
      .map((id) => world.units.find((u) => u.id === id && !u.dying))
      .filter((b): b is UnitEntity => Boolean(b));

    if (barges.length === 0) {
      op.stage = 'IDLE';
      op.cooldown = 20;
      return;
    }

    const loadedBarges = barges.filter((b) => b.garrisonedUnitIds.length > 0);
    if (loadedBarges.length === 0) {
      // All surviving barges finished disembarking onto the beach!
      op.stage = 'BEACHHEAD_AND_REINFORCE';
      op.stageTimer = 0;
      return;
    }

    // Keep barges moving toward landing beach; if stalled > 38s, redirect to nearest enemy land shore
    for (const barge of loadedBarges) {
      if (op.stageTimer >= 38.0) {
        const emergencyLand = findNearestPassableTile(world, barge.gx, barge.gy, fid, 'land', 12);
        if (emergencyLand) {
          barge.order = {type: 'unloadTransport', gx: emergencyLand.gx, gy: emergencyLand.gy};
          barge.currentOrder = 'UNLOAD';
          op.targetBeachGx = emergencyLand.gx;
          op.targetBeachGy = emergencyLand.gy;
        }
      } else if (barge.order.type !== 'unloadTransport') {
        barge.order = {type: 'unloadTransport', gx: op.targetBeachGx, gy: op.targetBeachGy};
        barge.currentOrder = 'UNLOAD';
        barge.path = findPath(world, barge.gx, barge.gy, op.targetWaterGx, op.targetWaterGy, fid, 'naval');
      }
    }

    // Keep escort warships screening the lead barge
    const lead = loadedBarges[0];
    const threatShip = world.units.find(
      (u) =>
        isHostile(world, u.faction, fid) &&
        !u.dying &&
        UNIT_DEFS[u.type].domain === 'naval' &&
        Math.hypot(u.gx - lead.gx, u.gy - lead.gy) < 10.5,
    );
    for (const eid of op.escortShipIds) {
      const esc = world.units.find((u) => u.id === eid && !u.dying);
      if (!esc) continue;
      if (threatShip) {
        esc.order = {type: 'attackUnit', targetId: threatShip.id};
        esc.currentOrder = 'ATTACK';
        esc.path = findPath(world, esc.gx, esc.gy, threatShip.gx, threatShip.gy, fid, 'naval');
      } else if (esc.order.type === 'idle') {
        esc.order = {type: 'attackMove', gx: op.targetWaterGx, gy: op.targetWaterGy};
        esc.currentOrder = 'ATTACK_MOVE';
        esc.path = findPath(world, esc.gx, esc.gy, op.targetWaterGx, op.targetWaterGy, fid, 'naval');
      }
    }
    return;
  }

  // STAGE 4: BEACHHEAD_AND_REINFORCE — attack-move landed troops & return barges home
  if (op.stage === 'BEACHHEAD_AND_REINFORCE') {
    const tGx = targetBld.tx + targetBld.size * 0.5;
    const tGy = targetBld.ty + targetBld.size * 0.5;

    // Pick nearest enemy economic or military target from the beachhead
    const enemySettler = world.units
      .filter(
        (u) =>
          isHostile(world, u.faction, fid) &&
          !u.dying &&
          !u.garrisonedInId &&
          u.type === 'settler' &&
          Math.hypot(u.gx - op.targetBeachGx, u.gy - op.targetBeachGy) < 26,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.gx - op.targetBeachGx, a.gy - op.targetBeachGy) -
          Math.hypot(b.gx - op.targetBeachGx, b.gy - op.targetBeachGy),
      )[0];

    const strikeGx = enemySettler ? enemySettler.gx : tGx;
    const strikeGy = enemySettler ? enemySettler.gy : tGy;

    const landedTroops = aiMilitary.filter(
      (u) =>
        !u.garrisonedInId &&
        (op.squadUnitIds.includes(u.id) ||
          Math.hypot(u.gx - op.targetBeachGx, u.gy - op.targetBeachGy) < 16),
    );
    for (const u of landedTroops) {
      u.order = {type: 'attackMove', gx: strikeGx, gy: strikeGy};
      u.currentOrder = 'ATTACK_MOVE';
      u.path = findPath(world, u.gx, u.gy, strikeGx, strikeGy, fid, 'land');
    }

    // Send surviving empty Transport Barges straight back home to fetch the next wave!
    for (const bid of op.bargeIds) {
      const barge = world.units.find((u) => u.id === bid && !u.dying);
      if (barge && barge.garrisonedUnitIds.length === 0) {
        barge.order = {type: 'move', gx: op.stagingWaterGx, gy: op.stagingWaterGy};
        barge.currentOrder = 'MOVE';
        barge.path = findPath(
          world,
          barge.gx,
          barge.gy,
          op.stagingWaterGx,
          op.stagingWaterGy,
          fid,
          'naval',
        );
      }
    }

    op.stage = 'IDLE';
    op.stageTimer = 0;
    op.cooldown = nextCooldown;
    op.squadUnitIds = [];
  }
}

// ============================================================================
// PILLAR 3: 5-SECOND AUTONOMOUS ALLY MONITOR (DEFENSE, CROWNSTONES & TRADE)
// ============================================================================

export function runAiAllyMonitor(world: WorldState, fid: FactionId): void {
  const f = getFaction(world, fid);
  if (!f || f.isHuman || f.eliminated || f.resigned) return;

  const teammates = world.factions.filter(
    (other) => other.id !== fid && !other.eliminated && isAllied(world, other.id, fid),
  );
  if (teammates.length === 0) return;

  const isAllyOfPlayer = isAllied(world, fid, PLAYER_FACTION);
  const mapDef = MAP_DEFS[world.mapType];

  // 1. Handle Player 'Start Trade' request (build Trade Post / Wharf & route Merchant Wagons / Brigs to player)
  if (isAllyOfPlayer && f.aiTradeRequested) {
    const playerPost = world.buildings.find(
      (b) => b.faction === PLAYER_FACTION && b.type === 'tradePost' && b.built,
    );
    const playerWharf = world.buildings.find(
      (b) => b.faction === PLAYER_FACTION && b.type === 'timberWharf' && b.built,
    );
    const aiKeep = world.buildings.find((b) => b.faction === fid && b.type === 'keepHall');
    const baseGx = aiKeep ? aiKeep.tx + aiKeep.size * 0.5 : f.baseGx;
    const baseGy = aiKeep ? aiKeep.ty + aiKeep.size * 0.5 : f.baseGy;

    // Build Trade Post in Frontier+ if missing
    if (f.era >= 1) {
      const hasPost = world.buildings.some((b) => b.faction === fid && b.type === 'tradePost');
      if (!hasPost && (isInfiniteResources(world) || canAfford(f, BUILDING_DEFS.tradePost.cost))) {
        const builder = world.units.find(
          (u) => u.faction === fid && u.type === 'settler' && !u.dying && !u.garrisonedInId && u.order.type !== 'build',
        );
        if (builder) {
          const spot = findAiBuildSpot(world, fid, baseGx, baseGy, 'tradePost');
          if (spot) startBuildOrder(world, fid, 'tradePost', spot.tx, spot.ty, [builder.id]);
        }
      }
      const builtPost = world.buildings.find(
        (b) => b.faction === fid && b.type === 'tradePost' && b.built,
      );
      if (builtPost) {
        const wagons = world.units.filter(
          (u) => u.faction === fid && u.type === 'merchantWagon' && !u.dying,
        );
        if (wagons.length < 3 && builtPost.queue.length < 2) {
          queueUnit(world, builtPost, 'merchantWagon');
        }
        if (playerPost) {
          for (const w of wagons) {
            if (w.tradePartnerId !== playerPost.id) {
              assignLandTradeRoute(world, w, playerPost);
            }
          }
        }
      }
    }

    // Build Timber Wharf & route Merchant Brigs on water maps
    if (mapDef.hasWater) {
      const builtWharf = world.buildings.find(
        (b) => b.faction === fid && b.type === 'timberWharf' && b.built,
      );
      if (builtWharf && f.era >= 1) {
        const brigs = world.units.filter(
          (u) => u.faction === fid && u.type === 'merchantBrig' && !u.dying,
        );
        if (brigs.length < 3 && builtWharf.queue.length < 2) {
          queueUnit(world, builtWharf, 'merchantBrig');
        }
        if (playerWharf) {
          for (const b of brigs) {
            if (b.tradePartnerId !== playerWharf.id) {
              assignMerchantTradeRoute(world, b, playerWharf);
            }
          }
        }
      }
    }
  }

  if (isTreatyActive(world) || mapDef.requiresTransport) return;

  // 2. Monitor teammates for heavy damage on Keep Hall, Citadel, High Sovereign, or Golden Crownstone / Lorehall!
  let assistGx: number | null = null;
  let assistGy: number | null = null;
  let assistReason: 'base' | 'crownstone' | 'sovereign' = 'base';

  // Prioritize human teammate first
  const sortedMates = [...teammates].sort((a, b) => (a.isHuman ? -1 : b.isHuman ? 1 : 0));
  for (const mate of sortedMates) {
    if (mate.aiUnderAttackTimer > 0) {
      assistGx = mate.aiUnderAttackGx;
      assistGy = mate.aiUnderAttackGy;
      const sovLoc = getSovereignLocation(world, mate.id);
      if (sovLoc && Math.hypot(sovLoc.gx - assistGx, sovLoc.gy - assistGy) < 8) {
        assistReason = 'sovereign';
      }
      break;
    }

    // Check threatened Golden Crownstone Lorehall or carrier Lorekeeper
    const mateLorehall = world.buildings.find(
      (b) => b.faction === mate.id && b.type === 'lorehall' && b.built && b.crownstoneIds.length > 0,
    );
    if (mateLorehall) {
      const lx = mateLorehall.tx + mateLorehall.size * 0.5;
      const ly = mateLorehall.ty + mateLorehall.size * 0.5;
      const foeNearLore = world.units.find(
        (u) =>
          isHostile(world, u.faction, fid) &&
          !u.dying &&
          !u.garrisonedInId &&
          Math.hypot(u.gx - lx, u.gy - ly) < 12,
      );
      if (foeNearLore) {
        assistGx = foeNearLore.gx;
        assistGy = foeNearLore.gy;
        assistReason = 'crownstone';
        break;
      }
    }
  }

  if (assistGx === null || assistGy === null) return;

  const reliefPool = world.units.filter(
    (u) =>
      u.faction === fid &&
      !u.dying &&
      !u.garrisonedInId &&
      u.type !== 'settler' &&
      u.type !== 'highSovereign' &&
      !UNIT_DEFS[u.type].isLandCivilian &&
      UNIT_DEFS[u.type].domain === 'land' &&
      (u.order.type === 'idle' || u.order.type === 'move'),
  );
  if (reliefPool.length < 2) return;

  const sendCount = Math.max(2, Math.ceil(reliefPool.length * 0.65));
  for (const u of reliefPool.slice(0, sendCount)) {
    u.order = {type: 'attackMove', gx: assistGx, gy: assistGy};
    u.currentOrder = 'ATTACK_MOVE';
    u.path = findPath(world, u.gx, u.gy, assistGx, assistGy, fid, 'land');
  }

  if (isAllyOfPlayer && f.aiCommandCooldown <= 0) {
    f.aiCommandCooldown = 24;
    addTeamMessage(
      world,
      fid,
      assistReason === 'crownstone'
        ? 'Dispatching troops to defend our Lorehall Crownstones!'
        : assistReason === 'sovereign'
          ? 'Rushing guards to protect your High Sovereign!'
          : 'Sending relief squads to defend your stronghold!',
    );
  }
}

/**
 * Picks the primary hostile target structure for AI faction `fid`:
 * 1. Hostile Grand Monument (highest priority!)
 * 2. Hostile base currently being assaulted by an Allied teammate (coordinated team push!)
 * 3. Nearest surviving hostile Citadel (in Crown Guard) or Keep Hall / structure.
 */
function chooseHostileTargetBuilding(
  world: WorldState,
  fid: FactionId,
  baseGx: number,
  baseGy: number,
  isCrownGuard: boolean,
): BuildingEntity | null {
  const hostileMon = world.buildings.find(
    (b) => isHostile(world, b.faction, fid) && b.type === 'grandMonument' && b.hp > 0,
  );
  if (hostileMon) return hostileMon;

  for (const ally of world.factions) {
    if (ally.id === fid || ally.eliminated || !isAllied(world, ally.id, fid)) continue;
    const allyArmy = world.units.filter(
      (u) =>
        u.faction === ally.id &&
        !u.dying &&
        !u.garrisonedInId &&
        u.type !== 'settler' &&
        u.type !== 'highSovereign' &&
        UNIT_DEFS[u.type].domain === 'land',
    );
    if (allyArmy.length < 4) continue;
    for (const foe of world.factions) {
      if (foe.eliminated || !isHostile(world, foe.id, fid)) continue;
      const nearFoeBase = allyArmy.filter(
        (u) => Math.hypot(u.gx - foe.baseGx, u.gy - foe.baseGy) < 24,
      ).length;
      if (nearFoeBase >= 4) {
        const bld =
          (isCrownGuard
            ? world.buildings.find((b) => b.faction === foe.id && b.type === 'citadel')
            : null) ??
          world.buildings.find((b) => b.faction === foe.id && b.type === 'keepHall') ??
          world.buildings.find((b) => b.faction === foe.id);
        if (bld) return bld;
      }
    }
  }

  const hostileFactions = world.factions
    .filter((other) => !other.eliminated && isHostile(world, other.id, fid))
    .sort(
      (a, b) =>
        Math.hypot(a.baseGx - baseGx, a.baseGy - baseGy) -
        Math.hypot(b.baseGx - baseGx, b.baseGy - baseGy),
    );
  for (const foe of hostileFactions) {
    const bld =
      (isCrownGuard
        ? world.buildings.find((b) => b.faction === foe.id && b.type === 'citadel')
        : null) ??
      world.buildings.find((b) => b.faction === foe.id && b.type === 'keepHall') ??
      world.buildings.find((b) => b.faction === foe.id);
    if (bld) return bld;
  }
  return world.buildings.find((b) => isHostile(world, b.faction, fid)) ?? null;
}

export function runAiBrainForFaction(
  world: WorldState,
  fid: FactionId,
  assistOn: boolean,
  tickDt = 1.6,
): void {
  const f = getFaction(world, fid);
  if (!f || f.isHuman || f.eliminated || f.resigned) return;

  const isAllyOfPlayer = isAllied(world, fid, PLAYER_FACTION);
  const aggression =
    getConfig('aiAggression') * (assistOn && !isAllyOfPlayer ? 0.85 : 1.0);
  const diff = f.difficulty;
  const isTotalWar = world.gameMode === 'total_war';
  const isCrownGuard = isCrownGuardActive(world);
  const targetWorkers = isTotalWar
    ? diff === 'hard'
      ? 22
      : diff === 'moderate'
        ? 16
        : 12
    : diff === 'hard'
      ? 22
      : diff === 'moderate'
        ? 16
        : 11;
  const maxEraGoal: EraIndex = Math.min(
    world.settings.endingEraCap,
    diff === 'hard' ? 3 : diff === 'moderate' ? 3 : 2,
  ) as EraIndex;

  const aiKeep = world.buildings.find(
    (b) => b.faction === fid && b.type === 'keepHall' && b.built,
  );
  const aiCitadels = world.buildings.filter(
    (b) => b.faction === fid && b.type === 'citadel' && b.built,
  );
  const aiWorkers = world.units.filter(
    (u) => u.faction === fid && u.type === 'settler' && !u.dying,
  );
  const aiAllMilitary = world.units.filter(
    (u) =>
      u.faction === fid &&
      u.type !== 'settler' &&
      u.type !== 'highSovereign' &&
      !UNIT_DEFS[u.type].isNavalCivilian &&
      !UNIT_DEFS[u.type].isLandCivilian &&
      !u.dying,
  );
  const aiMilitary = aiAllMilitary.filter((u) => UNIT_DEFS[u.type].domain === 'land');
  const aiWarships = aiAllMilitary.filter((u) => UNIT_DEFS[u.type].domain === 'naval');
  const mapDef = MAP_DEFS[world.mapType];
  const baseGx = aiKeep
    ? aiKeep.tx + aiKeep.size * 0.5
    : aiCitadels[0]
      ? aiCitadels[0].tx + aiCitadels[0].size * 0.5
      : f.baseGx;
  const baseGy = aiKeep
    ? aiKeep.ty + aiKeep.size * 0.5
    : aiCitadels[0]
      ? aiCitadels[0].ty + aiCitadels[0].size * 0.5
      : f.baseGy;

  // 0a. Crown Guard High Sovereign Protection & Emergency <25% HP Evacuation
  if (isCrownGuard) {
    const aiSov = world.units.find(
      (u) => u.faction === fid && u.type === 'highSovereign' && !u.dying && u.hp > 0,
    );
    if (aiSov) {
      const safeShelters = world.buildings
        .filter(
          (b) =>
            b.faction === fid &&
            b.built &&
            (b.type === 'citadel' || b.type === 'keepHall') &&
            b.hp > b.maxHp * 0.32 &&
            b.garrisonedUnitIds.length < (BUILDING_DEFS[b.type].garrisonCap ?? 15),
        )
        .sort((a, b) => {
          const aScore = (a.type === 'citadel' ? 2000 : 0) + a.hp;
          const bScore = (b.type === 'citadel' ? 2000 : 0) + b.hp;
          return bScore - aScore;
        });

      if (aiSov.garrisonedInId) {
        const curShelter = world.buildings.find((b) => b.id === aiSov.garrisonedInId);
        if (curShelter && curShelter.hp < curShelter.maxHp * 0.25) {
          ungarrisonBuilding(world, curShelter);
          const backup = safeShelters.find((b) => b.id !== curShelter.id);
          if (backup) {
            const bx = backup.tx + backup.size * 0.5;
            const by = backup.ty + backup.size * 0.5;
            aiSov.order = {type: 'garrisonBuilding', targetId: backup.id};
            aiSov.path = findPath(world, aiSov.gx, aiSov.gy, bx, by, fid, 'land');
          } else {
            const fleePt = findNearestPassableTile(world, f.baseGx, f.baseGy, fid, 'land', 8);
            if (fleePt) {
              aiSov.order = {type: 'move', gx: fleePt.gx, gy: fleePt.gy};
              aiSov.path = findPath(world, aiSov.gx, aiSov.gy, fleePt.gx, fleePt.gy, fid, 'land');
            }
          }
          const escorts = aiMilitary
            .filter((u) => !u.garrisonedInId)
            .sort(
              (a, b) =>
                Math.hypot(a.gx - aiSov.gx, a.gy - aiSov.gy) -
                Math.hypot(b.gx - aiSov.gx, b.gy - aiSov.gy),
            )
            .slice(0, 8);
          for (const esc of escorts) {
            esc.order = {type: 'attackMove', gx: aiSov.gx, gy: aiSov.gy};
            esc.path = findPath(world, esc.gx, esc.gy, aiSov.gx, aiSov.gy, fid, 'land');
          }
        }
      } else if (aiSov.order.type === 'idle') {
        const pick = safeShelters[0];
        if (pick) {
          aiSov.order = {type: 'garrisonBuilding', targetId: pick.id};
          aiSov.path = findPath(
            world,
            aiSov.gx,
            aiSov.gy,
            pick.tx + pick.size * 0.5,
            pick.ty + pick.size * 0.5,
            fid,
            'land',
          );
        }
      }
    }
  }

  // 0b. Individual AI Resignation
  if (world.elapsedTime > 55 && !isCrownGuard) {
    const hasCoreStronghold = world.buildings.some(
      (b) => b.faction === fid && (b.type === 'keepHall' || b.type === 'citadel'),
    );
    const totalLiquid = f.resources.wood + f.resources.food + f.resources.gold;
    const brokenNoCore =
      !hasCoreStronghold && (aiWorkers.length <= 2 || aiMilitary.length <= 2);
    const brokenCollapsed =
      aiWorkers.length <= 2 && aiMilitary.length <= 2 && totalLiquid < 250;
    if (brokenNoCore || brokenCollapsed) {
      eliminateFaction(world, fid, 'resignation');
      return;
    }
  }

  // Subtle Hard-mode eco edge (skip in Total War since stockpiles are already huge)
  if (diff === 'hard' && (!assistOn || isAllyOfPlayer) && !isTotalWar) {
    f.resources.food += 10;
    f.resources.wood += 10;
    f.resources.gold += 6;
  }

  // 1. Citadel & Keep Hall Active Repairing
  const damagedCore = world.buildings.find(
    (b) =>
      b.faction === fid &&
      b.built &&
      (b.type === 'citadel' || b.type === 'keepHall') &&
      b.hp < b.maxHp * 0.92,
  );
  if (damagedCore && aiWorkers.length > 0) {
    const cx = damagedCore.tx + damagedCore.size * 0.5;
    const cy = damagedCore.ty + damagedCore.size * 0.5;
    const existingRepairers = aiWorkers.filter(
      (w) => !w.garrisonedInId && w.order.type === 'repair' && w.order.targetId === damagedCore.id,
    );
    const needed = 3 - existingRepairers.length;
    if (needed > 0) {
      const candidates = aiWorkers
        .filter((w) => !w.garrisonedInId && !(w.order.type === 'repair' && w.order.targetId === damagedCore.id))
        .sort((a, b) => Math.hypot(a.gx - cx, a.gy - cy) - Math.hypot(b.gx - cx, b.gy - cy))
        .slice(0, needed);
      for (const w of candidates) {
        w.order = {type: 'repair', targetId: damagedCore.id};
        w.currentOrder = 'REPAIR';
        w.path = findPath(world, w.gx, w.gy, cx, cy, fid);
      }
    }
  }

  // 2. Train Settlers continuously up to target cap
  if (aiKeep && aiKeep.queue.length < 2 && aiWorkers.length < targetWorkers) {
    queueUnit(world, aiKeep, 'settler');
  }

  // 3. Total War Immediate Rapid Expansion (using 2-tile spaced corridors!)
  const freeBuilders = aiWorkers.filter(
    (w) => !w.garrisonedInId && w.order.type !== 'build' && w.order.type !== 'repair',
  );
  const effectivePopMax = world.popCapLimit;

  if (isTotalWar && freeBuilders.length > 0) {
    const twBlueprint: Array<{type: BuildingTypeId; want: number}> = [
      {type: 'citadel', want: 2},
      {type: 'garrisonHall', want: 2},
      {type: 'fletcherYard', want: 2},
      {type: 'paddock', want: 2},
      {type: 'artificerYard', want: 2},
      ...(mapDef.hasWater ? [{type: 'timberWharf' as BuildingTypeId, want: 2}] : []),
      {type: 'lorehall', want: 1},
    ];
    let builderCursor = 0;
    if (f.popCap - f.popCurrent <= 10 && f.popCap < effectivePopMax) {
      const pendingCottages = world.buildings.filter(
        (b) => b.faction === fid && b.type === 'cottage' && !b.built,
      ).length;
      if (pendingCottages < 2 && (isInfiniteResources(world) || canAfford(f, BUILDING_DEFS.cottage.cost))) {
        const spot = findAiBuildSpot(world, fid, baseGx, baseGy, 'cottage');
        if (spot && freeBuilders[builderCursor]) {
          startBuildOrder(world, fid, 'cottage', spot.tx, spot.ty, [freeBuilders[builderCursor++].id]);
        }
      }
    }
    for (const item of twBlueprint) {
      if (builderCursor >= freeBuilders.length) break;
      const curCount = world.buildings.filter((b) => b.faction === fid && b.type === item.type).length;
      if (
        curCount < item.want &&
        (isInfiniteResources(world) || canAfford(f, getEffectiveBuildingCost(world, fid, item.type)))
      ) {
        const spot = findAiBuildSpot(world, fid, baseGx, baseGy, item.type);
        if (spot) {
          startBuildOrder(world, fid, item.type, spot.tx, spot.ty, [freeBuilders[builderCursor++].id]);
        }
      }
    }
  }

  // 4. Assign any currently idle Settlers immediately using Era-based ratio manager
  const activeWorkers = aiWorkers.filter((w) => !w.garrisonedInId);
  for (const w of activeWorkers) {
    if (w.order.type === 'idle' || w.currentOrder === 'NONE') {
      const unfinished = world.buildings.find((b) => b.faction === fid && !b.built);
      if (unfinished) {
        const cx = unfinished.tx + unfinished.size * 0.5;
        const cy = unfinished.ty + unfinished.size * 0.5;
        w.order = {type: 'build', targetId: unfinished.id, gx: cx, gy: cy};
        w.currentOrder = 'BUILD';
        w.path = findPath(world, w.gx, w.gy, cx, cy, fid);
        continue;
      }
      const wantRes = chooseNeededResourceByEraRatio(world, fid, activeWorkers);
      assignSettlerToResource(world, fid, w, wantRes, baseGx, baseGy);
    }
  }

  // 5. Standard / Crown Guard Build Order, Proactive Cottages & Spaced Fortifications
  const builder = freeBuilders[0];
  if (!isTotalWar) {
    if (builder && f.popCap - f.popCurrent <= 4 && f.popCap < effectivePopMax) {
      const pendingCottages = world.buildings.filter(
        (b) => b.faction === fid && b.type === 'cottage' && !b.built,
      ).length;
      if (pendingCottages < 2 && (isInfiniteResources(world) || canAfford(f, BUILDING_DEFS.cottage.cost))) {
        const spot = findAiBuildSpot(world, fid, baseGx, baseGy, 'cottage');
        if (spot) startBuildOrder(world, fid, 'cottage', spot.tx, spot.ty, [builder.id]);
      }
    }

    if (builder) {
      const plan: BuildingTypeId[] = [
        ...(mapDef.hasWater ? (['timberWharf'] as BuildingTypeId[]) : []),
        'sawmill',
        'garrisonHall',
        'granary',
        'oreDepot',
        ...(f.era >= 1
          ? (['fletcherYard', 'paddock', 'forgeworks', 'stoneSpire', 'tradePost', 'cropland', 'cropland'] as BuildingTypeId[])
          : []),
        ...(f.era >= 2
          ? (['lorehall', 'artificerYard', 'citadel', 'academy'] as BuildingTypeId[])
          : []),
      ];
      for (const bType of plan) {
        const wantMultiple =
          bType === 'cropland'
            ? 4
            : bType === 'stoneSpire' && isCrownGuard
              ? 3
              : bType === 'timberWharf' && mapDef.hasWater && f.era >= 2
                ? 2
                : bType === 'citadel' && isCrownGuard && f.era >= 2
                  ? 2
                  : 1;
        const curCount = world.buildings.filter((b) => b.faction === fid && b.type === bType).length;
        if (
          curCount < wantMultiple &&
          (isInfiniteResources(world) || canAfford(f, getEffectiveBuildingCost(world, fid, bType)))
        ) {
          const anchorX =
            isCrownGuard && bType === 'stoneSpire' && aiCitadels[0]
              ? aiCitadels[0].tx + aiCitadels[0].size * 0.5
              : baseGx;
          const anchorY =
            isCrownGuard && bType === 'stoneSpire' && aiCitadels[0]
              ? aiCitadels[0].ty + aiCitadels[0].size * 0.5
              : baseGy;
          const spot = findAiBuildSpot(world, fid, anchorX, anchorY, bType);
          if (spot) {
            startBuildOrder(world, fid, bType, spot.tx, spot.ty, [builder.id]);
            break;
          }
        }
      }
    }
  }

  // 5b. Citadel Perimeter Walling (never sealing production corridors!)
  const wallEraReq = isCrownGuard ? 1 : 2;
  const maxAiWalls = isCrownGuard ? 12 : 8;
  if (
    builder &&
    f.era >= wallEraReq &&
    f.resources.stone >= (isCrownGuard ? 25 : 70) &&
    f.aiWallsBuilt < maxAiWalls &&
    !world.buildings.some(
      (b) => b.faction === fid && !b.built && (b.type === 'fortressWall' || b.type === 'fortressGate'),
    )
  ) {
    const wallAnchorX = isCrownGuard && aiCitadels[0] ? aiCitadels[0].tx + aiCitadels[0].size * 0.5 : baseGx;
    const wallAnchorY = isCrownGuard && aiCitadels[0] ? aiCitadels[0].ty + aiCitadels[0].size * 0.5 : baseGy;
    const toCx = world.mapWidth * 0.5 - wallAnchorX;
    const toCy = world.mapHeight * 0.5 - wallAnchorY;
    const toLen = Math.max(1, Math.hypot(toCx, toCy));
    const frontX = Math.floor(wallAnchorX + (toCx / toLen) * 6.5);
    const frontY = Math.floor(wallAnchorY + (toCy / toLen) * 6.5);
    const hasGate = world.buildings.some((b) => b.faction === fid && b.type === 'fortressGate');
    if (
      !hasGate &&
      f.resources.stone >= 30 &&
      canPlaceBuilding(world, 'fortressGate', frontX, frontY) &&
      hasCorridorClearance(world, fid, 'keepHall', frontX, frontY, 2)
    ) {
      startBuildOrder(world, fid, 'fortressGate', frontX, frontY, [builder.id]);
      f.aiWallsBuilt += 2;
    } else if (f.resources.stone >= 10) {
      const tanX = Math.round(-toCy / toLen);
      const tanY = Math.round(toCx / toLen);
      for (const k of [-3, -2, -1, 2, 3, 4]) {
        const wx = frontX + tanX * k;
        const wy = frontY + tanY * k;
        if (canPlaceBuilding(world, 'fortressWall', wx, wy)) {
          startBuildOrder(world, fid, 'fortressWall', wx, wy, [builder.id]);
          f.aiWallsBuilt++;
          break;
        }
      }
    }
  }

  // Advance Era when ready
  if (aiKeep && f.era < maxEraGoal && canAdvanceEra(world, fid).ok) {
    queueEraAdvance(world, aiKeep);
  }

  // 6. Research key upgrades
  if (!isTotalWar) {
    const forge = world.buildings.find(
      (b) => b.faction === fid && b.type === 'forgeworks' && b.built && b.queue.length === 0,
    );
    if (forge) {
      const techs: TechId[] = [
        'meleeAtk1',
        'rangedAtk1',
        'infArmor1',
        'cavArmor1',
        'rngArmor1',
        'meleeAtk2',
        'rangedAtk2',
        'infArmor2',
        'cavArmor2',
        'rngArmor2',
        'meleeAtk3',
        'rangedAtk3',
        'infArmor3',
        'cavArmor3',
        'rngArmor3',
      ];
      for (const tid of techs) {
        if (queueTech(world, forge, tid)) break;
      }
    }
    const garrison = world.buildings.find(
      (b) => b.faction === fid && b.type === 'garrisonHall' && b.built && b.queue.length === 0,
    );
    if (garrison && f.era >= 2) {
      queueTech(world, garrison, 'tierGlaiveGuard') ||
        queueTech(world, garrison, 'tierTalonRunner') ||
        queueTech(world, garrison, 'tierPolearmMaster');
    }
    const fletcher = world.buildings.find(
      (b) => b.faction === fid && b.type === 'fletcherYard' && b.built && b.queue.length === 0,
    );
    if (fletcher && f.era >= 2) {
      queueTech(world, fletcher, 'tierShieldJavelineer') ||
        queueTech(world, fletcher, 'tierMarksman') ||
        queueTech(world, fletcher, 'tierArmoredHorseArcher') ||
        queueTech(world, fletcher, 'tierSteelbow');
    }
    const paddock = world.buildings.find(
      (b) => b.faction === fid && b.type === 'paddock' && b.built && b.queue.length === 0,
    );
    if (paddock && f.era >= 2) {
      queueTech(world, paddock, 'tierSwiftOutrider') ||
        queueTech(world, paddock, 'tierHeavyDromedary') ||
        queueTech(world, paddock, 'tierIronCharger') ||
        queueTech(world, paddock, 'tierIroncladTusker') ||
        queueTech(world, paddock, 'tierVanguardRider');
    }
    const artificer = world.buildings.find(
      (b) => b.faction === fid && b.type === 'artificerYard' && b.built && b.queue.length === 0,
    );
    if (artificer && f.era >= 3) {
      queueTech(world, artificer, 'tierIronHurler') ||
        queueTech(world, artificer, 'tierGreatHurler') ||
        queueTech(world, artificer, 'tierHeavyBoltThrower');
    }
    const acad = world.buildings.find(
      (b) => b.faction === fid && b.type === 'academy' && b.built && b.queue.length === 0,
    );
    if (acad) {
      (f.era >= 3 && queueTech(world, acad, 'blackpowder')) ||
        (f.era >= 3 && queueTech(world, acad, 'siegeCraft')) ||
        queueTech(world, acad, 'leadTargetSight') ||
        queueTech(world, acad, 'dressedStonework') ||
        queueTech(world, acad, 'baseDefenseSlits') ||
        queueTech(world, acad, 'vaultedButtresses');
    }
    const aiWharfForTech = world.buildings.find(
      (b) => b.faction === fid && b.type === 'timberWharf' && b.built && b.queue.length === 0,
    );
    if (aiWharfForTech && mapDef.hasWater && f.era >= 2) {
      const navalTechs: TechId[] = [
        'techHullPitching',
        'techWovenDriftNets',
        'tierBattleCutter',
        'tierBrimstoneBarge',
        'tierBlastKetch',
        'techSlipwayYard',
        'techMasterJoinery',
        'tierRoyalCaravel',
        'tierSwiftFlameBarge',
        'tierGrandBlastKetch',
        'tierGrandBombardCaravel',
      ];
      for (const tid of navalTechs) {
        if (queueTech(world, aiWharfForTech, tid)) break;
      }
    }
  }

  // 7. Counter-Unit Evaluation against ALL hostile factions
  const hostileCombatUnits = world.units.filter(
    (u) =>
      isHostile(world, u.faction, fid) &&
      !u.dying &&
      u.type !== 'settler' &&
      u.type !== 'highSovereign' &&
      !UNIT_DEFS[u.type].isNavalCivilian &&
      !UNIT_DEFS[u.type].isLandCivilian,
  );
  const hCav = hostileCombatUnits.filter((u) => UNIT_DEFS[u.type].category === 'cavalry').length;
  const hRng = hostileCombatUnits.filter(
    (u) => UNIT_DEFS[u.type].category === 'ranged' && UNIT_DEFS[u.type].domain === 'land',
  ).length;
  const hInf = hostileCombatUnits.filter((u) => UNIT_DEFS[u.type].category === 'infantry').length;
  const hCutters = hostileCombatUnits.filter(
    (u) => u.type === 'warCutter' || u.type === 'dragonship',
  ).length;
  const hFlames = hostileCombatUnits.filter((u) => u.type === 'flameBarge').length;

  const heavyHostileCav = hCav >= 3 && hCav >= Math.max(2, hRng * 0.65);
  const heavyHostileArchers = hRng >= 3 && hRng >= Math.max(2, hCav * 0.65);
  const heavyHostileInf = hInf >= 4;

  const aiCatapults = aiMilitary.filter((u) => u.type === 'catapult');
  const aiLancers = aiMilitary.filter((u) => u.type === 'lancer');
  const needSiegeEscorts =
    (aiCatapults.length > 0 || (f.era >= 3 && aiCitadels.length > 0)) &&
    aiLancers.length < Math.max(4, aiCatapults.length * 3);

  const maxQueuePerBuilding = isTotalWar ? 3 : 2;
  const prodBuildings = world.buildings.filter(
    (b) => b.faction === fid && b.built && b.queue.length < maxQueuePerBuilding,
  );
  const scaleFactor = world.factions.length >= 5 ? 0.72 : world.factions.length >= 4 ? 0.85 : 1.0;
  const desiredArmyCap = Math.round(
    (isTotalWar
      ? diff === 'hard'
        ? 64
        : diff === 'moderate'
          ? 48
          : 32
      : diff === 'hard'
        ? 38
        : diff === 'moderate'
          ? 26
          : 15) * scaleFactor,
  );
  const desiredNavyCap = mapDef.hasWater
    ? Math.round(
        (isTotalWar
          ? diff === 'hard'
            ? 18
            : 14
          : diff === 'hard'
            ? 14
            : diff === 'moderate'
              ? 10
              : 6) * scaleFactor,
      )
    : 0;
  const uniqueUnit = getCitadelUniqueUnit(f.house);

  // Mid/late game renewable Fish Weirs for Fishing Skiffs
  if (mapDef.hasWater && f.era >= 1 && (isInfiniteResources(world) || f.resources.wood >= 240)) {
    const skiff =
      world.units.find(
        (u) => u.faction === fid && u.type === 'fishingSkiff' && !u.dying && u.order.type === 'idle',
      ) ??
      world.units.find(
        (u) => u.faction === fid && u.type === 'fishingSkiff' && !u.dying && u.order.type !== 'build',
      );
    const aiWeirs = world.buildings.filter((b) => b.faction === fid && b.type === 'fishWeir').length;
    if (skiff && aiWeirs < (f.era >= 2 ? 3 : 2)) {
      const tx = Math.floor(skiff.gx);
      const ty = Math.floor(skiff.gy);
      if (canPlaceBuilding(world, 'fishWeir', tx, ty)) {
        startBuildOrder(world, fid, 'fishWeir', tx, ty, [skiff.id]);
      }
    }
  }

  for (const b of prodBuildings) {
    if (b.type === 'timberWharf' && mapDef.hasWater) {
      const skiffCount = world.units.filter((u) => u.faction === fid && u.type === 'fishingSkiff' && !u.dying).length;
      const brigCount = world.units.filter((u) => u.faction === fid && u.type === 'merchantBrig' && !u.dying).length;
      const bargeCount = world.units.filter((u) => u.faction === fid && u.type === 'transportBarge' && !u.dying).length;
      const aiBombards = aiWarships.filter((u) => u.type === 'bombardCaravel').length;
      const aiPowders = aiWarships.filter((u) => u.type === 'powderSkiff').length;
      const aiFlames = aiWarships.filter((u) => u.type === 'flameBarge').length;
      const wantSkiffs = isTotalWar ? 2 : diff === 'hard' ? 4 : 3;
      const wantBrigs = f.aiTradeRequested ? 3 : 2;
      const wantBarges = mapDef.requiresTransport
        ? diff === 'easy'
          ? 1
          : 2
        : f.era >= 2
          ? diff === 'hard'
            ? 2
            : 1
          : 0;

      if (skiffCount < wantSkiffs) {
        queueUnit(world, b, 'fishingSkiff');
      } else if (f.era >= 1 && !isTotalWar && brigCount < wantBrigs) {
        queueUnit(world, b, 'merchantBrig');
      } else if (bargeCount < wantBarges) {
        queueUnit(world, b, 'transportBarge');
      } else if (f.era >= 1 && aiWarships.length < desiredNavyCap) {
        if (f.house === 'fjordmark' && f.era >= 2 && simRandom(world) < 0.45) {
          queueUnit(world, b, 'dragonship');
        } else if (f.era >= 3 && f.techs.blackpowder && aiBombards < 3 && simRandom(world) < 0.48) {
          queueUnit(world, b, 'bombardCaravel');
        } else if (hCutters >= 2 && aiFlames < Math.max(4, hCutters + 1)) {
          queueUnit(world, b, 'flameBarge');
        } else if (hFlames >= 2 && aiPowders < 4 && simRandom(world) < 0.6) {
          queueUnit(world, b, 'powderSkiff');
        } else {
          const r = simRandom(world);
          const shipPick: UnitTypeId =
            r < 0.45 ? 'warCutter' : r < 0.78 ? 'flameBarge' : 'powderSkiff';
          queueUnit(world, b, shipPick);
        }
      }
      continue;
    }

    if (b.type === 'tradePost') {
      const wagonCount = world.units.filter(
        (u) => u.faction === fid && u.type === 'merchantWagon' && !u.dying,
      ).length;
      const wantWagons = f.aiTradeRequested ? 3 : 2;
      if (f.era >= 1 && !isTotalWar && wagonCount < wantWagons) {
        queueUnit(world, b, 'merchantWagon');
      }
      continue;
    }

    if (aiMilitary.length >= desiredArmyCap) continue;
    if (b.type === 'garrisonHall') {
      const wantUnit: UnitTypeId =
        (needSiegeEscorts || heavyHostileCav) && f.era >= 1
          ? 'lancer'
          : heavyHostileArchers && f.era >= 1 && simRandom(world) < 0.5
            ? 'swiftRunner'
            : 'swordsman';
      queueUnit(world, b, wantUnit);
    } else if (b.type === 'fletcherYard') {
      const wantUnit: UnitTypeId =
        heavyHostileArchers && simRandom(world) < 0.65
          ? 'javelineer'
          : f.era >= 3 && f.techs.blackpowder && (heavyHostileInf || simRandom(world) < 0.5)
            ? 'matchlockMarksman'
            : f.era >= 2 && (f.house === 'windsteppe' || simRandom(world) < 0.3)
              ? 'mountedArcher'
              : 'bowman';
      queueUnit(world, b, wantUnit);
    } else if (b.type === 'paddock') {
      if (f.era >= 2) {
        const pick: UnitTypeId =
          heavyHostileCav && simRandom(world) < 0.72
            ? 'dromedaryRider'
            : simRandom(world) < 0.28
              ? 'warTusker'
              : 'heavyLancer';
        queueUnit(world, b, pick);
      } else {
        queueUnit(world, b, 'outrider');
      }
    } else if (b.type === 'artificerYard') {
      const pick: UnitTypeId =
        heavyHostileArchers && simRandom(world) < 0.65
          ? 'stoneHurler'
          : f.era >= 3 && f.techs.blackpowder && simRandom(world) < 0.45
            ? 'fieldBombard'
            : simRandom(world) < 0.35
              ? 'ironcladRam'
              : simRandom(world) < 0.72
                ? 'stoneHurler'
                : 'boltThrower';
      queueUnit(world, b, pick);
    } else if (
      b.type === 'lorehall' &&
      aiMilitary.filter((u) => u.type === 'lorekeeper').length <
        (world.gameMode === 'standard_skirmish' ? 3 : 2)
    ) {
      queueUnit(world, b, 'lorekeeper');
    } else if (b.type === 'citadel') {
      const wantCatapult =
        f.era >= 3 && aiCatapults.length < (isTotalWar ? 3 : 2) && simRandom(world) < 0.42;
      const wantSapper = f.era >= 2 && simRandom(world) < 0.14;
      queueUnit(world, b, wantCatapult ? 'catapult' : wantSapper ? 'powderSapper' : uniqueUnit);
    }
  }

  // 7a. Lorekeepers collect neutral Golden Crownstones
  const aiLorehall = world.buildings.find(
    (b) => b.faction === fid && b.type === 'lorehall' && b.built,
  );
  if (aiLorehall) {
    const aiLorekeepers = world.units.filter(
      (u) => u.faction === fid && u.type === 'lorekeeper' && !u.dying && !u.garrisonedInId,
    );
    for (const lk of aiLorekeepers) {
      if (lk.carryingCrownstoneId && lk.order.type !== 'depositCrownstone') {
        lk.order = {type: 'depositCrownstone', targetId: aiLorehall.id};
        lk.path = findPath(
          world,
          lk.gx,
          lk.gy,
          aiLorehall.tx + aiLorehall.size * 0.5,
          aiLorehall.ty + aiLorehall.size * 0.5,
          fid,
          'land',
        );
      } else if (!lk.carryingCrownstoneId && lk.order.type === 'idle') {
        const loose = world.crownstones
          .filter((c) => !c.carrierUnitId && !c.garrisonedBuildingId)
          .sort(
            (a, b) =>
              Math.hypot(a.gx - lk.gx, a.gy - lk.gy) - Math.hypot(b.gx - lk.gx, b.gy - lk.gy),
          )[0];
        if (loose) {
          lk.order = {type: 'pickupCrownstone', targetId: loose.id};
          lk.path = findPath(world, lk.gx, lk.gy, loose.gx, loose.gy, fid, 'land');
        }
      }
    }
  }

  // 7b. Siege Escort Protection
  const escortIds = new Set<string>();
  if (aiCatapults.length > 0 && aiLancers.length > 0) {
    const perCat = Math.max(2, Math.min(4, Math.ceil(aiLancers.length / aiCatapults.length)));
    let cursor = 0;
    for (const cat of aiCatapults) {
      const escorts = aiLancers.slice(cursor, cursor + perCat);
      cursor += perCat;
      if (escorts.length === 0) break;
      const flanker = world.units.find(
        (u) =>
          isHostile(world, u.faction, fid) &&
          !u.dying &&
          !u.garrisonedInId &&
          Math.hypot(u.gx - cat.gx, u.gy - cat.gy) < 6.8,
      );
      escorts.forEach((esc, idx) => {
        escortIds.add(esc.id);
        if (flanker) {
          esc.order = {type: 'attackUnit', targetId: flanker.id};
          esc.path = findPath(world, esc.gx, esc.gy, flanker.gx, flanker.gy, fid);
        } else if (Math.hypot(esc.gx - cat.gx, esc.gy - cat.gy) > 2.6) {
          const ang = (idx / Math.max(1, escorts.length)) * Math.PI * 2;
          const tx = Math.max(1, Math.min(world.mapWidth - 2, cat.gx + Math.cos(ang) * 1.6));
          const ty = Math.max(1, Math.min(world.mapHeight - 2, cat.gy + Math.sin(ang) * 1.6));
          esc.order = {type: 'attackMove', gx: tx, gy: ty};
          esc.path = findPath(world, esc.gx, esc.gy, tx, ty, fid);
        }
      });
    }
  }

  // Peace Treaty: boom & train without attacking
  if (isTreatyActive(world)) return;

  // 7c. Naval Defense, Fleet Battles & Bombard Caravel Coastal Bombardment
  if (mapDef.hasWater && aiWarships.length > 0) {
    const aiWharf = world.buildings.find(
      (b) => b.faction === fid && b.type === 'timberWharf' && b.built,
    );
    const coastAnchorX = aiWharf ? aiWharf.tx + 1 : baseGx;
    const coastAnchorY = aiWharf ? aiWharf.ty + 1 : baseGy;

    const aiBombards = aiWarships.filter((s) => s.type === 'bombardCaravel');
    if (aiBombards.length > 0) {
      const coastalTargets = world.buildings
        .filter((b) => isHostile(world, b.faction, fid))
        .map((b) => {
          const cx = b.tx + b.size * 0.5;
          const cy = b.ty + b.size * 0.5;
          const nearWater = findNearestPassableTile(world, cx, cy, fid, 'naval', 11);
          const priority =
            b.type === 'citadel'
              ? 4
              : b.type === 'timberWharf'
                ? 3
                : b.type === 'keepHall' || b.type === 'stoneSpire'
                  ? 2
                  : 1;
          return {b, nearWater, priority};
        })
        .filter((item) => item.nearWater !== null)
        .sort((a, b) => b.priority - a.priority);

      if (coastalTargets.length > 0) {
        const pick = coastalTargets[0];
        for (const caravel of aiBombards) {
          if (caravel.order.type === 'idle' || caravel.order.type === 'move') {
            caravel.order = {type: 'attackBuilding', targetId: pick.b.id};
            caravel.path = findPath(
              world,
              caravel.gx,
              caravel.gy,
              pick.nearWater!.gx,
              pick.nearWater!.gy,
              fid,
              'naval',
            );
          }
        }
      }
    }

    const navalThreat = world.units.find(
      (u) =>
        isHostile(world, u.faction, fid) &&
        !u.dying &&
        UNIT_DEFS[u.type].domain === 'naval' &&
        Math.hypot(u.gx - coastAnchorX, u.gy - coastAnchorY) < 18,
    );
    if (navalThreat) {
      for (const ship of aiWarships) {
        if (ship.type === 'bombardCaravel') continue;
        if (ship.order.type === 'idle' || ship.order.type === 'move') {
          ship.order = {type: 'attackUnit', targetId: navalThreat.id};
          ship.path = findPath(world, ship.gx, ship.gy, navalThreat.gx, navalThreat.gy, fid, 'naval');
        }
      }
    } else if (f.aiAmphibious.stage !== 'ESCORTED_CROSSING') {
      f.aiNavalTimer -= tickDt * aggression;
      const minFleet = diff === 'hard' ? 4 : 3;
      if (f.aiNavalTimer <= 0 && aiWarships.length >= minFleet) {
        f.aiNavalTimer = (diff === 'hard' ? 28 : 42) / aggression;
        const hNavalTarget =
          world.units.find(
            (u) => isHostile(world, u.faction, fid) && !u.dying && UNIT_DEFS[u.type].domain === 'naval',
          ) ?? null;
        const hCoastalBld =
          world.buildings.find((b) => isHostile(world, b.faction, fid) && b.type === 'timberWharf') ??
          world.buildings.find((b) => isHostile(world, b.faction, fid) && b.type === 'citadel') ??
          world.buildings.find((b) => isHostile(world, b.faction, fid));
        if (hNavalTarget) {
          for (const ship of aiWarships) {
            if (ship.type === 'bombardCaravel') continue;
            ship.order = {type: 'attackUnit', targetId: hNavalTarget.id};
            ship.path = findPath(world, ship.gx, ship.gy, hNavalTarget.gx, hNavalTarget.gy, fid, 'naval');
          }
        } else if (hCoastalBld) {
          const cx = hCoastalBld.tx + hCoastalBld.size * 0.5;
          const cy = hCoastalBld.ty + hCoastalBld.size * 0.5;
          const raidWater = findNearestPassableTile(world, cx, cy, fid, 'naval', 11);
          if (raidWater) {
            for (const ship of aiWarships) {
              if (ship.type === 'bombardCaravel') {
                ship.order = {type: 'attackBuilding', targetId: hCoastalBld.id};
              } else {
                ship.order = {type: 'attackMove', gx: raidWater.gx, gy: raidWater.gy};
              }
              ship.path = findPath(world, ship.gx, ship.gy, raidWater.gx, raidWater.gy, fid, 'naval');
            }
          }
        }
      }
    }
  }

  // 8. Defend own base if hostiles intrude
  const intruder = world.units.find(
    (u) =>
      isHostile(world, u.faction, fid) &&
      !u.dying &&
      UNIT_DEFS[u.type].domain === 'land' &&
      Math.hypot(u.gx - baseGx, u.gy - baseGy) < 16,
  );
  if (intruder) {
    const defenders = aiMilitary.filter(
      (u) => !u.garrisonedInId && !escortIds.has(u.id) && (u.order.type === 'idle' || u.order.type === 'move'),
    );
    if (defenders.length > 0) {
      issueSmartCommand(world, defenders.map((d) => d.id), intruder.gx, intruder.gy, fid);
    }
    return;
  }

  // 9. Amphibious 4-Stage Invasion Machine & Land Attack Waves
  const targetBld = chooseHostileTargetBuilding(world, fid, baseGx, baseGy, isCrownGuard);
  if (!targetBld) return;
  const isTargetMonument = targetBld.type === 'grandMonument';
  const tGx = targetBld.tx + targetBld.size * 0.5;
  const tGy = targetBld.ty + targetBld.size * 0.5;

  if (mapDef.hasWater) {
    // Keep any already-landed idle troops on enemy island pushing into enemy targets
    for (const u of aiMilitary) {
      if (!u.garrisonedInId && Math.hypot(u.gx - tGx, u.gy - tGy) < 24 && u.order.type === 'idle') {
        u.order = {type: 'attackMove', gx: tGx, gy: tGy};
        u.currentOrder = 'ATTACK_MOVE';
        u.path = findPath(world, u.gx, u.gy, tGx, tGy, fid, 'land');
      }
    }

    updateAiAmphibiousMachine(
      world,
      fid,
      tickDt,
      aiMilitary,
      aiWarships,
      baseGx,
      baseGy,
      targetBld,
    );
    if (mapDef.requiresTransport) return;
  }

  // Don't pull units currently staging/embarking in an active amphibious op
  const reservedAmphibIds = new Set<string>(
    f.aiAmphibious.stage === 'STAGING' || f.aiAmphibious.stage === 'EMBARKING'
      ? f.aiAmphibious.squadUnitIds
      : [],
  );

  f.aiWaveTimer -= tickDt * aggression;
  const minWaveSize = isTotalWar
    ? diff === 'hard'
      ? 11
      : 8
    : diff === 'hard'
      ? 7
      : diff === 'moderate'
        ? 5
        : 4;
  const effectiveMinWave = isTargetMonument ? Math.min(4, minWaveSize) : minWaveSize;
  const strikePool = aiMilitary.filter(
    (u) => !u.garrisonedInId && !escortIds.has(u.id) && !reservedAmphibIds.has(u.id),
  );
  if ((f.aiWaveTimer <= 0 || isTargetMonument) && strikePool.length >= effectiveMinWave) {
    f.aiWaveTimer =
      (isTotalWar
        ? diff === 'hard'
          ? 24
          : diff === 'moderate'
            ? 32
            : 44
        : diff === 'hard'
          ? 42
          : diff === 'moderate'
            ? 58
            : 78) / aggression;
    const strikeGroup = strikePool.slice(
      0,
      Math.max(effectiveMinWave, Math.floor(strikePool.length * 0.8)),
    );
    for (const u of strikeGroup) {
      u.order = {type: 'attackMove', gx: tGx, gy: tGy};
      u.currentOrder = 'ATTACK_MOVE';
      u.path = findPath(world, u.gx, u.gy, tGx, tGy, fid, 'land');
    }
  }
}
