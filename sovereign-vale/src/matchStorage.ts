import {
  clampCustomMapDim,
  computeMatchFormatInfo,
  DEFAULT_MATCH_SETTINGS,
  EraIndex,
  GameModeId,
  HouseId,
  MapTypeId,
  MatchSettings,
  resolveMapDimensions,
} from './constants';
import {
  createDefaultAmphibiousOp,
  mapOrderTypeToPersistentOrder,
  rebuildWorldRuntime,
} from './gameEngine';
import {
  BuildingEntity,
  CameraState,
  CommandMarker,
  CrownstoneEntity,
  Difficulty,
  FactionId,
  FactionState,
  FormationType,
  MemoryBuilding,
  PLAYER_FACTION,
  Projectile,
  ResourceNode,
  TimelineSample,
  TradePrices,
  UnitEntity,
  VfxParticle,
  WildlifeEntity,
  WorldState,
} from './gameTypes';

const STORAGE_KEY = 'sovereign_vale_saved_match_v3';

export interface SavedMatchSummary {
  savedAt: number;
  mapType: MapTypeId;
  mapWidth: number;
  mapHeight: number;
  gameMode: GameModeId;
  playerHouse: HouseId;
  factionCount: number;
  formatLabel: string;
  difficulty: Difficulty;
  elapsedTime: number;
  playerEra: EraIndex;
}

interface SerializedWorldPayload {
  version: number;
  summary: SavedMatchSummary;
  settings: MatchSettings;
  mapWidth: number;
  mapHeight: number;
  mapSize?: number;
  mapSeed: number;
  terrainRle: number[];
  elevationRle: number[];
  fogRle: number[];
  elapsedTime: number;
  difficulty: Difficulty;
  nextEntityId: number;
  rngState?: number;
  factions: FactionState[];
  tradePrices: TradePrices;
  resources: ResourceNode[];
  wildlife: WildlifeEntity[];
  units: UnitEntity[];
  buildings: BuildingEntity[];
  crownstones: CrownstoneEntity[];
  crownstoneHolderTeam: string | null;
  crownstoneHolderFactionId: FactionId | null;
  crownstoneCountdown: number;
  monumentHolderTeam: string | null;
  monumentHolderFactionId: FactionId | null;
  monumentCountdown: number;
  monumentBuildingId: string | null;
  treatyRemaining: number;
  treatyZoneRadius: number;
  timeLimitRemaining: number;
  cheatRevealMap: boolean;
  cheatClearFog: boolean;
  cheatSwiftBuild: boolean;
  healthBarMode: WorldState['healthBarMode'];
  autoReseedCroplands: boolean;
  showTerrainGrid: boolean;
  diplomacyColors?: boolean;
  memoryBuildings: Record<string, MemoryBuilding>;
  formation: FormationType;
  controlGroups: Record<number, string[]>;
  camera: CameraState;
  timeline: TimelineSample[];
  nextTimelineSampleAt: number;
  playerSpectating: boolean;
  lastPlayerFlare?: {gx: number; gy: number; time: number} | null;
}

function encodeRle(arr: Uint8Array): number[] {
  const out: number[] = [];
  if (arr.length === 0) return out;
  let val = arr[0];
  let run = 1;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] === val && run < 65535) {
      run++;
    } else {
      out.push(val, run);
      val = arr[i];
      run = 1;
    }
  }
  out.push(val, run);
  return out;
}

function decodeRle(rle: number[], totalLen: number): Uint8Array {
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (let i = 0; i + 1 < rle.length && cursor < totalLen; i += 2) {
    const val = rle[i];
    const run = rle[i + 1];
    const end = Math.min(totalLen, cursor + run);
    for (let j = cursor; j < end; j++) {
      out[j] = val;
    }
    cursor = end;
  }
  return out;
}

function rebuildTerrainTint(width: number, height: number, seed: number): Float32Array {
  const tint = new Float32Array(width * height);
  const hash = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 19.3) * 43758.5453;
    return n - Math.floor(n);
  };
  for (let y = 0; y < height; y++) {
    const sy = Math.min(y, height - 1 - y);
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const sx = Math.min(x, width - 1 - x);
      tint[rowOff + x] = hash(x * 0.4, y * 0.4) * 0.6 + hash(sx, sy) * 0.4;
    }
  }
  return tint;
}

