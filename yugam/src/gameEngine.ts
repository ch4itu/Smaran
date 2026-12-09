import {
  BASTION_ERA_BUILDINGS,
  BUILDING_DEFS,
  BuildingTypeId,
  CostBundle,
  createSlotsForPreset,
  DEFAULT_MATCH_SETTINGS,
  ELEVATION_STEP_PX,
  ERA_DEFS,
  EraIndex,
  FRONTIER_ERA_BUILDINGS,
  GameModeId,
  getConfig,
  HOUSE_DEFS,
  HouseId,
  LobbySlot,
  MapTypeId,
  MatchSettings,
  MovementDomain,
  PopCapOption,
  resolveMapDimensions,
  SETTLEMENT_ERA_BUILDINGS,
  STARTING_RESOURCES_DEFS,
  TEAM_COLOR_DEFS,
  TECH_DEFS,
  TechId,
  TERRAIN_BY_CODE,
  TERRAIN_CODE,
  TERRAIN_DEFS,
  TerrainDef,
  THEME,
  TILE_H,
  TILE_W,
  UNIT_DEFS,
  UnitTierStats,
  UnitTypeId,
} from './constants';
import {
  runAiAllyMonitor,
  runAiBrainForFaction,
  runAiEcoWatchdog,
  runAiRaidSurvival,
} from './aiBrain';
import {
  AmphibiousOpState,
  AnimFsmState,
  BuildingEntity,
  CommandMarker,
  CommandTargetMode,
  Difficulty,
  FactionId,
  FactionState,
  FormationType,
  getLocalFactionId,
  MinimapFilterMode,
  NEUTRAL_FACTION,
  PersistentOrderState,
  PLAYER_FACTION,
  Projectile,
  ResourceNode,
  ResourceType,
  UnitEntity,
  UnitOrder,
  UnitOrderType,
  UnitStance,
  VfxParticle,
  WallLineTile,
  WildlifeEntity,
  WorldState,
} from './gameTypes';
import {generateSymmetricalMap} from './mapGenerator';
import {SpriteAnimationState} from './SpriteRenderer';
import {gameAudio} from './utils/helper';
import {DMath} from './detMath';

// Same maths on every browser (see detMath.ts).
const Math = DMath;

// Shared, seeded randomness for anything that changes the match. Every player's
// browser draws the same numbers in the same order. Math.random stays only for
// looks and sounds that never feed back into the match.
export function simRandom(world: WorldState): number {
  let a = (world.rngState = (world.rngState + 0x6d2b79f5) >>> 0);
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}

// ============================================================================
// DYNAMIC SPATIAL HASH GRID (ANY W×H UP TO 400×400, ZERO-ALLOC PER TICK)
// ============================================================================
const SPATIAL_CELL_SIZE = 4;

class UnitSpatialHash {
  private cols = 0;
  private rows = 0;
  private cellCount = 0;
  private cells: UnitEntity[][] = [];

  ensureSize(mapWidth: number, mapHeight: number): void {
    const neededCols = Math.max(8, Math.ceil(mapWidth / SPATIAL_CELL_SIZE));
    const neededRows = Math.max(8, Math.ceil(mapHeight / SPATIAL_CELL_SIZE));
    if (neededCols !== this.cols || neededRows !== this.rows) {
      this.cols = neededCols;
      this.rows = neededRows;
      this.cellCount = neededCols * neededRows;
      this.cells = Array.from({length: this.cellCount}, () => []);
    }
  }

  rebuild(units: UnitEntity[], mapWidth: number, mapHeight: number): void {
    this.ensureSize(mapWidth, mapHeight);
    for (let i = 0; i < this.cellCount; i++) {
      this.cells[i].length = 0;
    }
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.dying || u.garrisonedInId) continue;
      const cx = Math.max(0, Math.min(this.cols - 1, Math.floor(u.gx / SPATIAL_CELL_SIZE)));
      const cy = Math.max(0, Math.min(this.rows - 1, Math.floor(u.gy / SPATIAL_CELL_SIZE)));
      this.cells[cy * this.cols + cx].push(u);
    }
  }

  forEachInRadius(
    gx: number,
    gy: number,
    radius: number,
    visitor: (u: UnitEntity) => void,
  ): void {
    if (this.cellCount === 0) return;
    const minCx = Math.max(0, Math.floor((gx - radius) / SPATIAL_CELL_SIZE));
    const maxCx = Math.min(this.cols - 1, Math.floor((gx + radius) / SPATIAL_CELL_SIZE));
    const minCy = Math.max(0, Math.floor((gy - radius) / SPATIAL_CELL_SIZE));
    const maxCy = Math.min(this.rows - 1, Math.floor((gy + radius) / SPATIAL_CELL_SIZE));
    const r2 = radius * radius;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * this.cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.cells[rowOffset + cx];
        for (let i = 0; i < bucket.length; i++) {
          const u = bucket[i];
          const dx = u.gx - gx;
          const dy = u.gy - gy;
          if (dx * dx + dy * dy <= r2) {
            visitor(u);
          }
        }
      }
    }
  }
}

const unitSpatialGrid = new UnitSpatialHash();

// Flat O(1) lookup from tile index (y * mapWidth + x) -> solid land ResourceNode index (-1 if none)
let solidResourceTileMap = new Int32Array(0);
let solidResourceTileMapW = 0;
let solidResourceTileMapH = 0;

function ensureSolidResourceMap(mapWidth: number, mapHeight: number): void {
  const needed = mapWidth * mapHeight;
  if (
    solidResourceTileMapW !== mapWidth ||
    solidResourceTileMapH !== mapHeight ||
    solidResourceTileMap.length !== needed
  ) {
    solidResourceTileMapW = mapWidth;
    solidResourceTileMapH = mapHeight;
    solidResourceTileMap = new Int32Array(needed);
  }
  solidResourceTileMap.fill(-1);
}

// Reusable A* scratch buffers (lazily sized to exact mapWidth * mapHeight, supports up to 400×400!)
let astarCapacity = 0;
let astarGScore = new Float32Array(0);
let astarCameFrom = new Int32Array(0);
let astarClosedStamp = new Uint32Array(0);
let astarOpenStamp = new Uint32Array(0);
let astarRunStamp = 1;
let astarHeapIdx = new Int32Array(0);
let astarHeapF = new Float32Array(0);

function ensureAstarCapacity(needed: number): void {
  if (needed <= astarCapacity) return;
  astarCapacity = needed;
  astarGScore = new Float32Array(needed);
  astarCameFrom = new Int32Array(needed);
  astarClosedStamp = new Uint32Array(needed);
  astarOpenStamp = new Uint32Array(needed);
  astarHeapIdx = new Int32Array(needed);
  astarHeapF = new Float32Array(needed);
  astarRunStamp = 1;
}

export function isTreatyActive(world: WorldState): boolean {
  return world.treatyRemaining > 0;
}

export function isInfiniteResources(world: WorldState): boolean {
  return world.settings.startingResources === 'infinite';
}

export function isCrownGuardActive(world: WorldState): boolean {
  return (
    world.gameMode === 'crown_guard' ||
    world.settings.victoryCondition === 'crown_guard'
  );
}

// ============================================================================
// GENERALIZED MULTI-FACTION DIPLOMACY & TEAM HELPERS
// ============================================================================

export function getFaction(
  world: WorldState,
  factionId: FactionId,
): FactionState | undefined {
  if (factionId < 0 || factionId >= world.factions.length) return undefined;
  return world.factions[factionId];
}

export function getTeamKey(world: WorldState, factionId: FactionId): string {
  const f = getFaction(world, factionId);
  if (!f) return 'neutral';
  return f.team === 'FFA' ? `solo_${f.id}` : `team_${f.team}`;
}

export function getTeamLabel(world: WorldState, teamKey: string): string {
  if (teamKey.startsWith('team_')) {
    return `Team ${teamKey.slice(5)}`;
  }
  if (teamKey.startsWith('solo_')) {
    const id = Number(teamKey.slice(5));
    const f = getFaction(world, id);
    return f ? HOUSE_DEFS[f.house].name : 'Contender';
  }
  return 'Neutral';
}

export function isAllied(
  world: WorldState,
  a: FactionId,
  b: FactionId,
): boolean {
  if (a === b) return true;
  if (a < 0 || b < 0) return false;
  const fa = world.factions[a];
  const fb = world.factions[b];
  if (!fa || !fb) return false;
  return fa.team !== 'FFA' && fa.team === fb.team;
}

export function isHostile(
  world: WorldState,
  a: FactionId,
  b: FactionId,
): boolean {
  if (a < 0 || b < 0) return false;
  return !isAllied(world, a, b);
}

export function getTeamCrownstoneCount(
  world: WorldState,
  teamKey: string,
): number {
  let total = 0;
  for (const f of world.factions) {
    if (getTeamKey(world, f.id) === teamKey) {
      total += getFactionCrownstoneCount(world, f.id);
    }
  }
  return total;
}

export function resignPlayerMatch(
  world: WorldState,
  actorFaction: FactionId = getLocalFactionId(world),
): void {
  if (world.outcome !== 'playing') return;
  const humanCount = world.factions.filter((f) => f.isHuman).length;
  if (humanCount > 1) {
    const f = getFaction(world, actorFaction);
    if (f && !f.eliminated) {
      f.resigned = true;
      eliminateFaction(world, actorFaction, 'resignation');
    }
    return;
  }
  recordTimelineSample(world);
  world.playerSpectating = false;
  world.victoryReason = 'resignation';
  world.outcome = 'defeat';
}

export function syncLocalPerspective(world: WorldState): void {
  const localFid = getLocalFactionId(world);
  const lf = world.factions[localFid];
  if (!lf) return;
  const pTeam = getTeamKey(world, localFid);
  const survivingTeams = new Set<string>();
  let anyAlliedAlive = false;
  for (const f of world.factions) {
    if (!f.eliminated) {
      survivingTeams.add(getTeamKey(world, f.id));
      if (f.id !== localFid && isAllied(world, f.id, localFid)) {
        anyAlliedAlive = true;
      }
    }
  }
  if (lf.eliminated && anyAlliedAlive && !world.playerSpectating) {
    world.playerSpectating = true;
    world.selectedUnitIds = [];
    setSelectedBuildings(world, []);
  }
  if (world.winningTeamKey) {
    world.outcome = world.winningTeamKey === pTeam ? 'victory' : 'defeat';
  } else if (!survivingTeams.has(pTeam)) {
    world.outcome = 'defeat';
  } else if (survivingTeams.size === 1 && survivingTeams.has(pTeam)) {
    world.outcome = 'victory';
  }
}

// ============================================================================
// OBJECT POOLS FOR PROJECTILES & PARTICLES
// ============================================================================
function createBlankProjectile(): Projectile {
  return {
    id: '',
    faction: PLAYER_FACTION,
    kind: 'arrow',
    gx: 0,
    gy: 0,
    startGx: 0,
    startGy: 0,
    targetGx: 0,
    targetGy: 0,
    targetId: undefined,
    targetKind: undefined,
    progress: 0,
    duration: 0.5,
    arcHeight: 30,
    attackerElev: 0,
    damage: 1,
    damageType: 'pierce',
    bonusVsCavalry: undefined,
    bonusVsRanged: undefined,
    bonusVsInfantry: undefined,
    bonusVsBuildings: undefined,
    bonusVsSiege: undefined,
    bonusVsSupport: undefined,
    bonusVsShips: undefined,
    bonusVsCutters: undefined,
    splashRadius: undefined,
    clearsTrees: undefined,
    linePierce: undefined,
    piercedIds: [],
  };
}

function createBlankParticle(): VfxParticle {
  return {
    gx: 0,
    gy: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 4,
    color: '#FFFFFF',
    life: 0,
    maxLife: 0.5,
    kind: 'spark',
  };
}

function createBlankCommandMarker(): CommandMarker {
  return {
    gx: 0,
    gy: 0,
    color: '#4ADE80',
    timer: 0,
    maxTimer: 0.6,
    kind: 'move',
  };
}

export function mapOrderTypeToPersistentOrder(
  type: UnitOrderType,
): PersistentOrderState {
  switch (type) {
    case 'idle':
      return 'NONE';
    case 'move':
    case 'autoScout':
      return 'MOVE';
    case 'attackMove':
      return 'ATTACK_MOVE';
    case 'patrol':
      return 'PATROL';
    case 'attackUnit':
    case 'attackBuilding':
    case 'attackGround':
    case 'convertUnit':
    case 'healUnit':
      return 'ATTACK';
    case 'gatherNode':
    case 'gatherWildlife':
    case 'gatherCropland':
    case 'gatherFishWeir':
    case 'returnResource':
    case 'pickupCrownstone':
    case 'depositCrownstone':
      return 'GATHER';
    case 'build':
      return 'BUILD';
    case 'repair':
      return 'REPAIR';
    case 'garrisonBuilding':
    case 'garrisonRam':
      return 'GARRISON';
    case 'boardTransport':
      return 'BOARD';
    case 'unloadTransport':
      return 'UNLOAD';
    case 'tradeRun':
    case 'landTradeRun':
      return 'TRADE';
  }
}

export function spawnCommandMarker(
  world: WorldState,
  gx: number,
  gy: number,
  kind: 'move' | 'attack' | 'gather',
  customColor?: string,
): void {
  let m = world.freeCommandMarkers.pop();
  if (!m) {
    if (world.commandMarkers.length >= 48) {
      m = world.commandMarkers.shift()!;
    } else {
      m = createBlankCommandMarker();
    }
  }
  m.gx = gx;
  m.gy = gy;
  m.kind = kind;
  m.timer = 0;
  m.maxTimer = kind === 'attack' ? 0.68 : kind === 'gather' ? 0.7 : 0.62;
  m.color =
    customColor ??
    (kind === 'attack'
      ? '#EF4444'
      : kind === 'gather'
        ? '#FACC15'
        : '#4ADE80');
  world.commandMarkers.push(m);
}

function distToBuildingEdge(gx: number, gy: number, b: BuildingEntity): number {
  const closestX = Math.max(b.tx, Math.min(b.tx + b.size, gx));
  const closestY = Math.max(b.ty, Math.min(b.ty + b.size, gy));
  return Math.hypot(gx - closestX, gy - closestY);
}

function getResourceObstacleRadius(kind: ResourceNode['kind']): number {
  if (kind === 'tree') return 0.34;
  if (kind === 'shoreFish' || kind === 'deepFish') return 0.45;
  return 0.42;
}

function distToResourceEdge(gx: number, gy: number, r: ResourceNode): number {
  return Math.max(0, Math.hypot(r.gx - gx, r.gy - gy) - getResourceObstacleRadius(r.kind));
}

/**
 * Enforces authentic resource-specific drop-off rules:
 * - Must be 100% completed (`built && buildProgress >= 1 && hp > 0`) and owned by the settler's faction.
 * - wood -> Keep Hall or Timber Sawmill
 * - food -> Keep Hall or Highland Granary (+ Timber Wharf ONLY for Shore Fish / Fishing Skiffs)
 * - gold / stone -> Keep Hall or Stone Ore Depot
 */
export function isValidDropOffBuilding(
  b: BuildingEntity,
  faction: FactionId,
  carryType: ResourceType,
  fromShoreFish: boolean,
  isSkiff: boolean,
): boolean {
  if (b.faction !== faction || !b.built || b.buildProgress < 1 || b.hp <= 0) {
    return false;
  }
  if (isSkiff) {
    return carryType === 'food' && b.type === 'timberWharf';
  }
  if (carryType === 'wood') {
    return b.type === 'keepHall' || b.type === 'sawmill';
  }
  if (carryType === 'food') {
    if (b.type === 'keepHall' || b.type === 'granary') return true;
    if (fromShoreFish && b.type === 'timberWharf') return true;
    return false;
  }
  if (carryType === 'gold' || carryType === 'stone') {
    return b.type === 'keepHall' || b.type === 'oreDepot';
  }
  return false;
}

function clearCarryIfSwitchingResource(
  u: UnitEntity,
  nextRes: ResourceType,
  fromFish = false,
): void {
  if (u.carryType && u.carryType !== nextRes) {
    u.carryAmount = 0;
    u.carryType = nextRes;
    u.carryFromFish = fromFish;
  } else if (!u.carryType) {
    u.carryType = nextRes;
    u.carryFromFish = fromFish;
  } else {
    // Same-type retargeting preserves the current pocket!
    u.carryFromFish = fromFish;
  }
}

function depleteResourceNode(world: WorldState, node: ResourceNode): void {
  const rIdx = world.resources.findIndex((r) => r.id === node.id);
  if (rIdx !== -1) {
    world.resources.splice(rIdx, 1);
  }
  const ttx = Math.max(0, Math.min(world.mapWidth - 1, Math.floor(node.gx)));
  const tty = Math.max(0, Math.min(world.mapHeight - 1, Math.floor(node.gy)));
  if (node.kind === 'tree') {
    if (world.felledStumps.length >= 256) {
      const oldest = world.felledStumps.shift();
      if (oldest) {
        world.dirtyTerrainTiles.push({
          tx: Math.max(0, Math.min(world.mapWidth - 1, Math.floor(oldest.gx))),
          ty: Math.max(0, Math.min(world.mapHeight - 1, Math.floor(oldest.gy))),
        });
      }
    }
    world.felledStumps.push({
      gx: node.gx,
      gy: node.gy,
      timer: 180.0,
      maxTimer: 180.0,
      variant: node.variant,
    });
    if (world.terrain[tty * world.mapWidth + ttx] === TERRAIN_CODE.forest) {
      world.terrain[tty * world.mapWidth + ttx] = TERRAIN_CODE.grass;
    }
    // Always dirty-update ONLY this tree's 16x16 terrain chunk so canopy shadow swaps to mossy cut stump!
    world.dirtyTerrainTiles.push({tx: ttx, ty: tty});
  } else {
    world.dirtyTerrainTiles.push({tx: ttx, ty: tty});
  }
  if (node.kind !== 'shoreFish' && node.kind !== 'deepFish') {
    rebuildBlockedGrid(world);
  }
}

function assignAutoWorkAfterConstruction(
  world: WorldState,
  u: UnitEntity,
  b: BuildingEntity,
): void {
  if (u.orderQueue.length > 0) {
    advanceQueuedOrder(world, u);
    return;
  }
  const cx = b.tx + b.size * 0.5;
  const cy = b.ty + b.size * 0.5;
  if (b.type === 'cropland' && u.type === 'settler') {
    clearCarryIfSwitchingResource(u, 'food', false);
    u.order = {type: 'gatherCropland', targetId: b.id, gx: cx, gy: cy};
    u.currentOrder = 'GATHER';
    u.lastGatherTargetId = b.id;
    u.lastGatherKind = 'cropland';
    u.lastGatherResourceType = 'food';
    u.lastGatherNodeKind = null;
    u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, 'land');
    return;
  }
  if (b.type === 'fishWeir' && u.type === 'fishingSkiff') {
    clearCarryIfSwitchingResource(u, 'food', true);
    u.order = {type: 'gatherFishWeir', targetId: b.id, gx: cx, gy: cy};
    u.currentOrder = 'GATHER';
    u.lastGatherTargetId = b.id;
    u.lastGatherKind = 'fishWeir';
    u.lastGatherResourceType = 'food';
    u.lastGatherNodeKind = null;
    u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, 'naval');
    return;
  }
  if (u.type === 'settler') {
    if (b.type === 'sawmill') {
      const nearTree = findNearestResource(world, cx, cy, 'wood', 'tree', 10);
      if (nearTree) {
        clearCarryIfSwitchingResource(u, 'wood', false);
        u.order = {type: 'gatherNode', targetId: nearTree.id, gx: nearTree.gx, gy: nearTree.gy};
        u.currentOrder = 'GATHER';
        u.lastGatherTargetId = nearTree.id;
        u.lastGatherKind = 'node';
        u.lastGatherResourceType = 'wood';
        u.lastGatherNodeKind = nearTree.kind;
        const peri =
          findOpenPerimeterApproachPoint(world, u, nearTree.gx, nearTree.gy, getResourceObstacleRadius(nearTree.kind) + 0.55, 'land') ??
          {gx: nearTree.gx, gy: nearTree.gy};
        u.path = findPath(world, u.gx, u.gy, peri.gx, peri.gy, u.faction, 'land');
        return;
      }
    } else if (b.type === 'oreDepot') {
      const nearGold = findNearestResource(world, cx, cy, 'gold', 'gold', 10);
      const nearStone = findNearestResource(world, cx, cy, 'stone', 'stone', 10);
      let pick: ResourceNode | null = null;
      if (nearGold && nearStone) {
        const dg = Math.hypot(nearGold.gx - cx, nearGold.gy - cy);
        const ds = Math.hypot(nearStone.gx - cx, nearStone.gy - cy);
        pick = dg <= ds ? nearGold : nearStone;
      } else {
        pick = nearGold ?? nearStone;
      }
      if (pick) {
        clearCarryIfSwitchingResource(u, pick.resourceType, false);
        u.order = {type: 'gatherNode', targetId: pick.id, gx: pick.gx, gy: pick.gy};
        u.currentOrder = 'GATHER';
        u.lastGatherTargetId = pick.id;
        u.lastGatherKind = 'node';
        u.lastGatherResourceType = pick.resourceType;
        u.lastGatherNodeKind = pick.kind;
        const peri =
          findOpenPerimeterApproachPoint(world, u, pick.gx, pick.gy, getResourceObstacleRadius(pick.kind) + 0.55, 'land') ??
          {gx: pick.gx, gy: pick.gy};
        u.path = findPath(world, u.gx, u.gy, peri.gx, peri.gy, u.faction, 'land');
        return;
      }
    } else if (b.type === 'granary') {
      const nearBerry = findNearestResource(world, cx, cy, 'food', 'berry', 10);
      const nearWild = findNearestWildlife(world, cx, cy, u.faction, 10);
      const nearCrop = world.buildings
        .filter((cb) => cb.faction === u.faction && cb.type === 'cropland' && cb.built && (cb.foodLeft ?? 0) > 0)
        .sort(
          (a, b2) =>
            Math.hypot(a.tx + a.size * 0.5 - cx, a.ty + a.size * 0.5 - cy) -
            Math.hypot(b2.tx + b2.size * 0.5 - cx, b2.ty + b2.size * 0.5 - cy),
        )[0];
      const dBerry = nearBerry ? Math.hypot(nearBerry.gx - cx, nearBerry.gy - cy) : Infinity;
      const dWild = nearWild ? Math.hypot(nearWild.gx - cx, nearWild.gy - cy) : Infinity;
      const dCrop = nearCrop
        ? Math.hypot(nearCrop.tx + nearCrop.size * 0.5 - cx, nearCrop.ty + nearCrop.size * 0.5 - cy)
        : Infinity;
      const minD = Math.min(dBerry, dWild, dCrop);
      if (minD < 10.5) {
        clearCarryIfSwitchingResource(u, 'food', false);
        if (minD === dBerry && nearBerry) {
          u.order = {type: 'gatherNode', targetId: nearBerry.id, gx: nearBerry.gx, gy: nearBerry.gy};
          u.currentOrder = 'GATHER';
          u.lastGatherTargetId = nearBerry.id;
          u.lastGatherKind = 'node';
          u.lastGatherResourceType = 'food';
          u.lastGatherNodeKind = nearBerry.kind;
          const peri =
            findOpenPerimeterApproachPoint(world, u, nearBerry.gx, nearBerry.gy, getResourceObstacleRadius(nearBerry.kind) + 0.55, 'land') ??
            {gx: nearBerry.gx, gy: nearBerry.gy};
          u.path = findPath(world, u.gx, u.gy, peri.gx, peri.gy, u.faction, 'land');
          return;
        }
        if (minD === dWild && nearWild) {
          u.order = {type: 'gatherWildlife', targetId: nearWild.id, gx: nearWild.gx, gy: nearWild.gy};
          u.currentOrder = 'GATHER';
          u.lastGatherTargetId = nearWild.id;
          u.lastGatherKind = 'wildlife';
          u.lastGatherResourceType = 'food';
          u.lastGatherNodeKind = null;
          u.path = findPath(world, u.gx, u.gy, nearWild.gx, nearWild.gy, u.faction, 'land');
          return;
        }
        if (nearCrop) {
          const ccx = nearCrop.tx + nearCrop.size * 0.5;
          const ccy = nearCrop.ty + nearCrop.size * 0.5;
          u.order = {type: 'gatherCropland', targetId: nearCrop.id, gx: ccx, gy: ccy};
          u.currentOrder = 'GATHER';
          u.lastGatherTargetId = nearCrop.id;
          u.lastGatherKind = 'cropland';
          u.lastGatherResourceType = 'food';
          u.lastGatherNodeKind = null;
          u.path = findPath(world, u.gx, u.gy, ccx, ccy, u.faction, 'land');
          return;
        }
      }
    }
  }
  u.order = {type: 'idle'};
  u.currentOrder = 'NONE';
  u.path = [];
}

function restoreSettlerWorkMemory(world: WorldState, u: UnitEntity): boolean {
  if (u.type !== 'settler') return false;
  const mem = u.savedWorkOrder ?? null;
  u.savedWorkOrder = null;

  if (mem) {
    if (mem.type === 'build' && mem.targetId) {
      const b = world.buildings.find((x) => x.id === mem.targetId && x.faction === u.faction && !x.built && x.hp > 0);
      if (b) {
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        u.order = {type: 'build', targetId: b.id, gx: cx, gy: cy};
        u.currentOrder = 'BUILD';
        u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, 'land');
        return true;
      }
    } else if (mem.type === 'repair' && mem.targetId) {
      const b = world.buildings.find((x) => x.id === mem.targetId && x.faction === u.faction && x.built && x.hp < x.maxHp);
      if (b) {
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        u.order = {type: 'repair', targetId: b.id, gx: cx, gy: cy};
        u.currentOrder = 'REPAIR';
        u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, 'land');
        return true;
      }
    } else if (mem.type === 'gatherNode' && mem.targetId) {
      const node = world.resources.find((r) => r.id === mem.targetId && r.amount > 0);
      if (node) {
        u.order = {type: 'gatherNode', targetId: node.id, gx: node.gx, gy: node.gy};
        u.currentOrder = 'GATHER';
        u.lastGatherTargetId = node.id;
        u.lastGatherKind = 'node';
        u.lastGatherResourceType = node.resourceType;
        u.lastGatherNodeKind = node.kind;
        u.path = findPath(world, u.gx, u.gy, node.gx, node.gy, u.faction, 'land');
        return true;
      }
      retargetDepletedSettler(world, u);
      return u.order.type !== 'idle';
    } else if (mem.type === 'gatherWildlife' && mem.targetId) {
      const w = world.wildlife.find((x) => x.id === mem.targetId && x.foodAmount > 0);
      if (w) {
        u.order = {type: 'gatherWildlife', targetId: w.id, gx: w.gx, gy: w.gy};
        u.currentOrder = 'GATHER';
        u.lastGatherTargetId = w.id;
        u.lastGatherKind = 'wildlife';
        u.lastGatherResourceType = 'food';
        u.path = findPath(world, u.gx, u.gy, w.gx, w.gy, u.faction, 'land');
        return true;
      }
      retargetDepletedSettler(world, u);
      return u.order.type !== 'idle';
    } else if (mem.type === 'gatherCropland' && mem.targetId) {
      const crop = world.buildings.find((b) => b.id === mem.targetId && b.type === 'cropland' && b.built && (b.foodLeft ?? 0) > 0);
      if (crop) {
        const cx = crop.tx + crop.size * 0.5;
        const cy = crop.ty + crop.size * 0.5;
        u.order = {type: 'gatherCropland', targetId: crop.id, gx: cx, gy: cy};
        u.currentOrder = 'GATHER';
        u.lastGatherTargetId = crop.id;
        u.lastGatherKind = 'cropland';
        u.lastGatherResourceType = 'food';
        u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, 'land');
        return true;
      }
    } else if (mem.type === 'returnResource' && u.carryAmount > 0 && u.carryType) {
      sendSettlerToDropOff(world, u);
      return u.order.type !== 'idle';
    }
  }

  if (u.lastGatherTargetId) {
    if (u.lastGatherKind === 'node') {
      const node = world.resources.find((r) => r.id === u.lastGatherTargetId && r.amount > 0);
      if (node) {
        u.order = {type: 'gatherNode', targetId: node.id, gx: node.gx, gy: node.gy};
        u.currentOrder = 'GATHER';
        u.path = findPath(world, u.gx, u.gy, node.gx, node.gy, u.faction, 'land');
        return true;
      }
      retargetDepletedSettler(world, u);
      return u.order.type !== 'idle';
    }
    if (u.lastGatherKind === 'wildlife') {
      const w = world.wildlife.find((x) => x.id === u.lastGatherTargetId && x.foodAmount > 0);
      if (w) {
        u.order = {type: 'gatherWildlife', targetId: w.id, gx: w.gx, gy: w.gy};
        u.currentOrder = 'GATHER';
        u.path = findPath(world, u.gx, u.gy, w.gx, w.gy, u.faction, 'land');
        return true;
      }
    }
    if (u.lastGatherKind === 'cropland') {
      const crop = world.buildings.find((cb) => cb.id === u.lastGatherTargetId && cb.built && (cb.foodLeft ?? 0) > 0);
      if (crop) {
        const cx = crop.tx + crop.size * 0.5;
        const cy = crop.ty + crop.size * 0.5;
        u.order = {type: 'gatherCropland', targetId: crop.id, gx: cx, gy: cy};
        u.currentOrder = 'GATHER';
        u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, 'land');
        return true;
      }
    }
  }
  return false;
}

function findOpenPerimeterApproachPoint(
  world: WorldState,
  u: UnitEntity,
  targetCx: number,
  targetCy: number,
  ringRadius: number,
  domain: MovementDomain,
  preferredDir = 0,
): {gx: number; gy: number} | null {
  const baseAng = Math.atan2(u.gy - targetCy, u.gx - targetCx);
  const steps = 12;
  let best: {gx: number; gy: number} | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < steps; i++) {
    const k = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 === 1 ? 1 : -1);
    const dirBias = preferredDir !== 0 ? preferredDir : u.flankDir || 1;
    const ang = baseAng + (k * dirBias * Math.PI * 2) / steps;
    const cx = Math.max(1, Math.min(world.mapWidth - 2, targetCx + Math.cos(ang) * ringRadius));
    const cy = Math.max(1, Math.min(world.mapHeight - 2, targetCy + Math.sin(ang) * ringRadius));
    const tx = Math.floor(cx);
    const ty = Math.floor(cy);
    if (isTileBlockedForDomain(world, tx, ty, u.faction, domain)) continue;

    let crowdCount = 0;
    unitSpatialGrid.forEachInRadius(cx, cy, 0.92, (other) => {
      if (other.id !== u.id && !other.dying && !other.garrisonedInId) {
        crowdCount++;
      }
    });
    const distFromSelf = Math.hypot(cx - u.gx, cy - u.gy);
    // Prefer open adjacent sides over the jammed side directly in front of the unit
    const anglePenalty = i === 0 ? 0.65 : 0;
    const score = distFromSelf + crowdCount * 2.5 + anglePenalty;
    if (score < bestScore) {
      bestScore = score;
      best = {gx: cx, gy: cy};
    }
  }
  return best;
}

function findOpenAlternateResourceNode(
  world: WorldState,
  u: UnitEntity,
  currentNode: ResourceNode,
  maxRadius = 4.0,
): ResourceNode | null {
  let best: ResourceNode | null = null;
  let bestScore = Infinity;
  for (const r of world.resources) {
    if (r.id === currentNode.id || r.amount <= 0) continue;
    if (r.resourceType !== currentNode.resourceType) continue;
    if (r.kind === 'deepFish' || r.kind === 'shoreFish') continue;
    const dFromNode = Math.hypot(r.gx - currentNode.gx, r.gy - currentNode.gy);
    const dFromUnit = Math.hypot(r.gx - u.gx, r.gy - u.gy);
    if (dFromNode > maxRadius && dFromUnit > maxRadius) continue;

    let nearbyWorkers = 0;
    unitSpatialGrid.forEachInRadius(r.gx, r.gy, 1.7, (other) => {
      if (
        other.id !== u.id &&
        !other.dying &&
        !other.garrisonedInId &&
        other.faction === u.faction &&
        other.type === 'settler'
      ) {
        nearbyWorkers++;
      }
    });
    if (nearbyWorkers >= 3) continue;
    const kindBonus = r.kind === currentNode.kind ? -0.8 : 0;
    const score = dFromUnit + nearbyWorkers * 1.9 + kindBonus;
    if (score < bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best;
}

function findAdjacentMeleeEnemy(
  world: WorldState,
  u: UnitEntity,
  radius: number,
  excludeId?: string,
): UnitEntity | null {
  let best: UnitEntity | null = null;
  let bestD = radius + 0.001;
  const uDomain = UNIT_DEFS[u.type].domain;
  unitSpatialGrid.forEachInRadius(u.gx, u.gy, radius, (other) => {
    if (
      other.id === excludeId ||
      other.dying ||
      other.garrisonedInId ||
      !isHostile(world, other.faction, u.faction)
    ) {
      return;
    }
    const oTerrain = getTerrainAt(world, other.gx, other.gy);
    if (uDomain === 'land' && !oTerrain.passableBy.land) return;
    if (uDomain === 'naval' && !oTerrain.passableBy.naval) return;
    const d = Math.hypot(other.gx - u.gx, other.gy - u.gy);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  });
  return best;
}

export function getTerrainAt(world: WorldState, gx: number, gy: number): TerrainDef {
  const tx = Math.max(0, Math.min(world.mapWidth - 1, Math.floor(gx)));
  const ty = Math.max(0, Math.min(world.mapHeight - 1, Math.floor(gy)));
  const code = world.terrain[ty * world.mapWidth + tx] ?? 0;
  return TERRAIN_DEFS[TERRAIN_BY_CODE[code] ?? 'grass'];
}

// ============================================================================
// ISOMETRIC PROJECTION HELPERS
// ============================================================================

export function gridToWorld(
  gx: number,
  gy: number,
  elev = 0,
): {wx: number; wy: number} {
  const wx = (gx - gy) * (TILE_W * 0.5);
  const wy = (gx + gy) * (TILE_H * 0.5) - elev * ELEVATION_STEP_PX;
  return {wx, wy};
}

export function worldToGrid(wx: number, wy: number): {gx: number; gy: number} {
  const halfW = TILE_W * 0.5;
  const halfH = TILE_H * 0.5;
  const gx = (wx / halfW + wy / halfH) * 0.5;
  const gy = (wy / halfH - wx / halfW) * 0.5;
  return {gx, gy};
}

export function getElevationAt(world: WorldState, gx: number, gy: number): number {
  const tx = Math.max(0, Math.min(world.mapWidth - 1, Math.floor(gx)));
  const ty = Math.max(0, Math.min(world.mapHeight - 1, Math.floor(gy)));
  return world.elevation[ty * world.mapWidth + tx] ?? 0;
}

export function gridToScreen(
  world: WorldState,
  gx: number,
  gy: number,
  canvasW: number,
  canvasH: number,
  useElev = true,
): {sx: number; sy: number} {
  const elev = useElev ? getElevationAt(world, gx, gy) : 0;
  const {wx, wy} = gridToWorld(gx, gy, elev);
  const sx = (wx - world.camera.x) * world.camera.zoom + canvasW * 0.5;
  const sy = (wy - world.camera.y) * world.camera.zoom + canvasH * 0.5;
  return {sx, sy};
}

export function screenToGrid(
  world: WorldState,
  sx: number,
  sy: number,
  canvasW: number,
  canvasH: number,
): {gx: number; gy: number} {
  const wx = (sx - canvasW * 0.5) / world.camera.zoom + world.camera.x;
  const wy = (sy - canvasH * 0.5) / world.camera.zoom + world.camera.y;
  return worldToGrid(wx, wy);
}

// ============================================================================
// COST, TECH & STAT COMPUTATION
// ============================================================================

export function canAfford(f: FactionState, cost: CostBundle): boolean {
  return (
    f.resources.wood >= (cost.wood ?? 0) &&
    f.resources.food >= (cost.food ?? 0) &&
    f.resources.gold >= (cost.gold ?? 0) &&
    f.resources.stone >= (cost.stone ?? 0)
  );
}

export function spendCost(f: FactionState, cost: CostBundle): void {
  f.resources.wood -= cost.wood ?? 0;
  f.resources.food -= cost.food ?? 0;
  f.resources.gold -= cost.gold ?? 0;
  f.resources.stone -= cost.stone ?? 0;
}

export function refundCost(f: FactionState, cost: CostBundle): void {
  f.resources.wood += cost.wood ?? 0;
  f.resources.food += cost.food ?? 0;
  f.resources.gold += cost.gold ?? 0;
  f.resources.stone += cost.stone ?? 0;
}

export function getTransportCapacity(world: WorldState, faction: FactionId): number {
  const f = getFaction(world, faction) ?? world.factions[0];
  if (!f) return 5;
  return 5 + (f.techs.techHullPitching ? 5 : 0) + (f.techs.techSlipwayYard ? 10 : 0);
}

export function getUnitTierIndex(f: FactionState, type: UnitTypeId): number {
  const t = f.techs;
  if (type === 'swordsman') {
    if (t.tierRoyalGuard) return 3;
    if (t.tierBroadsword) return 2;
    if (t.tierSwordsman) return 1;
    return 0;
  }
  if (type === 'lancer') {
    if (t.tierPolearmMaster) return 2;
    if (t.tierGlaiveGuard) return 1;
    return 0;
  }
  if (type === 'bowman') {
    if (t.tierSteelbow) return 2;
    if (t.tierMarksman) return 1;
    return 0;
  }
  if (type === 'javelineer') {
    return t.tierShieldJavelineer ? 1 : 0;
  }
  if (type === 'outrider') {
    if (t.tierVanguardRider) return 2;
    if (t.tierSwiftOutrider) return 1;
    return 0;
  }
  if (type === 'heavyLancer') {
    if (t.tierCrownLancer) return 2;
    if (t.tierIronCharger) return 1;
    return 0;
  }
  if (type === 'warCutter') {
    if (t.tierRoyalCaravel) return 2;
    if (t.tierBattleCutter) return 1;
    return 0;
  }
  if (type === 'flameBarge') {
    if (t.tierSwiftFlameBarge) return 2;
    if (t.tierBrimstoneBarge) return 1;
    return 0;
  }
  if (type === 'powderSkiff') {
    if (t.tierGrandBlastKetch) return 2;
    if (t.tierBlastKetch) return 1;
    return 0;
  }
  if (type === 'bombardCaravel') {
    return t.tierGrandBombardCaravel ? 1 : 0;
  }
  if (type === 'swiftRunner') {
    return t.tierTalonRunner ? 1 : 0;
  }
  if (type === 'mountedArcher') {
    return t.tierArmoredHorseArcher ? 1 : 0;
  }
  if (type === 'dromedaryRider') {
    return t.tierHeavyDromedary ? 1 : 0;
  }
  if (type === 'warTusker') {
    return t.tierIroncladTusker ? 1 : 0;
  }
  if (type === 'stoneHurler') {
    if (t.tierGreatHurler) return 2;
    if (t.tierIronHurler) return 1;
    return 0;
  }
  if (type === 'boltThrower') {
    return t.tierHeavyBoltThrower ? 1 : 0;
  }
  return 0;
}

export function getCitadelUniqueUnit(house: HouseId): UnitTypeId {
  return HOUSE_DEFS[house].uniqueUnitId;
}

export function getBuildingTrainableUnits(
  world: WorldState,
  faction: FactionId,
  type: BuildingTypeId,
): UnitTypeId[] {
  const f = getFaction(world, faction) ?? world.factions[0];
  if (!f) return BUILDING_DEFS[type].trains ?? [];
  if (type === 'citadel') {
    if (world.settings.allTechs) {
      return [
        'warbow',
        'hatchetWarden',
        'steppeHorsebow',
        'oathswornRaider',
        'imperialCuirassier',
        'royalTusker',
        'obsidianWarden',
        'powderSapper',
        'catapult',
      ];
    }
    return [getCitadelUniqueUnit(f.house), 'powderSapper', 'catapult'];
  }
  if (type === 'timberWharf') {
    const base = BUILDING_DEFS[type].trains ?? [];
    return f.house === 'fjordmark' || world.settings.allTechs
      ? [...base, 'dragonship']
      : base;
  }
  return BUILDING_DEFS[type].trains ?? [];
}

export function getEffectiveBuildingCost(
  world: WorldState,
  faction: FactionId,
  type: BuildingTypeId,
): CostBundle {
  const base = BUILDING_DEFS[type].cost;
  const f = getFaction(world, faction);
  if (!f) return base;
  if (f.house === 'ironcrest' && type === 'citadel') {
    return {
      wood: base.wood ? Math.round(base.wood * 0.8) : undefined,
      food: base.food ? Math.round(base.food * 0.8) : undefined,
      gold: base.gold ? Math.round(base.gold * 0.8) : undefined,
      stone: base.stone ? Math.round(base.stone * 0.8) : undefined,
    };
  }
  if (f.house === 'fjordmark' && type === 'timberWharf') {
    return {
      wood: base.wood ? Math.round(base.wood * 0.8) : undefined,
      food: base.food ? Math.round(base.food * 0.8) : undefined,
      gold: base.gold ? Math.round(base.gold * 0.8) : undefined,
      stone: base.stone ? Math.round(base.stone * 0.8) : undefined,
    };
  }
  return base;
}

export function getEffectiveCroplandCapacity(world: WorldState, faction: FactionId): number {
  const f = getFaction(world, faction);
  if (!f) return 250;
  if (f.house === 'ironcrest') {
    return Math.round(250 * (1 + Math.max(1, f.era) * 0.25));
  }
  return 250;
}

export function getEffectiveUnitCost(
  world: WorldState,
  faction: FactionId,
  type: UnitTypeId,
): CostBundle {
  const def = UNIT_DEFS[type];
  const f = getFaction(world, faction) ?? world.factions[0];
  let wood = def.cost.wood;
  let food = def.cost.food;
  let gold = def.cost.gold;
  let stone = def.cost.stone;
  if (!f) return {wood, food, gold, stone};

  if (f.house === 'aurelia' && (type === 'lancer' || type === 'javelineer')) {
    wood = wood ? Math.round(wood * 0.75) : undefined;
    food = food ? Math.round(food * 0.75) : undefined;
    gold = gold ? Math.round(gold * 0.75) : undefined;
    stone = stone ? Math.round(stone * 0.75) : undefined;
  }
  // House Surajgarh: -15% cheaper Settlers across all Eras
  if (f.house === 'surajgarh' && type === 'settler') {
    food = food ? Math.round(food * 0.85) : undefined;
  }
  if (f.house === 'fjordmark' && def.domain === 'naval' && !def.isNavalCivilian) {
    wood = wood ? Math.round(wood * 0.8) : undefined;
    gold = gold ? Math.round(gold * 0.8) : undefined;
  }
  if (def.domain === 'naval' && f.techs.techMasterJoinery && wood) {
    wood = Math.round(wood * 0.8);
  }
  return {wood, food, gold, stone};
}

export function getEffectiveBuildingMaxHp(
  world: WorldState,
  faction: FactionId,
  type: BuildingTypeId,
): number {
  const base = BUILDING_DEFS[type].maxHp;
  const f = getFaction(world, faction);
  if (!f) return base;
  let mult = 1.0;
  if (f.house === 'aurelia') {
    mult += (f.era + 1) * 0.1;
  }
  if (f.techs.dressedStonework) mult += 0.1;
  if (f.techs.vaultedButtresses) mult += 0.1;
  return Math.round(base * mult);
}

export function getEffectiveBuildingArmor(world: WorldState, faction: FactionId): number {
  const f = getFaction(world, faction);
  if (!f) return 0;
  return (f.techs.dressedStonework ? 1 : 0) + (f.techs.vaultedButtresses ? 1 : 0);
}

export function getFactionCrownstoneCount(
  world: WorldState,
  faction: FactionId,
): number {
  let count = 0;
  for (const b of world.buildings) {
    if (b.faction === faction && b.type === 'lorehall' && b.built) {
      count += b.crownstoneIds.length;
    }
  }
  return count;
}

export function getEffectiveUnitStats(
  world: WorldState,
  faction: FactionId,
  type: UnitTypeId,
): UnitTierStats {
  const def = UNIT_DEFS[type];
  const f = getFaction(world, faction) ?? world.factions[0];
  const tierIdx = Math.min(def.tiers.length - 1, getUnitTierIndex(f, type));
  const base = def.tiers[tierIdx];
  let hp = base.hp;
  let attack = base.attack;
  let meleeArmor = base.meleeArmor;
  let pierceArmor = base.pierceArmor;
  let range = base.range;
  let speed = base.speed;
  let bonusVsBuildings = base.bonusVsBuildings;

  const isBowOrShipArrow =
    type === 'bowman' ||
    type === 'javelineer' ||
    type === 'warbow' ||
    type === 'mountedArcher' ||
    type === 'steppeHorsebow' ||
    type === 'warCutter' ||
    type === 'dragonship';
  const isLandRangedArmor =
    type === 'bowman' ||
    type === 'javelineer' ||
    type === 'warbow' ||
    type === 'matchlockMarksman' ||
    type === 'mountedArcher' ||
    type === 'steppeHorsebow';
  const isMeleeFighter =
    (def.category === 'infantry' || def.category === 'cavalry') &&
    type !== 'steppeHorsebow' &&
    type !== 'mountedArcher';

  // Forgeworks 3-tier Melee Attack (+1 each)
  if (isMeleeFighter) {
    if (f.techs.meleeAtk1) attack += 1;
    if (f.techs.meleeAtk2) attack += 1;
    if (f.techs.meleeAtk3) attack += 1;
  }
  // Forgeworks 3-tier Ranged Attack & Range (+1 Atk & +1 Range each)
  if (isBowOrShipArrow) {
    if (f.techs.rangedAtk1) {
      attack += 1;
      range += 1.0;
    }
    if (f.techs.rangedAtk2) {
      attack += 1;
      range += 1.0;
    }
    if (f.techs.rangedAtk3) {
      attack += 1;
      range += 1.0;
    }
  }
  // Academy Blackpowder: +1 missile attack
  if (f.techs.blackpowder && base.range > 1.6 && def.damageType !== 'harmonic') {
    attack += 1;
  }
  // Academy Siege Craft: +1 Range to all Siege engines & +20% bonus damage vs buildings
  if (def.category === 'siege' && f.techs.siegeCraft) {
    if (base.range > 1.6) range += 1.0;
    if (bonusVsBuildings) {
      bonusVsBuildings = Math.round(bonusVsBuildings * 1.2);
    } else {
      bonusVsBuildings = Math.round(attack * 0.2);
    }
  }

  // Forgeworks 3-tier Infantry Armor (+1/+1, +1/+1, +1/+2)
  if (def.category === 'infantry') {
    if (f.techs.infArmor1) {
      meleeArmor += 1;
      pierceArmor += 1;
    }
    if (f.techs.infArmor2) {
      meleeArmor += 1;
      pierceArmor += 1;
    }
    if (f.techs.infArmor3) {
      meleeArmor += 1;
      pierceArmor += 2;
    }
  }
  // Forgeworks 3-tier Cavalry Armor (+1/+1, +1/+1, +2/+2)
  if (def.category === 'cavalry') {
    if (f.techs.cavArmor1) {
      meleeArmor += 1;
      pierceArmor += 1;
    }
    if (f.techs.cavArmor2) {
      meleeArmor += 1;
      pierceArmor += 1;
    }
    if (f.techs.cavArmor3) {
      meleeArmor += 2;
      pierceArmor += 2;
    }
  }
  // Forgeworks 3-tier Ranged Armor (+1/+1, +1/+1, +1/+2)
  if (isLandRangedArmor) {
    if (f.techs.rngArmor1) {
      meleeArmor += 1;
      pierceArmor += 1;
    }
    if (f.techs.rngArmor2) {
      meleeArmor += 1;
      pierceArmor += 1;
    }
    if (f.techs.rngArmor3) {
      meleeArmor += 1;
      pierceArmor += 2;
    }
  }

  // Naval upgrades: Hull Pitching (+1 Pierce Armor) & Slipway Yard (+15% Speed)
  if (def.domain === 'naval') {
    if (f.techs.techHullPitching) {
      pierceArmor += 1;
    }
    if (f.techs.techSlipwayYard) {
      speed = Number((speed * 1.15).toFixed(2));
    }
  }

  // House Veridia: Bowmen/Marksmen/Steelbows +1 Range in Bastion Era, +2 in Sovereign Era
  if (f.house === 'veridia' && type === 'bowman') {
    if (f.era >= 3) range += 2;
    else if (f.era >= 2) range += 1;
  }

  // House Ironcrest: Cavalry units gain +20% Max HP
  if (f.house === 'ironcrest' && def.category === 'cavalry') {
    hp = Math.round(hp * 1.2);
  }

  // House Fjordmark: Infantry units gain +20% Max HP
  if (f.house === 'fjordmark' && def.category === 'infantry') {
    hp = Math.round(hp * 1.2);
  }

  // House Windsteppe: +25% faster Siege movement speed
  if (f.house === 'windsteppe' && def.category === 'siege') {
    speed = Number((speed * 1.25).toFixed(2));
  }

  // House Surajgarh: +15% War Tusker, Royal Tusker & Dromedary Rider HP & +1/+1 Armor
  if (
    f.house === 'surajgarh' &&
    (type === 'warTusker' || type === 'royalTusker' || type === 'dromedaryRider')
  ) {
    hp = Math.round(hp * 1.15);
    meleeArmor += 1;
    pierceArmor += 1;
  }

  return {
    ...base,
    hp,
    attack,
    meleeArmor,
    pierceArmor,
    range,
    speed,
    bonusVsBuildings,
  };
}

export function countQualifyingEraBuildings(
  world: WorldState,
  faction: FactionId,
  targetEra: EraIndex,
): number {
  const list =
    targetEra === 1
      ? SETTLEMENT_ERA_BUILDINGS
      : targetEra === 2
        ? FRONTIER_ERA_BUILDINGS
        : BASTION_ERA_BUILDINGS;
  let count = 0;
  for (const b of world.buildings) {
    if (b.faction === faction && b.built && list.includes(b.type)) {
      if (b.type !== 'cottage' && b.type !== 'timberFence' && b.type !== 'fortressWall') {
        count++;
      }
    }
  }
  return count;
}

export function canAdvanceEra(
  world: WorldState,
  faction: FactionId,
): {ok: boolean; nextEra: EraIndex | null; reason?: string} {
  const f = getFaction(world, faction);
  if (!f) return {ok: false, nextEra: null, reason: 'Invalid faction'};
  const cap = world.settings.endingEraCap;
  if (f.era >= 3 || f.era >= cap) {
    return {
      ok: false,
      nextEra: null,
      reason: f.era >= 3 ? 'Max Era reached' : `Ending Era capped at ${ERA_DEFS[cap].name}`,
    };
  }
  if (f.advancingEra !== null) {
    return {ok: false, nextEra: null, reason: 'Era advancement underway'};
  }
  const nextEra = (f.era + 1) as EraIndex;
  const eraDef = ERA_DEFS[nextEra];
  const reqCount = countQualifyingEraBuildings(world, faction, nextEra);
  if (reqCount < eraDef.requiredPrevEraBuildings) {
    return {
      ok: false,
      nextEra,
      reason: `Need ${eraDef.requiredPrevEraBuildings} ${ERA_DEFS[f.era].shortName} buildings (${reqCount}/${eraDef.requiredPrevEraBuildings})`,
    };
  }
  if (!isInfiniteResources(world) && !canAfford(f, eraDef.cost)) {
    return {ok: false, nextEra, reason: 'Insufficient resources'};
  }
  return {ok: true, nextEra};
}

export function getFactionScore(world: WorldState, faction: FactionId): {
  military: number;
  economy: number;
  technology: number;
  total: number;
} {
  const f = getFaction(world, faction);
  if (!f) return {military: 0, economy: 0, technology: 0, total: 0};
  const military =
    f.unitsKilled * 35 +
    f.buildingsRazed * 90 +
    world.units.filter((u) => u.faction === faction && !u.dying && u.type !== 'settler').length * 25;
  const gatheredSum =
    f.totalGathered.wood +
    f.totalGathered.food +
    f.totalGathered.gold +
    f.totalGathered.stone;
  const economy =
    Math.floor(gatheredSum * 0.12) +
    world.units.filter((u) => u.faction === faction && !u.dying && u.type === 'settler').length * 20 +
    world.buildings.filter((b) => b.faction === faction && b.built).length * 30;
  const techCount = Object.values(f.techs).filter(Boolean).length;
  const technology = f.era * 220 + techCount * 75;
  return {military, economy, technology, total: military + economy + technology};
}

// ============================================================================
// WORLD CREATION & SYMMETRICAL 2-6 FACTION GENERATION
// ============================================================================

export function createDefaultAmphibiousOp(idx = 1): AmphibiousOpState {
  return {
    stage: 'IDLE',
    stageTimer: 0,
    stagingGx: 0,
    stagingGy: 0,
    stagingWaterGx: 0,
    stagingWaterGy: 0,
    targetBeachGx: 0,
    targetBeachGy: 0,
    targetWaterGx: 0,
    targetWaterGy: 0,
    targetFactionId: NEUTRAL_FACTION,
    bargeIds: [],
    squadUnitIds: [],
    escortShipIds: [],
    cooldown: 14 + idx * 5,
  };
}

function createInitialFactionState(
  slot: LobbySlot,
  idx: number,
  settings: MatchSettings,
): FactionState {
  const isMaxSovereign = settings.startingEra === 'max_sovereign';
  const startEra: EraIndex =
    settings.startingEra === 'max_sovereign' ? 3 : settings.startingEra;
  const techs: Record<string, boolean> = {};
  if (isMaxSovereign) {
    for (const tid of Object.keys(TECH_DEFS)) {
      techs[tid] = true;
    }
  }
  const resPreset = STARTING_RESOURCES_DEFS[settings.startingResources];
  const erasReachedAt: Partial<Record<EraIndex, number>> = {0: 0};
  for (let e = 1; e <= startEra; e++) {
    erasReachedAt[e as EraIndex] = 0;
  }
  const diff = slot.difficulty;
  const baseWave =
    settings.gameMode === 'total_war'
      ? diff === 'hard'
        ? 36
        : diff === 'moderate'
          ? 48
          : 64
      : diff === 'hard'
        ? 82
        : diff === 'moderate'
          ? 112
          : 152;
  const isHumanSlot = idx === 0 ? true : Boolean(slot.isHuman);
  return {
    id: idx,
    isHuman: isHumanSlot,
    name:
      slot.playerName?.trim() ||
      (isHumanSlot ? (idx === 0 ? 'You' : `Player ${idx + 1}`) : `AI ${idx}`),
    house: slot.house,
    team: slot.team,
    color: slot.color,
    difficulty: diff,
    eliminated: false,
    resigned: false,
    baseGx: settings.mapWidth * 0.5,
    baseGy: settings.mapHeight * 0.5,
    resources: {
      wood: resPreset.wood,
      food: resPreset.food,
      gold: resPreset.gold,
      stone: resPreset.stone,
    },
    era: startEra,
    advancingEra: null,
    techs,
    researchingTechs: {},
    popCurrent: 0,
    popCap: 5,
    aiWaveTimer: baseWave + idx * 6,
    aiWallsBuilt: 0,
    aiNavalTimer: 12 + idx * 5,
    aiEcoWatchdogTimer: 0.9 + idx * 0.55,
    aiRaidClearTimer: 0,
    aiSettlersGarrisonedForRaid: false,
    aiAllyMonitorTimer: 2.2 + idx * 0.75,
    aiTradeRequested: false,
    aiCommandCooldown: 0,
    aiAmphibious: createDefaultAmphibiousOp(idx),
    aiUnderAttackTimer: 0,
    aiUnderAttackGx: 0,
    aiUnderAttackGy: 0,
    crownstoneGoldAccum: 0,
    unitsTrained: 0,
    unitsLost: 0,
    unitsKilled: 0,
    buildingsRazed: 0,
    buildingsLost: 0,
    peakArmySize: 0,
    tradeGoldEarned: 0,
    shipsBuilt: 0,
    shipsSunk: 0,
    fishHarvested: 0,
    troopsFerried: 0,
    amphibiousLandings: 0,
    totalGathered: {wood: 0, food: 0, gold: 0, stone: 0},
    erasReachedAt,
  };
}

function makeAnim(action: string): SpriteAnimationState {
  return {
    currentAction: action,
    currentFrame: 0,
    timer: 0,
  };
}

function getUnitStrideFreq(type: UnitTypeId): number {
  const def = UNIT_DEFS[type];
  if (type === 'warTusker' || type === 'royalTusker') return 4.4;
  if (type === 'clockworkRoadster') return 6.6;
  if (type === 'merchantWagon' || def.category === 'siege') return 4.2;
  if (def.category === 'cavalry') return 7.4;
  if (def.domain === 'naval') return 4.5;
  return 7.6;
}

function updateUnitFacing(
  u: UnitEntity,
  screenDx: number,
  screenDy: number,
  dt: number,
  forceImmediate = false,
): void {
  const deadzone = forceImmediate ? 0.08 : 0.14;
  if (Math.abs(screenDx) > deadzone) {
    const wantRight = screenDx > 0;
    if (wantRight !== u.facingRight && (forceImmediate || u.facingFlipCooldown <= 0)) {
      u.facingRight = wantRight;
      u.facingFlipCooldown = 0.18;
    }
  }
  if (Math.abs(screenDx) > 0.04 || Math.abs(screenDy) > 0.04) {
    u.facingAngle = Math.atan2(screenDy, screenDx);
  }
  void dt;
}

function wrapAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function findOpenCrowdSlot(
  world: WorldState,
  destGx: number,
  destGy: number,
  faction: FactionId,
  domain: MovementDomain,
  excludeUnitId?: string,
): {gx: number; gy: number} {
  const isSlotOpen = (gx: number, gy: number): boolean => {
    const tx = Math.floor(gx);
    const ty = Math.floor(gy);
    if (isTileBlockedForDomain(world, tx, ty, faction, domain)) return false;
    let occupied = false;
    unitSpatialGrid.forEachInRadius(gx, gy, 0.88, (other) => {
      if (other.id === excludeUnitId || other.dying || other.garrisonedInId) return;
      if (UNIT_DEFS[other.type].domain !== domain) return;
      if (other.faction === faction && (other.isSettled || other.order.type === 'idle')) {
        occupied = true;
      }
    });
    return !occupied;
  };

  const clampedX = Math.max(1, Math.min(world.mapWidth - 2, destGx));
  const clampedY = Math.max(1, Math.min(world.mapHeight - 2, destGy));
  if (isSlotOpen(clampedX, clampedY)) {
    return {gx: clampedX, gy: clampedY};
  }
  for (let ring = 1; ring <= 4; ring++) {
    const r = ring * 0.95;
    const steps = ring * 8;
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2 + ring * 0.35;
      const cx = Math.max(1, Math.min(world.mapWidth - 2, clampedX + Math.cos(ang) * r));
      const cy = Math.max(1, Math.min(world.mapHeight - 2, clampedY + Math.sin(ang) * r));
      if (isSlotOpen(cx, cy)) return {gx: cx, gy: cy};
    }
  }
  return findNearestPassableTile(world, clampedX, clampedY, faction, domain, 5) ?? {
    gx: clampedX,
    gy: clampedY,
  };
}

let terrainVersionSeq = 1;

export function createWorld(
  customSettings?: Partial<MatchSettings>,
  localFactionId: FactionId = PLAYER_FACTION,
  fixedSeed?: number,
): WorldState {
  const rawSlots =
    customSettings?.slots && customSettings.slots.length >= 2
      ? customSettings.slots.slice(0, 6)
      : createSlotsForPreset('1v1');
  const normalizedSlots: LobbySlot[] = rawSlots.map((s, idx) => ({
    ...s,
    id: idx,
    isHuman: idx === 0 ? true : Boolean(s.isHuman),
  }));

  const rawMerged: MatchSettings = {
    ...DEFAULT_MATCH_SETTINGS,
    ...customSettings,
    slots: normalizedSlots,
    playerColor: normalizedSlots[0]?.color ?? 'teal',
    aiColor: normalizedSlots[1]?.color ?? 'amber',
  };
  const {mapWidth, mapHeight} = resolveMapDimensions(rawMerged);
  const merged: MatchSettings = {
    ...rawMerged,
    mapWidth,
    mapHeight,
  };
  const startEraNum: EraIndex =
    merged.startingEra === 'max_sovereign' ? 3 : merged.startingEra;
  if (merged.endingEraCap < startEraNum) {
    merged.endingEraCap = startEraNum;
  }

  // Strictly initialize mapWidth & mapHeight BEFORE allocating all flat typed arrays!
  const totalCells = mapWidth * mapHeight;
  const terrain = new Uint8Array(totalCells);
  const elevation = new Uint8Array(totalCells);
  const terrainTint = new Float32Array(totalCells);
  const fog = new Uint8Array(totalCells);
  if (merged.revealMode === 'explored') fog.fill(1);
  else if (merged.revealMode === 'all_visible') fog.fill(2);
  const blocked = new Uint8Array(totalCells);

  const freeProjectiles: Projectile[] = Array.from({length: 160}, () =>
    createBlankProjectile(),
  );
  const freeParticles: VfxParticle[] = Array.from({length: 320}, () =>
    createBlankParticle(),
  );
  const freeCommandMarkers: CommandMarker[] = Array.from({length: 32}, () =>
    createBlankCommandMarker(),
  );

  const factions: FactionState[] = normalizedSlots.map((slot, idx) =>
    createInitialFactionState(slot, idx, merged),
  );
  const primaryAiDiff: Difficulty = factions[1]?.difficulty ?? 'moderate';

  const world: WorldState = {
    mapWidth,
    mapHeight,
    mapSeed: fixedSeed ?? Math.floor(Math.random() * 90000) + 100,
    mapType: merged.mapType,
    gameMode: merged.gameMode,
    popCapLimit: merged.popCap,
    settings: merged,
    terrain,
    terrainVersion: terrainVersionSeq++,
    fogVersion: 1,
    elevation,
    terrainTint,
    fog,
    blocked,
    elapsedTime: 0,
    difficulty: primaryAiDiff,
    nextEntityId: 1,
    nextMoveOrderId: 1,
    rngState: 0,
    localFactionId: Math.max(0, Math.min(factions.length - 1, localFactionId)),
    factions,
    tradePrices: {wood: 100, food: 100, stone: 130},
    resources: [],
    wildlife: [],
    units: [],
    buildings: [],
    crownstones: [],
    crownstoneHolderTeam: null,
    crownstoneHolderFactionId: null,
    crownstoneCountdown: 200,
    monumentHolderTeam: null,
    monumentHolderFactionId: null,
    monumentCountdown: 200,
    monumentBuildingId: null,
    treatyRemaining: merged.treatyMinutes * 60,
    treatyZoneRadius: Math.min(30, Math.max(12, Math.round(Math.min(mapWidth, mapHeight) * 0.2))),
    timeLimitRemaining:
      merged.victoryCondition === 'time_limit' ? merged.timeLimitMinutes * 60 : 0,
    cheatRevealMap: false,
    cheatClearFog: false,
    cheatSwiftBuild: false,
    healthBarMode: 'damaged',
    autoReseedCroplands: true,
    showTerrainGrid: false,
    diplomacyColors: false,
    dirtyTerrainTiles: [],
    memoryBuildings: {},
    projectiles: [],
    freeProjectiles,
    particles: [],
    freeParticles,
    commandMarkers: [],
    freeCommandMarkers,
    minimapPings: [],
    mapFlares: [],
    teamMessages: [],
    lastPlayerFlare: null,
    floatingTexts: [],
    rubblePiles: [],
    fallenBodies: [],
    felledStumps: [],
    selectedUnitIds: [],
    selectedBuildingId: null,
    selectedBuildingIds: [],
    formation: 'line',
    minimapFilter: 'normal',
    commandMode: 'none',
    controlGroups: {},
    camera: {
      x: 0,
      y: 0,
      zoom: 1.0,
      vx: 0,
      vy: 0,
      shakeTimer: 0,
      shakeIntensity: 0,
    },
    placement: null,
    timeline: [],
    nextTimelineSampleAt: 0,
    fogUpdateTimer: 0,
    aiThinkTimer: merged.gameMode === 'total_war' || merged.turboMode ? 0.3 : 0.65,
    aiBrainCursor: 1,
    raidWarningCooldown: 0,
    sovereignWarningCooldown: 0,
    spyRevealTimer: 0,
    spyNetworkCooldown: 0,
    playerSpectating: false,
    winningTeamKey: null,
    lastAlertBanner: null,
    outcome: 'playing',
  };

  world.rngState = Math.imul(world.mapSeed | 0, 2654435761) >>> 0;
  const {playerBase} = generateSymmetricalMap(world, merged.mapType, {
    placeBuildingDirect,
    spawnWildlife,
    spawnStartingBase,
  });

  // Center camera on local player's Keep Hall
  const localFaction = world.factions[world.localFactionId];
  const keepCenter = gridToWorld(
    localFaction ? localFaction.baseGx : playerBase.cx,
    localFaction ? localFaction.baseGy : playerBase.cy,
    0,
  );
  world.camera.x = keepCenter.wx;
  world.camera.y = keepCenter.wy;

  rebuildWorldRuntime(world);
  recordTimelineSample(world);

  // In Crown Guard, immediately send every AI High Sovereign inside its starting Citadel
  if (isCrownGuardActive(world)) {
    for (let fid = 0; fid < world.factions.length; fid++) {
      if (world.factions[fid]?.isHuman) continue;
      const aiSov = world.units.find(
        (u) => u.faction === fid && u.type === 'highSovereign',
      );
      const aiCit = world.buildings.find(
        (b) => b.faction === fid && b.type === 'citadel',
      );
      if (aiSov && aiCit) {
        aiSov.order = {type: 'garrisonBuilding', targetId: aiCit.id};
        aiSov.path = findPath(
          world,
          aiSov.gx,
          aiSov.gy,
          aiCit.tx + aiCit.size * 0.5,
          aiCit.ty + aiCit.size * 0.5,
          fid,
          'land',
        );
      }
    }
    addBanner(
      world,
      'Crown Guard: Protect your High Sovereign (K) & defeat all hostile monarchs!',
      THEME.brassBright,
    );
  } else if (merged.treatyMinutes > 0) {
    addBanner(
      world,
      `${merged.treatyMinutes}-Minute Peace Treaty active! Build your realm before borders open!`,
      '#5EEAD4',
    );
  } else if (merged.gameMode === 'total_war') {
    addBanner(
      world,
      'Total War: Sovereign Era unlocked! Rapid construction & full technology active!',
      THEME.brassBright,
    );
  }

  return world;
}

export function isValidLandWildlifeTile(
  world: WorldState,
  tx: number,
  ty: number,
  checkEntities = true,
): boolean {
  const w = world.mapWidth;
  const h = world.mapHeight;
  if (tx < 2 || ty < 2 || tx >= w - 2 || ty >= h - 2) return false;
  const idx = ty * w + tx;
  // Strictly dry highland grass — never deep_water, coastal_water, shallows, forest, or sand
  if (world.terrain[idx] !== TERRAIN_CODE.grass) return false;
  if (world.blocked[idx] === 1) return false;
  // Never stand immediately touching deep_water, coastal_water, or shallows
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      if (ox === 0 && oy === 0) continue;
      const nc = world.terrain[(ty + oy) * w + (tx + ox)];
      if (
        nc === TERRAIN_CODE.deep_water ||
        nc === TERRAIN_CODE.coastal_water ||
        nc === TERRAIN_CODE.shallows
      ) {
        return false;
      }
    }
  }
  if (checkEntities) {
    const gx = tx + 0.5;
    const gy = ty + 0.5;
    for (const b of world.buildings) {
      if (
        gx >= b.tx - 0.55 &&
        gx <= b.tx + b.size + 0.55 &&
        gy >= b.ty - 0.55 &&
        gy <= b.ty + b.size + 0.55
      ) {
        return false;
      }
    }
    for (const r of world.resources) {
      if (Math.hypot(r.gx - gx, r.gy - gy) < 1.05) return false;
    }
  }
  return true;
}

export function findNearestValidGrassTile(
  world: WorldState,
  gx: number,
  gy: number,
  maxRad = 12,
): {gx: number; gy: number} | null {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const bx = Math.max(2, Math.min(w - 3, Math.floor(gx)));
  const by = Math.max(2, Math.min(h - 3, Math.floor(gy)));
  if (isValidLandWildlifeTile(world, bx, by, true)) {
    return {gx, gy};
  }
  let bestD = Infinity;
  let bestX = -1;
  let bestY = -1;
  for (let rad = 1; rad <= maxRad; rad++) {
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        if (Math.abs(ox) !== rad && Math.abs(oy) !== rad) continue;
        const nx = bx + ox;
        const ny = by + oy;
        if (isValidLandWildlifeTile(world, nx, ny, true)) {
          const d = Math.hypot(nx + 0.5 - gx, ny + 0.5 - gy);
          if (d < bestD) {
            bestD = d;
            bestX = nx;
            bestY = ny;
          }
        }
      }
    }
    if (bestX !== -1) return {gx: bestX + 0.5, gy: bestY + 0.5};
  }
  return null;
}

export function validateAllLandWildlife(world: WorldState): void {
  for (let i = world.wildlife.length - 1; i >= 0; i--) {
    const w = world.wildlife[i];
    const tx = Math.floor(w.gx);
    const ty = Math.floor(w.gy);
    if (isValidLandWildlifeTile(world, tx, ty, true)) continue;
    const safe = findNearestValidGrassTile(world, w.gx, w.gy, 14);
    if (safe) {
      w.gx = safe.gx;
      w.gy = safe.gy;
      w.targetGx = safe.gx;
      w.targetGy = safe.gy;
      w.vx = 0;
      w.vy = 0;
    } else {
      world.wildlife.splice(i, 1);
    }
  }
}

export function rebuildWorldRuntime(world: WorldState): void {
  world.terrainVersion = terrainVersionSeq++;
  rebuildBlockedGrid(world);
  validateAllLandWildlife(world);
  recalcPopulation(world);
  unitSpatialGrid.rebuild(world.units, world.mapWidth, world.mapHeight);
  updateFogOfWar(world);
}

function spawnWildlife(
  world: WorldState,
  kind: 'ram' | 'stag' | 'wild_boar',
  ownerFaction: FactionId,
  gx: number,
  gy: number,
) {
  const safe = findNearestValidGrassTile(world, gx, gy, 10);
  if (!safe) return;
  const isRam = kind === 'ram';
  const isBoar = kind === 'wild_boar';
  const maxHp = isBoar ? 55 : isRam ? 12 : 18;
  const maxFood = isBoar ? 340 : isRam ? 120 : 150;
  world.wildlife.push({
    id: `wild_${world.nextEntityId++}`,
    kind,
    ownerFaction,
    gx: safe.gx,
    gy: safe.gy,
    vx: 0,
    vy: 0,
    targetGx: safe.gx,
    targetGy: safe.gy,
    homeGx: safe.gx,
    homeGy: safe.gy,
    aggroTargetUnitId: null,
    aggroTimer: 0,
    attackCooldown: 0,
    facingRight: Math.random() > 0.5,
    facingFlipCooldown: 0,
    hp: maxHp,
    maxHp,
    foodAmount: maxFood,
    maxFood,
    alive: true,
    wanderTimer: 2 + simRandom(world) * 4,
    fsmState: 'IDLE',
    stridePhase: 0,
    idlePhase: Math.random() * Math.PI * 2,
    measuredSpeed: 0,
    animState: makeAnim('idle'),
  });
}

function findClearStartBuildSpot(
  world: WorldState,
  anchorX: number,
  anchorY: number,
  type: BuildingTypeId,
  minRad = 4,
  maxRad = 9,
): {tx: number; ty: number} | null {
  for (let rad = minRad; rad <= maxRad; rad++) {
    for (let step = 0; step < 20; step++) {
      const ang = (step / 20) * Math.PI * 2 + rad * 0.45;
      const candTx = Math.round(anchorX + Math.cos(ang) * rad);
      const candTy = Math.round(anchorY + Math.sin(ang) * rad);
      if (canPlaceBuilding(world, type, candTx, candTy)) {
        return {tx: candTx, ty: candTy};
      }
    }
  }
  return null;
}

function spawnStartingBase(
  world: WorldState,
  faction: FactionId,
  tx: number,
  ty: number,
  inwardDirX: number,
  inwardDirY: number,
) {
  const keep = placeBuildingDirect(world, faction, 'keepHall', tx, ty, true, true);
  const cx = tx + keep.size * 0.5;
  const cy = ty + keep.size * 0.5;
  const inX = inwardDirX;
  const inY = inwardDirY;
  const tanX = -inY;
  const tanY = inX;

  const safeSpawnUnit = (type: UnitTypeId, gx: number, gy: number) => {
    const spot = findNearestPassableTile(world, gx, gy, faction, 'land', 5) ?? {gx, gy};
    return spawnUnit(world, faction, type, spot.gx, spot.gy);
  };

  if (isCrownGuardActive(world)) {
    const citSpot = findClearStartBuildSpot(
      world,
      cx - inX * 4.2 + tanX * 1.6,
      cy - inY * 4.2 + tanY * 1.6,
      'citadel',
      4,
      8,
    );
    if (citSpot) {
      placeBuildingDirect(world, faction, 'citadel', citSpot.tx, citSpot.ty, true, true);
    }
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + 0.4;
      const cotSpot = findClearStartBuildSpot(
        world,
        cx + Math.cos(ang) * 4.8,
        cy + Math.sin(ang) * 4.8,
        'cottage',
        3,
        7,
      );
      if (cotSpot) {
        placeBuildingDirect(world, faction, 'cottage', cotSpot.tx, cotSpot.ty, true, true);
      }
    }
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rad = i < 6 ? 3.2 : 4.0;
      safeSpawnUnit('settler', cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
    }
    safeSpawnUnit('outrider', cx + inX * 4.8, cy + inY * 4.8);
    const sovGx = citSpot ? citSpot.tx + 2.0 + inX * 2.8 : cx + inX * 3.2;
    const sovGy = citSpot ? citSpot.ty + 2.0 + inY * 2.8 : cy + inY * 3.2;
    safeSpawnUnit('highSovereign', sovGx, sovGy);
  } else if (world.gameMode === 'total_war') {
    for (let c = 0; c < 2; c++) {
      const cotSpot = findClearStartBuildSpot(
        world,
        cx - inX * 3.8 + tanX * (c === 0 ? -2.6 : 2.6),
        cy - inY * 3.8 + tanY * (c === 0 ? -2.6 : 2.6),
        'cottage',
        3,
        8,
      );
      if (cotSpot) {
        placeBuildingDirect(world, faction, 'cottage', cotSpot.tx, cotSpot.ty, true, true);
      }
    }
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      safeSpawnUnit('settler', cx + Math.cos(ang) * 3.2, cy + Math.sin(ang) * 3.2);
    }
    safeSpawnUnit('outrider', cx + inX * 4.5, cy + inY * 4.5);
  } else {
    safeSpawnUnit('settler', cx + inX * 3.1 + tanX * 1.3, cy + inY * 3.1 + tanY * 1.3);
    safeSpawnUnit('settler', cx + inX * 3.1 - tanX * 1.3, cy + inY * 3.1 - tanY * 1.3);
    safeSpawnUnit('settler', cx + tanX * 3.1, cy + tanY * 3.1);
    safeSpawnUnit('outrider', cx + inX * 4.5, cy + inY * 4.5);
  }

  // 4 nearby Highland Rams (strictly validated onto dry grass tiles)
  for (let i = 0; i < 4; i++) {
    const rx = cx - inX * 3.2 + (i % 2 - 0.5) * 1.5 + tanX * 1.5;
    const ry = cy - inY * 3.2 + (Math.floor(i / 2) - 0.5) * 1.5 + tanY * 1.5;
    spawnWildlife(world, 'ram', faction, rx, ry);
  }
  keep.rallyGx = Math.max(2, Math.min(world.mapWidth - 3, cx + inX * 4.2));
  keep.rallyGy = Math.max(2, Math.min(world.mapHeight - 3, cy + inY * 4.2));
}

export function spawnUnit(
  world: WorldState,
  faction: FactionId,
  type: UnitTypeId,
  gx: number,
  gy: number,
): UnitEntity {
  const stats = getEffectiveUnitStats(world, faction, type);
  const clampedGx = Math.max(1, Math.min(world.mapWidth - 2, gx));
  const clampedGy = Math.max(1, Math.min(world.mapHeight - 2, gy));
  const initAngle = faction === getLocalFactionId(world) ? 0 : Math.PI;
  const unit: UnitEntity = {
    id: `u_${world.nextEntityId++}`,
    type,
    faction,
    gx: clampedGx,
    gy: clampedGy,
    vx: 0,
    vy: 0,
    facingRight: faction === getLocalFactionId(world),
    facingAngle: initAngle,
    visualAngle: initAngle,
    bankAngle: 0,
    facingFlipCooldown: 0,
    hp: stats.hp,
    maxHp: stats.hp,
    stance: type === 'settler' ? 'noAttack' : 'aggressive',
    anchorGx: clampedGx,
    anchorGy: clampedGy,
    currentOrder: 'NONE',
    order: {type: 'idle'},
    orderQueue: [],
    moveOrderId: 0,
    arrivedOrderId: 0,
    moveGroupDestGx: clampedGx,
    moveGroupDestGy: clampedGy,
    moveGroupRadius: 2.2,
    path: [],
    repathTimer: 0,
    attackCooldown: 0,
    gatherTimer: 0,
    carryType: null,
    carryAmount: 0,
    carryFromFish: false,
    savedWorkOrder: null,
    lastGatherTargetId: null,
    lastGatherKind: null,
    lastGatherResourceType: null,
    lastGatherNodeKind: null,
    tradeHomeWharfId: null,
    tradePartnerId: null,
    tradeOutbound: true,
    tradeGoldCarry: 0,
    wakeTimer: 0,
    stuckTimer: 0,
    lastCheckGx: clampedGx,
    lastCheckGy: clampedGy,
    stuckCheckTimer: 0,
    stuckAnchorX: clampedGx,
    stuckAnchorY: clampedGy,
    ghostPassTimer: 0,
    approachBlockedTimer: 0,
    flankDir: world.nextEntityId % 2 === 0 ? 1 : -1,
    packed: true,
    packProgress: 0,
    isPackingToggle: false,
    garrisonedInId: null,
    garrisonedUnitIds: [],
    convertProgress: 0,
    convertingTargetId: null,
    carryingCrownstoneId: null,
    hitFlashTimer: 0,
    dying: false,
    deathTimer: 0,
    fsmState: 'IDLE',
    stridePhase: 0,
    idlePhase: Math.random() * Math.PI * 2,
    workPhase: 0,
    measuredSpeed: 0,
    isSettled: true,
    settledTimer: 0.3,
    crowdBlockedTimer: 0,
    attackAnimTimer: 0,
    attackAnimDuration: UNIT_DEFS[type].attackRate,
    dustTimer: 0.14 + Math.random() * 0.2,
    animState: makeAnim('idle'),
  };
  world.units.push(unit);
  const f = getFaction(world, faction);
  if (f) {
    f.unitsTrained++;
    if (UNIT_DEFS[type].domain === 'naval') {
      f.shipsBuilt++;
    }
    const curArmy = world.units.filter(
      (u) =>
        u.faction === faction &&
        !u.dying &&
        u.type !== 'settler' &&
        u.type !== 'highSovereign' &&
        !UNIT_DEFS[u.type].isNavalCivilian &&
        !UNIT_DEFS[u.type].isLandCivilian,
    ).length;
    if (curArmy > f.peakArmySize) {
      f.peakArmySize = curArmy;
    }
  }
  return unit;
}

export function placeBuildingDirect(
  world: WorldState,
  faction: FactionId,
  type: BuildingTypeId,
  tx: number,
  ty: number,
  preBuilt: boolean,
  deferRebuild = false,
): BuildingEntity {
  const def = BUILDING_DEFS[type];
  const f = getFaction(world, faction);
  const fEra: EraIndex = f ? f.era : 0;
  const effMaxHp = getEffectiveBuildingMaxHp(world, faction, type);
  const bcx = tx + def.size * 0.5;
  const bcy = ty + def.size * 0.5;
  const toCenterX = world.mapWidth * 0.5 - bcx;
  const toCenterY = world.mapHeight * 0.5 - bcy;
  const toCenterLen = Math.max(1, Math.hypot(toCenterX, toCenterY));
  const building: BuildingEntity = {
    id: `b_${world.nextEntityId++}`,
    type,
    faction,
    tx,
    ty,
    size: def.size,
    hp: preBuilt ? effMaxHp : Math.max(25, Math.floor(effMaxHp * 0.12)),
    maxHp: effMaxHp,
    built: preBuilt,
    buildProgress: preBuilt ? 1 : 0.05,
    foodLeft:
      type === 'cropland'
        ? getEffectiveCroplandCapacity(world, faction)
        : type === 'fishWeir'
          ? 450
          : undefined,
    cropAge: type === 'cropland' ? (preBuilt ? 14 : 0) : undefined,
    rallyGx: Math.max(1, Math.min(world.mapWidth - 2, bcx + (toCenterX / toCenterLen) * (def.size * 0.65 + 1.4))),
    rallyGy: Math.max(1, Math.min(world.mapHeight - 2, bcy + (toCenterY / toCenterLen) * (def.size * 0.65 + 1.4))),
    queue: [],
    garrisonedUnitIds: [],
    crownstoneIds: [],
    attackCooldown: 0,
    rallyHornActive: false,
    hitFlashTimer: 0,
    repairActiveTimer: 0,
    eraVisual: fEra,
    eraShimmerTimer: 0,
    gateLocked: false,
    gateOpenProgress: 0,
  };
  world.buildings.push(building);
  if (!deferRebuild) {
    // Remove any felled tree stumps underneath newly placed foundations/Croplands and dirty-update affected chunk
    let clearedStump = false;
    for (let si = world.felledStumps.length - 1; si >= 0; si--) {
      const st = world.felledStumps[si];
      if (st.gx >= tx - 0.3 && st.gx <= tx + def.size + 0.3 && st.gy >= ty - 0.3 && st.gy <= ty + def.size + 0.3) {
        world.felledStumps.splice(si, 1);
        clearedStump = true;
      }
    }
    if (clearedStump || type === 'keepHall' || type === 'cropland') {
      const pad = type === 'keepHall' ? 3 : 0;
      const minX = Math.max(0, tx - pad);
      const maxX = Math.min(world.mapWidth - 1, tx + def.size - 1 + pad);
      const minY = Math.max(0, ty - pad);
      const maxY = Math.min(world.mapHeight - 1, ty + def.size - 1 + pad);
      world.dirtyTerrainTiles.push({tx: minX, ty: minY});
      if (maxX !== minX || maxY !== minY) {
        world.dirtyTerrainTiles.push({tx: maxX, ty: maxY});
      }
    }
    rebuildBlockedGrid(world);
    recalcPopulation(world);
  }
  return building;
}

export function canPlaceBuilding(
  world: WorldState,
  type: BuildingTypeId,
  tx: number,
  ty: number,
): boolean {
  const def = BUILDING_DEFS[type];
  const w = world.mapWidth;
  const h = world.mapHeight;
  if (tx < 1 || ty < 1 || tx + def.size > w - 1 || ty + def.size > h - 1) {
    return false;
  }
  for (const b of world.buildings) {
    const overlapX = tx < b.tx + b.size && tx + def.size > b.tx;
    const overlapY = ty < b.ty + b.size && ty + def.size > b.ty;
    if (overlapX && overlapY) return false;
  }
  for (const r of world.resources) {
    if (def.placementRule === 'water') {
      if (Math.hypot(r.gx - (tx + def.size * 0.5), r.gy - (ty + def.size * 0.5)) < 1.1) {
        return false;
      }
      continue;
    }
    if (r.kind === 'shoreFish' || r.kind === 'deepFish') continue;
    if (r.gx >= tx - 0.3 && r.gx <= tx + def.size + 0.3 && r.gy >= ty - 0.3 && r.gy <= ty + def.size + 0.3) {
      return false;
    }
  }

  if (def.placementRule === 'water') {
    for (let dy = 0; dy < def.size; dy++) {
      for (let dx = 0; dx < def.size; dx++) {
        const code = world.terrain[(ty + dy) * w + (tx + dx)];
        if (code !== TERRAIN_CODE.coastal_water && code !== TERRAIN_CODE.deep_water) {
          return false;
        }
      }
    }
    return true;
  }

  if (def.placementRule === 'shoreline') {
    let hasShoreTile = false;
    let touchesNavWater = false;
    let touchesLand = false;
    for (let dy = 0; dy < def.size; dy++) {
      for (let dx = 0; dx < def.size; dx++) {
        const code = world.terrain[(ty + dy) * w + (tx + dx)];
        if (code === TERRAIN_CODE.deep_water) return false;
        if (
          code === TERRAIN_CODE.sand ||
          code === TERRAIN_CODE.shallows ||
          code === TERRAIN_CODE.coastal_water
        ) {
          hasShoreTile = true;
        }
        if (code === TERRAIN_CODE.coastal_water || code === TERRAIN_CODE.shallows) {
          touchesNavWater = true;
        }
        if (code === TERRAIN_CODE.sand || code === TERRAIN_CODE.grass || code === TERRAIN_CODE.forest) {
          touchesLand = true;
        }
      }
    }
    if (!hasShoreTile) return false;
    for (let dy = -1; dy <= def.size; dy++) {
      for (let dx = -1; dx <= def.size; dx++) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const code = world.terrain[ny * w + nx];
        if (code === TERRAIN_CODE.coastal_water || code === TERRAIN_CODE.deep_water) {
          touchesNavWater = true;
        }
        if (code === TERRAIN_CODE.sand || code === TERRAIN_CODE.grass || code === TERRAIN_CODE.forest) {
          touchesLand = true;
        }
      }
    }
    return touchesNavWater && touchesLand;
  }

  for (let dy = 0; dy < def.size; dy++) {
    for (let dx = 0; dx < def.size; dx++) {
      const code = world.terrain[(ty + dy) * w + (tx + dx)];
      const tDef = TERRAIN_DEFS[TERRAIN_BY_CODE[code] ?? 'grass'];
      if (!tDef.buildableLand) return false;
    }
  }
  return true;
}

export function rebuildBlockedGrid(world: WorldState): void {
  world.blocked.fill(0);
  const w = world.mapWidth;
  const h = world.mapHeight;
  ensureSolidResourceMap(w, h);
  for (const b of world.buildings) {
    const def = BUILDING_DEFS[b.type];
    if (def.isWalkable || def.isGate) continue;
    for (let dy = 0; dy < b.size; dy++) {
      for (let dx = 0; dx < b.size; dx++) {
        const x = b.tx + dx;
        const y = b.ty + dy;
        if (x >= 0 && y >= 0 && x < w && y < h) {
          world.blocked[y * w + x] = 1;
        }
      }
    }
  }
  for (let i = 0; i < world.resources.length; i++) {
    const r = world.resources[i];
    if (r.kind === 'shoreFish' || r.kind === 'deepFish') continue;
    const x = Math.floor(r.gx);
    const y = Math.floor(r.gy);
    if (x >= 0 && y >= 0 && x < w && y < h) {
      const idx = y * w + x;
      world.blocked[idx] = 1;
      solidResourceTileMap[idx] = i;
    }
  }
}

export function recalcPopulation(world: WorldState): void {
  const maxPopLimit = world.popCapLimit;
  for (const f of world.factions) {
    let cap = 0;
    let cur = 0;
    for (const b of world.buildings) {
      if (b.faction === f.id && b.built) {
        cap += BUILDING_DEFS[b.type].popBonus ?? 0;
        for (const q of b.queue) {
          if (q.kind === 'unit') cur += 1;
        }
      }
    }
    for (const u of world.units) {
      if (u.faction === f.id && !u.dying) {
        cur += UNIT_DEFS[u.type].popCost;
      }
    }
    f.popCap = Math.min(maxPopLimit, Math.max(5, cap));
    f.popCurrent = cur;
  }
}

// ============================================================================
// 3-STATE SHARED ALLIED FOG OF WAR
// ============================================================================

export function updateFogOfWar(world: WorldState): void {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const fog = world.fog;

  const fullVisible =
    world.settings.revealMode === 'all_visible' ||
    (world.cheatRevealMap && world.cheatClearFog);
  const fullExplored =
    world.settings.revealMode === 'explored' || world.cheatRevealMap;

  if (fullVisible) {
    fog.fill(2);
  } else {
    for (let i = 0; i < fog.length; i++) {
      if (fog[i] === 2) {
        fog[i] = world.cheatClearFog ? 2 : 1;
      } else if (fog[i] === 1 && world.cheatClearFog) {
        fog[i] = 2;
      } else if (fog[i] === 0 && fullExplored) {
        fog[i] = world.cheatClearFog ? 2 : 1;
      }
    }

    const revealCircle = (cx: number, cy: number, radius: number) => {
      const rCeil = Math.ceil(radius);
      const minX = Math.max(0, Math.floor(cx) - rCeil);
      const maxX = Math.min(w - 1, Math.floor(cx) + rCeil);
      const minY = Math.max(0, Math.floor(cy) - rCeil);
      const maxY = Math.min(h - 1, Math.floor(cy) + rCeil);
      const r2 = radius * radius;
      for (let y = minY; y <= maxY; y++) {
        const dy = y + 0.5 - cy;
        const rowOff = y * w;
        for (let x = minX; x <= maxX; x++) {
          const dx = x + 0.5 - cx;
          if (dx * dx + dy * dy <= r2) {
            fog[rowOff + x] = 2;
          }
        }
      }
    };

    for (const u of world.units) {
      if (
        !u.dying &&
        !u.garrisonedInId &&
        isAllied(world, u.faction, getLocalFactionId(world))
      ) {
        revealCircle(u.gx, u.gy, UNIT_DEFS[u.type].los);
      }
    }
    for (const b of world.buildings) {
      if (isAllied(world, b.faction, getLocalFactionId(world))) {
        const def = BUILDING_DEFS[b.type];
        revealCircle(b.tx + b.size * 0.5, b.ty + b.size * 0.5, b.built ? def.los : 4.5);
      } else if (b.type === 'grandMonument' && b.built) {
        revealCircle(b.tx + b.size * 0.5, b.ty + b.size * 0.5, 8.0);
      }
    }

    if (world.spyRevealTimer > 0 && isCrownGuardActive(world)) {
      for (const f of world.factions) {
        if (!f.eliminated && isHostile(world, f.id, getLocalFactionId(world))) {
          const rivalLoc = getSovereignLocation(world, f.id);
          if (rivalLoc) {
            revealCircle(rivalLoc.gx, rivalLoc.gy, 9.5);
          }
        }
      }
    }
  }

  world.fogVersion = (world.fogVersion + 1) | 0;

  for (const b of world.buildings) {
    if (isHostile(world, b.faction, getLocalFactionId(world))) {
      const cx = Math.max(0, Math.min(w - 1, Math.floor(b.tx + b.size * 0.5)));
      const cy = Math.max(0, Math.min(h - 1, Math.floor(b.ty + b.size * 0.5)));
      if (fog[cy * w + cx] === 2) {
        world.memoryBuildings[b.id] = {
          id: b.id,
          type: b.type,
          faction: b.faction,
          tx: b.tx,
          ty: b.ty,
          size: b.size,
          eraVisual: b.eraVisual,
        };
      }
    }
  }
  for (const [id, mem] of Object.entries(world.memoryBuildings)) {
    const cx = Math.max(0, Math.min(w - 1, Math.floor(mem.tx + mem.size * 0.5)));
    const cy = Math.max(0, Math.min(h - 1, Math.floor(mem.ty + mem.size * 0.5)));
    if (fog[cy * w + cx] === 2) {
      const stillExists = world.buildings.some((b) => b.id === id);
      if (!stillExists) {
        delete world.memoryBuildings[id];
      }
    }
  }
}

export function isTileVisibleToPlayer(world: WorldState, gx: number, gy: number): boolean {
  const tx = Math.max(0, Math.min(world.mapWidth - 1, Math.floor(gx)));
  const ty = Math.max(0, Math.min(world.mapHeight - 1, Math.floor(gy)));
  return world.fog[ty * world.mapWidth + tx] === 2;
}

// ============================================================================
// DYNAMIC STAMP-BASED A* PATHFINDING (SUPPORTS UP TO 400×400 CROSS-MAP MARCHES)
// ============================================================================

const DIRS = [
  {dx: 1, dy: 0, c: 1},
  {dx: -1, dy: 0, c: 1},
  {dx: 0, dy: 1, c: 1},
  {dx: 0, dy: -1, c: 1},
  {dx: 1, dy: 1, c: 1.414},
  {dx: -1, dy: 1, c: 1.414},
  {dx: 1, dy: -1, c: 1.414},
  {dx: -1, dy: -1, c: 1.414},
];

export function isTileBlockedForDomain(
  world: WorldState,
  x: number,
  y: number,
  faction: FactionId,
  domain: MovementDomain,
): boolean {
  const w = world.mapWidth;
  const h = world.mapHeight;
  if (x < 0 || y < 0 || x >= w || y >= h) return true;
  const idx = y * w + x;
  const tDef = TERRAIN_DEFS[TERRAIN_BY_CODE[world.terrain[idx]] ?? 'grass'];
  if (!tDef.passableBy[domain]) return true;
  if (world.blocked[idx] === 1) return true;
  if (domain === 'land') {
    for (let i = 0; i < world.buildings.length; i++) {
      const b = world.buildings[i];
      if (b.type === 'fortressGate' && b.built) {
        if (x >= b.tx && x < b.tx + b.size && y >= b.ty && y < b.ty + b.size) {
          if (b.gateLocked || !isAllied(world, b.faction, faction)) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

export function findNearestPassableTile(
  world: WorldState,
  gx: number,
  gy: number,
  faction: FactionId,
  domain: MovementDomain,
  maxRad = 6,
): {gx: number; gy: number} | null {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const bx = Math.max(0, Math.min(w - 1, Math.floor(gx)));
  const by = Math.max(0, Math.min(h - 1, Math.floor(gy)));
  if (!isTileBlockedForDomain(world, bx, by, faction, domain)) {
    return {gx: bx + 0.5, gy: by + 0.5};
  }
  let bestD = Infinity;
  let bestX = -1;
  let bestY = -1;
  for (let rad = 1; rad <= maxRad; rad++) {
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        if (Math.abs(ox) !== rad && Math.abs(oy) !== rad) continue;
        const nx = bx + ox;
        const ny = by + oy;
        if (!isTileBlockedForDomain(world, nx, ny, faction, domain)) {
          const d = Math.hypot(nx + 0.5 - gx, ny + 0.5 - gy);
          if (d < bestD) {
            bestD = d;
            bestX = nx;
            bestY = ny;
          }
        }
      }
    }
    if (bestX !== -1) return {gx: bestX + 0.5, gy: bestY + 0.5};
  }
  return null;
}

export function findPath(
  world: WorldState,
  startGx: number,
  startGy: number,
  goalGx: number,
  goalGy: number,
  faction: FactionId,
  domain: MovementDomain = 'land',
): Array<{gx: number; gy: number}> {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const sx = Math.max(0, Math.min(w - 1, Math.floor(startGx)));
  const sy = Math.max(0, Math.min(h - 1, Math.floor(startGy)));
  let gx = Math.max(0, Math.min(w - 1, Math.floor(goalGx)));
  let gy = Math.max(0, Math.min(h - 1, Math.floor(goalGy)));

  if (sx === gx && sy === gy) {
    return isTileBlockedForDomain(world, gx, gy, faction, domain)
      ? []
      : [{gx: goalGx, gy: goalGy}];
  }

  // On huge 240×240..400×400 maps, step cleanly toward an intermediate horizon waypoint so cross-map marches never stall!
  const rawDist = Math.hypot(gx - sx, gy - sy);
  let usingHorizon = false;
  if (rawDist > 72) {
    const stepFrac = 56 / rawDist;
    const hx = Math.max(1, Math.min(w - 2, Math.round(sx + (gx - sx) * stepFrac)));
    const hy = Math.max(1, Math.min(h - 2, Math.round(sy + (gy - sy) * stepFrac)));
    const horizonTile = findNearestPassableTile(world, hx + 0.5, hy + 0.5, faction, domain, 6);
    if (horizonTile) {
      gx = Math.floor(horizonTile.gx);
      gy = Math.floor(horizonTile.gy);
      usingHorizon = true;
    }
  }

  if (isTileBlockedForDomain(world, gx, gy, faction, domain)) {
    let bestD = Infinity;
    let bestX = -1;
    let bestY = -1;
    for (let rad = 1; rad <= 6; rad++) {
      for (let oy = -rad; oy <= rad; oy++) {
        for (let ox = -rad; ox <= rad; ox++) {
          const nx = gx + ox;
          const ny = gy + oy;
          if (!isTileBlockedForDomain(world, nx, ny, faction, domain)) {
            const d = Math.hypot(nx - sx, ny - sy);
            if (d < bestD) {
              bestD = d;
              bestX = nx;
              bestY = ny;
            }
          }
        }
      }
      if (bestD < Infinity) break;
    }
    if (bestX === -1) return [];
    gx = bestX;
    gy = bestY;
  }

  const totalCells = w * h;
  ensureAstarCapacity(totalCells);
  astarRunStamp++;
  if (astarRunStamp >= 0x7ffffff0) {
    astarClosedStamp.fill(0);
    astarOpenStamp.fill(0);
    astarRunStamp = 1;
  }
  const stamp = astarRunStamp;

  const startIdx = sy * w + sx;
  const goalIdx = gy * w + gx;
  astarOpenStamp[startIdx] = stamp;
  astarGScore[startIdx] = 0;
  astarCameFrom[startIdx] = -1;

  let heapSize = 0;
  const heapPush = (idx: number, f: number) => {
    if (heapSize >= totalCells || !Number.isFinite(f)) return;
    let i = heapSize++;
    astarHeapIdx[i] = idx;
    astarHeapF[i] = f;
    let siftGuard = 0;
    while (i > 0 && siftGuard++ < 32) {
      const p = (i - 1) >> 1;
      if (astarHeapF[p] <= astarHeapF[i]) break;
      const ti = astarHeapIdx[p];
      const tf = astarHeapF[p];
      astarHeapIdx[p] = astarHeapIdx[i];
      astarHeapF[p] = astarHeapF[i];
      astarHeapIdx[i] = ti;
      astarHeapF[i] = tf;
      i = p;
    }
  };
  const heapPop = (): number => {
    const top = astarHeapIdx[0];
    heapSize--;
    if (heapSize > 0) {
      astarHeapIdx[0] = astarHeapIdx[heapSize];
      astarHeapF[0] = astarHeapF[heapSize];
      let i = 0;
      let sinkGuard = 0;
      while (sinkGuard++ < 32) {
        const l = (i << 1) + 1;
        const r = l + 1;
        let smallest = i;
        if (l < heapSize && astarHeapF[l] < astarHeapF[smallest]) smallest = l;
        if (r < heapSize && astarHeapF[r] < astarHeapF[smallest]) smallest = r;
        if (smallest === i) break;
        const ti = astarHeapIdx[i];
        const tf = astarHeapF[i];
        astarHeapIdx[i] = astarHeapIdx[smallest];
        astarHeapF[i] = astarHeapF[smallest];
        astarHeapIdx[smallest] = ti;
        astarHeapF[smallest] = tf;
        i = smallest;
      }
    }
    return top;
  };

  const initH = Math.hypot(gx - sx, gy - sy);
  heapPush(startIdx, initH);

  let expansions = 0;
  let pops = 0;
  let bestVisitedIdx = startIdx;
  let bestVisitedH = initH;

  const maxDim = Math.max(w, h);
  const maxExpansions = maxDim >= 240 ? 2200 : maxDim >= 160 ? 1700 : 1200;
  const maxPops = maxExpansions * 4;
  while (heapSize > 0 && expansions < maxExpansions && pops++ < maxPops) {
    const currIdx = heapPop();
    if (currIdx === goalIdx) {
      bestVisitedIdx = goalIdx;
      break;
    }
    if (astarClosedStamp[currIdx] === stamp) continue;
    astarClosedStamp[currIdx] = stamp;
    expansions++;

    const cx = currIdx % w;
    const cy = Math.floor(currIdx / w);
    const hNow = Math.hypot(gx - cx, gy - cy);
    if (hNow < bestVisitedH) {
      bestVisitedH = hNow;
      bestVisitedIdx = currIdx;
    }

    for (let d = 0; d < DIRS.length; d++) {
      const dir = DIRS[d];
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const nIdx = ny * w + nx;
      if (astarClosedStamp[nIdx] === stamp) continue;
      if (nIdx !== goalIdx && isTileBlockedForDomain(world, nx, ny, faction, domain)) continue;
      if (dir.dx !== 0 && dir.dy !== 0) {
        if (
          isTileBlockedForDomain(world, cx + dir.dx, cy, faction, domain) ||
          isTileBlockedForDomain(world, cx, cy + dir.dy, faction, domain)
        ) {
          continue;
        }
      }
      const tentative = astarGScore[currIdx] + dir.c;
      if (astarOpenStamp[nIdx] !== stamp || tentative < astarGScore[nIdx]) {
        astarOpenStamp[nIdx] = stamp;
        astarCameFrom[nIdx] = currIdx;
        astarGScore[nIdx] = tentative;
        heapPush(nIdx, tentative + Math.hypot(gx - nx, gy - ny));
      }
    }
  }

  const pts: Array<{gx: number; gy: number}> = [];
  let cur = bestVisitedIdx;
  let guard = 0;
  const maxSteps = Math.max(480, w + h);
  while (cur !== -1 && cur !== startIdx && guard++ < maxSteps) {
    pts.push({gx: (cur % w) + 0.5, gy: Math.floor(cur / w) + 0.5});
    cur = astarCameFrom[cur];
  }
  pts.reverse();
  if (pts.length === 0) {
    if (!isTileBlockedForDomain(world, gx, gy, faction, domain) && Math.hypot(gx - sx, gy - sy) <= 1.5) {
      return [{gx: usingHorizon ? gx + 0.5 : goalGx, gy: usingHorizon ? gy + 0.5 : goalGy}];
    }
    return [];
  }
  if (!usingHorizon && bestVisitedIdx === goalIdx && !isTileBlockedForDomain(world, gx, gy, faction, domain)) {
    pts[pts.length - 1] = {gx: goalGx, gy: goalGy};
  }
  if (pts.length > 2) {
    const smooth: Array<{gx: number; gy: number}> = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = smooth[smooth.length - 1];
      const currPt = pts[i];
      const nextPt = pts[i + 1];
      const d1x = currPt.gx - prev.gx;
      const d1y = currPt.gy - prev.gy;
      const d2x = nextPt.gx - currPt.gx;
      const d2y = nextPt.gy - currPt.gy;
      if (Math.abs(d1x * d2y - d1y * d2x) > 0.01) {
        smooth.push(currPt);
      }
    }
    smooth.push(pts[pts.length - 1]);
    return smooth;
  }
  return pts;
}

// ============================================================================
// PLAYER & AI COMMANDS
// ============================================================================

export function addBanner(world: WorldState, text: string, color: string = THEME.brassBright) {
  world.lastAlertBanner = {text, color, timer: 4.0};
}

export function addTeamMessage(
  world: WorldState,
  senderFaction: FactionId,
  text: string,
): void {
  const f = getFaction(world, senderFaction);
  if (!f) return;
  const senderLabel = f.isHuman ? 'You' : HOUSE_DEFS[f.house].name;
  const color = TEAM_COLOR_DEFS[f.color].light;
  world.teamMessages.push({
    id: `msg_${world.nextEntityId++}`,
    senderFaction,
    senderLabel,
    color,
    text,
    timer: 0,
    maxTimer: 7.0,
  });
  if (world.teamMessages.length > 3) {
    world.teamMessages.splice(0, world.teamMessages.length - 3);
  }
}

export function dropMapFlare(
  world: WorldState,
  faction: FactionId,
  rawGx: number,
  rawGy: number,
): void {
  const f = getFaction(world, faction);
  if (!f) return;
  const gx = Math.max(1, Math.min(world.mapWidth - 2, rawGx));
  const gy = Math.max(1, Math.min(world.mapHeight - 2, rawGy));
  const color = TEAM_COLOR_DEFS[f.color].primary;
  world.mapFlares.push({
    id: `flare_${world.nextEntityId++}`,
    faction,
    gx,
    gy,
    color,
    timer: 0,
    maxTimer: 8.0,
  });
  if (world.mapFlares.length > 8) {
    world.mapFlares.shift();
  }

  // In a shared (lockstep) match the AI allies answer any human's flare, the
  // same way on every player's screen; only the horn is local.
  const flareFromLocal = faction === getLocalFactionId(world);
  // each house's own last flare (a Joint Attack goes there), the same on every screen of a shared match
  world.factionLastFlare = {...(world.factionLastFlare ?? {}), [faction]: {gx, gy, time: world.elapsedTime}};
  if (world.lockstep ? f.isHuman : flareFromLocal) {
    if (flareFromLocal) {
      world.lastPlayerFlare = {gx, gy, time: world.elapsedTime};
      gameAudio.playFlareHorn();
    }

    const livingAllies = world.factions.filter(
      (other) =>
        !other.isHuman &&
        !other.eliminated &&
        isAllied(world, other.id, faction),
    );
    let repliesSent = 0;
    for (const ally of livingAllies) {
      const combatLand = world.units.filter(
        (u) =>
          u.faction === ally.id &&
          !u.dying &&
          !u.garrisonedInId &&
          u.type !== 'settler' &&
          u.type !== 'highSovereign' &&
          !UNIT_DEFS[u.type].isLandCivilian &&
          UNIT_DEFS[u.type].domain === 'land',
      );
      const warships = world.units.filter(
        (u) =>
          u.faction === ally.id &&
          !u.dying &&
          !UNIT_DEFS[u.type].isNavalCivilian &&
          UNIT_DEFS[u.type].domain === 'naval',
      );

      // Route available combat squads toward flare coordinates
      const landSpot = findNearestPassableTile(world, gx, gy, ally.id, 'land', 6);
      const waterSpot = findNearestPassableTile(world, gx, gy, ally.id, 'naval', 7);
      let routedLand = 0;
      let needsSeaCrossing = false;
      if (combatLand.length > 0 && landSpot) {
        const testPath = findPath(
          world,
          combatLand[0].gx,
          combatLand[0].gy,
          landSpot.gx,
          landSpot.gy,
          ally.id,
          'land',
        );
        const endPt = testPath[testPath.length - 1];
        const pathReaches =
          testPath.length > 0 &&
          endPt &&
          Math.hypot(endPt.gx - landSpot.gx, endPt.gy - landSpot.gy) < 12;

        if (pathReaches) {
          const candidates = combatLand.filter(
            (u) =>
              u.order.type === 'idle' ||
              u.order.type === 'move' ||
              u.order.type === 'attackMove' ||
              u.order.type === 'patrol',
          );
          const sendCount = Math.max(
            1,
            Math.ceil((candidates.length > 0 ? candidates.length : combatLand.length) * 0.7),
          );
          const squad = (candidates.length > 0 ? candidates : combatLand).slice(0, sendCount);
          for (const u of squad) {
            u.order = {type: 'attackMove', gx: landSpot.gx, gy: landSpot.gy};
            u.currentOrder = 'ATTACK_MOVE';
            u.path = findPath(world, u.gx, u.gy, landSpot.gx, landSpot.gy, ally.id, 'land');
            routedLand++;
          }
        } else {
          needsSeaCrossing = true;
          if (ally.aiAmphibious.stage === 'IDLE') {
            ally.aiAmphibious.cooldown = Math.min(ally.aiAmphibious.cooldown, 2);
          }
        }
      }

      if (waterSpot && warships.length > 0) {
        const sendShips = warships.filter(
          (s) => s.order.type === 'idle' || s.order.type === 'move',
        );
        for (const s of sendShips.slice(0, 4)) {
          s.order = {type: 'attackMove', gx: waterSpot.gx, gy: waterSpot.gy};
          s.currentOrder = 'ATTACK_MOVE';
          s.path = findPath(world, s.gx, s.gy, waterSpot.gx, waterSpot.gy, ally.id, 'naval');
        }
      }

      if (repliesSent < 2) {
        if (needsSeaCrossing) {
          addTeamMessage(world, ally.id, 'Preparing barges for your flare!');
        } else if (routedLand > 0) {
          addTeamMessage(world, ally.id, 'Marching to your flare!');
        } else {
          addTeamMessage(world, ally.id, 'Acknowledged! Training forces for your flare.');
        }
        repliesSent++;
      }
    }
  }
}

export function issueAllyDefendBase(
  world: WorldState,
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const livingAllies = world.factions.filter(
    (f) => !f.isHuman && !f.eliminated && isAllied(world, f.id, actorFaction),
  );
  if (livingAllies.length === 0) return false;

  const pKeep =
    world.buildings.find((b) => b.faction === actorFaction && b.type === 'keepHall') ??
    world.buildings.find((b) => b.faction === actorFaction && b.type === 'citadel') ??
    world.buildings.find((b) => b.faction === actorFaction);
  const pSov = getSovereignLocation(world, actorFaction);
  const homeGx = pKeep ? pKeep.tx + pKeep.size * 0.5 : world.factions[actorFaction].baseGx;
  const homeGy = pKeep ? pKeep.ty + pKeep.size * 0.5 : world.factions[actorFaction].baseGy;

  // Locate nearest hostile unit menacing player base, Settlers, or High Sovereign
  let threatGx = homeGx;
  let threatGy = homeGy;
  let bestDist = 26;
  for (const u of world.units) {
    if (u.dying || u.garrisonedInId || !isHostile(world, u.faction, actorFaction)) continue;
    const dKeep = Math.hypot(u.gx - homeGx, u.gy - homeGy);
    const dSov = pSov ? Math.hypot(u.gx - pSov.gx, u.gy - pSov.gy) : 999;
    const d = Math.min(dKeep, dSov);
    if (d < bestDist) {
      bestDist = d;
      threatGx = u.gx;
      threatGy = u.gy;
    }
  }

  let replies = 0;
  for (const ally of livingAllies) {
    const mil = world.units.filter(
      (u) =>
        u.faction === ally.id &&
        !u.dying &&
        !u.garrisonedInId &&
        u.type !== 'settler' &&
        u.type !== 'highSovereign' &&
        !UNIT_DEFS[u.type].isLandCivilian &&
        UNIT_DEFS[u.type].domain === 'land',
    );
    const count = Math.max(1, Math.ceil(mil.length * 0.75));
    const dest =
      findNearestPassableTile(world, threatGx, threatGy, ally.id, 'land', 6) ?? {
        gx: threatGx,
        gy: threatGy,
      };
    for (const u of mil.slice(0, count)) {
      u.order = {type: 'attackMove', gx: dest.gx, gy: dest.gy};
      u.currentOrder = 'ATTACK_MOVE';
      u.path = findPath(world, u.gx, u.gy, dest.gx, dest.gy, ally.id, 'land');
    }
    if (replies < 2) {
      addTeamMessage(
        world,
        ally.id,
        mil.length > 0
          ? 'Rushing squads to defend your stronghold!'
          : 'Raising garrison troops to aid your defense!',
      );
      replies++;
    }
  }
  gameAudio.playConfirmSelect();
  return true;
}

export function issueAllyJointAttack(
  world: WorldState,
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const livingAllies = world.factions.filter(
    (f) => !f.isHuman && !f.eliminated && isAllied(world, f.id, actorFaction),
  );
  if (livingAllies.length === 0) return false;
  if (isTreatyActive(world)) {
    if (actorFaction === getLocalFactionId(world)) {
      gameAudio.playErrorBuzz();
      addBanner(world, 'Peace Treaty active — Joint Attack waits until borders open!', '#FDE047');
    }
    return false;
  }

  const lastFlare = world.lockstep ? world.factionLastFlare?.[actorFaction] ?? null : world.lastPlayerFlare;
  const recentFlare = lastFlare && world.elapsedTime - lastFlare.time <= 120 ? lastFlare : null;

  let targetGx = 0;
  let targetGy = 0;
  let usingFlare = false;
  if (recentFlare) {
    targetGx = recentFlare.gx;
    targetGy = recentFlare.gy;
    usingFlare = true;
  } else {
    const pf = world.factions[actorFaction];
    const hostileBld =
      world.buildings.find((b) => isHostile(world, b.faction, actorFaction) && b.type === 'grandMonument') ??
      world.buildings
        .filter((b) => isHostile(world, b.faction, actorFaction) && (b.type === 'keepHall' || b.type === 'citadel'))
        .sort(
          (a, b) =>
            Math.hypot(a.tx - pf.baseGx, a.ty - pf.baseGy) -
            Math.hypot(b.tx - pf.baseGx, b.ty - pf.baseGy),
        )[0] ??
      world.buildings.find((b) => isHostile(world, b.faction, actorFaction));
    if (!hostileBld) return false;
    targetGx = hostileBld.tx + hostileBld.size * 0.5;
    targetGy = hostileBld.ty + hostileBld.size * 0.5;
  }

  let replies = 0;
  for (const ally of livingAllies) {
    const mil = world.units.filter(
      (u) =>
        u.faction === ally.id &&
        !u.dying &&
        !u.garrisonedInId &&
        u.type !== 'settler' &&
        u.type !== 'highSovereign' &&
        !UNIT_DEFS[u.type].isLandCivilian &&
        UNIT_DEFS[u.type].domain === 'land',
    );
    const dest =
      findNearestPassableTile(world, targetGx, targetGy, ally.id, 'land', 7) ?? {
        gx: targetGx,
        gy: targetGy,
      };
    const canMarch =
      mil.length > 0 &&
      (() => {
        const p = findPath(world, mil[0].gx, mil[0].gy, dest.gx, dest.gy, ally.id, 'land');
        const end = p[p.length - 1];
        return Boolean(end && Math.hypot(end.gx - dest.gx, end.gy - dest.gy) < 12);
      })();

    if (canMarch) {
      const sendCount = Math.max(1, Math.ceil(mil.length * 0.8));
      for (const u of mil.slice(0, sendCount)) {
        u.order = {type: 'attackMove', gx: dest.gx, gy: dest.gy};
        u.currentOrder = 'ATTACK_MOVE';
        u.path = findPath(world, u.gx, u.gy, dest.gx, dest.gy, ally.id, 'land');
      }
    } else if (ally.aiAmphibious.stage === 'IDLE') {
      ally.aiAmphibious.cooldown = 0;
    }

    if (replies < 2) {
      addTeamMessage(
        world,
        ally.id,
        usingFlare
          ? 'Launching joint push on your flare!'
          : canMarch
            ? 'Marching with you on the enemy stronghold!'
            : 'Mobilizing amphibious fleet for the joint assault!',
      );
      replies++;
    }
  }
  gameAudio.playWarHorn();
  return true;
}

export function requestAllyTribute(
  world: WorldState,
  res: ResourceType,
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const livingAllies = world.factions
    .filter((f) => !f.isHuman && !f.eliminated && isAllied(world, f.id, actorFaction))
    .sort((a, b) => b.resources[res] - a.resources[res]);
  if (livingAllies.length === 0) return false;

  const label = res[0].toUpperCase() + res.slice(1);
  const donor = livingAllies.find((a) => a.resources[res] >= 300);
  if (donor) {
    const pf = world.factions[actorFaction];
    if (!isInfiniteResources(world)) {
      donor.resources[res] -= 200;
    }
    pf.resources[res] += 200;
    addTeamMessage(world, donor.id, `Sending 200 ${label} to your stores!`);
    if (actorFaction === getLocalFactionId(world)) gameAudio.playCoinPickup();
    return true;
  }

  addTeamMessage(world, livingAllies[0].id, `Running low on ${label}!`);
  if (actorFaction === getLocalFactionId(world)) gameAudio.playErrorBuzz();
  return false;
}

export function sendAllyTribute(
  world: WorldState,
  res: ResourceType,
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const livingAllies = world.factions
    .filter((f) => f.id !== actorFaction && !f.eliminated && isAllied(world, f.id, actorFaction))
    .sort((a, b) => a.resources[res] - b.resources[res]);
  if (livingAllies.length === 0) return false;

  const pf = world.factions[actorFaction];
  const label = res[0].toUpperCase() + res.slice(1);
  if (!isInfiniteResources(world) && pf.resources[res] < 100) {
    if (actorFaction === getLocalFactionId(world)) {
      gameAudio.playErrorBuzz();
      addBanner(world, `Need at least 100 ${label} to gift an ally.`, '#F59E0B');
    }
    return false;
  }
  if (!isInfiniteResources(world)) {
    pf.resources[res] -= 100;
  }
  const recipient = livingAllies[0];
  recipient.resources[res] += 100;
  addTeamMessage(world, actorFaction, `Gifted 100 ${label} to ${recipient.name}!`);
  if (actorFaction === getLocalFactionId(world) || recipient.id === getLocalFactionId(world)) {
    gameAudio.playCoinPickup();
  }
  return true;
}

export function issueAllyStartTrade(
  world: WorldState,
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const livingAllies = world.factions.filter(
    (f) => !f.isHuman && !f.eliminated && isAllied(world, f.id, actorFaction),
  );
  if (livingAllies.length === 0) return false;

  const playerPost =
    world.buildings.find(
      (b) => b.faction === actorFaction && b.type === 'tradePost' && b.built,
    ) ?? null;
  const playerWharf =
    world.buildings.find(
      (b) => b.faction === actorFaction && b.type === 'timberWharf' && b.built,
    ) ?? null;

  let replies = 0;
  for (const ally of livingAllies) {
    ally.aiTradeRequested = true;
    let rerouted = 0;
    if (playerPost) {
      const wagons = world.units.filter(
        (u) => u.faction === ally.id && u.type === 'merchantWagon' && !u.dying,
      );
      for (const w of wagons) {
        if (assignLandTradeRoute(world, w, playerPost)) rerouted++;
      }
    }
    if (playerWharf) {
      const brigs = world.units.filter(
        (u) => u.faction === ally.id && u.type === 'merchantBrig' && !u.dying,
      );
      for (const b of brigs) {
        if (assignMerchantTradeRoute(world, b, playerWharf)) rerouted++;
      }
    }

    const allyHasHub = world.buildings.some(
      (b) => b.faction === ally.id && (b.type === 'tradePost' || b.type === 'timberWharf'),
    );
    if (replies < 2) {
      addTeamMessage(
        world,
        ally.id,
        rerouted > 0
          ? 'Routing Merchant caravans straight to your realm!'
          : allyHasHub
            ? 'Training merchants to trade with your posts!'
            : 'Building a Highland Trade Post to begin mutual trade!',
      );
      replies++;
    }
  }
  gameAudio.playCoinPickup();
  return true;
}

export function spawnVfx(
  world: WorldState,
  gx: number,
  gy: number,
  kind: VfxParticle['kind'],
  color: string,
  count = 5,
) {
  for (let i = 0; i < count; i++) {
    let pt = world.freeParticles.pop();
    if (!pt) {
      if (world.particles.length >= 340) {
        pt = world.particles.shift()!;
      } else {
        pt = createBlankParticle();
      }
    }
    const ang = Math.random() * Math.PI * 2;
    const isRingLike = kind === 'ring' || kind === 'harmonic' || kind === 'wake';
    const spd = isRingLike
      ? 0
      : kind === 'dust'
        ? 0.12 + Math.random() * 0.28
        : kind === 'plume'
          ? 0.5 + Math.random() * 1.9
          : kind === 'splash'
            ? 0.6 + Math.random() * 1.7
            : kind === 'flame'
              ? 0.4 + Math.random() * 1.6
              : 0.4 + Math.random() * 1.4;
    pt.gx = gx;
    pt.gy = gy;
    pt.z =
      kind === 'smoke'
        ? 8
        : kind === 'wake'
          ? 0
          : kind === 'dust'
            ? 1.5
            : kind === 'plume'
              ? 6
              : 4;
    pt.vx = Math.cos(ang) * spd;
    pt.vy = Math.sin(ang) * spd;
    pt.vz =
      kind === 'wake'
        ? 0
        : kind === 'dust'
          ? 5 + Math.random() * 5
          : kind === 'plume'
            ? 34 + Math.random() * 28
            : kind === 'splash'
              ? 18 + Math.random() * 20
              : kind === 'flame'
                ? 16 + Math.random() * 22
                : kind === 'smoke'
                  ? 18
                  : 10 + Math.random() * 16;
    pt.size =
      kind === 'wake'
        ? 8
        : kind === 'dust'
          ? 2.2 + Math.random() * 1.6
          : kind === 'ring' || kind === 'harmonic'
            ? 14
            : kind === 'plume'
              ? 5 + Math.random() * 4
              : kind === 'flame'
                ? 4.5 + Math.random() * 4
                : 3 + Math.random() * 3;
    pt.color = color;
    pt.life = 0;
    pt.maxLife =
      kind === 'wake'
        ? 0.85
        : kind === 'dust'
          ? 0.44 + Math.random() * 0.18
          : kind === 'plume'
            ? 0.78
            : kind === 'splash'
              ? 0.55
              : kind === 'flame'
                ? 0.42
                : kind === 'smoke'
                  ? 0.9
                  : kind === 'ring' || kind === 'harmonic'
                    ? 0.65
                    : 0.45;
    pt.kind = kind;
    world.particles.push(pt);
  }
}

export function spawnWaterSplash(
  world: WorldState,
  gx: number,
  gy: number,
  intensity: 'small' | 'medium' | 'large' = 'small',
): void {
  const count = intensity === 'large' ? 12 : intensity === 'medium' ? 7 : 4;
  spawnVfx(world, gx, gy, 'splash', '#E0F2FE', count);
  spawnVfx(world, gx, gy, 'wake', 'rgba(186, 230, 253, 0.85)', intensity === 'large' ? 2 : 1);
  if (intensity === 'large') {
    spawnVfx(world, gx, gy, 'plume', '#BAE6FD', 8);
  }
  if (isTileVisibleToPlayer(world, gx, gy)) {
    gameAudio.playWaterSplash();
  }
}

export function setSelectedBuildings(world: WorldState, ids: string[]): void {
  world.selectedBuildingIds = ids;
  world.selectedBuildingId = ids[0] ?? null;
}

export function queueUnitDistributed(
  world: WorldState,
  buildingIds: string[],
  unitType: UnitTypeId,
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const candidates = buildingIds
    .map((id) => world.buildings.find((b) => b.id === id && b.faction === actorFaction && b.built))
    .filter((b): b is BuildingEntity =>
      Boolean(b && getBuildingTrainableUnits(world, actorFaction, b.type).includes(unitType)),
    );
  if (candidates.length === 0) return false;
  const open = candidates.filter((b) => b.queue.length < 6);
  if (open.length === 0) {
    if (actorFaction === getLocalFactionId(world)) {
      gameAudio.playErrorBuzz();
      addBanner(world, 'All selected production queues are full.', '#F59E0B');
    }
    return false;
  }
  open.sort((a, b) => {
    if (a.queue.length !== b.queue.length) return a.queue.length - b.queue.length;
    const remA = a.queue[0] ? a.queue[0].duration - a.queue[0].progress : 0;
    const remB = b.queue[0] ? b.queue[0].duration - b.queue[0].progress : 0;
    return remA - remB;
  });
  return queueUnit(world, open[0], unitType);
}

export function getSovereignLocation(
  world: WorldState,
  faction: FactionId,
): {
  gx: number;
  gy: number;
  unit: UnitEntity;
  building: BuildingEntity | null;
  barge: UnitEntity | null;
} | null {
  const sov = world.units.find(
    (u) => u.faction === faction && u.type === 'highSovereign' && !u.dying && u.hp > 0,
  );
  if (!sov) return null;
  if (sov.garrisonedInId) {
    const bld = world.buildings.find((b) => b.id === sov.garrisonedInId);
    if (bld) {
      return {
        gx: bld.tx + bld.size * 0.5,
        gy: bld.ty + bld.size * 0.5,
        unit: sov,
        building: bld,
        barge: null,
      };
    }
    const barge = world.units.find(
      (u) => u.id === sov.garrisonedInId && !u.dying,
    );
    if (barge) {
      return {gx: barge.gx, gy: barge.gy, unit: sov, building: null, barge};
    }
  }
  return {gx: sov.gx, gy: sov.gy, unit: sov, building: null, barge: null};
}

export function selectPlayerSovereign(
  world: WorldState,
): {gx: number; gy: number} | null {
  const loc = getSovereignLocation(world, getLocalFactionId(world));
  if (!loc) return null;
  if (loc.building) {
    setSelectedBuildings(world, [loc.building.id]);
    world.selectedUnitIds = [];
  } else if (loc.barge) {
    world.selectedUnitIds = [loc.barge.id];
    setSelectedBuildings(world, []);
  } else {
    world.selectedUnitIds = [loc.unit.id];
    setSelectedBuildings(world, []);
  }
  return {gx: loc.gx, gy: loc.gy};
}

export function activateSpyNetwork(
  world: WorldState,
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  if (!isCrownGuardActive(world) || world.outcome !== 'playing') return false;
  const isLocal = actorFaction === getLocalFactionId(world);
  if (world.spyNetworkCooldown > 0) {
    if (isLocal) {
      gameAudio.playErrorBuzz();
      addBanner(
        world,
        `Spy Network recharging (${Math.ceil(world.spyNetworkCooldown)}s remaining).`,
        '#F59E0B',
      );
    }
    return false;
  }
  const pf = world.factions[actorFaction];
  if (!pf || pf.resources.gold < 400) {
    if (isLocal) {
      gameAudio.playErrorBuzz();
      addBanner(world, 'Spy Network requires 400 Gold.', '#EF4444');
    }
    return false;
  }
  pf.resources.gold -= 400;
  world.spyRevealTimer = 8.0;
  world.spyNetworkCooldown = 20.0;
  updateFogOfWar(world);
  let spottedCount = 0;
  for (const f of world.factions) {
    if (!f.eliminated && isHostile(world, f.id, actorFaction)) {
      const loc = getSovereignLocation(world, f.id);
      if (loc) {
        spottedCount++;
        world.minimapPings.push({gx: loc.gx, gy: loc.gy, color: '#FDE047', timer: 0, maxTimer: 8.0});
        world.minimapPings.push({
          gx: loc.gx,
          gy: loc.gy,
          color: TEAM_COLOR_DEFS[f.color].primary,
          timer: 0.35,
          maxTimer: 8.0,
        });
      }
    }
  }
  if (spottedCount > 0) {
    addBanner(
      world,
      `Spy Network Active (8s): ${spottedCount} hostile High Sovereign${spottedCount > 1 ? 's' : ''} revealed!`,
      '#FDE047',
    );
  }
  gameAudio.playGeneralShieldPickup();
  return true;
}

export function queueUnit(
  world: WorldState,
  building: BuildingEntity,
  unitType: UnitTypeId,
): boolean {
  const f = getFaction(world, building.faction);
  if (!f) return false;
  const def = UNIT_DEFS[unitType];
  if (!building.built || building.queue.length >= 6) return false;
  if (f.era < def.era) return false;
  if (def.requiresTech && !f.techs[def.requiresTech]) {
    if (building.faction === getLocalFactionId(world)) {
      gameAudio.playErrorBuzz();
      addBanner(
        world,
        `Requires ${TECH_DEFS[def.requiresTech].name} researched at Highland Academy.`,
        '#F59E0B',
      );
    }
    return false;
  }
  if (f.popCurrent >= f.popCap) {
    if (building.faction === getLocalFactionId(world)) {
      gameAudio.playErrorBuzz();
      addBanner(world, 'Population cap reached! Build a Highland Cottage.', '#F59E0B');
    }
    return false;
  }
  const cost = getEffectiveUnitCost(world, building.faction, unitType);
  if (!isInfiniteResources(world) && !canAfford(f, cost)) {
    if (building.faction === getLocalFactionId(world)) {
      gameAudio.playErrorBuzz();
      addBanner(world, 'Insufficient resources to train unit.', '#EF4444');
    }
    return false;
  }
  if (!isInfiniteResources(world)) spendCost(f, cost);
  const stats = getEffectiveUnitStats(world, building.faction, unitType);
  let speedBonus = world.settings.turboMode ? 1 / 2.5 : 1;
  if (f.house === 'veridia' && building.type === 'fletcherYard') {
    speedBonus *= 1 / 1.2;
  }
  if (building.type === 'timberWharf' && f.techs.techMasterJoinery) {
    speedBonus *= 1 / 1.35;
  }
  const dur = world.cheatSwiftBuild ? 0.15 : def.trainTime * speedBonus;
  building.queue.push({
    kind: 'unit',
    id: unitType,
    label: stats.name,
    progress: 0,
    duration: dur,
  });
  recalcPopulation(world);
  if (building.faction === getLocalFactionId(world)) gameAudio.playConfirmSelect();
  return true;
}

export function queueTech(
  world: WorldState,
  building: BuildingEntity,
  techId: TechId,
): boolean {
  const f = getFaction(world, building.faction);
  if (!f) return false;
  const def = TECH_DEFS[techId];
  if (!building.built || building.queue.length >= 6) return false;
  if (f.era < def.era || f.techs[techId] || f.researchingTechs[techId]) return false;
  if (def.requires && !f.techs[def.requires]) return false;
  if (!isInfiniteResources(world) && !canAfford(f, def.cost)) {
    if (building.faction === getLocalFactionId(world)) {
      gameAudio.playErrorBuzz();
      addBanner(world, 'Insufficient resources for research.', '#EF4444');
    }
    return false;
  }
  if (!isInfiniteResources(world)) spendCost(f, def.cost);
  f.researchingTechs[techId] = true;
  const dur = world.cheatSwiftBuild
    ? 0.15
    : def.researchTime / (world.settings.turboMode ? 2.5 : 1.0);
  building.queue.push({
    kind: 'tech',
    id: techId,
    label: def.name,
    progress: 0,
    duration: dur,
  });
  if (building.faction === getLocalFactionId(world)) gameAudio.playConfirmSelect();
  return true;
}

export function queueEraAdvance(
  world: WorldState,
  building: BuildingEntity,
): boolean {
  if (building.type !== 'keepHall' || !building.built) return false;
  const check = canAdvanceEra(world, building.faction);
  if (!check.ok || check.nextEra === null) {
    if (building.faction === getLocalFactionId(world)) {
      gameAudio.playErrorBuzz();
      if (check.reason) addBanner(world, check.reason, '#F59E0B');
    }
    return false;
  }
  const f = getFaction(world, building.faction);
  if (!f) return false;
  const eraDef = ERA_DEFS[check.nextEra];
  if (!isInfiniteResources(world)) spendCost(f, eraDef.cost);
  f.advancingEra = check.nextEra;
  const dur = world.cheatSwiftBuild
    ? 0.2
    : eraDef.researchTime / (world.settings.turboMode ? 2.5 : 1.0);
  building.queue.push({
    kind: 'era',
    id: String(check.nextEra),
    label: eraDef.name,
    progress: 0,
    duration: dur,
  });
  if (building.faction === getLocalFactionId(world)) {
    gameAudio.playConfirmSelect();
    addBanner(world, `Advancing to ${eraDef.name}...`, THEME.brassBright);
  }
  return true;
}

export function triggerRallyHorn(world: WorldState, keep: BuildingEntity): void {
  if (keep.type !== 'keepHall' || !keep.built) return;
  const cx = keep.tx + keep.size * 0.5;
  const cy = keep.ty + keep.size * 0.5;
  const cap = BUILDING_DEFS.keepHall.garrisonCap ?? 15;
  if (!keep.rallyHornActive) {
    keep.rallyHornActive = true;
    let called = 0;
    const nearbySettlers = world.units
      .filter(
        (u) =>
          u.faction === keep.faction &&
          u.type === 'settler' &&
          !u.dying &&
          !u.garrisonedInId &&
          Math.hypot(u.gx - cx, u.gy - cy) <= 16.5,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.gx - cx, a.gy - cy) - Math.hypot(b.gx - cx, b.gy - cy),
      );
    for (const u of nearbySettlers) {
      if (keep.garrisonedUnitIds.length + called >= cap) break;
      // Save each Settler's exact previous gather/build/repair task before recalling to Keep Hall
      if (
        u.order.type === 'gatherNode' ||
        u.order.type === 'gatherWildlife' ||
        u.order.type === 'gatherCropland' ||
        u.order.type === 'returnResource' ||
        u.order.type === 'build' ||
        u.order.type === 'repair'
      ) {
        u.savedWorkOrder = {...u.order};
      }
      u.orderQueue = [];
      u.order = {type: 'garrisonBuilding', targetId: keep.id, gx: cx, gy: cy};
      u.currentOrder = 'GARRISON';
      const peri =
        findOpenPerimeterApproachPoint(world, u, cx, cy, keep.size * 0.5 + 0.75, 'land') ?? {
          gx: cx,
          gy: cy,
        };
      u.path = findPath(world, u.gx, u.gy, peri.gx, peri.gy, u.faction, 'land');
      called++;
    }
    if (keep.faction === getLocalFactionId(world)) {
      gameAudio.playWarHorn();
      addBanner(
        world,
        `Rally Horn sounded! ${called} Settler${called === 1 ? '' : 's'} rushing into Keep Hall.`,
        THEME.veridiaLight,
      );
    }
  } else {
    keep.rallyHornActive = false;
    ungarrisonBuilding(world, keep);
    // Also immediately recall any Settler still running toward the Keep Hall on Rally Horn recall!
    for (const u of world.units) {
      if (
        u.faction === keep.faction &&
        u.type === 'settler' &&
        !u.dying &&
        !u.garrisonedInId &&
        u.order.type === 'garrisonBuilding' &&
        u.order.targetId === keep.id
      ) {
        u.order = {type: 'idle'};
        u.currentOrder = 'NONE';
        u.path = [];
        restoreSettlerWorkMemory(world, u);
      }
    }
    if (keep.faction === getLocalFactionId(world)) {
      gameAudio.playConfirmSelect();
      addBanner(world, 'All Clear! Sheltered Settlers returning to their previous work.', THEME.veridiaLight);
    }
  }
}

export function ungarrisonBuilding(world: WorldState, b: BuildingEntity): void {
  const cx = b.tx + b.size * 0.5;
  const cy = b.ty + b.size * 0.5;
  b.rallyHornActive = false;
  let idx = 0;
  for (const uid of [...b.garrisonedUnitIds]) {
    const u = world.units.find((x) => x.id === uid);
    if (u) {
      u.garrisonedInId = null;
      const ang = (idx++ / Math.max(1, b.garrisonedUnitIds.length)) * Math.PI * 2;
      const rawGx = Math.max(1, Math.min(world.mapWidth - 2, cx + Math.cos(ang) * (b.size * 0.65 + 0.65)));
      const rawGy = Math.max(1, Math.min(world.mapHeight - 2, cy + Math.sin(ang) * (b.size * 0.65 + 0.65)));
      const safeSpot =
        findNearestPassableTile(world, rawGx, rawGy, u.faction, 'land', 4) ?? {gx: rawGx, gy: rawGy};
      u.gx = safeSpot.gx;
      u.gy = safeSpot.gy;
      u.order = {type: 'idle'};
      u.currentOrder = 'NONE';
      u.path = [];
      if (u.type === 'settler') {
        restoreSettlerWorkMemory(world, u);
      }
    }
  }
  b.garrisonedUnitIds = [];
}

/**
 * Ungarrisons ONLY Settlers from a shelter building so High Sovereigns remain safely protected in Crown Guard.
 */
export function ungarrisonSettlersFromBuilding(
  world: WorldState,
  b: BuildingEntity,
): UnitEntity[] {
  const cx = b.tx + b.size * 0.5;
  const cy = b.ty + b.size * 0.5;
  const remaining: string[] = [];
  const released: UnitEntity[] = [];
  let idx = 0;
  const total = b.garrisonedUnitIds.length;
  for (const uid of b.garrisonedUnitIds) {
    const u = world.units.find((x) => x.id === uid && !x.dying);
    if (!u) continue;
    if (u.type !== 'settler') {
      remaining.push(uid);
      continue;
    }
    u.garrisonedInId = null;
    const ang = (idx++ / Math.max(1, total)) * Math.PI * 2;
    const rawGx = Math.max(1, Math.min(world.mapWidth - 2, cx + Math.cos(ang) * (b.size * 0.65 + 0.7)));
    const rawGy = Math.max(1, Math.min(world.mapHeight - 2, cy + Math.sin(ang) * (b.size * 0.65 + 0.7)));
    const safeSpot =
      findNearestPassableTile(world, rawGx, rawGy, u.faction, 'land', 4) ?? {gx: rawGx, gy: rawGy};
    u.gx = safeSpot.gx;
    u.gy = safeSpot.gy;
    u.order = {type: 'idle'};
    u.currentOrder = 'NONE';
    u.path = [];
    if (u.lastGatherTargetId) {
      if (u.lastGatherKind === 'node' && world.resources.some((r) => r.id === u.lastGatherTargetId && r.amount > 0)) {
        u.order = {type: 'gatherNode', targetId: u.lastGatherTargetId};
        u.currentOrder = 'GATHER';
      } else if (
        u.lastGatherKind === 'cropland' &&
        world.buildings.some((cb) => cb.id === u.lastGatherTargetId && cb.built && (cb.foodLeft ?? 0) > 0)
      ) {
        u.order = {type: 'gatherCropland', targetId: u.lastGatherTargetId};
        u.currentOrder = 'GATHER';
      }
    }
    released.push(u);
  }
  b.garrisonedUnitIds = remaining;
  return released;
}

export function ungarrisonRam(world: WorldState, ram: UnitEntity): void {
  let idx = 0;
  for (const uid of [...ram.garrisonedUnitIds]) {
    const u = world.units.find((x) => x.id === uid);
    if (u) {
      u.garrisonedInId = null;
      const ang = (idx++ / Math.max(1, ram.garrisonedUnitIds.length)) * Math.PI * 2;
      const drop = findNearestPassableTile(
        world,
        ram.gx + Math.cos(ang) * 1.1,
        ram.gy + Math.sin(ang) * 1.1,
        ram.faction,
        'land',
        3,
      );
      u.gx = drop ? drop.gx : Math.max(1, Math.min(world.mapWidth - 2, ram.gx + Math.cos(ang) * 1.1));
      u.gy = drop ? drop.gy : Math.max(1, Math.min(world.mapHeight - 2, ram.gy + Math.sin(ang) * 1.1));
      u.order = {type: 'idle'};
    }
  }
  ram.garrisonedUnitIds = [];
}

export function unloadTransportAt(
  world: WorldState,
  barge: UnitEntity,
  shoreGx: number,
  shoreGy: number,
): boolean {
  if (barge.type !== 'transportBarge' || barge.garrisonedUnitIds.length === 0) return false;
  const landing = findNearestPassableTile(world, shoreGx, shoreGy, barge.faction, 'land', 5);
  if (!landing) return false;
  let idx = 0;
  const count = barge.garrisonedUnitIds.length;
  for (const uid of [...barge.garrisonedUnitIds]) {
    const u = world.units.find((x) => x.id === uid && !x.dying);
    if (u) {
      u.garrisonedInId = null;
      const ang = (idx++ / Math.max(1, count)) * Math.PI * 2;
      const spot =
        findNearestPassableTile(
          world,
          landing.gx + Math.cos(ang) * 0.9,
          landing.gy + Math.sin(ang) * 0.9,
          barge.faction,
          'land',
          3,
        ) ?? landing;
      u.gx = spot.gx;
      u.gy = spot.gy;
      u.order = {type: 'idle'};
      u.path = [];
      u.anchorGx = spot.gx;
      u.anchorGy = spot.gy;
    }
  }
  barge.garrisonedUnitIds = [];
  const f = getFaction(world, barge.faction);
  if (f) {
    f.troopsFerried += count;
    f.amphibiousLandings += 1;
  }
  if (barge.faction === getLocalFactionId(world)) {
    gameAudio.playConfirmSelect();
    spawnVfx(world, landing.gx, landing.gy, 'ring', THEME.veridiaLight, 2);
  }
  return true;
}

export function unloadTransportNow(world: WorldState, barge: UnitEntity): void {
  if (barge.type !== 'transportBarge' || barge.garrisonedUnitIds.length === 0) return;
  const nearLand = findNearestPassableTile(world, barge.gx, barge.gy, barge.faction, 'land', 3);
  if (nearLand) {
    unloadTransportAt(world, barge, nearLand.gx, nearLand.gy);
    barge.order = {type: 'idle'};
    barge.path = [];
    return;
  }
  const farLand = findNearestPassableTile(world, barge.gx, barge.gy, barge.faction, 'land', 18);
  if (farLand) {
    const waterSpot = findNearestPassableTile(world, farLand.gx, farLand.gy, barge.faction, 'naval', 4);
    barge.order = {type: 'unloadTransport', gx: farLand.gx, gy: farLand.gy};
    barge.path = findPath(
      world,
      barge.gx,
      barge.gy,
      waterSpot ? waterSpot.gx : farLand.gx,
      waterSpot ? waterSpot.gy : farLand.gy,
      barge.faction,
      'naval',
    );
    if (barge.faction === getLocalFactionId(world)) {
      gameAudio.playConfirmSelect();
      addBanner(world, 'Transport Barge sailing to nearest shore to disembark.', THEME.veridiaLight);
    }
  } else if (barge.faction === getLocalFactionId(world)) {
    gameAudio.playErrorBuzz();
  }
}

export function detonatePowderUnit(world: WorldState, unit: UnitEntity): void {
  if (unit.dying || (unit.type !== 'powderSkiff' && unit.type !== 'powderSapper')) return;
  const stats = getEffectiveUnitStats(world, unit.faction, unit.type);
  const sr = stats.splashRadius ?? UNIT_DEFS[unit.type].splashRadius ?? 2.4;
  const gx = unit.gx;
  const gy = unit.gy;

  spawnVfx(world, gx, gy, 'flame', '#F97316', 14);
  spawnVfx(world, gx, gy, 'spark', '#FDE047', 12);
  spawnVfx(world, gx, gy, 'smoke', '#475569', 10);
  spawnVfx(world, gx, gy, 'ring', '#FB923C', 3);
  if (getTerrainAt(world, gx, gy).isWater) {
    spawnWaterSplash(world, gx, gy, 'large');
  }
  if (unit.faction === getLocalFactionId(world) || isTileVisibleToPlayer(world, gx, gy)) {
    gameAudio.playCannonBoom();
    world.camera.shakeTimer = 0.28;
    world.camera.shakeIntensity = 6.5;
  }

  // Zero friendly fire: damage strictly hostile units & buildings
  const blastElev = getElevationAt(world, gx, gy);
  unitSpatialGrid.forEachInRadius(gx, gy, sr, (other) => {
    if (other.id !== unit.id && isHostile(world, other.faction, unit.faction) && !other.dying) {
      const d = Math.hypot(other.gx - gx, other.gy - gy);
      const falloff = Math.max(0.4, 1 - d / (sr * 1.15));
      const dmg = Math.max(
        10,
        Math.round(computeUnitDamage(world, stats.attack, 'siege', other, stats, blastElev) * falloff),
      );
      applyDamageToUnit(world, other, dmg, unit.faction);
    }
  });

  for (const b of world.buildings) {
    if (isHostile(world, b.faction, unit.faction)) {
      const cx = b.tx + b.size * 0.5;
      const cy = b.ty + b.size * 0.5;
      const d = Math.hypot(cx - gx, cy - gy) - b.size * 0.5;
      if (d <= sr) {
        const bldMult = unit.type === 'powderSapper' ? 1.0 : 0.9;
        const rawDmg = Math.round((stats.attack + (stats.bonusVsBuildings ?? 0)) * bldMult);
        const dmg = applyElevationDamageModifier(rawDmg, blastElev, getElevationAt(world, cx, cy));
        applyDamageToBuilding(world, b, dmg, unit.faction);
      }
    }
  }

  unit.hp = 0;
  unit.dying = true;
  unit.deathTimer = 0.08;
  const f = getFaction(world, unit.faction);
  if (f) f.unitsLost++;
  world.selectedUnitIds = world.selectedUnitIds.filter((id) => id !== unit.id);
  recalcPopulation(world);
}

export function detonateSelectedPowderSkiffs(
  world: WorldState,
  unitIds: string[],
  actorFaction: FactionId = getLocalFactionId(world),
): void {
  let triggered = false;
  for (const id of [...unitIds]) {
    const u = world.units.find(
      (x) =>
        x.id === id &&
        x.faction === actorFaction &&
        (x.type === 'powderSkiff' || x.type === 'powderSapper') &&
        !x.dying,
    );
    if (u) {
      detonatePowderUnit(world, u);
      triggered = true;
    }
  }
  if (!triggered && actorFaction === getLocalFactionId(world)) gameAudio.playErrorBuzz();
}

export function selectAllMilitary(world: WorldState): UnitEntity[] {
  const mil = world.units.filter(
    (u) =>
      u.faction === getLocalFactionId(world) &&
      !u.dying &&
      !u.garrisonedInId &&
      u.type !== 'settler' &&
      !UNIT_DEFS[u.type].isNavalCivilian &&
      !UNIT_DEFS[u.type].isLandCivilian,
  );
  if (mil.length > 0) {
    world.selectedUnitIds = mil.map((u) => u.id);
    setSelectedBuildings(world, []);
  }
  return mil;
}

export function tradeResource(
  world: WorldState,
  faction: FactionId,
  res: 'wood' | 'food' | 'stone',
  mode: 'buy' | 'sell',
): boolean {
  const f = getFaction(world, faction);
  if (!f) return false;
  const basePrice = world.tradePrices[res];
  if (mode === 'buy') {
    const costGold = Math.round(basePrice * 1.2);
    if (f.resources.gold < costGold) {
      if (faction === getLocalFactionId(world)) gameAudio.playErrorBuzz();
      return false;
    }
    f.resources.gold -= costGold;
    f.resources[res] += 100;
    world.tradePrices[res] = Math.min(260, basePrice + 6);
  } else {
    if (f.resources[res] < 100) {
      if (faction === getLocalFactionId(world)) gameAudio.playErrorBuzz();
      return false;
    }
    const earnGold = Math.max(20, Math.round(basePrice * 0.78));
    f.resources[res] -= 100;
    f.resources.gold += earnGold;
    f.tradeGoldEarned += earnGold;
    world.tradePrices[res] = Math.max(35, basePrice - 6);
  }
  if (faction === getLocalFactionId(world)) gameAudio.playCoinPickup();
  return true;
}

export function setMinimapFilter(world: WorldState, filter: MinimapFilterMode): void {
  world.minimapFilter = filter;
  gameAudio.playCrispClick();
}

export function toggleDiplomacyColors(world: WorldState): boolean {
  world.diplomacyColors = !world.diplomacyColors;
  gameAudio.playCrispClick();
  addBanner(
    world,
    world.diplomacyColors
      ? 'Diplomacy Colors: ON (You: Teal • Allies: Gold • Enemies: Red)'
      : 'Standard Banner Colors',
    world.diplomacyColors ? '#5EEAD4' : '#FDE68A',
  );
  return world.diplomacyColors;
}

export function getMissingResourceMessage(f: FactionState, cost: CostBundle): string {
  if ((cost.wood ?? 0) > f.resources.wood) return 'Not enough Wood';
  if ((cost.stone ?? 0) > f.resources.stone) return 'Not enough Stone';
  if ((cost.gold ?? 0) > f.resources.gold) return 'Not enough Gold';
  if ((cost.food ?? 0) > f.resources.food) return 'Not enough Food';
  return 'Not enough resources';
}

export function computeWallLineTiles(
  world: WorldState,
  type: BuildingTypeId,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): WallLineTile[] {
  const tiles: WallLineTile[] = [];
  const seen = new Set<string>();
  const pushTile = (tx: number, ty: number) => {
    if (tiles.length >= 40) return;
    const key = `${tx},${ty}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push({tx, ty, valid: canPlaceBuilding(world, type, tx, ty)});
  };

  const dx = x1 - x0;
  const dy = y1 - y0;
  const stepX = dx >= 0 ? 1 : -1;
  const stepY = dy >= 0 ? 1 : -1;

  // Clean isometric straight or L-shaped wall line along dominant axis first
  if (Math.abs(dx) >= Math.abs(dy)) {
    for (let x = x0; x !== x1 + stepX; x += stepX) {
      pushTile(x, y0);
    }
    for (let y = y0 + stepY; y !== y1 + stepY; y += stepY) {
      pushTile(x1, y);
    }
  } else {
    for (let y = y0; y !== y1 + stepY; y += stepY) {
      pushTile(x0, y);
    }
    for (let x = x0 + stepX; x !== x1 + stepX; x += stepX) {
      pushTile(x, y1);
    }
  }
  return tiles;
}

export function setCommandMode(world: WorldState, mode: CommandTargetMode): void {
  world.commandMode = mode;
  if (mode !== 'none') {
    world.placement = null;
  }
}

export function toggleFortressGateLock(
  world: WorldState,
  buildingIds: string[],
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const gates = buildingIds
    .map((id) =>
      world.buildings.find(
        (b) => b.id === id && b.faction === actorFaction && b.type === 'fortressGate' && b.built,
      ),
    )
    .filter((b): b is BuildingEntity => Boolean(b));
  if (gates.length === 0) return false;
  const nextLocked = !Boolean(gates[0].gateLocked);
  for (const g of gates) {
    g.gateLocked = nextLocked;
    if (nextLocked) {
      g.gateOpenProgress = 0;
    }
  }
  // Nudge any unit currently standing inside a freshly locked gate cleanly outside its bounds
  if (nextLocked) {
    for (const u of world.units) {
      if (!u.dying && !u.garrisonedInId && UNIT_DEFS[u.type].domain === 'land') {
        resolveSolidObstacles(world, u);
      }
    }
  }
  gameAudio.playGateToggle();
  addBanner(
    world,
    nextLocked
      ? 'Fortress Gate LOCKED — blocks all units until unlocked.'
      : 'Fortress Gate UNLOCKED — allied forces may pass freely.',
    nextLocked ? '#F59E0B' : '#5EEAD4',
  );
  return nextLocked;
}

function getOrderOriginForQueue(u: UnitEntity): {gx: number; gy: number} {
  for (let i = u.orderQueue.length - 1; i >= 0; i--) {
    const q = u.orderQueue[i];
    if (q.gx !== undefined && q.gy !== undefined) return {gx: q.gx, gy: q.gy};
  }
  if (u.order.gx !== undefined && u.order.gy !== undefined) {
    return {gx: u.order.gx, gy: u.order.gy};
  }
  return {gx: u.gx, gy: u.gy};
}

function applyActiveOrderFields(u: UnitEntity, order: UnitOrder): void {
  u.order = order;
  u.currentOrder = mapOrderTypeToPersistentOrder(order.type);
  u.isSettled = order.type === 'idle';
  u.settledTimer = 0;
  u.crowdBlockedTimer = 0;
  u.approachBlockedTimer = 0;
  u.stuckCheckTimer = 0;
  u.stuckAnchorX = u.gx;
  u.stuckAnchorY = u.gy;
  if (order.type === 'move' || order.type === 'attackMove') {
    u.moveOrderId = order.moveOrderId ?? 0;
    u.arrivedOrderId = 0;
    u.moveGroupDestGx = order.groupDestGx ?? order.gx ?? u.gx;
    u.moveGroupDestGy = order.groupDestGy ?? order.gy ?? u.gy;
    u.moveGroupRadius = order.groupRadius ?? 2.2;
  } else if (order.type !== 'idle') {
    u.moveOrderId = 0;
    u.arrivedOrderId = 0;
  }
  if (order.gx !== undefined && order.gy !== undefined) {
    u.anchorGx = order.gx;
    u.anchorGy = order.gy;
  }
}

function pushOrSetUnitOrder(
  world: WorldState,
  u: UnitEntity,
  order: UnitOrder,
  append: boolean,
  pathGoal?: {gx: number; gy: number},
): void {
  if (append && u.order.type !== 'idle') {
    if (u.orderQueue.length < 48) {
      u.orderQueue.push(order);
    }
    return;
  }
  u.orderQueue = [];
  u.ghostPassTimer = 0;
  applyActiveOrderFields(u, order);
  if (pathGoal) {
    const dom = UNIT_DEFS[u.type].domain;
    u.path = findPath(world, u.gx, u.gy, pathGoal.gx, pathGoal.gy, u.faction, dom);
  } else {
    u.path = [];
  }
}

function advanceQueuedOrder(world: WorldState, u: UnitEntity): boolean {
  while (u.orderQueue.length > 0) {
    const next = u.orderQueue.shift()!;
    const dom = UNIT_DEFS[u.type].domain;
    if (next.type === 'move' || next.type === 'attackMove') {
      const gx = next.gx ?? u.gx;
      const gy = next.gy ?? u.gy;
      applyActiveOrderFields(u, next);
      u.path = findPath(world, u.gx, u.gy, gx, gy, u.faction, dom);
      return true;
    }
    if (next.type === 'patrol') {
      const gx = next.gx ?? u.gx;
      const gy = next.gy ?? u.gy;
      const originGx = next.originGx ?? u.gx;
      const originGy = next.originGy ?? u.gy;
      const forward = next.patrolForward ?? true;
      applyActiveOrderFields(u, {...next, originGx, originGy, patrolForward: forward});
      const destX = forward ? gx : originGx;
      const destY = forward ? gy : originGy;
      u.path = findPath(world, u.gx, u.gy, destX, destY, u.faction, dom);
      return true;
    }
    if (next.type === 'build' || next.type === 'repair') {
      const b = world.buildings.find((x) => x.id === next.targetId);
      if (!b || (next.type === 'build' && b.built) || (next.type === 'repair' && b.hp >= b.maxHp)) {
        continue;
      }
      applyActiveOrderFields(u, next);
      u.path = findPath(world, u.gx, u.gy, b.tx + b.size * 0.5, b.ty + b.size * 0.5, u.faction, dom);
      return true;
    }
    if (next.type === 'gatherNode') {
      const node = world.resources.find((r) => r.id === next.targetId && r.amount > 0);
      if (!node) continue;
      clearCarryIfSwitchingResource(u, node.resourceType, node.kind === 'shoreFish' || node.kind === 'deepFish');
      applyActiveOrderFields(u, next);
      u.lastGatherTargetId = node.id;
      u.lastGatherKind = 'node';
      u.lastGatherResourceType = node.resourceType;
      u.lastGatherNodeKind = node.kind;
      const dest =
        node.kind === 'shoreFish' && u.type === 'settler'
          ? findNearestPassableTile(world, node.gx, node.gy, u.faction, 'land', 3) ?? {gx: node.gx, gy: node.gy}
          : findOpenPerimeterApproachPoint(world, u, node.gx, node.gy, getResourceObstacleRadius(node.kind) + 0.55, dom) ?? {gx: node.gx, gy: node.gy};
      u.path = findPath(world, u.gx, u.gy, dest.gx, dest.gy, u.faction, dom);
      return true;
    }
    if (next.type === 'gatherWildlife') {
      const w = world.wildlife.find((x) => x.id === next.targetId && x.foodAmount > 0);
      if (!w) continue;
      clearCarryIfSwitchingResource(u, 'food', false);
      applyActiveOrderFields(u, next);
      u.lastGatherTargetId = w.id;
      u.lastGatherKind = 'wildlife';
      u.lastGatherResourceType = 'food';
      u.lastGatherNodeKind = null;
      u.path = findPath(world, u.gx, u.gy, w.gx, w.gy, u.faction, 'land');
      return true;
    }
    if (next.type === 'gatherCropland' || next.type === 'gatherFishWeir') {
      const b = world.buildings.find((x) => x.id === next.targetId && x.built);
      if (!b) continue;
      clearCarryIfSwitchingResource(u, 'food', next.type === 'gatherFishWeir');
      applyActiveOrderFields(u, next);
      u.lastGatherTargetId = b.id;
      u.lastGatherKind = next.type === 'gatherCropland' ? 'cropland' : 'fishWeir';
      u.lastGatherResourceType = 'food';
      u.lastGatherNodeKind = null;
      u.path = findPath(world, u.gx, u.gy, b.tx + b.size * 0.5, b.ty + b.size * 0.5, u.faction, dom);
      return true;
    }
    if (next.type === 'attackUnit') {
      const foe = world.units.find((x) => x.id === next.targetId && !x.dying && !x.garrisonedInId);
      if (!foe) continue;
      applyActiveOrderFields(u, next);
      u.path = findPath(world, u.gx, u.gy, foe.gx, foe.gy, u.faction, dom);
      return true;
    }
    if (next.type === 'attackBuilding') {
      const b = world.buildings.find((x) => x.id === next.targetId && x.hp > 0);
      if (!b) continue;
      applyActiveOrderFields(u, next);
      u.path = findPath(world, u.gx, u.gy, b.tx + b.size * 0.5, b.ty + b.size * 0.5, u.faction, dom);
      return true;
    }
    if (next.type === 'garrisonBuilding') {
      const b = world.buildings.find((x) => x.id === next.targetId && x.built);
      if (!b) continue;
      applyActiveOrderFields(u, next);
      u.path = findPath(world, u.gx, u.gy, b.tx + b.size * 0.5, b.ty + b.size * 0.5, u.faction, 'land');
      return true;
    }
    if (next.type === 'pickupCrownstone') {
      const cs = world.crownstones.find((c) => c.id === next.targetId && !c.carrierUnitId && !c.garrisonedBuildingId);
      if (!cs) continue;
      applyActiveOrderFields(u, next);
      u.path = findPath(world, u.gx, u.gy, cs.gx, cs.gy, u.faction, 'land');
      return true;
    }
    applyActiveOrderFields(u, next);
    u.path = [];
    return true;
  }
  u.order = {type: 'idle'};
  u.currentOrder = 'NONE';
  u.path = [];
  u.isSettled = true;
  u.settledTimer = 0.2;
  u.crowdBlockedTimer = 0;
  u.approachBlockedTimer = 0;
  u.ghostPassTimer = 0;
  return false;
}

export function startBuildOrder(
  world: WorldState,
  faction: FactionId,
  type: BuildingTypeId,
  tx: number,
  ty: number,
  builderIds: string[],
  append = false,
  silent = false,
): BuildingEntity | null {
  const f = getFaction(world, faction);
  if (!f) return null;
  const def = BUILDING_DEFS[type];
  if (f.era < def.era) return null;
  if (!canPlaceBuilding(world, type, tx, ty)) {
    if (faction === getLocalFactionId(world) && !silent) gameAudio.playErrorBuzz();
    return null;
  }
  const effCost = getEffectiveBuildingCost(world, faction, type);
  if (!isInfiniteResources(world) && !canAfford(f, effCost)) {
    if (faction === getLocalFactionId(world) && !silent) {
      gameAudio.playErrorBuzz();
      addBanner(world, getMissingResourceMessage(f, effCost), '#EF4444');
    }
    return null;
  }
  if (!isInfiniteResources(world)) spendCost(f, effCost);
  const b = placeBuildingDirect(world, faction, type, tx, ty, false);
  const cx = tx + def.size * 0.5;
  const cy = ty + def.size * 0.5;
  const wantsSkiff = type === 'fishWeir';
  for (const uid of builderIds) {
    const u = world.units.find(
      (x) =>
        x.id === uid &&
        !x.dying &&
        (wantsSkiff ? x.type === 'fishingSkiff' : x.type === 'settler'),
    );
    if (u) {
      // Sequential build queue: if Settler is already building, append to sequential queue;
      // if idle or not already building, start immediately on foundation #1!
      const shouldAppend = append && u.order.type === 'build';
      pushOrSetUnitOrder(world, u, {type: 'build', targetId: b.id, gx: cx, gy: cy}, shouldAppend, {
        gx: cx,
        gy: cy,
      });
    }
  }
  if (faction === getLocalFactionId(world) && !silent) {
    spawnCommandMarker(world, cx, cy, 'gather');
    gameAudio.playHammerThud();
  }
  return b;
}

export function placeWallLineOrder(
  world: WorldState,
  faction: FactionId,
  type: BuildingTypeId,
  tiles: WallLineTile[],
  builderIds: string[],
  append = false,
): {placed: number; outOfResources: boolean; missingMsg?: string} {
  const f = getFaction(world, faction);
  if (!f) return {placed: 0, outOfResources: false};
  const def = BUILDING_DEFS[type];
  const effCost = getEffectiveBuildingCost(world, faction, type);
  let placed = 0;
  let outOfResources = false;
  let missingMsg: string | undefined;
  let lastCx = 0;
  let lastCy = 0;

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    if (!canPlaceBuilding(world, type, tile.tx, tile.ty)) continue;
    if (!isInfiniteResources(world) && !canAfford(f, effCost)) {
      outOfResources = true;
      missingMsg = getMissingResourceMessage(f, effCost);
      break;
    }
    const b = startBuildOrder(
      world,
      faction,
      type,
      tile.tx,
      tile.ty,
      builderIds,
      append || placed > 0,
      true,
    );
    if (b) {
      placed++;
      lastCx = tile.tx + def.size * 0.5;
      lastCy = tile.ty + def.size * 0.5;
      if (placed === 1 && faction === getLocalFactionId(world)) {
        spawnCommandMarker(world, lastCx, lastCy, 'gather');
      }
    }
  }

  if (faction === getLocalFactionId(world)) {
    if (placed > 0) {
      if (placed > 1) spawnCommandMarker(world, lastCx, lastCy, 'gather');
      gameAudio.playHammerThud();
    } else if (!outOfResources) {
      gameAudio.playErrorBuzz();
    }
    if (outOfResources && missingMsg) {
      gameAudio.playErrorBuzz();
      addBanner(world, missingMsg, '#EF4444');
    }
  }
  return {placed, outOfResources, missingMsg};
}

function findBestTradePartner(
  world: WorldState,
  faction: FactionId,
  homeWharf: BuildingEntity,
): BuildingEntity | null {
  const hx = homeWharf.tx + homeWharf.size * 0.5;
  const hy = homeWharf.ty + homeWharf.size * 0.5;
  let best: BuildingEntity | null = null;
  let bestScore = -1;
  for (const b of world.buildings) {
    if (!b.built || b.id === homeWharf.id) continue;
    const isBuoy = b.type === 'tradeBuoy' && b.faction === NEUTRAL_FACTION;
    const isAlliedWharf =
      b.type === 'timberWharf' && b.faction !== faction && isAllied(world, b.faction, faction);
    const isFarOwnWharf = b.type === 'timberWharf' && b.faction === faction;
    if (!isBuoy && !isAlliedWharf && !isFarOwnWharf) continue;
    const bx = b.tx + b.size * 0.5;
    const by = b.ty + b.size * 0.5;
    const d = Math.hypot(bx - hx, by - hy);
    if (isFarOwnWharf && d < 10) continue;
    // Prioritize allied Wharves (+30% gold bonus!), then neutral buoys, then far own Wharves
    const score = d * (isAlliedWharf ? 1.3 : 1.0) + (isAlliedWharf ? 22 : isBuoy ? 14 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}

export function assignMerchantTradeRoute(
  world: WorldState,
  brig: UnitEntity,
  preferredPartner?: BuildingEntity | null,
): boolean {
  const faction = brig.faction;
  const friendlyWharves = world.buildings.filter(
    (b) => b.faction === faction && b.type === 'timberWharf' && b.built,
  );
  if (friendlyWharves.length === 0) return false;

  let homeWharf = friendlyWharves.find((b) => b.id === brig.tradeHomeWharfId);
  if (!homeWharf) {
    homeWharf = friendlyWharves.reduce((best, b) => {
      const db = Math.hypot(b.tx + 1 - brig.gx, b.ty + 1 - brig.gy);
      const dBest = Math.hypot(best.tx + 1 - brig.gx, best.ty + 1 - brig.gy);
      return db < dBest ? b : best;
    }, friendlyWharves[0]);
  }

  let partner = preferredPartner ?? null;
  if (partner && partner.id === homeWharf.id) {
    const otherWharf = friendlyWharves.find((b) => b.id !== partner!.id);
    if (otherWharf) {
      homeWharf = otherWharf;
    } else {
      partner = findBestTradePartner(world, faction, homeWharf);
    }
  }
  if (!partner) {
    partner = findBestTradePartner(world, faction, homeWharf);
  }
  if (!partner) return false;

  brig.tradeHomeWharfId = homeWharf.id;
  brig.tradePartnerId = partner.id;
  brig.tradeOutbound = brig.tradeGoldCarry <= 0;
  const targetBld = brig.tradeOutbound ? partner : homeWharf;
  const tx = targetBld.tx + targetBld.size * 0.5;
  const ty = targetBld.ty + targetBld.size * 0.5;
  const wharfPt = findNearestPassableTile(world, tx, ty, faction, 'naval', 4) ?? {gx: tx, gy: ty};
  brig.order = {type: 'tradeRun', targetId: targetBld.id};
  brig.path = findPath(world, brig.gx, brig.gy, wharfPt.gx, wharfPt.gy, faction, 'naval');
  return true;
}

function findBestOverlandTradePartner(
  world: WorldState,
  faction: FactionId,
  homePost: BuildingEntity,
): BuildingEntity | null {
  const hx = homePost.tx + homePost.size * 0.5;
  const hy = homePost.ty + homePost.size * 0.5;
  let best: BuildingEntity | null = null;
  let bestScore = -1;
  for (const b of world.buildings) {
    if (!b.built || b.id === homePost.id) continue;
    const isWaypost = b.type === 'overlandWaypost' && b.faction === NEUTRAL_FACTION;
    const isAlliedPost =
      b.type === 'tradePost' && b.faction !== faction && isAllied(world, b.faction, faction);
    const isFarPost = b.type === 'tradePost' && b.faction === faction;
    if (!isWaypost && !isAlliedPost && !isFarPost) continue;
    const bx = b.tx + b.size * 0.5;
    const by = b.ty + b.size * 0.5;
    const d = Math.hypot(bx - hx, by - hy);
    if (isFarPost && d < 10) continue;
    const score = d * (isAlliedPost ? 1.3 : 1.0) + (isAlliedPost ? 22 : isWaypost ? 12 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}

export function assignLandTradeRoute(
  world: WorldState,
  wagon: UnitEntity,
  preferredPartner?: BuildingEntity | null,
): boolean {
  const faction = wagon.faction;
  const friendlyPosts = world.buildings.filter(
    (b) => b.faction === faction && b.type === 'tradePost' && b.built,
  );
  if (friendlyPosts.length === 0) return false;

  let homePost = friendlyPosts.find((b) => b.id === wagon.tradeHomeWharfId);
  if (!homePost) {
    homePost = friendlyPosts.reduce((best, b) => {
      const db = Math.hypot(b.tx + 1.5 - wagon.gx, b.ty + 1.5 - wagon.gy);
      const dBest = Math.hypot(best.tx + 1.5 - wagon.gx, best.ty + 1.5 - wagon.gy);
      return db < dBest ? b : best;
    }, friendlyPosts[0]);
  }

  let partner = preferredPartner ?? null;
  if (partner && partner.id === homePost.id) {
    const otherPost = friendlyPosts.find((b) => b.id !== partner!.id);
    if (otherPost) {
      homePost = otherPost;
    } else {
      partner = findBestOverlandTradePartner(world, faction, homePost);
    }
  }
  if (!partner) {
    partner = findBestOverlandTradePartner(world, faction, homePost);
  }
  if (!partner) return false;

  wagon.tradeHomeWharfId = homePost.id;
  wagon.tradePartnerId = partner.id;
  wagon.tradeOutbound = wagon.tradeGoldCarry <= 0;
  const targetBld = wagon.tradeOutbound ? partner : homePost;
  const tx = targetBld.tx + targetBld.size * 0.5;
  const ty = targetBld.ty + targetBld.size * 0.5;
  const landPt = findNearestPassableTile(world, tx, ty, faction, 'land', 4) ?? {gx: tx, gy: ty};
  wagon.order = {type: 'landTradeRun', targetId: targetBld.id};
  wagon.path = findPath(world, wagon.gx, wagon.gy, landPt.gx, landPt.gy, faction, 'land');
  return true;
}

export function issueAttackMoveCommand(
  world: WorldState,
  unitIds: string[],
  gx: number,
  gy: number,
  faction: FactionId,
  append = false,
): void {
  const units = unitIds
    .map((id) =>
      world.units.find(
        (u) => u.id === id && u.faction === faction && !u.dying && !u.garrisonedInId,
      ),
    )
    .filter((u): u is UnitEntity => Boolean(u));
  if (units.length === 0) return;

  const landUnits = units.filter((u) => UNIT_DEFS[u.type].domain === 'land');
  const navalUnits = units.filter((u) => UNIT_DEFS[u.type].domain === 'naval');

  if (landUnits.length > 0) {
    assignFormationMoveOrders(
      world,
      landUnits,
      gx,
      gy,
      faction,
      getFormationFor(world, faction),
      'attackMove',
      append,
    );
  }
  if (navalUnits.length > 0) {
    const navalOrderId = world.nextMoveOrderId++;
    const navalGroupRadius =
      navalUnits.length <= 1 ? 1.0 : Math.max(2.6, Math.sqrt(navalUnits.length) * 1.45 + 1.5);
    navalUnits.forEach((ship, i) => {
      const spread = navalUnits.length > 1 ? 1.35 : 0;
      const ang = (i / Math.max(1, navalUnits.length)) * Math.PI * 2;
      const targetWater = findNearestPassableTile(
        world,
        gx + Math.cos(ang) * spread,
        gy + Math.sin(ang) * spread,
        faction,
        'naval',
        6,
      );
      if (targetWater) {
        pushOrSetUnitOrder(
          world,
          ship,
          {
            type: 'attackMove',
            gx: targetWater.gx,
            gy: targetWater.gy,
            moveOrderId: navalOrderId,
            groupDestGx: gx,
            groupDestGy: gy,
            groupRadius: navalGroupRadius,
          },
          append,
          targetWater,
        );
      }
    });
  }
  if (faction === getLocalFactionId(world)) {
    spawnCommandMarker(world, gx, gy, 'attack');
    gameAudio.playConfirmSelect();
  }
}

export function issuePatrolCommand(
  world: WorldState,
  unitIds: string[],
  gx: number,
  gy: number,
  faction: FactionId,
  append = false,
): void {
  const units = unitIds
    .map((id) =>
      world.units.find(
        (u) => u.id === id && u.faction === faction && !u.dying && !u.garrisonedInId,
      ),
    )
    .filter((u): u is UnitEntity => Boolean(u));
  if (units.length === 0) return;

  const landUnits = units.filter((u) => UNIT_DEFS[u.type].domain === 'land');
  const navalUnits = units.filter((u) => UNIT_DEFS[u.type].domain === 'naval');

  if (landUnits.length > 0) {
    assignFormationMoveOrders(
      world,
      landUnits,
      gx,
      gy,
      faction,
      getFormationFor(world, faction),
      'patrol',
      append,
    );
  }
  if (navalUnits.length > 0) {
    navalUnits.forEach((ship, i) => {
      const spread = navalUnits.length > 1 ? 1.15 : 0;
      const ang = (i / Math.max(1, navalUnits.length)) * Math.PI * 2;
      const targetWater = findNearestPassableTile(
        world,
        gx + Math.cos(ang) * spread,
        gy + Math.sin(ang) * spread,
        faction,
        'naval',
        6,
      );
      if (targetWater) {
        const orig = append ? getOrderOriginForQueue(ship) : {gx: ship.gx, gy: ship.gy};
        pushOrSetUnitOrder(
          world,
          ship,
          {
            type: 'patrol',
            gx: targetWater.gx,
            gy: targetWater.gy,
            originGx: orig.gx,
            originGy: orig.gy,
            patrolForward: true,
          },
          append,
          targetWater,
        );
      }
    });
  }
  if (faction === getLocalFactionId(world)) {
    spawnCommandMarker(world, gx, gy, 'move');
    gameAudio.playConfirmSelect();
  }
}

export function issueGarrisonCommand(
  world: WorldState,
  unitIds: string[],
  targetGx?: number,
  targetGy?: number,
  append = false,
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const isLocal = actorFaction === getLocalFactionId(world);
  const landUnits = unitIds
    .map((id) =>
      world.units.find(
        (u) =>
          u.id === id &&
          u.faction === actorFaction &&
          !u.dying &&
          !u.garrisonedInId &&
          UNIT_DEFS[u.type].domain === 'land' &&
          UNIT_DEFS[u.type].category !== 'siege',
      ),
    )
    .filter((u): u is UnitEntity => Boolean(u));
  if (landUnits.length === 0) {
    if (isLocal) gameAudio.playErrorBuzz();
    return false;
  }

  // Check if player clicked a specific Transport Barge or Shelter Building
  if (targetGx !== undefined && targetGy !== undefined) {
    const clickedBarge = world.units.find(
      (u) =>
        u.faction === actorFaction &&
        u.type === 'transportBarge' &&
        !u.dying &&
        Math.hypot(u.gx - targetGx, u.gy - targetGy) < 1.8,
    );
    if (clickedBarge) {
      issueSmartCommand(world, landUnits.map((u) => u.id), clickedBarge.gx, clickedBarge.gy, actorFaction, append);
      return true;
    }
    const clickedBld = world.buildings.find(
      (b) =>
        b.faction === actorFaction &&
        b.built &&
        (BUILDING_DEFS[b.type].garrisonCap ?? 0) > 0 &&
        targetGx >= b.tx - 0.6 &&
        targetGx <= b.tx + b.size + 0.6 &&
        targetGy >= b.ty - 0.6 &&
        targetGy <= b.ty + b.size + 0.6,
    );
    if (clickedBld) {
      const cx = clickedBld.tx + clickedBld.size * 0.5;
      const cy = clickedBld.ty + clickedBld.size * 0.5;
      for (const u of landUnits) {
        pushOrSetUnitOrder(
          world,
          u,
          {type: 'garrisonBuilding', targetId: clickedBld.id, gx: cx, gy: cy},
          append,
          {gx: cx, gy: cy},
        );
      }
      if (isLocal) {
        spawnCommandMarker(world, cx, cy, 'gather');
        gameAudio.playConfirmSelect();
      }
      return true;
    }
  }

  // Auto-select nearest friendly built Keep Hall, Citadel, or Stone Spire with open garrison space
  let avgX = 0;
  let avgY = 0;
  for (const u of landUnits) {
    avgX += u.gx;
    avgY += u.gy;
  }
  avgX /= landUnits.length;
  avgY /= landUnits.length;

  const shelter = world.buildings
    .filter(
      (b) =>
        b.faction === actorFaction &&
        b.built &&
        (BUILDING_DEFS[b.type].garrisonCap ?? 0) > b.garrisonedUnitIds.length,
    )
    .sort(
      (a, b) =>
        Math.hypot(a.tx + a.size * 0.5 - avgX, a.ty + a.size * 0.5 - avgY) -
        Math.hypot(b.tx + b.size * 0.5 - avgX, b.ty + b.size * 0.5 - avgY),
    )[0];

  if (!shelter) {
    gameAudio.playErrorBuzz();
    addBanner(world, 'No available Keep Hall, Citadel, or Stone Spire with garrison space.', '#F59E0B');
    return false;
  }
  const cx = shelter.tx + shelter.size * 0.5;
  const cy = shelter.ty + shelter.size * 0.5;
  for (const u of landUnits) {
    pushOrSetUnitOrder(
      world,
      u,
      {type: 'garrisonBuilding', targetId: shelter.id, gx: cx, gy: cy},
      append,
      {gx: cx, gy: cy},
    );
  }
  spawnCommandMarker(world, cx, cy, 'gather');
  gameAudio.playConfirmSelect();
  return true;
}

export function issueSmartCommand(
  world: WorldState,
  unitIds: string[],
  gx: number,
  gy: number,
  faction: FactionId,
  append = false,
  isTouch = false,
): void {
  const units = unitIds
    .map((id) => world.units.find((u) => u.id === id && u.faction === faction && !u.dying && !u.garrisonedInId))
    .filter((u): u is UnitEntity => Boolean(u));
  if (units.length === 0) return;

  // Screen-space touch hitbox helper (~30px touch radius scaled cleanly by camera zoom)
  const tapElev = getElevationAt(world, gx, gy);
  const tapW = gridToWorld(gx, gy, tapElev);
  const zoom = Math.max(0.5, world.camera.zoom);
  const touchPxRadius = 30;
  const distToTapScore = (
    tx: number,
    ty: number,
    desktopTileRad: number,
    bodyOffsetPx = 14,
  ): number | null => {
    const gridD = Math.hypot(tx - gx, ty - gy);
    if (!isTouch) {
      return gridD < desktopTileRad ? gridD : null;
    }
    const tW = gridToWorld(tx, ty, getElevationAt(world, tx, ty));
    const dxPx = (tW.wx - tapW.wx) * zoom;
    const dyGroundPx = (tW.wy - tapW.wy) * zoom;
    const dyBodyPx = (tW.wy - bodyOffsetPx - tapW.wy) * zoom;
    const screenD = Math.min(Math.hypot(dxPx, dyGroundPx), Math.hypot(dxPx, dyBodyPx));
    if (screenD <= touchPxRadius || gridD < desktopTileRad) {
      return screenD;
    }
    return null;
  };
  const bldPad = isTouch ? Math.min(0.95, 0.45 + 16 / (TILE_W * zoom)) : 0;

  // 0. Check neutral Harbor Trade Buoy click for Merchant Brigs
  const tradeBuoy = world.buildings.find(
    (b) =>
      b.type === 'tradeBuoy' &&
      b.faction === NEUTRAL_FACTION &&
      gx >= b.tx - 0.8 - bldPad &&
      gx <= b.tx + b.size + 0.8 + bldPad &&
      gy >= b.ty - 0.8 - bldPad &&
      gy <= b.ty + b.size + 0.8 + bldPad,
  );
  if (tradeBuoy) {
    const brigs = units.filter((u) => u.type === 'merchantBrig');
    if (brigs.length > 0) {
      for (const brig of brigs) {
        brig.orderQueue = [];
        assignMerchantTradeRoute(world, brig, tradeBuoy);
      }
      if (faction === getLocalFactionId(world)) {
        const cx = tradeBuoy.tx + tradeBuoy.size * 0.5;
        const cy = tradeBuoy.ty + tradeBuoy.size * 0.5;
        spawnCommandMarker(world, cx, cy, 'gather');
        gameAudio.playCoinPickup();
      }
      return;
    }
  }

  // 0b. Check neutral Overland Waypost click for Merchant Wagons
  const waypost = world.buildings.find(
    (b) =>
      b.type === 'overlandWaypost' &&
      b.faction === NEUTRAL_FACTION &&
      gx >= b.tx - 0.8 - bldPad &&
      gx <= b.tx + b.size + 0.8 + bldPad &&
      gy >= b.ty - 0.8 - bldPad &&
      gy <= b.ty + b.size + 0.8 + bldPad,
  );
  if (waypost) {
    const wagons = units.filter((u) => u.type === 'merchantWagon');
    if (wagons.length > 0) {
      for (const w of wagons) {
        w.orderQueue = [];
        assignLandTradeRoute(world, w, waypost);
      }
      if (faction === getLocalFactionId(world)) {
        const cx = waypost.tx + waypost.size * 0.5;
        const cy = waypost.ty + waypost.size * 0.5;
        spawnCommandMarker(world, cx, cy, 'gather');
        gameAudio.playCoinPickup();
      }
      return;
    }
  }

  // 0c. Check Golden Crownstone click for Lorekeepers
  let looseCrown: (typeof world.crownstones)[number] | undefined;
  let bestCrownScore = Infinity;
  for (const cs of world.crownstones) {
    if (cs.carrierUnitId || cs.garrisonedBuildingId) continue;
    const sc = distToTapScore(cs.gx, cs.gy, 1.5, 16);
    if (sc !== null && sc < bestCrownScore) {
      bestCrownScore = sc;
      looseCrown = cs;
    }
  }
  if (looseCrown) {
    const lorekeepers = units.filter((u) => u.type === 'lorekeeper' && !u.carryingCrownstoneId);
    if (lorekeepers.length > 0) {
      const picker = lorekeepers[0];
      pushOrSetUnitOrder(
        world,
        picker,
        {type: 'pickupCrownstone', targetId: looseCrown.id, gx: looseCrown.gx, gy: looseCrown.gy},
        append,
        {gx: looseCrown.gx, gy: looseCrown.gy},
      );
      if (faction === getLocalFactionId(world)) {
        spawnCommandMarker(world, looseCrown.gx, looseCrown.gy, 'gather');
        gameAudio.playConfirmSelect();
      }
      return;
    }
  }

  // 1. Check HOSTILE unit near click (closest match, never attacks allies!)
  let enemyUnit: UnitEntity | undefined;
  let bestEnemyScore = Infinity;
  for (const u of world.units) {
    if (
      !isHostile(world, u.faction, faction) ||
      u.dying ||
      u.garrisonedInId ||
      (faction === getLocalFactionId(world) && !world.lockstep && !isTileVisibleToPlayer(world, u.gx, u.gy))
    ) {
      continue;
    }
    const sc = distToTapScore(u.gx, u.gy, 1.25, 16);
    if (sc !== null && sc < bestEnemyScore) {
      bestEnemyScore = sc;
      enemyUnit = u;
    }
  }
  if (enemyUnit) {
    if (isTreatyActive(world)) {
      if (faction === getLocalFactionId(world)) {
        gameAudio.playErrorBuzz();
        addBanner(world, 'Peace Treaty active — cannot attack hostile forces yet!', '#FDE047');
      }
      return;
    }
    for (const u of units) {
      const def = UNIT_DEFS[u.type];
      if (def.isNavalCivilian || def.isLandCivilian) continue;
      const ord: UnitOrder =
        u.type === 'lorekeeper'
          ? {type: 'convertUnit', targetId: enemyUnit.id, gx: enemyUnit.gx, gy: enemyUnit.gy}
          : {type: 'attackUnit', targetId: enemyUnit.id, gx: enemyUnit.gx, gy: enemyUnit.gy};
      pushOrSetUnitOrder(world, u, ord, append, {gx: enemyUnit.gx, gy: enemyUnit.gy});
    }
    if (faction === getLocalFactionId(world)) {
      spawnCommandMarker(world, enemyUnit.gx, enemyUnit.gy, 'attack');
      gameAudio.playConfirmSelect();
    }
    return;
  }

  // 2. Check HOSTILE building near click (never neutral or allied structures!)
  const enemyBld = world.buildings.find(
    (b) =>
      isHostile(world, b.faction, faction) &&
      gx >= b.tx - 0.5 - bldPad &&
      gx <= b.tx + b.size + 0.5 + bldPad &&
      gy >= b.ty - 0.5 - bldPad &&
      gy <= b.ty + b.size + 0.5 + bldPad,
  );
  if (enemyBld) {
    if (isTreatyActive(world)) {
      if (faction === getLocalFactionId(world)) {
        gameAudio.playErrorBuzz();
        addBanner(world, 'Peace Treaty active — cannot attack hostile structures yet!', '#FDE047');
      }
      return;
    }
    const cx = enemyBld.tx + enemyBld.size * 0.5;
    const cy = enemyBld.ty + enemyBld.size * 0.5;
    for (const u of units) {
      const def = UNIT_DEFS[u.type];
      if (u.type === 'lorekeeper' || def.isNavalCivilian || def.isLandCivilian) continue;
      pushOrSetUnitOrder(
        world,
        u,
        {type: 'attackBuilding', targetId: enemyBld.id, gx: cx, gy: cy},
        append,
        {gx: cx, gy: cy},
      );
    }
    if (faction === getLocalFactionId(world)) {
      spawnCommandMarker(world, cx, cy, 'attack');
      gameAudio.playConfirmSelect();
    }
    return;
  }

  // 3. Check own OR allied building (Allied Trade Post +30%, Allied Timber Wharf +30%, repair, build, drop-off, garrison)
  const friendBld = world.buildings.find(
    (b) =>
      isAllied(world, b.faction, faction) &&
      gx >= b.tx - 0.45 - bldPad &&
      gx <= b.tx + b.size + 0.45 + bldPad &&
      gy >= b.ty - 0.45 - bldPad &&
      gy <= b.ty + b.size + 0.45 + bldPad,
  );
  if (friendBld) {
    const isOwn = friendBld.faction === faction;
    const cx = friendBld.tx + friendBld.size * 0.5;
    const cy = friendBld.ty + friendBld.size * 0.5;
    let handled = false;
    let startedAlliedTrade = false;
    for (const u of units) {
      if (u.type === 'merchantBrig' && friendBld.type === 'timberWharf' && friendBld.built) {
        u.orderQueue = [];
        if (assignMerchantTradeRoute(world, u, friendBld)) {
          handled = true;
          if (!isOwn) startedAlliedTrade = true;
        }
      } else if (u.type === 'merchantWagon' && friendBld.type === 'tradePost' && friendBld.built) {
        u.orderQueue = [];
        if (assignLandTradeRoute(world, u, friendBld)) {
          handled = true;
          if (!isOwn) startedAlliedTrade = true;
        }
      } else if (u.type === 'settler') {
        if (isOwn && !friendBld.built && friendBld.type !== 'fishWeir') {
          pushOrSetUnitOrder(world, u, {type: 'build', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
          handled = true;
        } else if (isOwn && friendBld.type === 'cropland' && friendBld.built && (friendBld.foodLeft ?? 0) > 0) {
          if (!append) {
            clearCarryIfSwitchingResource(u, 'food', false);
            u.lastGatherTargetId = friendBld.id;
            u.lastGatherKind = 'cropland';
            u.lastGatherResourceType = 'food';
            u.lastGatherNodeKind = null;
          }
          pushOrSetUnitOrder(world, u, {type: 'gatherCropland', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
          handled = true;
        } else if (friendBld.built && friendBld.hp < friendBld.maxHp && friendBld.type !== 'fishWeir') {
          pushOrSetUnitOrder(world, u, {type: 'repair', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
          handled = true;
        } else if (
          isOwn &&
          u.carryAmount > 0 &&
          u.carryType &&
          isValidDropOffBuilding(friendBld, faction, u.carryType, Boolean(u.carryFromFish), false)
        ) {
          pushOrSetUnitOrder(world, u, {type: 'returnResource', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
          handled = true;
        } else if (isOwn && friendBld.built && BUILDING_DEFS[friendBld.type].garrisonCap) {
          pushOrSetUnitOrder(world, u, {type: 'garrisonBuilding', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
          handled = true;
        }
      } else if (isOwn && u.type === 'fishingSkiff') {
        if (friendBld.type === 'fishWeir' && !friendBld.built) {
          pushOrSetUnitOrder(world, u, {type: 'build', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
          handled = true;
        } else if (friendBld.type === 'fishWeir' && friendBld.built) {
          pushOrSetUnitOrder(world, u, {type: 'gatherFishWeir', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
          if (!append) {
            u.lastGatherTargetId = friendBld.id;
            u.lastGatherKind = 'fishWeir';
            u.lastGatherResourceType = 'food';
          }
          handled = true;
        } else if (friendBld.type === 'timberWharf' && friendBld.built && u.carryAmount > 0) {
          const wharfPt = findNearestPassableTile(world, cx, cy, faction, 'naval', 4) ?? {gx: cx, gy: cy};
          pushOrSetUnitOrder(world, u, {type: 'returnResource', targetId: friendBld.id, gx: wharfPt.gx, gy: wharfPt.gy}, append, wharfPt);
          handled = true;
        }
      } else if (
        isOwn &&
        u.type === 'lorekeeper' &&
        u.carryingCrownstoneId &&
        friendBld.type === 'lorehall' &&
        friendBld.built
      ) {
        pushOrSetUnitOrder(world, u, {type: 'depositCrownstone', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
        handled = true;
      } else if (
        isOwn &&
        (BUILDING_DEFS[friendBld.type].garrisonCap ?? 0) > 0 &&
        UNIT_DEFS[u.type].category !== 'siege' &&
        UNIT_DEFS[u.type].domain === 'land'
      ) {
        pushOrSetUnitOrder(world, u, {type: 'garrisonBuilding', targetId: friendBld.id, gx: cx, gy: cy}, append, {gx: cx, gy: cy});
        handled = true;
      }
    }
    if (handled) {
      if (faction === getLocalFactionId(world)) {
        spawnCommandMarker(world, cx, cy, 'gather');
        if (startedAlliedTrade) {
          gameAudio.playCoinPickup();
          addBanner(world, 'Allied Trade Route established (+30% Gold bonus)!', '#FDE047');
        } else {
          gameAudio.playConfirmSelect();
        }
      }
      return;
    }
  }

  // 4. Check friendly OR allied wounded unit (for Lorekeeper), own Ironclad Ram, or own Transport Barge
  let friendUnit: UnitEntity | undefined;
  let bestFriendScore = Infinity;
  for (const u of world.units) {
    if (
      !isAllied(world, u.faction, faction) ||
      u.dying ||
      u.garrisonedInId ||
      unitIds.includes(u.id)
    ) {
      continue;
    }
    const sc = distToTapScore(u.gx, u.gy, 1.45, 16);
    if (sc !== null && sc < bestFriendScore) {
      bestFriendScore = sc;
      friendUnit = u;
    }
  }
  if (friendUnit) {
    let acted = false;
    if (friendUnit.faction === faction && friendUnit.type === 'transportBarge') {
      const cap = getTransportCapacity(world, faction);
      const landToBoard = units.filter((u) => UNIT_DEFS[u.type].domain === 'land');
      if (landToBoard.length > 0) {
        let avgX = 0;
        let avgY = 0;
        for (const u of landToBoard) {
          avgX += u.gx;
          avgY += u.gy;
        }
        avgX /= landToBoard.length;
        avgY /= landToBoard.length;

        const pickupWater =
          findNearestPassableTile(world, (avgX + friendUnit.gx) * 0.5, (avgY + friendUnit.gy) * 0.5, faction, 'naval', 8) ??
          findNearestPassableTile(world, avgX, avgY, faction, 'naval', 12) ??
          {gx: friendUnit.gx, gy: friendUnit.gy};
        const landShore =
          findNearestPassableTile(world, pickupWater.gx, pickupWater.gy, faction, 'land', 5) ??
          findNearestPassableTile(world, friendUnit.gx, friendUnit.gy, faction, 'land', 6);

        let queued = friendUnit.garrisonedUnitIds.length;
        for (const u of landToBoard) {
          if (queued < cap) {
            pushOrSetUnitOrder(
              world,
              u,
              {type: 'boardTransport', targetId: friendUnit.id, gx: landShore ? landShore.gx : friendUnit.gx, gy: landShore ? landShore.gy : friendUnit.gy},
              append,
              landShore ?? {gx: friendUnit.gx, gy: friendUnit.gy},
            );
            queued++;
            acted = true;
          }
        }
        if (
          acted &&
          friendUnit.order.type !== 'unloadTransport' &&
          Math.hypot(pickupWater.gx - friendUnit.gx, pickupWater.gy - friendUnit.gy) > 1.4
        ) {
          friendUnit.order = {type: 'move', gx: pickupWater.gx, gy: pickupWater.gy};
          friendUnit.path = findPath(
            world,
            friendUnit.gx,
            friendUnit.gy,
            pickupWater.gx,
            pickupWater.gy,
            faction,
            'naval',
          );
        }
      }
    } else {
      for (const u of units) {
        if (u.type === 'lorekeeper' && friendUnit.hp < friendUnit.maxHp) {
          pushOrSetUnitOrder(world, u, {type: 'healUnit', targetId: friendUnit.id, gx: friendUnit.gx, gy: friendUnit.gy}, append, {gx: friendUnit.gx, gy: friendUnit.gy});
          acted = true;
        } else if (
          friendUnit.faction === faction &&
          friendUnit.type === 'ironcladRam' &&
          UNIT_DEFS[u.type].category === 'infantry' &&
          friendUnit.garrisonedUnitIds.length < (UNIT_DEFS.ironcladRam.garrisonCap ?? 4)
        ) {
          pushOrSetUnitOrder(world, u, {type: 'garrisonRam', targetId: friendUnit.id, gx: friendUnit.gx, gy: friendUnit.gy}, append, {gx: friendUnit.gx, gy: friendUnit.gy});
          acted = true;
        }
      }
    }
    if (acted) {
      if (faction === getLocalFactionId(world)) {
        spawnCommandMarker(world, friendUnit.gx, friendUnit.gy, 'gather');
        gameAudio.playConfirmSelect();
      }
      return;
    }
  }

  // 4b. Selected Transport Barge clicking/tapping land or shore -> sail & unload passengers!
  const clickedTerrain = getTerrainAt(world, gx, gy);
  const loadedBarges = units.filter(
    (u) => u.type === 'transportBarge' && u.garrisonedUnitIds.length > 0,
  );
  if (loadedBarges.length > 0 && clickedTerrain.passableBy.land) {
    const shoreWater = findNearestPassableTile(world, gx, gy, faction, 'naval', 6);
    if (shoreWater) {
      for (const barge of loadedBarges) {
        pushOrSetUnitOrder(world, barge, {type: 'unloadTransport', gx, gy}, append, shoreWater);
      }
      if (faction === getLocalFactionId(world)) {
        spawnCommandMarker(world, gx, gy, 'move');
        gameAudio.playConfirmSelect();
      }
      return;
    }
  }

  // 4c. Great Hurler right-clicking/tapping Forest trees -> bombard & clear woodland corridor!
  const treeHurlers = units.filter(
    (u) => u.type === 'stoneHurler' && getEffectiveUnitStats(world, faction, 'stoneHurler').clearsTrees,
  );
  if (treeHurlers.length > 0) {
    let clickedTree: ResourceNode | undefined;
    let bestTreeScore = Infinity;
    for (const r of world.resources) {
      if (r.kind !== 'tree') continue;
      const sc = distToTapScore(r.gx, r.gy, 1.6, 22);
      if (sc !== null && sc < bestTreeScore) {
        bestTreeScore = sc;
        clickedTree = r;
      }
    }
    if (clickedTree) {
      for (const hurler of treeHurlers) {
        pushOrSetUnitOrder(
          world,
          hurler,
          {type: 'attackGround', gx: clickedTree.gx, gy: clickedTree.gy},
          append,
          {gx: clickedTree.gx, gy: clickedTree.gy},
        );
      }
      if (faction === getLocalFactionId(world)) {
        spawnCommandMarker(world, clickedTree.gx, clickedTree.gy, 'attack');
        gameAudio.playConfirmSelect();
      }
      return;
    }
  }

  // 5. Check Resource Node or Wildlife for Settlers & Fishing Skiffs (closest match + generous touch hitbox)
  const hasSettler = units.some((u) => u.type === 'settler');
  const hasSkiff = units.some((u) => u.type === 'fishingSkiff');
  if (hasSettler || hasSkiff) {
    let resNode: ResourceNode | undefined;
    let bestResScore = Infinity;
    for (const r of world.resources) {
      if (r.amount <= 0) continue;
      const bodyOff = r.kind === 'tree' ? 22 : r.kind === 'shoreFish' || r.kind === 'deepFish' ? 4 : 12;
      const sc = distToTapScore(r.gx, r.gy, 1.5, bodyOff);
      if (sc !== null && sc < bestResScore) {
        bestResScore = sc;
        resNode = r;
      }
    }
    let wild: WildlifeEntity | undefined;
    let bestWildScore = Infinity;
    if (hasSettler) {
      for (const wl of world.wildlife) {
        if (wl.foodAmount <= 0) continue;
        const sc = distToTapScore(wl.gx, wl.gy, 1.35, 12);
        if (sc !== null && sc < bestWildScore) {
          bestWildScore = sc;
          wild = wl;
        }
      }
    }
    // If both a resource node and wildlife are near the tap, choose the closer one!
    const pickWildFirst = Boolean(wild && (!resNode || bestWildScore < bestResScore));
    if (pickWildFirst && wild) {
      for (const u of units) {
        if (u.type === 'settler') {
          if (!append) {
            clearCarryIfSwitchingResource(u, 'food', false);
            u.lastGatherTargetId = wild.id;
            u.lastGatherKind = 'wildlife';
            u.lastGatherResourceType = 'food';
            u.lastGatherNodeKind = null;
          }
          pushOrSetUnitOrder(world, u, {type: 'gatherWildlife', targetId: wild.id, gx: wild.gx, gy: wild.gy}, append, {gx: wild.gx, gy: wild.gy});
        }
      }
      if (faction === getLocalFactionId(world)) {
        spawnCommandMarker(world, wild.gx, wild.gy, 'gather');
        gameAudio.playConfirmSelect();
      }
      return;
    }
    if (resNode) {
      const isFish = resNode.kind === 'shoreFish' || resNode.kind === 'deepFish';
      let gathered = false;
      for (const u of units) {
        if (u.type === 'fishingSkiff' && isFish) {
          if (!append) {
            clearCarryIfSwitchingResource(u, 'food', true);
            u.lastGatherTargetId = resNode.id;
            u.lastGatherKind = 'node';
            u.lastGatherResourceType = 'food';
            u.lastGatherNodeKind = resNode.kind;
          }
          pushOrSetUnitOrder(world, u, {type: 'gatherNode', targetId: resNode.id, gx: resNode.gx, gy: resNode.gy}, append, {gx: resNode.gx, gy: resNode.gy});
          gathered = true;
        } else if (u.type === 'settler' && resNode.kind !== 'deepFish') {
          if (!append) {
            clearCarryIfSwitchingResource(u, resNode.resourceType, resNode.kind === 'shoreFish');
            u.lastGatherTargetId = resNode.id;
            u.lastGatherKind = 'node';
            u.lastGatherResourceType = resNode.resourceType;
            u.lastGatherNodeKind = resNode.kind;
          }
          const dest =
            resNode.kind === 'shoreFish'
              ? findNearestPassableTile(world, resNode.gx, resNode.gy, faction, 'land', 3) ?? {gx: resNode.gx, gy: resNode.gy}
              : findOpenPerimeterApproachPoint(world, u, resNode.gx, resNode.gy, getResourceObstacleRadius(resNode.kind) + 0.55, 'land') ?? {gx: resNode.gx, gy: resNode.gy};
          pushOrSetUnitOrder(world, u, {type: 'gatherNode', targetId: resNode.id, gx: resNode.gx, gy: resNode.gy}, append, dest);
          gathered = true;
        } else {
          pushOrSetUnitOrder(world, u, {type: 'move', gx: resNode.gx, gy: resNode.gy}, append, {gx: resNode.gx, gy: resNode.gy});
        }
      }
      if (gathered) {
        if (faction === getLocalFactionId(world)) {
          spawnCommandMarker(world, resNode.gx, resNode.gy, 'gather');
          gameAudio.playConfirmSelect();
        }
        return;
      }
    }
    if (wild) {
      for (const u of units) {
        if (u.type === 'settler') {
          if (!append) {
            clearCarryIfSwitchingResource(u, 'food', false);
            u.lastGatherTargetId = wild.id;
            u.lastGatherKind = 'wildlife';
            u.lastGatherResourceType = 'food';
            u.lastGatherNodeKind = null;
          }
          pushOrSetUnitOrder(world, u, {type: 'gatherWildlife', targetId: wild.id, gx: wild.gx, gy: wild.gy}, append, {gx: wild.gx, gy: wild.gy});
        }
      }
      if (faction === getLocalFactionId(world)) {
        spawnCommandMarker(world, wild.gx, wild.gy, 'gather');
        gameAudio.playConfirmSelect();
      }
      return;
    }
  }

  // 6. Formation Move order aligned to movement vector
  const landUnits = units.filter((u) => UNIT_DEFS[u.type].domain === 'land');
  const navalUnits = units.filter((u) => UNIT_DEFS[u.type].domain === 'naval');

  if (landUnits.length > 0) {
    assignFormationMoveOrders(
      world,
      landUnits,
      gx,
      gy,
      faction,
      getFormationFor(world, faction),
      'move',
      append,
    );
  }
  if (navalUnits.length > 0) {
    const navalOrderId = world.nextMoveOrderId++;
    const navalGroupRadius =
      navalUnits.length <= 1 ? 1.0 : Math.max(2.6, Math.sqrt(navalUnits.length) * 1.45 + 1.5);
    const cols = Math.max(1, Math.ceil(Math.sqrt(navalUnits.length)));
    const rows = Math.ceil(navalUnits.length / cols);
    navalUnits.forEach((ship, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const ox = (c - (cols - 1) * 0.5) * 1.45;
      const oy = (r - (rows - 1) * 0.5) * 1.45;
      const targetWater =
        navalUnits.length === 1
          ? findOpenCrowdSlot(world, gx, gy, faction, 'naval', ship.id)
          : findNearestPassableTile(world, gx + ox, gy + oy, faction, 'naval', 6);
      if (targetWater) {
        pushOrSetUnitOrder(
          world,
          ship,
          {
            type: 'move',
            gx: targetWater.gx,
            gy: targetWater.gy,
            moveOrderId: navalOrderId,
            groupDestGx: gx,
            groupDestGy: gy,
            groupRadius: navalGroupRadius,
          },
          append,
          targetWater,
        );
      }
    });
  }
  if (faction === getLocalFactionId(world)) {
    spawnCommandMarker(world, gx, gy, 'move');
    gameAudio.playCrispClick();
  }
}

function getFormationRankPriority(u: UnitEntity): number {
  const def = UNIT_DEFS[u.type];
  if (u.type === 'ironcladRam' || u.type === 'warTusker' || u.type === 'royalTusker') return 0;
  if (
    def.category === 'cavalry' &&
    u.type !== 'steppeHorsebow' &&
    u.type !== 'mountedArcher'
  ) {
    return 1;
  }
  if (def.category === 'infantry' && u.type !== 'hatchetWarden') return 2;
  if (u.type === 'hatchetWarden' || u.type === 'javelineer') return 3;
  if (
    def.category === 'ranged' ||
    u.type === 'steppeHorsebow' ||
    u.type === 'mountedArcher'
  ) {
    return 4;
  }
  if (def.category === 'siege') return 5;
  return 6;
}

function snapSlotToOpenTile(
  world: WorldState,
  gx: number,
  gy: number,
  faction: FactionId = PLAYER_FACTION,
  domain: MovementDomain = 'land',
): {gx: number; gy: number} {
  const clampedX = Math.max(1, Math.min(world.mapWidth - 2, gx));
  const clampedY = Math.max(1, Math.min(world.mapHeight - 2, gy));
  const tx = Math.floor(clampedX);
  const ty = Math.floor(clampedY);
  if (!isTileBlockedForDomain(world, tx, ty, faction, domain)) {
    return {gx: clampedX, gy: clampedY};
  }
  const found = findNearestPassableTile(world, clampedX, clampedY, faction, domain, 4);
  return found ?? {gx: clampedX, gy: clampedY};
}

function assignFormationMoveOrders(
  world: WorldState,
  units: UnitEntity[],
  destGx: number,
  destGy: number,
  faction: FactionId,
  formation: FormationType,
  orderKind: 'move' | 'attackMove' | 'patrol' = 'move',
  append = false,
): void {
  const groupOrderId = orderKind === 'patrol' ? 0 : world.nextMoveOrderId++;
  const formationExtra =
    formation === 'flank' ? 2.6 : formation === 'staggered' ? 1.8 : 1.3;
  const groupRadius =
    units.length <= 1
      ? 0.85
      : Math.max(2.3, Math.sqrt(units.length) * 1.15 + formationExtra);

  const applySlot = (u: UnitEntity, slot: {gx: number; gy: number}) => {
    if (!append && u.type === 'catapult' && !u.packed) {
      u.isPackingToggle = true;
      u.packProgress = 0;
    }
    const orig = append ? getOrderOriginForQueue(u) : {gx: u.gx, gy: u.gy};
    const ord: UnitOrder =
      orderKind === 'patrol'
        ? {
            type: 'patrol',
            gx: slot.gx,
            gy: slot.gy,
            originGx: orig.gx,
            originGy: orig.gy,
            patrolForward: true,
          }
        : {
            type: orderKind,
            gx: slot.gx,
            gy: slot.gy,
            moveOrderId: groupOrderId,
            groupDestGx: destGx,
            groupDestGy: destGy,
            groupRadius,
          };
    pushOrSetUnitOrder(world, u, ord, append, slot);
  };

  if (units.length === 1) {
    const u = units[0];
    const slot = findOpenCrowdSlot(world, destGx, destGy, faction, 'land', u.id);
    applySlot(u, slot);
    return;
  }

  let avgX = 0;
  let avgY = 0;
  for (const u of units) {
    const refPt = append ? getOrderOriginForQueue(u) : {gx: u.gx, gy: u.gy};
    avgX += refPt.gx;
    avgY += refPt.gy;
  }
  avgX /= units.length;
  avgY /= units.length;

  let dx = destGx - avgX;
  let dy = destGy - avgY;
  const dist = Math.hypot(dx, dy);
  let fwdX = 1;
  let fwdY = -1;
  if (dist > 0.25) {
    fwdX = dx / dist;
    fwdY = dy / dist;
  } else {
    const len = Math.hypot(fwdX, fwdY);
    fwdX /= len;
    fwdY /= len;
  }
  const rightX = -fwdY;
  const rightY = fwdX;

  // Frontline melee ranks lead; ranged, siege, and support trail cleanly behind
  const sorted = [...units].sort(
    (a, b) => getFormationRankPriority(a) - getFormationRankPriority(b),
  );

  if (formation === 'box') {
    // BOX FORMATION: armored melee ring guarding ranged, Lorekeepers, High Sovereign & siege inside core!
    const coreUnits = sorted.filter((u) => getFormationRankPriority(u) >= 3);
    const guardUnits = sorted.filter((u) => getFormationRankPriority(u) < 3);
    const innerCols = Math.max(1, Math.ceil(Math.sqrt(Math.max(1, coreUnits.length))));
    const innerRows = Math.max(1, Math.ceil(coreUnits.length / innerCols));
    const innerSpacing = 1.05;

    coreUnits.forEach((u, i) => {
      const r = Math.floor(i / innerCols);
      const c = i % innerCols;
      const lat = (c - (innerCols - 1) * 0.5) * innerSpacing;
      const dep = ((innerRows - 1) * 0.5 - r) * innerSpacing;
      const slot = snapSlotToOpenTile(
        world,
        destGx + rightX * lat + fwdX * dep,
        destGy + rightY * lat + fwdY * dep,
        faction,
      );
      applySlot(u, slot);
    });

    const ringRadX = Math.max(1.5, innerCols * 0.62 + 1.0);
    const ringRadY = Math.max(1.5, innerRows * 0.62 + 1.0);
    const ringUnits = guardUnits.length > 0 ? guardUnits : sorted;
    if (guardUnits.length > 0) {
      ringUnits.forEach((u, i) => {
        const t = i / Math.max(1, ringUnits.length);
        // Walk perimeter of a square box around the protected core
        let lx = 0;
        let ly = 0;
        const p = t * 4;
        if (p < 1) {
          lx = -1 + p * 2;
          ly = 1;
        } else if (p < 2) {
          lx = 1;
          ly = 1 - (p - 1) * 2;
        } else if (p < 3) {
          lx = 1 - (p - 2) * 2;
          ly = -1;
        } else {
          lx = -1;
          ly = -1 + (p - 3) * 2;
        }
        const slot = snapSlotToOpenTile(
          world,
          destGx + rightX * (lx * ringRadX) + fwdX * (ly * ringRadY),
          destGy + rightY * (lx * ringRadX) + fwdY * (ly * ringRadY),
          faction,
        );
        applySlot(u, slot);
      });
    }
    return;
  }

  if (formation === 'flank') {
    // FLANK FORMATION: splits army into left and right flanking wings separated by a wide central corridor
    const leftWing: UnitEntity[] = [];
    const rightWing: UnitEntity[] = [];
    sorted.forEach((u, i) => {
      if (i % 2 === 0) leftWing.push(u);
      else rightWing.push(u);
    });
    const wingGap = Math.max(2.3, Math.min(4.2, 1.8 + Math.sqrt(sorted.length) * 0.45));
    const placeWing = (wing: UnitEntity[], side: -1 | 1) => {
      const cols = Math.max(2, Math.ceil(Math.sqrt(wing.length * 1.4)));
      const rows = Math.ceil(wing.length / cols);
      wing.forEach((u, idx) => {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        const itemsInRow = row === rows - 1 ? wing.length - row * cols : cols;
        const localLat = (col - (itemsInRow - 1) * 0.5) * 1.05;
        const lateral = side * wingGap + localLat;
        const depth = ((rows - 1) * 0.5 - row) * 1.08 + 0.35;
        const slot = snapSlotToOpenTile(
          world,
          destGx + rightX * lateral + fwdX * depth,
          destGy + rightY * lateral + fwdY * depth,
          faction,
        );
        applySlot(u, slot);
      });
    };
    placeWing(leftWing, -1);
    placeWing(rightWing, 1);
    return;
  }

  const isStaggered = formation === 'staggered';
  const colSpacing = isStaggered ? 1.75 : 1.02;
  const rowSpacing = isStaggered ? 1.56 : 1.04;
  const cols = isStaggered
    ? Math.max(3, Math.ceil(Math.sqrt(sorted.length * 1.4)))
    : Math.max(4, Math.ceil(Math.sqrt(sorted.length * 2.1)));
  const totalRows = Math.ceil(sorted.length / cols);

  sorted.forEach((u, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const itemsInRow =
      row === totalRows - 1 ? sorted.length - row * cols : cols;
    const staggerShift = isStaggered && row % 2 === 1 ? 0.5 : 0;
    const lateral = (col - (itemsInRow - 1) * 0.5 + staggerShift) * colSpacing;
    // Row 0 is the front rank (+fwd), higher rows stack behind (-fwd)
    const depth = ((totalRows - 1) * 0.5 - row) * rowSpacing;

    const rawX = destGx + rightX * lateral + fwdX * depth;
    const rawY = destGy + rightY * lateral + fwdY * depth;
    const slot = snapSlotToOpenTile(world, rawX, rawY, faction);
    applySlot(u, slot);
  });
}

/** Formation used for a faction's group moves. In a shared match it comes from
 *  that faction's own last formation order, never from this screen's setting. */
export function getFormationFor(world: WorldState, faction: FactionId): FormationType {
  if (world.lockstep) return world.factionFormations?.[faction] ?? 'line';
  return faction === getLocalFactionId(world) ? world.formation : 'line';
}

export function setUnitsFormation(
  world: WorldState,
  formation: FormationType,
  unitIds?: string[],
  actorFaction: FactionId = getLocalFactionId(world),
): void {
  if (actorFaction === getLocalFactionId(world)) {
    world.formation = formation;
    gameAudio.playCrispClick();
  }
  if (world.lockstep) {
    world.factionFormations = {...(world.factionFormations ?? {}), [actorFaction]: formation};
  }
  const ids = unitIds ?? world.selectedUnitIds;
  const mil = ids
    .map((id) =>
      world.units.find(
        (u) =>
          u.id === id &&
          u.faction === actorFaction &&
          u.type !== 'settler' &&
          !u.dying &&
          !u.garrisonedInId,
      ),
    )
    .filter((u): u is UnitEntity => Boolean(u));
  if (mil.length >= 2) {
    let cx = 0;
    let cy = 0;
    for (const u of mil) {
      cx += u.gx;
      cy += u.gy;
    }
    cx /= mil.length;
    cy /= mil.length;
    assignFormationMoveOrders(world, mil, cx, cy, actorFaction, formation);
  }
}

export function setUnitsStance(world: WorldState, unitIds: string[], stance: UnitStance): void {
  for (const id of unitIds) {
    const u = world.units.find((x) => x.id === id);
    if (u) {
      u.stance = stance;
      u.anchorGx = u.gx;
      u.anchorGy = u.gy;
    }
  }
  gameAudio.playCrispClick();
}

export function toggleCatapultPack(world: WorldState, unitIds: string[]): void {
  for (const id of unitIds) {
    const u = world.units.find((x) => x.id === id && x.type === 'catapult' && !x.dying);
    if (u && !u.isPackingToggle) {
      u.isPackingToggle = true;
      u.packProgress = 0;
      u.order = {type: 'idle'};
      u.path = [];
    }
  }
  gameAudio.playFootstepWood();
}

export function toggleAutoScout(
  world: WorldState,
  unitIds?: string[],
  actorFaction: FactionId = getLocalFactionId(world),
): boolean {
  const isLocal = actorFaction === getLocalFactionId(world);
  const candidates = (unitIds && unitIds.length > 0
    ? unitIds
        .map((id) => world.units.find((u) => u.id === id))
        .filter((u): u is UnitEntity => Boolean(u))
    : world.units
  ).filter(
    (u) =>
      u.faction === actorFaction &&
      u.type === 'outrider' &&
      !u.dying &&
      !u.garrisonedInId,
  );
  if (candidates.length === 0) {
    if (isLocal) {
      gameAudio.playErrorBuzz();
      addBanner(world, 'No Outrider scouts available for Auto-Scout.', '#F59E0B');
    }
    return false;
  }
  const allScouting = candidates.every((u) => u.order.type === 'autoScout');
  for (const u of candidates) {
    if (allScouting) {
      u.order = {type: 'idle'};
      u.path = [];
    } else {
      u.order = {type: 'autoScout'};
      u.path = [];
    }
  }
  gameAudio.playConfirmSelect();
  addBanner(
    world,
    allScouting
      ? 'Auto-Scout disabled on Outriders.'
      : `Auto-Scout enabled on ${candidates.length} Outrider${candidates.length > 1 ? 's' : ''}!`,
    '#5EEAD4',
  );
  return !allScouting;
}

export function toggleFullMapReveal(world: WorldState): boolean {
  const next = !(world.cheatRevealMap && world.cheatClearFog);
  world.cheatRevealMap = next;
  world.cheatClearFog = next;
  updateFogOfWar(world);
  gameAudio.playConfirmSelect();
  addBanner(
    world,
    next ? 'Full Map & Live Vision revealed!' : 'Standard Fog of War restored.',
    next ? '#FDE047' : '#94A3B8',
  );
  return next;
}

export function executeCheatCommand(
  world: WorldState,
  rawCmd: string,
  actorFaction: FactionId = getLocalFactionId(world),
): {ok: boolean; message: string} {
  if (!world.settings.allowCheats) {
    return {ok: false, message: 'Cheats are disabled for this match.'};
  }
  const cmd = rawCmd.trim().toLowerCase();
  if (!cmd) return {ok: false, message: 'Enter a command.'};

  const pf = world.factions[actorFaction];
  if (!pf) return {ok: false, message: 'No active realm.'};
  if (cmd === 'revealmap') {
    world.cheatRevealMap = !world.cheatRevealMap;
    updateFogOfWar(world);
    const msg = world.cheatRevealMap
      ? 'Reveal Map ON — all highland terrain uncovered.'
      : 'Reveal Map OFF — standard exploration resumed.';
    addBanner(world, msg, '#FDE047');
    gameAudio.playConfirmSelect();
    return {ok: true, message: msg};
  }
  if (cmd === 'clearfog') {
    world.cheatClearFog = !world.cheatClearFog;
    updateFogOfWar(world);
    const msg = world.cheatClearFog
      ? 'Clear Fog ON — active Fog of War lifted.'
      : 'Clear Fog OFF — Fog of War restored.';
    addBanner(world, msg, '#FDE047');
    gameAudio.playConfirmSelect();
    return {ok: true, message: msg};
  }
  if (cmd === 'swiftbuild') {
    world.cheatSwiftBuild = !world.cheatSwiftBuild;
    const msg = world.cheatSwiftBuild
      ? 'Swift Build ON — instant construction, training & research!'
      : 'Swift Build OFF — standard build speed restored.';
    addBanner(world, msg, '#5EEAD4');
    gameAudio.playPowerupChime();
    return {ok: true, message: msg};
  }
  if (cmd === 'feast') {
    pf.resources.food += 1000;
    const msg = 'Royal Feast! +1,000 Food delivered to your stores.';
    addBanner(world, msg, '#FB7185');
    gameAudio.playCoinPickup();
    return {ok: true, message: msg};
  }
  if (cmd === 'timber') {
    pf.resources.wood += 1000;
    const msg = 'Highland Timber! +1,000 Wood delivered to your stores.';
    addBanner(world, msg, '#A3E635');
    gameAudio.playCoinPickup();
    return {ok: true, message: msg};
  }
  if (cmd === 'treasury') {
    pf.resources.gold += 1000;
    const msg = 'Crown Treasury! +1,000 Gold delivered to your vaults.';
    addBanner(world, msg, '#FACC15');
    gameAudio.playCoinPickup();
    return {ok: true, message: msg};
  }
  if (cmd === 'quarry') {
    pf.resources.stone += 1000;
    const msg = 'Master Quarry! +1,000 Stone delivered to your yards.';
    addBanner(world, msg, '#E2E8F0');
    gameAudio.playCoinPickup();
    return {ok: true, message: msg};
  }
  if (cmd === 'ironchariot') {
    const keep =
      world.buildings.find((b) => b.faction === actorFaction && b.type === 'keepHall') ??
      world.buildings.find((b) => b.faction === actorFaction);
    const baseGx = keep ? keep.tx + keep.size * 0.5 + 2.5 : pf.baseGx;
    const baseGy = keep ? keep.ty + keep.size * 0.5 - 2.5 : pf.baseGy;
    const spot = findNearestPassableTile(world, baseGx, baseGy, actorFaction, 'land', 8) ?? {
      gx: baseGx,
      gy: baseGy,
    };
    const roadster = spawnUnit(world, actorFaction, 'clockworkRoadster', spot.gx, spot.gy);
    recalcPopulation(world);
    if (actorFaction === getLocalFactionId(world)) {
      world.selectedUnitIds = [roadster.id];
      setSelectedBuildings(world, []);
    }
    spawnVfx(world, roadster.gx, roadster.gy, 'ring', '#FDE047', 3);
    spawnVfx(world, roadster.gx, roadster.gy, 'spark', '#38BDF8', 10);
    const msg = 'Clockwork Roadster deployed at your Keep Hall! Rev the brass repeaters!';
    addBanner(world, msg, '#FDE047');
    gameAudio.playLevelUpStinger();
    return {ok: true, message: msg};
  }
  if (cmd === 'crowntriumph') {
    recordTimelineSample(world);
    world.winningTeamKey = getTeamKey(world, actorFaction);
    world.victoryReason = 'cheat';
    syncLocalPerspective(world);
    const msg = 'Crown Triumph declared! Instant Victory!';
    addBanner(world, msg, '#FDE047');
    return {ok: true, message: msg};
  }

  gameAudio.playErrorBuzz();
  return {
    ok: false,
    message: `Unknown command "${rawCmd}". Try revealmap, clearfog, swiftbuild, feast, timber, treasury, quarry, ironchariot, or crowntriumph.`,
  };
}

export function scuttleSelected(
  world: WorldState,
  unitIds?: string[],
  buildingIds?: string[],
  actorFaction: FactionId = getLocalFactionId(world),
): void {
  const isLocal = actorFaction === getLocalFactionId(world);
  const uIds = unitIds ?? world.selectedUnitIds;
  const bIds = buildingIds ?? world.selectedBuildingIds;
  if (uIds.length > 0) {
    for (const id of uIds) {
      const u = world.units.find((x) => x.id === id && x.faction === actorFaction);
      if (u && u.type !== 'highSovereign') {
        u.hp = 0;
        u.dying = true;
        u.deathTimer = 0.7;
      }
    }
    if (isLocal) world.selectedUnitIds = [];
    recalcPopulation(world);
    if (isLocal) gameAudio.playMeleePunch();
  } else if (bIds.length > 0) {
    let scuttled = false;
    for (const bid of [...bIds]) {
      const idx = world.buildings.findIndex(
        (b) => b.id === bid && b.faction === actorFaction,
      );
      if (idx !== -1) {
        const b = world.buildings[idx];
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        ungarrisonBuilding(world, b);
        spawnRubblePile(world, cx, cy, b.size, b.type);
        spawnVfx(world, cx, cy, 'smoke', '#CBD5E1', 10);
        world.buildings.splice(idx, 1);
        scuttled = true;
      }
    }
    if (isLocal) setSelectedBuildings(world, []);
    if (scuttled) {
      rebuildBlockedGrid(world);
      recalcPopulation(world);
      if (isLocal) gameAudio.playChiptuneExplosion();
    }
  }
}

// ============================================================================
// MAIN SIMULATION TICK
// ============================================================================

export function eliminateFaction(
  world: WorldState,
  fid: FactionId,
  reason: 'conquest' | 'sovereign' | 'resignation',
): void {
  const f = getFaction(world, fid);
  if (!f || f.eliminated) return;
  f.eliminated = true;
  if (reason === 'resignation') f.resigned = true;

  // Drop any Crownstones carried or housed by this eliminated faction & clear stray units/buildings
  for (const u of world.units) {
    if (u.faction === fid && !u.dying) {
      if (u.carryingCrownstoneId) {
        dropCrownstoneAt(world, u.carryingCrownstoneId, u.gx, u.gy);
        u.carryingCrownstoneId = null;
      }
      u.hp = 0;
      u.dying = true;
      u.deathTimer = 0.25;
      u.garrisonedInId = null;
    }
  }
  for (let i = world.buildings.length - 1; i >= 0; i--) {
    const b = world.buildings[i];
    if (b.faction === fid) {
      if (b.crownstoneIds.length > 0) {
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        for (const cid of b.crownstoneIds) {
          dropCrownstoneAt(world, cid, cx, cy);
        }
        b.crownstoneIds = [];
      }
      world.buildings.splice(i, 1);
    }
  }
  rebuildBlockedGrid(world);
  recalcPopulation(world);

  const hName = HOUSE_DEFS[f.house].name;
  const tag = f.isHuman ? 'You' : `${hName} (${f.name})`;
  if (reason === 'resignation') {
    addBanner(world, `${tag} concedes the field!`, THEME.brassBright);
  } else if (reason === 'sovereign') {
    addBanner(
      world,
      f.isHuman
        ? 'Your High Sovereign has fallen!'
        : `${tag}'s High Sovereign has fallen!`,
      f.isHuman ? '#EF4444' : '#FDE047',
    );
  } else {
    addBanner(
      world,
      f.isHuman ? 'Your realm has been eliminated!' : `${tag} has been defeated!`,
      f.isHuman ? '#EF4444' : '#FDE047',
    );
  }
  if (!f.isHuman) {
    gameAudio.playLevelUpStinger();
  }
}

function isFactionAlive(world: WorldState, fid: FactionId): boolean {
  const f = getFaction(world, fid);
  if (!f || f.eliminated) return false;
  if (isCrownGuardActive(world)) {
    return world.units.some(
      (u) => u.faction === fid && u.type === 'highSovereign' && !u.dying && u.hp > 0,
    );
  }
  return (
    world.buildings.some((b) => b.faction === fid && b.hp > 0) ||
    world.units.some((u) => u.faction === fid && !u.dying && u.hp > 0)
  );
}

export function updateWorld(
  world: WorldState,
  rawDt: number,
  assistOn: boolean,
  speedMult = 1.0,
): void {
  if (world.outcome !== 'playing') return;

  const dt = Math.min(0.05, rawDt) * getConfig('gameSpeed') * speedMult;
  world.elapsedTime += dt;

  if (isInfiniteResources(world)) {
    for (const f of world.factions) {
      f.resources.food = 99999;
      f.resources.wood = 99999;
      f.resources.gold = 99999;
      f.resources.stone = 99999;
    }
  }

  // Peace Treaty Countdown
  if (world.treatyRemaining > 0) {
    world.treatyRemaining = Math.max(0, world.treatyRemaining - dt);
    if (world.treatyRemaining === 0) {
      gameAudio.playWarHorn();
      addBanner(world, 'Peace Treaty Expired! All borders are open — battle begins!', '#FB923C');
    }
  }

  // Time Limit Countdown — highest combined TEAM score wins!
  if (world.settings.victoryCondition === 'time_limit' && world.timeLimitRemaining > 0) {
    world.timeLimitRemaining = Math.max(0, world.timeLimitRemaining - dt);
    if (world.timeLimitRemaining === 0) {
      recordTimelineSample(world);
      const teamTotals = new Map<string, number>();
      for (const f of world.factions) {
        const tk = getTeamKey(world, f.id);
        teamTotals.set(tk, (teamTotals.get(tk) ?? 0) + getFactionScore(world, f.id).total);
      }
      const pTeam = getTeamKey(world, getLocalFactionId(world));
      const pScore = teamTotals.get(pTeam) ?? 0;
      let bestTeam = pTeam;
      let bestScore = pScore;
      for (const [tk, sc] of teamTotals.entries()) {
        if (sc > bestScore) {
          bestScore = sc;
          bestTeam = tk;
        }
      }
      world.winningTeamKey = bestTeam;
      world.victoryReason = 'time_limit';
      world.outcome = bestTeam === pTeam ? 'victory' : 'defeat';
      return;
    }
  }

  // Timers & per-faction under-attack decay
  if (world.raidWarningCooldown > 0) world.raidWarningCooldown -= rawDt;
  if (world.sovereignWarningCooldown > 0) world.sovereignWarningCooldown -= rawDt;
  if (world.spyRevealTimer > 0) world.spyRevealTimer = Math.max(0, world.spyRevealTimer - rawDt);
  if (world.spyNetworkCooldown > 0) world.spyNetworkCooldown = Math.max(0, world.spyNetworkCooldown - rawDt);
  if (world.camera.shakeTimer > 0) world.camera.shakeTimer = Math.max(0, world.camera.shakeTimer - rawDt);
  if (world.lastAlertBanner) {
    world.lastAlertBanner.timer -= rawDt;
    if (world.lastAlertBanner.timer <= 0) world.lastAlertBanner = null;
  }
  for (const f of world.factions) {
    if (f.aiUnderAttackTimer > 0) {
      f.aiUnderAttackTimer = Math.max(0, f.aiUnderAttackTimer - rawDt);
    }
    if (f.aiCommandCooldown > 0) {
      f.aiCommandCooldown = Math.max(0, f.aiCommandCooldown - rawDt);
    }
  }

  // Rebuild Spatial Hash Grid once per tick for fast neighbor queries
  unitSpatialGrid.rebuild(world.units, world.mapWidth, world.mapHeight);

  updateWildlife(world, dt);
  updateBuildings(world, dt);
  updateUnits(world, dt);
  // Firm 2-pass unit-to-unit separation + final solid-obstacle & domain enforcement
  resolveUnitSeparationPasses(world, dt);
  updateProjectiles(world, dt);
  updateCrownstones(world, dt);
  updateGrandMonumentVictory(world, dt);
  updateEffects(world, rawDt);

  // Periodic Shared Allied Fog of War refresh
  world.fogUpdateTimer -= rawDt;
  if (world.fogUpdateTimer <= 0) {
    world.fogUpdateTimer = 0.22;
    updateFogOfWar(world);
  }

  // Periodic Timeline Sample (every 15s)
  if (world.elapsedTime >= world.nextTimelineSampleAt) {
    world.nextTimelineSampleAt = world.elapsedTime + 15;
    recordTimelineSample(world);
  }

  // Staggered Per-AI Economic Watchdogs (3s), Raid Survival & Autonomous Ally Monitors (5s)
  let ranEcoThisFrame = false;
  let ranAllyThisFrame = false;
  for (const f of world.factions) {
    if (f.isHuman || f.eliminated || f.resigned) continue;
    f.aiEcoWatchdogTimer -= dt;
    if (f.aiEcoWatchdogTimer <= 0 && !ranEcoThisFrame) {
      f.aiEcoWatchdogTimer = 3.0;
      ranEcoThisFrame = true;
      runAiEcoWatchdog(world, f.id);
    }
    f.aiAllyMonitorTimer -= dt;
    if (f.aiAllyMonitorTimer <= 0 && !ranAllyThisFrame) {
      f.aiAllyMonitorTimer = 5.0;
      ranAllyThisFrame = true;
      runAiAllyMonitor(world, f.id);
    }
  }

  // Staggered Round-Robin Multi-AI Brain (at most 1 AI ticks per cycle -> locked 60 FPS for 6 players!)
  world.aiThinkTimer -= dt;
  if (world.aiThinkTimer <= 0) {
    const aliveAis = world.factions.filter((f) => !f.isHuman && !f.eliminated);
    if (aliveAis.length > 0) {
      const pick = aliveAis[world.aiBrainCursor % aliveAis.length];
      world.aiBrainCursor = (world.aiBrainCursor + 1) % aliveAis.length;
      const baseThink =
        pick.difficulty === 'hard'
          ? 1.15
          : pick.difficulty === 'moderate'
            ? 1.75
            : 2.6;
      const effectiveTickDt = assistOn ? baseThink * 1.15 : baseThink;
      const staggered = effectiveTickDt / Math.max(1, aliveAis.length);
      world.aiThinkTimer = Math.max(0.18, staggered);
      runAiRaidSurvival(world, pick.id, effectiveTickDt);
      runAiBrainForFaction(world, pick.id, assistOn, effectiveTickDt);
    } else {
      world.aiThinkTimer = 1.0;
    }
  }

  // Per-Faction Elimination & Team-Aware Victory / Defeat Evaluation
  const crownGuard = isCrownGuardActive(world);
  for (const f of world.factions) {
    if (!f.eliminated && !isFactionAlive(world, f.id)) {
      eliminateFaction(world, f.id, crownGuard ? 'sovereign' : 'conquest');
    }
  }

  const pTeam = getTeamKey(world, getLocalFactionId(world));
  const survivingTeams = new Set<string>();
  let anyAlliedTeammateAlive = false;
  for (const f of world.factions) {
    if (!f.eliminated) {
      survivingTeams.add(getTeamKey(world, f.id));
      if (f.id !== getLocalFactionId(world) && isAllied(world, f.id, getLocalFactionId(world))) {
        anyAlliedTeammateAlive = true;
      }
    }
  }

  // If Player 0 fell while an AI teammate still fights, switch cleanly to Team Spectating!
  const p0 = world.factions[getLocalFactionId(world)];
  if (p0.eliminated && anyAlliedTeammateAlive && !world.playerSpectating) {
    world.playerSpectating = true;
    world.selectedUnitIds = [];
    setSelectedBuildings(world, []);
    addBanner(
      world,
      'You were eliminated — watching your team fight! You still win if your ally triumphs!',
      '#FDE047',
    );
  }

  if (!survivingTeams.has(pTeam)) {
    recordTimelineSample(world);
    const winner = Array.from(survivingTeams)[0] ?? null;
    world.winningTeamKey = winner;
    world.victoryReason = crownGuard ? 'sovereign' : 'conquest';
    world.outcome = 'defeat';
  } else if (survivingTeams.size === 1 && survivingTeams.has(pTeam)) {
    recordTimelineSample(world);
    world.winningTeamKey = pTeam;
    world.victoryReason = crownGuard ? 'sovereign' : 'conquest';
    world.outcome = 'victory';
  }
}

function dropCrownstoneAt(world: WorldState, crownstoneId: string, gx: number, gy: number): void {
  const cs = world.crownstones.find((c) => c.id === crownstoneId);
  if (!cs) return;
  const spot = findNearestPassableTile(world, gx, gy, NEUTRAL_FACTION, 'land', 5) ?? {gx, gy};
  cs.gx = spot.gx;
  cs.gy = spot.gy;
  cs.carrierUnitId = null;
  cs.garrisonedBuildingId = null;
  cs.ownerFaction = NEUTRAL_FACTION;
  spawnVfx(world, spot.gx, spot.gy, 'ring', '#FDE047', 2);
}

function updateCrownstones(world: WorldState, dt: number): void {
  if (world.crownstones.length === 0 || world.outcome !== 'playing') return;

  // Passive Gold income: +30 Gold/min (= 0.5 Gold/sec) per garrisoned Crownstone (+25% for House Soltlan)
  for (const f of world.factions) {
    if (f.eliminated) continue;
    const held = getFactionCrownstoneCount(world, f.id);
    if (held > 0) {
      const crownRate = f.house === 'soltlan' ? 0.625 : 0.5;
      f.crownstoneGoldAccum += held * crownRate * dt;
      if (f.crownstoneGoldAccum >= 1) {
        const whole = Math.floor(f.crownstoneGoldAccum);
        f.crownstoneGoldAccum -= whole;
        f.resources.gold += whole;
        f.totalGathered.gold += whole;
      }
    }
  }

  if (world.settings.victoryCondition !== 'standard') {
    world.crownstoneHolderTeam = null;
    world.crownstoneHolderFactionId = null;
    world.crownstoneCountdown = 200;
    return;
  }

  // Team-combined Crownstone totals across all Lorehalls on the same team!
  const totalCrowns = world.crownstones.length;
  const teamCounts = new Map<string, {count: number; repFaction: FactionId}>();
  for (const f of world.factions) {
    const c = getFactionCrownstoneCount(world, f.id);
    if (c <= 0) continue;
    const tk = getTeamKey(world, f.id);
    const cur = teamCounts.get(tk);
    if (cur) cur.count += c;
    else teamCounts.set(tk, {count: c, repFaction: f.id});
  }

  let fullTeam: string | null = null;
  let repFaction: FactionId | null = null;
  for (const [tk, info] of teamCounts.entries()) {
    if (info.count >= totalCrowns) {
      fullTeam = tk;
      repFaction = info.repFaction;
      break;
    }
  }

  const pTeam = getTeamKey(world, getLocalFactionId(world));
  if (fullTeam && repFaction !== null) {
    if (world.crownstoneHolderTeam !== fullTeam) {
      world.crownstoneHolderTeam = fullTeam;
      world.crownstoneHolderFactionId = repFaction;
      world.crownstoneCountdown = 200;
      const label = getTeamLabel(world, fullTeam);
      addBanner(
        world,
        `${label} holds all ${totalCrowns} Golden Crownstones! 200s until Team Crownstone Victory!`,
        fullTeam === pTeam ? '#FDE047' : '#FB923C',
      );
      gameAudio.playLevelUpStinger();
    } else {
      world.crownstoneCountdown = Math.max(0, world.crownstoneCountdown - dt);
      if (world.crownstoneCountdown <= 0) {
        recordTimelineSample(world);
        world.winningTeamKey = fullTeam;
        world.victoryReason = 'crownstones';
        world.outcome = fullTeam === pTeam ? 'victory' : 'defeat';
      }
    }
  } else if (world.crownstoneHolderTeam !== null) {
    addBanner(
      world,
      'A Lorehall was breached! Crownstone Victory countdown cancelled!',
      '#F59E0B',
    );
    world.crownstoneHolderTeam = null;
    world.crownstoneHolderFactionId = null;
    world.crownstoneCountdown = 200;
  }
}

function updateGrandMonumentVictory(world: WorldState, dt: number): void {
  if (world.settings.victoryCondition !== 'standard' || world.outcome !== 'playing') {
    return;
  }
  const pTeam = getTeamKey(world, getLocalFactionId(world));
  if (world.monumentHolderTeam && world.monumentBuildingId) {
    const mon = world.buildings.find(
      (b) => b.id === world.monumentBuildingId && b.type === 'grandMonument' && b.built && b.hp > 0,
    );
    if (!mon) {
      addBanner(
        world,
        'Grand Monument destroyed! Monument Victory countdown cancelled!',
        '#FB923C',
      );
      world.monumentHolderTeam = null;
      world.monumentHolderFactionId = null;
      world.monumentBuildingId = null;
      world.monumentCountdown = 200;
      return;
    }
    world.monumentCountdown = Math.max(0, world.monumentCountdown - dt);
    if (world.monumentCountdown <= 0) {
      recordTimelineSample(world);
      world.winningTeamKey = world.monumentHolderTeam;
      world.victoryReason = 'monument';
      world.outcome = world.monumentHolderTeam === pTeam ? 'victory' : 'defeat';
    }
  } else {
    const builtMon = world.buildings.find(
      (b) => b.type === 'grandMonument' && b.built && b.hp > 0 && b.faction >= 0,
    );
    if (builtMon) {
      const tk = getTeamKey(world, builtMon.faction);
      world.monumentHolderTeam = tk;
      world.monumentHolderFactionId = builtMon.faction;
      world.monumentBuildingId = builtMon.id;
      world.monumentCountdown = 200;
      const f = getFaction(world, builtMon.faction);
      const hName = f ? `${HOUSE_DEFS[f.house].name} (${getTeamLabel(world, tk)})` : getTeamLabel(world, tk);
      addBanner(
        world,
        `${hName} completed a Grand Monument! 200s until Team Monument Victory!`,
        tk === pTeam ? '#FDE047' : '#FB923C',
      );
      world.minimapPings.push({
        gx: builtMon.tx + builtMon.size * 0.5,
        gy: builtMon.ty + builtMon.size * 0.5,
        color: '#FDE047',
        timer: 0,
        maxTimer: 6.0,
      });
      gameAudio.playEraFanfare();
    }
  }
}

function recordTimelineSample(world: WorldState): void {
  const scores: number[] = [];
  const armies: number[] = [];
  const economies: number[] = [];
  const workers: number[] = [];
  const eras: EraIndex[] = [];

  for (const f of world.factions) {
    const sc = getFactionScore(world, f.id);
    const army = world.units.filter(
      (u) =>
        u.faction === f.id &&
        !u.dying &&
        u.type !== 'settler' &&
        u.type !== 'highSovereign' &&
        !UNIT_DEFS[u.type].isNavalCivilian &&
        !UNIT_DEFS[u.type].isLandCivilian,
    ).length;
    if (army > f.peakArmySize) f.peakArmySize = army;
    const work = world.units.filter(
      (u) => u.faction === f.id && !u.dying && u.type === 'settler',
    ).length;
    scores.push(sc.total);
    armies.push(army);
    economies.push(sc.economy);
    workers.push(work);
    eras.push(f.era);
  }

  world.timeline.push({
    timeSec: Math.round(world.elapsedTime),
    scores,
    armies,
    economies,
    workers,
    eras,
  });
}

function updateWildlife(world: WorldState, dt: number): void {
  for (let i = world.wildlife.length - 1; i >= 0; i--) {
    const w = world.wildlife[i];
    if (w.foodAmount <= 0) {
      world.wildlife.splice(i, 1);
      continue;
    }
    if (w.facingFlipCooldown > 0) {
      w.facingFlipCooldown = Math.max(0, w.facingFlipCooldown - dt);
    }
    if (!w.alive) {
      w.vx = 0;
      w.vy = 0;
      w.measuredSpeed = 0;
      w.fsmState = 'DIE';
      continue;
    }

    // Defensive guard: ensure land wildlife always stays on valid dry grass tiles
    if (!isValidLandWildlifeTile(world, Math.floor(w.gx), Math.floor(w.gy), false)) {
      const rescue = findNearestValidGrassTile(world, w.gx, w.gy, 10);
      if (rescue) {
        w.gx = rescue.gx;
        w.gy = rescue.gy;
        w.targetGx = rescue.gx;
        w.targetGy = rescue.gy;
        w.vx = 0;
        w.vy = 0;
      } else {
        world.wildlife.splice(i, 1);
        continue;
      }
    }

    // Rams can be herded by nearby units
    if (w.kind === 'ram' && w.ownerFaction === NEUTRAL_FACTION) {
      const claimer = world.units.find(
        (u) => !u.dying && Math.hypot(u.gx - w.gx, u.gy - w.gy) < 3.5,
      );
      if (claimer) w.ownerFaction = claimer.faction;
    }

    const isSegmentGrassSafe = (destX: number, destY: number): boolean => {
      const midX = (w.gx + destX) * 0.5;
      const midY = (w.gy + destY) * 0.5;
      return (
        isValidLandWildlifeTile(world, Math.floor(destX), Math.floor(destY), false) &&
        isValidLandWildlifeTile(world, Math.floor(midX), Math.floor(midY), false)
      );
    };

    w.wanderTimer -= dt;
    if (w.wanderTimer <= 0) {
      w.wanderTimer = 3 + simRandom(world) * 4;
      let picked = false;
      for (let tries = 0; tries < 8; tries++) {
        const ang = simRandom(world) * Math.PI * 2;
        const dist = 1.2 + simRandom(world) * 2.2;
        const candX = Math.max(2.5, Math.min(world.mapWidth - 3.5, w.gx + Math.cos(ang) * dist));
        const candY = Math.max(2.5, Math.min(world.mapHeight - 3.5, w.gy + Math.sin(ang) * dist));
        if (isSegmentGrassSafe(candX, candY)) {
          w.targetGx = candX;
          w.targetGy = candY;
          picked = true;
          break;
        }
      }
      if (!picked) {
        w.targetGx = w.gx;
        w.targetGy = w.gy;
      }
    }

    if ((w.attackCooldown ?? 0) > 0) {
      w.attackCooldown = Math.max(0, (w.attackCooldown ?? 0) - dt);
    }

    // Highland Boar (wild_boar): briefly charges back at its hunter while strictly respecting dry grass tiles!
    let charging = false;
    let attackingHunter = false;
    if (w.kind === 'wild_boar' && w.aggroTargetUnitId && (w.aggroTimer ?? 0) > 0) {
      w.aggroTimer = Math.max(0, (w.aggroTimer ?? 0) - dt);
      const hunter = world.units.find(
        (u) => u.id === w.aggroTargetUnitId && !u.dying && !u.garrisonedInId && u.hp > 0,
      );
      const homeX = w.homeGx ?? w.gx;
      const homeY = w.homeGy ?? w.gy;
      const distFromHome = Math.hypot(w.gx - homeX, w.gy - homeY);
      if (!hunter || distFromHome > 13.5 || Math.hypot(hunter.gx - w.gx, hunter.gy - w.gy) > 9.5 || (w.aggroTimer ?? 0) <= 0) {
        w.aggroTargetUnitId = null;
        w.aggroTimer = 0;
        if (isValidLandWildlifeTile(world, Math.floor(homeX), Math.floor(homeY), false)) {
          w.targetGx = homeX;
          w.targetGy = homeY;
        }
      } else {
        const dHunter = Math.hypot(hunter.gx - w.gx, hunter.gy - w.gy);
        if (dHunter <= 1.08) {
          attackingHunter = true;
          w.targetGx = w.gx;
          w.targetGy = w.gy;
          const sdx = (hunter.gx - w.gx) - (hunter.gy - w.gy);
          if (Math.abs(sdx) > 0.08) w.facingRight = sdx > 0;
          if ((w.attackCooldown ?? 0) <= 0) {
            w.attackCooldown = 1.5;
            hunter.hp = Math.max(1, hunter.hp - 5);
            hunter.hitFlashTimer = 0.16;
            spawnVfx(world, hunter.gx, hunter.gy, 'dust', '#B89F72', 3);
            if (hunter.faction === getLocalFactionId(world) && isTileVisibleToPlayer(world, w.gx, w.gy)) {
              gameAudio.playMeleePunch();
            }
          }
        } else if (isValidLandWildlifeTile(world, Math.floor(hunter.gx), Math.floor(hunter.gy), false)) {
          w.targetGx = hunter.gx;
          w.targetGy = hunter.gy;
          charging = true;
        } else {
          // Stop cleanly at dry-grass shoreline if hunter stepped onto sand/shallows/water
          w.aggroTargetUnitId = null;
          w.aggroTimer = 0;
          w.targetGx = w.gx;
          w.targetGy = w.gy;
        }
      }
    }

    // Skittish Stags flee nearby units strictly onto dry grass tiles
    let fleeing = false;
    if (w.kind === 'stag') {
      const threat = world.units.find(
        (u) => !u.dying && Math.hypot(u.gx - w.gx, u.gy - w.gy) < 3.6,
      );
      if (threat) {
        const awayX = w.gx - threat.gx;
        const awayY = w.gy - threat.gy;
        const baseAng = Math.atan2(awayY, awayX);
        const tryOffsets = [0, 0.45, -0.45, 0.95, -0.95, 1.45, -1.45];
        for (const off of tryOffsets) {
          const ang = baseAng + off;
          const candX = Math.max(2.5, Math.min(world.mapWidth - 3.5, w.gx + Math.cos(ang) * 3.8));
          const candY = Math.max(2.5, Math.min(world.mapHeight - 3.5, w.gy + Math.sin(ang) * 3.8));
          if (isSegmentGrassSafe(candX, candY)) {
            w.targetGx = candX;
            w.targetGy = candY;
            fleeing = true;
            break;
          }
        }
      }
    }

    const prevGx = w.gx;
    const prevGy = w.gy;
    const dx = w.targetGx - w.gx;
    const dy = w.targetGy - w.gy;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.18 && !attackingHunter) {
      const maxSpd =
        w.kind === 'stag'
          ? fleeing
            ? 3.2
            : 1.45
          : w.kind === 'wild_boar'
            ? charging
              ? 2.35
              : 0.95
            : 0.85;
      const brakeFactor = dist < 0.75 ? Math.max(0.22, dist / 0.75) : 1.0;
      const desiredSpd = maxSpd * brakeFactor;
      const dirX = dx / dist;
      const dirY = dy / dist;
      const blend = 1 - Math.exp(-8.5 * dt);
      w.vx += (dirX * desiredSpd - w.vx) * blend;
      w.vy += (dirY * desiredSpd - w.vy) * blend;
      const nextX = w.gx + w.vx * dt;
      const nextY = w.gy + w.vy * dt;
      const lookX = w.gx + dirX * 0.35;
      const lookY = w.gy + dirY * 0.35;
      if (
        isValidLandWildlifeTile(world, Math.floor(nextX), Math.floor(nextY), true) &&
        isValidLandWildlifeTile(world, Math.floor(lookX), Math.floor(lookY), true)
      ) {
        w.gx = nextX;
        w.gy = nextY;
      } else {
        w.targetGx = w.gx;
        w.targetGy = w.gy;
        w.vx = 0;
        w.vy = 0;
      }
      const screenVx = w.vx - w.vy;
      if (Math.abs(screenVx) > 0.14 && w.facingFlipCooldown <= 0) {
        const wantRight = screenVx > 0;
        if (wantRight !== w.facingRight) {
          w.facingRight = wantRight;
          w.facingFlipCooldown = 0.18;
        }
      }
    } else {
      w.vx = 0;
      w.vy = 0;
    }

    const moved = Math.hypot(w.gx - prevGx, w.gy - prevGy);
    const spdNow = dt > 0.0001 ? moved / dt : 0;
    if (spdNow >= 0.06) {
      w.measuredSpeed = spdNow;
      w.fsmState = 'MOVE';
      w.stridePhase += moved * (w.kind === 'stag' ? 5.4 : 6.2);
      if (w.animState.currentAction !== 'walk') {
        w.animState = {currentAction: 'walk', currentFrame: 0, timer: 0};
      }
    } else {
      w.vx = 0;
      w.vy = 0;
      w.measuredSpeed = 0;
      w.fsmState = 'IDLE';
      if (w.animState.currentAction !== 'idle' || w.animState.currentFrame !== 0) {
        w.animState = {currentAction: 'idle', currentFrame: 0, timer: 0};
      }
    }
  }
}

function spawnRubblePile(
  world: WorldState,
  gx: number,
  gy: number,
  size: number,
  type: BuildingTypeId,
): void {
  if (type === 'cropland' || type === 'fishWeir' || type === 'tradeBuoy') return;
  const isStone =
    type === 'keepHall' ||
    type === 'citadel' ||
    type === 'stoneSpire' ||
    type === 'fortressWall' ||
    type === 'fortressGate' ||
    type === 'academy' ||
    type === 'lorehall' ||
    type === 'grandMonument';
  if (world.rubblePiles.length >= 48) {
    world.rubblePiles.shift();
  }
  world.rubblePiles.push({
    gx,
    gy,
    size,
    timer: 15.0,
    maxTimer: 15.0,
    isStone,
    variant: Math.floor((gx * 7 + gy * 13) % 5),
  });
}

function updateBuildings(world: WorldState, dt: number): void {
  for (let i = world.buildings.length - 1; i >= 0; i--) {
    const b = world.buildings[i];
    if (b.hitFlashTimer > 0) b.hitFlashTimer = Math.max(0, b.hitFlashTimer - dt);
    if ((b.repairActiveTimer ?? 0) > 0) {
      b.repairActiveTimer = Math.max(0, (b.repairActiveTimer ?? 0) - dt);
    }
    if ((b.eraShimmerTimer ?? 0) > 0) {
      b.eraShimmerTimer = Math.max(0, (b.eraShimmerTimer ?? 0) - dt);
    }

    if (b.hp <= 0) {
      const cx = b.tx + b.size * 0.5;
      const cy = b.ty + b.size * 0.5;
      ungarrisonBuilding(world, b);
      if (b.crownstoneIds.length > 0) {
        b.crownstoneIds.forEach((cid, idx) => {
          const ang = (idx / Math.max(1, b.crownstoneIds.length)) * Math.PI * 2;
          dropCrownstoneAt(world, cid, cx + Math.cos(ang) * 1.4, cy + Math.sin(ang) * 1.4);
        });
        b.crownstoneIds = [];
      }
      spawnRubblePile(world, cx, cy, b.size, b.type);
      spawnVfx(world, cx, cy, 'smoke', '#94A3B8', 14);
      spawnVfx(world, cx, cy, 'spark', '#F97316', 10);
      const ownerF = getFaction(world, b.faction);
      if (ownerF) {
        ownerF.buildingsLost++;
        for (const q of b.queue) {
          if (q.kind === 'tech') delete ownerF.researchingTechs[q.id];
          if (q.kind === 'era') ownerF.advancingEra = null;
        }
      }
      if (b.faction === getLocalFactionId(world) || isTileVisibleToPlayer(world, cx, cy)) {
        gameAudio.playChiptuneExplosion();
        world.camera.shakeTimer = 0.25;
        world.camera.shakeIntensity = 6;
      }
      if (world.selectedBuildingIds.includes(b.id)) {
        setSelectedBuildings(
          world,
          world.selectedBuildingIds.filter((id) => id !== b.id),
        );
      }
      world.buildings.splice(i, 1);
      rebuildBlockedGrid(world);
      recalcPopulation(world);
      continue;
    }

    if (!b.built) continue;

    // Advance 4-phase living Cropland growth progression (loam -> seedlings -> green shoots -> swaying golden wheat)
    if (b.type === 'cropland' && (b.foodLeft ?? 0) > 0) {
      b.cropAge = Math.min(24, (b.cropAge ?? 14) + dt);
    }

    // Animated Fortress Gate doors swing/slide open when friendly/allied units approach (~2.25 tiles)
    if (b.type === 'fortressGate') {
      const cx = b.tx + b.size * 0.5;
      const cy = b.ty + b.size * 0.5;
      if (b.gateLocked) {
        b.gateOpenProgress = Math.max(0, (b.gateOpenProgress ?? 0) - dt * 3.8);
      } else {
        let alliedNear = false;
        unitSpatialGrid.forEachInRadius(cx, cy, 2.35, (u) => {
          if (
            !alliedNear &&
            !u.dying &&
            !u.garrisonedInId &&
            UNIT_DEFS[u.type].domain === 'land' &&
            isAllied(world, u.faction, b.faction)
          ) {
            alliedNear = true;
          }
        });
        const cur = b.gateOpenProgress ?? 0;
        b.gateOpenProgress = alliedNear
          ? Math.min(1, cur + dt * 4.2)
          : Math.max(0, cur - dt * 2.8);
      }
    }

    // Damaged smoke embers & flame sparks below 50% HP
    if (b.hp < b.maxHp * 0.5 && Math.random() < dt * 2.8) {
      const offX = (Math.random() - 0.5) * b.size * 0.55;
      const offY = (Math.random() - 0.5) * b.size * 0.55;
      spawnVfx(world, b.tx + b.size * 0.5 + offX, b.ty + b.size * 0.5 + offY, 'smoke', '#475569', 1);
      if (b.hp < b.maxHp * 0.38) {
        spawnVfx(world, b.tx + b.size * 0.5 + offX, b.ty + b.size * 0.5 + offY, 'flame', '#F97316', 1);
      }
    }

    // Queue progression
    if (b.queue.length > 0) {
      const item = b.queue[0];
      const swiftBoost = world.cheatSwiftBuild ? 120 : 1;
      item.progress += dt * swiftBoost;
      if (item.progress >= item.duration) {
        b.queue.shift();
        completeQueueItem(world, b, item.kind, item.id);
      }
    }

    if (b.faction === NEUTRAL_FACTION || isTreatyActive(world)) continue;

    // Defensive arrow firing (Zero friendly fire — strictly hostile units!)
    // Keep Hall: 1 base arrow when garrisoned + extra arrows proportional to garrisoned Settlers & Bowmen (up to 15)!
    const def = BUILDING_DEFS[b.type];
    const keepShooters =
      b.type === 'keepHall'
        ? b.garrisonedUnitIds.filter((uid) => {
            const gu = world.units.find((x) => x.id === uid && !x.dying);
            return Boolean(
              gu &&
                (gu.type === 'settler' ||
                  UNIT_DEFS[gu.type].category === 'ranged' ||
                  gu.type === 'mountedArcher' ||
                  gu.type === 'steppeHorsebow'),
            );
          }).length
        : 0;
    const arrowsCount =
      b.type === 'keepHall'
        ? b.garrisonedUnitIds.length > 0
          ? 1 + Math.min(10, Math.ceil(keepShooters * 0.65))
          : 0
        : b.type === 'citadel'
          ? 3 + Math.min(4, Math.floor(b.garrisonedUnitIds.length * 0.4))
          : b.type === 'stoneSpire'
            ? 1 + Math.min(2, Math.floor(b.garrisonedUnitIds.length * 0.5))
            : 0;

    if (arrowsCount > 0 && def.attack && def.attackRange) {
      b.attackCooldown -= dt;
      if (b.attackCooldown <= 0) {
        const f = getFaction(world, b.faction);
        if (!f) continue;
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        const bonusRange =
          (f.techs.rangedAtk1 ? 1.0 : 0) +
          (f.techs.rangedAtk2 ? 1.0 : 0) +
          (f.techs.rangedAtk3 ? 1.0 : 0);
        const bonusAtk =
          (f.techs.rangedAtk1 ? 1 : 0) +
          (f.techs.rangedAtk2 ? 1 : 0) +
          (f.techs.rangedAtk3 ? 1 : 0) +
          (f.techs.blackpowder ? 1 : 0);
        const maxR = def.attackRange + bonusRange;
        const minR = f.techs.baseDefenseSlits ? 0 : (def.minAttackRange ?? 0);

        let target: UnitEntity | null = null;
        let bestD = Infinity;
        unitSpatialGrid.forEachInRadius(cx, cy, maxR, (u) => {
          if (isHostile(world, u.faction, b.faction) && !u.dying && !u.garrisonedInId) {
            const d = Math.hypot(u.gx - cx, u.gy - cy);
            if (d <= maxR && d >= minR && d < bestD) {
              bestD = d;
              target = u;
            }
          }
        });
        const lockedTarget = target as UnitEntity | null;
        if (lockedTarget) {
          b.attackCooldown = def.attackRate ?? 1.5;
          for (let k = 0; k < arrowsCount; k++) {
            const lead = f.techs.leadTargetSight ? 0.35 : 0;
            const tgx = lockedTarget.gx + lockedTarget.vx * lead + (k > 0 ? (simRandom(world) - 0.5) * 0.4 : 0);
            const tgy = lockedTarget.gy + lockedTarget.vy * lead + (k > 0 ? (simRandom(world) - 0.5) * 0.4 : 0);
            spawnProjectile(world, {
              faction: b.faction,
              kind: 'arrow',
              gx: cx,
              gy: cy,
              targetGx: tgx,
              targetGy: tgy,
              targetId: lockedTarget.id,
              targetKind: 'unit',
              attackerElev: getElevationAt(world, cx, cy),
              damage: def.attack + bonusAtk,
              damageType: 'pierce',
              speed: 14,
              arcHeight: 34,
            });
          }
        }
      }
    }
  }
}

function completeQueueItem(
  world: WorldState,
  b: BuildingEntity,
  kind: 'unit' | 'tech' | 'era',
  id: string,
): void {
  const faction = b.faction;
  const f = getFaction(world, faction);
  if (!f) return;

  if (kind === 'unit') {
    const unitType = id as UnitTypeId;
    const domain = UNIT_DEFS[unitType].domain;
    const bcx = b.tx + b.size * 0.5;
    const bcy = b.ty + b.size * 0.5;
    const dirX = b.rallyGx - bcx;
    const dirY = b.rallyGy - bcy;
    const dirLen = Math.max(1, Math.hypot(dirX, dirY));
    const rawSpawnGx = bcx + (dirX / dirLen) * (b.size * 0.6 + 0.5);
    const rawSpawnGy = bcy + (dirY / dirLen) * (b.size * 0.6 + 0.5);
    const safeSpawn =
      findNearestPassableTile(world, rawSpawnGx, rawSpawnGy, faction, domain, 5) ??
      findNearestPassableTile(world, bcx, bcy, faction, domain, 6) ?? {
        gx: rawSpawnGx,
        gy: rawSpawnGy,
      };
    const u = spawnUnit(world, faction, unitType, safeSpawn.gx, safeSpawn.gy);
    recalcPopulation(world);
    if (unitType === 'fishingSkiff') {
      const nearFish = findNearestFish(world, u.gx, u.gy, 34);
      if (nearFish) {
        u.order = {type: 'gatherNode', targetId: nearFish.id};
        u.lastGatherTargetId = nearFish.id;
        u.lastGatherKind = 'node';
        u.lastGatherResourceType = 'food';
        u.lastGatherNodeKind = nearFish.kind;
        u.path = findPath(world, u.gx, u.gy, nearFish.gx, nearFish.gy, faction, 'naval');
      } else {
        const weir = world.buildings.find(
          (wb) => wb.faction === faction && wb.type === 'fishWeir' && wb.built && (wb.foodLeft ?? 0) > 0,
        );
        if (weir) {
          u.order = {type: 'gatherFishWeir', targetId: weir.id};
          u.lastGatherTargetId = weir.id;
          u.lastGatherKind = 'fishWeir';
          u.lastGatherResourceType = 'food';
          u.path = findPath(world, u.gx, u.gy, weir.tx + 0.5, weir.ty + 0.5, faction, 'naval');
        }
      }
    } else if (unitType === 'merchantBrig') {
      u.tradeHomeWharfId = b.id;
      assignMerchantTradeRoute(world, u, null);
    } else if (unitType === 'merchantWagon') {
      u.tradeHomeWharfId = b.id;
      assignLandTradeRoute(world, u, null);
    } else if (Math.hypot(b.rallyGx - safeSpawn.gx, b.rallyGy - safeSpawn.gy) > 1.2) {
      const rallySlot = findOpenCrowdSlot(world, b.rallyGx, b.rallyGy, faction, domain, u.id);
      issueSmartCommand(world, [u.id], rallySlot.gx, rallySlot.gy, faction);
    }
    if (faction === getLocalFactionId(world)) {
      if (unitType === 'settler') {
        gameAudio.playSettlerReady();
      } else {
        gameAudio.playCrispClick();
      }
    }
  } else if (kind === 'tech') {
    const techId = id as TechId;
    delete f.researchingTechs[techId];
    f.techs[techId] = true;
    for (const u of world.units) {
      if (u.faction === faction && !u.dying) {
        const stats = getEffectiveUnitStats(world, faction, u.type);
        if (stats.hp > u.maxHp) {
          const diff = stats.hp - u.maxHp;
          u.maxHp = stats.hp;
          u.hp += diff;
        }
      }
    }
    if (techId === 'dressedStonework' || techId === 'vaultedButtresses') {
      for (const bld of world.buildings) {
        if (bld.faction === faction) {
          const newMax = getEffectiveBuildingMaxHp(world, faction, bld.type);
          if (newMax > bld.maxHp) {
            const delta = newMax - bld.maxHp;
            bld.maxHp = newMax;
            if (bld.built) bld.hp += delta;
          }
        }
      }
    }
    if (faction === getLocalFactionId(world)) {
      gameAudio.playPowerupChime();
      addBanner(world, `Research Complete: ${TECH_DEFS[techId].name}!`, THEME.veridiaLight);
    }
  } else if (kind === 'era') {
    const nextEra = Number(id) as EraIndex;
    f.era = nextEra;
    f.advancingEra = null;
    f.erasReachedAt[nextEra] = Math.round(world.elapsedTime);
    for (const bld of world.buildings) {
      if (bld.faction === faction) {
        bld.eraVisual = nextEra;
        bld.eraShimmerTimer = 1.6;
        const newMaxHp = getEffectiveBuildingMaxHp(world, faction, bld.type);
        if (newMaxHp > bld.maxHp) {
          const delta = newMaxHp - bld.maxHp;
          bld.maxHp = newMaxHp;
          if (bld.built) bld.hp += delta;
        }
        spawnVfx(world, bld.tx + bld.size * 0.5, bld.ty + bld.size * 0.5, 'ring', THEME.brassBright, 2);
      }
    }
    if (faction === getLocalFactionId(world)) {
      gameAudio.playEraFanfare();
      addBanner(world, `${ERA_DEFS[nextEra].name} Reached!`, THEME.brassBright);
    } else if (isAllied(world, faction, getLocalFactionId(world))) {
      gameAudio.playEraFanfare();
      addBanner(
        world,
        `Ally ${HOUSE_DEFS[f.house].name} (${f.name}) reached ${ERA_DEFS[nextEra].name}!`,
        TEAM_COLOR_DEFS[f.color].light,
      );
    } else {
      addBanner(
        world,
        `${HOUSE_DEFS[f.house].name} (${f.name}) reached ${ERA_DEFS[nextEra].name}!`,
        TEAM_COLOR_DEFS[f.color].light,
      );
    }
  }
}

function updateUnits(world: WorldState, dt: number): void {
  const gatherMult =
    getConfig('gatherSpeedMultiplier') * (world.settings.turboMode ? 2.5 : 1.0);

  for (let i = world.units.length - 1; i >= 0; i--) {
    const u = world.units[i];
    if (u.hitFlashTimer > 0) u.hitFlashTimer = Math.max(0, u.hitFlashTimer - dt);

    if (u.dying) {
      u.deathTimer -= dt;
      if (u.deathTimer <= 0) {
        // Spawn fading fallen body on land battlefields (~3.5s fade-out)
        if (UNIT_DEFS[u.type].domain === 'land' && !u.garrisonedInId) {
          if (world.fallenBodies.length >= 64) {
            world.fallenBodies.shift();
          }
          world.fallenBodies.push({
            gx: u.gx,
            gy: u.gy,
            type: u.type,
            faction: u.faction,
            facingRight: u.facingRight,
            timer: 3.5,
            maxTimer: 3.5,
          });
        }
        world.selectedUnitIds = world.selectedUnitIds.filter((id) => id !== u.id);
        world.units.splice(i, 1);
        recalcPopulation(world);
      }
      continue;
    }

    if (u.hp <= 0) {
      u.dying = true;
      u.fsmState = 'DIE';
      u.vx = 0;
      u.vy = 0;
      u.measuredSpeed = 0;
      u.deathTimer = UNIT_DEFS[u.type].domain === 'naval' ? 0.55 : 0.85;
      if (u.carryingCrownstoneId) {
        dropCrownstoneAt(world, u.carryingCrownstoneId, u.gx, u.gy);
        u.carryingCrownstoneId = null;
      }
      if (UNIT_DEFS[u.type].domain === 'naval') {
        spawnWaterSplash(world, u.gx, u.gy, 'large');
        spawnVfx(world, u.gx, u.gy, 'chip', '#8C5E35', 8);
        spawnVfx(world, u.gx, u.gy, 'smoke', '#CBD5E1', 5);
        if (u.faction === getLocalFactionId(world) || isTileVisibleToPlayer(world, u.gx, u.gy)) {
          gameAudio.playChiptuneExplosion();
        }
      }
      if (u.garrisonedUnitIds.length > 0) {
        if (u.type === 'transportBarge') {
          const lostCount = u.garrisonedUnitIds.length;
          for (const pid of u.garrisonedUnitIds) {
            const pUnit = world.units.find((x) => x.id === pid);
            if (pUnit) {
              pUnit.hp = 0;
              pUnit.dying = true;
              pUnit.deathTimer = 0.02;
              pUnit.garrisonedInId = null;
              const pf = getFaction(world, pUnit.faction);
              if (pf) pf.unitsLost++;
            }
          }
          u.garrisonedUnitIds = [];
          if (u.faction === getLocalFactionId(world)) {
            addBanner(
              world,
              `Transport Barge sunk at sea! ${lostCount} embarked unit${lostCount > 1 ? 's' : ''} lost.`,
              '#EF4444',
            );
          }
          recalcPopulation(world);
        } else {
          ungarrisonRam(world, u);
        }
      }
      const ownerF = getFaction(world, u.faction);
      if (ownerF) ownerF.unitsLost++;
      u.animState = {currentAction: 'death', currentFrame: 0, timer: 0};
      continue;
    }

    if (u.garrisonedInId) continue;

    // Keep carried Golden Crownstone synced to carrier Lorekeeper
    if (u.carryingCrownstoneId) {
      const carried = world.crownstones.find((c) => c.id === u.carryingCrownstoneId);
      if (carried) {
        carried.gx = u.gx;
        carried.gy = u.gy;
      }
    }

    // Oathsworn Raider passive self-healing
    const unitSelfHeal = UNIT_DEFS[u.type].selfHealPerSec;
    if (unitSelfHeal && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + unitSelfHeal * dt);
      if (Math.random() < dt * 1.4) {
        spawnVfx(world, u.gx, u.gy, 'heal', '#34D399', 1);
      }
    }

    // Reset channeling beam unless actively converting this tick
    if (u.order.type !== 'convertUnit') {
      u.convertingTargetId = null;
    }

    // Decay partial conversion if not actively targeted
    if (u.convertProgress > 0) {
      u.convertProgress = Math.max(0, u.convertProgress - dt * 0.08);
    }

    // Handle Counterweight Catapult Pack/Unpack transition
    if (u.type === 'catapult' && u.isPackingToggle) {
      u.packProgress += dt / 2.2;
      u.vx = 0;
      u.vy = 0;
      if (u.packProgress >= 1) {
        u.isPackingToggle = false;
        u.packProgress = 0;
        u.packed = !u.packed;
        spawnVfx(world, u.gx, u.gy, 'smoke', '#D6D3D1', 5);
        if (u.faction === getLocalFactionId(world)) gameAudio.playJumpLandingThud();
      }
      continue;
    }

    if (u.attackCooldown > 0) u.attackCooldown = Math.max(0, u.attackCooldown - dt);
    if (u.repathTimer > 0) u.repathTimer = Math.max(0, u.repathTimer - dt);
    if (u.facingFlipCooldown > 0) u.facingFlipCooldown = Math.max(0, u.facingFlipCooldown - dt);
    if (u.attackAnimTimer > 0) u.attackAnimTimer = Math.max(0, u.attackAnimTimer - dt);
    if (u.ghostPassTimer > 0) u.ghostPassTimer = Math.max(0, u.ghostPassTimer - dt);

    // Keep persistent currentOrder strictly synchronized with active task order (decoupled from velocity/animation!)
    u.currentOrder = mapOrderTypeToPersistentOrder(u.order.type);

    const prevGx = u.gx;
    const prevGy = u.gy;
    const def = UNIT_DEFS[u.type];
    const stats = getEffectiveUnitStats(world, u.faction, u.type);

    // Auto-target acquisition when idle, attackMove, or patrol (respecting No Attack stance!)
    if (
      u.order.type === 'idle' ||
      u.order.type === 'attackMove' ||
      u.order.type === 'patrol'
    ) {
      if (u.type === 'lorekeeper') {
        // Auto-heal own & allied wounded units within 6.5 tiles
        const wounded = world.units.find(
          (a) =>
            isAllied(world, a.faction, u.faction) &&
            a.id !== u.id &&
            !a.dying &&
            !a.garrisonedInId &&
            a.hp < a.maxHp &&
            UNIT_DEFS[a.type].category !== 'siege' &&
            Math.hypot(a.gx - u.gx, a.gy - u.gy) <= 6.5,
        );
        if (wounded) {
          u.order = {type: 'healUnit', targetId: wounded.id};
        }
      } else if (
        u.stance !== 'noAttack' &&
        !isTreatyActive(world) &&
        u.type !== 'settler' &&
        !def.isNavalCivilian &&
        !def.isLandCivilian
      ) {
        const scanRadius =
          u.stance === 'hold'
            ? stats.range
            : u.stance === 'defensive'
              ? Math.max(stats.range + 1.5, 5.5)
              : Math.max(def.los, stats.range + 2);
        const foe = findNearestEnemy(world, u.faction, u.gx, u.gy, scanRadius, def.domain, stats.range);
        if (foe) {
          if (u.type === 'catapult' && u.packed) {
            // Only engage automatically if unpacked
          } else {
            // Preserve active attackMove or patrol order so unit resumes marching after combat!
            if (u.order.type === 'attackMove' || u.order.type === 'patrol') {
              u.orderQueue.unshift({...u.order});
            }
            if (foe.kind === 'unit') {
              u.order = {type: 'attackUnit', targetId: foe.id};
            } else {
              u.order = {type: 'attackBuilding', targetId: foe.id};
            }
          }
        }
      }
    }

    // Execute active order state machine
    let isMoving = false;
    let isAttacking = false;
    let isWorking = false;

    if (u.order.type === 'move' || u.order.type === 'attackMove') {
      const slotGx = u.order.gx ?? u.gx;
      const slotGy = u.order.gy ?? u.gy;
      const distToSlot = Math.hypot(slotGx - u.gx, slotGy - u.gy);

      // Condition (a): Genuine arrival at assigned slot
      let arrived = distToSlot <= 0.34;

      // Condition (b): Group move settling beside an already-arrived teammate of the SAME moveOrderId
      if (!arrived && u.moveOrderId > 0) {
        const distToGroupDest = Math.hypot(
          u.moveGroupDestGx - u.gx,
          u.moveGroupDestGy - u.gy,
        );
        if (distToGroupDest <= u.moveGroupRadius) {
          let adjacentArrivedMate = false;
          unitSpatialGrid.forEachInRadius(u.gx, u.gy, 1.18, (other) => {
            if (
              other.id !== u.id &&
              !other.dying &&
              !other.garrisonedInId &&
              other.faction === u.faction &&
              other.arrivedOrderId === u.moveOrderId &&
              UNIT_DEFS[other.type].domain === def.domain
            ) {
              adjacentArrivedMate = true;
            }
          });
          if (!adjacentArrivedMate && distToSlot <= 1.7) {
            unitSpatialGrid.forEachInRadius(slotGx, slotGy, 0.82, (other) => {
              if (
                other.id !== u.id &&
                !other.dying &&
                !other.garrisonedInId &&
                other.faction === u.faction &&
                other.arrivedOrderId === u.moveOrderId &&
                UNIT_DEFS[other.type].domain === def.domain
              ) {
                adjacentArrivedMate = true;
              }
            });
          }
          if (adjacentArrivedMate) {
            u.crowdBlockedTimer += dt;
            if (u.crowdBlockedTimer >= 0.22) {
              arrived = true;
            }
          } else {
            u.crowdBlockedTimer = Math.max(0, u.crowdBlockedTimer - dt * 2);
          }
        }
      }

      if (arrived) {
        if (u.moveOrderId > 0) u.arrivedOrderId = u.moveOrderId;
        u.vx = 0;
        u.vy = 0;
        u.path = [];
        u.isSettled = true;
        u.crowdBlockedTimer = 0;
        u.ghostPassTimer = 0;
        advanceQueuedOrder(world, u);
      } else {
        // Never drop move/attackMove mid-march when a partial path segment ends — chain A* cleanly!
        if (u.path.length === 0 && u.repathTimer <= 0) {
          u.path = findPath(world, u.gx, u.gy, slotGx, slotGy, u.faction, def.domain);
          if (u.path.length === 0 && distToSlot > 0.34) {
            const fallbackSpot = findNearestPassableTile(
              world,
              slotGx,
              slotGy,
              u.faction,
              def.domain,
              6,
            );
            if (fallbackSpot) {
              u.path = [{gx: fallbackSpot.gx, gy: fallbackSpot.gy}];
            }
          }
          u.repathTimer = 0.45;
        }
        if (u.path.length > 0) {
          stepUnitAlongPath(world, u, stats.speed, dt);
        } else {
          // Temporary fallback steering while waiting for next repath tick
          stepUnitDirectlyToward(world, u, slotGx, slotGy, stats.speed, dt);
        }
        const postDist = Math.hypot(slotGx - u.gx, slotGy - u.gy);
        if (postDist <= 0.34) {
          if (u.moveOrderId > 0) u.arrivedOrderId = u.moveOrderId;
          u.vx = 0;
          u.vy = 0;
          u.path = [];
          u.isSettled = true;
          u.crowdBlockedTimer = 0;
          u.ghostPassTimer = 0;
          advanceQueuedOrder(world, u);
        } else {
          isMoving = true;
        }
      }
    } else if (u.order.type === 'patrol') {
      const destGx = u.order.patrolForward ? (u.order.gx ?? u.gx) : (u.order.originGx ?? u.gx);
      const destGy = u.order.patrolForward ? (u.order.gy ?? u.gy) : (u.order.originGy ?? u.gy);
      if (u.path.length === 0 && u.repathTimer <= 0) {
        u.path = findPath(world, u.gx, u.gy, destGx, destGy, u.faction, def.domain);
        u.repathTimer = 0.55;
      }
      if (u.path.length > 0) {
        stepUnitAlongPath(world, u, stats.speed, dt);
      } else {
        stepUnitDirectlyToward(world, u, destGx, destGy, stats.speed, dt);
      }
      if (Math.hypot(destGx - u.gx, destGy - u.gy) < 0.72) {
        u.order.patrolForward = !u.order.patrolForward;
        const nextGx = u.order.patrolForward ? (u.order.gx ?? u.gx) : (u.order.originGx ?? u.gx);
        const nextGy = u.order.patrolForward ? (u.order.gy ?? u.gy) : (u.order.originGy ?? u.gy);
        u.path = findPath(world, u.gx, u.gy, nextGx, nextGy, u.faction, def.domain);
      } else {
        isMoving = true;
      }
    } else if (u.order.type === 'autoScout') {
      const threat = !isTreatyActive(world)
        ? findNearestEnemy(world, u.faction, u.gx, u.gy, 5.5, 'land', 1.0)
        : null;
      if (threat && u.hp < u.maxHp * 0.65) {
        const uf = getFaction(world, u.faction);
        let tx = uf ? uf.baseGx : world.mapWidth * 0.2;
        let ty = uf ? uf.baseGy : world.mapHeight * 0.8;
        if (threat.kind === 'unit') {
          const foe = world.units.find((x) => x.id === threat.id);
          if (foe) {
            tx = foe.gx;
            ty = foe.gy;
          }
        }
        isMoving = stepKiteRetreat(world, u, tx, ty, stats.speed, dt);
        u.path = [];
      } else {
        if (u.path.length === 0 && u.repathTimer <= 0) {
          const mw = world.mapWidth;
          const mh = world.mapHeight;
          const idealRange = Math.max(24, Math.min(64, Math.hypot(mw, mh) * 0.22));
          let bestSpot: {gx: number; gy: number} | null = null;
          let bestScore = -1e9;
          for (let tries = 0; tries < 28; tries++) {
            const rx = 3 + Math.floor(simRandom(world) * (mw - 6));
            const ry = 3 + Math.floor(simRandom(world) * (mh - 6));
            if (isTreatyActive(world) && isInsideHostileTreatyZone(world, u.faction, rx + 0.5, ry + 0.5)) continue;
            if (isTileBlockedForDomain(world, rx, ry, u.faction, 'land')) continue;
            const fogVal = world.fog[ry * mw + rx];
            const dist = Math.hypot(rx - u.gx, ry - u.gy);
            if (dist < 6) continue;
            const fogBonus = fogVal === 0 ? 450 : fogVal === 1 ? 140 : 0;
            const score = fogBonus + Math.min(idealRange, dist) * 2 - Math.abs(dist - idealRange);
            if (score > bestScore) {
              bestScore = score;
              bestSpot = {gx: rx + 0.5, gy: ry + 0.5};
            }
          }
          if (bestSpot) {
            u.path = findPath(world, u.gx, u.gy, bestSpot.gx, bestSpot.gy, u.faction, 'land');
          }
          u.repathTimer = 1.2;
        }
        if (u.path.length > 0) {
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        }
      }
    } else if (u.order.type === 'gatherNode') {
      const node = world.resources.find((r) => r.id === u.order.targetId);
      const isSkiff = u.type === 'fishingSkiff';
      const domain = def.domain;
      // STRICT non-depleted verification BEFORE every single gather tick!
      if (!node || (!isInfiniteResources(world) && node.amount <= 0)) {
        if (node && node.amount <= 0) {
          depleteResourceNode(world, node);
        }
        retargetDepletedSettler(world, u);
      } else {
        u.lastGatherResourceType = node.resourceType;
        u.lastGatherNodeKind = node.kind;
        const obsRad = getResourceObstacleRadius(node.kind);
        const edgeDist = distToResourceEdge(u.gx, u.gy, node);
        // STRICT adjacency to target resource's actual solid edge (<= 1.2 tiles for land resources!)
        const reachEdgeDist =
          node.kind === 'shoreFish' && !isSkiff ? 1.65 : isSkiff ? 1.55 : 1.2;
        if (edgeDist > reachEdgeDist) {
          const approachR = obsRad + 0.55;
          if (u.path.length === 0 && u.repathTimer <= 0) {
            const targetPt =
              node.kind === 'shoreFish' && !isSkiff
                ? findNearestPassableTile(world, node.gx, node.gy, u.faction, 'land', 3) ?? {gx: node.gx, gy: node.gy}
                : findOpenPerimeterApproachPoint(world, u, node.gx, node.gy, approachR, domain) ?? {gx: node.gx, gy: node.gy};
            u.path = findPath(world, u.gx, u.gy, targetPt.gx, targetPt.gy, u.faction, domain);
            u.repathTimer = 0.55;
          }
          if (u.path.length > 0) {
            stepUnitAlongPath(world, u, stats.speed, dt);
          } else {
            stepUnitDirectlyToward(world, u, node.gx, node.gy, stats.speed, dt);
          }
          // If Settler's approach side is crowded, steer around perimeter or pick alternate open node within 5 tiles!
          const stepDisp = Math.hypot(u.gx - prevGx, u.gy - prevGy);
          if (edgeDist < 3.8 && stepDisp < stats.speed * dt * 0.32) {
            u.approachBlockedTimer += dt;
            if (
              !isSkiff &&
              node.kind !== 'shoreFish' &&
              node.kind !== 'deepFish' &&
              u.approachBlockedTimer >= 0.8
            ) {
              const altNode = findOpenAlternateResourceNode(world, u, node, 5.0);
              if (altNode) {
                u.order = {type: 'gatherNode', targetId: altNode.id, gx: altNode.gx, gy: altNode.gy};
                u.lastGatherTargetId = altNode.id;
                u.lastGatherKind = 'node';
                u.lastGatherResourceType = altNode.resourceType;
                u.lastGatherNodeKind = altNode.kind;
                const altPt =
                  findOpenPerimeterApproachPoint(world, u, altNode.gx, altNode.gy, getResourceObstacleRadius(altNode.kind) + 0.55, domain) ?? {
                    gx: altNode.gx,
                    gy: altNode.gy,
                  };
                u.path = findPath(world, u.gx, u.gy, altPt.gx, altPt.gy, u.faction, domain);
                u.approachBlockedTimer = 0;
                u.repathTimer = 0.5;
              } else {
                const periPt = findOpenPerimeterApproachPoint(world, u, node.gx, node.gy, approachR + 0.08, domain);
                if (periPt) {
                  u.path = findPath(world, u.gx, u.gy, periPt.gx, periPt.gy, u.faction, domain);
                }
                u.approachBlockedTimer = 0.25;
                u.repathTimer = 0.45;
              }
            } else if (u.approachBlockedTimer >= 0.42 && u.repathTimer <= 0) {
              const periPt = findOpenPerimeterApproachPoint(world, u, node.gx, node.gy, approachR + 0.08, domain);
              if (periPt) {
                u.path = findPath(world, u.gx, u.gy, periPt.gx, periPt.gy, u.faction, domain);
              }
              u.repathTimer = 0.4;
            }
          } else {
            u.approachBlockedTimer = Math.max(0, u.approachBlockedTimer - dt * 1.5);
          }
          isMoving = true;
        } else {
          u.approachBlockedTimer = 0;
          u.vx = 0;
          u.vy = 0;
          updateUnitFacing(u, (node.gx - u.gx) - (node.gy - u.gy), ((node.gx - u.gx) + (node.gy - u.gy)) * 0.5, dt, true);
          isWorking = true;
          const fState = getFaction(world, u.faction) ?? world.factions[0];
          const netBonus = isSkiff && fState.techs.techWovenDriftNets ? 1.25 : 1.0;
          u.gatherTimer += dt * gatherMult * netBonus;
          const rate = isSkiff
            ? 0.62
            : node.kind === 'shoreFish'
              ? 0.66
              : node.kind === 'berry'
                ? 0.72
                : node.kind === 'tree'
                  ? 0.74
                  : 0.78;
          const carryCap = isSkiff ? 15 : 10;
          if (u.gatherTimer >= rate) {
            u.gatherTimer = 0;
            // Re-verify node is non-depleted right before taking resources
            if (!isInfiniteResources(world) && node.amount <= 0) {
              depleteResourceNode(world, node);
              retargetDepletedSettler(world, u);
            } else {
              const isFishNode = node.kind === 'shoreFish' || node.kind === 'deepFish';
              clearCarryIfSwitchingResource(u, node.resourceType, isFishNode);
              const take = Math.min(isSkiff ? 3 : 2, isInfiniteResources(world) ? (isSkiff ? 3 : 2) : node.amount);
              if (!isInfiniteResources(world)) node.amount = Math.max(0, node.amount - take);
              u.carryAmount = Math.min(carryCap, u.carryAmount + take);
              if (node.kind === 'tree') {
                node.swayTimer = 0.48;
                node.swayDir = u.gx <= node.gx ? 1 : -1;
              }
              const vfxColor =
                node.kind === 'tree'
                  ? '#B47B44'
                  : node.kind === 'gold'
                    ? '#FDE047'
                    : node.kind === 'stone'
                      ? '#CBD5E1'
                      : isFishNode
                        ? '#67E8F9'
                        : '#F43F5E';
              const vfxKind =
                node.kind === 'gold'
                  ? 'spark'
                  : isFishNode
                    ? 'splash'
                    : 'chip';
              spawnVfx(
                world,
                node.gx,
                node.gy,
                vfxKind,
                vfxColor,
                node.kind === 'tree' || node.kind === 'gold' || node.kind === 'stone' ? 3 : 2,
              );
              if (node.kind === 'gold') {
                spawnVfx(world, node.gx, node.gy, 'chip', '#D97706', 1);
              } else if (node.kind === 'stone') {
                spawnVfx(world, node.gx, node.gy, 'smoke', '#94A3B8', 1);
              }
              if (u.faction === getLocalFactionId(world) && isTileVisibleToPlayer(world, u.gx, u.gy) && Math.random() < 0.35) {
                if (node.kind === 'tree') gameAudio.playWoodChop();
                else if (node.kind === 'gold' || node.kind === 'stone') gameAudio.playPickaxeHit();
                else if (isFishNode) gameAudio.playWaterSplash();
              }
              const depleted = !isInfiniteResources(world) && node.amount <= 0;
              if (depleted) {
                depleteResourceNode(world, node);
              }
              if (u.carryAmount >= carryCap) {
                if (depleted) {
                  const nextNode = isSkiff
                    ? findNearestFish(world, node.gx, node.gy, 18)
                    : findNearestResource(
                        world,
                        node.gx,
                        node.gy,
                        node.resourceType,
                        node.kind,
                        5.0,
                      );
                  if (nextNode) {
                    u.lastGatherTargetId = nextNode.id;
                    u.lastGatherKind = 'node';
                    u.lastGatherResourceType = nextNode.resourceType;
                    u.lastGatherNodeKind = nextNode.kind;
                  } else {
                    u.lastGatherTargetId = null;
                  }
                }
                sendSettlerToDropOff(world, u);
              } else if (depleted) {
                retargetDepletedSettler(world, u);
              }
            }
          }
        }
      }
    } else if (u.order.type === 'gatherWildlife') {
      const wIdx = world.wildlife.findIndex((x) => x.id === u.order.targetId && x.foodAmount > 0);
      const w = wIdx !== -1 ? world.wildlife[wIdx] : undefined;
      if (!w) {
        retargetDepletedSettler(world, u);
      } else {
        u.lastGatherResourceType = 'food';
        const fState = getFaction(world, u.faction) ?? world.factions[0];
        // House Windsteppe: Settlers hunt Highland Rams & Wild Stags +40% faster
        const huntBonus = fState.house === 'windsteppe' ? 1.4 : 1.0;
        const edgeDist = Math.max(0, Math.hypot(w.gx - u.gx, w.gy - u.gy) - 0.35);
        if (edgeDist > 1.2) {
          if (u.repathTimer <= 0) {
            u.path = findPath(world, u.gx, u.gy, w.gx, w.gy, u.faction);
            u.repathTimer = 0.45;
          }
          if (u.path.length > 0) {
            stepUnitAlongPath(world, u, stats.speed, dt);
          } else {
            stepUnitDirectlyToward(world, u, w.gx, w.gy, stats.speed, dt);
          }
          isMoving = true;
        } else {
          u.vx = 0;
          u.vy = 0;
          updateUnitFacing(u, (w.gx - u.gx) - (w.gy - u.gy), ((w.gx - u.gx) + (w.gy - u.gy)) * 0.5, dt, true);
          isWorking = true;
          u.gatherTimer += dt * gatherMult * huntBonus;
          if (w.alive) {
            if (u.gatherTimer >= 0.58) {
              u.gatherTimer = 0;
              w.hp -= fState.house === 'windsteppe' ? 11 : 7;
              if (w.kind === 'wild_boar' && w.hp > 0) {
                w.aggroTargetUnitId = u.id;
                w.aggroTimer = 6.5;
              }
              if (w.hp <= 0) {
                w.alive = false;
                w.aggroTargetUnitId = null;
                w.aggroTimer = 0;
              }
            }
          } else if (u.gatherTimer >= 0.58) {
            u.gatherTimer = 0;
            clearCarryIfSwitchingResource(u, 'food', false);
            const take = Math.min(2, w.foodAmount);
            w.foodAmount = Math.max(0, w.foodAmount - take);
            u.carryAmount = Math.min(10, u.carryAmount + take);
            const depleted = w.foodAmount <= 0;
            if (depleted) {
              // Immediately remove depleted Highland Ram / Wild Stag so no Settler swings at empty air!
              const delIdx = world.wildlife.findIndex((x) => x.id === w.id);
              if (delIdx !== -1) world.wildlife.splice(delIdx, 1);
            }
            if (u.carryAmount >= 10) {
              if (depleted) {
                const nextWild = findNearestWildlife(world, w.gx, w.gy, u.faction, 5.0);
                if (nextWild) {
                  u.lastGatherTargetId = nextWild.id;
                  u.lastGatherKind = 'wildlife';
                } else {
                  const nextBerry = findNearestResource(world, w.gx, w.gy, 'food', 'berry', 5.0);
                  if (nextBerry) {
                    u.lastGatherTargetId = nextBerry.id;
                    u.lastGatherKind = 'node';
                    u.lastGatherNodeKind = nextBerry.kind;
                  } else {
                    u.lastGatherTargetId = null;
                  }
                }
              }
              sendSettlerToDropOff(world, u);
            } else if (depleted) {
              retargetDepletedSettler(world, u);
            }
          }
        }
      }
    } else if (u.order.type === 'gatherCropland') {
      const crop = world.buildings.find(
        (b) => b.id === u.order.targetId && b.type === 'cropland' && b.built,
      );
      if (!crop || (!isInfiniteResources(world) && (crop.foodLeft ?? 0) <= 0)) {
        const f = getFaction(world, u.faction) ?? world.factions[0];
        const allowReseed = u.faction !== getLocalFactionId(world) || world.autoReseedCroplands;
        if (crop && allowReseed && (isInfiniteResources(world) || f.resources.wood >= 60)) {
          if (!isInfiniteResources(world)) f.resources.wood -= 60;
          crop.foodLeft = getEffectiveCroplandCapacity(world, u.faction);
          crop.cropAge = 0;
          if (u.faction === getLocalFactionId(world)) {
            world.floatingTexts.push({
              gx: crop.tx + crop.size * 0.5,
              gy: crop.ty + crop.size * 0.5,
              text: 'Auto-Reseeded',
              color: '#A3E635',
              timer: 0,
              maxTimer: 1.1,
            });
          }
        } else {
          retargetDepletedSettler(world, u);
        }
      } else {
        u.lastGatherResourceType = 'food';
        const fState = getFaction(world, u.faction) ?? world.factions[0];
        // House Ironcrest: Free Cropland upgrades (+faster harvest each Era)
        const cropBonus =
          fState.house === 'ironcrest' ? 1.15 + fState.era * 0.1 : 1.0;
        const cx = crop.tx + crop.size * 0.5;
        const cy = crop.ty + crop.size * 0.5;
        if (distToBuildingEdge(u.gx, u.gy, crop) > 1.15) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction);
            u.repathTimer = 0.6;
          }
          if (u.path.length > 0) {
            stepUnitAlongPath(world, u, stats.speed, dt);
          } else {
            stepUnitDirectlyToward(world, u, cx, cy, stats.speed, dt);
          }
          isMoving = true;
        } else {
          u.vx = 0;
          u.vy = 0;
          updateUnitFacing(u, (cx - u.gx) - (cy - u.gy), ((cx - u.gx) + (cy - u.gy)) * 0.5, dt, true);
          isWorking = true;
          u.gatherTimer += dt * gatherMult * cropBonus;
          if (u.gatherTimer >= 0.72) {
            u.gatherTimer = 0;
            clearCarryIfSwitchingResource(u, 'food', false);
            const take = Math.min(2, isInfiniteResources(world) ? 2 : (crop.foodLeft ?? 0));
            if (!isInfiniteResources(world)) crop.foodLeft = Math.max(0, (crop.foodLeft ?? 0) - take);
            u.carryAmount = Math.min(10, u.carryAmount + take);
            if (u.carryAmount >= 10) {
              sendSettlerToDropOff(world, u);
            }
          }
        }
      }
    } else if (u.order.type === 'gatherFishWeir') {
      const weir = world.buildings.find(
        (b) => b.id === u.order.targetId && b.type === 'fishWeir' && b.built,
      );
      if (!weir || (!isInfiniteResources(world) && (weir.foodLeft ?? 0) <= 0)) {
        const f = getFaction(world, u.faction) ?? world.factions[0];
        if (weir && f.resources.wood >= 100) {
          f.resources.wood -= 100;
          weir.foodLeft = 450;
        } else {
          retargetDepletedSettler(world, u);
        }
      } else {
        u.lastGatherResourceType = 'food';
        const fState = getFaction(world, u.faction) ?? world.factions[0];
        const netBonus = fState.techs.techWovenDriftNets ? 1.25 : 1.0;
        const cx = weir.tx + weir.size * 0.5;
        const cy = weir.ty + weir.size * 0.5;
        if (Math.hypot(cx - u.gx, cy - u.gy) > 1.65) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, 'naval');
            u.repathTimer = 0.7;
          }
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        } else {
          u.vx = 0;
          u.vy = 0;
          updateUnitFacing(u, (cx - u.gx) - (cy - u.gy), ((cx - u.gx) + (cy - u.gy)) * 0.5, dt, true);
          isWorking = true;
          u.gatherTimer += dt * gatherMult * netBonus;
          if (u.gatherTimer >= 0.65) {
            u.gatherTimer = 0;
            clearCarryIfSwitchingResource(u, 'food', true);
            const take = Math.min(3, isInfiniteResources(world) ? 3 : (weir.foodLeft ?? 0));
            if (!isInfiniteResources(world)) weir.foodLeft = Math.max(0, (weir.foodLeft ?? 0) - take);
            u.carryAmount = Math.min(15, u.carryAmount + take);
            if (Math.random() < 0.35) {
              spawnVfx(world, cx, cy, 'splash', '#67E8F9', 2);
            }
            if (u.carryAmount >= 15) {
              sendSettlerToDropOff(world, u);
            }
          }
        }
      }
    } else if (u.order.type === 'tradeRun') {
      const home = world.buildings.find(
        (b) => b.id === u.tradeHomeWharfId && b.faction === u.faction && b.built,
      );
      const partner = world.buildings.find(
        (b) => b.id === u.tradePartnerId && b.built,
      );
      if (!home || !partner) {
        if (!assignMerchantTradeRoute(world, u, null)) {
          u.order = {type: 'idle'};
        }
      } else {
        const destBld = u.tradeOutbound ? partner : home;
        const cx = destBld.tx + destBld.size * 0.5;
        const cy = destBld.ty + destBld.size * 0.5;
        const reach = destBld.size * 0.5 + 2.25;
        if (Math.hypot(cx - u.gx, cy - u.gy) > reach) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            const destWater = findNearestPassableTile(world, cx, cy, u.faction, 'naval', 4) ?? {gx: cx, gy: cy};
            u.path = findPath(world, u.gx, u.gy, destWater.gx, destWater.gy, u.faction, 'naval');
            u.repathTimer = 0.85;
          }
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        } else {
          const hx = home.tx + home.size * 0.5;
          const hy = home.ty + home.size * 0.5;
          const px = partner.tx + partner.size * 0.5;
          const py = partner.ty + partner.size * 0.5;
          const isAlliedTrade =
            partner.faction >= 0 &&
            partner.faction !== u.faction &&
            isAllied(world, partner.faction, u.faction);
          if (u.tradeOutbound) {
            const routeDist = Math.hypot(px - hx, py - hy);
            const baseGold = Math.max(20, Math.min(85, routeDist * 1.65));
            u.tradeGoldCarry = Math.round(baseGold * (isAlliedTrade ? 1.3 : 1.0));
            u.tradeOutbound = false;
            spawnVfx(world, px, py, 'spark', '#FACC15', 3);
            const homeWater = findNearestPassableTile(world, hx, hy, u.faction, 'naval', 4) ?? {gx: hx, gy: hy};
            u.path = findPath(world, u.gx, u.gy, homeWater.gx, homeWater.gy, u.faction, 'naval');
          } else {
            const earned = Math.max(20, u.tradeGoldCarry);
            const f = getFaction(world, u.faction);
            if (f) {
              f.resources.gold += earned;
              f.totalGathered.gold += earned;
              f.tradeGoldEarned += earned;
            }
            // Mutual allied trade dividend when trading with an allied Timber Wharf!
            if (isAlliedTrade && partner.faction >= 0) {
              const pfPartner = getFaction(world, partner.faction);
              const mutualShare = Math.max(6, Math.round(earned * 0.25));
              if (pfPartner && !pfPartner.eliminated) {
                pfPartner.resources.gold += mutualShare;
                pfPartner.totalGathered.gold += mutualShare;
                pfPartner.tradeGoldEarned += mutualShare;
                if (partner.faction === getLocalFactionId(world)) {
                  world.floatingTexts.push({
                    gx: px,
                    gy: py,
                    text: `+${mutualShare}G Ally Trade`,
                    color: '#FDE047',
                    timer: 0,
                    maxTimer: 1.25,
                  });
                }
              }
            }
            u.tradeGoldCarry = 0;
            u.tradeOutbound = true;
            if (u.faction === getLocalFactionId(world)) {
              world.floatingTexts.push({
                gx: hx,
                gy: hy,
                text: isAlliedTrade ? `+${earned}G (Ally +30%)` : `+${earned} Gold`,
                color: '#FACC15',
                timer: 0,
                maxTimer: 1.35,
              });
              if (isTileVisibleToPlayer(world, hx, hy)) {
                gameAudio.playCoinPickup();
              }
            }
            const partWater = findNearestPassableTile(world, px, py, u.faction, 'naval', 4) ?? {gx: px, gy: py};
            u.path = findPath(world, u.gx, u.gy, partWater.gx, partWater.gy, u.faction, 'naval');
          }
        }
      }
    } else if (u.order.type === 'landTradeRun') {
      const home = world.buildings.find(
        (b) => b.id === u.tradeHomeWharfId && b.faction === u.faction && b.built,
      );
      const partner = world.buildings.find(
        (b) => b.id === u.tradePartnerId && b.built,
      );
      if (!home || !partner) {
        if (!assignLandTradeRoute(world, u, null)) {
          u.order = {type: 'idle'};
        }
      } else {
        const destBld = u.tradeOutbound ? partner : home;
        const cx = destBld.tx + destBld.size * 0.5;
        const cy = destBld.ty + destBld.size * 0.5;
        const reach = destBld.size * 0.5 + 1.5;
        if (Math.hypot(cx - u.gx, cy - u.gy) > reach) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            const landPt = findNearestPassableTile(world, cx, cy, u.faction, 'land', 4) ?? {gx: cx, gy: cy};
            u.path = findPath(world, u.gx, u.gy, landPt.gx, landPt.gy, u.faction, 'land');
            u.repathTimer = 0.85;
          }
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        } else {
          const hx = home.tx + home.size * 0.5;
          const hy = home.ty + home.size * 0.5;
          const px = partner.tx + partner.size * 0.5;
          const py = partner.ty + partner.size * 0.5;
          const isAlliedTrade =
            partner.faction >= 0 &&
            partner.faction !== u.faction &&
            isAllied(world, partner.faction, u.faction);
          if (u.tradeOutbound) {
            const routeDist = Math.hypot(px - hx, py - hy);
            const baseGold = Math.max(18, Math.min(80, routeDist * 1.5));
            u.tradeGoldCarry = Math.round(baseGold * (isAlliedTrade ? 1.3 : 1.0));
            u.tradeOutbound = false;
            spawnVfx(world, px, py, 'spark', '#FACC15', 3);
            const homePt = findNearestPassableTile(world, hx, hy, u.faction, 'land', 4) ?? {gx: hx, gy: hy};
            u.path = findPath(world, u.gx, u.gy, homePt.gx, homePt.gy, u.faction, 'land');
          } else {
            const earned = Math.max(18, u.tradeGoldCarry);
            const f = getFaction(world, u.faction);
            if (f) {
              f.resources.gold += earned;
              f.totalGathered.gold += earned;
              f.tradeGoldEarned += earned;
            }
            // Mutual allied trade dividend when trading with an allied Trade Post!
            if (isAlliedTrade && partner.faction >= 0) {
              const pfPartner = getFaction(world, partner.faction);
              const mutualShare = Math.max(6, Math.round(earned * 0.25));
              if (pfPartner && !pfPartner.eliminated) {
                pfPartner.resources.gold += mutualShare;
                pfPartner.totalGathered.gold += mutualShare;
                pfPartner.tradeGoldEarned += mutualShare;
                if (partner.faction === getLocalFactionId(world)) {
                  world.floatingTexts.push({
                    gx: px,
                    gy: py,
                    text: `+${mutualShare}G Ally Trade`,
                    color: '#FDE047',
                    timer: 0,
                    maxTimer: 1.25,
                  });
                }
              }
            }
            u.tradeGoldCarry = 0;
            u.tradeOutbound = true;
            if (u.faction === getLocalFactionId(world)) {
              world.floatingTexts.push({
                gx: hx,
                gy: hy,
                text: isAlliedTrade ? `+${earned}G (Ally +30%)` : `+${earned} Gold`,
                color: '#FACC15',
                timer: 0,
                maxTimer: 1.35,
              });
              if (isTileVisibleToPlayer(world, hx, hy)) {
                gameAudio.playCoinPickup();
              }
            }
            const partPt = findNearestPassableTile(world, px, py, u.faction, 'land', 4) ?? {gx: px, gy: py};
            u.path = findPath(world, u.gx, u.gy, partPt.gx, partPt.gy, u.faction, 'land');
          }
        }
      }
    } else if (u.order.type === 'pickupCrownstone') {
      const cs = world.crownstones.find(
        (c) => c.id === u.order.targetId && !c.carrierUnitId && !c.garrisonedBuildingId,
      );
      if (!cs || u.carryingCrownstoneId) {
        u.order = {type: 'idle'};
      } else {
        const dist = Math.hypot(cs.gx - u.gx, cs.gy - u.gy);
        if (dist > 1.35) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            u.path = findPath(world, u.gx, u.gy, cs.gx, cs.gy, u.faction, 'land');
            u.repathTimer = 0.7;
          }
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        } else {
          cs.carrierUnitId = u.id;
          cs.ownerFaction = u.faction;
          u.carryingCrownstoneId = cs.id;
          spawnVfx(world, u.gx, u.gy, 'ring', '#FDE047', 2);
          if (u.faction === getLocalFactionId(world)) {
            gameAudio.playPowerupChime();
            addBanner(world, 'Golden Crownstone claimed! Escort your Lorekeeper to a Lorehall.', '#FDE047');
          }
          // Automatically head back to nearest friendly built Lorehall!
          const lorehall = world.buildings
            .filter((b) => b.faction === u.faction && b.type === 'lorehall' && b.built)
            .sort(
              (a, b) =>
                Math.hypot(a.tx + 1 - u.gx, a.ty + 1 - u.gy) -
                Math.hypot(b.tx + 1 - u.gx, b.ty + 1 - u.gy),
            )[0];
          if (lorehall) {
            u.order = {type: 'depositCrownstone', targetId: lorehall.id};
            u.path = findPath(
              world,
              u.gx,
              u.gy,
              lorehall.tx + lorehall.size * 0.5,
              lorehall.ty + lorehall.size * 0.5,
              u.faction,
              'land',
            );
          } else {
            u.order = {type: 'idle'};
          }
        }
      }
    } else if (u.order.type === 'depositCrownstone') {
      const b = world.buildings.find(
        (x) => x.id === u.order.targetId && x.faction === u.faction && x.type === 'lorehall' && x.built,
      );
      const cs = world.crownstones.find((c) => c.id === u.carryingCrownstoneId);
      if (!b || !cs) {
        u.order = {type: 'idle'};
      } else {
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        if (distToBuildingEdge(u.gx, u.gy, b) > 1.35) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, 'land');
            u.repathTimer = 0.6;
          }
          if (u.path.length > 0) {
            stepUnitAlongPath(world, u, stats.speed, dt);
          } else {
            stepUnitDirectlyToward(world, u, cx, cy, stats.speed, dt);
          }
          isMoving = true;
        } else {
          cs.carrierUnitId = null;
          cs.garrisonedBuildingId = b.id;
          cs.ownerFaction = u.faction;
          cs.gx = cx;
          cs.gy = cy;
          b.crownstoneIds.push(cs.id);
          u.carryingCrownstoneId = null;
          u.order = {type: 'idle'};
          u.path = [];
          spawnVfx(world, cx, cy, 'ring', '#FDE047', 3);
          const tk = getTeamKey(world, u.faction);
          const teamHeld = getTeamCrownstoneCount(world, tk);
          const uf = getFaction(world, u.faction);
          if (u.faction === getLocalFactionId(world)) {
            gameAudio.playPowerupChime();
            addBanner(
              world,
              `Golden Crownstone secured in Lorehall (Team ${teamHeld}/5 — +30 Gold/min)!`,
              '#FDE047',
            );
          } else if (uf) {
            addBanner(
              world,
              `${HOUSE_DEFS[uf.house].name} (${uf.name}) secured a Golden Crownstone (Team ${teamHeld}/5)!`,
              TEAM_COLOR_DEFS[uf.color].light,
            );
          }
        }
      }
    } else if (u.order.type === 'returnResource') {
      const isSkiff = u.type === 'fishingSkiff';
      const drop = world.buildings.find(
        (b) =>
          b.id === u.order.targetId &&
          u.carryType !== null &&
          isValidDropOffBuilding(b, u.faction, u.carryType, Boolean(u.carryFromFish), isSkiff),
      );
      if (!drop) {
        sendSettlerToDropOff(world, u);
      } else {
        const cx = drop.tx + drop.size * 0.5;
        const cy = drop.ty + drop.size * 0.5;
        const edgeDist = distToBuildingEdge(u.gx, u.gy, drop);
        // STRICT <= 1.2 tile footprint edge proximity for Settler drop-off!
        const reach = isSkiff ? 2.1 : 1.2;
        if (edgeDist > reach) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            const dest =
              isSkiff
                ? findNearestPassableTile(world, cx, cy, u.faction, 'naval', 4) ?? {gx: cx, gy: cy}
                : findOpenPerimeterApproachPoint(world, u, cx, cy, drop.size * 0.5 + 0.62, def.domain) ?? {gx: cx, gy: cy};
            u.path = findPath(world, u.gx, u.gy, dest.gx, dest.gy, u.faction, def.domain);
            u.repathTimer = 0.55;
          }
          if (u.path.length > 0) {
            stepUnitAlongPath(world, u, stats.speed, dt);
          } else {
            stepUnitDirectlyToward(world, u, cx, cy, stats.speed, dt);
          }
          isMoving = true;
        } else {
          if (u.carryType && u.carryAmount > 0) {
            const f = getFaction(world, u.faction);
            if (f) {
              f.resources[u.carryType] += u.carryAmount;
              f.totalGathered[u.carryType] += u.carryAmount;
              if (
                u.carryType === 'food' &&
                (isSkiff ||
                  u.carryFromFish ||
                  u.lastGatherNodeKind === 'shoreFish' ||
                  u.lastGatherNodeKind === 'deepFish' ||
                  u.lastGatherKind === 'fishWeir')
              ) {
                f.fishHarvested += u.carryAmount;
              }
            }
            if (u.faction === getLocalFactionId(world)) {
              world.floatingTexts.push({
                gx: cx,
                gy: cy,
                text: `+${u.carryAmount}`,
                color:
                  u.carryType === 'gold'
                    ? '#FACC15'
                    : u.carryType === 'food'
                      ? '#FB7185'
                      : u.carryType === 'wood'
                        ? '#A3E635'
                        : '#E2E8F0',
                timer: 0,
                maxTimer: 1.05,
                resIcon: u.carryType,
              });
            }
            u.carryAmount = 0;
            u.carryFromFish = false;
          }
          // Return straight to exact assigned resource node if still valid, else cleanly idle!
          if (u.lastGatherTargetId) {
            if (u.lastGatherKind === 'node') {
              const targetNode = world.resources.find((r) => r.id === u.lastGatherTargetId && r.amount > 0);
              if (targetNode) {
                u.order = {type: 'gatherNode', targetId: targetNode.id, gx: targetNode.gx, gy: targetNode.gy};
              } else {
                retargetDepletedSettler(world, u);
              }
            } else if (u.lastGatherKind === 'wildlife') {
              const targetWild = world.wildlife.find((w) => w.id === u.lastGatherTargetId && w.foodAmount > 0);
              if (targetWild) {
                u.order = {type: 'gatherWildlife', targetId: targetWild.id, gx: targetWild.gx, gy: targetWild.gy};
              } else {
                retargetDepletedSettler(world, u);
              }
            } else if (u.lastGatherKind === 'cropland') {
              u.order = {type: 'gatherCropland', targetId: u.lastGatherTargetId};
            } else if (u.lastGatherKind === 'fishWeir') {
              u.order = {type: 'gatherFishWeir', targetId: u.lastGatherTargetId};
            } else {
              u.order = {type: 'idle'};
              u.currentOrder = 'NONE';
            }
          } else {
            u.order = {type: 'idle'};
            u.currentOrder = 'NONE';
          }
          u.path = [];
        }
      }
    } else if (u.order.type === 'build' || u.order.type === 'repair') {
      const b = world.buildings.find((x) => x.id === u.order.targetId);
      if (!b || (u.order.type === 'build' && b.built) || (u.order.type === 'repair' && b.hp >= b.maxHp)) {
        if (b && b.built && u.order.type === 'build') {
          assignAutoWorkAfterConstruction(world, u, b);
        } else if (u.orderQueue.length > 0) {
          advanceQueuedOrder(world, u);
        } else {
          u.order = {type: 'idle'};
          u.currentOrder = 'NONE';
        }
      } else {
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        const edgeDist = distToBuildingEdge(u.gx, u.gy, b);
        // Builders must stand directly touching the building's scaffolding perimeter (<= 1.2 tiles for land)!
        const reach =
          b.type === 'timberWharf' || b.type === 'fishWeir' ? 2.1 : 1.2;
        if (edgeDist > reach) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            const periPt =
              findOpenPerimeterApproachPoint(world, u, cx, cy, b.size * 0.5 + 0.68, def.domain) ?? {
                gx: cx,
                gy: cy,
              };
            u.path = findPath(world, u.gx, u.gy, periPt.gx, periPt.gy, u.faction, def.domain);
            u.repathTimer = 0.55;
          }
          if (u.path.length > 0) {
            stepUnitAlongPath(world, u, stats.speed, dt);
          } else {
            stepUnitDirectlyToward(world, u, cx, cy, stats.speed, dt);
          }
          // Steer around crowded construction/repair site perimeter if teammates occupy our side
          const stepDisp = Math.hypot(u.gx - prevGx, u.gy - prevGy);
          if (edgeDist < 3.8 && stepDisp < stats.speed * dt * 0.32) {
            u.approachBlockedTimer += dt;
            if (u.approachBlockedTimer >= 0.45 && u.repathTimer <= 0) {
              const periPt = findOpenPerimeterApproachPoint(
                world,
                u,
                cx,
                cy,
                b.size * 0.5 + 0.72,
                def.domain,
              );
              if (periPt) {
                u.path = findPath(world, u.gx, u.gy, periPt.gx, periPt.gy, u.faction, def.domain);
              }
              u.approachBlockedTimer = 0.1;
              u.repathTimer = 0.45;
            }
          } else {
            u.approachBlockedTimer = Math.max(0, u.approachBlockedTimer - dt * 1.5);
          }
          isMoving = true;
        } else {
          u.approachBlockedTimer = 0;
          u.vx = 0;
          u.vy = 0;
          updateUnitFacing(u, (cx - u.gx) - (cy - u.gy), ((cx - u.gx) + (cy - u.gy)) * 0.5, dt, true);
          isWorking = true;
          const bDef = BUILDING_DEFS[b.type];
          // Authentic Multi-Settler Construction/Repair Speed Formula:
          // 1st Settler = 100% base speed, each additional Settler adds +33%: total = 1 + (N - 1) * 0.33
          const activeHelpers = Math.max(
            1,
            world.units.filter(
              (other) =>
                !other.dying &&
                !other.garrisonedInId &&
                other.order.type === u.order.type &&
                other.order.targetId === b.id &&
                distToBuildingEdge(other.gx, other.gy, b) <= reach + 0.05,
            ).length,
          );
          const perBuilderShare = (1 + (activeHelpers - 1) * 0.33) / activeHelpers;

          if (u.order.type === 'build') {
            const buildSpeedMult = world.cheatSwiftBuild
              ? 160.0
              : world.settings.turboMode
                ? 2.5
                : world.gameMode === 'total_war'
                  ? 3.0
                  : 1.0;
            const delta = (dt * buildSpeedMult * perBuilderShare) / Math.max(2, bDef.buildTime);
            b.buildProgress = Math.min(1, b.buildProgress + delta);
            b.hp = Math.min(b.maxHp, b.hp + b.maxHp * delta);
            if (Math.random() < dt * 3.2) {
              const hitGx = u.gx + (cx - u.gx) * 0.45;
              const hitGy = u.gy + (cy - u.gy) * 0.45;
              // Peaceful construction sawdust puffs & pale wood shavings (NEVER red flash or fiery combat sparks!)
              spawnVfx(world, hitGx, hitGy, 'dust', '#E9D8B4', 1);
              spawnVfx(world, hitGx, hitGy, 'chip', '#D6B483', 1);
              if (u.faction === getLocalFactionId(world) && isTileVisibleToPlayer(world, u.gx, u.gy) && Math.random() < 0.45) {
                gameAudio.playHammerThud();
              }
            }
            if (b.buildProgress >= 1) {
              b.built = true;
              b.hp = b.maxHp;
              b.repairActiveTimer = 0;
              if (b.type === 'cropland') b.cropAge = 0;
              recalcPopulation(world);
              if (b.type === 'grandMonument') {
                updateFogOfWar(world);
              }
              if (b.faction === getLocalFactionId(world)) {
                gameAudio.playConfirmSelect();
                addBanner(world, `${bDef.name} completed!`, THEME.veridiaLight);
              }
              // Auto-work ALL builders that finished this Sawmill / Ore Depot / Granary / Cropland / Fish Weir!
              assignAutoWorkAfterConstruction(world, u, b);
              for (const coBuilder of world.units) {
                if (
                  coBuilder.id !== u.id &&
                  !coBuilder.dying &&
                  !coBuilder.garrisonedInId &&
                  coBuilder.order.type === 'build' &&
                  coBuilder.order.targetId === b.id
                ) {
                  assignAutoWorkAfterConstruction(world, coBuilder, b);
                }
              }
            }
          } else {
            b.hp = Math.min(b.maxHp, b.hp + dt * 48 * perBuilderShare);
            b.repairActiveTimer = 0.45;
            if (Math.random() < dt * 3.0) {
              const hitGx = u.gx + (cx - u.gx) * 0.45;
              const hitGy = u.gy + (cy - u.gy) * 0.45;
              // Peaceful repair sawdust puffs & pale wood shavings (NEVER combat sparks!)
              spawnVfx(world, hitGx, hitGy, 'dust', '#E9D8B4', 1);
              spawnVfx(world, hitGx, hitGy, 'chip', '#D6B483', 1);
              if (u.faction === getLocalFactionId(world) && isTileVisibleToPlayer(world, u.gx, u.gy) && Math.random() < 0.4) {
                gameAudio.playHammerThud();
              }
            }
          }
        }
      }
    } else if (u.order.type === 'garrisonBuilding') {
      const b = world.buildings.find((x) => x.id === u.order.targetId && x.built);
      const cap = b ? (BUILDING_DEFS[b.type].garrisonCap ?? 0) : 0;
      if (!b || b.garrisonedUnitIds.length >= cap) {
        u.order = {type: 'idle'};
      } else {
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        if (distToBuildingEdge(u.gx, u.gy, b) > 1.32) {
          if (u.path.length === 0 && u.repathTimer <= 0) {
            const periPt =
              findOpenPerimeterApproachPoint(world, u, cx, cy, b.size * 0.5 + 0.8, 'land') ?? {
                gx: cx,
                gy: cy,
              };
            u.path = findPath(world, u.gx, u.gy, periPt.gx, periPt.gy, u.faction, 'land');
            u.repathTimer = 0.55;
          }
          if (u.path.length > 0) {
            stepUnitAlongPath(world, u, stats.speed, dt);
          } else {
            stepUnitDirectlyToward(world, u, cx, cy, stats.speed, dt);
          }
          isMoving = true;
        } else {
          u.garrisonedInId = b.id;
          b.garrisonedUnitIds.push(u.id);
          world.selectedUnitIds = world.selectedUnitIds.filter((id) => id !== u.id);
          u.order = {type: 'idle'};
        }
      }
    } else if (u.order.type === 'garrisonRam') {
      const ram = world.units.find(
        (x) => x.id === u.order.targetId && x.type === 'ironcladRam' && !x.dying,
      );
      if (!ram || ram.garrisonedUnitIds.length >= (UNIT_DEFS.ironcladRam.garrisonCap ?? 4)) {
        u.order = {type: 'idle'};
      } else {
        if (Math.hypot(ram.gx - u.gx, ram.gy - u.gy) > 1.2) {
          if (u.repathTimer <= 0) {
            u.path = findPath(world, u.gx, u.gy, ram.gx, ram.gy, u.faction);
            u.repathTimer = 0.5;
          }
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        } else {
          u.garrisonedInId = ram.id;
          ram.garrisonedUnitIds.push(u.id);
          world.selectedUnitIds = world.selectedUnitIds.filter((id) => id !== u.id);
          u.order = {type: 'idle'};
        }
      }
    } else if (u.order.type === 'boardTransport') {
      const barge = world.units.find(
        (x) => x.id === u.order.targetId && x.type === 'transportBarge' && !x.dying,
      );
      const cap = getTransportCapacity(world, u.faction);
      if (!barge || barge.garrisonedUnitIds.length >= cap) {
        u.order = {type: 'idle'};
      } else {
        const dist = Math.hypot(barge.gx - u.gx, barge.gy - u.gy);
        if (dist > 3.05) {
          if (u.repathTimer <= 0) {
            const shorePt = findNearestPassableTile(world, barge.gx, barge.gy, u.faction, 'land', 6);
            u.path = findPath(
              world,
              u.gx,
              u.gy,
              shorePt ? shorePt.gx : barge.gx,
              shorePt ? shorePt.gy : barge.gy,
              u.faction,
              'land',
            );
            u.repathTimer = 0.65;
          }
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        } else {
          u.garrisonedInId = barge.id;
          barge.garrisonedUnitIds.push(u.id);
          world.selectedUnitIds = world.selectedUnitIds.filter((id) => id !== u.id);
          u.order = {type: 'idle'};
          u.path = [];
          if (u.faction === getLocalFactionId(world)) gameAudio.playCrispClick();
        }
      }
    } else if (u.order.type === 'unloadTransport') {
      if (u.type !== 'transportBarge' || u.garrisonedUnitIds.length === 0) {
        u.order = {type: 'idle'};
      } else {
        const targetGx = u.order.gx ?? u.gx;
        const targetGy = u.order.gy ?? u.gy;
        if (u.path.length === 0 && u.repathTimer <= 0) {
          const shoreWater = findNearestPassableTile(world, targetGx, targetGy, u.faction, 'naval', 6);
          if (shoreWater) {
            u.path = findPath(world, u.gx, u.gy, shoreWater.gx, shoreWater.gy, u.faction, 'naval');
          }
          u.repathTimer = 0.6;
        }
        if (u.path.length > 0) {
          stepUnitAlongPath(world, u, stats.speed, dt);
        } else {
          stepUnitDirectlyToward(world, u, targetGx, targetGy, stats.speed, dt);
        }
        const closeToShore = Math.hypot(targetGx - u.gx, targetGy - u.gy) <= 3.2;
        if (closeToShore) {
          unloadTransportAt(world, u, targetGx, targetGy);
          u.order = {type: 'idle'};
          u.path = [];
          u.vx = 0;
          u.vy = 0;
        } else {
          isMoving = true;
        }
      }
    } else if (u.order.type === 'healUnit') {
      const ally = world.units.find(
        (x) =>
          x.id === u.order.targetId &&
          isAllied(world, x.faction, u.faction) &&
          !x.dying &&
          !x.garrisonedInId,
      );
      if (!ally || ally.hp >= ally.maxHp) {
        u.order = {type: 'idle'};
      } else {
        const dist = Math.hypot(ally.gx - u.gx, ally.gy - u.gy);
        if (dist > 4.2) {
          if (u.repathTimer <= 0) {
            u.path = findPath(world, u.gx, u.gy, ally.gx, ally.gy, u.faction);
            u.repathTimer = 0.6;
          }
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        } else {
          u.vx = 0;
          u.vy = 0;
          updateUnitFacing(u, (ally.gx - u.gx) - (ally.gy - u.gy), ((ally.gx - u.gx) + (ally.gy - u.gy)) * 0.5, dt, true);
          isAttacking = true;
          if (u.attackCooldown <= 0) {
            u.attackCooldown = 0.85;
            ally.hp = Math.min(ally.maxHp, ally.hp + 9);
            spawnVfx(world, ally.gx, ally.gy, 'heal', '#34D399', 4);
            if (u.faction === getLocalFactionId(world) && isTileVisibleToPlayer(world, ally.gx, ally.gy) && Math.random() < 0.35) {
              gameAudio.playHarmonicChime();
            }
          }
        }
      }
    } else if (u.order.type === 'convertUnit') {
      const foe = world.units.find(
        (x) =>
          x.id === u.order.targetId &&
          isHostile(world, x.faction, u.faction) &&
          !x.dying &&
          !x.garrisonedInId,
      );
      if (!foe) {
        u.convertingTargetId = null;
        u.order = {type: 'idle'};
      } else {
        const dist = Math.hypot(foe.gx - u.gx, foe.gy - u.gy);
        if (dist > stats.range) {
          u.convertingTargetId = null;
          if (u.repathTimer <= 0) {
            u.path = findPath(world, u.gx, u.gy, foe.gx, foe.gy, u.faction);
            u.repathTimer = 0.6;
          }
          stepUnitAlongPath(world, u, stats.speed, dt);
          isMoving = true;
        } else {
          u.vx = 0;
          u.vy = 0;
          isAttacking = true;
          u.convertingTargetId = foe.id;
          updateUnitFacing(u, (foe.gx - u.gx) - (foe.gy - u.gy), ((foe.gx - u.gx) + (foe.gy - u.gy)) * 0.5, dt, true);
          foe.convertProgress += dt * 0.24;
          const uf = getFaction(world, u.faction);
          if (u.attackCooldown <= 0) {
            u.attackCooldown = 1.35;
            const ringColor = uf ? TEAM_COLOR_DEFS[uf.color].light : THEME.veridiaLight;
            spawnVfx(world, u.gx, u.gy, 'harmonic', ringColor, 1);
            spawnVfx(world, foe.gx, foe.gy, 'harmonic', ringColor, 1);
            if (u.faction === getLocalFactionId(world) || isTileVisibleToPlayer(world, u.gx, u.gy)) {
              gameAudio.playHarmonicChime();
            }
          }
          if (foe.convertProgress >= 1) {
            const wasPlayer = foe.faction === getLocalFactionId(world);
            foe.convertProgress = 0;
            foe.faction = u.faction;
            foe.order = {type: 'idle'};
            world.selectedUnitIds = world.selectedUnitIds.filter((id) => id !== foe.id);
            recalcPopulation(world);
            spawnVfx(world, foe.gx, foe.gy, 'ring', THEME.brassBright, 3);
            if (u.faction === getLocalFactionId(world) && uf) {
              addBanner(
                world,
                `Enemy unit rallied to ${HOUSE_DEFS[uf.house].name}!`,
                THEME.veridiaLight,
              );
            } else if (wasPlayer) {
              addBanner(world, 'A unit was rallied by an enemy Lorekeeper!', THEME.pyreLight);
            }
            u.convertingTargetId = null;
            u.order = {type: 'idle'};
          }
        }
      }
    } else if (u.order.type === 'attackUnit') {
      const foe = world.units.find(
        (x) =>
          x.id === u.order.targetId &&
          isHostile(world, x.faction, u.faction) &&
          !x.dying &&
          !x.garrisonedInId,
      );
      if (!foe) {
        advanceQueuedOrder(world, u);
      } else {
        const dist = Math.hypot(foe.gx - u.gx, foe.gy - u.gy);
        const minR = def.minRange ?? 0;
        const fState = getFaction(world, u.faction) ?? world.factions[0];
        // House Windsteppe (+30% mounted archers) & House Soltlan (+15% Swift Runners / Infantry attack speed)
        const atkRateMult =
          fState.house === 'windsteppe' &&
          (u.type === 'mountedArcher' || u.type === 'steppeHorsebow')
            ? 1 / 1.3
            : fState.house === 'soltlan' && def.category === 'infantry'
              ? 1 / 1.15
              : 1;

        // Smart ranged kiting: take a brief tactical step backward between shots when melee closes in
        const canKite = isKitingRangedUnit(u.type) && u.stance !== 'hold';
        const meleeThreat = canKite
          ? findClosestClosingMeleeThreat(world, u, foe, Math.min(3.3, stats.range * 0.65))
          : null;

        if (u.type === 'catapult' && u.packed) {
          if (dist <= stats.range) {
            // Auto unpack to fire
            u.isPackingToggle = true;
            u.packProgress = 0;
          } else {
            if (u.repathTimer <= 0) {
              u.path = findPath(world, u.gx, u.gy, foe.gx, foe.gy, u.faction);
              u.repathTimer = 0.6;
            }
            stepUnitAlongPath(world, u, stats.speed, dt);
            isMoving = true;
          }
        } else if (meleeThreat && (u.attackCooldown > 0.24 || dist < minR)) {
          const movedBack = stepKiteRetreat(world, u, meleeThreat.gx, meleeThreat.gy, stats.speed, dt);
          if (movedBack) {
            isMoving = true;
          } else {
            u.vx = 0;
            u.vy = 0;
            updateUnitFacing(u, (foe.gx - u.gx) - (foe.gy - u.gy), ((foe.gx - u.gx) + (foe.gy - u.gy)) * 0.5, dt, true);
          }
        } else if (dist > stats.range) {
          if (u.stance === 'hold' || (u.type === 'catapult' && !u.packed)) {
            u.order = {type: 'idle'};
            u.path = [];
          } else if (
            u.stance === 'defensive' &&
            Math.hypot(u.gx - u.anchorGx, u.gy - u.anchorGy) > 6.0
          ) {
            u.order = {type: 'move', gx: u.anchorGx, gy: u.anchorGy};
            u.currentOrder = 'MOVE';
            u.path = findPath(world, u.gx, u.gy, u.anchorGx, u.anchorGy, u.faction, def.domain);
          } else {
            const isMelee = stats.range <= 1.65;
            const ramBoost = u.type === 'ironcladRam' ? 1 + u.garrisonedUnitIds.length * 0.14 : 1;
            if (isMelee && dist < stats.range + 3.4) {
              // Back-row melee combat flanking & opportunistic target switching!
              let allyBlockingAhead = false;
              const toTx = (foe.gx - u.gx) / Math.max(0.01, dist);
              const toTy = (foe.gy - u.gy) / Math.max(0.01, dist);
              unitSpatialGrid.forEachInRadius(u.gx, u.gy, 1.15, (other) => {
                if (
                  other.id === u.id ||
                  other.dying ||
                  other.garrisonedInId ||
                  !isAllied(world, other.faction, u.faction)
                ) {
                  return;
                }
                const adx = other.gx - u.gx;
                const ady = other.gy - u.gy;
                const ad = Math.hypot(adx, ady);
                if (ad > 0.01 && (adx * toTx + ady * toTy) / ad > 0.42) {
                  allyBlockingAhead = true;
                }
              });

              if (allyBlockingAhead) {
                u.approachBlockedTimer += dt;
                // Opportunistically engage any adjacent hostile unit within 2 tiles!
                const adjEnemy = findAdjacentMeleeEnemy(world, u, 2.0, foe.id);
                if (adjEnemy && Math.hypot(adjEnemy.gx - u.gx, adjEnemy.gy - u.gy) < dist - 0.15) {
                  u.order = {type: 'attackUnit', targetId: adjEnemy.id, gx: adjEnemy.gx, gy: adjEnemy.gy};
                  u.path = findPath(world, u.gx, u.gy, adjEnemy.gx, adjEnemy.gy, u.faction, def.domain);
                  u.approachBlockedTimer = 0;
                  u.repathTimer = 0.35;
                } else if (u.repathTimer <= 0) {
                  // Steer tangentially around target's perimeter flanks to find an open melee contact angle
                  const flankPt = findOpenPerimeterApproachPoint(
                    world,
                    u,
                    foe.gx,
                    foe.gy,
                    Math.max(0.85, stats.range * 0.85),
                    def.domain,
                    u.flankDir,
                  );
                  if (flankPt) {
                    u.path = findPath(world, u.gx, u.gy, flankPt.gx, flankPt.gy, u.faction, def.domain);
                  }
                  u.repathTimer = 0.38;
                }
              } else {
                u.approachBlockedTimer = Math.max(0, u.approachBlockedTimer - dt * 1.5);
                if (u.repathTimer <= 0) {
                  u.path = findPath(world, u.gx, u.gy, foe.gx, foe.gy, u.faction, def.domain);
                  u.repathTimer = 0.5;
                }
              }
            } else if (u.repathTimer <= 0) {
              u.path = findPath(world, u.gx, u.gy, foe.gx, foe.gy, u.faction, def.domain);
              u.repathTimer = 0.55;
            }
            if (u.path.length > 0) {
              stepUnitAlongPath(world, u, stats.speed * ramBoost, dt);
            } else {
              stepUnitDirectlyToward(world, u, foe.gx, foe.gy, stats.speed * ramBoost, dt);
            }
            isMoving = true;
          }
        } else if (dist < minR) {
          if (u.stance !== 'hold') {
            isMoving = stepKiteRetreat(world, u, foe.gx, foe.gy, stats.speed, dt);
          } else {
            u.vx = 0;
            u.vy = 0;
          }
        } else {
          u.vx = 0;
          u.vy = 0;
          updateUnitFacing(u, (foe.gx - u.gx) - (foe.gy - u.gy), ((foe.gx - u.gx) + (foe.gy - u.gy)) * 0.5, dt, true);
          isAttacking = true;
          if (u.attackCooldown <= 0) {
            const cycle = def.attackRate * atkRateMult;
            u.attackCooldown = cycle;
            u.attackAnimDuration = cycle;
            u.attackAnimTimer = cycle;
            performAttackOnUnit(world, u, foe, stats);
          }
        }
      }
    } else if (u.order.type === 'attackGround') {
      const tx = u.order.gx ?? u.gx;
      const ty = u.order.gy ?? u.gy;
      const dist = Math.hypot(tx - u.gx, ty - u.gy);
      const minR = def.minRange ?? 0;
      if (dist > stats.range) {
        if (u.repathTimer <= 0) {
          u.path = findPath(world, u.gx, u.gy, tx, ty, u.faction, def.domain);
          u.repathTimer = 0.65;
        }
        stepUnitAlongPath(world, u, stats.speed, dt);
        isMoving = true;
      } else if (dist < minR) {
        isMoving = stepKiteRetreat(world, u, tx, ty, stats.speed, dt);
      } else {
        u.vx = 0;
        u.vy = 0;
        updateUnitFacing(u, (tx - u.gx) - (ty - u.gy), ((tx - u.gx) + (ty - u.gy)) * 0.5, dt, true);
        isAttacking = true;
        if (u.attackCooldown <= 0) {
          u.attackCooldown = def.attackRate;
          u.attackAnimDuration = def.attackRate;
          u.attackAnimTimer = def.attackRate;
          spawnProjectile(world, {
            faction: u.faction,
            kind: 'boulder',
            gx: u.gx,
            gy: u.gy,
            targetGx: tx,
            targetGy: ty,
            damage: stats.attack,
            damageType: 'siege',
            bonusVsBuildings: stats.bonusVsBuildings,
            splashRadius: stats.splashRadius ?? def.splashRadius,
            clearsTrees: stats.clearsTrees,
            speed: 8.2,
            arcHeight: 66,
          });
          // Once trees near target are cleared, return to idle
          const treesRemain = world.resources.some(
            (r) => r.kind === 'tree' && Math.hypot(r.gx - tx, r.gy - ty) < 1.6,
          );
          if (!treesRemain) {
            u.order = {type: 'idle'};
          }
        }
      }
    } else if (u.order.type === 'attackBuilding') {
      const b = world.buildings.find(
        (x) => x.id === u.order.targetId && isHostile(world, x.faction, u.faction),
      );
      if (!b) {
        advanceQueuedOrder(world, u);
      } else {
        const cx = b.tx + b.size * 0.5;
        const cy = b.ty + b.size * 0.5;
        const edgeDist = distToBuildingEdge(u.gx, u.gy, b);
        const meleeOrRangedReach = stats.range <= 1.65 ? stats.range + 0.25 : stats.range;
        if (u.type === 'catapult' && u.packed) {
          if (edgeDist <= stats.range) {
            u.isPackingToggle = true;
            u.packProgress = 0;
          } else {
            if (u.repathTimer <= 0) {
              u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, def.domain);
              u.repathTimer = 0.6;
            }
            if (u.path.length > 0) {
              stepUnitAlongPath(world, u, stats.speed, dt);
            } else {
              stepUnitDirectlyToward(world, u, cx, cy, stats.speed, dt);
            }
            isMoving = true;
          }
        } else if (edgeDist > meleeOrRangedReach) {
          if (u.stance === 'hold' || (u.type === 'catapult' && !u.packed)) {
            u.order = {type: 'idle'};
            u.path = [];
          } else if (
            u.stance === 'defensive' &&
            Math.hypot(u.gx - u.anchorGx, u.gy - u.anchorGy) > 6.0
          ) {
            u.order = {type: 'move', gx: u.anchorGx, gy: u.anchorGy};
            u.currentOrder = 'MOVE';
            u.path = findPath(world, u.gx, u.gy, u.anchorGx, u.anchorGy, u.faction, def.domain);
          } else {
            const isMelee = stats.range <= 1.65;
            const ramBoost = u.type === 'ironcladRam' ? 1 + u.garrisonedUnitIds.length * 0.14 : 1;
            if (isMelee && edgeDist < 3.4) {
              const adjEnemy = findAdjacentMeleeEnemy(world, u, 2.0);
              if (adjEnemy) {
                u.order = {type: 'attackUnit', targetId: adjEnemy.id, gx: adjEnemy.gx, gy: adjEnemy.gy};
                u.path = findPath(world, u.gx, u.gy, adjEnemy.gx, adjEnemy.gy, u.faction, def.domain);
                u.repathTimer = 0.35;
              } else if (u.repathTimer <= 0) {
                const periPt =
                  findOpenPerimeterApproachPoint(
                    world,
                    u,
                    cx,
                    cy,
                    b.size * 0.5 + 0.82,
                    def.domain,
                    u.flankDir,
                  ) ?? {gx: cx, gy: cy};
                u.path = findPath(world, u.gx, u.gy, periPt.gx, periPt.gy, u.faction, def.domain);
                u.repathTimer = 0.45;
              }
            } else if (u.repathTimer <= 0) {
              u.path = findPath(world, u.gx, u.gy, cx, cy, u.faction, def.domain);
              u.repathTimer = 0.6;
            }
            if (u.path.length > 0) {
              stepUnitAlongPath(world, u, stats.speed * ramBoost, dt);
            } else {
              stepUnitDirectlyToward(world, u, cx, cy, stats.speed * ramBoost, dt);
            }
            isMoving = true;
          }
        } else {
          u.vx = 0;
          u.vy = 0;
          updateUnitFacing(u, (cx - u.gx) - (cy - u.gy), ((cx - u.gx) + (cy - u.gy)) * 0.5, dt, true);
          isAttacking = true;
          if (u.attackCooldown <= 0) {
            const fState = getFaction(world, u.faction) ?? world.factions[0];
            const atkRateMult =
              fState.house === 'windsteppe' &&
              (u.type === 'mountedArcher' || u.type === 'steppeHorsebow')
                ? 1 / 1.3
                : fState.house === 'soltlan' && def.category === 'infantry'
                  ? 1 / 1.15
                  : 1;
            const cycle = def.attackRate * atkRateMult;
            u.attackCooldown = cycle;
            u.attackAnimDuration = cycle;
            u.attackAnimTimer = cycle;
            performAttackOnBuilding(world, u, b, stats);
          }
        }
      }
    }

    // Smooth deceleration to clean zero when not actively moving
    if (!isMoving) {
      const stopBlend = 1 - Math.exp(-18 * dt);
      u.vx += (0 - u.vx) * stopBlend;
      u.vy += (0 - u.vy) * stopBlend;
      if (Math.hypot(u.vx, u.vy) < 0.06) {
        u.vx = 0;
        u.vy = 0;
      }
    }

    // Enforce strict solid obstacle push-out & domain boundary immediately after movement
    if (!u.garrisonedInId) {
      resolveSolidObstacles(world, u);
    }

    // Peace Treaty Enforcement across all N factions (supports square & non-square W×H maps!)
    if (isTreatyActive(world) && !u.garrisonedInId) {
      const mw = world.mapWidth;
      const mh = world.mapHeight;
      if (world.factions.length === 2) {
        const diagScale = Math.hypot(mw, mh);
        const signedDist = (u.gx * mh - u.gy * mw) / Math.max(1, diagScale);
        const ordSignedDist =
          ((u.order.gx ?? 0) * mh - (u.order.gy ?? 0) * mw) / Math.max(1, diagScale);
        const nx = mh / Math.max(1, diagScale);
        const ny = -mw / Math.max(1, diagScale);
        if (u.faction === 0 && signedDist > -0.6) {
          const push = signedDist + 0.6;
          u.gx = Math.max(0.6, Math.min(mw - 1.6, u.gx - nx * push));
          u.gy = Math.max(0.6, Math.min(mh - 1.6, u.gy - ny * push));
          if (u.order.type === 'move' && ordSignedDist > -0.6) {
            u.path = [];
            u.order = {type: 'idle'};
          }
        } else if (u.faction === 1 && signedDist < 0.6) {
          const push = 0.6 - signedDist;
          u.gx = Math.max(0.6, Math.min(mw - 1.6, u.gx + nx * push));
          u.gy = Math.max(0.6, Math.min(mh - 1.6, u.gy + ny * push));
          if (u.order.type === 'move' && ordSignedDist < 0.6) {
            u.path = [];
            u.order = {type: 'idle'};
          }
        }
      } else {
        const r = world.treatyZoneRadius;
        for (const hf of world.factions) {
          if (hf.eliminated || !isHostile(world, u.faction, hf.id)) continue;
          const dx = u.gx - hf.baseGx;
          const dy = u.gy - hf.baseGy;
          const dist = Math.hypot(dx, dy);
          if (dist < r) {
            const nx = dist > 0.01 ? dx / dist : 1;
            const ny = dist > 0.01 ? dy / dist : 0;
            u.gx = Math.max(0.6, Math.min(mw - 1.6, hf.baseGx + nx * (r + 0.3)));
            u.gy = Math.max(0.6, Math.min(mh - 1.6, hf.baseGy + ny * (r + 0.3)));
            if (
              u.order.type === 'move' &&
              Math.hypot((u.order.gx ?? 0) - hf.baseGx, (u.order.gy ?? 0) - hf.baseGy) < r
            ) {
              u.path = [];
              u.order = {type: 'idle'};
            }
          }
        }
      }
    }

    // Re-sync persistent order state after order execution (strictly decoupled from velocity & animation!)
    u.currentOrder = mapOrderTypeToPersistentOrder(u.order.type);

    // HARD UNSTUCK PASS-THROUGH FAILSAFE:
    // If a unit with an active order (not currently in range attacking/working) travels < 0.16 tiles over 1.0s,
    // activate ghostPassTimer = 1.5s to temporarily bypass unit-to-unit separation while keeping static obstacles solid!
    const isActivelyEnRoute =
      u.currentOrder !== 'NONE' &&
      !isWorking &&
      !isAttacking &&
      !(u.type === 'catapult' && (!u.packed || u.isPackingToggle)) &&
      !(u.stance === 'hold' && (u.order.type === 'attackUnit' || u.order.type === 'attackBuilding'));
    if (isActivelyEnRoute) {
      u.stuckCheckTimer += dt;
      if (u.stuckCheckTimer >= 1.0) {
        const progress = Math.hypot(u.gx - u.stuckAnchorX, u.gy - u.stuckAnchorY);
        u.stuckAnchorX = u.gx;
        u.stuckAnchorY = u.gy;
        u.stuckCheckTimer = 0;
        if (progress < 0.16) {
          u.ghostPassTimer = 1.5;
          u.repathTimer = 0;
        }
      }
    } else {
      u.stuckCheckTimer = 0;
      u.stuckAnchorX = u.gx;
      u.stuckAnchorY = u.gy;
    }

    // Measure actual ground displacement & drive strict finite animation state machine
    // CRITICAL: Visual animState/fsmState NEVER clears or cancels persistent currentOrder!
    const actualDistMoved = Math.hypot(u.gx - prevGx, u.gy - prevGy);
    const instSpeed = dt > 0.0001 ? actualDistMoved / dt : 0;

    let nextFsm: AnimFsmState = 'IDLE';
    if (u.dying) {
      nextFsm = 'DIE';
    } else if (isWorking) {
      nextFsm = 'WORK';
    } else if (isAttacking) {
      nextFsm = 'ATTACK';
    } else if (isMoving && instSpeed >= 0.06) {
      nextFsm = 'MOVE';
    } else {
      nextFsm = 'IDLE';
    }

    u.fsmState = nextFsm;
    if (nextFsm === 'MOVE') {
      u.measuredSpeed = instSpeed;
      u.isSettled = false;
      u.settledTimer = 0;
      u.stridePhase += actualDistMoved * getUnitStrideFreq(u.type);
    } else if (nextFsm === 'WORK') {
      u.vx = 0;
      u.vy = 0;
      u.measuredSpeed = 0;
      u.isSettled = true;
      u.workPhase = (u.workPhase + dt * 6.8) % (Math.PI * 2);
    } else if (nextFsm === 'ATTACK') {
      u.vx = 0;
      u.vy = 0;
      u.measuredSpeed = 0;
      u.isSettled = true;
      if (u.type === 'settler') {
        u.workPhase = (u.workPhase + dt * 6.8) % (Math.PI * 2);
      }
    } else if (nextFsm === 'IDLE') {
      // Calm, grounded standing pose when idle or legitimately standing still (never drops active orders!)
      if (u.currentOrder === 'NONE') {
        u.vx = 0;
        u.vy = 0;
        u.measuredSpeed = 0;
        u.settledTimer = Math.min(2.0, u.settledTimer + dt);
        if (u.settledTimer >= 0.12) u.isSettled = true;
      } else {
        u.measuredSpeed = 0;
        u.isSettled = false;
      }
    }

    // Smooth angular heading & subtle banking interpolation for naval vessels
    if (def.domain === 'naval') {
      const angDiff = wrapAngleDiff(u.facingAngle, u.visualAngle);
      const turnStep = angDiff * (1 - Math.exp(-5.5 * dt));
      u.visualAngle += turnStep;
      const targetBank =
        nextFsm === 'MOVE'
          ? Math.max(-0.14, Math.min(0.14, angDiff * 0.22))
          : 0;
      u.bankAngle += (targetBank - u.bankAngle) * (1 - Math.exp(-7.0 * dt));
    }

    // Pooled water wake rings trailing ONLY moving naval vessels (speed > 0.08)
    if (def.domain === 'naval' && nextFsm === 'MOVE' && u.measuredSpeed > 0.08) {
      u.wakeTimer -= dt;
      if (u.wakeTimer <= 0) {
        u.wakeTimer = 0.18;
        const spd = Math.max(0.1, Math.hypot(u.vx, u.vy));
        spawnVfx(
          world,
          u.gx - (u.vx / spd) * 0.45,
          u.gy - (u.vy / spd) * 0.45,
          'wake',
          'rgba(224, 242, 254, 0.55)',
          1,
        );
        if (u.faction === getLocalFactionId(world) && isTileVisibleToPlayer(world, u.gx, u.gy) && Math.random() < 0.08) {
          gameAudio.playWaterSplash();
        }
      }
    }

    // Pooled marching & hoof dust behind moving land units on dry grass/sand (zero dust when IDLE or on water!)
    if (
      def.domain === 'land' &&
      nextFsm === 'MOVE' &&
      u.measuredSpeed > 0.65 &&
      world.particles.length < 280
    ) {
      u.dustTimer -= dt;
      if (u.dustTimer <= 0) {
        const isHeavyOrMounted =
          def.category === 'cavalry' ||
          def.category === 'siege' ||
          u.type === 'clockworkRoadster';
        u.dustTimer = isHeavyOrMounted
          ? 0.11 + Math.random() * 0.08
          : 0.34 + Math.random() * 0.2;
        const tDef = getTerrainAt(world, u.gx, u.gy);
        if (
          (tDef.id === 'grass' || tDef.id === 'sand') &&
          isTileVisibleToPlayer(world, u.gx, u.gy)
        ) {
          const vMag = Math.max(0.1, Math.hypot(u.vx, u.vy));
          const dustCol = tDef.id === 'sand' ? '#DFC89A' : '#C6B48E';
          spawnVfx(
            world,
            u.gx - (u.vx / vMag) * 0.26,
            u.gy - (u.vy / vMag) * 0.26,
            'dust',
            dustCol,
            1,
          );
          if (
            def.category === 'cavalry' &&
            u.measuredSpeed > 1.2 &&
            (world.selectedUnitIds.includes(u.id) ||
              (u.faction === getLocalFactionId(world) && Math.random() < 0.25))
          ) {
            gameAudio.playHoofbeat(u.type === 'warTusker' || u.type === 'royalTusker');
          }
        }
      }
    }

    // Sync SpriteAnimationState strictly from finite animation state machine
    const desiredAction =
      nextFsm === 'DIE'
        ? 'death'
        : nextFsm === 'ATTACK'
          ? 'attack'
          : nextFsm === 'MOVE'
            ? 'walk'
            : 'idle';
    if (u.animState.currentAction !== desiredAction) {
      u.animState = {currentAction: desiredAction, currentFrame: 0, timer: 0};
    } else if (nextFsm === 'IDLE' || nextFsm === 'WORK') {
      u.animState.currentFrame = 0;
      u.animState.timer = 0;
    }
  }
}

function isKitingRangedUnit(type: UnitTypeId): boolean {
  return (
    type === 'bowman' ||
    type === 'warbow' ||
    type === 'javelineer' ||
    type === 'hatchetWarden' ||
    type === 'mountedArcher' ||
    type === 'matchlockMarksman' ||
    type === 'steppeHorsebow'
  );
}

function isInsideHostileTreatyZone(
  world: WorldState,
  faction: FactionId,
  gx: number,
  gy: number,
): boolean {
  if (world.factions.length === 2) {
    const diag = Math.max(1, Math.hypot(world.mapWidth, world.mapHeight));
    const signedDist = (gx * world.mapHeight - gy * world.mapWidth) / diag;
    return faction === 0 ? signedDist > -1.5 : signedDist < 1.5;
  }
  const r = world.treatyZoneRadius + 1.0;
  for (const hf of world.factions) {
    if (hf.eliminated || !isHostile(world, faction, hf.id)) continue;
    if (Math.hypot(gx - hf.baseGx, gy - hf.baseGy) < r) return true;
  }
  return false;
}

function findClosestClosingMeleeThreat(
  world: WorldState,
  u: UnitEntity,
  primaryFoe: UnitEntity,
  dangerRadius: number,
): UnitEntity | null {
  let best: UnitEntity | null = null;
  let bestD = dangerRadius;
  const checkCandidate = (cand: UnitEntity) => {
    const cRange = UNIT_DEFS[cand.type].tiers[0].range;
    if (cRange > 1.65) return;
    const d = Math.hypot(cand.gx - u.gx, cand.gy - u.gy);
    if (d < bestD) {
      bestD = d;
      best = cand;
    }
  };
  checkCandidate(primaryFoe);
  unitSpatialGrid.forEachInRadius(u.gx, u.gy, dangerRadius, (other) => {
    if (isHostile(world, other.faction, u.faction) && other.id !== primaryFoe.id) {
      checkCandidate(other);
    }
  });
  return best;
}

function stepKiteRetreat(
  world: WorldState,
  u: UnitEntity,
  threatGx: number,
  threatGy: number,
  speed: number,
  dt: number,
): boolean {
  const awayX = u.gx - threatGx;
  const awayY = u.gy - threatGy;
  const len = Math.max(0.01, Math.hypot(awayX, awayY));
  const baseAng = Math.atan2(awayY / len, awayX / len);
  const tryAngles = [0, 0.55, -0.55, 1.05, -1.05];
  const stepDist = speed * 0.92 * dt;

  for (const offset of tryAngles) {
    const ang = baseAng + offset;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const nx = Math.max(0.6, Math.min(world.mapWidth - 1.6, u.gx + dx * stepDist));
    const ny = Math.max(0.6, Math.min(world.mapHeight - 1.6, u.gy + dy * stepDist));
    const domain = UNIT_DEFS[u.type].domain;
    if (isTileWalkableForUnit(world, nx, ny, u.faction, domain)) {
      u.gx = nx;
      u.gy = ny;
      const blend = 1 - Math.exp(-12 * dt);
      u.vx += (dx * speed * 0.92 - u.vx) * blend;
      u.vy += (dy * speed * 0.92 - u.vy) * blend;
      const screenDx = u.vx - u.vy;
      const screenDy = (u.vx + u.vy) * 0.5;
      updateUnitFacing(u, screenDx, screenDy, dt, false);
      return true;
    }
  }
  return false;
}

function isTileWalkableForUnit(
  world: WorldState,
  gx: number,
  gy: number,
  faction: FactionId,
  domain: MovementDomain = 'land',
): boolean {
  const tx = Math.floor(gx);
  const ty = Math.floor(gy);
  return !isTileBlockedForDomain(world, tx, ty, faction, domain);
}

function stepUnitDirectlyToward(
  world: WorldState,
  u: UnitEntity,
  goalGx: number,
  goalGy: number,
  baseSpeed: number,
  dt: number,
): void {
  const uDef = UNIT_DEFS[u.type];
  const domain = uDef.domain;
  const dx = goalGx - u.gx;
  const dy = goalGy - u.gy;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return;

  const curElev = getElevationAt(world, u.gx, u.gy);
  const nextElev = getElevationAt(world, goalGx, goalGy);
  const slopeMult =
    domain === 'naval' ? 1.0 : nextElev > curElev ? 0.86 : nextElev < curElev ? 1.1 : 1.0;
  const terrainMult = getTerrainAt(world, u.gx, u.gy).speedMult;
  const targetSpd = baseSpeed * slopeMult * terrainMult;

  const dirX = dx / dist;
  const dirY = dy / dist;
  const blend = 1 - Math.exp(-10 * dt);
  u.vx += (dirX * targetSpd - u.vx) * blend;
  u.vy += (dirY * targetSpd - u.vy) * blend;

  const velMag = Math.hypot(u.vx, u.vy);
  const stepDist = Math.min(dist, velMag * dt);
  const moveDirX = velMag > 0.001 ? u.vx / velMag : dirX;
  const moveDirY = velMag > 0.001 ? u.vy / velMag : dirY;
  const candX = Math.max(0.5, Math.min(world.mapWidth - 1.5, u.gx + moveDirX * stepDist));
  const candY = Math.max(0.5, Math.min(world.mapHeight - 1.5, u.gy + moveDirY * stepDist));

  if (isTileWalkableForUnit(world, candX, candY, u.faction, domain)) {
    u.gx = candX;
    u.gy = candY;
  } else if (isTileWalkableForUnit(world, candX, u.gy, u.faction, domain)) {
    u.gx = candX;
    u.vy *= 0.4;
  } else if (isTileWalkableForUnit(world, u.gx, candY, u.faction, domain)) {
    u.gy = candY;
    u.vx *= 0.4;
  }
  const screenDx = u.vx - u.vy;
  const screenDy = (u.vx + u.vy) * 0.5;
  updateUnitFacing(u, screenDx, screenDy, dt, false);
}

function stepUnitAlongPath(
  world: WorldState,
  u: UnitEntity,
  baseSpeed: number,
  dt: number,
): boolean {
  if (u.path.length === 0) return true;
  const uDef = UNIT_DEFS[u.type];
  const domain = uDef.domain;
  const wp = u.path[0];
  const dx = wp.gx - u.gx;
  const dy = wp.gy - u.gy;
  const dist = Math.hypot(dx, dy);
  const isFinalWp = u.path.length === 1;
  const arriveTol = isFinalWp ? 0.3 : 0.38;
  if (dist < arriveTol) {
    u.path.shift();
    if (u.path.length === 0) {
      return true;
    }
    return false;
  }

  const curElev = getElevationAt(world, u.gx, u.gy);
  const nextElev = getElevationAt(world, wp.gx, wp.gy);
  const slopeMult =
    domain === 'naval' ? 1.0 : nextElev > curElev ? 0.86 : nextElev < curElev ? 1.1 : 1.0;
  const terrainMult = getTerrainAt(world, u.gx, u.gy).speedMult;
  const maxSpd = baseSpeed * slopeMult * terrainMult;

  // Smooth proportional braking deceleration ONLY when nearing final destination of a move order
  const brakeRadius = 0.88;
  const shouldBrake =
    isFinalWp &&
    (u.order.type === 'move' || u.order.type === 'attackMove') &&
    Math.hypot((u.order.gx ?? wp.gx) - wp.gx, (u.order.gy ?? wp.gy) - wp.gy) < 0.6;
  const targetSpd =
    shouldBrake && dist < brakeRadius
      ? maxSpd * Math.max(0.26, dist / brakeRadius)
      : maxSpd;

  let dirX = dx / dist;
  let dirY = dy / dist;

  // Gentle static-obstacle repulsion (buildings, walls, trees, cliffs, water borders — NEVER units)
  const cx = Math.floor(u.gx);
  const cy = Math.floor(u.gy);
  let avoidX = 0;
  let avoidY = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      if (ox === 0 && oy === 0) continue;
      const nx = cx + ox;
      const ny = cy + oy;
      if (nx < 0 || ny < 0 || nx >= world.mapWidth || ny >= world.mapHeight) continue;
      if (isTileBlockedForDomain(world, nx, ny, u.faction, domain)) {
        const obsX = nx + 0.5;
        const obsY = ny + 0.5;
        const rx = u.gx - obsX;
        const ry = u.gy - obsY;
        const rd = Math.hypot(rx, ry);
        if (rd > 0.01 && rd < 0.84) {
          const weight = (0.84 - rd) * 1.35;
          avoidX += (rx / rd) * weight;
          avoidY += (ry / rd) * weight;
        }
      }
    }
  }

  const steerX = dirX + avoidX * 0.58;
  const steerY = dirY + avoidY * 0.58;
  const steerLen = Math.max(0.01, Math.hypot(steerX, steerY));
  dirX = steerX / steerLen;
  dirY = steerY / steerLen;

  // Smooth velocity acceleration & braking ramp (zero jarring velocity teleports)
  const desiredVx = dirX * targetSpd;
  const desiredVy = dirY * targetSpd;
  const curSpd = Math.hypot(u.vx, u.vy);
  const accelRate =
    uDef.category === 'siege'
      ? 7.2
      : uDef.category === 'cavalry' || domain === 'naval'
        ? 9.2
        : 12.5;
  const rate = targetSpd < curSpd ? 14.5 : accelRate;
  const blend = 1 - Math.exp(-rate * dt);
  u.vx += (desiredVx - u.vx) * blend;
  u.vy += (desiredVy - u.vy) * blend;

  const velMag = Math.hypot(u.vx, u.vy);
  const stepDist = Math.min(dist, velMag * dt);
  const moveDirX = velMag > 0.001 ? u.vx / velMag : dirX;
  const moveDirY = velMag > 0.001 ? u.vy / velMag : dirY;
  const candX = Math.max(0.5, Math.min(world.mapWidth - 1.5, u.gx + moveDirX * stepDist));
  const candY = Math.max(0.5, Math.min(world.mapHeight - 1.5, u.gy + moveDirY * stepDist));

  if (isTileWalkableForUnit(world, candX, candY, u.faction, domain)) {
    u.gx = candX;
    u.gy = candY;
  } else if (isTileWalkableForUnit(world, candX, u.gy, u.faction, domain)) {
    u.gx = candX;
    u.vy *= 0.4;
  } else if (isTileWalkableForUnit(world, u.gx, candY, u.faction, domain)) {
    u.gy = candY;
    u.vx *= 0.4;
  }

  // Periodic A* refresh if blocked by a newly built wall or static obstacle — NEVER drops orders!
  u.stuckTimer += dt;
  if (u.stuckTimer >= 0.75) {
    const moved = Math.hypot(u.gx - u.lastCheckGx, u.gy - u.lastCheckGy);
    u.lastCheckGx = u.gx;
    u.lastCheckGy = u.gy;
    u.stuckTimer = 0;
    if (moved < 0.14 && u.path.length > 0 && u.repathTimer <= 0) {
      const finalWp = u.path[u.path.length - 1];
      const nextPath = findPath(world, u.gx, u.gy, finalWp.gx, finalWp.gy, u.faction, domain);
      if (nextPath.length > 0) {
        u.path = nextPath;
      }
      u.repathTimer = 0.45;
    }
  }

  const screenDx = u.vx - u.vy;
  const screenDy = (u.vx + u.vy) * 0.5;
  updateUnitFacing(u, screenDx, screenDy, dt, false);
  return false;
}

/**
 * Firm per-frame solid-obstacle push-out & hard domain boundary enforcer:
 * Guarantees ZERO clipping through Buildings, Walls, Locked/Hostile Gates, Trees, Rocks,
 * Gold/Stone nodes, and guarantees Land units never enter deep/coastal water and Ships never clip onto land!
 */
function resolveSolidObstacles(world: WorldState, u: UnitEntity): void {
  const w = world.mapWidth;
  const h = world.mapHeight;
  const uDef = UNIT_DEFS[u.type];
  const domain = uDef.domain;
  const rad =
    domain === 'naval'
      ? 0.46
      : uDef.category === 'siege'
        ? 0.44
        : uDef.category === 'cavalry'
          ? 0.38
          : 0.32;

  u.gx = Math.max(0.6, Math.min(w - 1.6, u.gx));
  u.gy = Math.max(0.6, Math.min(h - 1.6, u.gy));

  // 1. Exact Solid Building & Gate AABB push-out
  for (let i = 0; i < world.buildings.length; i++) {
    const b = world.buildings[i];
    const bDef = BUILDING_DEFS[b.type];
    if (bDef.isWalkable) continue;
    // Unlocked allied Fortress Gates allow land passage cleanly
    if (bDef.isGate) {
      if (domain === 'land' && b.built && !b.gateLocked && isAllied(world, b.faction, u.faction)) {
        continue;
      }
      if (!b.built && domain === 'land' && isAllied(world, b.faction, u.faction)) {
        // Still solid under construction so units don't walk through scaffolding
      }
    }
    const minX = b.tx;
    const maxX = b.tx + b.size;
    const minY = b.ty;
    const maxY = b.ty + b.size;
    if (u.gx + rad <= minX || u.gx - rad >= maxX || u.gy + rad <= minY || u.gy - rad >= maxY) {
      continue;
    }
    const closestX = Math.max(minX, Math.min(maxX, u.gx));
    const closestY = Math.max(minY, Math.min(maxY, u.gy));
    const dx = u.gx - closestX;
    const dy = u.gy - closestY;
    const d2 = dx * dx + dy * dy;
    if (d2 < rad * rad) {
      if (d2 > 0.00001) {
        const d = Math.sqrt(d2);
        const push = rad - d + 0.015;
        u.gx += (dx / d) * push;
        u.gy += (dy / d) * push;
      } else {
        // Unit center penetrated inside AABB — eject along shortest edge axis!
        const dl = Math.abs(u.gx - minX);
        const dr = Math.abs(maxX - u.gx);
        const dt = Math.abs(u.gy - minY);
        const db = Math.abs(maxY - u.gy);
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) u.gx = minX - rad - 0.02;
        else if (m === dr) u.gx = maxX + rad + 0.02;
        else if (m === dt) u.gy = minY - rad - 0.02;
        else u.gy = maxY + rad + 0.02;
      }
    }
  }

  // 2. O(1) Local 3x3 Solid Resource / Tree / Quarry Push-Out (Land Units)
  if (domain === 'land') {
    const cx = Math.floor(u.gx);
    const cy = Math.floor(u.gy);
    for (let oy = -1; oy <= 1; oy++) {
      const ny = cy + oy;
      if (ny < 0 || ny >= h) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const nx = cx + ox;
        if (nx < 0 || nx >= w) continue;
        const rIdx = solidResourceTileMap[ny * w + nx];
        if (rIdx < 0 || rIdx >= world.resources.length) continue;
        const r = world.resources[rIdx];
        if (r.amount <= 0) continue;
        const obsRad = r.kind === 'tree' ? 0.34 : 0.42;
        const minSep = obsRad + rad;
        const dx = u.gx - r.gx;
        const dy = u.gy - r.gy;
        const d2 = dx * dx + dy * dy;
        if (d2 < minSep * minSep) {
          if (d2 > 0.00001) {
            const d = Math.sqrt(d2);
            const push = minSep - d + 0.01;
            u.gx += (dx / d) * push;
            u.gy += (dy / d) * push;
          } else {
            u.gx += minSep;
          }
        }
      }
    }
  }

  // 3. Hard Domain Boundary Enforcement (Land stays strictly off deep/coastal water; Ships stay strictly off dry land)
  u.gx = Math.max(0.6, Math.min(w - 1.6, u.gx));
  u.gy = Math.max(0.6, Math.min(h - 1.6, u.gy));
  const finalTx = Math.floor(u.gx);
  const finalTy = Math.floor(u.gy);
  const tDef = TERRAIN_DEFS[TERRAIN_BY_CODE[world.terrain[finalTy * w + finalTx]] ?? 'grass'];
  if (!tDef.passableBy[domain]) {
    const safe = findNearestPassableTile(world, u.gx, u.gy, u.faction, domain, 5);
    if (safe) {
      u.gx = safe.gx;
      u.gy = safe.gy;
    }
  }
}

/**
 * Anti-Deadlock Soft Unit Separation + Right-Hand Tangent Slide + Idle Friendly Yielding + Ghost Pass-Through:
 * - Solid static obstacles (buildings, walls, trees, cliffs, water borders) are strictly enforced via `resolveSolidObstacles`.
 * - Dynamic units NEVER hard-lock each other: moving units approaching head-on slide right-hand tangentially (`(-dy, dx)`),
 *   idle friendly units (`currentOrder === 'NONE'`) gently step aside laterally when an actively moving teammate pushes past,
 *   and units with `ghostPassTimer > 0` temporarily bypass unit-to-unit separation to glide through any traffic jam.
 */
function resolveUnitSeparationPasses(world: WorldState, dt: number): void {
  const passes = 2;
  const stepDt = Math.min(0.04, dt);
  for (let pass = 0; pass < passes; pass++) {
    unitSpatialGrid.rebuild(world.units, world.mapWidth, world.mapHeight);
    for (let i = 0; i < world.units.length; i++) {
      const u = world.units[i];
      if (u.dying || u.garrisonedInId) continue;
      if (u.type === 'catapult' && !u.packed) continue;
      // Ghost pass-through failsafe: bypass unit-to-unit forces while keeping static world strictly solid!
      if (u.ghostPassTimer > 0) {
        if (pass === passes - 1) resolveSolidObstacles(world, u);
        continue;
      }

      const uDef = UNIT_DEFS[u.type];
      const uRad =
        uDef.domain === 'naval'
          ? 0.54
          : uDef.category === 'siege'
            ? 0.48
            : uDef.category === 'cavalry'
              ? 0.42
              : 0.34;
      const queryRad = uRad * 2.25;
      const uSpd = Math.hypot(u.vx, u.vy);
      const isIdleFree = u.currentOrder === 'NONE' && u.fsmState === 'IDLE';
      const isBusyStationary = u.fsmState === 'WORK' || u.fsmState === 'ATTACK';
      const isActivelyMoving = u.currentOrder !== 'NONE' && !isBusyStationary;
      let uDirX = 1;
      let uDirY = 0;
      if (uSpd > 0.05) {
        uDirX = u.vx / uSpd;
        uDirY = u.vy / uSpd;
      } else if (u.path.length > 0) {
        const wdx = u.path[0].gx - u.gx;
        const wdy = u.path[0].gy - u.gy;
        const wd = Math.hypot(wdx, wdy);
        if (wd > 0.01) {
          uDirX = wdx / wd;
          uDirY = wdy / wd;
        }
      } else if (u.order.gx !== undefined && u.order.gy !== undefined) {
        const odx = u.order.gx - u.gx;
        const ody = u.order.gy - u.gy;
        const od = Math.hypot(odx, ody);
        if (od > 0.01) {
          uDirX = odx / od;
          uDirY = ody / od;
        }
      }

      let pushX = 0;
      let pushY = 0;
      let yieldedToMovingAlly = false;

      unitSpatialGrid.forEachInRadius(u.gx, u.gy, queryRad, (other) => {
        if (other.id === u.id) return;
        if (other.ghostPassTimer > 0) return;
        const oDef = UNIT_DEFS[other.type];
        if (oDef.domain !== uDef.domain) return;
        const oRad =
          oDef.domain === 'naval'
            ? 0.54
            : oDef.category === 'siege'
              ? 0.48
              : oDef.category === 'cavalry'
                ? 0.42
                : 0.34;
        const minSep = uRad + oRad;
        const dx = u.gx - other.gx;
        const dy = u.gy - other.gy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minSep * minSep) return;

        let nx = 1;
        let ny = 0;
        let overlap = minSep;
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          nx = dx / d;
          ny = dy / d;
          overlap = minSep - d;
        } else {
          const ang = (i * 2.39996) % (Math.PI * 2);
          nx = Math.cos(ang);
          ny = Math.sin(ang);
        }

        const oSpd = Math.hypot(other.vx, other.vy);
        const otherBusy = other.fsmState === 'WORK' || other.fsmState === 'ATTACK';
        const otherActivelyMoving = other.currentOrder !== 'NONE' && !otherBusy;
        const otherStationary = !otherActivelyMoving;

        // 1. Both stationary (idle, working, or attacking): calm deadband -> zero fidgeting!
        if (!isActivelyMoving && otherStationary) {
          const deadband = minSep * 0.24;
          if (overlap <= deadband) return;
          const damped = (overlap - deadband) * 1.35;
          pushX += nx * damped;
          pushY += ny * damped;
          return;
        }

        // 2. IDLE FRIENDLY YIELDING: idle unit with currentOrder === 'NONE' gently steps aside laterally
        //    so an actively moving teammate (knight, siege, settler) glides past effortlessly!
        //    (Hold Position units NEVER move off their exact tile!)
        if (isIdleFree && u.stance !== 'hold' && otherActivelyMoving && other.faction === u.faction) {
          let oDirX = -nx;
          let oDirY = -ny;
          if (oSpd > 0.05) {
            oDirX = other.vx / oSpd;
            oDirY = other.vy / oSpd;
          } else if (other.path.length > 0) {
            const owdx = other.path[0].gx - other.gx;
            const owdy = other.path[0].gy - other.gy;
            const owd = Math.hypot(owdx, owdy);
            if (owd > 0.01) {
              oDirX = owdx / owd;
              oDirY = owdy / owd;
            }
          }
          // Perpendicular axis to incoming mover's travel direction
          const rightX = -oDirY;
          const rightY = oDirX;
          const sideDot = nx * rightX + ny * rightY;
          const sideSign = sideDot >= 0 ? 1 : -1;
          pushX += (rightX * sideSign * 3.8 + nx * 1.35) * overlap;
          pushY += (rightY * sideSign * 3.8 + ny * 1.35) * overlap;
          yieldedToMovingAlly = true;
          return;
        }

        // 3. Actively working/attacking unit stays planted while movers route around it
        if (isBusyStationary && otherActivelyMoving) {
          const strength = overlap * 0.55;
          pushX += nx * strength;
          pushY += ny * strength;
          return;
        }

        // 4. Actively moving unit vs another unit: soft separation + right-hand perpendicular tangent slide!
        const radialWeight =
          other.faction === u.faction && other.currentOrder === 'NONE' ? 0.55 : 1.0;
        const strength = overlap * 2.9 * radialWeight;
        pushX += nx * strength;
        pushY += ny * strength;

        if (isActivelyMoving) {
          const oDirX = oSpd > 0.05 ? other.vx / oSpd : 0;
          const oDirY = oSpd > 0.05 ? other.vy / oSpd : 0;
          const velDot = oSpd > 0.05 ? uDirX * oDirX + uDirY * oDirY : 0;
          // Heading directly toward `other` (since nx,ny points from other -> u, -nx,-ny points u -> other)
          const headingIntoOther = uDirX * -nx + uDirY * -ny;
          if (velDot < -0.2 || headingIntoOther > 0.25) {
            // Right-hand perpendicular tangent slide: (-uDirY, uDirX) normalized
            const slideMag = overlap * (velDot < -0.2 ? 3.2 : 2.35);
            pushX += -uDirY * slideMag;
            pushY += uDirX * slideMag;
          }
        }
      });

      if (pushX !== 0 || pushY !== 0) {
        const mag = Math.hypot(pushX, pushY);
        const maxStep = yieldedToMovingAlly
          ? 0.16
          : isIdleFree || isBusyStationary
            ? 0.08
            : 0.22;
        const scale = Math.min(1, maxStep / Math.max(0.0001, mag * stepDt));
        const dxStep = pushX * stepDt * scale;
        const dyStep = pushY * stepDt * scale;
        const nx = Math.max(0.6, Math.min(world.mapWidth - 1.6, u.gx + dxStep));
        const ny = Math.max(0.6, Math.min(world.mapHeight - 1.6, u.gy + dyStep));
        if (isTileWalkableForUnit(world, nx, ny, u.faction, uDef.domain)) {
          u.gx = nx;
          u.gy = ny;
        } else if (isTileWalkableForUnit(world, nx, u.gy, u.faction, uDef.domain)) {
          u.gx = nx;
        } else if (isTileWalkableForUnit(world, u.gx, ny, u.faction, uDef.domain)) {
          u.gy = ny;
        }
        resolveSolidObstacles(world, u);
      }
    }
  }
}

function findNearestDropOff(
  world: WorldState,
  faction: FactionId,
  gx: number,
  gy: number,
  res: ResourceType,
  fromShoreFish = false,
  isSkiff = false,
): BuildingEntity | null {
  let best: BuildingEntity | null = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    if (!isValidDropOffBuilding(b, faction, res, fromShoreFish, isSkiff)) continue;
    const d = distToBuildingEdge(gx, gy, b);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function sendSettlerToDropOff(world: WorldState, u: UnitEntity): void {
  if (!u.carryType || u.carryAmount <= 0) {
    u.order = {type: 'idle'};
    u.currentOrder = 'NONE';
    u.path = [];
    return;
  }
  const isSkiff = u.type === 'fishingSkiff';
  const drop = findNearestDropOff(
    world,
    u.faction,
    u.gx,
    u.gy,
    u.carryType,
    Boolean(u.carryFromFish),
    isSkiff,
  );
  if (drop) {
    const cx = drop.tx + drop.size * 0.5;
    const cy = drop.ty + drop.size * 0.5;
    u.order = {type: 'returnResource', targetId: drop.id, gx: cx, gy: cy};
    u.currentOrder = 'GATHER';
    const dest = isSkiff
      ? findNearestPassableTile(world, cx, cy, u.faction, 'naval', 4) ?? {gx: cx, gy: cy}
      : findOpenPerimeterApproachPoint(world, u, cx, cy, drop.size * 0.5 + 0.62, 'land') ?? {gx: cx, gy: cy};
    u.path = findPath(world, u.gx, u.gy, dest.gx, dest.gy, u.faction, UNIT_DEFS[u.type].domain);
  } else {
    u.order = {type: 'idle'};
    u.currentOrder = 'NONE';
    u.path = [];
  }
}

function findNearestFish(
  world: WorldState,
  gx: number,
  gy: number,
  maxRadius = 34,
): ResourceNode | null {
  let best: ResourceNode | null = null;
  let bestD = maxRadius;
  for (const r of world.resources) {
    if (r.amount <= 0) continue;
    if (r.kind !== 'shoreFish' && r.kind !== 'deepFish') continue;
    const d = Math.hypot(r.gx - gx, r.gy - gy);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

export function findNearestResource(
  world: WorldState,
  gx: number,
  gy: number,
  resourceType?: ResourceType,
  preferredKind?: ResourceNode['kind'],
  maxRadius = 28,
): ResourceNode | null {
  let bestSameKind: ResourceNode | null = null;
  let bestSameKindD = maxRadius;
  let bestAny: ResourceNode | null = null;
  let bestAnyD = maxRadius;
  for (const r of world.resources) {
    if (r.amount <= 0) continue;
    if (r.kind === 'deepFish') continue;
    if (resourceType && r.resourceType !== resourceType) continue;
    const d = Math.hypot(r.gx - gx, r.gy - gy);
    if (preferredKind && r.kind === preferredKind && d < bestSameKindD) {
      bestSameKindD = d;
      bestSameKind = r;
    }
    if (d < bestAnyD) {
      bestAnyD = d;
      bestAny = r;
    }
  }
  return bestSameKind ?? bestAny;
}

function findNearestWildlife(
  world: WorldState,
  gx: number,
  gy: number,
  faction: FactionId,
  maxRadius = 28,
): WildlifeEntity | null {
  let best: WildlifeEntity | null = null;
  let bestScore = Infinity;
  for (const w of world.wildlife) {
    if (w.foodAmount <= 0) continue;
    const d = Math.hypot(w.gx - gx, w.gy - gy);
    if (d > maxRadius) continue;
    // Prefer already-harvested carcasses or owned Rams nearby
    const bonus = (!w.alive ? -4 : 0) + (w.ownerFaction === faction ? -2 : 0);
    if (d + bonus < bestScore) {
      bestScore = d + bonus;
      best = w;
    }
  }
  return best;
}

function retargetDepletedSettler(world: WorldState, u: UnitEntity): void {
  if (u.type === 'fishingSkiff') {
    const nextFish = findNearestFish(world, u.gx, u.gy, 18);
    if (nextFish) {
      u.order = {type: 'gatherNode', targetId: nextFish.id, gx: nextFish.gx, gy: nextFish.gy};
      u.currentOrder = 'GATHER';
      u.lastGatherTargetId = nextFish.id;
      u.lastGatherKind = 'node';
      u.lastGatherResourceType = 'food';
      u.lastGatherNodeKind = nextFish.kind;
      u.path = findPath(world, u.gx, u.gy, nextFish.gx, nextFish.gy, u.faction, 'naval');
      return;
    }
    const nextWeir = world.buildings.find(
      (b) =>
        b.faction === u.faction &&
        b.type === 'fishWeir' &&
        b.built &&
        (b.foodLeft ?? 0) > 0 &&
        Math.hypot(b.tx + 0.5 - u.gx, b.ty + 0.5 - u.gy) <= 18,
    );
    if (nextWeir) {
      u.order = {type: 'gatherFishWeir', targetId: nextWeir.id, gx: nextWeir.tx + 0.5, gy: nextWeir.ty + 0.5};
      u.currentOrder = 'GATHER';
      u.lastGatherTargetId = nextWeir.id;
      u.lastGatherKind = 'fishWeir';
      u.lastGatherResourceType = 'food';
      u.path = findPath(world, u.gx, u.gy, nextWeir.tx + 0.5, nextWeir.ty + 0.5, u.faction, 'naval');
      return;
    }
    u.lastGatherTargetId = null;
    if (u.carryAmount > 0) {
      sendSettlerToDropOff(world, u);
    } else {
      u.order = {type: 'idle'};
      u.currentOrder = 'NONE';
      u.path = [];
    }
    return;
  }

  // Strictly scan within 5 tiles for the nearest EXISTING resource node of the EXACT same resource type!
  const DEPLETION_SCAN_RADIUS = 5.0;
  const resType = u.lastGatherResourceType ?? u.carryType ?? undefined;

  if (u.lastGatherKind === 'wildlife') {
    const nextWild = findNearestWildlife(world, u.gx, u.gy, u.faction, DEPLETION_SCAN_RADIUS);
    if (nextWild) {
      u.order = {type: 'gatherWildlife', targetId: nextWild.id, gx: nextWild.gx, gy: nextWild.gy};
      u.currentOrder = 'GATHER';
      u.lastGatherTargetId = nextWild.id;
      u.lastGatherKind = 'wildlife';
      u.lastGatherResourceType = 'food';
      u.path = findPath(world, u.gx, u.gy, nextWild.gx, nextWild.gy, u.faction, 'land');
      return;
    }
    const nextBerry = findNearestResource(world, u.gx, u.gy, 'food', 'berry', DEPLETION_SCAN_RADIUS);
    if (nextBerry) {
      u.order = {type: 'gatherNode', targetId: nextBerry.id, gx: nextBerry.gx, gy: nextBerry.gy};
      u.currentOrder = 'GATHER';
      u.lastGatherTargetId = nextBerry.id;
      u.lastGatherKind = 'node';
      u.lastGatherResourceType = 'food';
      u.lastGatherNodeKind = nextBerry.kind;
      const peri =
        findOpenPerimeterApproachPoint(world, u, nextBerry.gx, nextBerry.gy, getResourceObstacleRadius(nextBerry.kind) + 0.55, 'land') ??
        {gx: nextBerry.gx, gy: nextBerry.gy};
      u.path = findPath(world, u.gx, u.gy, peri.gx, peri.gy, u.faction, 'land');
      return;
    }
  } else if (resType) {
    const nextNode = findNearestResource(
      world,
      u.gx,
      u.gy,
      resType,
      u.lastGatherNodeKind ?? undefined,
      DEPLETION_SCAN_RADIUS,
    );
    if (nextNode) {
      u.order = {type: 'gatherNode', targetId: nextNode.id, gx: nextNode.gx, gy: nextNode.gy};
      u.currentOrder = 'GATHER';
      u.lastGatherTargetId = nextNode.id;
      u.lastGatherKind = 'node';
      u.lastGatherResourceType = nextNode.resourceType;
      u.lastGatherNodeKind = nextNode.kind;
      const dest =
        nextNode.kind === 'shoreFish'
          ? findNearestPassableTile(world, nextNode.gx, nextNode.gy, u.faction, 'land', 3) ?? {gx: nextNode.gx, gy: nextNode.gy}
          : findOpenPerimeterApproachPoint(world, u, nextNode.gx, nextNode.gy, getResourceObstacleRadius(nextNode.kind) + 0.55, 'land') ??
            {gx: nextNode.gx, gy: nextNode.gy};
      u.path = findPath(world, u.gx, u.gy, dest.gx, dest.gy, u.faction, 'land');
      return;
    }
    if (resType === 'food') {
      const nextWild = findNearestWildlife(world, u.gx, u.gy, u.faction, DEPLETION_SCAN_RADIUS);
      if (nextWild) {
        u.order = {type: 'gatherWildlife', targetId: nextWild.id, gx: nextWild.gx, gy: nextWild.gy};
        u.currentOrder = 'GATHER';
        u.lastGatherTargetId = nextWild.id;
        u.lastGatherKind = 'wildlife';
        u.path = findPath(world, u.gx, u.gy, nextWild.gx, nextWild.gy, u.faction, 'land');
        return;
      }
      const nextCrop = world.buildings.find(
        (b) =>
          b.faction === u.faction &&
          b.type === 'cropland' &&
          b.built &&
          (b.foodLeft ?? 0) > 0 &&
          Math.hypot(b.tx + b.size * 0.5 - u.gx, b.ty + b.size * 0.5 - u.gy) <= DEPLETION_SCAN_RADIUS,
      );
      if (nextCrop) {
        const ncx = nextCrop.tx + nextCrop.size * 0.5;
        const ncy = nextCrop.ty + nextCrop.size * 0.5;
        u.order = {type: 'gatherCropland', targetId: nextCrop.id, gx: ncx, gy: ncy};
        u.currentOrder = 'GATHER';
        u.lastGatherTargetId = nextCrop.id;
        u.lastGatherKind = 'cropland';
        u.path = findPath(world, u.gx, u.gy, ncx, ncy, u.faction, 'land');
        return;
      }
    }
  }

  // None exists within 5 tiles -> first drop off any carried resources at a valid drop-off, then settle cleanly into IDLE!
  u.lastGatherTargetId = null;
  if (u.carryAmount > 0 && u.carryType) {
    sendSettlerToDropOff(world, u);
  } else {
    u.order = {type: 'idle'};
    u.currentOrder = 'NONE';
    u.path = [];
  }
}

function findNearestEnemy(
  world: WorldState,
  faction: FactionId,
  gx: number,
  gy: number,
  radius: number,
  attackerDomain: MovementDomain = 'land',
  attackerRange = 2.0,
): {kind: 'unit' | 'building'; id: string; dist: number} | null {
  let bestUnitId: string | null = null;
  let bestUnitDist = radius + 0.001;
  const isLandMelee = attackerDomain === 'land' && attackerRange <= 1.65;
  const isNavalMelee = attackerDomain === 'naval' && attackerRange <= 1.65;
  unitSpatialGrid.forEachInRadius(gx, gy, radius, (u) => {
    if (isHostile(world, u.faction, faction)) {
      const uTerrain = getTerrainAt(world, u.gx, u.gy);
      if (isLandMelee && !uTerrain.passableBy.land) return;
      if (isNavalMelee && !uTerrain.passableBy.naval) {
        if (!findNearestPassableTile(world, u.gx, u.gy, faction, 'naval', 1)) return;
      }
      const d = Math.hypot(u.gx - gx, u.gy - gy);
      if (d < bestUnitDist) {
        bestUnitDist = d;
        bestUnitId = u.id;
      }
    }
  });
  if (bestUnitId) return {kind: 'unit', id: bestUnitId, dist: bestUnitDist};

  let bestBld: {id: string; dist: number} | null = null;
  for (const b of world.buildings) {
    if (isHostile(world, b.faction, faction)) {
      const bx = b.tx + b.size * 0.5;
      const by = b.ty + b.size * 0.5;
      if (isLandMelee && b.type === 'fishWeir') continue;
      const d = Math.hypot(bx - gx, by - gy) - b.size * 0.4;
      if (d <= radius && (!bestBld || d < bestBld.dist)) {
        bestBld = {id: b.id, dist: d};
      }
    }
  }
  if (bestBld) return {kind: 'building', ...bestBld};
  return null;
}

// ============================================================================
// COMBAT, PROJECTILES & ARMOR FORMULA
// ============================================================================

/**
 * High-Ground Elevation Combat Modifier:
 * Fighting/firing downhill deals +25% bonus damage; attacking uphill deals -15% damage (min 1).
 */
function applyElevationDamageModifier(
  rawDamage: number,
  attackerElev?: number,
  targetElev?: number,
): number {
  if (attackerElev === undefined || targetElev === undefined) {
    return Math.max(1, rawDamage);
  }
  if (attackerElev > targetElev) {
    return Math.max(1, Math.round(rawDamage * 1.25));
  }
  if (attackerElev < targetElev) {
    return Math.max(1, Math.round(rawDamage * 0.85));
  }
  return Math.max(1, rawDamage);
}

function computeUnitDamage(
  world: WorldState,
  attack: number,
  damageType: 'melee' | 'pierce' | 'siege',
  target: UnitEntity,
  bonuses: {
    bonusVsCavalry?: number;
    bonusVsRanged?: number;
    bonusVsInfantry?: number;
    bonusVsSiege?: number;
    bonusVsSupport?: number;
    bonusVsShips?: number;
    bonusVsCutters?: number;
  },
  attackerElev?: number,
): number {
  const tDef = UNIT_DEFS[target.type];
  const tStats = getEffectiveUnitStats(world, target.faction, target.type);
  const armor = damageType === 'pierce' ? tStats.pierceArmor : tStats.meleeArmor;
  let bonus = 0;
  if (tDef.category === 'cavalry') {
    const rawCavBonus = bonuses.bonusVsCavalry ?? 0;
    const resist = tStats.antiCavalryResist ?? 0;
    bonus += Math.round(rawCavBonus * (1 - resist));
  }
  if (
    tDef.category === 'ranged' ||
    target.type === 'steppeHorsebow' ||
    target.type === 'mountedArcher'
  ) {
    bonus += bonuses.bonusVsRanged ?? 0;
  }
  if (tDef.category === 'infantry') {
    bonus += bonuses.bonusVsInfantry ?? 0;
  }
  if (tDef.category === 'siege') bonus += bonuses.bonusVsSiege ?? 0;
  if (tDef.category === 'support') bonus += bonuses.bonusVsSupport ?? 0;
  if (tDef.domain === 'naval') bonus += bonuses.bonusVsShips ?? 0;
  if (target.type === 'warCutter' || target.type === 'dragonship') {
    bonus += bonuses.bonusVsCutters ?? 0;
  }
  const baseDmg = Math.max(1, attack - armor) + bonus;
  const targetElev = getElevationAt(world, target.gx, target.gy);
  return applyElevationDamageModifier(baseDmg, attackerElev, targetElev);
}

function triggerSovereignUnderAttackAlert(
  world: WorldState,
  gx: number,
  gy: number,
  inShelter: boolean,
): void {
  if (world.sovereignWarningCooldown <= 0) {
    world.sovereignWarningCooldown = 5.5;
    world.minimapPings.push({gx, gy, color: '#FDE047', timer: 0, maxTimer: 4.5});
    world.minimapPings.push({gx, gy, color: '#EF4444', timer: 0.2, maxTimer: 4.5});
    gameAudio.playSovereignHorn();
    addBanner(
      world,
      inShelter
        ? 'SOVEREIGN ALERT: The stronghold sheltering your High Sovereign is under attack!'
        : 'SOVEREIGN ALERT: Your High Sovereign is under attack!',
      '#FDE047',
    );
  }
}

function triggerPlayerUnderAttackAlert(world: WorldState, gx: number, gy: number): void {
  if (world.raidWarningCooldown <= 0) {
    world.raidWarningCooldown = 9.0;
    world.minimapPings.push({gx, gy, color: '#EF4444', timer: 0, maxTimer: 3.5});
    gameAudio.playWarHorn();
    addBanner(world, 'Your forces are under attack!', '#F87171');
  }
}

function performAttackOnUnit(
  world: WorldState,
  attacker: UnitEntity,
  target: UnitEntity,
  stats: UnitTierStats,
): void {
  if (attacker.type === 'powderSkiff' || attacker.type === 'powderSapper') {
    detonatePowderUnit(world, attacker);
    return;
  }
  const def = UNIT_DEFS[attacker.type];
  const f = getFaction(world, attacker.faction) ?? world.factions[0];
  if (stats.range > 1.6) {
    const lead = f.techs.leadTargetSight ? 0.35 : 0;
    const tgx = target.gx + target.vx * lead;
    const tgy = target.gy + target.vy * lead;
    const projKind: Projectile['kind'] =
      attacker.type === 'clockworkRoadster'
        ? 'tracerBolt'
        : attacker.type === 'flameBarge'
        ? 'flame'
        : attacker.type === 'matchlockMarksman'
          ? 'musketShot'
          : attacker.type === 'bombardCaravel' || attacker.type === 'fieldBombard'
            ? 'cannonball'
            : attacker.type === 'hatchetWarden'
              ? 'hatchet'
              : attacker.type === 'javelineer'
                ? 'javelin'
                : attacker.type === 'boltThrower'
                  ? 'bolt'
                  : attacker.type === 'stoneHurler'
                    ? 'boulder'
                    : attacker.type === 'catapult'
                      ? 'catapultBoulder'
                      : 'arrow';
    const projDmgType: 'melee' | 'pierce' | 'siege' =
      def.damageType === 'melee'
        ? 'melee'
        : def.damageType === 'siege'
          ? 'siege'
          : 'pierce';
    const effSplash = stats.splashRadius ?? def.splashRadius;
    if (projKind === 'cannonball' || projKind === 'musketShot' || projKind === 'tracerBolt') {
      const mDir = attacker.facingRight ? 0.35 : -0.35;
      const smokeCol = projKind === 'musketShot' ? '#F8FAFC' : '#CBD5E1';
      const smokeCnt = projKind === 'cannonball' || projKind === 'musketShot' ? 5 : 2;
      spawnVfx(world, attacker.gx + mDir * 0.4, attacker.gy - mDir * 0.4, 'smoke', smokeCol, smokeCnt);
      spawnVfx(
        world,
        attacker.gx + mDir * 0.4,
        attacker.gy - mDir * 0.4,
        'flame',
        projKind === 'musketShot' ? '#F59E0B' : '#FDE047',
        projKind === 'cannonball' || projKind === 'musketShot' ? 3 : 2,
      );
      if (isTileVisibleToPlayer(world, attacker.gx, attacker.gy)) {
        if (projKind === 'cannonball') gameAudio.playCannonBoom();
        else if (projKind !== 'tracerBolt' || Math.random() < 0.5) gameAudio.playGunshotBlast();
      }
    } else if (
      (projKind === 'arrow' || projKind === 'javelin' || projKind === 'bolt') &&
      isTileVisibleToPlayer(world, attacker.gx, attacker.gy) &&
      Math.random() < 0.35
    ) {
      gameAudio.playBowTwang();
    }
    const volleyCount =
      attacker.type === 'clockworkRoadster'
        ? 2
        : attacker.type === 'dragonship'
        ? 4
        : attacker.type === 'warCutter'
          ? 1 + getUnitTierIndex(f, 'warCutter')
          : 1;
    for (let v = 0; v < volleyCount; v++) {
      const spreadX = v === 0 ? 0 : (simRandom(world) - 0.5) * 0.45;
      const spreadY = v === 0 ? 0 : (simRandom(world) - 0.5) * 0.45;
      spawnProjectile(world, {
        faction: attacker.faction,
        kind: projKind,
        gx: attacker.gx,
        gy: attacker.gy,
        targetGx: tgx + spreadX,
        targetGy: tgy + spreadY,
        targetId: target.id,
        targetKind: 'unit',
        attackerElev: getElevationAt(world, attacker.gx, attacker.gy),
        damage: v === 0 ? stats.attack : Math.max(2, Math.round(stats.attack * 0.35)),
        damageType: projDmgType,
        bonusVsCavalry: v === 0 ? stats.bonusVsCavalry : 0,
        bonusVsRanged: v === 0 ? stats.bonusVsRanged : 0,
        bonusVsInfantry: v === 0 ? stats.bonusVsInfantry : 0,
        bonusVsBuildings: v === 0 ? stats.bonusVsBuildings : 0,
        bonusVsSiege: v === 0 ? stats.bonusVsSiege : 0,
        bonusVsSupport: v === 0 ? stats.bonusVsSupport : 0,
        bonusVsShips: v === 0 ? stats.bonusVsShips : 1,
        bonusVsCutters: v === 0 ? stats.bonusVsCutters : 0,
        splashRadius: effSplash,
        clearsTrees: stats.clearsTrees,
        linePierce: def.linePierce,
        speed:
          projKind === 'tracerBolt'
            ? 24.0
            : projKind === 'musketShot'
            ? 19.5
            : projKind === 'catapultBoulder'
              ? 7.2
              : projKind === 'cannonball'
                ? attacker.type === 'fieldBombard'
                  ? 11.2
                  : 8.8
                : projKind === 'boulder'
                  ? 8.2
                  : projKind === 'flame'
                    ? 11.5
                    : projKind === 'hatchet'
                      ? 10.5
                      : 13.5,
        arcHeight:
          projKind === 'tracerBolt'
            ? 3
            : projKind === 'musketShot'
            ? 5
            : projKind === 'catapultBoulder'
              ? 112
              : projKind === 'cannonball'
                ? attacker.type === 'fieldBombard'
                  ? 44
                  : 104
                : projKind === 'boulder'
                  ? 64
                  : projKind === 'flame'
                    ? 6
                    : projKind === 'bolt'
                      ? 10
                      : projKind === 'javelin'
                        ? 38
                        : projKind === 'hatchet'
                          ? 34
                          : 34,
      });
    }
  } else {
    const attackerElev = getElevationAt(world, attacker.gx, attacker.gy);
    const dmg = computeUnitDamage(
      world,
      stats.attack,
      def.damageType === 'siege' ? 'siege' : 'melee',
      target,
      stats,
      attackerElev,
    );
    applyDamageToUnit(world, target, dmg, attacker.faction);
    spawnVfx(world, target.gx, target.gy, 'spark', '#FDE68A', 3);

    // Imperial Cuirassier & War Tusker / Ironclad Tusker / Royal Tusker melee trample splash damage
    const trampleR = stats.splashRadius ?? def.splashRadius;
    if (
      (attacker.type === 'imperialCuirassier' ||
        attacker.type === 'warTusker' ||
        attacker.type === 'royalTusker') &&
      trampleR
    ) {
      spawnVfx(
        world,
        target.gx,
        target.gy,
        'ring',
        attacker.type === 'imperialCuirassier' ? '#C084FC' : '#F59E0B',
        1,
      );
      unitSpatialGrid.forEachInRadius(target.gx, target.gy, trampleR, (other) => {
        if (other.id !== target.id && isHostile(world, other.faction, attacker.faction)) {
          const trampleDmg = Math.max(
            2,
            Math.round(computeUnitDamage(world, stats.attack, 'melee', other, stats, attackerElev) * 0.5),
          );
          applyDamageToUnit(world, other, trampleDmg, attacker.faction);
          spawnVfx(world, other.gx, other.gy, 'chip', '#D6D3D1', 2);
        }
      });
    }

    if (isTileVisibleToPlayer(world, target.gx, target.gy) && Math.random() < 0.45) {
      if (attacker.type === 'warTusker' || attacker.type === 'royalTusker') {
        gameAudio.playJumpLandingThud();
      } else {
        gameAudio.playSwordClash();
      }
    }
  }
}

function performAttackOnBuilding(
  world: WorldState,
  attacker: UnitEntity,
  b: BuildingEntity,
  stats: UnitTierStats,
): void {
  if (attacker.type === 'powderSkiff' || attacker.type === 'powderSapper') {
    detonatePowderUnit(world, attacker);
    return;
  }
  const def = UNIT_DEFS[attacker.type];
  const f = getFaction(world, attacker.faction) ?? world.factions[0];
  const cx = b.tx + b.size * 0.5;
  const cy = b.ty + b.size * 0.5;
  if (stats.range > 1.6) {
    const projKind: Projectile['kind'] =
      attacker.type === 'clockworkRoadster'
        ? 'tracerBolt'
        : attacker.type === 'flameBarge'
        ? 'flame'
        : attacker.type === 'matchlockMarksman'
          ? 'musketShot'
          : attacker.type === 'bombardCaravel' || attacker.type === 'fieldBombard'
            ? 'cannonball'
            : attacker.type === 'hatchetWarden'
              ? 'hatchet'
              : attacker.type === 'javelineer'
                ? 'javelin'
                : attacker.type === 'boltThrower'
                  ? 'bolt'
                  : attacker.type === 'stoneHurler'
                    ? 'boulder'
                    : attacker.type === 'catapult'
                      ? 'catapultBoulder'
                      : 'arrow';
    const projDmgType: 'melee' | 'pierce' | 'siege' =
      def.damageType === 'melee'
        ? 'melee'
        : def.damageType === 'siege'
          ? 'siege'
          : 'pierce';
    const effSplash = stats.splashRadius ?? def.splashRadius;
    if (projKind === 'cannonball' || projKind === 'musketShot' || projKind === 'tracerBolt') {
      const mDir = attacker.facingRight ? 0.35 : -0.35;
      const smokeCol = projKind === 'musketShot' ? '#F8FAFC' : '#CBD5E1';
      const smokeCnt = projKind === 'cannonball' || projKind === 'musketShot' ? 5 : 2;
      spawnVfx(world, attacker.gx + mDir * 0.4, attacker.gy - mDir * 0.4, 'smoke', smokeCol, smokeCnt);
      spawnVfx(
        world,
        attacker.gx + mDir * 0.4,
        attacker.gy - mDir * 0.4,
        'flame',
        projKind === 'musketShot' ? '#F59E0B' : '#FDE047',
        projKind === 'cannonball' || projKind === 'musketShot' ? 3 : 2,
      );
      if (isTileVisibleToPlayer(world, attacker.gx, attacker.gy)) {
        if (projKind === 'cannonball') gameAudio.playCannonBoom();
        else if (projKind !== 'tracerBolt' || Math.random() < 0.5) gameAudio.playGunshotBlast();
      }
    } else if (
      (projKind === 'arrow' || projKind === 'javelin' || projKind === 'bolt') &&
      isTileVisibleToPlayer(world, attacker.gx, attacker.gy) &&
      Math.random() < 0.35
    ) {
      gameAudio.playBowTwang();
    }
    const volleyCount =
      attacker.type === 'clockworkRoadster'
        ? 2
        : attacker.type === 'dragonship'
        ? 4
        : attacker.type === 'warCutter'
          ? 1 + getUnitTierIndex(f, 'warCutter')
          : 1;
    for (let v = 0; v < volleyCount; v++) {
      spawnProjectile(world, {
        faction: attacker.faction,
        kind: projKind,
        gx: attacker.gx,
        gy: attacker.gy,
        targetGx: cx + (v === 0 ? 0 : (simRandom(world) - 0.5) * 0.5),
        targetGy: cy + (v === 0 ? 0 : (simRandom(world) - 0.5) * 0.5),
        targetId: b.id,
        targetKind: 'building',
        attackerElev: getElevationAt(world, attacker.gx, attacker.gy),
        damage: v === 0 ? stats.attack : Math.max(2, Math.round(stats.attack * 0.35)),
        damageType: projDmgType,
        bonusVsBuildings: v === 0 ? stats.bonusVsBuildings : 0,
        splashRadius: effSplash,
        clearsTrees: stats.clearsTrees,
        speed:
          projKind === 'tracerBolt'
            ? 24.0
            : projKind === 'musketShot'
            ? 19.5
            : projKind === 'catapultBoulder'
              ? 7.2
              : projKind === 'cannonball'
                ? attacker.type === 'fieldBombard'
                  ? 11.2
                  : 8.8
                : projKind === 'boulder'
                  ? 8.2
                  : projKind === 'flame'
                    ? 11.5
                    : projKind === 'hatchet'
                      ? 10.5
                      : 13.5,
        arcHeight:
          projKind === 'tracerBolt'
            ? 3
            : projKind === 'musketShot'
            ? 5
            : projKind === 'catapultBoulder'
              ? 116
              : projKind === 'cannonball'
                ? attacker.type === 'fieldBombard'
                  ? 48
                  : 108
                : projKind === 'boulder'
                  ? 66
                  : projKind === 'flame'
                    ? 6
                    : projKind === 'bolt'
                      ? 10
                      : 34,
      });
    }
  } else {
    const ramExtra =
      attacker.type === 'ironcladRam' ? attacker.garrisonedUnitIds.length * 14 : 0;
    const rawDmg = Math.max(1, stats.attack - 2) + (stats.bonusVsBuildings ?? 0) + ramExtra;
    const dmg = applyElevationDamageModifier(
      rawDmg,
      getElevationAt(world, attacker.gx, attacker.gy),
      getElevationAt(world, cx, cy),
    );
    applyDamageToBuilding(world, b, dmg, attacker.faction);
    spawnVfx(world, cx, cy, 'chip', '#CBD5E1', 4);
    if (isTileVisibleToPlayer(world, cx, cy) && Math.random() < 0.55) {
      gameAudio.playMeleePunch();
    }
  }
}

function applyDamageToUnit(
  world: WorldState,
  target: UnitEntity,
  dmg: number,
  attackerFaction: FactionId,
): void {
  if (target.dying) return;
  if (!isHostile(world, target.faction, attackerFaction)) return; // Hard zero-friendly-fire guard!
  target.hp -= dmg;
  target.hitFlashTimer = 0.16;

  const tf = getFaction(world, target.faction);
  if (tf && target.type === 'highSovereign') {
    tf.aiUnderAttackTimer = 14;
    tf.aiUnderAttackGx = target.gx;
    tf.aiUnderAttackGy = target.gy;
  }

  if (target.faction === getLocalFactionId(world)) {
    const carriesSovereign =
      target.type === 'transportBarge' &&
      target.garrisonedUnitIds.some((id) =>
        world.units.some((x) => x.id === id && x.type === 'highSovereign'),
      );
    if (target.type === 'highSovereign') {
      triggerSovereignUnderAttackAlert(world, target.gx, target.gy, false);
    } else if (carriesSovereign) {
      triggerSovereignUnderAttackAlert(world, target.gx, target.gy, true);
    } else {
      triggerPlayerUnderAttackAlert(world, target.gx, target.gy);
    }
  }
  if (target.hp <= 0) {
    const killer = getFaction(world, attackerFaction);
    if (killer) {
      killer.unitsKilled++;
      if (UNIT_DEFS[target.type].domain === 'naval') {
        killer.shipsSunk++;
      }
    }
  } else if (
    target.stance !== 'noAttack' &&
    target.order.type === 'idle' &&
    target.type !== 'settler' &&
    target.type !== 'lorekeeper' &&
    !UNIT_DEFS[target.type].isNavalCivilian &&
    !UNIT_DEFS[target.type].isLandCivilian
  ) {
    const tDef = UNIT_DEFS[target.type];
    const tStats = getEffectiveUnitStats(world, target.faction, target.type);
    const retaliateRadius =
      target.stance === 'hold'
        ? tStats.range
        : target.stance === 'defensive'
          ? Math.min(6.0, Math.max(tStats.range + 1.5, 5.5))
          : 8.5;
    const nearFoe = findNearestEnemy(
      world,
      target.faction,
      target.gx,
      target.gy,
      retaliateRadius,
      tDef.domain,
      tStats.range,
    );
    if (nearFoe && nearFoe.kind === 'unit') {
      target.order = {type: 'attackUnit', targetId: nearFoe.id};
      target.currentOrder = 'ATTACK';
    }
  }
}

function applyDamageToBuilding(
  world: WorldState,
  b: BuildingEntity,
  dmg: number,
  attackerFaction: FactionId,
): void {
  if (!isHostile(world, b.faction, attackerFaction)) return; // Hard zero-friendly-fire guard!
  const wasAlive = b.hp > 0;
  const armor = getEffectiveBuildingArmor(world, b.faction);
  const finalDmg = Math.max(1, dmg - armor);
  b.hp -= finalDmg;
  b.hitFlashTimer = 0.22;

  // Unmistakable Under-Attack hostile combat impact sparks, flying stone/wood splinters & heavy impact thud
  const cx = b.tx + b.size * 0.5;
  const cy = b.ty + b.size * 0.5;
  const hitOffX = (Math.random() - 0.5) * b.size * 0.5;
  const hitOffY = (Math.random() - 0.5) * b.size * 0.5;
  const isStoneBld =
    b.type === 'keepHall' ||
    b.type === 'citadel' ||
    b.type === 'stoneSpire' ||
    b.type === 'fortressWall' ||
    b.type === 'fortressGate' ||
    b.type === 'academy' ||
    b.type === 'lorehall' ||
    b.type === 'grandMonument';
  spawnVfx(world, cx + hitOffX, cy + hitOffY, 'spark', '#F97316', 3);
  spawnVfx(world, cx + hitOffX, cy + hitOffY, 'spark', '#FDE047', 2);
  spawnVfx(world, cx + hitOffX, cy + hitOffY, 'chip', isStoneBld ? '#CBD5E1' : '#925B2E', 3);
  if (b.faction === getLocalFactionId(world) || isTileVisibleToPlayer(world, cx, cy)) {
    gameAudio.playStoneImpact();
  }

  const bf = getFaction(world, b.faction);
  const sheltersSovereign = b.garrisonedUnitIds.some((id) =>
    world.units.some((x) => x.id === id && x.type === 'highSovereign'),
  );
  if (
    bf &&
    (b.type === 'keepHall' ||
      b.type === 'citadel' ||
      b.type === 'grandMonument' ||
      (b.type === 'lorehall' && b.crownstoneIds.length > 0) ||
      sheltersSovereign)
  ) {
    bf.aiUnderAttackTimer = 14;
    bf.aiUnderAttackGx = b.tx + b.size * 0.5;
    bf.aiUnderAttackGy = b.ty + b.size * 0.5;
  }

  if (wasAlive && b.hp <= 0) {
    const killer = getFaction(world, attackerFaction);
    if (killer) killer.buildingsRazed++;
  }

  if (b.faction === getLocalFactionId(world)) {
    if (sheltersSovereign) {
      triggerSovereignUnderAttackAlert(world, b.tx + b.size * 0.5, b.ty + b.size * 0.5, true);
    } else {
      triggerPlayerUnderAttackAlert(world, b.tx + b.size * 0.5, b.ty + b.size * 0.5);
    }
  }
}

function spawnProjectile(
  world: WorldState,
  opts: {
    faction: FactionId;
    kind: Projectile['kind'];
    gx: number;
    gy: number;
    targetGx: number;
    targetGy: number;
    targetId?: string;
    targetKind?: 'unit' | 'building' | 'wildlife';
    attackerElev?: number;
    damage: number;
    damageType: 'melee' | 'pierce' | 'siege';
    bonusVsCavalry?: number;
    bonusVsRanged?: number;
    bonusVsInfantry?: number;
    bonusVsBuildings?: number;
    bonusVsSiege?: number;
    bonusVsSupport?: number;
    bonusVsShips?: number;
    bonusVsCutters?: number;
    splashRadius?: number;
    clearsTrees?: boolean;
    linePierce?: boolean;
    speed: number;
    arcHeight: number;
  },
): void {
  const dist = Math.max(0.4, Math.hypot(opts.targetGx - opts.gx, opts.targetGy - opts.gy));
  const p = world.freeProjectiles.pop() ?? createBlankProjectile();
  p.id = `p_${world.nextEntityId++}`;
  p.faction = opts.faction;
  p.kind = opts.kind;
  p.gx = opts.gx;
  p.gy = opts.gy;
  p.startGx = opts.gx;
  p.startGy = opts.gy;
  p.targetGx = opts.targetGx;
  p.targetGy = opts.targetGy;
  p.targetId = opts.targetId;
  p.targetKind = opts.targetKind;
  p.progress = 0;
  p.duration = dist / opts.speed;
  p.arcHeight = opts.arcHeight;
  p.attackerElev = opts.attackerElev ?? getElevationAt(world, opts.gx, opts.gy);
  p.damage = opts.damage;
  p.damageType = opts.damageType;
  p.bonusVsCavalry = opts.bonusVsCavalry;
  p.bonusVsRanged = opts.bonusVsRanged;
  p.bonusVsInfantry = opts.bonusVsInfantry;
  p.bonusVsBuildings = opts.bonusVsBuildings;
  p.bonusVsSiege = opts.bonusVsSiege;
  p.bonusVsSupport = opts.bonusVsSupport;
  p.bonusVsShips = opts.bonusVsShips;
  p.bonusVsCutters = opts.bonusVsCutters;
  p.splashRadius = opts.splashRadius;
  p.clearsTrees = opts.clearsTrees;
  p.linePierce = opts.linePierce;
  if (p.piercedIds) p.piercedIds.length = 0;
  else p.piercedIds = [];
  world.projectiles.push(p);
}

function updateProjectiles(world: WorldState, dt: number): void {
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const p = world.projectiles[i];
    p.progress += dt / Math.max(0.08, p.duration);
    const t = Math.min(1, p.progress);
    p.gx = p.startGx + (p.targetGx - p.startGx) * t;
    p.gy = p.startGy + (p.targetGy - p.startGy) * t;

    if (p.linePierce && p.piercedIds) {
      unitSpatialGrid.forEachInRadius(p.gx, p.gy, 0.78, (u) => {
        if (isHostile(world, u.faction, p.faction) && !p.piercedIds!.includes(u.id)) {
          p.piercedIds!.push(u.id);
          const dmg = computeUnitDamage(world, p.damage, 'pierce', u, p, p.attackerElev);
          applyDamageToUnit(world, u, dmg, p.faction);
          spawnVfx(world, u.gx, u.gy, 'spark', '#FDE68A', 3);
        }
      });
    }

    if (p.progress >= 1) {
      const landedOnWater = getTerrainAt(world, p.targetGx, p.targetGy).isWater;
      if (p.splashRadius && p.splashRadius > 0) {
        const sr = p.splashRadius;
        if (landedOnWater) {
          spawnWaterSplash(world, p.targetGx, p.targetGy, 'large');
        }
        spawnVfx(world, p.targetGx, p.targetGy, 'smoke', '#D6D3D1', 8);
        spawnVfx(
          world,
          p.targetGx,
          p.targetGy,
          p.kind === 'cannonball' ? 'flame' : 'ring',
          '#F59E0B',
          p.kind === 'cannonball' ? 6 : 2,
        );
        if (p.kind === 'cannonball') {
          spawnVfx(world, p.targetGx, p.targetGy, 'ring', '#FB923C', 2);
        }
        if (isTileVisibleToPlayer(world, p.targetGx, p.targetGy)) {
          if (p.kind === 'cannonball') {
            gameAudio.playCannonBoom();
            world.camera.shakeTimer = 0.2;
            world.camera.shakeIntensity = 5;
          } else {
            gameAudio.playJumpLandingThud();
            if (p.kind === 'catapultBoulder') {
              world.camera.shakeTimer = 0.18;
              world.camera.shakeIntensity = 4.5;
            }
          }
        }
        unitSpatialGrid.forEachInRadius(p.targetGx, p.targetGy, sr, (u) => {
          if (isHostile(world, u.faction, p.faction)) {
            const d = Math.hypot(u.gx - p.targetGx, u.gy - p.targetGy);
            const falloff = Math.max(0.35, 1 - d / (sr * 1.25));
            const dmg = Math.round(
              computeUnitDamage(world, p.damage, p.damageType, u, p, p.attackerElev) * falloff,
            );
            applyDamageToUnit(world, u, dmg, p.faction);
          }
        });
        for (const b of world.buildings) {
          if (isHostile(world, b.faction, p.faction)) {
            const cx = b.tx + b.size * 0.5;
            const cy = b.ty + b.size * 0.5;
            const d = Math.hypot(cx - p.targetGx, cy - p.targetGy) - b.size * 0.5;
            if (d <= sr) {
              const rawDmg = Math.max(1, p.damage - 3) + (p.bonusVsBuildings ?? 0);
              const dmg = applyElevationDamageModifier(
                rawDmg,
                p.attackerElev,
                getElevationAt(world, cx, cy),
              );
              applyDamageToBuilding(world, b, dmg, p.faction);
            }
          }
        }
        // Great Hurler boulder impact clears Forest trees within splash blast radius!
        if (p.clearsTrees) {
          const mw = world.mapWidth;
          const mh = world.mapHeight;
          const cutRadius = sr + 0.55;
          let clearedAny = false;
          for (let ri = world.resources.length - 1; ri >= 0; ri--) {
            const res = world.resources[ri];
            if (res.kind !== 'tree') continue;
            if (Math.hypot(res.gx - p.targetGx, res.gy - p.targetGy) <= cutRadius) {
              const ttx = Math.max(0, Math.min(mw - 1, Math.floor(res.gx)));
              const tty = Math.max(0, Math.min(mh - 1, Math.floor(res.gy)));
              if (world.terrain[tty * mw + ttx] === TERRAIN_CODE.forest) {
                world.terrain[tty * mw + ttx] = TERRAIN_CODE.grass;
              }
              world.dirtyTerrainTiles.push({tx: ttx, ty: tty});
              if (world.felledStumps.length < 256) {
                world.felledStumps.push({
                  gx: res.gx,
                  gy: res.gy,
                  timer: 180.0,
                  maxTimer: 180.0,
                  variant: res.variant,
                });
              }
              spawnVfx(world, res.gx, res.gy, 'chip', '#A16207', 4);
              world.resources.splice(ri, 1);
              clearedAny = true;
            }
          }
          // Also clear empty forest tiles inside blast radius to lush grass
          const minTx = Math.max(1, Math.floor(p.targetGx - sr));
          const maxTx = Math.min(mw - 2, Math.ceil(p.targetGx + sr));
          const minTy = Math.max(1, Math.floor(p.targetGy - sr));
          const maxTy = Math.min(mh - 2, Math.ceil(p.targetGy + sr));
          for (let ty = minTy; ty <= maxTy; ty++) {
            for (let tx = minTx; tx <= maxTx; tx++) {
              if (
                world.terrain[ty * mw + tx] === TERRAIN_CODE.forest &&
                Math.hypot(tx + 0.5 - p.targetGx, ty + 0.5 - p.targetGy) <= sr
              ) {
                world.terrain[ty * mw + tx] = TERRAIN_CODE.grass;
                world.dirtyTerrainTiles.push({tx, ty});
              }
            }
          }
          if (clearedAny) {
            rebuildBlockedGrid(world);
          }
        }
      } else if (p.targetKind === 'building' && p.targetId) {
        const b = world.buildings.find((x) => x.id === p.targetId);
        if (b) {
          const rawDmg = Math.max(1, p.damage - 4) + (p.bonusVsBuildings ?? 0);
          const dmg = applyElevationDamageModifier(
            rawDmg,
            p.attackerElev,
            getElevationAt(world, b.tx + b.size * 0.5, b.ty + b.size * 0.5),
          );
          applyDamageToBuilding(world, b, dmg, p.faction);
          spawnVfx(
            world,
            p.targetGx,
            p.targetGy,
            p.kind === 'flame' ? 'flame' : 'spark',
            p.kind === 'flame' ? '#FB923C' : '#E2E8F0',
            2,
          );
        }
      } else if (p.targetId) {
        const u = world.units.find((x) => x.id === p.targetId && !x.dying);
        if (u && Math.hypot(u.gx - p.targetGx, u.gy - p.targetGy) < 1.45) {
          const dmg = computeUnitDamage(world, p.damage, p.damageType, u, p, p.attackerElev);
          applyDamageToUnit(world, u, dmg, p.faction);
          if (p.kind === 'flame') {
            spawnVfx(world, u.gx, u.gy, 'flame', '#FB923C', 2);
          } else {
            spawnVfx(world, u.gx, u.gy, 'spark', p.kind === 'hatchet' ? '#E2E8F0' : '#FEF08A', 3);
            if (landedOnWater) {
              spawnWaterSplash(world, p.targetGx, p.targetGy, 'small');
            } else {
              spawnVfx(world, p.targetGx, p.targetGy, 'smoke', '#CBD5E1', 2);
            }
          }
          if (isTileVisibleToPlayer(world, u.gx, u.gy) && Math.random() < 0.25) {
            if (p.kind === 'hatchet') gameAudio.playSwordClash();
            else if (p.kind !== 'flame') gameAudio.playShieldBlock();
          }
        } else {
          if (landedOnWater && p.kind !== 'flame') {
            spawnWaterSplash(world, p.targetGx, p.targetGy, 'small');
          } else {
            spawnVfx(world, p.targetGx, p.targetGy, 'smoke', '#D6D3D1', 2);
          }
        }
      } else if (landedOnWater && p.kind !== 'flame') {
        spawnWaterSplash(world, p.targetGx, p.targetGy, 'small');
      }
      const last = world.projectiles.pop()!;
      if (i < world.projectiles.length) {
        world.projectiles[i] = last;
      }
      if (world.freeProjectiles.length < 220) {
        world.freeProjectiles.push(p);
      }
    }
  }
}

function updateEffects(world: WorldState, dt: number): void {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life += dt;
    pt.gx += pt.vx * dt;
    pt.gy += pt.vy * dt;
    pt.z += pt.vz * dt;
    if (pt.kind === 'chip' || pt.kind === 'spark') pt.vz -= 42 * dt;
    else if (pt.kind === 'splash') pt.vz -= 54 * dt;
    else if (pt.kind === 'plume') pt.vz -= 68 * dt;
    if (pt.life >= pt.maxLife) {
      const last = world.particles.pop()!;
      if (i < world.particles.length) {
        world.particles[i] = last;
      }
      if (world.freeParticles.length < 360) {
        world.freeParticles.push(pt);
      }
    }
  }
  for (let i = world.commandMarkers.length - 1; i >= 0; i--) {
    const m = world.commandMarkers[i];
    m.timer += dt;
    if (m.timer >= m.maxTimer) {
      const last = world.commandMarkers.pop()!;
      if (i < world.commandMarkers.length) {
        world.commandMarkers[i] = last;
      }
      if (world.freeCommandMarkers.length < 64) {
        world.freeCommandMarkers.push(m);
      }
    }
  }
  for (let i = world.minimapPings.length - 1; i >= 0; i--) {
    world.minimapPings[i].timer += dt;
    if (world.minimapPings[i].timer >= world.minimapPings[i].maxTimer) {
      world.minimapPings.splice(i, 1);
    }
  }
  for (let i = world.mapFlares.length - 1; i >= 0; i--) {
    world.mapFlares[i].timer += dt;
    if (world.mapFlares[i].timer >= world.mapFlares[i].maxTimer) {
      world.mapFlares.splice(i, 1);
    }
  }
  for (let i = world.teamMessages.length - 1; i >= 0; i--) {
    world.teamMessages[i].timer += dt;
    if (world.teamMessages[i].timer >= world.teamMessages[i].maxTimer) {
      world.teamMessages.splice(i, 1);
    }
  }
  for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
    world.floatingTexts[i].timer += dt;
    if (world.floatingTexts[i].timer >= world.floatingTexts[i].maxTimer) {
      world.floatingTexts.splice(i, 1);
    }
  }
  for (let i = world.rubblePiles.length - 1; i >= 0; i--) {
    world.rubblePiles[i].timer -= dt;
    if (world.rubblePiles[i].timer <= 0) {
      world.rubblePiles.splice(i, 1);
    }
  }
  for (let i = world.fallenBodies.length - 1; i >= 0; i--) {
    world.fallenBodies[i].timer -= dt;
    if (world.fallenBodies[i].timer <= 0) {
      world.fallenBodies.splice(i, 1);
    }
  }
  for (let i = world.felledStumps.length - 1; i >= 0; i--) {
    world.felledStumps[i].timer -= dt;
    if (world.felledStumps[i].timer <= 0) {
      const removed = world.felledStumps.splice(i, 1)[0];
      if (removed) {
        world.dirtyTerrainTiles.push({
          tx: Math.max(0, Math.min(world.mapWidth - 1, Math.floor(removed.gx))),
          ty: Math.max(0, Math.min(world.mapHeight - 1, Math.floor(removed.gy))),
        });
      }
    }
  }
  for (let i = 0; i < world.resources.length; i++) {
    const r = world.resources[i];
    if (r.swayTimer && r.swayTimer > 0) {
      r.swayTimer = Math.max(0, r.swayTimer - dt);
    }
  }
}

export function hasEraBuildingTypes(
  world: WorldState,
  faction: FactionId,
  type: BuildingTypeId,
): boolean {
  return world.buildings.some((b) => b.faction === faction && b.type === type && b.built);
}