export function saveMatchToStorage(
  world: WorldState,
): {ok: boolean; summary?: SavedMatchSummary; error?: string} {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {ok: false, error: 'Local storage unavailable.'};
  }
  try {
    const pf = world.factions[PLAYER_FACTION];
    const formatInfo = computeMatchFormatInfo(world.settings.slots, world.gameMode);
    const summary: SavedMatchSummary = {
      savedAt: Date.now(),
      mapType: world.mapType,
      mapWidth: world.mapWidth,
      mapHeight: world.mapHeight,
      gameMode: world.gameMode,
      playerHouse: pf.house,
      factionCount: world.factions.length,
      formatLabel: formatInfo.formatLabel,
      difficulty: world.difficulty,
      elapsedTime: world.elapsedTime,
      playerEra: pf.era,
    };
    const payload: SerializedWorldPayload = {
      version: 3,
      summary,
      settings: {
        ...world.settings,
        mapWidth: world.mapWidth,
        mapHeight: world.mapHeight,
      },
      mapWidth: world.mapWidth,
      mapHeight: world.mapHeight,
      mapSeed: world.mapSeed,
      terrainRle: encodeRle(world.terrain),
      elevationRle: encodeRle(world.elevation),
      fogRle: encodeRle(world.fog),
      elapsedTime: world.elapsedTime,
      difficulty: world.difficulty,
      nextEntityId: world.nextEntityId,
      rngState: world.rngState,
      factions: world.factions,
      tradePrices: world.tradePrices,
      resources: world.resources,
      wildlife: world.wildlife,
      units: world.units.map((u) => ({...u, path: []})),
      buildings: world.buildings,
      crownstones: world.crownstones,
      crownstoneHolderTeam: world.crownstoneHolderTeam,
      crownstoneHolderFactionId: world.crownstoneHolderFactionId,
      crownstoneCountdown: world.crownstoneCountdown,
      monumentHolderTeam: world.monumentHolderTeam,
      monumentHolderFactionId: world.monumentHolderFactionId,
      monumentCountdown: world.monumentCountdown,
      monumentBuildingId: world.monumentBuildingId,
      treatyRemaining: world.treatyRemaining,
      treatyZoneRadius: world.treatyZoneRadius,
      timeLimitRemaining: world.timeLimitRemaining,
      cheatRevealMap: world.cheatRevealMap,
      cheatClearFog: world.cheatClearFog,
      cheatSwiftBuild: world.cheatSwiftBuild,
      healthBarMode: world.healthBarMode,
      autoReseedCroplands: world.autoReseedCroplands,
      showTerrainGrid: world.showTerrainGrid,
      diplomacyColors: world.diplomacyColors,
      memoryBuildings: world.memoryBuildings,
      formation: world.formation,
      controlGroups: world.controlGroups,
      camera: world.camera,
      timeline: world.timeline.slice(-160),
      nextTimelineSampleAt: world.nextTimelineSampleAt,
      playerSpectating: world.playerSpectating,
      lastPlayerFlare: world.lastPlayerFlare,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return {ok: true, summary};
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Unable to save match (storage quota).',
    };
  }
}

export function getSavedMatchSummary(): SavedMatchSummary | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SerializedWorldPayload>;
    if (parsed.version !== 3 || !parsed.summary || !parsed.settings) return null;
    return parsed.summary;
  } catch {
    return null;
  }
}

export function loadMatchFromStorage(): WorldState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SerializedWorldPayload;
    if (data.version !== 3 || !Array.isArray(data.factions) || data.factions.length < 2) {
      return null;
    }

    const fallbackDims = resolveMapDimensions(data.settings ?? DEFAULT_MATCH_SETTINGS);
    const mapWidth = clampCustomMapDim(data.mapWidth ?? data.mapSize ?? fallbackDims.mapWidth);
    const mapHeight = clampCustomMapDim(data.mapHeight ?? data.mapSize ?? fallbackDims.mapHeight);
    const total = mapWidth * mapHeight;
    const rawSpd = data.settings?.gameSpeed as number | undefined;
    const clampedSpeed: MatchSettings['gameSpeed'] =
      rawSpd === 2.0 || rawSpd === 2.5 ? 2.0 : rawSpd === 1.5 ? 1.5 : 1.0;
    const settings: MatchSettings = {
      ...DEFAULT_MATCH_SETTINGS,
      ...data.settings,
      mapWidth,
      mapHeight,
      gameSpeed: clampedSpeed,
    };
    const terrain = decodeRle(data.terrainRle, total);
    const elevation = decodeRle(data.elevationRle, total);
    const fog = decodeRle(data.fogRle, total);
    const terrainTint = rebuildTerrainTint(mapWidth, mapHeight, data.mapSeed || 42);
    const blocked = new Uint8Array(total);

    const freeProjectiles: Projectile[] = [];
    const freeParticles: VfxParticle[] = [];
    const freeCommandMarkers: CommandMarker[] = [];

    const world: WorldState = {
      mapWidth,
      mapHeight,
      mapSeed: data.mapSeed || 42,
      mapType: settings.mapType,
      gameMode: settings.gameMode,
      popCapLimit: settings.popCap,
      settings,
      terrain,
      terrainVersion: 1,
      fogVersion: 1,
      elevation,
      terrainTint,
      fog,
      blocked,
      elapsedTime: data.elapsedTime ?? 0,
      difficulty: data.difficulty ?? 'moderate',
      nextEntityId: data.nextEntityId ?? 100,
      rngState: data.rngState ?? Math.imul(data.mapSeed | 0, 2654435761) >>> 0,
      nextMoveOrderId: 1,
      localFactionId: PLAYER_FACTION,
      factions: data.factions.map((f, idx) => ({
        ...f,
        aiEcoWatchdogTimer: f.aiEcoWatchdogTimer ?? 1.0 + idx * 0.55,
        aiRaidClearTimer: f.aiRaidClearTimer ?? 0,
        aiSettlersGarrisonedForRaid: Boolean(f.aiSettlersGarrisonedForRaid),
        aiAllyMonitorTimer: f.aiAllyMonitorTimer ?? 2.0 + idx * 0.75,
        aiTradeRequested: Boolean(f.aiTradeRequested),
        aiCommandCooldown: f.aiCommandCooldown ?? 0,
        aiAmphibious: f.aiAmphibious ?? createDefaultAmphibiousOp(idx),
      })),
      tradePrices: data.tradePrices ?? {wood: 100, food: 100, stone: 130},
      resources: data.resources ?? [],
      wildlife: (data.wildlife ?? []).map((w) => ({
        ...w,
        homeGx: w.homeGx ?? w.gx,
        homeGy: w.homeGy ?? w.gy,
        aggroTargetUnitId: w.aggroTargetUnitId ?? null,
        aggroTimer: w.aggroTimer ?? 0,
        attackCooldown: w.attackCooldown ?? 0,
        facingFlipCooldown: w.facingFlipCooldown ?? 0,
        fsmState: w.fsmState ?? (w.alive ? 'IDLE' : 'DIE'),
        stridePhase: w.stridePhase ?? 0,
        idlePhase: w.idlePhase ?? Math.random() * Math.PI * 2,
        measuredSpeed: w.measuredSpeed ?? 0,
      })),
      units: (data.units ?? []).map((u, idx) => ({
        ...u,
        currentOrder:
          u.currentOrder ?? mapOrderTypeToPersistentOrder(u.order?.type ?? 'idle'),
        moveOrderId: u.moveOrderId ?? 0,
        arrivedOrderId: u.arrivedOrderId ?? 0,
        moveGroupDestGx: u.moveGroupDestGx ?? u.gx,
        moveGroupDestGy: u.moveGroupDestGy ?? u.gy,
        moveGroupRadius: u.moveGroupRadius ?? 2.2,
        stuckCheckTimer: 0,
        stuckAnchorX: u.gx,
        stuckAnchorY: u.gy,
        ghostPassTimer: 0,
        approachBlockedTimer: 0,
        flankDir: u.flankDir ?? (idx % 2 === 0 ? 1 : -1),
        facingAngle: u.facingAngle ?? (u.facingRight ? 0 : Math.PI),
        visualAngle: u.visualAngle ?? u.facingAngle ?? (u.facingRight ? 0 : Math.PI),
        bankAngle: u.bankAngle ?? 0,
        facingFlipCooldown: u.facingFlipCooldown ?? 0,
        fsmState: u.fsmState ?? (u.dying ? 'DIE' : 'IDLE'),
        stridePhase: u.stridePhase ?? 0,
        idlePhase: u.idlePhase ?? Math.random() * Math.PI * 2,
        workPhase: u.workPhase ?? 0,
        measuredSpeed: u.measuredSpeed ?? 0,
        isSettled: u.isSettled ?? (u.order?.type === 'idle'),
        settledTimer: u.settledTimer ?? 0,
        crowdBlockedTimer: u.crowdBlockedTimer ?? 0,
        attackAnimTimer: u.attackAnimTimer ?? 0,
        attackAnimDuration: u.attackAnimDuration ?? 1.0,
        carryFromFish: Boolean(u.carryFromFish),
        savedWorkOrder: u.savedWorkOrder ?? null,
        dustTimer: u.dustTimer ?? 0,
        orderQueue: Array.isArray(u.orderQueue) ? u.orderQueue : [],
      })),
      buildings: (data.buildings ?? []).map((b) => ({
        ...b,
        gateLocked: Boolean(b.gateLocked),
        gateOpenProgress: b.gateOpenProgress ?? 0,
      })),
      crownstones: data.crownstones ?? [],
      crownstoneHolderTeam: data.crownstoneHolderTeam ?? null,
      crownstoneHolderFactionId: data.crownstoneHolderFactionId ?? null,
      crownstoneCountdown: data.crownstoneCountdown ?? 200,
      monumentHolderTeam: data.monumentHolderTeam ?? null,
      monumentHolderFactionId: data.monumentHolderFactionId ?? null,
      monumentCountdown: data.monumentCountdown ?? 200,
      monumentBuildingId: data.monumentBuildingId ?? null,
      treatyRemaining: data.treatyRemaining ?? 0,
      treatyZoneRadius: data.treatyZoneRadius ?? 14,
      timeLimitRemaining: data.timeLimitRemaining ?? 0,
      cheatRevealMap: Boolean(data.cheatRevealMap),
      cheatClearFog: Boolean(data.cheatClearFog),
      cheatSwiftBuild: Boolean(data.cheatSwiftBuild),
      healthBarMode: data.healthBarMode ?? 'damaged',
      autoReseedCroplands: data.autoReseedCroplands ?? true,
      showTerrainGrid: Boolean(data.showTerrainGrid),
      diplomacyColors: Boolean(data.diplomacyColors),
      dirtyTerrainTiles: [],
      memoryBuildings: data.memoryBuildings ?? {},
      projectiles: [],
      freeProjectiles,
      particles: [],
      freeParticles,
      commandMarkers: [],
      freeCommandMarkers,
      minimapPings: [],
      mapFlares: [],
      teamMessages: [],
      lastPlayerFlare: data.lastPlayerFlare ?? null,
      floatingTexts: [],
      rubblePiles: [],
      fallenBodies: [],
      felledStumps: [],
      selectedUnitIds: [],
      selectedBuildingId: null,
      selectedBuildingIds: [],
      formation: data.formation ?? 'line',
      minimapFilter: 'normal',
      commandMode: 'none',
      controlGroups: data.controlGroups ?? {},
      camera: data.camera ?? {
        x: 0,
        y: 0,
        zoom: 1,
        vx: 0,
        vy: 0,
        shakeTimer: 0,
        shakeIntensity: 0,
      },
      placement: null,
      timeline: data.timeline ?? [],
      nextTimelineSampleAt: data.nextTimelineSampleAt ?? 15,
      fogUpdateTimer: 0,
      aiThinkTimer: 0.6,
      aiBrainCursor: 1,
      raidWarningCooldown: 0,
      sovereignWarningCooldown: 0,
      spyRevealTimer: 0,
      spyNetworkCooldown: 0,
      playerSpectating: Boolean(data.playerSpectating),
      winningTeamKey: null,
      lastAlertBanner: {
        text: 'Saved match resumed!',
        color: '#5EEAD4',
        timer: 3.5,
      },
      outcome: 'playing',
    };

    rebuildWorldRuntime(world);
    return world;
  } catch {
    return null;
  }
}
