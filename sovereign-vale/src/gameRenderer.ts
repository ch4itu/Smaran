import {drawAmbientLife} from './ambientLife';
import {
  ArchitectureSetId,
  BUILDING_DEFS,
  BuildingTypeId,
  ELEVATION_STEP_PX,
  EraIndex,
  getConfig,
  HOUSE_DEFS,
  resolveRegionalBuildingAsset,
  TEAM_COLOR_DEFS,
  TeamColorDef,
  TERRAIN_BY_CODE,
  TERRAIN_CODE,
  TERRAIN_DEFS,
  THEME,
  TILE_H,
  TILE_W,
  UNIT_DEFS,
} from './constants';
import {
  createRasterSpriteBank,
  getBuildingRasterSprite,
  getCleanResourceRaster,
  getFactionTintedSpritesheet,
  getFactionTintedStaticSprite,
  getRasterAspectRatio,
  getSpritesheetFrameMetrics,
  getUnitSilhouetteStamp,
  RasterSpriteBank,
  TierArmorTone,
} from './rasterArtPipeline';
import {
  deterministicTileHash,
  drawBakedSteppedCliff,
  drawSteppedRockyCliff,
  EdgeBlendKey,
  EdgeSide,
  getEnvironmentAtlas,
  getResourceDepletionStage,
  GroundSurfaceKey,
  resolveTreeBiomeAndVariant,
} from './environmentBakery';
import {
  ArchStampEntry,
  drawEraGoldenShimmer,
  drawEraWallOrGateOrLookout,
  getBuildingSprite,
  getBuildingVariant,
} from './eraArchitecture';
import {
  canAfford,
  getEffectiveBuildingCost,
  getEffectiveCroplandCapacity,
  getElevationAt,
  getFaction,
  getSovereignLocation,
  getTransportCapacity,
  getUnitTierIndex,
  gridToWorld,
  isAllied,
  isCrownGuardActive,
  isHostile,
  isInfiniteResources,
  isTileVisibleToPlayer,
  isTreatyActive,
  worldToGrid,
} from './gameEngine';
import {
  BuildingEntity,
  CrownstoneEntity,
  FactionId,
  MemoryBuilding,
  NEUTRAL_FACTION,
  getLocalFactionId,
  ResourceNode,
  UnitEntity,
  WildlifeEntity,
  WorldState,
} from './gameTypes';
import {SpriteActionConfig, SpriteRenderer} from './SpriteRenderer';

// ============================================================================
// SPRITE RENDERERS (EXACT 512x512, 16-FRAME METADATA FROM read_assets_metadata)
// ============================================================================

function makeUnitRenderer(
  idleKey: string,
  walkKey: string,
  attackKey: string,
  deathKey: string,
): SpriteRenderer {
  const fw = getConfig('assetSpriteFrameWidth');
  const fh = getConfig('assetSpriteFrameHeight');
  const cfg: Record<string, SpriteActionConfig> = {
    idle: {imageUrl: idleKey, totalFrames: 16, frameWidth: fw, frameHeight: fh, fps: 8, loop: true},
    walk: {imageUrl: walkKey, totalFrames: 16, frameWidth: fw, frameHeight: fh, fps: 8, loop: true},
    attack: {imageUrl: attackKey, totalFrames: 16, frameWidth: fw, frameHeight: fh, fps: 16, loop: true},
    death: {imageUrl: deathKey, totalFrames: 16, frameWidth: fw, frameHeight: fh, fps: 8, loop: false},
  };
  return new SpriteRenderer(cfg);
}

function makeWildlifeRenderer(idleKey: string, walkKey: string, walkFps: number): SpriteRenderer {
  const fw = getConfig('assetSpriteFrameWidth');
  const fh = getConfig('assetSpriteFrameHeight');
  return new SpriteRenderer({
    idle: {imageUrl: idleKey, totalFrames: 16, frameWidth: fw, frameHeight: fh, fps: 8, loop: true},
    walk: {imageUrl: walkKey, totalFrames: 16, frameWidth: fw, frameHeight: fh, fps: walkFps, loop: true},
  });
}

export interface TerrainChunkEntry {
  key: string;
  cx: number;
  cy: number;
  canvas: HTMLCanvasElement;
  originX: number;
  originY: number;
  worldWidth: number;
  worldHeight: number;
  scale: number;
}

export interface ChunkedTerrainCache {
  terrainVersion: number;
  mapWidth: number;
  mapHeight: number;
  chunkSize: number;
  scale: number;
  chunks: Map<string, TerrainChunkEntry>;
}

export interface MinimapCache {
  terrainVersion: number;
  fogVersion: number;
  filter: string;
  mapWidth: number;
  mapHeight: number;
  width: number;
  height: number;
  terrainCanvas: HTMLCanvasElement;
  fogCanvas: HTMLCanvasElement;
}

export interface SpriteRendererPack {
  units: Record<string, SpriteRenderer>;
  wildlife: Record<'ram' | 'stag', SpriteRenderer>;
  rasterBank: RasterSpriteBank;
  cleanCache: Record<string, HTMLCanvasElement | HTMLImageElement>;
  pyreCache: Record<string, HTMLCanvasElement>;
  archStampCache: Map<string, ArchStampEntry>;
  archStampDiplomacyMode: boolean;
  terrainCache: ChunkedTerrainCache | null;
  minimapCache: MinimapCache | null;
  tintsThisFrame: number;
  cleansThisFrame: number;
}

export function createSpriteRendererPack(): SpriteRendererPack {
  return {
    units: {
      // Settler uses clean upright idle + animated medieval tools (zero bare-handed punching!)
      settler: makeUnitRenderer('settler_unit_idle', 'settler_unit_walk', 'settler_unit_idle', 'settler_unit_death'),
      swordsman: makeUnitRenderer('infantry_swordsman_idle', 'infantry_swordsman_walk', 'infantry_swordsman_sword_attack', 'infantry_swordsman_death'),
      lancer: makeUnitRenderer('infantry_lancer_idle', 'infantry_lancer_walk', 'infantry_lancer_attack', 'infantry_lancer_death'),
      // Bowman & Javelineer NEVER use modern-pistol shoot strips!
      bowman: makeUnitRenderer('bowman_unit_idle', 'bowman_unit_walk', 'bowman_unit_idle', 'bowman_unit_death'),
      javelineer: makeUnitRenderer('javelineer_unit_idle', 'javelineer_unit_walk', 'javelineer_unit_idle', 'javelineer_unit_death'),
      lorekeeper: makeUnitRenderer('lorekeeper_unit_idle', 'lorekeeper_unit_walk', 'lorekeeper_unit_attack', 'lorekeeper_unit_death'),
      hatchetWarden: makeUnitRenderer('unique_hatchet_warden_idle', 'unique_hatchet_warden_walk', 'unique_hatchet_warden_attack', 'unique_hatchet_warden_death'),
      oathswornRaider: makeUnitRenderer('unique_oathsworn_raider_idle', 'unique_oathsworn_raider_walk', 'unique_oathsworn_raider_attack', 'unique_oathsworn_raider_death'),
      highSovereign: makeUnitRenderer('unit_high_sovereign_idle', 'unit_high_sovereign_walk', 'unit_high_sovereign_idle', 'unit_high_sovereign_death'),
    },
    wildlife: {
      ram: makeWildlifeRenderer('highland_ram_quad_idle', 'highland_ram_quad_walk', 8),
      stag: makeWildlifeRenderer('wild_stag_quad_idle', 'wild_stag_quad_running', 16),
    },
    rasterBank: createRasterSpriteBank(),
    cleanCache: {},
    pyreCache: {},
    archStampCache: new Map(),
    archStampDiplomacyMode: false,
    terrainCache: null,
    minimapCache: null,
    tintsThisFrame: 0,
    cleansThisFrame: 0,
  };
}

const TWO_PI = Math.PI * 2;
const IDLE_BREATH_FREQ = TWO_PI / 3.2; // Slow 3.2s natural breathing cycle

function phaseToFrame16(stridePhase: number): number {
  const norm = ((stridePhase % TWO_PI) + TWO_PI) % TWO_PI;
  return Math.floor((norm / TWO_PI) * 16) % 16;
}

export function advanceSpriteAnimations(
  world: WorldState,
  pack: SpriteRendererPack,
  dt: number,
): void {
  for (const u of world.units) {
    if (u.garrisonedInId) continue;
    const spec = resolveUnitVisualSpec(world, u);
    if (spec.mode !== 'spritesheet') continue;
    const renderer = pack.units[spec.assetKey];
    if (!renderer) continue;

    if (u.fsmState === 'DIE') {
      if (u.animState.currentAction !== 'death') {
        u.animState = {currentAction: 'death', currentFrame: 0, timer: 0};
      }
      u.animState = renderer.getNextState(u.animState, dt);
    } else if (u.fsmState === 'IDLE' || u.fsmState === 'WORK') {
      // Strictly calm planted standing pose: lock frame 0, ZERO idle strip fidgeting!
      u.animState.currentAction = 'idle';
      u.animState.currentFrame = 0;
      u.animState.timer = 0;
    } else if (u.fsmState === 'MOVE') {
      // Strictly distance-driven walk cycle from actual measured displacement (stridePhase)
      u.animState.currentAction = 'walk';
      u.animState.currentFrame = phaseToFrame16(u.stridePhase);
      u.animState.timer = 0;
    } else if (u.fsmState === 'ATTACK') {
      const usesProceduralWeapon =
        u.type === 'bowman' ||
        u.type === 'warbow' ||
        u.type === 'javelineer' ||
        u.type === 'settler' ||
        u.type === 'highSovereign' ||
        u.type === 'powderSapper';
      if (usesProceduralWeapon) {
        u.animState.currentAction = 'idle';
        u.animState.currentFrame = 0;
        u.animState.timer = 0;
      } else {
        if (u.animState.currentAction !== 'attack') {
          u.animState = {currentAction: 'attack', currentFrame: 0, timer: 0};
        }
        u.animState = renderer.getNextState(u.animState, dt);
      }
    }
  }

  for (const w of world.wildlife) {
    if (!w.alive) continue;
    if (w.fsmState === 'MOVE') {
      w.animState.currentAction = 'walk';
      w.animState.currentFrame = phaseToFrame16(w.stridePhase);
      w.animState.timer = 0;
    } else {
      // Calm, grounded wildlife standing pose (hooves completely still!)
      w.animState.currentAction = 'idle';
      w.animState.currentFrame = 0;
      w.animState.timer = 0;
    }
  }
}

export type DiplomacyRole = 'you' | 'ally' | 'enemy' | 'neutral';

export function getDiplomacyRole(
  world: WorldState,
  faction: FactionId,
): DiplomacyRole {
  if (faction === NEUTRAL_FACTION || faction < 0) return 'neutral';
  if (faction === getLocalFactionId(world)) return 'you';
  if (isAllied(world, faction, getLocalFactionId(world))) return 'ally';
  return 'enemy';
}

const DIPLOMACY_YOU_COL: TeamColorDef = {
  id: 'teal',
  name: 'You',
  primary: '#14B8A6',
  light: '#5EEAD4',
  dark: '#0F766E',
  hueShift: 0,
};

const DIPLOMACY_ALLY_COL: TeamColorDef = {
  id: 'gold',
  name: 'Ally',
  primary: '#FACC15',
  light: '#FEF08A',
  dark: '#A16207',
  hueShift: -128,
};

const DIPLOMACY_ENEMY_COL: TeamColorDef = {
  id: 'crimson',
  name: 'Enemy',
  primary: '#EF4444',
  light: '#FCA5A5',
  dark: '#991B1B',
  hueShift: -170,
};

export function getFactionColors(
  world: WorldState,
  faction: FactionId,
): TeamColorDef {
  if (faction === NEUTRAL_FACTION || faction < 0) {
    return TEAM_COLOR_DEFS.gold;
  }
  if (world.diplomacyColors) {
    const role = getDiplomacyRole(world, faction);
    if (role === 'you') return DIPLOMACY_YOU_COL;
    if (role === 'ally') return DIPLOMACY_ALLY_COL;
    if (role === 'enemy') return DIPLOMACY_ENEMY_COL;
  }
  const f = getFaction(world, faction);
  if (f) return TEAM_COLOR_DEFS[f.color] ?? TEAM_COLOR_DEFS.teal;
  return TEAM_COLOR_DEFS.gold;
}

export function getFactionArchSet(
  world: WorldState,
  faction: FactionId,
): ArchitectureSetId {
  const f = getFaction(world, faction);
  if (!f) return 'western';
  return HOUSE_DEFS[f.house]?.archSet ?? 'western';
}

function shouldShowHealthBar(
  world: WorldState,
  selected: boolean,
  hp: number,
  maxHp: number,
  built = true,
): boolean {
  if (!built) return true;
  if (world.healthBarMode === 'always') return true;
  if (world.healthBarMode === 'selected') return selected;
  return selected || hp < maxHp;
}

export function getBuildingYAnchor(type: BuildingTypeId, size: number): number {
  if (type === 'stoneSpire') return 0.86;
  if (type === 'grandMonument') return 0.82;
  if (type === 'timberWharf') return 0.68;
  if (size >= 4) return 0.76;
  if (size >= 3) return 0.75;
  return 0.74;
}

/**
 * Returns monumental tight-cropped target height & proportional width for any painted building,
 * preserving exact aspect ratio across all 5 regional architectural sets and 4 Eras!
 */
export function getBuildingDrawMetrics(
  type: BuildingTypeId,
  size: number,
  archSet: ArchitectureSetId,
  era: EraIndex,
  raster?: HTMLCanvasElement | HTMLImageElement | null,
): {drawW: number; drawH: number; yAnchor: number} | null {
  const regSpec = resolveRegionalBuildingAsset(type, archSet);
  if (!regSpec) return null;

  const baseVisibleH: Partial<Record<BuildingTypeId, number>> = {
    cottage: 102,
    granary: 112,
    sawmill: 100,
    oreDepot: 102,
    timberWharf: 136,
    garrisonHall: 144,
    fletcherYard: 142,
    paddock: 140,
    forgeworks: 142,
    tradePost: 140,
    artificerYard: 144,
    lorehall: 148,
    academy: 146,
    stoneSpire: 168,
    keepHall: 208,
    citadel: 224,
    grandMonument: 236,
  };

  const targetH = baseVisibleH[type] ?? (size >= 4 ? 210 : size === 3 ? 142 : 104);
  const eraScale =
    type === 'grandMonument'
      ? 1.04
      : type === 'citadel'
        ? era >= 3
          ? 1.08
          : 1.0
        : ([0.88, 0.95, 1.03, 1.12][era] ?? 1.0);

  const fallbackRatio = getConfig(regSpec.aspectRatioKey) as number;
  const actualRatio = getRasterAspectRatio(raster, fallbackRatio);
  const drawH = targetH * eraScale;
  const drawW = drawH * actualRatio;
  const yAnchor = getBuildingYAnchor(type, size);
  return {drawW, drawH, yAnchor};
}

export interface UnitVisualSpec {
  mode: 'spritesheet' | 'static' | 'naval' | 'wagon' | 'roadster';
  assetKey: string;
  fallbackAspectRatio: number;
  baseFacing: 'right' | 'left';
  targetVisibleH: number;
  yAnchor: number;
  tierTone: TierArmorTone;
  tintMode: 'none' | 'dark_hull';
  cleanGreenFringe?: boolean;
  cleanFloorShadow?: boolean;
  isEliteCrest?: boolean;
}

/**
 * Unified visual resolver mapping every unit type & researched upgrade tier to its exact
 * painted raster PNG or animated spritesheet, facing direction, armor luster tone,
 * and calibrated tight-cropped visible height at zoom 1.0.
 */
export function resolveUnitVisualSpec(
  world: WorldState,
  u: UnitEntity,
): UnitVisualSpec {
  const def = UNIT_DEFS[u.type];
  const fState = getFaction(world, u.faction) ?? world.factions[0];
  const tier = getUnitTierIndex(fState, u.type);

  if (u.type === 'merchantWagon') {
    return {
      mode: 'wagon',
      assetKey: 'procedural_merchant_wagon',
      fallbackAspectRatio: 1.4,
      baseFacing: 'right',
      targetVisibleH: 48,
      yAnchor: 0.95,
      tierTone: 'none',
      tintMode: 'none',
    };
  }
  if (u.type === 'clockworkRoadster') {
    return {
      mode: 'roadster',
      assetKey: 'procedural_clockwork_roadster',
      fallbackAspectRatio: 1.5,
      baseFacing: 'right',
      targetVisibleH: 44,
      yAnchor: 0.95,
      tierTone: 'none',
      tintMode: 'none',
    };
  }

  // Naval Vessels (`ship_war_caravel.png`, scaled cleanly by vessel class & upgrade tier)
  if (def.domain === 'naval') {
    const ratio = getConfig('assetShipWarCaravelAspectRatio') as number;
    let visH = def.renderHeight;
    let tierTone: TierArmorTone = 'none';
    let tintMode: 'none' | 'dark_hull' = 'none';
    if (u.type === 'fishingSkiff') {
      visH = 56;
    } else if (u.type === 'powderSkiff') {
      visH = tier === 0 ? 56 : tier === 1 ? 62 : 68;
      tierTone = tier >= 2 ? 'silver_gold' : tier === 1 ? 'bright_steel' : 'none';
    } else if (u.type === 'merchantBrig') {
      visH = 74;
    } else if (u.type === 'transportBarge') {
      visH = 76;
    } else if (u.type === 'flameBarge') {
      visH = tier === 0 ? 74 : tier === 1 ? 79 : 85;
      tintMode = 'dark_hull';
      tierTone = tier >= 2 ? 'silver_gold' : tier === 1 ? 'bright_steel' : 'none';
    } else if (u.type === 'warCutter') {
      visH = tier === 0 ? 74 : tier === 1 ? 83 : 92;
      tierTone = tier >= 2 ? 'silver_gold' : tier === 1 ? 'bright_steel' : 'none';
    } else if (u.type === 'dragonship') {
      visH = 90;
      tierTone = 'silver_gold';
    } else if (u.type === 'bombardCaravel') {
      visH = tier >= 1 ? 96 : 92;
      tintMode = 'dark_hull';
      tierTone = tier >= 1 ? 'silver_gold' : 'iron';
    }
    return {
      mode: 'naval',
      assetKey: 'ship_war_caravel',
      fallbackAspectRatio: ratio,
      baseFacing: 'right',
      targetVisibleH: visH,
      yAnchor: 0.84,
      tierTone,
      tintMode,
      isEliteCrest: tier >= 2 || u.type === 'dragonship' || u.type === 'bombardCaravel',
    };
  }

  // NEW PAINTED UNIT CLASS OVERRIDES BY UPGRADE TIER & SPECIALIST CLASS!
  if (u.type === 'swordsman') {
    if (tier >= 3) {
      // Tier 3 Royal Guard -> Gleaming full-plate Sovereign knight PNG!
      return {
        mode: 'static',
        assetKey: 'unit_royal_guard',
        fallbackAspectRatio: getConfig('assetRoyalGuardAspectRatio') as number,
        baseFacing: 'right',
        targetVisibleH: 50, // ~43px knight stature + dark plinth anchored smoothly at boots
        yAnchor: 0.87,
        tierTone: 'none',
        tintMode: 'none',
        cleanFloorShadow: false,
        isEliteCrest: true,
      };
    }
    return {
      mode: 'spritesheet',
      assetKey: 'swordsman',
      fallbackAspectRatio: 1.0,
      baseFacing: 'right',
      targetVisibleH: tier === 0 ? 36 : tier === 1 ? 37 : 39,
      yAnchor: 0.96,
      tierTone: tier === 0 ? 'rustic' : tier === 1 ? 'iron' : 'bright_steel',
      tintMode: 'none',
      isEliteCrest: tier >= 2,
    };
  }

  if (u.type === 'lancer') {
    if (tier >= 2) {
      // Tier 2 Polearm Master -> Towering morion-helmed halberdier PNG!
      return {
        mode: 'static',
        assetKey: 'unit_polearm_master',
        fallbackAspectRatio: getConfig('assetPolearmMasterAspectRatio') as number,
        baseFacing: 'right',
        targetVisibleH: 54,
        yAnchor: 0.97,
        tierTone: 'none',
        tintMode: 'none',
        cleanFloorShadow: true,
        isEliteCrest: true,
      };
    }
    return {
      mode: 'spritesheet',
      assetKey: 'lancer',
      fallbackAspectRatio: 1.0,
      baseFacing: 'right',
      targetVisibleH: tier === 0 ? 48 : 51,
      yAnchor: 0.96,
      tierTone: tier === 0 ? 'rustic' : 'bright_steel',
      tintMode: 'none',
    };
  }

  if (u.type === 'bowman') {
    if (tier >= 1) {
      // Tier 1 Marksman & Tier 2 Steelbow -> Armored horizontal arbalest crossbowman PNG!
      return {
        mode: 'static',
        assetKey: 'unit_crossbowman',
        fallbackAspectRatio: getConfig('assetCrossbowmanAspectRatio') as number,
        baseFacing: 'right',
        targetVisibleH: tier >= 2 ? 39 : 37,
        yAnchor: 0.96,
        tierTone: tier >= 2 ? 'silver_gold' : 'iron',
        tintMode: 'none',
        cleanGreenFringe: true,
        cleanFloorShadow: true,
        isEliteCrest: tier >= 2,
      };
    }
    return {
      mode: 'spritesheet',
      assetKey: 'bowman',
      fallbackAspectRatio: 1.0,
      baseFacing: 'right',
      targetVisibleH: 36,
      yAnchor: 0.96,
      tierTone: 'none',
      tintMode: 'none',
    };
  }

  if (u.type === 'swiftRunner' || u.type === 'obsidianWarden') {
    const isObsidian = u.type === 'obsidianWarden';
    return {
      mode: 'static',
      assetKey: 'unit_obsidian_warden',
      fallbackAspectRatio: getConfig('assetObsidianWardenAspectRatio') as number,
      baseFacing: 'right',
      targetVisibleH: isObsidian ? 44 : tier >= 1 ? 39 : 37,
      yAnchor: 0.96,
      tierTone: isObsidian ? 'silver_gold' : tier >= 1 ? 'iron' : 'rustic',
      tintMode: 'none',
      cleanFloorShadow: true,
      isEliteCrest: isObsidian || tier >= 1,
    };
  }

  if (u.type === 'powderSapper') {
    return {
      mode: 'static',
      assetKey: 'unit_powder_sapper',
      fallbackAspectRatio: getConfig('assetPowderSapperAspectRatio') as number,
      baseFacing: 'right',
      targetVisibleH: 37,
      yAnchor: 0.96,
      tierTone: 'none',
      tintMode: 'none',
      cleanFloorShadow: true,
    };
  }

  // Animated spritesheet infantry, settlers, lorekeepers & high sovereigns
  if (def.isSpritesheet) {
    let visH = def.renderHeight;
    let tierTone: TierArmorTone = 'none';
    if (u.type === 'settler') visH = 32;
    else if (u.type === 'javelineer') {
      visH = tier >= 1 ? 38 : 36;
      tierTone = tier >= 1 ? 'bright_steel' : 'none';
    } else if (u.type === 'warbow') {
      visH = 42;
      tierTone = 'silver_gold';
    } else if (u.type === 'hatchetWarden') {
      visH = 42;
      tierTone = 'iron';
    } else if (u.type === 'oathswornRaider') {
      visH = 43;
      tierTone = 'bright_steel';
    } else if (u.type === 'highSovereign') {
      visH = 44;
      tierTone = 'silver_gold';
    } else if (u.type === 'lorekeeper') {
      visH = 38;
    }
    return {
      mode: 'spritesheet',
      assetKey: def.spriteKey,
      fallbackAspectRatio: 1.0,
      baseFacing: def.baseFacing,
      targetVisibleH: visH,
      yAnchor: 0.96,
      tierTone,
      tintMode: 'none',
      isEliteCrest:
        u.type === 'warbow' ||
        u.type === 'hatchetWarden' ||
        u.type === 'oathswornRaider',
    };
  }

  // Static painted PNGs: ALL CAVALRY (58-66px visible!), WAR TUSKERS (78-86px!), SIEGE (62-96px!), MATCHLOCK MARKSMAN (38px)
  const isUnpackedCat = u.type === 'catapult' && !u.packed;
  const assetKey = isUnpackedCat ? 'siege_catapult_unpacked' : def.spriteKey;
  const ratioKey = isUnpackedCat
    ? 'assetCatapultUnpackedAspectRatio'
    : def.aspectRatioKey;
  const fallbackRatio = ratioKey ? (getConfig(ratioKey) as number) : 1.0;

  let visH = def.renderHeight;
  let tierTone: TierArmorTone = 'none';
  let yAnchor = 0.95;

  if (u.type === 'outrider') {
    visH = tier === 0 ? 58 : tier === 1 ? 61 : 64;
    tierTone = tier === 0 ? 'rustic' : tier === 1 ? 'iron' : 'silver_gold';
  } else if (u.type === 'heavyLancer') {
    visH = tier === 0 ? 61 : tier === 1 ? 63 : 66;
    tierTone = tier === 0 ? 'iron' : tier === 1 ? 'dark_steel' : 'silver_gold';
  } else if (u.type === 'mountedArcher') {
    visH = tier >= 1 ? 62 : 59;
    tierTone = tier >= 1 ? 'bright_steel' : 'rustic';
  } else if (u.type === 'steppeHorsebow') {
    visH = 62;
    tierTone = 'silver_gold';
  } else if (u.type === 'imperialCuirassier') {
    visH = 65;
    tierTone = 'silver_gold';
  } else if (u.type === 'dromedaryRider') {
    visH = tier >= 1 ? 66 : 63;
    tierTone = tier >= 1 ? 'bright_steel' : 'none';
    yAnchor = 0.96;
  } else if (u.type === 'warTusker') {
    visH = tier >= 1 ? 83 : 78;
    tierTone = tier >= 1 ? 'dark_steel' : 'iron';
    yAnchor = 0.94;
  } else if (u.type === 'royalTusker') {
    visH = 86;
    tierTone = 'silver_gold';
    yAnchor = 0.94;
  } else if (u.type === 'catapult') {
    visH = isUnpackedCat ? 96 : 74;
    yAnchor = 0.92;
  } else if (u.type === 'stoneHurler') {
    visH = tier === 0 ? 70 : tier === 1 ? 76 : 82;
    tierTone = tier === 2 ? 'silver_gold' : tier === 1 ? 'iron' : 'none';
    yAnchor = 0.92;
  } else if (u.type === 'boltThrower') {
    visH = tier >= 1 ? 67 : 62;
    tierTone = tier >= 1 ? 'bright_steel' : 'none';
    yAnchor = 0.92;
  } else if (u.type === 'ironcladRam') {
    visH = 68;
    yAnchor = 0.92;
  } else if (u.type === 'fieldBombard') {
    visH = 64;
    yAnchor = 0.92;
  } else if (u.type === 'matchlockMarksman') {
    visH = 38;
    yAnchor = 0.96;
  }

  return {
    mode: 'static',
    assetKey,
    fallbackAspectRatio: fallbackRatio,
    baseFacing: def.baseFacing,
    targetVisibleH: visH,
    yAnchor,
    tierTone,
    tintMode: 'none',
    cleanFloorShadow: true,
    isEliteCrest:
      tier >= 2 ||
      u.type === 'royalTusker' ||
      u.type === 'imperialCuirassier' ||
      u.type === 'steppeHorsebow',
  };
}

// ============================================================================
// MAIN ISOMETRIC WORLD RENDERER
// ============================================================================

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  assets: Record<string, HTMLImageElement | null>,
  pack: SpriteRendererPack,
  canvasW: number,
  canvasH: number,
  selectionBox: {x0: number; y0: number; x1: number; y1: number} | null,
): void {
  pack.tintsThisFrame = 0;
  pack.cleansThisFrame = 0;
  pack.rasterBank.bakesThisFrame = 0;
  pack.rasterBank.bakeMsThisFrame = 0;
  pack.rasterBank.warmupMode =
    !pack.terrainCache ||
    pack.terrainCache.terrainVersion !== world.terrainVersion ||
    pack.terrainCache.chunks.size < 8;
  if (pack.archStampDiplomacyMode !== Boolean(world.diplomacyColors)) {
    pack.archStampCache.clear();
    pack.archStampDiplomacyMode = Boolean(world.diplomacyColors);
  }

  // Dark highland void framing outer map edges (opaque full-frame fill replaces redundant clearRect)
  ctx.fillStyle = THEME.fogUnexplored;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const cam = world.camera;
  if (!Number.isFinite(cam.zoom) || cam.zoom <= 0.05) cam.zoom = 1;
  if (!Number.isFinite(cam.x) || !Number.isFinite(cam.y)) {
    const center = gridToWorld(world.mapWidth * 0.5, world.mapHeight * 0.5, 0);
    cam.x = center.wx;
    cam.y = center.wy;
  }
  const shakeX =
    cam.shakeTimer > 0 ? (Math.random() - 0.5) * cam.shakeIntensity * 2 : 0;
  const shakeY =
    cam.shakeTimer > 0 ? (Math.random() - 0.5) * cam.shakeIntensity * 2 : 0;

  ctx.save();
  ctx.translate(canvasW * 0.5 + shakeX, canvasH * 0.5 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  // Compute visible world bounds for fast culling
  const halfW = (canvasW * 0.5) / cam.zoom + TILE_W * 3;
  const halfH = (canvasH * 0.5) / cam.zoom + TILE_H * 5;
  const minWx = cam.x - halfW;
  const maxWx = cam.x + halfW;
  const minWy = cam.y - halfH;
  const maxWy = cam.y + halfH;

  // 1. Blit Pre-Rendered Offscreen Terrain Cache Slice + Dynamic Water Ripples + Batched Fog
  drawTerrainFromCache(ctx, world, pack, minWx, maxWx, minWy, maxWy);

  // 1b. Glowing Peace Treaty Border (Midline for 1v1, Hostile Sanctuary Perimeters for 3-6 players)
  if (isTreatyActive(world)) {
    const pulse = 0.55 + 0.35 * Math.sin(world.elapsedTime * 3.5);
    ctx.save();
    if (world.factions.length === 2) {
      const pTop = gridToWorld(0, 0, 0);
      const pBot = gridToWorld(world.mapWidth, world.mapHeight, 0);
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -world.elapsedTime * 24;
      ctx.beginPath();
      ctx.moveTo(pTop.wx, pTop.wy);
      ctx.lineTo(pBot.wx, pBot.wy);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.4)';
      ctx.lineWidth = 9;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(pTop.wx, pTop.wy);
      ctx.lineTo(pBot.wx, pBot.wy);
      ctx.stroke();
    } else {
      const r = world.treatyZoneRadius;
      ctx.strokeStyle = `rgba(253, 224, 71, ${(pulse * 0.8).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -world.elapsedTime * 20;
      for (const hf of world.factions) {
        if (hf.eliminated || !isHostile(world, hf.id, getLocalFactionId(world))) continue;
        const c = gridToWorld(hf.baseGx, hf.baseGy, 0);
        ctx.beginPath();
        ctx.ellipse(c.wx, c.wy, Math.max(0, r * TILE_W * 0.72), Math.max(0, r * TILE_H * 0.72), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // 2. Draw Expanding Ground Command Markers & Queued Waypoint / Patrol Routes
  drawCommandMarkers(ctx, world);
  drawSelectedWaypointQueues(ctx, world);

  // 3. Draw Croplands, Crumbling Rubble Piles & Fallen-Body Fades (felled stumps are pre-baked in 16x16 terrain chunks)
  for (const b of world.buildings) {
    if (b.type !== 'cropland') continue;
    const cx = b.tx + b.size * 0.5;
    const cy = b.ty + b.size * 0.5;
    if (isHostile(world, b.faction, getLocalFactionId(world)) && !isTileVisibleToPlayer(world, cx, cy)) continue;
    drawCropland(ctx, world, b);
  }
  if (!getEnvironmentAtlas()) {
    drawFelledStumps(ctx, world, minWx, maxWx, minWy, maxWy);
  }
  drawRubblePiles(ctx, world, minWx, maxWx, minWy, maxWy);
  drawFallenBodies(ctx, world, minWx, maxWx, minWy, maxWy);

  // 4. Strict Foot-Y Isometric Depth-Sorted Render Queue + Lightweight Behind-Building/Tree Occluder Boxes
  type DrawItem = {
    depth: number;
    tie: number;
    draw: () => void;
  };
  type OccluderBox = {
    depth: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  type PlayerUnitDrawRecord = {
    u: UnitEntity;
    wx: number;
    wy: number;
    depth: number;
  };
  const queue: DrawItem[] = [];
  const occluders: OccluderBox[] = [];
  const playerUnitsOnScreen: PlayerUnitDrawRecord[] = [];

  const mw = world.mapWidth;
  const mh = world.mapHeight;

  // Resources (trees, berries, gold, stone, fish) — zero-allocation inline projection & fast viewport cull
  const hwR = TILE_W * 0.5;
  const hhR = TILE_H * 0.5;
  for (let ri = 0; ri < world.resources.length; ri++) {
    const r = world.resources[ri];
    const rtx = r.gx < 0 ? 0 : r.gx >= mw ? mw - 1 : r.gx | 0;
    const rty = r.gy < 0 ? 0 : r.gy >= mh ? mh - 1 : r.gy | 0;
    const cellIdx = rty * mw + rtx;
    const fState = world.fog[cellIdx];
    if (fState === 0) continue;
    const elev = world.elevation[cellIdx];
    const wx = (r.gx - r.gy) * hwR;
    if (wx < minWx || wx > maxWx) continue;
    const wy = (r.gx + r.gy) * hhR - elev * ELEVATION_STEP_PX;
    if (wy < minWy || wy > maxWy) continue;
    const isFish = r.kind === 'shoreFish' || r.kind === 'deepFish';
    const rDepth = isFish ? r.gx + r.gy - 0.5 : r.gx + r.gy;
    if (r.kind === 'tree') {
      occluders.push({
        depth: rDepth,
        minX: wx - 26,
        maxX: wx + 26,
        minY: wy - 84,
        maxY: wy - 4,
      });
    }
    queue.push({
      depth: rDepth,
      tie: (isFish ? -1 : 0.1) + ri * 1e-5,
      draw: () => drawResourceNode(ctx, world, r, wx, wy, assets, pack, fState === 1),
    });
  }

  // Golden Crownstones lying on the ground
  for (let ci = 0; ci < world.crownstones.length; ci++) {
    const cs = world.crownstones[ci];
    if (cs.carrierUnitId || cs.garrisonedBuildingId) continue;
    const cstx = Math.max(0, Math.min(mw - 1, Math.floor(cs.gx)));
    const csty = Math.max(0, Math.min(mh - 1, Math.floor(cs.gy)));
    const fState = world.fog[csty * mw + cstx];
    if (fState === 0) continue;
    const elev = getElevationAt(world, cs.gx, cs.gy);
    const {wx, wy} = gridToWorld(cs.gx, cs.gy, elev);
    if (wx < minWx || wx > maxWx || wy < minWy || wy > maxWy) continue;
    queue.push({
      depth: cs.gx + cs.gy,
      tie: 0.25 + ci * 1e-5,
      draw: () => drawGoldenCrownstone(ctx, world, cs, wx, wy, fState === 1),
    });
  }

  // Wildlife
  for (let wi = 0; wi < world.wildlife.length; wi++) {
    const w = world.wildlife[wi];
    if (!isTileVisibleToPlayer(world, w.gx, w.gy)) continue;
    const elev = getElevationAt(world, w.gx, w.gy);
    const {wx, wy} = gridToWorld(w.gx, w.gy, elev);
    if (wx < minWx || wx > maxWx || wy < minWy || wy > maxWy) continue;
    queue.push({
      depth: w.gx + w.gy,
      tie: 0.4 + wi * 1e-5,
      draw: () => drawWildlife(ctx, world, w, wx, wy, assets, pack),
    });
  }

  // Live Buildings (exact footprint center depth cx + cy so units pass smoothly behind and in front!)
  for (let bi = 0; bi < world.buildings.length; bi++) {
    const b = world.buildings[bi];
    if (b.type === 'cropland') continue;
    const cx = b.tx + b.size * 0.5;
    const cy = b.ty + b.size * 0.5;
    const btx = Math.max(0, Math.min(mw - 1, Math.floor(cx)));
    const bty = Math.max(0, Math.min(mh - 1, Math.floor(cy)));
    const fState = world.fog[bty * mw + btx];
    if (isHostile(world, b.faction, getLocalFactionId(world)) && fState !== 2) continue;
    if (b.faction === NEUTRAL_FACTION && fState === 0) continue;
    const elev = getElevationAt(world, cx, cy);
    const {wx, wy} = gridToWorld(cx, cy, elev);
    if (wx < minWx - 320 || wx > maxWx + 320 || wy < minWy - 380 || wy > maxWy + 220) continue;
    const footDepth = b.type === 'fishWeir' ? cx + cy - 0.4 : cx + cy;
    if (b.type !== 'fishWeir' && b.type !== 'tradeBuoy') {
      const owner = getFaction(world, b.faction);
      const bEra = owner ? owner.era : b.eraVisual;
      const bArch = getFactionArchSet(world, b.faction);
      const metrics = getBuildingDrawMetrics(b.type, b.size, bArch, bEra);
      if (metrics) {
        occluders.push({
          depth: footDepth,
          minX: wx - metrics.drawW * 0.4,
          maxX: wx + metrics.drawW * 0.4,
          minY: wy - metrics.drawH * metrics.yAnchor + 6,
          maxY: wy + metrics.drawH * (1 - metrics.yAnchor) - 4,
        });
      } else {
        const halfW = b.size >= 2 ? 36 : 22;
        const topH = b.type === 'fortressGate' || b.type === 'lookoutPost' ? 74 : 46;
        occluders.push({
          depth: footDepth,
          minX: wx - halfW,
          maxX: wx + halfW,
          minY: wy - topH,
          maxY: wy + 4,
        });
      }
    }
    queue.push({
      depth: footDepth,
      tie: 0.5 + bi * 1e-5,
      draw: () =>
        drawBuilding(
          ctx,
          world,
          b,
          wx,
          wy,
          assets,
          pack,
          world.selectedBuildingIds.includes(b.id) || world.selectedBuildingId === b.id,
          b.faction === NEUTRAL_FACTION && fState === 1,
        ),
    });
  }

  // Last-known enemy Memory Buildings in dimmed Fog (state 1)
  const memList = Object.values(world.memoryBuildings);
  for (let mi = 0; mi < memList.length; mi++) {
    const mem = memList[mi];
    const cx = mem.tx + mem.size * 0.5;
    const cy = mem.ty + mem.size * 0.5;
    const mtx = Math.max(0, Math.min(mw - 1, Math.floor(cx)));
    const mty = Math.max(0, Math.min(mh - 1, Math.floor(cy)));
    const fState = world.fog[mty * mw + mtx];
    if (fState !== 1) continue;
    const elev = getElevationAt(world, cx, cy);
    const {wx, wy} = gridToWorld(cx, cy, elev);
    if (wx < minWx - 320 || wx > maxWx + 320 || wy < minWy - 380 || wy > maxWy + 220) continue;
    queue.push({
      depth: cx + cy,
      tie: 0.45 + mi * 1e-5,
      draw: () => drawMemoryBuilding(ctx, world, mem, wx, wy, assets, pack),
    });
  }

  // Units (exact ground-foot base Y = gx + gy with deterministic tie-breaking!)
  for (let ui = 0; ui < world.units.length; ui++) {
    const u = world.units[ui];
    if (u.garrisonedInId) continue;
    if (isHostile(world, u.faction, getLocalFactionId(world)) && !isTileVisibleToPlayer(world, u.gx, u.gy)) continue;
    const elev = getElevationAt(world, u.gx, u.gy);
    const {wx, wy} = gridToWorld(u.gx, u.gy, elev);
    if (wx < minWx || wx > maxWx || wy < minWy || wy > maxWy) continue;
    const selected = world.selectedUnitIds.includes(u.id);
    const uDepth = u.gx + u.gy;
    if (u.faction === getLocalFactionId(world) && !u.dying) {
      playerUnitsOnScreen.push({u, wx, wy, depth: uDepth});
    }
    queue.push({
      depth: uDepth,
      tie: 0.7 + ui * 1e-5,
      draw: () => drawUnit(ctx, world, u, wx, wy, assets, pack, selected),
    });
  }

  queue.sort((a, b) => (a.depth !== b.depth ? a.depth - b.depth : a.tie - b.tie));
  for (const item of queue) {
    item.draw();
  }

  // 4b. Lightweight X-Ray Team Silhouette Pass for Player Units & Settlers Occluded Behind Buildings or Tall Trees
  if (occluders.length > 0 && playerUnitsOnScreen.length > 0) {
    drawOccludedPlayerSilhouettes(ctx, world, playerUnitsOnScreen, occluders, assets, pack);
  }

  // 5. Radiant Lorekeeper Harmonic Rallying Beams, Projectiles, Particles, Ambient Sky Birds, Map Flares & Floating Text
  drawHarmonicBeams(ctx, world);
  drawProjectiles(ctx, world);
  drawParticles(ctx, world);
  drawAmbientLife(ctx, world, minWx, maxWx, minWy, maxWy);
  drawMapFlares(ctx, world);
  drawFloatingTexts(ctx, world);

  // 5b. Spy Network Pulsing Golden Beacons over ALL Hostile High Sovereigns
  if (world.spyRevealTimer > 0 && isCrownGuardActive(world)) {
    const pulse = (world.elapsedTime * 1.8) % 1;
    for (const f of world.factions) {
      if (f.eliminated || !isHostile(world, f.id, getLocalFactionId(world))) continue;
      const rivalLoc = getSovereignLocation(world, f.id);
      if (!rivalLoc) continue;
      const elev = getElevationAt(world, rivalLoc.gx, rivalLoc.gy);
      const pt = gridToWorld(rivalLoc.gx, rivalLoc.gy, elev);
      const fCol = getFactionColors(world, f.id);
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - pulse).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(pt.wx, pt.wy, Math.max(0, 22 + pulse * 44), Math.max(0, 11 + pulse * 22), 0, 0, Math.PI * 2);
      ctx.stroke();
      drawCrownEmblem(ctx, pt.wx, pt.wy - (rivalLoc.building ? 86 : 74), 1.35, '#FDE047', fCol.primary);
      ctx.restore();
    }
  }

  // 6. Rally Point lines for all selected player production buildings
  const rallyIds =
    world.selectedBuildingIds.length > 0
      ? world.selectedBuildingIds
      : world.selectedBuildingId
        ? [world.selectedBuildingId]
        : [];
  for (const bid of rallyIds) {
    const sb = world.buildings.find(
      (b) => b.id === bid && b.faction === getLocalFactionId(world) && b.built,
    );
    if (sb && BUILDING_DEFS[sb.type].trains) {
      const start = gridToWorld(
        sb.tx + sb.size * 0.5,
        sb.ty + sb.size * 0.5,
        getElevationAt(world, sb.tx + sb.size * 0.5, sb.ty + sb.size * 0.5),
      );
      const end = gridToWorld(
        sb.rallyGx,
        sb.rallyGy,
        getElevationAt(world, sb.rallyGx, sb.rallyGy),
      );
      const pCol = getFactionColors(world, getLocalFactionId(world));
      ctx.save();
      ctx.strokeStyle = `${pCol.light}B8`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(start.wx, start.wy);
      ctx.lineTo(end.wx, end.wy);
      ctx.stroke();
      ctx.setLineDash([]);
      // Planted fluttering team pennant flag at Rally Point
      const flutter1 = Math.sin(world.elapsedTime * 6.5 + end.wx * 0.08) * 2.2;
      const flutter2 = Math.cos(world.elapsedTime * 8.2 + end.wy * 0.08) * 1.6;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.ellipse(end.wx, end.wy + 1, 7.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = THEME.brassBright;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(end.wx, end.wy, 5.5, 2.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Brass flagpole
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(end.wx, end.wy);
      ctx.lineTo(end.wx, end.wy - 25);
      ctx.stroke();
      // Fluttering team pennant with gold trim
      ctx.fillStyle = pCol.primary;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(end.wx, end.wy - 25);
      ctx.quadraticCurveTo(end.wx + 8, end.wy - 23 + flutter1, end.wx + 16, end.wy - 20 + flutter2);
      ctx.lineTo(end.wx + 12, end.wy - 16 + flutter2 * 0.6);
      ctx.quadraticCurveTo(end.wx + 6, end.wy - 14 + flutter1 * 0.5, end.wx, end.wy - 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = THEME.brassBright;
      ctx.beginPath();
      ctx.arc(end.wx, end.wy - 26, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 7. Building Placement Footprint Preview
  if (world.placement) {
    drawPlacementPreview(ctx, world);
  }

  ctx.restore();

  // 8. Screen-Space Crisp White-and-Gold Selection Drag Box
  if (selectionBox) {
    const x = Math.min(selectionBox.x0, selectionBox.x1);
    const y = Math.min(selectionBox.y0, selectionBox.y1);
    const w = Math.abs(selectionBox.x1 - selectionBox.x0);
    const h = Math.abs(selectionBox.y1 - selectionBox.y0);
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x, y, w, h);
    if (w > 4 && h > 4) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    }
    ctx.restore();
  }
}

// ============================================================================
// CRASH-FREE LAZILY-BAKED 16×16 CHUNKED TERRAIN CACHE (LRU, 64×64 TO 400×400!)
// ============================================================================

const TERRAIN_CHUNK_TILES = 16;
const MAX_CACHED_TERRAIN_CHUNKS = 96;

function createChunkedTerrainCache(world: WorldState): ChunkedTerrainCache {
  // Pre-warm the offscreen painterly environment atlas ONCE at match start (< 12ms)
  getEnvironmentAtlas();
  const maxDim = Math.max(world.mapWidth, world.mapHeight);
  // Crisp chunk resolution without ever exceeding browser canvas limits even on 400×400!
  const scale = maxDim >= 280 ? 0.6 : maxDim >= 180 ? 0.72 : 0.85;
  return {
    terrainVersion: world.terrainVersion,
    mapWidth: world.mapWidth,
    mapHeight: world.mapHeight,
    chunkSize: TERRAIN_CHUNK_TILES,
    scale,
    chunks: new Map(),
  };
}

function bakeTerrainChunk(
  world: WorldState,
  cache: ChunkedTerrainCache,
  cx: number,
  cy: number,
): TerrainChunkEntry | null {
  if (typeof document === 'undefined') return null;
  const w = world.mapWidth;
  const h = world.mapHeight;
  const cs = cache.chunkSize;
  const x0 = cx * cs;
  const y0 = cy * cs;
  const x1 = Math.min(w, x0 + cs);
  const y1 = Math.min(h, y0 + cs);
  const cw = x1 - x0;
  const ch = y1 - y0;
  if (cw <= 0 || ch <= 0) return null;

  const hw = TILE_W * 0.5;
  const hh = TILE_H * 0.5;
  const padX = TILE_W;
  const padTop = ELEVATION_STEP_PX * 3 + TILE_H;
  const padBot = TILE_H * 2;

  const minWx = (x0 - y1) * hw - padX;
  const maxWx = (x1 - y0) * hw + padX;
  const minWy = (x0 + y0) * hh - padTop;
  const maxWy = (x1 + y1) * hh + padBot;
  const worldWidth = maxWx - minWx;
  const worldHeight = maxWy - minWy;
  const originX = minWx;
  const originY = minWy;

  const scale = cache.scale;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(worldWidth * scale));
  canvas.height = Math.max(1, Math.ceil(worldHeight * scale));
  const octx = canvas.getContext('2d');
  if (!octx) return null;

  octx.save();
  octx.scale(scale, scale);

  const atlas = getEnvironmentAtlas();
  const seed = world.mapSeed || 42;

  // Gather Keep Hall / village plaza hubs for worn packed-dirt aprons & gently radiating footpaths
  const plazaHubs: Array<{gx: number; gy: number}> = [];
  for (let i = 0; i < world.buildings.length; i++) {
    const b = world.buildings[i];
    if (b.type === 'keepHall') {
      plazaHubs.push({gx: b.tx + b.size * 0.5, gy: b.ty + b.size * 0.5});
    }
  }
  if (plazaHubs.length === 0) {
    for (let i = 0; i < world.factions.length; i++) {
      plazaHubs.push({gx: world.factions[i].baseGx, gy: world.factions[i].baseGy});
    }
  }

  // Deterministic helper: is tile (x, y) a worn packed-dirt Keep Hall apron or gently meandering footpath?
  const isDirtPathTile = (x: number, y: number, code: number, elev: number): boolean => {
    if (code !== TERRAIN_CODE.grass || elev > 0) return false;
    for (let i = 0; i < plazaHubs.length; i++) {
      const hub = plazaHubs[i];
      const dx = x + 0.5 - hub.gx;
      const dy = y + 0.5 - hub.gy;
      const dist = Math.hypot(dx, dy);
      const apronWob = (deterministicTileHash(x, y, seed + 13) - 0.5) * 0.9;
      if (dist + apronWob < 4.75) return true;
      if (dist < 9.2) {
        const ang = Math.atan2(dy, dx);
        const meander = Math.sin(dist * 0.52 + i * 1.4) * 0.16;
        const spoke = Math.abs(Math.cos((ang + meander) * 2.0)); // 4 gentle meandering dirt footpaths
        const wob = deterministicTileHash(x, y, seed + 19) * 0.22;
        if (spoke + wob > 0.94 && dist < 8.6) return true;
      }
    }
    return false;
  };

  const resolveSurfaceKey = (x: number, y: number): GroundSurfaceKey => {
    const idx = y * w + x;
    const code = world.terrain[idx];
    const elev = world.elevation[idx];
    if (code === TERRAIN_CODE.deep_water) return 'deep_water';
    if (code === TERRAIN_CODE.coastal_water) return 'coastal_water';
    if (code === TERRAIN_CODE.shallows) return 'shallows';
    if (code === TERRAIN_CODE.sand) return 'sand';
    if (code === TERRAIN_CODE.forest) return 'forest';
    if (isDirtPathTile(x, y, code, elev)) return 'dirt_path';
    if (elev >= 2) return 'grass_high';
    if (elev === 1) return 'grass_mid';
    return 'grass_low';
  };

  const surfaceToEdgeBlend = (surf: GroundSurfaceKey): EdgeBlendKey | null => {
    if (surf === 'sand') return 'sand';
    if (surf === 'forest') return 'forest';
    if (surf === 'dirt_path') return 'dirt';
    if (surf === 'shallows') return 'shallows';
    if (surf === 'coastal_water') return 'coastal';
    if (surf === 'deep_water') return 'deep';
    if (surf === 'grass_low' || surf === 'grass_mid' || surf === 'grass_high') return 'grass';
    return null;
  };

  const tileDrawOffX = hw + (atlas?.tilePadX ?? 4);
  const tileDrawOffY = hh + (atlas?.tilePadY ?? 4);

  // Pass 1: Pre-Baked Stepped Rocky Cliffs, Painterly Ground Tiles, Feathered Biome Edge Blending & Shoreline Decor
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = y * w + x;
      const code = world.terrain[idx];
      const elev = world.elevation[idx];
      const {wx, wy} = gridToWorld(x + 0.5, y + 0.5, elev);
      const px = wx - originX;
      const py = wy - originY;
      const hv = deterministicTileHash(x, y, seed);
      const isLand =
        code === TERRAIN_CODE.grass ||
        code === TERRAIN_CODE.sand ||
        code === TERRAIN_CODE.forest;

      // Pre-Baked Stepped Rocky Cliff Faces (where elevation drops) or subtle shoreline banks
      if (elev > 0) {
        const rightElev = x + 1 < w ? world.elevation[y * w + (x + 1)] : 0;
        const downElev = y + 1 < h ? world.elevation[(y + 1) * w + x] : 0;
        if (downElev < elev) {
          if (atlas) {
            drawBakedSteppedCliff(octx, atlas, px, py, 'sw', elev - downElev, hv, code === TERRAIN_CODE.sand);
          } else {
            drawSteppedRockyCliff(octx, px, py, 'sw', elev - downElev, hv, code === TERRAIN_CODE.sand);
          }
        }
        if (rightElev < elev) {
          if (atlas) {
            drawBakedSteppedCliff(octx, atlas, px, py, 'se', elev - rightElev, hv, code === TERRAIN_CODE.sand);
          } else {
            drawSteppedRockyCliff(octx, px, py, 'se', elev - rightElev, hv, code === TERRAIN_CODE.sand);
          }
        }
      } else if (isLand) {
        const rightCode = x + 1 < w ? world.terrain[y * w + (x + 1)] : code;
        const downCode = y + 1 < h ? world.terrain[(y + 1) * w + x] : code;
        if (downCode >= TERRAIN_CODE.shallows) {
          octx.fillStyle = '#AD9566';
          octx.beginPath();
          octx.moveTo(px - hw, py);
          octx.lineTo(px, py + hh);
          octx.lineTo(px, py + hh + 4.5);
          octx.lineTo(px - hw, py + 4.5);
          octx.closePath();
          octx.fill();
        }
        if (rightCode >= TERRAIN_CODE.shallows) {
          octx.fillStyle = '#806C47';
          octx.beginPath();
          octx.moveTo(px, py + hh);
          octx.lineTo(px + hw, py);
          octx.lineTo(px + hw, py + 4.5);
          octx.lineTo(px, py + hh + 4.5);
          octx.closePath();
          octx.fill();
        }
      }

      const surf = resolveSurfaceKey(x, y);
      if (atlas) {
        const variants = atlas.groundTiles[surf];
        const vIdx = Math.floor(hv * variants.length) % variants.length;
        octx.drawImage(variants[vIdx], px - tileDrawOffX, py - tileDrawOffY);

        // Seamless Feathered Organic Biome Edge Transitions across ALL biome borders!
        const neighbors: Array<{side: EdgeSide; nx: number; ny: number}> = [
          {side: 'topR', nx: x, ny: y - 1},
          {side: 'botR', nx: x + 1, ny: y},
          {side: 'botL', nx: x, ny: y + 1},
          {side: 'topL', nx: x - 1, ny: y},
        ];
        for (let ni = 0; ni < 4; ni++) {
          const nb = neighbors[ni];
          if (nb.nx < 0 || nb.ny < 0 || nb.nx >= w || nb.ny >= h) continue;
          const nElev = world.elevation[nb.ny * w + nb.nx];
          if (nElev !== elev) continue;
          const nSurf = resolveSurfaceKey(nb.nx, nb.ny);
          if (nSurf === surf) continue;
          const nCode = world.terrain[nb.ny * w + nb.nx];
          // Blend grass<->dirt, dirt<->sand, forest<->meadow, sand<->shallows, shallows<->coastal<->deep seamlessly!
          const allowBlend =
            (isLand && nCode < TERRAIN_CODE.shallows) ||
            (code === TERRAIN_CODE.sand && nCode === TERRAIN_CODE.shallows) ||
            (code === TERRAIN_CODE.shallows &&
              (nCode === TERRAIN_CODE.sand ||
                nCode === TERRAIN_CODE.grass ||
                nCode === TERRAIN_CODE.coastal_water)) ||
            (code === TERRAIN_CODE.coastal_water &&
              (nCode === TERRAIN_CODE.shallows ||
                nCode === TERRAIN_CODE.sand ||
                nCode === TERRAIN_CODE.deep_water)) ||
            (code === TERRAIN_CODE.deep_water && nCode === TERRAIN_CODE.coastal_water);
          if (!allowBlend) continue;
          const blendKey = surfaceToEdgeBlend(nSurf);
          if (blendKey) {
            const stampPair = atlas.edgeBlends[blendKey][nb.side];
            const edgeVar = ((x + y + ni) & 1);
            octx.drawImage(
              stampPair[edgeVar],
              px - tileDrawOffX,
              py - tileDrawOffY,
            );
          }
        }
      } else {
        const tDef = TERRAIN_DEFS[TERRAIN_BY_CODE[code] ?? 'grass'];
        octx.beginPath();
        octx.moveTo(px, py - hh);
        octx.lineTo(px + hw + 0.9, py);
        octx.lineTo(px, py + hh + 0.9);
        octx.lineTo(px - hw - 0.9, py);
        octx.closePath();
        octx.fillStyle = tDef.baseColor;
        octx.fill();
      }

      // Crisp Directional Hill Slopes: Warm Top-Left Sunlit Hill Wash & Cool-Umber Shaded Back Slope!
      if (elev > 0) {
        const upElev = y > 0 ? world.elevation[(y - 1) * w + x] : 0;
        const leftElev = x > 0 ? world.elevation[y * w + (x - 1)] : 0;
        const rightElev = x + 1 < w ? world.elevation[y * w + (x + 1)] : 0;
        const downElev = y + 1 < h ? world.elevation[(y + 1) * w + x] : 0;

        if (upElev < elev || leftElev < elev) {
          // Warm sunlit top-left highland slope sheen + crest highlight
          octx.fillStyle = 'rgba(250, 236, 166, 0.14)';
          octx.beginPath();
          octx.moveTo(px, py - hh);
          octx.lineTo(px + hw, py);
          octx.lineTo(px, py + hh);
          octx.lineTo(px - hw, py);
          octx.closePath();
          octx.fill();

          octx.strokeStyle = 'rgba(250, 240, 178, 0.50)';
          octx.lineWidth = 2.4;
          octx.beginPath();
          if (leftElev < elev) {
            octx.moveTo(px - hw, py);
            octx.lineTo(px, py - hh);
          }
          if (upElev < elev) {
            octx.moveTo(px, py - hh);
            octx.lineTo(px + hw, py);
          }
          octx.stroke();
        } else if (rightElev < elev && downElev < elev) {
          // Subtle cool-umber shaded back-slope depth wash on SE/SW escarpment edge
          octx.fillStyle = 'rgba(24, 34, 20, 0.10)';
          octx.beginPath();
          octx.moveTo(px, py - hh);
          octx.lineTo(px + hw, py);
          octx.lineTo(px, py + hh);
          octx.lineTo(px - hw, py);
          octx.closePath();
          octx.fill();
        }
      }

      // Shoreline Boulders, Pebbly Beaches & Green Shoreline Reeds on water-adjacent sand/grass tiles
      if (atlas && (code === TERRAIN_CODE.sand || code === TERRAIN_CODE.grass)) {
        const touchesWater =
          (y > 0 && world.terrain[(y - 1) * w + x] >= TERRAIN_CODE.shallows) ||
          (y + 1 < h && world.terrain[(y + 1) * w + x] >= TERRAIN_CODE.shallows) ||
          (x > 0 && world.terrain[y * w + (x - 1)] >= TERRAIN_CODE.shallows) ||
          (x + 1 < w && world.terrain[y * w + (x + 1)] >= TERRAIN_CODE.shallows);
        if (touchesWater && hv > 0.56) {
          const decIdx = Math.floor(deterministicTileHash(x, y, seed + 71) * atlas.shoreDecor.length);
          const dec = atlas.shoreDecor[decIdx];
          octx.drawImage(dec, px - dec.width * 0.5 + (hv - 0.78) * 14, py - dec.height * 0.68);
        }
      }
    }
  }

  // Pass 2: Bake Static Forest Canopy Shadows, Dark Rocky Underwater Fish Shoals & Felled Mossy Tree Stumps into the 16×16 Chunk!
  if (atlas) {
    for (let ri = 0; ri < world.resources.length; ri++) {
      const r = world.resources[ri];
      if (r.amount <= 0) continue;
      if (r.gx < x0 - 1 || r.gx > x1 + 1 || r.gy < y0 - 1 || r.gy > y1 + 1) continue;
      const elev = getElevationAt(world, r.gx, r.gy);
      const {wx, wy} = gridToWorld(r.gx, r.gy, elev);
      const px = wx - originX;
      const py = wy - originY;
      if (r.kind === 'tree') {
        octx.drawImage(
          atlas.canopyShadow,
          px - atlas.canopyShadow.width * 0.5,
          py - atlas.canopyShadow.height * 0.5 + 3,
        );
      } else if (r.kind === 'shoreFish' || r.kind === 'deepFish') {
        const isDeep = r.kind === 'deepFish';
        const radX = isDeep ? 24 : 17;
        const radY = isDeep ? 12 : 8.5;
        const rg = octx.createRadialGradient(px, py + 1, 2, px, py + 1, radX);
        rg.addColorStop(0, isDeep ? 'rgba(5, 22, 44, 0.58)' : 'rgba(9, 44, 52, 0.48)');
        rg.addColorStop(0.65, isDeep ? 'rgba(8, 36, 64, 0.26)' : 'rgba(14, 66, 72, 0.22)');
        rg.addColorStop(1, 'rgba(8, 38, 66, 0)');
        octx.fillStyle = rg;
        octx.beginPath();
        octx.ellipse(px, py + 1, radX, radY, 0, 0, TWO_PI);
        octx.fill();
        // Submerged dark rocky reef stones marking the fish shoal beneath the surface!
        octx.fillStyle = isDeep ? 'rgba(8, 30, 52, 0.55)' : 'rgba(18, 56, 58, 0.46)';
        octx.beginPath();
        octx.ellipse(px - 6, py + 1, 6.2, 3.0, -0.2, 0, TWO_PI);
        octx.ellipse(px + 5, py + 2.5, 5.4, 2.6, 0.15, 0, TWO_PI);
        octx.ellipse(px + 1, py - 2.2, 4.5, 2.2, 0.05, 0, TWO_PI);
        octx.fill();
      }
    }

    // Felled mossy tree stumps stamped cleanly into the chunk (zero per-frame cost!)
    for (let si = 0; si < world.felledStumps.length; si++) {
      const st = world.felledStumps[si];
      if (st.gx < x0 - 0.5 || st.gx > x1 + 0.5 || st.gy < y0 - 0.5 || st.gy > y1 + 0.5) continue;
      const elev = getElevationAt(world, st.gx, st.gy);
      const {wx, wy} = gridToWorld(st.gx, st.gy, elev);
      const px = wx - originX;
      const py = wy - originY;
      const stSprite = atlas.stumps[Math.abs(st.variant) % atlas.stumps.length];
      octx.drawImage(
        stSprite.canvas,
        px - stSprite.anchorX,
        py - stSprite.anchorY,
        stSprite.width,
        stSprite.height,
      );
    }
  }

  octx.restore();

  return {
    key: `${cx},${cy}`,
    cx,
    cy,
    canvas,
    originX,
    originY,
    worldWidth,
    worldHeight,
    scale,
  };
}

function drawFallbackChunkDirect(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const w = world.mapWidth;
  const hw = TILE_W * 0.5;
  const hh = TILE_H * 0.5;
  const step = 2;
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const idx = y * w + x;
      const code = world.terrain[idx];
      const elev = world.elevation[idx];
      const tDef = TERRAIN_DEFS[TERRAIN_BY_CODE[code] ?? 'grass'];
      const {wx, wy} = gridToWorld(x + step * 0.5, y + step * 0.5, elev);
      ctx.fillStyle =
        code === TERRAIN_CODE.grass && elev === 2
          ? '#849B62'
          : code === TERRAIN_CODE.grass && elev === 1
            ? '#6E8C54'
            : tDef.baseColor;
      ctx.beginPath();
      ctx.moveTo(wx, wy - hh * step);
      ctx.lineTo(wx + hw * step + 1, wy);
      ctx.lineTo(wx, wy + hh * step + 1);
      ctx.lineTo(wx - hw * step - 1, wy);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawTerrainFromCache(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  pack: SpriteRendererPack,
  minWx: number,
  maxWx: number,
  minWy: number,
  maxWy: number,
): void {
  const w = world.mapWidth;
  const h = world.mapHeight;

  if (
    !pack.terrainCache ||
    pack.terrainCache.terrainVersion !== world.terrainVersion ||
    pack.terrainCache.mapWidth !== w ||
    pack.terrainCache.mapHeight !== h
  ) {
    pack.terrainCache = createChunkedTerrainCache(world);
    pack.minimapCache = null;
    world.dirtyTerrainTiles.length = 0;
  } else if (world.dirtyTerrainTiles.length > 0) {
    const cs = pack.terrainCache.chunkSize;
    for (let i = 0; i < world.dirtyTerrainTiles.length; i++) {
      const {tx, ty} = world.dirtyTerrainTiles[i];
      const cx = Math.floor(tx / cs);
      const cy = Math.floor(ty / cs);
      pack.terrainCache.chunks.delete(`${cx},${cy}`);
      // Update any neighbor chunk whose border blending touches (tx, ty)
      if (tx % cs === 0 && cx > 0) pack.terrainCache.chunks.delete(`${cx - 1},${cy}`);
      if (tx % cs === cs - 1) pack.terrainCache.chunks.delete(`${cx + 1},${cy}`);
      if (ty % cs === 0 && cy > 0) pack.terrainCache.chunks.delete(`${cx},${cy - 1}`);
      if (ty % cs === cs - 1) pack.terrainCache.chunks.delete(`${cx},${cy + 1}`);
      if (pack.minimapCache) {
        patchMinimapTerrainTile(world, pack.minimapCache, tx, ty);
      }
    }
    world.dirtyTerrainTiles.length = 0;
  }

  // Compute tight visible grid window clamped strictly to [0 .. mapWidth-1] × [0 .. mapHeight-1]
  const hw = TILE_W * 0.5;
  const hh = TILE_H * 0.5;
  const c0 = worldToGrid(minWx, minWy);
  const c1 = worldToGrid(maxWx, minWy);
  const c2 = worldToGrid(minWx, maxWy);
  const c3 = worldToGrid(maxWx, maxWy);
  const minGx = Math.max(0, Math.floor(Math.min(c0.gx, c1.gx, c2.gx, c3.gx)) - 2);
  const maxGx = Math.min(w - 1, Math.ceil(Math.max(c0.gx, c1.gx, c2.gx, c3.gx)) + 2);
  const minGy = Math.max(0, Math.floor(Math.min(c0.gy, c1.gy, c2.gy, c3.gy)) - 2);
  const maxGy = Math.min(h - 1, Math.ceil(Math.max(c0.gy, c1.gy, c2.gy, c3.gy)) + 2);

  // Render strictly the visible 16×16 terrain chunks in back-to-front isometric painter's order
  const cache = pack.terrainCache;
  if (cache && minGx <= maxGx && minGy <= maxGy) {
    const cs = cache.chunkSize;
    const minCx = Math.max(0, Math.floor(minGx / cs));
    const maxCx = Math.min(Math.floor((w - 1) / cs), Math.floor(maxGx / cs));
    const minCy = Math.max(0, Math.floor(minGy / cs));
    const maxCy = Math.min(Math.floor((h - 1) / cs), Math.floor(maxGy / cs));
    let bakedThisFrame = 0;
    const isWarmup = cache.chunks.size < 8;
    const maxBakesPerFrame = isWarmup ? 6 : 2;
    const bakeBudgetMs = isWarmup ? 12.0 : 3.5;
    const chunkBakeStart = typeof performance !== 'undefined' ? performance.now() : 0;

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        // Quick isometric AABB reject for diagonal viewport corners
        const x0 = cx * cs;
        const y0 = cy * cs;
        const x1 = Math.min(w, x0 + cs);
        const y1 = Math.min(h, y0 + cs);
        const cMinWx = (x0 - y1) * hw - TILE_W;
        const cMaxWx = (x1 - y0) * hw + TILE_W;
        const cMinWy = (x0 + y0) * hh - 56;
        const cMaxWy = (x1 + y1) * hh + 48;
        if (cMaxWx < minWx || cMinWx > maxWx || cMaxWy < minWy || cMinWy > maxWy) {
          continue;
        }

        const key = `${cx},${cy}`;
        let entry = cache.chunks.get(key);
        if (entry) {
          // Refresh LRU recency
          cache.chunks.delete(key);
          cache.chunks.set(key, entry);
        } else if (
          bakedThisFrame < maxBakesPerFrame &&
          (bakedThisFrame === 0 ||
            typeof performance === 'undefined' ||
            performance.now() - chunkBakeStart < bakeBudgetMs)
        ) {
          const built = bakeTerrainChunk(world, cache, cx, cy);
          if (built) {
            bakedThisFrame++;
            cache.chunks.set(key, built);
            entry = built;
            while (cache.chunks.size > MAX_CACHED_TERRAIN_CHUNKS) {
              const oldestKey = cache.chunks.keys().next().value;
              if (oldestKey !== undefined) cache.chunks.delete(oldestKey);
              else break;
            }
          }
        }

        if (entry) {
          ctx.drawImage(
            entry.canvas,
            entry.originX,
            entry.originY,
            entry.worldWidth,
            entry.worldHeight,
          );
        } else {
          drawFallbackChunkDirect(ctx, world, x0, y0, x1, y1);
        }
      }
    }
  }

  if (minGx > maxGx || minGy > maxGy) return;

  // Dynamic stride when zoomed far out on Giant/Colossal maps so 60 FPS holds rock-solid!
  const visTiles = (maxGx - minGx + 1) * (maxGy - minGy + 1);
  const fxStep = visTiles > 8500 ? 2 : 1;

  // Dynamic animated water shimmer glints & pulsing white foaming shoreline edges
  // (Zero-allocation inline projection + tight rectangular screen culling!)
  const t = world.elapsedTime;
  const cullMinWx = minWx - hw * 2;
  const cullMaxWx = maxWx + hw * 2;
  const cullMinWy = minWy - hh * 3;
  const cullMaxWy = maxWy + hh * 3;

  ctx.save();
  // Pass A: Gently pulsing white foaming shoreline edges where Coastal/Deep Water meets Sand/Grass
  const foamPulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  ctx.strokeStyle = `rgba(241, 245, 249, ${(0.34 + foamPulse * 0.28).toFixed(2)})`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const inset = 0.08 + foamPulse * 0.06;
  const fogArr = world.fog;
  const terrArr = world.terrain;
  const elevArr = world.elevation;
  for (let y = minGy; y <= maxGy; y += fxStep) {
    const rowOff = y * w;
    for (let x = minGx; x <= maxGx; x += fxStep) {
      const idx = rowOff + x;
      if (fogArr[idx] === 0) continue;
      const code = terrArr[idx];
      if (code < TERRAIN_CODE.shallows) continue;
      const wx = (x - y) * hw;
      if (wx < cullMinWx || wx > cullMaxWx) continue;
      const wy = (x + y + 1) * hh;
      if (wy < cullMinWy || wy > cullMaxWy) continue;
      if (y > 0 && terrArr[idx - w] <= TERRAIN_CODE.forest) {
        const ox = -inset * hw;
        const oy = inset * hh;
        ctx.moveTo(wx + ox, wy - hh + oy);
        ctx.lineTo(wx + hw + ox, wy + oy);
      }
      if (x + 1 < w && terrArr[idx + 1] <= TERRAIN_CODE.forest) {
        const ox = -inset * hw;
        const oy = -inset * hh;
        ctx.moveTo(wx + hw + ox, wy + oy);
        ctx.lineTo(wx + ox, wy + hh + oy);
      }
      if (y + 1 < h && terrArr[idx + w] <= TERRAIN_CODE.forest) {
        const ox = inset * hw;
        const oy = -inset * hh;
        ctx.moveTo(wx + ox, wy + hh + oy);
        ctx.lineTo(wx - hw + ox, wy + oy);
      }
      if (x > 0 && terrArr[idx - 1] <= TERRAIN_CODE.forest) {
        const ox = inset * hw;
        const oy = inset * hh;
        ctx.moveTo(wx - hw + ox, wy + oy);
        ctx.lineTo(wx + ox, wy - hh + oy);
      }
    }
  }
  ctx.stroke();

  // Pass B: Soft horizontal water ripples
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let y = minGy; y <= maxGy; y += fxStep) {
    const rowOff = y * w;
    for (let x = minGx; x <= maxGx; x += fxStep) {
      const idx = rowOff + x;
      if (fogArr[idx] === 0) continue;
      const code = terrArr[idx];
      if (code < TERRAIN_CODE.shallows) continue;
      if (((x * 3 + y * 5) & 3) !== 0) continue;
      const wx = (x - y) * hw;
      if (wx < cullMinWx || wx > cullMaxWx) continue;
      const wy = (x + y + 1) * hh;
      if (wy < cullMinWy || wy > cullMaxWy) continue;
      const drift = Math.sin(t * 2.2 + x * 0.7 + y * 0.9) * 5;
      const len = code === TERRAIN_CODE.deep_water ? 12 : 8;
      ctx.moveTo(wx - len * 0.5 + drift, wy);
      ctx.lineTo(wx + len * 0.5 + drift, wy);
    }
  }
  ctx.stroke();

  // Pass C: Animated sunlit water shimmer glints across Coastal Water and Deep Water
  ctx.fillStyle = 'rgba(224, 242, 254, 0.52)';
  ctx.beginPath();
  for (let y = minGy; y <= maxGy; y += fxStep) {
    const rowOff = y * w;
    for (let x = minGx; x <= maxGx; x += fxStep) {
      const idx = rowOff + x;
      if (fogArr[idx] === 0) continue;
      const code = terrArr[idx];
      if (code !== TERRAIN_CODE.coastal_water && code !== TERRAIN_CODE.deep_water) continue;
      const wx = (x - y) * hw;
      if (wx < cullMinWx || wx > cullMaxWx) continue;
      const wy = (x + y + 1) * hh;
      if (wy < cullMinWy || wy > cullMaxWy) continue;
      const shimmer = Math.sin(t * 2.8 + x * 1.9 + y * 2.3);
      if (shimmer < 0.78) continue;
      const gxOff = ((x * 7 + y * 13) % 16) - 8;
      const gyOff = ((x * 11 + y * 5) % 8) - 4;
      const sz = (shimmer - 0.78) * 16;
      const px = wx + gxOff;
      const py = wy + gyOff;
      ctx.moveTo(px, py - sz * 0.45);
      ctx.lineTo(px + sz, py);
      ctx.lineTo(px, py + sz * 0.45);
      ctx.lineTo(px - sz, py);
      ctx.closePath();
    }
  }
  ctx.fill();
  ctx.restore();

  // Optional Isometric Terrain Grid Overlay (viewport-culled to [0..mapWidth-1] x [0..mapHeight-1])
  if (world.showTerrainGrid && visTiles <= 9000) {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 230, 200, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = minGy; y <= maxGy; y++) {
      const rowOff = y * w;
      for (let x = minGx; x <= maxGx; x++) {
        const idx = rowOff + x;
        if (fogArr[idx] === 0) continue;
        const code = terrArr[idx];
        if (code === TERRAIN_CODE.coastal_water || code === TERRAIN_CODE.deep_water) continue;
        const wx = (x - y) * hw;
        if (wx < cullMinWx || wx > cullMaxWx) continue;
        const elev = elevArr[idx];
        const wy = (x + y + 1) * hh - elev * ELEVATION_STEP_PX;
        if (wy < cullMinWy || wy > cullMaxWy) continue;
        ctx.moveTo(wx, wy - hh);
        ctx.lineTo(wx + hw, wy);
        ctx.lineTo(wx, wy + hh);
        ctx.lineTo(wx - hw, wy);
        ctx.closePath();
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // Batched 2-pass Fog of War overlay (zero-allocation + tight screen culling!)
  const fogStep = visTiles > 11000 ? 2 : 1;
  const fhw = hw * fogStep;
  const fhh = hh * fogStep;
  const halfStep = fogStep * 0.5;

  ctx.beginPath();
  let hasUnexplored = false;
  for (let y = minGy; y <= maxGy; y += fogStep) {
    const rowOff = y * w;
    for (let x = minGx; x <= maxGx; x += fogStep) {
      const idx = rowOff + x;
      if (fogArr[idx] !== 0) continue;
      const wx = (x - y) * hw;
      if (wx < cullMinWx || wx > cullMaxWx) continue;
      const elev = elevArr[idx];
      const wy = (x + y + halfStep * 2) * hh - elev * ELEVATION_STEP_PX;
      if (wy < cullMinWy || wy > cullMaxWy) continue;
      const skirtPad = elev * ELEVATION_STEP_PX + 14;
      ctx.moveTo(wx, wy - fhh - 3);
      ctx.lineTo(wx + fhw + 3.2, wy);
      ctx.lineTo(wx, wy + fhh + 3.2 + skirtPad);
      ctx.lineTo(wx - fhw - 3.2, wy);
      ctx.closePath();
      hasUnexplored = true;
    }
  }
  if (hasUnexplored) {
    ctx.fillStyle = THEME.fogUnexplored;
    ctx.fill();
  }

  ctx.beginPath();
  let hasDimmed = false;
  for (let y = minGy; y <= maxGy; y += fogStep) {
    const rowOff = y * w;
    for (let x = minGx; x <= maxGx; x += fogStep) {
      const idx = rowOff + x;
      if (fogArr[idx] !== 1) continue;
      const wx = (x - y) * hw;
      if (wx < cullMinWx || wx > cullMaxWx) continue;
      const elev = elevArr[idx];
      const wy = (x + y + halfStep * 2) * hh - elev * ELEVATION_STEP_PX;
      if (wy < cullMinWy || wy > cullMaxWy) continue;
      ctx.moveTo(wx, wy - fhh - 0.5);
      ctx.lineTo(wx + fhw + 0.8, wy);
      ctx.lineTo(wx, wy + fhh + 0.8);
      ctx.lineTo(wx - fhw - 0.8, wy);
      ctx.closePath();
      hasDimmed = true;
    }
  }
  if (hasDimmed) {
    ctx.fillStyle = THEME.fogDimmed;
    ctx.fill();
  }
}

// ============================================================================
// ENTITY RENDERERS
// ============================================================================

function drawResourceNode(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  r: ResourceNode,
  wx: number,
  wy: number,
  assets: Record<string, HTMLImageElement | null>,
  pack: SpriteRendererPack,
  dimmed: boolean,
): void {
  if (r.kind === 'shoreFish' || r.kind === 'deepFish') {
    const isDeep = r.kind === 'deepFish';
    const phase = world.elapsedTime * 2.6 + r.variant * 2.3 + (r.gx + r.gy) * 0.35;
    const ripple = (phase % 2.2) / 2.2;
    const ripple2 = ((phase + 1.1) % 2.2) / 2.2;
    ctx.save();
    if (dimmed) ctx.globalAlpha = 0.5;

    // Concentric expanding ripple rings on water surface
    for (const rp of [ripple, ripple2]) {
      ctx.strokeStyle = isDeep
        ? `rgba(103, 232, 249, ${((1 - rp) * 0.68).toFixed(2)})`
        : `rgba(224, 242, 254, ${((1 - rp) * 0.72).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(
        wx,
        wy,
        Math.max(0, 5 + rp * (isDeep ? 17 : 13)),
        Math.max(0, 2.5 + rp * (isDeep ? 8.5 : 6.5)),
        0,
        0,
        TWO_PI,
      );
      ctx.stroke();
    }

    // Subtle underwater swimming fish silhouettes over dark rocky shoal
    const swimCount = isDeep ? 3 : 2;
    ctx.fillStyle = isDeep ? 'rgba(14, 116, 144, 0.65)' : 'rgba(15, 118, 110, 0.5)';
    for (let i = 0; i < swimCount; i++) {
      const ang = phase * 1.05 + (i * TWO_PI) / swimCount;
      const fx = wx + Math.cos(ang) * (isDeep ? 10 : 7.5);
      const fy = wy + Math.sin(ang) * (isDeep ? 4.5 : 3.2);
      ctx.beginPath();
      ctx.ellipse(fx, fy, isDeep ? 4.6 : 3.6, isDeep ? 1.9 : 1.5, ang, 0, TWO_PI);
      ctx.fill();
    }

    // Animated splashing silvery fish arc leaping above the shoal
    const jumpCycle = (phase * 0.85) % 2.6;
    if (jumpCycle < 1.0) {
      const u = jumpCycle;
      const arcSpan = isDeep ? 16 : 12;
      const arcHeight = isDeep ? 14 : 10;
      const lx = wx - arcSpan * 0.5 + u * arcSpan;
      const ly = wy - Math.sin(u * Math.PI) * arcHeight;
      const slope = -Math.cos(u * Math.PI) * (arcHeight / Math.max(1, arcSpan)) * 2.2;
      const pitch = Math.atan2(slope, 1);

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(pitch);
      ctx.fillStyle = isDeep ? '#67E8F9' : '#F1F5F9';
      ctx.beginPath();
      ctx.ellipse(0, 0, isDeep ? 5.2 : 4.1, isDeep ? 2.1 : 1.7, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = isDeep ? '#38BDF8' : '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-8, -2.8);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-8, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (u < 0.2 || u > 0.8) {
        ctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(lx - 3, wy - 2, 1.5, 0, TWO_PI);
        ctx.arc(lx + 3, wy - 3, 1.3, 0, TWO_PI);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.56;

  if (r.kind === 'tree') {
    const {biome, index} = resolveTreeBiomeAndVariant(world, r.gx, r.gy, r.variant);
    const tx = Math.floor(r.gx);
    const ty = Math.floor(r.gy);
    const hv = deterministicTileHash(tx, ty, (world.mapSeed || 42) + 107);
    const hv2 = deterministicTileHash(tx, ty, (world.mapSeed || 42) + 311);
    const sizeVar = 0.88 + hv * 0.24; // Subtle natural ±12% variation
    const flipX = hv2 > 0.5 ? -1 : 1;

    // Bind real high-resolution painted PNG trees: Oak, Pine, and Coastal Date Palm!
    const treeAssetKey =
      biome === 'oak'
        ? 'resource_tree_oak'
        : biome === 'palm' || biome === 'bamboo'
          ? 'resource_tree_palm'
          : 'resource_tree_pine';
    const treeRatio =
      biome === 'oak'
        ? (getConfig('assetTreeOakAspectRatio') as number)
        : biome === 'palm' || biome === 'bamboo'
          ? (getConfig('assetTreePalmAspectRatio') as number)
          : (getConfig('assetTreePineAspectRatio') as number);
    const tintMode = biome === 'bamboo' ? 'emerald_bamboo' : 'none';
    const raster = getCleanResourceRaster(
      pack.rasterBank,
      treeAssetKey,
      assets[treeAssetKey],
      false,
      tintMode,
    );

    const swayRad =
      r.swayTimer && r.swayTimer > 0
        ? Math.sin(Math.min(1, r.swayTimer / 0.48) * Math.PI * 3.0) *
          Math.min(1, r.swayTimer / 0.48) *
          0.054 *
          (r.swayDir ?? 1)
        : 0;

    if (raster) {
      const baseH =
        biome === 'oak'
          ? 88
          : biome === 'palm' || biome === 'bamboo'
            ? 94
            : 96;
      const drawH = baseH * sizeVar;
      const drawW = drawH * getRasterAspectRatio(raster, treeRatio);
      const footOffY = biome === 'oak' ? 5 : 4;

      // Soft feathered ground contact shadow directly beneath painted trunk
      ctx.fillStyle = 'rgba(14, 24, 12, 0.34)';
      ctx.beginPath();
      ctx.ellipse(wx + 2, wy + 2, Math.max(2, drawW * 0.32), Math.max(1, drawW * 0.14), 0, 0, TWO_PI);
      ctx.fill();

      ctx.translate(wx, wy + footOffY);
      if (swayRad !== 0) ctx.rotate(swayRad);
      if (flipX < 0) ctx.scale(-1, 1);
      ctx.drawImage(raster, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
      return;
    }

    // Fallback while painted PNG streams asynchronously
    const atlas = getEnvironmentAtlas();
    if (atlas) {
      const list = atlas.trees[biome];
      const sp = list[index % list.length];
      ctx.translate(wx, wy);
      if (swayRad !== 0) ctx.rotate(swayRad);
      ctx.drawImage(sp.canvas, -sp.anchorX, -sp.anchorY, sp.width, sp.height);
      ctx.restore();
      return;
    }
  } else {
    // Real High-Resolution Painted Gold Seam, Stone Quarry & Berry Thicket PNGs with 3 Natural Depletion Stages!
    const stage = getResourceDepletionStage(r.amount, r.maxAmount);
    const stageScale = stage === 0 ? 1.0 : stage === 1 ? 0.8 : 0.6;
    const mirror = (Math.abs(r.variant) & 1) === 1 ? -1 : 1;

    const resAssetKey =
      r.kind === 'gold'
        ? 'resource_gold_seam'
        : r.kind === 'stone'
          ? 'resource_stone_quarry'
          : 'resource_berry_thicket';
    const resRatio =
      r.kind === 'gold'
        ? (getConfig('assetGoldSeamAspectRatio') as number)
        : r.kind === 'stone'
          ? (getConfig('assetStoneQuarryAspectRatio') as number)
          : (getConfig('assetBerryThicketAspectRatio') as number);
    const cleanGreen = r.kind === 'gold' || r.kind === 'stone';
    const raster = getCleanResourceRaster(
      pack.rasterBank,
      resAssetKey,
      assets[resAssetKey],
      cleanGreen,
      'none',
    );

    if (raster) {
      const baseH = r.kind === 'gold' ? 42 : r.kind === 'stone' ? 35 : 44;
      const drawH = baseH * stageScale;
      const drawW = drawH * getRasterAspectRatio(raster, resRatio);

      // Soft feathered ground contact shadow
      ctx.save();
      ctx.translate(wx, wy + 2);
      ctx.scale(Math.max(2, drawW * 0.46), Math.max(1, drawW * 0.2));
      const sg = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
      sg.addColorStop(0, 'rgba(14, 22, 14, 0.44)');
      sg.addColorStop(0.65, 'rgba(14, 22, 14, 0.20)');
      sg.addColorStop(1, 'rgba(14, 22, 14, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(wx, wy + 7 * stageScale);
      if (mirror < 0) ctx.scale(-1, 1);
      ctx.drawImage(raster, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();

      // Subtle sunlit specular sparkle glint on Gold Seams
      if (r.kind === 'gold' && !dimmed) {
        const shimmer = Math.sin(world.elapsedTime * 2.4 + r.gx * 1.7 + r.gy * 2.1);
        if (shimmer > 0.72) {
          const gAlpha = (shimmer - 0.72) / 0.28;
          const gx = wx + mirror * 3;
          const gy = wy - drawH * 0.48;
          const sz = 4.2 * gAlpha;
          ctx.fillStyle = `rgba(254, 249, 195, ${(0.85 * gAlpha).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(gx, gy - sz);
          ctx.lineTo(gx + sz * 0.3, gy - sz * 0.3);
          ctx.lineTo(gx + sz, gy);
          ctx.lineTo(gx + sz * 0.3, gy + sz * 0.3);
          ctx.lineTo(gx, gy + sz);
          ctx.lineTo(gx - sz * 0.3, gy + sz * 0.3);
          ctx.lineTo(gx - sz, gy);
          ctx.lineTo(gx - sz * 0.3, gy - sz * 0.3);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    const atlas = getEnvironmentAtlas();
    if (atlas) {
      const vIdx = Math.abs(r.variant) % 2;
      const sp =
        r.kind === 'gold'
          ? atlas.goldNodes[stage][vIdx]
          : r.kind === 'stone'
            ? atlas.stoneNodes[stage][vIdx]
            : atlas.berryNodes[stage][vIdx];
      ctx.drawImage(sp.canvas, wx - sp.anchorX, wy - sp.anchorY, sp.width, sp.height);
      ctx.restore();
      return;
    }
  }

  ctx.fillStyle =
    r.kind === 'tree'
      ? '#3F6A34'
      : r.kind === 'gold'
        ? '#EAB308'
        : r.kind === 'stone'
          ? '#CBD5E1'
          : '#BE123C';
  ctx.beginPath();
  ctx.ellipse(wx, wy - 12, r.kind === 'tree' ? 16 : 12, r.kind === 'tree' ? 22 : 9, 0, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawGoldenCrownstone(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cs: CrownstoneEntity,
  wx: number,
  wy: number,
  dimmed: boolean,
): void {
  const t = world.elapsedTime * 2.2 + cs.gx * 0.7;
  const pulse = 0.55 + 0.45 * Math.sin(t);
  const atlas = getEnvironmentAtlas();

  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.58;

  // Soft golden sunlit ground glow beneath the mossy stone plinth
  const auraGrad = ctx.createRadialGradient(wx, wy + 1, 2, wx, wy + 1, 18 + pulse * 4);
  auraGrad.addColorStop(0, `rgba(253, 224, 71, ${(0.28 + pulse * 0.16).toFixed(2)})`);
  auraGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.ellipse(wx, wy + 1, 18 + pulse * 4, 9 + pulse * 2, 0, 0, TWO_PI);
  ctx.fill();

  if (atlas) {
    const sp = atlas.crownstonePlinth;
    ctx.drawImage(sp.canvas, wx - sp.anchorX, wy - sp.anchorY, sp.width, sp.height);
  } else {
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.ellipse(wx, wy, 12, 6, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(wx - 6, wy - 16, 12, 12);
  }

  // Subtle rotating warm light glint atop the gilded reliquary coffer
  const gx = wx;
  const gy = wy - 24;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(t * 0.7);
  const rLong = 7 + pulse * 3;
  const rShort = 1.6;
  ctx.fillStyle = `rgba(254, 249, 195, ${(0.55 + pulse * 0.35).toFixed(2)})`;
  ctx.beginPath();
  ctx.moveTo(0, -rLong);
  ctx.lineTo(rShort, -rShort);
  ctx.lineTo(rLong, 0);
  ctx.lineTo(rShort, rShort);
  ctx.lineTo(0, rLong);
  ctx.lineTo(-rShort, rShort);
  ctx.lineTo(-rLong, 0);
  ctx.lineTo(-rShort, -rShort);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Two delicate floating golden motes
  ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
  for (let i = 0; i < 2; i++) {
    const ang = t * 1.1 + i * Math.PI;
    ctx.beginPath();
    ctx.arc(wx + Math.cos(ang) * 10, wy - 16 + Math.sin(ang) * 3.5, 1.3, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

function drawHarmonicBeams(ctx: CanvasRenderingContext2D, world: WorldState): void {
  const t = world.elapsedTime;
  for (const u of world.units) {
    if (u.dying || u.garrisonedInId || u.type !== 'lorekeeper' || !u.convertingTargetId) continue;
    const foe = world.units.find((x) => x.id === u.convertingTargetId && !x.dying && !x.garrisonedInId);
    if (!foe) continue;
    if (
      isHostile(world, u.faction, getLocalFactionId(world)) &&
      !isTileVisibleToPlayer(world, u.gx, u.gy) &&
      !isTileVisibleToPlayer(world, foe.gx, foe.gy)
    ) {
      continue;
    }
    const startW = gridToWorld(u.gx, u.gy, getElevationAt(world, u.gx, u.gy));
    const endW = gridToWorld(foe.gx, foe.gy, getElevationAt(world, foe.gx, foe.gy));
    const sx = startW.wx;
    const sy = startW.wy - 30;
    const ex = endW.wx;
    const ey = endW.wy - 22;
    const uCol = getFactionColors(world, u.faction);
    const beamColor = uCol.light;

    ctx.save();
    // Radiant harmonic beam glow
    ctx.strokeStyle = `${uCol.light}59`;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Oscillating harmonic wave core
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const bx = sx + (ex - sx) * f;
      const by = sy + (ey - sy) * f + Math.sin(f * Math.PI * 3 - t * 10) * 3.5 * Math.sin(f * Math.PI);
      if (i === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();

    // Glowing progress arc around target unit
    const prog = Math.max(0.05, Math.min(1, foe.convertProgress));
    ctx.strokeStyle = beamColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey - 16, 12, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * prog);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWildlife(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  w: WildlifeEntity,
  wx: number,
  wy: number,
  assets: Record<string, HTMLImageElement | null>,
  pack: SpriteRendererPack,
): void {
  const isStag = w.kind === 'stag';
  const isBoar = w.kind === 'wild_boar';
  const isMoving = w.alive && w.fsmState === 'MOVE';
  const dir = w.facingRight ? 1 : -1;
  const breathY =
    w.alive && !isMoving
      ? 1.008 + Math.sin(world.elapsedTime * IDLE_BREATH_FREQ + w.idlePhase) * 0.008
      : 1.0;

  // Soft feathered dark-olive ground contact shadow
  const srx = isStag ? 15.5 : isBoar ? 14 : 12;
  const sry = srx * 0.45;
  ctx.save();
  ctx.translate(wx, wy + 2);
  ctx.scale(srx, sry);
  const wSh = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
  wSh.addColorStop(0, 'rgba(18, 26, 14, 0.48)');
  wSh.addColorStop(0.55, 'rgba(18, 26, 14, 0.24)');
  wSh.addColorStop(1, 'rgba(18, 26, 14, 0)');
  ctx.fillStyle = wSh;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  // Render real painted animated wildlife spritesheets (Highland Ram, Wild Stag, and russet-tinted Wild Boar!)
  const renderer = isStag ? pack.wildlife.stag : pack.wildlife.ram;
  const sheetKey = isStag
    ? w.animState.currentAction === 'walk'
      ? 'wild_stag_quad_running'
      : 'wild_stag_quad_idle'
    : w.animState.currentAction === 'walk'
      ? 'highland_ram_quad_walk'
      : 'highland_ram_quad_idle';

  const processedSheet = getFactionTintedSpritesheet(
    pack.rasterBank,
    sheetKey,
    assets[sheetKey],
    '#14B8A6',
    'none',
    isBoar ? 'boar' : 'none',
  );

  const wMetrics = getSpritesheetFrameMetrics(processedSheet);
  const targetVisH = isStag ? 34 : isBoar ? 27 : 25;
  const drawSize = targetVisH / wMetrics.visHeightFrac;
  const scaleX = isBoar ? 1.08 : 1.0;
  const scaleY = isBoar ? 0.86 : 1.0;

  ctx.save();
  if (!w.alive) {
    ctx.globalAlpha = 0.7;
    ctx.translate(wx, wy + 2);
    ctx.scale(dir * scaleX, 0.52 * scaleY);
  } else {
    ctx.translate(wx, wy + 2);
    ctx.scale(dir * scaleX, breathY * scaleY);
  }

  if (processedSheet) {
    renderer.draw(
      ctx,
      w.animState,
      -drawSize * 0.5,
      -drawSize * wMetrics.footBottomFrac,
      drawSize,
      drawSize,
      {[sheetKey]: processedSheet},
      isStag ? '#9A5B32' : isBoar ? '#6B3B22' : '#E8DFCC',
    );
    // Crisp tiny curved pale-ivory tusks accent on Highland Boar so it reads unmistakably as a huntable wild boar!
    if (isBoar && w.alive) {
      ctx.strokeStyle = '#F7F1E1';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(10.5, -10.5);
      ctx.quadraticCurveTo(14.5, -9.8, 15.8, -13.4);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = isStag ? '#9A5B32' : isBoar ? '#6B3B22' : '#E8DFCC';
    ctx.beginPath();
    ctx.ellipse(0, -10, 11, 7, 0, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

function drawCropland(ctx: CanvasRenderingContext2D, world: WorldState, b: BuildingEntity): void {
  const cx = b.tx + b.size * 0.5;
  const cy = b.ty + b.size * 0.5;
  const elev = getElevationAt(world, cx, cy);
  const centerW = gridToWorld(cx, cy, elev);
  const pTop = gridToWorld(b.tx, b.ty, elev);
  const pRight = gridToWorld(b.tx + b.size, b.ty, elev);
  const pBot = gridToWorld(b.tx + b.size, b.ty + b.size, elev);
  const pLeft = gridToWorld(b.tx, b.ty + b.size, elev);

  const foodLeft = b.foodLeft ?? 0;
  const maxCap = Math.max(1, getEffectiveCroplandCapacity(world, b.faction));
  const foodRatio = Math.max(0, Math.min(1, foodLeft / maxCap));
  const age = b.cropAge ?? 14;
  // 4 Living Growth Phases + Harvested Stubble:
  // 0 = Dry pale harvested stubble (depleted)
  // 1 = Freshly plowed dark loam furrows
  // 2 = Sprouting pale-green seedling rows
  // 3 = Lush mid-green tall stalks
  // 4 = Dense gently swaying golden-amber ripe wheat rows (with live diagonal breeze shimmer!)
  const growthPhase: 0 | 1 | 2 | 3 | 4 = !b.built
    ? 1
    : foodLeft <= 0
      ? 0
      : age < 3.5
        ? 1
        : age < 7.0
          ? 2
          : age < 11.0
            ? 3
            : 4;

  ctx.save();

  // Stamp pre-baked 3x3 tilled dark loam soil / harvested stubble plot ONCE (scaled smoothly for legacy 2x2 saves!)
  const atlas = getEnvironmentAtlas();
  if (atlas) {
    const baseSprite = growthPhase === 0 ? atlas.croplandStubble3x3 : atlas.croplandLoam3x3;
    const sizeScale = b.size / 3;
    const drawW = baseSprite.width * sizeScale;
    const drawH = baseSprite.height * sizeScale;
    ctx.drawImage(
      baseSprite.canvas,
      centerW.wx - baseSprite.anchorX * sizeScale,
      centerW.wy - baseSprite.anchorY * sizeScale,
      drawW,
      drawH,
    );
  } else {
    ctx.beginPath();
    ctx.moveTo(pTop.wx, pTop.wy);
    ctx.lineTo(pRight.wx, pRight.wy);
    ctx.lineTo(pBot.wx, pBot.wy);
    ctx.lineTo(pLeft.wx, pLeft.wy);
    ctx.closePath();
    ctx.fillStyle = growthPhase === 0 ? '#7A6644' : '#4A311B';
    ctx.fill();
  }

  // Living crop foliage overlay for Phases 2, 3 & 4 (with live breeze sway & golden shimmer!)
  const t = world.elapsedTime;
  const rows = b.size >= 3 ? 11 : 8;
  const stalksPerRow = b.size >= 3 ? 8 : 6;
  const baseSway = Math.sin(t * 2.25 + b.tx * 0.65 + b.ty * 0.45) * 2.0;

  if (growthPhase === 2) {
    // Phase 2: Sprouting pale-green seedling shoots along furrows
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    for (let i = 1; i <= rows; i++) {
      const f = i / (rows + 1);
      const sx = pTop.wx + (pLeft.wx - pTop.wx) * f;
      const sy = pTop.wy + (pLeft.wy - pTop.wy) * f;
      const ex = pRight.wx + (pBot.wx - pRight.wx) * f;
      const ey = pRight.wy + (pBot.wy - pRight.wy) * f;
      for (let k = 1; k <= stalksPerRow; k++) {
        const u = k / (stalksPerRow + 1);
        const tx = sx + (ex - sx) * u;
        const ty = sy + (ey - sy) * u;
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - 1.3 + baseSway * 0.2, ty - 3.6);
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + 1.5 + baseSway * 0.2, ty - 3.1);
      }
    }
    ctx.stroke();
  } else if (growthPhase === 3) {
    // Phase 3: Lush mid-green tall stalks swaying softly
    for (let i = 1; i <= rows; i++) {
      const f = i / (rows + 1);
      const sx = pTop.wx + (pLeft.wx - pTop.wx) * f;
      const sy = pTop.wy + (pLeft.wy - pTop.wy) * f;
      const ex = pRight.wx + (pBot.wx - pRight.wx) * f;
      const ey = pRight.wy + (pBot.wy - pRight.wy) * f;
      ctx.strokeStyle = i % 2 === 0 ? '#65A30D' : '#4D7C0F';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 1.8);
      ctx.lineTo(ex, ey - 1.8);
      ctx.stroke();
    }
    ctx.strokeStyle = '#86BE3A';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 1; i <= rows; i++) {
      const f = i / (rows + 1);
      const sx = pTop.wx + (pLeft.wx - pTop.wx) * f;
      const sy = pTop.wy + (pLeft.wy - pTop.wy) * f;
      const ex = pRight.wx + (pBot.wx - pRight.wx) * f;
      const ey = pRight.wy + (pBot.wy - pRight.wy) * f;
      const rowSway = Math.sin(t * 2.25 + b.tx * 0.65 + i * 0.35) * 1.1;
      for (let k = 1; k <= stalksPerRow; k++) {
        const u = k / (stalksPerRow + 1);
        const tx = sx + (ex - sx) * u;
        const ty = sy + (ey - sy) * u;
        ctx.moveTo(tx, ty - 0.5);
        ctx.lineTo(tx + rowSway, ty - 6.0);
      }
    }
    ctx.stroke();
  } else if (growthPhase === 4) {
    // Phase 4: Dense gently swaying golden-amber ripe wheat rows with subtle diagonal breeze shimmer!
    const harvestCutoff =
      foodRatio < 0.35 ? Math.max(1, Math.ceil(stalksPerRow * (foodRatio / 0.35))) : stalksPerRow;
    const rowEndFrac = Math.max(0.26, Math.min(1, foodRatio * 1.45 + 0.18));

    for (let i = 1; i <= rows; i++) {
      const f = i / (rows + 1);
      const sx = pTop.wx + (pLeft.wx - pTop.wx) * f;
      const sy = pTop.wy + (pLeft.wy - pTop.wy) * f;
      const ex = pRight.wx + (pBot.wx - pRight.wx) * f;
      const ey = pRight.wy + (pBot.wy - pRight.wy) * f;

      const rowWave = Math.sin(t * 2.4 + b.tx * 0.55 + i * 0.42);
      const rowSway = rowWave * 2.1;

      ctx.strokeStyle = i % 2 === 0 ? 'rgba(218, 166, 52, 0.90)' : 'rgba(196, 144, 40, 0.86)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 2.0);
      ctx.lineTo(sx + (ex - sx) * rowEndFrac, sy + (ey - sy) * rowEndFrac - 2.0);
      ctx.stroke();

      for (let k = 1; k <= stalksPerRow; k++) {
        const u = k / (stalksPerRow + 1);
        const tx = sx + (ex - sx) * u;
        const ty = sy + (ey - sy) * u;
        if (k <= harvestCutoff) {
          // Live diagonal breeze shimmer passing across the golden wheat canopy
          const breeze = 0.5 + 0.5 * Math.sin(t * 2.6 - (i * 0.55 + k * 0.48) + b.tx);
          ctx.strokeStyle = breeze > 0.72 ? '#FDE68A' : k % 2 === 0 ? '#F2CE66' : '#DDA93E';
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + rowSway, ty - 6.8);
          ctx.stroke();

          ctx.fillStyle = breeze > 0.68 ? '#FEF9C3' : '#FACC15';
          ctx.beginPath();
          ctx.ellipse(tx + rowSway, ty - 7.1, 1.65, 0.9, 0.25, 0, TWO_PI);
          ctx.fill();
        } else {
          // Harvested stubble on the already-reaped section
          ctx.strokeStyle = 'rgba(202, 180, 126, 0.68)';
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + 1.1, ty - 2.2);
          ctx.stroke();
        }
      }
    }
  }

  // Subtle faction marker ribbon on north corner fence post
  const fCol = getFactionColors(world, b.faction);
  ctx.fillStyle = fCol.primary;
  ctx.fillRect(pTop.wx - 2.2, pTop.wy - 10.5, 5.2, 3.0);
  ctx.restore();
}

function drawIsoFootprint(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  tx: number,
  ty: number,
  size: number,
  stroke: string,
  fill?: string,
  lineWidth = 2,
): void {
  const elev = getElevationAt(world, tx + size * 0.5, ty + size * 0.5);
  const p0 = gridToWorld(tx, ty, elev);
  const p1 = gridToWorld(tx + size, ty, elev);
  const p2 = gridToWorld(tx + size, ty + size, elev);
  const p3 = gridToWorld(tx, ty + size, elev);
  ctx.beginPath();
  ctx.moveTo(p0.wx, p0.wy);
  ctx.lineTo(p1.wx, p1.wy);
  ctx.lineTo(p2.wx, p2.wy);
  ctx.lineTo(p3.wx, p3.wy);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawProceduralStructure(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  type: BuildingTypeId,
  faction: FactionId,
  wx: number,
  wy: number,
  era: number,
  gateOpen = 0,
  gateLocked = false,
): void {
  const bannerColor = getFactionColors(world, faction).primary;
  ctx.save();

  // Soft ground ambient-occlusion shadow for modular land structures
  if (type !== 'fishWeir' && type !== 'tradeBuoy') {
    const shR = type === 'fortressGate' || type === 'overlandWaypost' ? 44 : 26;
    ctx.fillStyle = 'rgba(10, 16, 24, 0.34)';
    ctx.beginPath();
    ctx.ellipse(wx, wy + 5, shR, shR * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (
    type === 'timberFence' ||
    type === 'fortressWall' ||
    type === 'fortressGate' ||
    type === 'lookoutPost'
  ) {
    drawEraWallOrGateOrLookout(
      ctx,
      type,
      Math.max(0, Math.min(3, era)) as EraIndex,
      getFactionColors(world, faction),
      wx,
      wy,
      world.elapsedTime,
      gateOpen,
      gateLocked,
      getFactionArchSet(world, faction),
    );
    ctx.restore();
    return;
  } else if (type === 'timberWharf') {
    // Fallback only while building_timber_wharf.png streams in
    ctx.fillStyle = '#8C5E35';
    ctx.strokeStyle = '#3F2715';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx, wy - 30);
    ctx.lineTo(wx + 44, wy - 8);
    ctx.lineTo(wx, wy + 14);
    ctx.lineTo(wx - 44, wy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (type === 'fishWeir') {
    // Detailed woven willow-wattle Fish Weir pen with floating corks & silver leaping fish
    const phase = performance.now() * 0.0025;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(wx, wy, 21, 10.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Woven wicker mesh water basin
    ctx.fillStyle = 'rgba(161, 118, 56, 0.28)';
    ctx.strokeStyle = '#B48A3E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(wx, wy - 3, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 80, 40, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(wx, wy - 6, 15.5, 7.6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Vertical oak stakes around perimeter with lashed caps
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const sx = wx + Math.cos(ang) * 16;
      const sy = wy + Math.sin(ang) * 8;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 2);
      ctx.lineTo(sx, sy - 12);
      ctx.stroke();
    }
    // Small faction pennant on stake
    ctx.fillStyle = bannerColor;
    ctx.beginPath();
    ctx.moveTo(wx + 16, wy - 12);
    ctx.lineTo(wx + 24, wy - 10);
    ctx.lineTo(wx + 16, wy - 7);
    ctx.closePath();
    ctx.fill();

    // Tiny jumping fish glint inside weir
    const fx = wx + Math.cos(phase * 1.4) * 6;
    const fy = wy + Math.sin(phase * 1.4) * 3 - Math.max(0, Math.sin(phase * 3)) * 5;
    ctx.fillStyle = '#67E8F9';
    ctx.beginPath();
    ctx.ellipse(fx, fy, 3.6, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'tradeBuoy') {
    // Neutral Harbor Trade Buoy: bobbing aged-brass sea beacon with warm lantern & gold pennant
    const t = performance.now() * 0.003;
    const bob = Math.sin(t) * 2.2;
    const rp = (t * 0.5) % 1;
    ctx.strokeStyle = `rgba(250, 204, 21, ${((1 - rp) * 0.55).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(wx, wy + 1, Math.max(0, 10 + rp * 16), Math.max(0, 5 + rp * 8), 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#78502D';
    ctx.strokeStyle = '#2B190C';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(wx, wy + bob, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#EAB308';
    ctx.beginPath();
    ctx.ellipse(wx, wy - 2 + bob, 10, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#F5E6C8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 7, wy - 2 + bob);
    ctx.lineTo(wx - 2, wy - 28 + bob);
    ctx.moveTo(wx + 7, wy - 2 + bob);
    ctx.lineTo(wx + 2, wy - 28 + bob);
    ctx.moveTo(wx - 5, wy - 14 + bob);
    ctx.lineTo(wx + 5, wy - 14 + bob);
    ctx.stroke();

    const glow = 0.7 + 0.3 * Math.sin(t * 2.4);
    ctx.fillStyle = `rgba(254, 240, 138, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(wx, wy - 31 + bob, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B48A3E';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const wave = Math.sin(t * 2.2) * 2;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 37 + bob);
    ctx.lineTo(wx + 15, wy - 34 + bob + wave);
    ctx.lineTo(wx, wy - 30 + bob);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'overlandWaypost') {
    // Rich stone-and-timber medieval caravan waypost pavilion with shingled roof, crates & brass lantern
    const t = performance.now() * 0.003;
    // Beveled flagstone courtyard base
    ctx.fillStyle = '#A8B5C4';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx, wy - 24);
    ctx.lineTo(wx + 42, wy - 3);
    ctx.lineTo(wx, wy + 18);
    ctx.lineTo(wx - 42, wy - 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Flagstone seam lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wx - 20, wy - 13);
    ctx.lineTo(wx + 20, wy + 7);
    ctx.moveTo(wx + 20, wy - 13);
    ctx.lineTo(wx - 20, wy + 7);
    ctx.stroke();

    // Carved oak pavilion corner posts & cross-beams
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 3.5;
    for (const [ox, oy] of [[-22, -4], [0, -14], [22, -4], [0, 6]]) {
      ctx.beginPath();
      ctx.moveTo(wx + ox, wy + oy);
      ctx.lineTo(wx + ox, wy + oy - 36);
      ctx.stroke();
    }
    // Stacked merchant wooden crates & iron-banded barrels
    ctx.fillStyle = '#925B2E';
    ctx.strokeStyle = '#2B180B';
    ctx.lineWidth = 1.2;
    ctx.fillRect(wx - 14, wy - 16, 11, 10);
    ctx.strokeRect(wx - 14, wy - 16, 11, 10);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(wx + 3, wy - 13, 10, 9);
    ctx.strokeRect(wx + 3, wy - 13, 10, 9);

    // Shingled hipped pavilion roof (lit west slope, shaded east slope)
    ctx.fillStyle = '#9A4A24';
    ctx.strokeStyle = '#2B180B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx - 32, wy - 36);
    ctx.lineTo(wx, wy - 60);
    ctx.lineTo(wx + 32, wy - 36);
    ctx.lineTo(wx, wy - 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7C3819';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 60);
    ctx.lineTo(wx + 32, wy - 36);
    ctx.lineTo(wx, wy - 24);
    ctx.closePath();
    ctx.fill();

    // Glowing brass waypost lantern & waving golden caravan pennant
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(wx, wy - 64, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B48A3E';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const wave = Math.sin(t * 2.4) * 2;
    ctx.fillStyle = '#EAB308';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 76);
    ctx.lineTo(wx + 18, wy - 72 + wave);
    ctx.lineTo(wx, wy - 67);
    ctx.closePath();
    ctx.fill();
  }
  void era;
  ctx.restore();
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  b: BuildingEntity,
  wx: number,
  wy: number,
  assets: Record<string, HTMLImageElement | null>,
  pack: SpriteRendererPack,
  selected: boolean,
  dimmed: boolean,
): void {
  const fCol = getFactionColors(world, b.faction);
  const factionColor = fCol.primary;
  const liveOwner = getFaction(world, b.faction);
  const liveEra: EraIndex = liveOwner ? liveOwner.era : b.eraVisual;
  const archSet = getFactionArchSet(world, b.faction);
  const variant = getBuildingVariant(b.id, b.type);

  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.5;

  // Faction base plate or crisp double angled white/gold isometric selection diamond
  drawIsoFootprint(
    ctx,
    world,
    b.tx,
    b.ty,
    b.size,
    selected ? '#FACC15' : `${factionColor}66`,
    selected ? `${factionColor}26` : `${factionColor}14`,
    selected ? 2.8 : 1.2,
  );
  if (selected) {
    drawIsoFootprint(
      ctx,
      world,
      b.tx + 0.06,
      b.ty + 0.06,
      b.size - 0.12,
      'rgba(255, 255, 255, 0.92)',
      undefined,
      1.3,
    );
  }

  // Subtle horizontal damage jolt ONLY when taking actual hostile damage (NEVER during construction/repair!)
  const dmgShakeX =
    b.hitFlashTimer > 0
      ? Math.sin(b.hitFlashTimer * 68) * 2.4 * Math.min(1, b.hitFlashTimer / 0.22)
      : 0;
  const drawWx = wx + dmgShakeX;

  // Draw Real High-Resolution Painted Building PNG (16 bespoke dynasty buildings + bold regional raster grading on shared buildings!)
  const regAsset = resolveRegionalBuildingAsset(b.type, archSet);
  if (regAsset) {
    const paintedRaster = getBuildingRasterSprite(
      pack.rasterBank,
      regAsset.assetKey,
      assets[regAsset.assetKey],
      archSet,
      liveEra,
      factionColor,
      {
        isDedicatedRegional: regAsset.isDedicatedRegional,
        cleanGreenFringe: regAsset.cleanGreenFringe,
        cleanCyanShadow: regAsset.cleanCyanShadow,
        preserveJadeRoof: regAsset.preserveJadeRoof,
      },
    );
    const metrics = getBuildingDrawMetrics(b.type, b.size, archSet, liveEra, paintedRaster)!;
    const drawW = metrics.drawW;
    const drawH = metrics.drawH;
    const yAnchor = metrics.yAnchor;
    const topEdgeY = wy - drawH * yAnchor;
    const leftEdgeX = drawWx - drawW * 0.5;

    const fallbackStamp = paintedRaster
      ? null
      : getBuildingSprite(b.type, archSet, liveEra, fCol, variant, pack.archStampCache);

    // Soft feathered ambient-occlusion ground shadow directly under painted structure
    ctx.save();
    ctx.translate(wx, wy + 5);
    ctx.scale(Math.max(4, b.size * TILE_W * 0.48), Math.max(2, b.size * TILE_H * 0.46));
    const bSh = ctx.createRadialGradient(0, 0, 0.14, 0, 0, 1);
    bSh.addColorStop(0, 'rgba(12, 18, 14, 0.42)');
    bSh.addColorStop(0.62, 'rgba(12, 18, 14, 0.22)');
    bSh.addColorStop(1, 'rgba(12, 18, 14, 0)');
    ctx.fillStyle = bSh;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // Shimmering gilded Monument aura once Grand Monument is completed!
    if (b.type === 'grandMonument' && b.built) {
      const pulse = 0.55 + 0.45 * Math.sin(world.elapsedTime * 3.2);
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.45 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(
        wx,
        wy + 6,
        Math.max(0, drawW * 0.46 + pulse * 14),
        Math.max(0, drawW * 0.23 + pulse * 7),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.fillStyle = `rgba(250, 204, 21, ${(0.08 + pulse * 0.08).toFixed(2)})`;
      ctx.fill();
      ctx.restore();
    }

    if (!b.built) {
      // Animated 3-Stage Construction Scaffolding revealing the real painted PNG upward as Settlers hammer!
      const prog = Math.max(0.04, Math.min(1, b.buildProgress));
      const stage = prog < 0.34 ? 1 : prog < 0.72 ? 2 : 3;
      const scafW = drawW * 0.62;
      const scafH = drawH * (stage === 1 ? 0.28 : stage === 2 ? 0.62 : 0.86);
      const baseBotY = wy + b.size * 3;

      drawIsoFootprint(ctx, world, b.tx, b.ty, b.size, '#A16207', 'rgba(92, 62, 34, 0.42)', 1.6);

      if (paintedRaster) {
        ctx.save();
        const revealFrac = stage === 1 ? 0.28 + prog * 0.5 : 0.25 + prog * 0.75;
        const clipTop = topEdgeY + drawH * (1 - revealFrac);
        ctx.beginPath();
        ctx.rect(leftEdgeX - 8, clipTop, drawW + 16, drawH * revealFrac + 16);
        ctx.clip();
        ctx.globalAlpha = stage === 1 ? 0.5 : stage === 2 ? 0.84 : 0.95;
        ctx.drawImage(paintedRaster, leftEdgeX, topEdgeY, drawW, drawH);
        ctx.restore();
      } else if (fallbackStamp) {
        ctx.save();
        const revealFrac = stage === 1 ? 0.28 + prog * 0.5 : 0.25 + prog * 0.75;
        const stampTop = wy - fallbackStamp.anchorY;
        const clipTop = stampTop + fallbackStamp.height * (1 - revealFrac);
        ctx.beginPath();
        ctx.rect(drawWx - fallbackStamp.anchorX - 8, clipTop, fallbackStamp.width + 16, fallbackStamp.height * revealFrac + 16);
        ctx.clip();
        ctx.globalAlpha = stage === 1 ? 0.45 : stage === 2 ? 0.8 : 0.94;
        ctx.drawImage(fallbackStamp.canvas, drawWx - fallbackStamp.anchorX, stampTop, fallbackStamp.width, fallbackStamp.height);
        ctx.restore();
      }

      // Timber Scaffolding Frame (vertical poles, diagonal X-braces, staging planks)
      ctx.save();
      const leftX = wx - scafW * 0.5;
      const rightX = wx + scafW * 0.5;
      const topY = baseBotY - scafH;
      ctx.strokeStyle = '#784421';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(leftX, baseBotY);
      ctx.lineTo(leftX, topY);
      ctx.moveTo(rightX, baseBotY);
      ctx.lineTo(rightX, topY);
      if (stage >= 2) {
        ctx.moveTo(wx, baseBotY + 3);
        ctx.lineTo(wx, topY - 4);
      }
      ctx.stroke();

      const levels = stage === 1 ? 1 : stage === 2 ? 2 : 3;
      ctx.fillStyle = '#B8844A';
      ctx.strokeStyle = '#4A2C14';
      ctx.lineWidth = 1.2;
      for (let lv = 1; lv <= levels; lv++) {
        const ly = baseBotY - (scafH * lv) / levels;
        ctx.fillRect(leftX - 3, ly - 2, scafW + 6, 4);
        ctx.strokeRect(leftX - 3, ly - 2, scafW + 6, 4);
      }
      ctx.strokeStyle = '#925B2E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(leftX, baseBotY - 2);
      ctx.lineTo(rightX, topY + 2);
      if (stage >= 2) {
        ctx.moveTo(rightX, baseBotY - 2);
        ctx.lineTo(leftX, topY + 2);
      }
      ctx.stroke();
      ctx.restore();
    } else if (paintedRaster) {
      ctx.drawImage(paintedRaster, leftEdgeX, topEdgeY, drawW, drawH);
    } else if (fallbackStamp) {
      ctx.drawImage(
        fallbackStamp.canvas,
        drawWx - fallbackStamp.anchorX,
        wy - fallbackStamp.anchorY,
        fallbackStamp.width,
        fallbackStamp.height,
      );
    } else {
      ctx.fillStyle = factionColor;
      ctx.fillRect(drawWx - drawW * 0.35, wy - drawH * 0.6, drawW * 0.7, drawH * 0.6);
    }

    // Era-Evolving Waving Faction Banners perched cleanly on the rooflines of the real painted buildings!
    if (b.built && b.size >= 2) {
      const wave = Math.sin(world.elapsedTime * 4.5 + b.tx) * (liveEra >= 2 ? 3.2 : 2.0);
      const isFortress = b.type === 'keepHall' || b.type === 'citadel';
      const roofAnchorY = topEdgeY + drawH * (isFortress ? 0.22 : 0.28);
      const poles =
        liveEra >= 3 || isFortress
          ? [
              {x: drawWx + drawW * 0.24, y: roofAnchorY},
              {x: drawWx - drawW * 0.24, y: roofAnchorY + 2},
            ]
          : [{x: drawWx + drawW * 0.21, y: roofAnchorY + 4}];

      const poleH = liveEra === 0 ? 12 : liveEra === 1 ? 16 : liveEra === 2 ? 22 : 28;
      const flagLen = liveEra === 0 ? 12 : liveEra === 1 ? 16 : liveEra === 2 ? 22 : 27;
      for (const p of poles) {
        ctx.strokeStyle = liveEra >= 3 ? '#E5C46D' : liveEra >= 2 ? '#CBD5E1' : '#6B4423';
        ctx.lineWidth = liveEra >= 2 ? 2.4 : 1.9;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 12);
        ctx.lineTo(p.x, p.y - poleH);
        ctx.stroke();

        ctx.fillStyle = factionColor;
        ctx.strokeStyle = liveEra >= 3 ? '#F3D27A' : 'rgba(30, 41, 59, 0.45)';
        ctx.lineWidth = liveEra >= 3 ? 1.2 : 0.9;
        ctx.beginPath();
        if (liveEra === 0) {
          // Small simple cloth triangular pennant
          ctx.moveTo(p.x, p.y - poleH);
          ctx.lineTo(p.x + flagLen, p.y - poleH + 4 + wave * 0.6);
          ctx.lineTo(p.x, p.y - poleH + 8);
        } else if (liveEra === 1) {
          // Cleaner rectangular Frontier banner
          ctx.moveTo(p.x, p.y - poleH);
          ctx.lineTo(p.x + flagLen, p.y - poleH + 1 + wave * 0.5);
          ctx.lineTo(p.x + flagLen, p.y - poleH + 10 + wave * 0.5);
          ctx.lineTo(p.x, p.y - poleH + 10);
        } else {
          // Tall waving Bastion / flowing Sovereign heraldic swallowtail standard
          const fh = liveEra >= 3 ? 14 : 11;
          ctx.moveTo(p.x, p.y - poleH);
          ctx.quadraticCurveTo(p.x + flagLen * 0.5, p.y - poleH + 2 + wave * 0.6, p.x + flagLen, p.y - poleH + 4 + wave);
          ctx.lineTo(p.x + flagLen * 0.78, p.y - poleH + fh * 0.55 + wave * 0.7);
          ctx.lineTo(p.x + flagLen, p.y - poleH + fh + wave * 0.8);
          ctx.lineTo(p.x, p.y - poleH + fh);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (liveEra >= 2) {
          ctx.fillStyle = liveEra >= 3 ? '#F3D27A' : '#CBD5E1';
          ctx.beginPath();
          ctx.arc(p.x, p.y - poleH - 1.5, liveEra >= 3 ? 3.2 : 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle Gilded Era-4 Sovereign Rooftop Crest Finial atop Sovereign-Era strongholds & civic halls
    if (b.built && liveEra >= 3 && b.size >= 2 && b.type !== 'grandMonument') {
      const crestX = drawWx;
      const crestY = topEdgeY + drawH * (b.size >= 4 ? 0.08 : 0.12);
      ctx.save();
      ctx.strokeStyle = '#F3D27A';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(crestX, crestY + 4);
      ctx.lineTo(crestX, crestY - 12);
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(crestX, crestY - 17);
      ctx.lineTo(crestX + 4.2, crestY - 11);
      ctx.lineTo(crestX, crestY - 6);
      ctx.lineTo(crestX - 4.2, crestY - 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Lightweight Animated Layer Only (rotating Granary sails, flickering Forgeworks hearth/smoke, glowing windows/lantern, Stone Spire pennant)
    if (b.built) {
      drawBuildingIconicProps(
        ctx,
        world,
        b,
        liveEra,
        drawWx,
        wy,
        topEdgeY,
        drawW,
        drawH,
        fCol,
      );
    }

    // Cascading Golden Architectural Shimmer upon Era Advancement (1.6s)
    if ((b.eraShimmerTimer ?? 0) > 0) {
      drawEraGoldenShimmer(ctx, drawWx, wy, drawW, drawH, topEdgeY, b.eraShimmerTimer ?? 0, b.tx, b.ty);
    }

    // Flickering Animated Flames & Smoke on Damaged Completed Buildings below 50% HP (NEVER during construction!)
    if (b.built && b.hp < b.maxHp * 0.5 && b.hp > 0) {
      drawBuildingFireAndSmoke(ctx, world, drawWx, topEdgeY + drawH * 0.42, drawW * 0.36, 1 - b.hp / (b.maxHp * 0.5));
    }

    // Hostile Under-Attack red damage flash tint ONLY on real enemy damage events
    if (b.hitFlashTimer > 0) {
      const flashAlpha = Math.min(0.45, (b.hitFlashTimer / 0.22) * 0.45);
      ctx.fillStyle = `rgba(239, 68, 68, ${flashAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(drawWx, wy - drawH * 0.28, Math.max(0, drawW * 0.38), Math.max(0, drawH * 0.34), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Construction / Repairing Progress Pill vs Diplomacy-Coded Smart HP Bar
    const barY = topEdgeY - 8;
    const isActivelyRepairing = b.built && (b.repairActiveTimer ?? 0) > 0 && b.hp < b.maxHp;
    const bldRole = getDiplomacyRole(world, b.faction);
    if (!b.built) {
      drawWorkProgressBadge(
        ctx,
        wx,
        barY,
        Math.min(114, Math.max(76, drawW * 0.44)),
        b.buildProgress,
        'Building',
        '#F59E0B',
      );
    } else if (isActivelyRepairing) {
      drawWorkProgressBadge(
        ctx,
        wx,
        barY,
        Math.min(114, Math.max(78, drawW * 0.44)),
        b.hp / b.maxHp,
        'Repairing',
        '#2DD4BF',
      );
    } else if (shouldShowHealthBar(world, selected, b.hp, b.maxHp, b.built)) {
      drawHealthBar(ctx, wx, barY, Math.min(110, Math.max(48, drawW * 0.42)), b.hp / b.maxHp, factionColor, bldRole);
    }
    if (b.garrisonedUnitIds.length > 0 && isAllied(world, b.faction, getLocalFactionId(world))) {
      ctx.fillStyle = THEME.slatePanel;
      ctx.strokeStyle = THEME.brassBright;
      ctx.lineWidth = 1.2;
      ctx.fillRect(wx - 16, barY - 18, 32, 14);
      ctx.strokeRect(wx - 16, barY - 18, 32, 14);
      ctx.fillStyle = THEME.ivoryText;
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🛡 ${b.garrisonedUnitIds.length}`, wx, barY - 8);
    }
    if (b.type === 'lorehall' && b.crownstoneIds.length > 0) {
      ctx.fillStyle = '#231D12';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.4;
      ctx.fillRect(wx - 22, barY - 20, 44, 15);
      ctx.strokeRect(wx - 22, barY - 20, 44, 15);
      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`★ ${b.crownstoneIds.length}`, wx, barY - 9);
    }
    const sheltersSov = b.garrisonedUnitIds.some((uid) =>
      world.units.some((u) => u.id === uid && u.type === 'highSovereign' && !u.dying),
    );
    if (sheltersSov && (isAllied(world, b.faction, getLocalFactionId(world)) || world.spyRevealTimer > 0)) {
      drawCrownEmblem(ctx, wx, barY - 26, 1.15, '#FDE047', fCol.dark);
    }
  } else {
    if (!b.built) {
      ctx.save();
      ctx.globalAlpha = 0.4 + b.buildProgress * 0.55;
      drawProceduralStructure(
        ctx,
        world,
        b.type,
        b.faction,
        wx,
        wy,
        liveEra,
        b.gateOpenProgress ?? 0,
        Boolean(b.gateLocked),
      );
      ctx.restore();
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wx - 16, wy - 36 * b.buildProgress, 32, 36 * b.buildProgress);
    } else {
      const useStaticStamp = b.type === 'timberFence' || b.type === 'fortressWall';
      const wallStamp = useStaticStamp
        ? getBuildingSprite(b.type, archSet, liveEra, fCol, 0, pack.archStampCache)
        : null;
      if (wallStamp) {
        ctx.drawImage(
          wallStamp.canvas,
          drawWx - wallStamp.anchorX,
          wy - wallStamp.anchorY,
          wallStamp.width,
          wallStamp.height,
        );
      } else {
        drawProceduralStructure(
          ctx,
          world,
          b.type,
          b.faction,
          drawWx,
          wy,
          liveEra,
          b.gateOpenProgress ?? 0,
          Boolean(b.gateLocked),
        );
      }
      if ((b.eraShimmerTimer ?? 0) > 0) {
        drawEraGoldenShimmer(ctx, drawWx, wy, 72, 74, wy - 64, b.eraShimmerTimer ?? 0, b.tx, b.ty);
      }
      if (b.faction !== NEUTRAL_FACTION && b.hp < b.maxHp * 0.5 && b.hp > 0) {
        drawBuildingFireAndSmoke(ctx, world, drawWx, wy - 28, 18, 1 - b.hp / (b.maxHp * 0.5));
      }
      if (b.hitFlashTimer > 0) {
        const flashAlpha = Math.min(0.45, (b.hitFlashTimer / 0.22) * 0.45);
        ctx.fillStyle = `rgba(239, 68, 68, ${flashAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(drawWx, wy - 24, 24, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (b.faction !== NEUTRAL_FACTION) {
      const isProcRepairing = b.built && (b.repairActiveTimer ?? 0) > 0 && b.hp < b.maxHp;
      if (!b.built) {
        drawWorkProgressBadge(ctx, wx, wy - 58, 72, b.buildProgress, 'Building', '#F59E0B');
      } else if (isProcRepairing) {
        drawWorkProgressBadge(ctx, wx, wy - 58, 76, b.hp / b.maxHp, 'Repairing', '#2DD4BF');
      } else if (shouldShowHealthBar(world, selected, b.hp, b.maxHp, b.built)) {
        drawHealthBar(ctx, wx, wy - 56, 42, b.hp / b.maxHp, factionColor, getDiplomacyRole(world, b.faction));
      }
    }
  }
  ctx.restore();
}

/**
 * Lightweight animated-only layer drawn on top of the cached offscreen architectural stamp:
 * rotating Granary windmill sails, warm Cottage hearth windows, flickering Forgeworks fire & smoke,
 * glowing Lorehall sanctuary lantern, and Stone Spire summit pennant(s)!
 */
function drawBuildingIconicProps(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  b: BuildingEntity,
  era: EraIndex,
  wx: number,
  wy: number,
  _topEdgeY: number,
  drawW: number,
  _drawH: number,
  fCol: TeamColorDef,
): void {
  const t = world.elapsedTime;
  const wave = Math.sin(t * 4.5 + b.tx * 0.9 + b.ty * 0.7) * 2.4;
  ctx.save();

  if (b.type === 'cottage') {
    // Subtle rising chimney smoke wisps on Bastion/Sovereign cottages (without painting flat boxes over painted art!)
    if (era >= 2) {
      const chimX = wx + drawW * 0.12;
      const chimY = _topEdgeY + _drawH * 0.16;
      for (let i = 0; i < 2; i++) {
        const sp = (t * 0.42 + i * 0.5 + b.tx * 0.13) % 1;
        ctx.fillStyle = `rgba(203, 213, 225, ${(0.24 * (1 - sp)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(
          chimX + Math.sin(t * 1.5 + i * 2) * 3 + sp * 7,
          chimY - sp * 18,
          Math.max(0, 2.4 + sp * 4.2),
          0,
          TWO_PI,
        );
        ctx.fill();
      }
    }
  } else if (b.type === 'granary') {
    // Rotating 4-blade wooden windmill sails turning smoothly atop the painted Highland Granary!
    const hubX = wx - drawW * 0.06;
    const hubY = _topEdgeY + _drawH * 0.34;
    const bladeLen = Math.max(20, drawW * 0.27);
    const spin = t * 1.15 + b.tx * 0.7;

    ctx.save();
    ctx.translate(hubX, hubY);
    ctx.scale(0.92, 1.0);
    ctx.rotate(spin);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.fillStyle = 'rgba(245, 234, 206, 0.92)';
      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 1.1;
      ctx.fillRect(2, -bladeLen, 7.6, bladeLen - 5);
      ctx.strokeRect(2, -bladeLen, 7.6, bladeLen - 5);
      ctx.fillStyle = fCol.primary;
      ctx.fillRect(2.5, -bladeLen + 1, 6.6, 3.8);
      ctx.strokeStyle = '#3B2311';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -bladeLen - 1.5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = era >= 3 ? '#E5C46D' : '#B48A3E';
    ctx.beginPath();
    ctx.arc(0, 0, 3.8, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  } else if (b.type === 'forgeworks') {
    // Flickering amber forge hearth glow + rising chimney smoke aligned to painted Forgeworks!
    const flicker = 0.72 + 0.28 * Math.sin(t * 9.5 + b.tx);
    const hx = wx - drawW * 0.08;
    const hy = wy - _drawH * 0.12;
    const hGrad = ctx.createRadialGradient(hx, hy, 2, hx, hy, 17);
    hGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.88 * flicker).toFixed(2)})`);
    hGrad.addColorStop(0.45, `rgba(249, 115, 22, ${(0.56 * flicker).toFixed(2)})`);
    hGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(hx, hy, 17, 0, TWO_PI);
    ctx.fill();

    const chimX = wx + drawW * 0.16;
    const chimY = _topEdgeY + _drawH * 0.16;
    for (let i = 0; i < 3; i++) {
      const sp = (t * 0.52 + i * 0.33 + b.tx * 0.1) % 1;
      ctx.fillStyle = `rgba(148, 163, 184, ${(0.40 * (1 - sp)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(
        chimX + Math.sin(t * 1.8 + i * 2) * 4 + sp * 10,
        chimY - sp * 28,
        Math.max(0, 3.8 + sp * 6.0),
        0,
        TWO_PI,
      );
      ctx.fill();
    }
  } else if (b.type === 'lorehall') {
    // Softly pulsing golden sanctuary beacon atop painted Lorehall bell turret
    const sx = wx;
    const sy = _topEdgeY + _drawH * 0.24;
    const pulse = 0.72 + 0.28 * Math.sin(t * 3.4 + b.tx);
    ctx.fillStyle = `rgba(253, 224, 71, ${(0.34 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 11, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.6, 0, TWO_PI);
    ctx.fill();
  } else if (b.type === 'stoneSpire') {
    // Tall summit flagpole(s) & fluttering faction pennants atop painted Stone Spire!
    const tEra = Math.max(1, era);
    const topY = _topEdgeY + _drawH * 0.08;
    const poles = tEra >= 3 ? [{x: wx - 7, y: topY + 6}, {x: wx + 7, y: topY + 6}] : [{x: wx, y: topY + 4}];
    for (const p of poles) {
      ctx.strokeStyle = tEra >= 3 ? '#F3D27A' : '#CBD5E1';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - 22);
      ctx.stroke();
      ctx.fillStyle = fCol.primary;
      ctx.strokeStyle = tEra >= 3 ? '#FEF08A' : 'rgba(15, 23, 42, 0.5)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 22);
      ctx.lineTo(p.x + 19, p.y - 17 + wave);
      ctx.lineTo(p.x, p.y - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWorkProgressBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  width: number,
  ratio: number,
  label: 'Building' | 'Repairing',
  fillColor: string,
): void {
  const clamped = Math.max(0, Math.min(1, ratio));
  const pct = Math.round(clamped * 100);
  const pillH = 16;
  const x0 = cx - width * 0.5;
  const y0 = topY - 12;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = fillColor;
  ctx.lineWidth = 1.2;
  ctx.fillRect(x0, y0, width, pillH);
  ctx.strokeRect(x0, y0, width, pillH);

  // Progress bar along bottom inside pill
  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  ctx.fillRect(x0 + 2, y0 + pillH - 4.5, width - 4, 3);
  ctx.fillStyle = fillColor;
  ctx.fillRect(x0 + 2, y0 + pillH - 4.5, (width - 4) * clamped, 3);

  // Tiny wooden mallet icon on left side
  const mx = x0 + 7;
  const my = y0 + 6.5;
  ctx.strokeStyle = '#D6B483';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(mx - 2.5, my + 2.5);
  ctx.lineTo(mx + 2, my - 2);
  ctx.stroke();
  ctx.fillStyle = fillColor;
  ctx.fillRect(mx - 0.5, my - 4, 4.5, 2.6);

  ctx.fillStyle = '#FEF3C7';
  ctx.font = 'bold 9px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${label} ${pct}%`, cx + 4, y0 + 9.5);
  ctx.restore();
}

function getUnitSpritesheetAssetKey(spriteKey: string, action: string): string {
  if (spriteKey === 'settler') {
    return action === 'walk'
      ? 'settler_unit_walk'
      : action === 'death'
        ? 'settler_unit_death'
        : 'settler_unit_idle';
  }
  if (spriteKey === 'swordsman') {
    return action === 'walk'
      ? 'infantry_swordsman_walk'
      : action === 'attack'
        ? 'infantry_swordsman_sword_attack'
        : action === 'death'
          ? 'infantry_swordsman_death'
          : 'infantry_swordsman_idle';
  }
  if (spriteKey === 'lancer') {
    return action === 'walk'
      ? 'infantry_lancer_walk'
      : action === 'attack'
        ? 'infantry_lancer_attack'
        : action === 'death'
          ? 'infantry_lancer_death'
          : 'infantry_lancer_idle';
  }
  if (spriteKey === 'bowman') {
    return action === 'walk'
      ? 'bowman_unit_walk'
      : action === 'death'
        ? 'bowman_unit_death'
        : 'bowman_unit_idle';
  }
  if (spriteKey === 'javelineer') {
    return action === 'walk'
      ? 'javelineer_unit_walk'
      : action === 'death'
        ? 'javelineer_unit_death'
        : 'javelineer_unit_idle';
  }
  if (spriteKey === 'lorekeeper') {
    return action === 'walk'
      ? 'lorekeeper_unit_walk'
      : action === 'attack'
        ? 'lorekeeper_unit_attack'
        : action === 'death'
          ? 'lorekeeper_unit_death'
          : 'lorekeeper_unit_idle';
  }
  if (spriteKey === 'hatchetWarden') {
    return action === 'walk'
      ? 'unique_hatchet_warden_walk'
      : action === 'attack'
        ? 'unique_hatchet_warden_attack'
        : action === 'death'
          ? 'unique_hatchet_warden_death'
          : 'unique_hatchet_warden_idle';
  }
  if (spriteKey === 'oathswornRaider') {
    return action === 'walk'
      ? 'unique_oathsworn_raider_walk'
      : action === 'attack'
        ? 'unique_oathsworn_raider_attack'
        : action === 'death'
          ? 'unique_oathsworn_raider_death'
          : 'unique_oathsworn_raider_idle';
  }
  if (spriteKey === 'highSovereign') {
    return action === 'walk'
      ? 'unit_high_sovereign_walk'
      : action === 'death'
        ? 'unit_high_sovereign_death'
        : 'unit_high_sovereign_idle';
  }
  return 'infantry_swordsman_idle';
}

function drawOccludedPlayerSilhouettes(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  playerUnits: Array<{u: UnitEntity; wx: number; wy: number; depth: number}>,
  occluders: Array<{depth: number; minX: number; maxX: number; minY: number; maxY: number}>,
  assets: Record<string, HTMLImageElement | null>,
  pack: SpriteRendererPack,
): void {
  const fCol = getFactionColors(world, getLocalFactionId(world));
  ctx.save();
  for (let i = 0; i < playerUnits.length; i++) {
    const rec = playerUnits[i];
    const u = rec.u;
    const def = UNIT_DEFS[u.type];
    const spec = resolveUnitVisualSpec(world, u);
    const bodyH = spec.targetVisibleH;
    const halfW =
      u.type === 'warTusker' || u.type === 'royalTusker'
        ? 34
        : def.category === 'cavalry' || def.category === 'siege'
          ? 26
          : 12;
    const uMinX = rec.wx - halfW;
    const uMaxX = rec.wx + halfW;
    const uMinY = rec.wy - bodyH;
    const uMaxY = rec.wy - 2;

    let isOccluded = false;
    for (let j = 0; j < occluders.length; j++) {
      const occ = occluders[j];
      if (occ.depth <= rec.depth + 0.08) continue;
      if (
        uMaxX >= occ.minX &&
        uMinX <= occ.maxX &&
        uMaxY >= occ.minY &&
        uMinY <= occ.maxY
      ) {
        isOccluded = true;
        break;
      }
    }
    if (!isOccluded) continue;

    const shouldFlip =
      (spec.baseFacing === 'right' && !u.facingRight) ||
      (spec.baseFacing === 'left' && u.facingRight);
    const flipSign = shouldFlip ? -1 : 1;
    const wx = rec.wx;
    const wy = rec.wy;

    ctx.save();
    ctx.translate(wx, wy);

    // Subtle crisp footprint halo behind obstacle
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = fCol.light;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.ellipse(0, 1, halfW * 0.72, halfW * 0.34, 0, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp tinted raster silhouette stamp matching the unit's exact cropped sprite & calibrated dimensions!
    let stamp: HTMLCanvasElement | null = null;
    let drawW = bodyH;
    let drawH = bodyH;
    let drawTopY = -bodyH;

    if (spec.mode === 'spritesheet') {
      const sheetKey = getUnitSpritesheetAssetKey(spec.assetKey, 'idle');
      const src = getFactionTintedSpritesheet(
        pack.rasterBank,
        sheetKey,
        assets[sheetKey],
        fCol.primary,
        spec.tierTone,
      );
      if (src) {
        const sc =
          typeof HTMLCanvasElement !== 'undefined' && src instanceof HTMLCanvasElement
            ? src.dataset?.spriteScale
              ? Number(src.dataset.spriteScale) || 1
              : 1
            : 'naturalHeight' in src && src.naturalHeight > 0 && src.naturalHeight < 512
              ? src.naturalHeight / 512
              : 1;
        const fw = Math.round((getConfig('assetSpriteFrameWidth') as number) * sc);
        const fh = Math.round((getConfig('assetSpriteFrameHeight') as number) * sc);
        const m = getSpritesheetFrameMetrics(src);
        stamp = getUnitSilhouetteStamp(pack.rasterBank, sheetKey, src, fCol.light, 0, 0, fw, fh);
        drawH = spec.targetVisibleH / m.visHeightFrac;
        drawW = drawH;
        drawTopY = -drawH * m.footBottomFrac;
      }
    } else if (spec.mode === 'static' || spec.mode === 'naval') {
      const src = getFactionTintedStaticSprite(
        pack.rasterBank,
        spec.assetKey,
        assets[spec.assetKey],
        fCol.primary,
        {
          tierTone: spec.tierTone,
          tintMode: spec.tintMode,
          cleanGreenFringe: spec.cleanGreenFringe,
          cleanFloorShadow: spec.cleanFloorShadow,
        },
      );
      if (src) {
        stamp = getUnitSilhouetteStamp(pack.rasterBank, spec.assetKey, src, fCol.light);
        drawH = spec.targetVisibleH;
        drawW = drawH * getRasterAspectRatio(src, spec.fallbackAspectRatio);
        drawTopY = -drawH * spec.yAnchor;
      }
    }

    if (stamp) {
      ctx.globalAlpha = 0.62;
      ctx.scale(flipSign, 1);
      ctx.drawImage(stamp, -drawW * 0.5, drawTopY, drawW, drawH);
    } else {
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = `${fCol.primary}99`;
      ctx.strokeStyle = fCol.light;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -bodyH * 0.45, halfW * 0.6, bodyH * 0.42, 0, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawMemoryBuilding(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  mem: MemoryBuilding,
  wx: number,
  wy: number,
  assets: Record<string, HTMLImageElement | null>,
  pack: SpriteRendererPack,
): void {
  const fCol = getFactionColors(world, mem.faction);
  const archSet = getFactionArchSet(world, mem.faction);
  const variant = getBuildingVariant(mem.id, mem.type);
  const regAsset = resolveRegionalBuildingAsset(mem.type, archSet);
  ctx.save();
  ctx.globalAlpha = 0.44;
  if (regAsset) {
    const raster = getBuildingRasterSprite(
      pack.rasterBank,
      regAsset.assetKey,
      assets[regAsset.assetKey],
      archSet,
      mem.eraVisual,
      fCol.primary,
      {
        isDedicatedRegional: regAsset.isDedicatedRegional,
        cleanGreenFringe: regAsset.cleanGreenFringe,
        cleanCyanShadow: regAsset.cleanCyanShadow,
        preserveJadeRoof: regAsset.preserveJadeRoof,
      },
    );
    const metrics = getBuildingDrawMetrics(mem.type, mem.size, archSet, mem.eraVisual, raster)!;
    if (raster) {
      ctx.drawImage(
        raster,
        wx - metrics.drawW * 0.5,
        wy - metrics.drawH * metrics.yAnchor,
        metrics.drawW,
        metrics.drawH,
      );
    } else {
      const stamp = getBuildingSprite(
        mem.type,
        archSet,
        mem.eraVisual,
        fCol,
        variant,
        pack.archStampCache,
      );
      if (stamp) {
        ctx.drawImage(stamp.canvas, wx - stamp.anchorX, wy - stamp.anchorY, stamp.width, stamp.height);
      }
    }
  } else {
    drawProceduralStructure(ctx, world, mem.type, mem.faction, wx, wy, mem.eraVisual);
  }
  ctx.restore();
}

function drawSpokedWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  rimColor = '#5C3A21',
  hubColor = '#B48A3E',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  // Dark interior wheel backing + iron-banded wooden tire
  ctx.fillStyle = 'rgba(24, 16, 10, 0.75)';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0, radius), 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0, radius - 0.8), 0, TWO_PI);
  ctx.stroke();

  // 6 visibly rotating wooden spokes
  ctx.strokeStyle = '#A16E3F';
  ctx.lineWidth = 1.25;
  for (let s = 0; s < 3; s++) {
    const a = (s * Math.PI) / 3;
    const dx = Math.cos(a) * (radius - 1);
    const dy = Math.sin(a) * (radius - 1);
    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    ctx.stroke();
  }

  // Brass axle hub
  ctx.fillStyle = hubColor;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0, radius * 0.28), 0, TWO_PI);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  u: UnitEntity,
  wx: number,
  wy: number,
  assets: Record<string, HTMLImageElement | null>,
  pack: SpriteRendererPack,
  selected: boolean,
): void {
  const def = UNIT_DEFS[u.type];
  const fCol = getFactionColors(world, u.faction);
  const factionColor = fCol.primary;
  const factionLight = fCol.light;
  const fsm = u.fsmState;
  const isMoving = fsm === 'MOVE' && !u.dying;
  const isIdle = fsm === 'IDLE' && !u.dying;
  const isAttacking = fsm === 'ATTACK' && !u.dying;
  const isWorking = fsm === 'WORK' && !u.dying;

  ctx.save();

  const spec = resolveUnitVisualSpec(world, u);
  const fState = getFaction(world, u.faction) ?? world.factions[0];
  const tier = getUnitTierIndex(fState, u.type);
  const ownerEra: EraIndex = fState?.era ?? 0;

  // Grounded elliptical contact shadow & selection ring tightly synced to cropped sprite footprints!
  const isTusker = u.type === 'warTusker' || u.type === 'royalTusker';
  const isHorseCav = def.category === 'cavalry' && !isTusker;
  const ringR =
    def.domain === 'naval'
      ? Math.max(18, spec.targetVisibleH * 0.30)
      : isTusker
        ? 26
        : def.category === 'siege' && u.type !== 'powderSapper'
          ? 23
          : isHorseCav
            ? 20
            : u.type === 'merchantWagon'
              ? 21
              : 11;
  // Soft shadow subtly tightens during step/gallop lift while remaining firmly anchored on the ground!
  const shadowLiftTighten = isMoving
    ? 1 - Math.abs(Math.sin(u.stridePhase)) * (def.category === 'cavalry' ? 0.06 : 0.04)
    : 1;

  const isMountUnit = isArticulatedMountUnit(u.type);
  if (isMountUnit) {
    // Soft feathered dark-olive radial-gradient contact shadow anchored directly beneath hooves
    // Tightens noticeably at peak airborne gallop leap so cavalry genuinely feel lifted off the turf!
    const gallopAir = isMoving ? 0.5 + 0.5 * Math.sin(u.stridePhase - 0.55) : 0;
    const mountTighten = isMoving ? 1 - gallopAir * (isTusker ? 0.06 : 0.14) : 1;
    const baseRx = isTusker
      ? 35.0
      : u.type === 'merchantWagon'
        ? 28.0
        : u.type === 'heavyLancer' || u.type === 'imperialCuirassier'
          ? 29.0
          : 26.5;
    const srx = Math.max(1, baseRx * mountTighten);
    const sry = Math.max(1, baseRx * 0.44 * mountTighten);
    ctx.save();
    ctx.translate(wx, wy + 1.5);
    ctx.scale(srx, sry);
    const shGrad = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
    shGrad.addColorStop(0, 'rgba(18, 26, 14, 0.52)');
    shGrad.addColorStop(0.55, 'rgba(18, 26, 14, 0.28)');
    shGrad.addColorStop(1, 'rgba(18, 26, 14, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // Crisp faction/diplomacy ground ring + front allegiance pip scaled cleanly to mount footprint
    ctx.strokeStyle = selected ? '#FFFFFF' : `${factionColor}CC`;
    ctx.lineWidth = selected ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.ellipse(wx, wy + 1.8, Math.max(0, ringR), Math.max(0, ringR * 0.46), 0, 0, TWO_PI);
    ctx.stroke();
    ctx.fillStyle = factionColor;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(wx, wy + 1.8 + ringR * 0.46, 2.5, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
  } else {
    // Outer soft ambient contact shadow + core contact shadow
    ctx.fillStyle = 'rgba(10, 16, 24, 0.2)';
    ctx.beginPath();
    ctx.ellipse(
      wx,
      wy + 2.5,
      Math.max(0, ringR * 1.15 * shadowLiftTighten),
      Math.max(0, ringR * 0.54 * shadowLiftTighten),
      0,
      0,
      TWO_PI,
    );
    ctx.fill();

    ctx.fillStyle = 'rgba(10, 16, 24, 0.38)';
    ctx.beginPath();
    ctx.ellipse(
      wx,
      wy + 2,
      Math.max(0, ringR * 0.96 * shadowLiftTighten),
      Math.max(0, ringR * 0.46 * shadowLiftTighten),
      0,
      0,
      TWO_PI,
    );
    ctx.fill();

    // Crisp thin faction/diplomacy ground ring + subtle front pip
    ctx.strokeStyle = selected ? '#FFFFFF' : `${factionColor}D9`;
    ctx.lineWidth = selected ? 2.2 : 1.45;
    ctx.beginPath();
    ctx.ellipse(wx, wy + 2, Math.max(0, ringR), Math.max(0, ringR * 0.48), 0, 0, TWO_PI);
    ctx.stroke();
    ctx.fillStyle = factionColor;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(wx, wy + 2 + ringR * 0.48, 2.1, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
  }

  if (selected) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(wx, wy + 2, Math.max(0, ringR + 2.6), Math.max(0, (ringR + 2.6) * 0.48), 0, 0, TWO_PI);
    ctx.stroke();
  }

  // Luminous pulsing golden halo ring underneath the High Sovereign!
  if (u.type === 'highSovereign' && !u.dying) {
    const pulse = 0.55 + 0.45 * Math.sin(world.elapsedTime * 4.2);
    ctx.save();
    ctx.fillStyle = `rgba(253, 224, 71, ${(0.18 + pulse * 0.14).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(wx, wy + 2, Math.max(0, 17 + pulse * 3), Math.max(0, 8.5 + pulse * 1.5), 0, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = `rgba(250, 204, 21, ${(0.72 + pulse * 0.28).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(wx, wy + 2, Math.max(0, 14.5 + pulse * 2.5), Math.max(0, 7.2 + pulse * 1.2), 0, 0, TWO_PI);
    ctx.stroke();
    ctx.restore();
  }

  // Determine horizontal flip relative to asset's verified baseFacing
  const shouldFlip =
    (spec.baseFacing === 'right' && !u.facingRight) ||
    (spec.baseFacing === 'left' && u.facingRight);
  const flipSign = shouldFlip ? -1 : 1;

  // Shared firing/attack cycle progress (0..1 across current attack cooldown)
  const atkDur = Math.max(0.2, u.attackAnimDuration || def.attackRate);
  const fireElapsed = Math.max(0, Math.min(1, 1 - u.attackAnimTimer / atkDur));
  const windupCycle = Math.max(0, Math.min(1, 1 - u.attackCooldown / atkDur));
  const actualVisH = spec.targetVisibleH;

  if (spec.mode === 'spritesheet') {
    // 100% REAL HIGH-RESOLUTION PAINTED ANIMATED SPRITESHEETS WITH FRAME-0 CALIBRATION & FACTION RECOLORING!
    const renderer = pack.units[spec.assetKey];
    const sheetKey = getUnitSpritesheetAssetKey(spec.assetKey, u.animState.currentAction);
    const tintedSheet = getFactionTintedSpritesheet(
      pack.rasterBank,
      sheetKey,
      assets[sheetKey],
      factionColor,
      spec.tierTone,
      'none',
    );
    const sMetrics = getSpritesheetFrameMetrics(tintedSheet);
    const spriteSize = spec.targetVisibleH / sMetrics.visHeightFrac;
    const drawTopY = -spriteSize * sMetrics.footBottomFrac;

    const breathY = isIdle
      ? 1.008 + Math.sin(world.elapsedTime * IDLE_BREATH_FREQ + u.idlePhase) * 0.008
      : 1.0;
    const walkBob = isMoving ? -Math.abs(Math.sin(u.stridePhase)) * 1.25 : 0;

    ctx.save();
    if (u.dying) {
      ctx.globalAlpha = Math.max(0, u.deathTimer / 0.85);
    }
    ctx.translate(wx, wy + walkBob + 2);
    ctx.scale(flipSign, breathY);

    if (renderer && tintedSheet) {
      renderer.draw(
        ctx,
        u.animState,
        -spriteSize * 0.5,
        drawTopY,
        spriteSize,
        spriteSize,
        {[sheetKey]: tintedSheet},
        factionColor,
      );
    } else if (renderer) {
      renderer.draw(
        ctx,
        u.animState,
        -spriteSize * 0.5,
        drawTopY,
        spriteSize,
        spriteSize,
        assets,
        factionColor,
      );
    }

    // Tasteful crisp animated medieval tool / weapon overlays strictly for Settler WORK & Bowman/Warbow/Javelineer ATTACK!
    if (!u.dying) {
      const workSwing = Math.sin(u.workPhase);
      if (u.type === 'settler' && (isWorking || isAttacking)) {
        const ord = u.order.type;
        const isBuild = ord === 'build' || ord === 'repair';
        const isChop = ord === 'gatherNode' && u.lastGatherNodeKind === 'tree';
        const isMine =
          ord === 'gatherNode' &&
          (u.lastGatherNodeKind === 'gold' || u.lastGatherNodeKind === 'stone');
        const isHarvest =
          ord === 'gatherCropland' ||
          ord === 'gatherWildlife' ||
          (ord === 'gatherNode' &&
            (u.lastGatherNodeKind === 'berry' || u.lastGatherNodeKind === 'shoreFish'));
        const swing =
          workSwing > 0 ? Math.pow(workSwing, 0.65) : -Math.pow(-workSwing, 1.15);
        const bladeCol = ownerEra >= 2 ? '#F1F5F9' : ownerEra === 1 ? '#CBD5E1' : '#94A3B8';
        ctx.save();
        ctx.translate(7, -18 + swing * 2.2);
        if (isBuild) {
          ctx.rotate(-1.05 + swing * 1.45);
          ctx.strokeStyle = '#7B4E2B';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(0, 2);
          ctx.lineTo(0, -11);
          ctx.stroke();
          ctx.fillStyle = ownerEra >= 2 ? bladeCol : '#A87447';
          ctx.fillRect(-4.5, -14.5, 9, 4.4);
        } else if (isChop) {
          ctx.rotate(-0.45 + swing * 1.25);
          ctx.strokeStyle = '#7B4E2B';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(-1, 1);
          ctx.lineTo(11, -5.5);
          ctx.stroke();
          ctx.fillStyle = bladeCol;
          ctx.beginPath();
          ctx.moveTo(7.5, -5.5);
          ctx.lineTo(12, -10.5);
          ctx.quadraticCurveTo(15.5, -5.5, 13, 0);
          ctx.lineTo(7.5, -2.5);
          ctx.closePath();
          ctx.fill();
        } else if (isMine) {
          ctx.rotate(-1.1 + swing * 1.5);
          ctx.strokeStyle = '#7B4E2B';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(0, 2);
          ctx.lineTo(0, -12);
          ctx.stroke();
          ctx.strokeStyle = bladeCol;
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(-7, -9.5);
          ctx.quadraticCurveTo(0, -15, 7.5, -9.5);
          ctx.stroke();
        } else if (isHarvest) {
          ctx.rotate(0.15 + swing * 0.95);
          ctx.strokeStyle = '#7B4E2B';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(0, 1);
          ctx.lineTo(5, -2.5);
          ctx.stroke();
          ctx.strokeStyle = bladeCol;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(8.5, -5, 5.2, Math.PI * 0.85, Math.PI * 2.05);
          ctx.stroke();
        }
        ctx.restore();
      } else if ((u.type === 'bowman' || u.type === 'warbow') && isAttacking) {
        // Crisp animated medieval bowstring draw & arrow release over calm painted idle frame!
        const pull =
          windupCycle < 0.78
            ? windupCycle / 0.78
            : Math.max(0, 1 - (windupCycle - 0.78) * 6);
        const span = u.type === 'warbow' ? 15 : 11.5;
        ctx.save();
        ctx.translate(8, -22);
        ctx.strokeStyle = '#9A6332';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(1, -span);
        ctx.quadraticCurveTo(9.5 - pull * 1.8, 0, 1, span);
        ctx.stroke();
        const nockX = 1 - pull * 7.2;
        ctx.strokeStyle = 'rgba(241, 245, 249, 0.9)';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(1, -span);
        ctx.lineTo(nockX, 0);
        ctx.lineTo(1, span);
        ctx.stroke();
        if (windupCycle < 0.84) {
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(nockX, 0);
          ctx.lineTo(nockX + 13.5, 0);
          ctx.stroke();
        }
        ctx.restore();
      } else if (u.type === 'javelineer' && isAttacking) {
        const wind = windupCycle < 0.74 ? windupCycle / 0.74 : 1;
        if (windupCycle < 0.76) {
          ctx.save();
          ctx.translate(4, -29 + wind * 2.2);
          ctx.rotate(-0.45 + wind * 0.65);
          ctx.strokeStyle = '#9A6332';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(13, 0);
          ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.moveTo(17.5, 0);
          ctx.lineTo(12, -2);
          ctx.lineTo(12, 2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (u.type === 'lancer' && tier === 1) {
        // Subtle pennant tassel accent on Glaive Guard (Tier 2 Polearm Master uses its dedicated painted PNG!)
        const pY = -actualVisH - 2;
        const wave = Math.sin(world.elapsedTime * 5.2 + u.idlePhase) * 2.0;
        ctx.fillStyle = factionColor;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(6, pY + 7);
        ctx.lineTo(-2, pY + 10 + wave);
        ctx.lineTo(6, pY + 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // Golden Crownstone aura icon hovering above Lorekeeper carrying a Crownstone
    if (u.type === 'lorekeeper' && u.carryingCrownstoneId && !u.dying) {
      const glow = 0.7 + 0.3 * Math.sin(world.elapsedTime * 6);
      ctx.save();
      ctx.fillStyle = `rgba(253, 224, 71, ${(0.35 + glow * 0.3).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(wx, wy - actualVisH - 10, 9, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(wx, wy - actualVisH - 17);
      ctx.lineTo(wx + 5, wy - actualVisH - 10);
      ctx.lineTo(wx, wy - actualVisH - 3);
      ctx.lineTo(wx - 5, wy - actualVisH - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Glowing golden crown crest above the High Sovereign
    if (u.type === 'highSovereign' && !u.dying) {
      const floatY = Math.sin(world.elapsedTime * 2.8 + u.idlePhase) * 1.8;
      drawCrownEmblem(ctx, wx, wy - actualVisH - 12 + floatY, 1.05, '#FDE047', fCol.dark);
    }

    if (spec.isEliteCrest && !u.dying) {
      ctx.fillStyle = THEME.brassBright;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(wx, wy - actualVisH - 4, 2.8, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
    }
  } else if (spec.mode === 'naval') {
    // 100% REAL TIGHT-CROPPED PAINTED NAVAL VESSEL (`ship_war_caravel.png`, recolored per faction & scaled cleanly by class!)
    const shipMoving = isMoving && u.measuredSpeed > 0.08;
    const bobY = shipMoving
      ? Math.sin(world.elapsedTime * 3.1 + u.idlePhase) * 1.9
      : Math.sin(world.elapsedTime * 1.85 + u.idlePhase) * 1.0;

    // Trailing white foaming V-wake ONLY while sailing
    if (shipMoving && !u.dying) {
      const bx = -Math.cos(u.visualAngle);
      const by = -Math.sin(u.visualAngle);
      const px = -by;
      const py = bx;
      const wakeLen = u.type === 'bombardCaravel' || u.type === 'transportBarge' ? 36 : 26;
      const wakeSpread = u.type === 'bombardCaravel' || u.type === 'transportBarge' ? 14 : 10;
      ctx.save();
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wx + bx * 6, wy + 2 + by * 3);
      ctx.lineTo(wx + bx * wakeLen + px * wakeSpread, wy + 2 + by * wakeLen * 0.75 + py * wakeSpread * 0.6);
      ctx.moveTo(wx + bx * 6, wy + 2 + by * 3);
      ctx.lineTo(wx + bx * wakeLen - px * wakeSpread, wy + 2 + by * wakeLen * 0.75 - py * wakeSpread * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    const shipSprite = getFactionTintedStaticSprite(
      pack.rasterBank,
      spec.assetKey,
      assets[spec.assetKey],
      factionColor,
      {
        tierTone: spec.tierTone,
        tintMode: spec.tintMode,
        cleanFloorShadow: false,
      },
    );
    const drawH = spec.targetVisibleH;
    const drawW = drawH * getRasterAspectRatio(shipSprite, spec.fallbackAspectRatio);

    const recoil =
      u.type === 'bombardCaravel' && isAttacking && fireElapsed < 0.25
        ? -(1 - fireElapsed / 0.25) * 4.0 * flipSign
        : 0;

    ctx.save();
    if (u.dying) {
      ctx.globalAlpha = Math.max(0, u.deathTimer / 0.55);
      ctx.translate(wx, wy + (1 - u.deathTimer / 0.55) * 14);
      ctx.rotate(0.28 * (1 - u.deathTimer / 0.55));
    } else {
      ctx.translate(wx + recoil, wy + bobY);
      const rockPitch = shipMoving
        ? u.bankAngle + Math.sin(world.elapsedTime * 2.5 + u.idlePhase) * 0.03
        : Math.sin(world.elapsedTime * 1.5 + u.idlePhase) * 0.014;
      ctx.rotate(rockPitch);
    }
    ctx.scale(flipSign, 1);

    if (shipSprite) {
      ctx.drawImage(shipSprite, -drawW * 0.5, -drawH * spec.yAnchor, drawW, drawH);
    } else {
      ctx.fillStyle = factionColor;
      ctx.beginPath();
      ctx.ellipse(0, -14, 18, 10, 0, 0, TWO_PI);
      ctx.fill();
    }

    // Subtle thematic vessel-class visual cues atop the real painted wooden caravel
    if (!u.dying) {
      if (u.type === 'flameBarge') {
        const glow = 0.72 + 0.28 * Math.sin(world.elapsedTime * 12 + u.idlePhase);
        ctx.fillStyle = `rgba(251, 146, 60, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(drawW * 0.36, -drawH * 0.22, 6.5, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(drawW * 0.36, -drawH * 0.22, 3.0, 0, TWO_PI);
        ctx.fill();
      } else if (u.type === 'powderSkiff') {
        const spark = Math.sin(world.elapsedTime * 22 + u.idlePhase) > 0;
        ctx.fillStyle = spark ? '#FEF9C3' : '#F97316';
        ctx.beginPath();
        ctx.arc(drawW * 0.28, -drawH * 0.26, spark ? 5.2 : 3.2, 0, TWO_PI);
        ctx.fill();
      } else if (u.type === 'bombardCaravel' && isAttacking && fireElapsed < 0.36) {
        const p = fireElapsed / 0.36;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.fillStyle = 'rgba(241, 245, 249, 0.90)';
        ctx.beginPath();
        ctx.arc(drawW * 0.42 + p * 12, -drawH * 0.24 - p * 6, 6 + p * 10, 0, TWO_PI);
        ctx.fill();
        if (p < 0.4) {
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.arc(drawW * 0.4, -drawH * 0.22, 6 * (1 - p * 2), 0, TWO_PI);
          ctx.fill();
        }
        ctx.restore();
      } else if (u.type === 'dragonship') {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(drawW * 0.42, -drawH * 0.26, 3.2, 0, TWO_PI);
        ctx.fill();
      }
    }
    ctx.restore();

    // Transport Barge crisp unit-count badge
    if (u.type === 'transportBarge' && !u.dying && (u.garrisonedUnitIds.length > 0 || selected)) {
      const cap = getTransportCapacity(world, u.faction);
      const label = `${u.garrisonedUnitIds.length}/${cap}`;
      const badgeW = label.length >= 5 ? 36 : 30;
      const badgeY = wy - actualVisH * spec.yAnchor - 18;
      ctx.fillStyle = THEME.slatePanel;
      ctx.strokeStyle = u.garrisonedUnitIds.length > 0 ? THEME.brassBright : factionLight;
      ctx.lineWidth = 1.4;
      ctx.fillRect(wx - badgeW * 0.5, badgeY, badgeW, 14);
      ctx.strokeRect(wx - badgeW * 0.5, badgeY, badgeW, 14);
      ctx.fillStyle = THEME.ivoryText;
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, wx, badgeY + 10);
      const carriesSov = u.garrisonedUnitIds.some((uid) =>
        world.units.some((x) => x.id === uid && x.type === 'highSovereign' && !x.dying),
      );
      if (carriesSov && (isAllied(world, u.faction, getLocalFactionId(world)) || world.spyRevealTimer > 0)) {
        drawCrownEmblem(ctx, wx, badgeY - 7, 0.95, '#FDE047', fCol.dark);
      }
    }
  } else if (spec.mode === 'wagon') {
    // Rich painted draft-horse & covered caravan wagon
    drawArticulatedMountedUnit(
      ctx,
      world,
      u,
      wx,
      wy,
      fCol,
      isMoving,
      isIdle,
      isAttacking,
      fireElapsed,
      windupCycle,
    );
  } else if (spec.mode === 'static') {
    // 100% REAL TIGHT-CROPPED PAINTED CAVALRY (58-66px!), WAR TUSKERS (78-86px!), SIEGE & 5 NEW DISTINCT PAINTED UNIT CLASSES!
    const isUnpackedCat = u.type === 'catapult' && !u.packed;
    const tintedRaster = getFactionTintedStaticSprite(
      pack.rasterBank,
      spec.assetKey,
      assets[spec.assetKey],
      factionColor,
      {
        tierTone: spec.tierTone,
        tintMode: spec.tintMode,
        cleanGreenFringe: spec.cleanGreenFringe,
        cleanFloorShadow: spec.cleanFloorShadow,
      },
    );

    const drawH = spec.targetVisibleH;
    const drawW = drawH * getRasterAspectRatio(tintedRaster, spec.fallbackAspectRatio);

    // Rich living kinematics for static painted classes:
    // - Cavalry & War Tuskers: full 3-part split-sprite scissoring gallop legs, airborne suspension arc,
    //   gallop squash-and-stretch, flowing faction cloak & fluttering lance pennant, swishing tail,
    //   living idle breathing/tail-flick, dramatic rearing charge lunge + steel glint on attack, and collapse on death!
    // - Foot static classes (Royal Guard, Crossbowman, Polearm Master, Obsidian Warden, Powder Sapper, Matchlock):
    //   crisp walk bob, breathing, and attack lunge/recoil.
    // - Siege: wheel rumble + recoil kick or forward ram thrust on ATTACK!
    const isCav = def.category === 'cavalry';
    const isFootStatic = !isCav && (def.category !== 'siege' || u.type === 'powderSapper');
    const frontIsRight = spec.baseFacing === 'right';
    const fwdSign = frontIsRight ? 1 : -1;
    const tNow = world.elapsedTime;
    const phase = u.stridePhase;

    const breathY = isIdle
      ? isCav
        ? 1.008 + Math.sin(tNow * 2.7 + u.idlePhase) * 0.015
        : isFootStatic
          ? 1.007 + Math.sin(tNow * IDLE_BREATH_FREQ + u.idlePhase) * 0.007
          : 1.0
      : 1.0;
    const cavStretchX =
      isCav && isMoving
        ? 1 + Math.cos(phase) * (isTusker ? 0.028 : 0.058)
        : 1.0;
    const cavStretchY =
      isCav && isMoving
        ? 1 - Math.cos(phase) * (isTusker ? 0.024 : 0.048)
        : breathY;

    const gallopLift =
      isCav && isMoving
        ? isTusker
          ? -Math.abs(Math.sin(phase)) * 2.8
          : -(0.5 + 0.5 * Math.sin(phase - 0.55)) * 5.0
        : isFootStatic && isMoving
          ? -Math.abs(Math.sin(phase)) * 1.8
          : 0;
    const idleMountShift =
      isCav && isIdle && !u.dying
        ? Math.sin(tNow * 1.35 + u.idlePhase) * 0.016
        : 0;
    const gallopRock =
      isCav && isMoving
        ? Math.sin(phase) * (isTusker ? 0.068 : 0.115)
        : isFootStatic && isMoving
          ? Math.sin(phase) * 0.032
          : idleMountShift;
    const siegeRumble =
      def.category === 'siege' && u.type !== 'powderSapper' && isMoving && !isUnpackedCat
        ? Math.sin(phase * 2) * 0.75
        : 0;

    let offsetX = 0;
    let attackLift = 0;
    let tilt = gallopRock;
    let cavSlashAlpha = 0;
    if (isAttacking && !u.dying) {
      if (u.type === 'ironcladRam' && fireElapsed < 0.24) {
        offsetX = Math.sin((fireElapsed / 0.24) * Math.PI) * 7.5;
      } else if (u.type === 'fieldBombard' || u.type === 'matchlockMarksman') {
        if (fireElapsed < 0.16) {
          const k = fireElapsed / 0.16;
          offsetX = -(u.type === 'fieldBombard' ? 6.5 : 3.2) * k;
          tilt -= 0.045 * k;
        } else if (fireElapsed < 0.55) {
          const rec = 1 - (fireElapsed - 0.16) / 0.39;
          offsetX = -(u.type === 'fieldBombard' ? 6.5 : 3.2) * rec * rec;
          tilt -= 0.045 * rec * rec;
        }
      } else if (u.type === 'bowman' && fireElapsed < 0.22) {
        // Subtle crossbow kickback recoil on Marksman/Steelbow release
        offsetX = -(1 - fireElapsed / 0.22) * 2.0;
      } else if ((u.type === 'mountedArcher' || u.type === 'steppeHorsebow') && fireElapsed < 0.26) {
        // Mounted archer crisp bow-release lean & recoil
        const k = Math.sin((fireElapsed / 0.26) * Math.PI);
        offsetX = -k * 2.8;
        tilt -= k * 0.07;
      } else if ((u.type === 'stoneHurler' || u.type === 'catapult') && fireElapsed < 0.24) {
        tilt += Math.sin((fireElapsed / 0.24) * Math.PI) * 0.06;
      } else if (isCav && u.type !== 'mountedArcher' && u.type !== 'steppeHorsebow') {
        // Dramatic cavalry rear-up + forward lance/sabre charge lunge!
        if (fireElapsed < 0.14) {
          const k = fireElapsed / 0.14;
          attackLift = -k * (isTusker ? 2.8 : 4.6);
          tilt -= k * (isTusker ? 0.08 : 0.14);
          offsetX = -k * 2.0;
        } else if (fireElapsed < 0.42) {
          const k = (fireElapsed - 0.14) / 0.28;
          const thrust = Math.sin(k * Math.PI);
          offsetX = thrust * (isTusker ? 6.5 : 9.2);
          tilt += thrust * (isTusker ? 0.09 : 0.12);
          attackLift = -(1 - k) * (isTusker ? 1.5 : 2.6);
          cavSlashAlpha = thrust * 0.85;
        }
      } else if (isFootStatic && u.type !== 'bowman') {
        if (fireElapsed < 0.3) {
          const swing = Math.sin((fireElapsed / 0.3) * Math.PI);
          offsetX = swing * 3.8;
          tilt += swing * 0.06;
        }
      }
    }

    const dirSign = u.facingRight ? 1 : -1;
    const deathFall = u.dying ? Math.min(1, 1 - u.deathTimer / 0.85) : 0;
    ctx.save();
    if (u.dying) {
      ctx.globalAlpha = Math.max(0, u.deathTimer / 0.85);
    }
    ctx.translate(
      wx + offsetX * dirSign,
      wy + gallopLift + attackLift + siegeRumble + deathFall * 6 + 2,
    );
    ctx.scale(flipSign * cavStretchX, cavStretchY);
    const localTilt =
      tilt * (flipSign === dirSign ? 1 : -1) +
      (u.dying && isCav ? -fwdSign * deathFall * 1.05 : 0);
    if (localTilt !== 0) ctx.rotate(localTilt);

    // 1. Live Swishing Horse/Camel Tail & Flowing Rider Cloak behind the mount (drawn behind sprite)
    if (isCav && !isTusker && !u.dying) {
      const tailX = -fwdSign * drawW * 0.35;
      const tailY = -drawH * (spec.yAnchor - 0.42);
      const tailFlick = isMoving
        ? Math.sin(phase * 1.5 + tNow * 6) * 5.2
        : Math.sin(tNow * 2.2 + u.idlePhase) > 0.72
          ? Math.sin(tNow * 14 + u.idlePhase) * 4.5
          : Math.sin(tNow * 1.4 + u.idlePhase) * 1.2;
      const tailLen = drawW * (isMoving ? 0.25 : 0.16);
      const tailDrop = isMoving ? drawH * 0.06 : drawH * 0.20;
      ctx.save();
      ctx.strokeStyle = u.type === 'dromedaryRider' ? '#785634' : '#2C1D13';
      ctx.lineWidth = isMoving ? 3.2 : 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.quadraticCurveTo(
        tailX - fwdSign * tailLen * 0.55,
        tailY + tailDrop * 0.45 + tailFlick * 0.6,
        tailX - fwdSign * tailLen,
        tailY + tailDrop + tailFlick,
      );
      ctx.stroke();

      // Flowing heraldic rider cloak streaming in the wind / gallop!
      const cloakX = -fwdSign * drawW * 0.07;
      const cloakY = -drawH * (spec.yAnchor - 0.24);
      const wave1 = Math.sin(tNow * (isMoving ? 13.5 : 3.2) + u.idlePhase + phase * 0.5) * (isMoving ? 4.2 : 1.5);
      const wave2 = Math.cos(tNow * (isMoving ? 15.0 : 3.8) + u.idlePhase) * (isMoving ? 3.5 : 1.2);
      const cloakLen = drawW * (isMoving ? 0.34 : 0.17);
      const cloakDrop = drawH * (isMoving ? 0.14 : 0.25);
      ctx.fillStyle = factionColor;
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cloakX, cloakY);
      ctx.quadraticCurveTo(
        cloakX - fwdSign * cloakLen * 0.55,
        cloakY + cloakDrop * 0.35 + wave1,
        cloakX - fwdSign * cloakLen,
        cloakY + cloakDrop * 0.65 + wave2,
      );
      ctx.lineTo(cloakX - fwdSign * cloakLen * 0.84, cloakY + cloakDrop + wave1 * 0.7);
      ctx.quadraticCurveTo(
        cloakX - fwdSign * cloakLen * 0.42,
        cloakY + cloakDrop * 0.85 + wave2 * 0.5,
        cloakX - fwdSign * 2,
        cloakY + drawH * 0.16,
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Render Painted Sprite — Cavalry use 3-Part Split-Sprite Scissoring Gallop Legs while moving!
    if (tintedRaster) {
      const srcW = 'naturalWidth' in tintedRaster ? tintedRaster.naturalWidth : tintedRaster.width;
      const srcH = 'naturalHeight' in tintedRaster ? tintedRaster.naturalHeight : tintedRaster.height;
      const drawTopY = -drawH * spec.yAnchor;

      if (isCav && isMoving && srcW > 16 && srcH > 16) {
        const splitFrac = isTusker ? 0.67 : 0.69;
        const overlapFrac = 0.04;
        const srcSplitY = Math.round(srcH * splitFrac);
        const srcOverlap = Math.max(2, Math.round(srcH * overlapFrac));
        const dstSplitY = drawTopY + drawH * splitFrac;
        const dstLegH = drawH * (1 - splitFrac + overlapFrac);
        const halfSrcW = Math.round(srcW * 0.5);
        const halfDstW = drawW * 0.5;

        // Opposite-phase scissor stride for Fore Legs & Hind Legs!
        const strideAmp = isTusker ? 0.22 : 0.38;
        const liftAmp = isTusker ? 1.9 : 3.6;
        const foreSwing = Math.sin(phase);
        const hindSwing = -Math.sin(phase + (isTusker ? 0.25 : 0.68));
        const foreShear = fwdSign * foreSwing * strideAmp;
        const hindShear = fwdSign * hindSwing * strideAmp;
        const foreLift = -Math.max(0, foreSwing) * liftAmp;
        const hindLift = -Math.max(0, hindSwing) * liftAmp;

        const hindSrcX = frontIsRight ? 0 : halfSrcW;
        const foreSrcX = frontIsRight ? halfSrcW : 0;
        const hindDstX = frontIsRight ? -halfDstW : 0;
        const foreDstX = frontIsRight ? 0 : -halfDstW;

        // 2a. Hind Legs (pivoted cleanly around the belly/hock joint!)
        ctx.save();
        ctx.translate(hindDstX + halfDstW * 0.5, dstSplitY);
        ctx.transform(1, 0, hindShear, 1, 0, hindLift);
        ctx.drawImage(
          tintedRaster,
          hindSrcX,
          Math.max(0, srcSplitY - srcOverlap),
          halfSrcW,
          srcH - Math.max(0, srcSplitY - srcOverlap),
          -halfDstW * 0.5,
          -drawH * overlapFrac,
          halfDstW,
          dstLegH,
        );
        ctx.restore();

        // 2b. Fore Legs (counter-phase reach & gather!)
        ctx.save();
        ctx.translate(foreDstX + halfDstW * 0.5, dstSplitY);
        ctx.transform(1, 0, foreShear, 1, 0, foreLift);
        ctx.drawImage(
          tintedRaster,
          foreSrcX,
          Math.max(0, srcSplitY - srcOverlap),
          srcW - foreSrcX > halfSrcW ? halfSrcW : srcW - foreSrcX,
          srcH - Math.max(0, srcSplitY - srcOverlap),
          -halfDstW * 0.5,
          -drawH * overlapFrac,
          halfDstW,
          dstLegH,
        );
        ctx.restore();

        // 2c. Upper Rider + Mount Torso (cleanly overlaps seam with zero tear!)
        ctx.drawImage(
          tintedRaster,
          0,
          0,
          srcW,
          Math.min(srcH, srcSplitY + srcOverlap),
          -drawW * 0.5,
          drawTopY,
          drawW,
          drawH * (splitFrac + overlapFrac),
        );
      } else {
        ctx.drawImage(tintedRaster, -drawW * 0.5, drawTopY, drawW, drawH);
      }
    } else {
      ctx.fillStyle = factionColor;
      ctx.beginPath();
      ctx.ellipse(0, -drawH * 0.4, drawW * 0.3, drawH * 0.35, 0, 0, TWO_PI);
      ctx.fill();
    }

    // 3. Fluttering Lance Pennant on Knight / Cuirassier / Outrider + Gleaming Melee Charge Slash Arc!
    if (
      (u.type === 'heavyLancer' || u.type === 'imperialCuirassier' || u.type === 'outrider') &&
      !u.dying
    ) {
      const penX = fwdSign * drawW * 0.24;
      const penY = -drawH * (spec.yAnchor - 0.12);
      const flutter = Math.sin(tNow * (isMoving ? 16 : 4.5) + u.idlePhase) * (isMoving ? 3.4 : 1.4);
      const penLen = drawW * (isMoving ? 0.22 : 0.13);
      ctx.save();
      ctx.fillStyle = factionColor;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(penX, penY);
      ctx.quadraticCurveTo(penX - fwdSign * penLen * 0.5, penY - 1.5 + flutter, penX - fwdSign * penLen, penY + 1 + flutter);
      ctx.lineTo(penX - fwdSign * penLen * 0.78, penY + 3.8 + flutter * 0.7);
      ctx.lineTo(penX, penY + 4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (cavSlashAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = cavSlashAlpha;
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = isTusker ? 3.2 : 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(
        fwdSign * drawW * 0.28,
        -drawH * (spec.yAnchor - 0.42),
        drawW * 0.28,
        frontIsRight ? -0.95 : Math.PI - 0.55,
        frontIsRight ? 0.55 : Math.PI + 0.95,
      );
      ctx.stroke();
      ctx.restore();
    }

    // Crisp blackpowder muzzle flash & billowing white smoke on Matchlock Marksman & Field Bombard!
    if (
      (u.type === 'matchlockMarksman' || u.type === 'fieldBombard') &&
      isAttacking &&
      !u.dying &&
      fireElapsed < 0.36
    ) {
      const p = fireElapsed / 0.36;
      const mx = drawW * (u.type === 'fieldBombard' ? 0.44 : 0.46);
      const my = -drawH * (u.type === 'fieldBombard' ? 0.52 : 0.58);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.beginPath();
      ctx.arc(mx + p * 14, my - p * 6, (u.type === 'fieldBombard' ? 7 : 5) + p * 9, 0, TWO_PI);
      ctx.arc(mx + 4 + p * 9, my - 3 - p * 3, 4 + p * 6, 0, TWO_PI);
      ctx.fill();
      if (p < 0.4) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(mx, my, (u.type === 'fieldBombard' ? 6.5 : 4.2) * (1 - p * 2), 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(mx, my, (u.type === 'fieldBombard' ? 3.2 : 2.0) * (1 - p * 2), 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }

    // Live sizzling golden spark flicker at the tip of the painted Powder Sapper's fuse!
    if (u.type === 'powderSapper' && !u.dying) {
      const spark = Math.sin(world.elapsedTime * 24 + u.idlePhase) > 0;
      ctx.fillStyle = spark ? '#FEF9C3' : '#F97316';
      ctx.beginPath();
      ctx.arc(drawW * 0.40, -drawH * 0.72, spark ? 3.2 : 1.9, 0, TWO_PI);
      ctx.fill();
    }

    // Minimal gleaming gold crest pip on Sovereign-tier elites & Citadel Uniques
    if (!u.dying && spec.isEliteCrest) {
      ctx.fillStyle = THEME.brassBright;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -drawH * spec.yAnchor - 3, 3.0, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (spec.mode === 'roadster') {
    const wheelSpin = u.stridePhase;
    const stepHop = isMoving ? Math.sin(u.stridePhase * 2) * 0.75 : 0;
    ctx.save();
    if (u.dying) ctx.globalAlpha = Math.max(0, u.deathTimer / 0.85);
    ctx.translate(wx, wy + stepHop);
    ctx.scale(flipSign * 0.86, 0.86);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-25, -8);
    ctx.lineTo(-22, -19);
    ctx.lineTo(-10, -23);
    ctx.lineTo(14, -22);
    ctx.lineTo(26, -15);
    ctx.lineTo(27, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(-14, -22);
    ctx.lineTo(-7, -30);
    ctx.lineTo(7, -30);
    ctx.lineTo(13, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(4, -29);
    ctx.lineTo(11, -21);
    ctx.lineTo(6, -21);
    ctx.lineTo(1, -29);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = factionColor;
    ctx.fillRect(-22, -16, 46, 3.5);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-20, -19, 41, 1.8);

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(25, -13, 3.2, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
    ctx.beginPath();
    ctx.moveTo(27, -15);
    ctx.lineTo(44, -21);
    ctx.lineTo(44, -7);
    ctx.lineTo(27, -11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#B48A3E';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-5, -34, 11, 5);
    ctx.strokeRect(-5, -34, 11, 5);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(5, -34.5, 13, 2);
    ctx.fillRect(5, -31.5, 13, 2);

    for (const wxWheel of [-14, 14]) {
      ctx.save();
      ctx.translate(wxWheel, -6);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 6.8, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(wheelSpin);
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Visible medieval carried pack for Settlers (burlap food sack, bundled logs, gold satchel, stone blocks)
  if (u.type === 'settler' && u.carryAmount > 0 && u.carryType && !u.dying) {
    const packBob = isMoving ? -Math.abs(Math.sin(u.stridePhase)) * 1.9 : 0;
    drawSettlerCarryPack(ctx, wx, wy + packBob, u.facingRight, u.carryType);
  }

  // Hit flash synced to cropped unit height
  if (u.hitFlashTimer > 0 && !u.dying) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.arc(wx, wy - actualVisH * 0.48, Math.max(0, ringR * 0.78), 0, Math.PI * 2);
    ctx.fill();
  }

  // Health Bar tightly synced above actual cropped visible sprite top!
  const spriteTopOffset = Math.round(actualVisH * (spec.mode === 'spritesheet' ? 1.0 : spec.yAnchor));
  const hpBarY = wy - spriteTopOffset - 9;
  if (!u.dying && shouldShowHealthBar(world, selected, u.hp, u.maxHp, true)) {
    drawHealthBar(
      ctx,
      wx,
      hpBarY,
      def.category === 'siege' && u.type !== 'powderSapper' || isTusker
        ? 44
        : def.category === 'cavalry' || def.domain === 'naval'
          ? 38
          : 30,
      u.hp / u.maxHp,
      factionColor,
      getDiplomacyRole(world, u.faction),
    );
  }

  // Catapult Pack/Unpack progress bar
  if (u.type === 'catapult' && u.isPackingToggle) {
    drawHealthBar(ctx, wx, hpBarY - 9, 44, u.packProgress, THEME.brassBright, 'neutral');
  }

  // Harmonic conversion progress bar
  if (u.convertProgress > 0.05 && !u.dying) {
    drawHealthBar(ctx, wx, hpBarY - 9, 30, u.convertProgress, '#38BDF8', 'neutral');
  }

  // Ironclad Ram garrisoned infantry pips
  if (u.type === 'ironcladRam' && u.garrisonedUnitIds.length > 0 && !u.dying) {
    ctx.fillStyle = THEME.brassBright;
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`+${u.garrisonedUnitIds.length}`, wx, hpBarY - 5);
  }

  ctx.restore();
}

function drawSettlerCarryPack(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  facingRight: boolean,
  carryType: 'wood' | 'food' | 'gold' | 'stone',
): void {
  const dir = facingRight ? 1 : -1;
  const px = wx + dir * 7.5;
  const py = wy - 15;
  ctx.save();
  ctx.translate(px, py);

  if (carryType === 'food') {
    // Bulging tied burlap harvest sack / woven basket
    ctx.fillStyle = '#C29B61';
    ctx.strokeStyle = '#4A3219';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 5.2, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tied sack neck & golden harvest peek
    ctx.fillStyle = '#9A7442';
    ctx.fillRect(-2, -4.5, 4, 2.5);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, -3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (carryType === 'wood') {
    // Bundled timber logs held under arm
    ctx.fillStyle = '#8C5A30';
    ctx.strokeStyle = '#3B2311';
    ctx.lineWidth = 1;
    for (const [lx, ly] of [[-1, -2], [1, 0.5], [-0.5, 2.5]]) {
      ctx.fillRect(lx - 4.5, ly - 1.5, 9, 2.8);
      ctx.strokeRect(lx - 4.5, ly - 1.5, 9, 2.8);
    }
    // Lighter cut log ends
    ctx.fillStyle = '#D6B483';
    ctx.fillRect(3.5 * dir, -2.5, 2, 5.5);
  } else if (carryType === 'gold') {
    // Leather ore satchel brimming with sparkling gold nuggets
    ctx.fillStyle = '#784421';
    ctx.strokeStyle = '#2B180B';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 4.8, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-1.8, -1.2, 2.2, 0, Math.PI * 2);
    ctx.arc(1.8, -1.5, 2.0, 0, Math.PI * 2);
    ctx.arc(0, -2.8, 1.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Chiseled limestone quarry blocks in a sling
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.1;
    ctx.fillRect(-4.5, -2.5, 5.5, 4.5);
    ctx.strokeRect(-4.5, -2.5, 5.5, 4.5);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(0, -1, 5, 4.2);
    ctx.strokeRect(0, -1, 5, 4.2);
  }
  ctx.restore();
}

function drawCrownEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  fill = '#FDE047',
  stroke = '#78350F',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-7, 4);
  ctx.lineTo(-8, -3);
  ctx.lineTo(-3.5, 0.5);
  ctx.lineTo(0, -6);
  ctx.lineTo(3.5, 0.5);
  ctx.lineTo(8, -3);
  ctx.lineTo(7, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function isArticulatedMountUnit(type: UnitEntity['type']): boolean {
  return (
    type === 'outrider' ||
    type === 'heavyLancer' ||
    type === 'dromedaryRider' ||
    type === 'mountedArcher' ||
    type === 'steppeHorsebow' ||
    type === 'imperialCuirassier' ||
    type === 'warTusker' ||
    type === 'royalTusker' ||
    type === 'merchantWagon'
  );
}

// ============================================================================
// REALISTIC PAINTERLY MEDIEVAL MOUNTED UNIT RENDERER
// ============================================================================

interface WeatheredHeraldicPalette {
  sunlit: string;
  mid: string;
  shadow: string;
  deep: string;
  trim: string;
}

interface HorseCoatPalette {
  sunlit: string;
  mid: string;
  shadow: string;
  deepShadow: string;
  mane: string;
  muzzle: string;
  hoof: string;
  dapple?: string;
}

const STEEL = {
  deep: '#3B424B',
  shadow: '#5A626B',
  mid: '#8A939E',
  light: '#C5CDD6',
  glint: '#F1F5F9',
} as const;

const BRASS = {
  shadow: '#6A4E24',
  mid: '#9C7A3C',
  light: '#CDB06E',
} as const;

const LEATHER = {
  deep: '#24170F',
  dark: '#382418',
  mid: '#523724',
  light: '#725038',
} as const;

const HORSE_COATS: readonly HorseCoatPalette[] = [
  // Rich Dark Bay
  {
    sunlit: '#7D4B2E',
    mid: '#5B331E',
    shadow: '#3E2012',
    deepShadow: '#2A150B',
    mane: '#1D1512',
    muzzle: '#3A261B',
    hoof: '#241F1C',
  },
  // Warm Chestnut
  {
    sunlit: '#A05E3A',
    mid: '#7A4124',
    shadow: '#552B17',
    deepShadow: '#3A1C0E',
    mane: '#4E2714',
    muzzle: '#5D3622',
    hoof: '#2A231E',
  },
  // Dapple Steel-Gray
  {
    sunlit: '#B2B7BC',
    mid: '#888C90',
    shadow: '#5F646A',
    deepShadow: '#41454A',
    mane: '#4E5258',
    muzzle: '#50545A',
    hoof: '#2B2D30',
    dapple: 'rgba(232, 236, 240, 0.26)',
  },
  // Charcoal Black
  {
    sunlit: '#4B4C52',
    mid: '#2F2E32',
    shadow: '#201F23',
    deepShadow: '#151418',
    mane: '#161518',
    muzzle: '#252428',
    hoof: '#1C1B1D',
  },
  // Muted Buckskin-Bay
  {
    sunlit: '#A17E58',
    mid: '#7D5B3B',
    shadow: '#593E26',
    deepShadow: '#3B2818',
    mane: '#241A13',
    muzzle: '#4D3827',
    hoof: '#26201B',
  },
  // Deep Mahogany Bay
  {
    sunlit: '#844C35',
    mid: '#633422',
    shadow: '#432115',
    deepShadow: '#2B140C',
    mane: '#1B1411',
    muzzle: '#3D251B',
    hoof: '#241E1B',
  },
];

const DROMEDARY_COATS: readonly HorseCoatPalette[] = [
  {
    sunlit: '#CFAF80',
    mid: '#AE8B5C',
    shadow: '#7E613E',
    deepShadow: '#594329',
    mane: '#6B5032',
    muzzle: '#7C6142',
    hoof: '#3B2F24',
  },
  {
    sunlit: '#C39F71',
    mid: '#A07C4E',
    shadow: '#735634',
    deepShadow: '#513B22',
    mane: '#5D4327',
    muzzle: '#6E5336',
    hoof: '#382C22',
  },
  {
    sunlit: '#D8BD93',
    mid: '#B9996C',
    shadow: '#8A6E4A',
    deepShadow: '#624C32',
    mane: '#765B3B',
    muzzle: '#856B4D',
    hoof: '#3F3327',
  },
  {
    sunlit: '#B48D60',
    mid: '#916D44',
    shadow: '#674A2C',
    deepShadow: '#48331D',
    mane: '#523920',
    muzzle: '#634A30',
    hoof: '#34281E',
  },
];

const WEATHERED_PALETTE_CACHE: Record<string, WeatheredHeraldicPalette> = {};

function hashUnitId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (!Number.isFinite(n)) return [120, 130, 125];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbCss(r: number, g: number, b: number): string {
  return `rgb(${Math.max(0, Math.min(255, Math.round(r)))}, ${Math.max(0, Math.min(255, Math.round(g)))}, ${Math.max(0, Math.min(255, Math.round(b)))})`;
}

/**
 * Converts a faction banner color into a rich, slightly desaturated weathered medieval textile ramp
 * (sunlit weave, mid-tone cloth, deep shadow fold) — never neon or flat saturated primaries.
 */
function getWeatheredHeraldicPalette(fCol: TeamColorDef): WeatheredHeraldicPalette {
  const cached = WEATHERED_PALETTE_CACHE[fCol.id];
  if (cached) return cached;
  const [r, g, b] = hexToRgb(fCol.primary);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  // Pull ~30% toward warm weathered flax/slate so textiles read gritty and authentic over highland grass
  const dr = r * 0.68 + lum * 0.22 + 122 * 0.10;
  const dg = g * 0.68 + lum * 0.22 + 114 * 0.10;
  const db = b * 0.68 + lum * 0.22 + 98 * 0.10;

  const palette: WeatheredHeraldicPalette = {
    sunlit: rgbCss(dr * 1.16 + 22, dg * 1.15 + 20, db * 1.08 + 12),
    mid: rgbCss(dr * 0.90, dg * 0.90, db * 0.89),
    shadow: rgbCss(dr * 0.58 + 10, dg * 0.58 + 12, db * 0.62 + 14),
    deep: rgbCss(dr * 0.36 + 10, dg * 0.36 + 11, db * 0.42 + 14),
    trim: rgbCss(dr * 0.45 + 112, dg * 0.45 + 96, db * 0.38 + 64),
  };
  WEATHERED_PALETTE_CACHE[fCol.id] = palette;
  return palette;
}

/**
 * Draws a tapered painterly polygon segment between (x0, y0) and (x1, y1) with top-left highlight & shadow edge.
 * Zero thick black outlines.
 */
function drawTaperedLimbSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number,
  baseCol: string,
  highlightCol?: string,
  shadowEdgeCol?: string,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) return;
  const nx = -dy / len;
  const ny = dx / len;
  const hw0 = w0 * 0.5;
  const hw1 = w1 * 0.5;

  ctx.fillStyle = baseCol;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * hw0, y0 + ny * hw0);
  ctx.lineTo(x1 + nx * hw1, y1 + ny * hw1);
  ctx.lineTo(x1 - nx * hw1, y1 - ny * hw1);
  ctx.lineTo(x0 - nx * hw0, y0 - ny * hw0);
  ctx.closePath();
  ctx.fill();

  if (highlightCol) {
    ctx.strokeStyle = highlightCol;
    ctx.lineWidth = Math.max(0.55, w1 * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + nx * (hw0 * 0.55), y0 + ny * (hw0 * 0.55));
    ctx.lineTo(x1 + nx * (hw1 * 0.55), y1 + ny * (hw1 * 0.55));
    ctx.stroke();
  }
  if (shadowEdgeCol) {
    ctx.strokeStyle = shadowEdgeCol;
    ctx.lineWidth = 0.55;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 - nx * (hw0 * 0.85), y0 - ny * (hw0 * 0.85));
    ctx.lineTo(x1 - nx * (hw1 * 0.85), y1 - ny * (hw1 * 0.85));
    ctx.stroke();
  }
}

/**
 * Slender, anatomically contoured two-jointed equine/dromedary leg (shoulder/thigh -> knee/hock -> slender cannon -> fetlock -> dark hoof).
 * Forelegs flex backward at the knee; hindlegs show natural equine hock angulation.
 * Zero thick black cartoon strokes!
 */
function drawTaperedEquineLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  upperLen: number,
  lowerLen: number,
  hipAng: number,
  jointFlex: number,
  isFore: boolean,
  isFar: boolean,
  coat: HorseCoatPalette,
  isHeavy = false,
  isDromedary = false,
): void {
  const kneeX = hipX + Math.sin(hipAng) * upperLen;
  const kneeY = hipY + Math.cos(hipAng) * upperLen;
  // Foreleg knees bend backward (-flex); hindleg hocks flex slightly forward (+flex)
  const lowerAng = isFore ? hipAng - jointFlex : hipAng + jointFlex;
  const fetX = kneeX + Math.sin(lowerAng) * (lowerLen * 0.86);
  const fetY = Math.min(-0.6, kneeY + Math.cos(lowerAng) * (lowerLen * 0.86));
  const footX = fetX + Math.sin(lowerAng + (isFore ? 0.16 : 0.14)) * (lowerLen * 0.18);
  const footY = Math.min(0.2, fetY + Math.cos(lowerAng) * (lowerLen * 0.18));

  const wScale = isHeavy ? 1.15 : isDromedary ? 0.86 : 1.0;
  const upperTopW = (isFore ? 3.5 : 4.2) * wScale;
  const jointW = (isFore ? 1.85 : 2.05) * wScale;
  const cannonTopW = 1.55 * wScale;
  const ankleW = 1.1 * wScale;

  const upperCol = isFar ? coat.deepShadow : coat.mid;
  const lowerCol = isFar ? coat.deepShadow : coat.shadow;
  const hiCol = isFar ? undefined : coat.sunlit;
  const edgeShade = isFar ? undefined : 'rgba(28, 19, 13, 0.28)';

  ctx.save();
  // Muscular upper shoulder/thigh tapering to knee/hock
  drawTaperedLimbSegment(
    ctx,
    hipX,
    hipY,
    kneeX,
    kneeY,
    upperTopW,
    jointW,
    upperCol,
    hiCol,
    edgeShade,
  );
  // Subtle knee/hock joint articulation knob
  ctx.fillStyle = lowerCol;
  ctx.beginPath();
  ctx.arc(kneeX, kneeY, Math.max(0.4, jointW * 0.5), 0, TWO_PI);
  ctx.fill();

  // Slender lower cannon bone tapering to fetlock
  drawTaperedLimbSegment(
    ctx,
    kneeX,
    kneeY,
    fetX,
    fetY,
    cannonTopW,
    ankleW,
    lowerCol,
    isFar ? undefined : coat.mid,
    edgeShade,
  );

  // Subtle fetlock tuft / pastern
  ctx.fillStyle = isFar ? coat.deepShadow : coat.shadow;
  ctx.beginPath();
  ctx.arc(fetX, fetY, Math.max(0.4, ankleW * 0.62), 0, TWO_PI);
  ctx.fill();

  // Sculpted angled dark hoof (or soft split desert foot for dromedary)
  ctx.fillStyle = isFar ? '#1A1613' : coat.hoof;
  if (isDromedary) {
    ctx.beginPath();
    ctx.ellipse(footX + 0.7, footY, 2.1, 1.05, 0, 0, TWO_PI);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(fetX - 0.6, fetY + 0.1);
    ctx.lineTo(footX + 1.5, footY + 0.2);
    ctx.lineTo(footX - 1.1, footY + 0.2);
    ctx.lineTo(fetX - 1.0, fetY + 0.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Painterly tapered pillar leg for War Tusker / Ironclad Tusker (zero thick black outlines).
 */
function drawTaperedTuskerLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  upperLen: number,
  lowerLen: number,
  hipAng: number,
  kneeFlex: number,
  isFar: boolean,
  skinSunlit: string,
  skinMid: string,
  skinShadow: string,
  skinDeep: string,
): void {
  const kneeX = hipX + Math.sin(hipAng) * upperLen;
  const kneeY = hipY + Math.cos(hipAng) * upperLen;
  const lowerAng = hipAng - kneeFlex;
  const footX = kneeX + Math.sin(lowerAng) * lowerLen;
  const footY = Math.min(0.4, kneeY + Math.cos(lowerAng) * lowerLen);

  ctx.save();
  drawTaperedLimbSegment(
    ctx,
    hipX,
    hipY,
    kneeX,
    kneeY,
    6.4,
    5.2,
    isFar ? skinDeep : skinMid,
    isFar ? undefined : skinSunlit,
    isFar ? undefined : 'rgba(26, 30, 36, 0.34)',
  );
  drawTaperedLimbSegment(
    ctx,
    kneeX,
    kneeY,
    footX,
    footY,
    5.0,
    4.6,
    isFar ? skinDeep : skinShadow,
    isFar ? undefined : skinMid,
    isFar ? undefined : 'rgba(26, 30, 36, 0.34)',
  );
  // Broad cushioned foot pad + muted ivory toes
  ctx.fillStyle = isFar ? '#2B3036' : '#40464E';
  ctx.beginPath();
  ctx.ellipse(footX + 0.4, footY - 0.3, 3.0, 1.5, 0, 0, TWO_PI);
  ctx.fill();
  if (!isFar) {
    ctx.fillStyle = '#C9C1AD';
    ctx.beginPath();
    ctx.arc(footX + 1.8, footY - 0.5, 0.85, 0, TWO_PI);
    ctx.arc(footX + 0.4, footY - 0.2, 0.85, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

type RiderHelmStyle =
  | 'leather_cap'
  | 'kettle'
  | 'kettle_plume'
  | 'bascinet'
  | 'great_helm'
  | 'cuirassier_sallet'
  | 'wrapped_conical'
  | 'steppe_conical';

type RiderWeaponStyle = 'broadsword' | 'saber' | 'lance' | 'recurve_bow';

/**
 * Renders a realistic adult medieval rider (~1/7th head scale, sculpted steel headgear,
 * broad armored shoulders, narrow waist seated low in saddle, bent knee in stirrup,
 * tapered heraldic shield, optional feathered back-standard plumes, and slender medieval weapon).
 */
function drawRealisticMedievalRider(
  ctx: CanvasRenderingContext2D,
  heraldic: WeatheredHeraldicPalette,
  helmStyle: RiderHelmStyle,
  weaponStyle: RiderWeaponStyle,
  isHeavyPlate: boolean,
  hasPauldrons: boolean,
  hasShield: boolean,
  isCuirassier: boolean,
  isCrownLancer: boolean,
  isMoving: boolean,
  isAttacking: boolean,
  phase: number,
  meleeLunge: number,
  windupCycle: number,
  idleTailFlick: number,
  saddleX: number,
  saddleY: number,
  hasBackPlumes = false,
  isDarkIron = false,
): void {
  const cloakWave = isMoving ? Math.sin(phase * 1.45) * 2.1 : idleTailFlick * 0.28;
  const riderLean =
    isAttacking && weaponStyle === 'lance'
      ? meleeLunge * 0.065
      : isAttacking && (weaponStyle === 'broadsword' || weaponStyle === 'saber')
        ? meleeLunge * 0.045
        : isMoving
          ? 0.032
          : 0;

  ctx.save();
  ctx.translate(saddleX, saddleY);

  // 1. Sculpted Bent Rider Leg & Boot seated low in the saddle, angled forward into stirrup
  // Cast shadow under leg onto saddlecloth/barding
  ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2.0, 4.6, 3.8, 1.8, 0.35, 0, TWO_PI);
  ctx.fill();

  // Thigh (from hip to forward bent knee)
  const kneeX = 4.2;
  const kneeY = 3.2;
  const bootX = 2.0;
  const bootY = 8.4;
  drawTaperedLimbSegment(
    ctx,
    0.0,
    -0.5,
    kneeX,
    kneeY,
    3.6,
    2.5,
    isHeavyPlate ? STEEL.mid : heraldic.shadow,
    isHeavyPlate ? STEEL.light : heraldic.mid,
    'rgba(24, 20, 16, 0.35)',
  );
  // Steel poleyn knee cop on armored riders
  if (isHeavyPlate || hasPauldrons) {
    ctx.fillStyle = STEEL.light;
    ctx.beginPath();
    ctx.arc(kneeX + 0.2, kneeY, 1.3, 0, TWO_PI);
    ctx.fill();
  }
  // Lower shin / riding boot angling down into stirrup
  drawTaperedLimbSegment(
    ctx,
    kneeX,
    kneeY,
    bootX,
    bootY,
    2.3,
    1.7,
    isHeavyPlate ? STEEL.shadow : LEATHER.dark,
    isHeavyPlate ? STEEL.mid : LEATHER.mid,
    'rgba(20, 16, 12, 0.35)',
  );
  // Boot toe & dark-steel stirrup iron + strap
  ctx.strokeStyle = LEATHER.deep;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(0.8, -0.5);
  ctx.lineTo(bootX, bootY - 0.5);
  ctx.stroke();
  ctx.fillStyle = isHeavyPlate ? STEEL.deep : LEATHER.deep;
  ctx.beginPath();
  ctx.moveTo(bootX - 0.8, bootY - 0.6);
  ctx.lineTo(bootX + 2.8, bootY + 0.5);
  ctx.lineTo(bootX + 2.4, bootY + 1.3);
  ctx.lineTo(bootX - 1.1, bootY + 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = STEEL.shadow;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(bootX - 0.5, bootY + 1.1);
  ctx.lineTo(bootX + 2.2, bootY + 1.1);
  ctx.stroke();

  // Upper body with subtle combat/gallop forward lean
  ctx.save();
  ctx.rotate(riderLean);

  // 1b. Vanguard Rider Distinctive Tall Feathered Back-Standard Wing Plumes!
  if (hasBackPlumes) {
    ctx.save();
    const wingSway = isMoving ? Math.sin(phase * 1.4) * 1.1 : idleTailFlick * 0.2;
    for (const offset of [-1.4, 0.4]) {
      const bx = -2.6 + offset;
      const by = -9.6;
      // Curved wooden wing spar arching heroically above rider's back
      ctx.strokeStyle = BRASS.mid;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(bx, by + 3.2);
      ctx.bezierCurveTo(bx - 3.6, by - 2.5, bx - 5.2, by - 9.8, bx - 2.2 + wingSway * 0.4, by - 14.2);
      ctx.stroke();
      // Tapered sunlit & heraldic eagle feathers fanning backward from spar
      for (let f = 0; f < 6; f++) {
        const u = f / 5;
        const sx = bx - 2.4 - Math.sin(u * Math.PI) * 2.2 + u * 0.4;
        const sy = by - u * 13.0;
        const fLen = 4.6 + (1 - Math.abs(u - 0.5) * 1.6) * 2.4;
        ctx.strokeStyle = f % 2 === 0 ? '#EAE4D5' : heraldic.sunlit;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - fLen, sy - 1.2 + wingSway * 0.35);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 2. Weathered Heraldic Cloak / Mantle flowing back over the croup
  ctx.save();
  const cloakGrad = ctx.createLinearGradient(-11, -11, -2, 0);
  cloakGrad.addColorStop(0, heraldic.mid);
  cloakGrad.addColorStop(0.55, heraldic.shadow);
  cloakGrad.addColorStop(1, heraldic.deep);
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(-2.2, -10.5);
  ctx.bezierCurveTo(
    -7.5 - (isMoving ? 3.5 : 0.8),
    -7.5 + cloakWave * 0.45,
    -11.5 - (isMoving ? 5.2 : 1.0),
    -2.5 + cloakWave * 0.8,
    -10.2 - (isMoving ? 4.8 : 0.6),
    1.8 + cloakWave,
  );
  ctx.quadraticCurveTo(-6.2, 1.4 + cloakWave * 0.5, -2.8, -1.2);
  ctx.closePath();
  ctx.fill();
  // Sunlit upper shoulder fold of cloak
  ctx.strokeStyle = heraldic.sunlit;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-2.5, -10.2);
  ctx.quadraticCurveTo(-7.2 - (isMoving ? 2.8 : 0.5), -6.8 + cloakWave * 0.4, -9.8 - (isMoving ? 3.5 : 0.5), -1.8 + cloakWave * 0.75);
  ctx.stroke();
  ctx.restore();

  // 3. Sculpted Torso: Broad Armored Shoulders Tapering to Belted Narrow Waist
  const torsoTwist = weaponStyle === 'recurve_bow' ? 0.8 : 0;
  const torsoGrad = ctx.createLinearGradient(-4, -12, 4, -1);
  if (isHeavyPlate) {
    if (isDarkIron) {
      // Iron Charger: heavier dark-iron forged plate armor
      torsoGrad.addColorStop(0, '#7C8591');
      torsoGrad.addColorStop(0.45, '#4A525D');
      torsoGrad.addColorStop(1, '#2B3038');
    } else if (isCrownLancer) {
      // Crown Lancer: gleaming silver-gold fluted sovereign plate!
      torsoGrad.addColorStop(0, '#F8FAFC');
      torsoGrad.addColorStop(0.42, '#DCE2E9');
      torsoGrad.addColorStop(1, '#8D98A6');
    } else {
      torsoGrad.addColorStop(0, STEEL.light);
      torsoGrad.addColorStop(0.45, STEEL.mid);
      torsoGrad.addColorStop(1, STEEL.shadow);
    }
  } else {
    torsoGrad.addColorStop(0, heraldic.sunlit);
    torsoGrad.addColorStop(0.5, heraldic.mid);
    torsoGrad.addColorStop(1, heraldic.shadow);
  }
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-3.6, -10.8); // rear shoulder
  ctx.lineTo(3.8 + torsoTwist, -10.5); // front shoulder
  ctx.lineTo(2.6 + torsoTwist * 0.5, -1.2); // narrow front waist
  ctx.lineTo(-2.5, -0.8); // rear waist
  ctx.closePath();
  ctx.fill();

  // Weathered heraldic surcoat panel over plate cuirass (or dark-steel mail hauberk texture on light riders)
  if (isHeavyPlate) {
    const surcoatGrad = ctx.createLinearGradient(-2.5, -10, 2.5, 0);
    surcoatGrad.addColorStop(0, heraldic.sunlit);
    surcoatGrad.addColorStop(0.55, heraldic.mid);
    surcoatGrad.addColorStop(1, heraldic.shadow);
    ctx.fillStyle = surcoatGrad;
    ctx.beginPath();
    ctx.moveTo(-2.3, -9.8);
    ctx.lineTo(2.4, -9.6);
    ctx.lineTo(2.1, 0.8);
    ctx.lineTo(-2.4, 1.2);
    ctx.closePath();
    ctx.fill();
    // Subtle sunlit upper steel cuirass gorget & breast glint
    ctx.fillStyle = STEEL.light;
    ctx.beginPath();
    ctx.moveTo(-2.6, -11.0);
    ctx.lineTo(3.0, -10.7);
    ctx.lineTo(2.3, -8.5);
    ctx.lineTo(-2.2, -8.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = STEEL.glint;
    ctx.fillRect(-1.2, -10.5, 2.4, 0.7);
  } else {
    // Chainmail hauberk sleeves / collar underlay on light & steppe riders
    ctx.fillStyle = STEEL.shadow;
    ctx.fillRect(-2.6, -11.2, 5.4, 2.0);
    ctx.fillStyle = STEEL.mid;
    ctx.fillRect(-2.0, -11.0, 2.6, 0.8);
  }

  // Sculpted leather/brass waist belt
  ctx.fillStyle = isCrownLancer || isCuirassier ? BRASS.mid : LEATHER.dark;
  ctx.fillRect(-2.6, -3.2, 5.4, 1.25);
  ctx.fillStyle = isCrownLancer || isCuirassier ? BRASS.light : STEEL.mid;
  ctx.fillRect(0.6, -3.2, 1.1, 1.25);

  // Sculpted brushed-steel / dark-iron / gilded-fluted pauldron on near shoulder
  if (isHeavyPlate || hasPauldrons) {
    const pGrad = ctx.createLinearGradient(0, -12, 4.5, -7.5);
    if (isDarkIron) {
      pGrad.addColorStop(0, '#7C8591');
      pGrad.addColorStop(0.55, '#464E59');
      pGrad.addColorStop(1, '#252A31');
    } else if (isCrownLancer) {
      pGrad.addColorStop(0, '#F8FAFC');
      pGrad.addColorStop(0.5, '#D4AF55');
      pGrad.addColorStop(1, '#7A5B22');
    } else {
      pGrad.addColorStop(0, STEEL.light);
      pGrad.addColorStop(0.55, STEEL.mid);
      pGrad.addColorStop(1, STEEL.deep);
    }
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(2.6, -9.6, 2.5, 2.0, 0.25, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = STEEL.glint;
    ctx.beginPath();
    ctx.ellipse(1.9, -10.4, 1.0, 0.45, -0.25, 0, TWO_PI);
    ctx.fill();
  }

  // 4. REALISTIC 1/7-SCALE ADULT HEAD & SCULPTED MEDIEVAL HELM (NEVER a big round circle or dot eyes!)
  const headX = 0.5;
  const headY = -13.4;
  ctx.fillStyle = STEEL.deep;
  ctx.fillRect(headX - 1.3, -12.0, 2.7, 1.6);

  if (helmStyle === 'leather_cap') {
    // Outrider (Tier 0): unarmored scout with weathered dark-leather cap & shadowed face
    ctx.fillStyle = '#5C4638';
    ctx.beginPath();
    ctx.ellipse(headX + 0.2, headY + 0.5, 1.45, 1.4, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = LEATHER.mid;
    ctx.beginPath();
    ctx.arc(headX, headY - 0.3, 1.9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = LEATHER.dark;
    ctx.fillRect(headX - 1.9, headY - 0.5, 3.8, 0.7);
  } else if (helmStyle === 'kettle' || helmStyle === 'kettle_plume') {
    // Shadowed lower face / mail coif beneath kettle hat (zero dot eyes!)
    ctx.fillStyle = '#524034';
    ctx.beginPath();
    ctx.ellipse(headX + 0.2, headY + 0.5, 1.45, 1.4, 0, 0, TWO_PI);
    ctx.fill();
    // Dark shadow cast by steel brim across brow
    ctx.fillStyle = 'rgba(22, 18, 16, 0.55)';
    ctx.fillRect(headX - 1.3, headY - 0.5, 2.8, 0.9);
    // Open brushed-steel kettle hat dome & sloped wide brim
    const kGrad = ctx.createLinearGradient(headX - 2.5, headY - 2.4, headX + 2.5, headY);
    kGrad.addColorStop(0, STEEL.light);
    kGrad.addColorStop(0.55, STEEL.mid);
    kGrad.addColorStop(1, STEEL.shadow);
    ctx.fillStyle = kGrad;
    ctx.beginPath();
    ctx.moveTo(headX - 2.0, headY - 0.4);
    ctx.quadraticCurveTo(headX - 0.4, headY - 3.0, headX + 1.9, headY - 0.5);
    ctx.closePath();
    ctx.fill();
    // Sloped kettle brim
    ctx.fillStyle = STEEL.mid;
    ctx.beginPath();
    ctx.moveTo(headX - 3.2, headY - 0.1);
    ctx.quadraticCurveTo(headX + 0.2, headY - 1.1, headX + 3.4, headY - 0.2);
    ctx.lineTo(headX + 2.8, headY + 0.4);
    ctx.quadraticCurveTo(headX + 0.2, headY - 0.3, headX - 2.8, headY + 0.4);
    ctx.closePath();
    ctx.fill();
    // Specular ridge glint
    ctx.fillStyle = STEEL.glint;
    ctx.fillRect(headX - 1.1, headY - 2.0, 1.4, 0.55);
    if (helmStyle === 'kettle_plume') {
      ctx.strokeStyle = heraldic.sunlit;
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - 0.6, headY - 2.2);
      ctx.quadraticCurveTo(headX - 3.6, headY - 3.6 + cloakWave * 0.25, headX - 5.8, headY - 1.6 + cloakWave * 0.35);
      ctx.stroke();
    }
  } else if (helmStyle === 'bascinet') {
    // Angled medieval steel bascinet with pointed visor & narrow dark visor slit
    const bGrad = ctx.createLinearGradient(headX - 2.2, headY - 2.8, headX + 2.8, headY + 1.4);
    bGrad.addColorStop(0, STEEL.light);
    bGrad.addColorStop(0.5, STEEL.mid);
    bGrad.addColorStop(1, STEEL.deep);
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(headX - 1.9, headY + 1.3);
    ctx.lineTo(headX - 2.1, headY - 1.0);
    ctx.quadraticCurveTo(headX - 0.6, headY - 3.1, headX + 1.4, headY - 1.7);
    ctx.lineTo(headX + 2.7, headY - 0.3); // angled visor beak
    ctx.lineTo(headX + 1.7, headY + 1.2);
    ctx.closePath();
    ctx.fill();
    // Dark narrow visor slit
    ctx.fillStyle = '#181C22';
    ctx.beginPath();
    ctx.moveTo(headX + 0.4, headY - 0.75);
    ctx.lineTo(headX + 2.35, headY - 0.45);
    ctx.lineTo(headX + 2.2, headY - 0.05);
    ctx.lineTo(headX + 0.4, headY - 0.3);
    ctx.closePath();
    ctx.fill();
    // Pinpoint silver highlight on bascinet skull
    ctx.fillStyle = STEEL.glint;
    ctx.beginPath();
    ctx.ellipse(headX - 0.4, headY - 1.8, 0.9, 0.38, -0.35, 0, TWO_PI);
    ctx.fill();
  } else if (helmStyle === 'great_helm' || helmStyle === 'cuirassier_sallet') {
    const gGrad = ctx.createLinearGradient(headX - 2.2, headY - 2.6, headX + 2.4, headY + 1.5);
    gGrad.addColorStop(0, STEEL.light);
    gGrad.addColorStop(0.52, STEEL.mid);
    gGrad.addColorStop(1, STEEL.deep);
    ctx.fillStyle = gGrad;
    if (helmStyle === 'great_helm') {
      // Sculpted flat-crowned medieval great helm with tapered chin
      ctx.beginPath();
      ctx.moveTo(headX - 1.9, headY - 2.3);
      ctx.lineTo(headX + 1.8, headY - 2.2);
      ctx.lineTo(headX + 2.2, headY + 0.9);
      ctx.lineTo(headX + 0.8, headY + 1.6);
      ctx.lineTo(headX - 1.8, headY + 1.4);
      ctx.closePath();
      ctx.fill();
      // Subtle aged-brass visor trim & crown band
      ctx.fillStyle = BRASS.mid;
      ctx.fillRect(headX - 1.8, headY - 2.2, 3.6, 0.55);
      ctx.fillStyle = BRASS.light;
      ctx.fillRect(headX + 0.6, headY - 1.8, 0.55, 2.8);
    } else {
      // Ridged steel sallet with sweeping lobster tail guard & brass trim
      ctx.beginPath();
      ctx.moveTo(headX - 3.1, headY + 1.2);
      ctx.lineTo(headX - 1.8, headY - 1.8);
      ctx.quadraticCurveTo(headX + 0.2, headY - 3.0, headX + 2.2, headY - 1.2);
      ctx.lineTo(headX + 2.4, headY + 0.9);
      ctx.lineTo(headX - 1.2, headY + 1.3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = BRASS.light;
      ctx.fillRect(headX - 1.4, headY - 1.9, 3.0, 0.5);
    }
    // Narrow dark visor slit
    ctx.fillStyle = '#14181F';
    ctx.fillRect(headX + 0.2, headY - 0.7, 2.1, 0.55);
    // Crisp white-silver specular glint
    ctx.fillStyle = STEEL.glint;
    ctx.fillRect(headX - 1.1, headY - 2.0, 1.3, 0.45);
    // Flowing weathered heraldic plume crest (taller & richer on Imperial Cuirassier)
    const plumeLen = helmStyle === 'cuirassier_sallet' ? 8.0 : 6.4;
    ctx.strokeStyle = heraldic.shadow;
    ctx.lineWidth = helmStyle === 'cuirassier_sallet' ? 2.2 : 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(headX - 0.3, headY - 2.4);
    ctx.bezierCurveTo(
      headX - 2.2,
      headY - 5.2,
      headX - plumeLen * 0.7,
      headY - 4.4 + cloakWave * 0.3,
      headX - plumeLen - (isMoving ? 1.8 : 0),
      headY - 1.4 + cloakWave * 0.45,
    );
    ctx.stroke();
    ctx.strokeStyle = heraldic.sunlit;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(headX - 0.3, headY - 2.5);
    ctx.bezierCurveTo(
      headX - 2.0,
      headY - 5.1,
      headX - plumeLen * 0.65,
      headY - 4.3 + cloakWave * 0.3,
      headX - plumeLen * 0.92 - (isMoving ? 1.5 : 0),
      headY - 2.0 + cloakWave * 0.4,
    );
    ctx.stroke();
  } else if (helmStyle === 'wrapped_conical') {
    // Wrapped desert cloth & conical steel helm
    ctx.fillStyle = '#574233';
    ctx.beginPath();
    ctx.ellipse(headX + 0.2, headY + 0.5, 1.4, 1.35, 0, 0, TWO_PI);
    ctx.fill();
    // Conical brushed-steel cap peak
    ctx.fillStyle = STEEL.mid;
    ctx.beginPath();
    ctx.moveTo(headX - 1.6, headY - 0.6);
    ctx.lineTo(headX + 0.1, headY - 3.5);
    ctx.lineTo(headX + 1.7, headY - 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = STEEL.glint;
    ctx.fillRect(headX - 0.5, headY - 2.6, 0.65, 1.2);
    // Wrapped weathered linen & heraldic headcloth band
    ctx.fillStyle = '#D5C7AE';
    ctx.beginPath();
    ctx.ellipse(headX, headY - 0.4, 2.2, 1.0, 0.06, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = heraldic.mid;
    ctx.fillRect(headX - 2.0, headY - 0.9, 4.0, 0.85);
    // Trailing headcloth scarf tail
    ctx.strokeStyle = '#C2B397';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(headX - 1.6, headY);
    ctx.quadraticCurveTo(headX - 4.0, headY + 1.2 + cloakWave * 0.3, headX - 5.2, headY + 3.0 + cloakWave * 0.4);
    ctx.stroke();
  } else {
    // Steppe conical steel-and-bronze helm with mail aventail
    ctx.fillStyle = '#574336';
    ctx.beginPath();
    ctx.ellipse(headX + 0.3, headY + 0.5, 1.4, 1.35, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = STEEL.shadow;
    ctx.fillRect(headX - 1.8, headY - 0.2, 2.4, 2.2);
    const sGrad = ctx.createLinearGradient(headX - 1.8, headY - 3.3, headX + 2.0, headY);
    sGrad.addColorStop(0, STEEL.light);
    sGrad.addColorStop(0.55, STEEL.mid);
    sGrad.addColorStop(1, STEEL.deep);
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.moveTo(headX - 2.0, headY - 0.2);
    ctx.lineTo(headX + 0.1, headY - 3.4);
    ctx.lineTo(headX + 2.1, headY - 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = BRASS.mid;
    ctx.fillRect(headX - 2.0, headY - 0.6, 4.1, 0.6);
    ctx.fillStyle = STEEL.glint;
    ctx.fillRect(headX - 0.6, headY - 2.4, 0.7, 1.0);
    // Subtle horsehair finial
    ctx.strokeStyle = heraldic.sunlit;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(headX + 0.1, headY - 3.4);
    ctx.quadraticCurveTo(headX - 1.6, headY - 4.4, headX - 3.4, headY - 2.8 + cloakWave * 0.25);
    ctx.stroke();
  }

  // 5. TAPERED KITE / HEATER SHIELD (weathered heraldic split field + sunlit top-left bevel)
  if (hasShield) {
    ctx.save();
    ctx.translate(-0.6, -5.8);
    ctx.rotate(0.08);
    // Cast shadow onto rider torso
    ctx.fillStyle = 'rgba(18, 16, 14, 0.30)';
    ctx.beginPath();
    ctx.moveTo(-2.6, -3.5);
    ctx.lineTo(3.2, -3.5);
    ctx.lineTo(2.4, 2.6);
    ctx.lineTo(0.2, 5.8);
    ctx.lineTo(-2.0, 2.6);
    ctx.closePath();
    ctx.fill();

    // Left sunlit heraldic half
    ctx.fillStyle = heraldic.sunlit;
    ctx.beginPath();
    ctx.moveTo(-3.0, -4.0);
    ctx.lineTo(0.0, -4.0);
    ctx.lineTo(0.0, 5.4);
    ctx.lineTo(-2.3, 2.2);
    ctx.closePath();
    ctx.fill();
    // Right shaded heraldic half
    ctx.fillStyle = heraldic.shadow;
    ctx.beginPath();
    ctx.moveTo(0.0, -4.0);
    ctx.lineTo(3.0, -4.0);
    ctx.lineTo(2.3, 2.2);
    ctx.lineTo(0.0, 5.4);
    ctx.closePath();
    ctx.fill();
    // Subtle weathered chevron / cross charge
    ctx.fillStyle = isCrownLancer || isCuirassier ? BRASS.light : '#D8D1C2';
    ctx.beginPath();
    ctx.moveTo(-2.3, -1.6);
    ctx.lineTo(0.0, -2.7);
    ctx.lineTo(2.3, -1.6);
    ctx.lineTo(2.1, -0.5);
    ctx.lineTo(0.0, -1.5);
    ctx.lineTo(-2.1, -0.5);
    ctx.closePath();
    ctx.fill();
    // Thin brushed-steel / muted-brass shield rim (0.65px, never thick black!)
    ctx.strokeStyle = isCrownLancer || isCuirassier ? BRASS.mid : STEEL.light;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-3.0, -4.0);
    ctx.lineTo(3.0, -4.0);
    ctx.lineTo(2.3, 2.2);
    ctx.lineTo(0.0, 5.4);
    ctx.lineTo(-2.3, 2.2);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // 6. WEAPON ARM & REALISTICALLY PROPORTIONED MEDIEVAL WEAPONS
  if (weaponStyle === 'recurve_bow') {
    const pull = isAttacking
      ? windupCycle < 0.78
        ? windupCycle / 0.78
        : Math.max(0, 1 - (windupCycle - 0.78) * 5.8)
      : 0.12;
    const bx = 9.0;
    const by = -9.6;

    // Extended bow arm
    drawTaperedLimbSegment(
      ctx,
      2.6,
      -9.4,
      bx - 0.5,
      by + 0.4,
      2.1,
      1.4,
      isHeavyPlate ? STEEL.mid : heraldic.mid,
      isHeavyPlate ? STEEL.light : heraldic.sunlit,
    );
    // Drawing arm pulling bowstring back toward cheek
    const drawHandX = bx - 1.5 - pull * 6.2;
    drawTaperedLimbSegment(
      ctx,
      0.8,
      -9.2,
      drawHandX,
      by,
      1.9,
      1.3,
      isHeavyPlate ? STEEL.shadow : heraldic.shadow,
    );

    // Sculpted laminated wooden recurve bow (double-curved reflex tips)
    ctx.strokeStyle = '#6E4627';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - 1.4, by - 7.8);
    ctx.bezierCurveTo(bx + 2.6, by - 5.2, bx + 4.4 - pull * 0.9, by - 1.8, bx + 3.0 - pull * 0.6, by);
    ctx.bezierCurveTo(bx + 4.4 - pull * 0.9, by + 1.8, bx + 2.6, by + 5.2, bx - 1.4, by + 7.8);
    ctx.stroke();
    // Sunlit laminated wood edge
    ctx.strokeStyle = '#A67549';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(bx - 1.1, by - 7.2);
    ctx.quadraticCurveTo(bx + 3.8 - pull * 0.7, by, bx - 1.1, by + 7.2);
    ctx.stroke();

    // Taut pale bowstring
    ctx.strokeStyle = 'rgba(232, 226, 212, 0.85)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(bx - 1.4, by - 7.8);
    ctx.lineTo(drawHandX, by);
    ctx.lineTo(bx - 1.4, by + 7.8);
    ctx.stroke();

    // Slender fletched wooden arrow with steel bodkin tip
    if (!isAttacking || windupCycle < 0.85) {
      const tipX = drawHandX + 13.5;
      ctx.strokeStyle = '#B89566';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(drawHandX, by);
      ctx.lineTo(tipX, by);
      ctx.stroke();
      ctx.fillStyle = STEEL.glint;
      ctx.beginPath();
      ctx.moveTo(tipX + 2.4, by);
      ctx.lineTo(tipX - 0.5, by - 1.1);
      ctx.lineTo(tipX - 0.5, by + 1.1);
      ctx.closePath();
      ctx.fill();
      // Fletching feathers
      ctx.strokeStyle = heraldic.sunlit;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(drawHandX + 1.6, by);
      ctx.lineTo(drawHandX - 0.5, by - 1.4);
      ctx.moveTo(drawHandX + 1.6, by);
      ctx.lineTo(drawHandX - 0.5, by + 1.4);
      ctx.stroke();
    }
  } else if (weaponStyle === 'lance') {
    // Long steel-tipped couched medieval war lance
    const thrust = meleeLunge * 8.5;
    const lanceTilt = isAttacking ? 0.04 + meleeLunge * 0.03 : -0.34;
    // Armored forearm holding lance
    drawTaperedLimbSegment(
      ctx,
      2.6,
      -9.4,
      4.4 + thrust * 0.35,
      -6.6,
      2.1,
      1.5,
      STEEL.mid,
      STEEL.light,
    );

    ctx.save();
    ctx.translate(3.8 + thrust, -6.8);
    ctx.rotate(lanceTilt);
    // Tapered ash-wood lance shaft (dark underside + sunlit upper edge)
    drawTaperedLimbSegment(ctx, -9.0, 0, 21.0, 0, 1.8, 0.95, '#684426', '#9A6D44');
    // Conical steel/bronze vamplate handguard
    ctx.fillStyle = isCuirassier ? BRASS.mid : STEEL.mid;
    ctx.beginPath();
    ctx.moveTo(1.2, -2.0);
    ctx.lineTo(4.2, -0.7);
    ctx.lineTo(4.2, 0.7);
    ctx.lineTo(1.2, 2.0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = STEEL.glint;
    ctx.fillRect(1.5, -1.2, 2.0, 0.5);
    // Tapered forged-steel leaf lancehead with crisp specular highlight
    ctx.fillStyle = STEEL.light;
    ctx.beginPath();
    ctx.moveTo(28.5, 0);
    ctx.lineTo(20.5, -1.65);
    ctx.lineTo(21.4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = STEEL.shadow;
    ctx.beginPath();
    ctx.moveTo(28.5, 0);
    ctx.lineTo(21.4, 0);
    ctx.lineTo(20.5, 1.65);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = STEEL.glint;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(21.4, 0);
    ctx.lineTo(28.0, 0);
    ctx.stroke();

    // Weathered heraldic swallowtail lance pennon
    ctx.fillStyle = heraldic.mid;
    ctx.beginPath();
    ctx.moveTo(19.6, 0.6);
    ctx.lineTo(13.2, 3.8 + cloakWave * 0.25);
    ctx.lineTo(15.2, 2.1 + cloakWave * 0.15);
    ctx.lineTo(12.2, 1.4 + cloakWave * 0.1);
    ctx.lineTo(16.6, 0.5);
    ctx.closePath();
    ctx.fill();
    // Subtle silver thrust glint at peak strike
    if (meleeLunge > 0.55) {
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.68)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(23.5, -2.1);
      ctx.lineTo(31.2, 0);
      ctx.lineTo(23.5, 2.1);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Slender tapered steel broadsword or curved cavalry saber with diagonal overhead/forehand slash
    const swingAng = isAttacking ? -1.55 + meleeLunge * 2.55 : -0.58;
    const handX = 4.2 + (isAttacking ? meleeLunge * 1.4 : 0);
    const handY = -7.2 - (isAttacking ? Math.sin(meleeLunge * Math.PI) * 1.6 : 0);
    drawTaperedLimbSegment(
      ctx,
      2.6,
      -9.4,
      handX,
      handY,
      2.0,
      1.4,
      isHeavyPlate ? STEEL.mid : heraldic.mid,
      isHeavyPlate ? STEEL.light : heraldic.sunlit,
    );

    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(swingAng);
    // Leather grip & steel/brass pommel
    ctx.fillStyle = LEATHER.dark;
    ctx.fillRect(-3.2, -0.65, 3.2, 1.3);
    ctx.fillStyle = isHeavyPlate ? BRASS.mid : STEEL.mid;
    ctx.beginPath();
    ctx.arc(-3.5, 0, 1.0, 0, TWO_PI);
    ctx.fill();
    // Crossguard
    ctx.strokeStyle = isHeavyPlate ? BRASS.light : STEEL.light;
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -2.6);
    ctx.lineTo(0, 2.6);
    ctx.stroke();

    if (weaponStyle === 'saber') {
      // Slender curved saber blade (sunlit back & shadow fuller)
      ctx.strokeStyle = STEEL.shadow;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0.2, 0.2);
      ctx.quadraticCurveTo(8.5, -2.0, 14.8, 1.6);
      ctx.stroke();
      ctx.strokeStyle = STEEL.glint;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(0.5, -0.35);
      ctx.quadraticCurveTo(8.5, -2.5, 14.6, 1.1);
      ctx.stroke();
    } else {
      // Slender tapered straight medieval broadsword
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.moveTo(0.3, -1.0);
      ctx.lineTo(13.2, -0.45);
      ctx.lineTo(15.6, 0);
      ctx.lineTo(0.3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.shadow;
      ctx.beginPath();
      ctx.moveTo(0.3, 0);
      ctx.lineTo(15.6, 0);
      ctx.lineTo(13.2, 0.45);
      ctx.lineTo(0.3, 1.0);
      ctx.closePath();
      ctx.fill();
      // Crisp white-silver blade edge specular glint
      ctx.strokeStyle = STEEL.glint;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(0.8, -0.75);
      ctx.lineTo(14.5, -0.15);
      ctx.stroke();
    }

    // Faint silver slash arc glint during ATTACK strike
    if (meleeLunge > 0.42) {
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(2.5, 0, 12.8, -0.78, 0.32);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore(); // end riderLean
  ctx.restore(); // end saddle translate
}

/**
 * Renders an anatomically contoured equine body, arched muscular neck, refined horse skull/muzzle,
 * flowing mane & tail, leather tack, and optional heraldic barding/chamfron/scale armor.
 * Zero thick black outlines — separated purely via painterly top-left sunlight & cool umber shadows.
 */
function drawContouredHorseBodyAndNeck(
  ctx: CanvasRenderingContext2D,
  coat: HorseCoatPalette,
  heraldic: WeatheredHeraldicPalette,
  bardingStyle: 'none' | 'saddlecloth' | 'light_armor' | 'heavy_caparison' | 'scale_cuirassier' | 'draft_harness',
  hasChamfron: boolean,
  hasCrinet: boolean,
  hasGoldTrim: boolean,
  isMoving: boolean,
  phase: number,
  neckNod: number,
  headCounterX: number,
  idleTailFlick: number,
  breathExpand: number,
): void {
  // 1. Flowing horsehair tail anchored at the dock (-13.6, -21.2)
  ctx.save();
  ctx.lineCap = 'round';
  const tailWave = isMoving ? Math.sin(phase * 1.35) * 1.8 : 0;
  ctx.strokeStyle = coat.mane;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-13.4, -21.0);
  if (isMoving) {
    ctx.bezierCurveTo(-18.5, -20.5 + tailWave * 0.4, -22.5, -17.0 + tailWave, -24.2, -12.5 + tailWave);
  } else {
    ctx.bezierCurveTo(-16.2, -18.5, -16.8 + idleTailFlick * 0.35, -13.0, -15.4 + idleTailFlick * 0.6, -8.5);
  }
  ctx.stroke();
  ctx.strokeStyle = coat.shadow;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-13.6, -21.2);
  if (isMoving) {
    ctx.bezierCurveTo(-18.0, -21.0 + tailWave * 0.35, -21.5, -18.0 + tailWave * 0.8, -23.0, -14.2 + tailWave * 0.9);
  } else {
    ctx.bezierCurveTo(-15.8, -19.0, -16.2 + idleTailFlick * 0.3, -14.0, -15.0 + idleTailFlick * 0.5, -10.5);
  }
  ctx.stroke();
  ctx.restore();

  // 2. Anatomically Contoured Equine Torso (deep chest, dipped saddle back, muscular hindquarters)
  const bY = breathExpand;
  const bodyGrad = ctx.createLinearGradient(-4, -25.5, 4, -12.8);
  bodyGrad.addColorStop(0, coat.sunlit);
  bodyGrad.addColorStop(0.45, coat.mid);
  bodyGrad.addColorStop(0.82, coat.shadow);
  bodyGrad.addColorStop(1, coat.deepShadow);

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(6.0, -24.0); // withers crest
  ctx.bezierCurveTo(2.0, -22.6, -3.5, -22.3, -7.2, -23.7); // natural dipped saddle back rising to croup
  ctx.bezierCurveTo(-11.4, -24.5, -14.4, -22.0, -14.1, -18.2); // rounded powerful hindquarters
  ctx.bezierCurveTo(-13.7, -14.8, -10.2, -13.2, -6.2, -13.8); // gaskin/flank tuck
  ctx.bezierCurveTo(-1.8, -13.2 + bY, 4.5, -13.1 + bY, 9.2, -13.8 + bY); // ribcage & deep girth
  ctx.bezierCurveTo(13.0, -14.5, 14.3, -18.0, 12.6, -21.4); // deep muscular chest
  ctx.bezierCurveTo(11.4, -23.3, 8.6, -24.2, 6.0, -24.0);
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit upper croup & shoulder muscle contour planes
  ctx.fillStyle = coat.sunlit;
  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.ellipse(-9.2, -21.8, 3.6, 1.9, -0.25, 0, TWO_PI);
  ctx.ellipse(8.2, -20.5, 3.4, 2.3, 0.35, 0, TWO_PI);
  ctx.fill();
  ctx.globalAlpha = 1.0;

  // Optional soft natural dapples on dapple steel-gray horses
  if (coat.dapple) {
    ctx.fillStyle = coat.dapple;
    ctx.beginPath();
    ctx.ellipse(-8.5, -19.8, 1.8, 1.2, 0.2, 0, TWO_PI);
    ctx.ellipse(-5.4, -18.6, 1.5, 1.0, -0.1, 0, TWO_PI);
    ctx.ellipse(-10.8, -18.0, 1.4, 1.0, 0.3, 0, TWO_PI);
    ctx.ellipse(5.8, -18.2, 1.5, 1.1, 0.1, 0, TWO_PI);
    ctx.fill();
  }

  // Soft underside ambient shadow along belly & brisket
  ctx.fillStyle = 'rgba(20, 14, 10, 0.24)';
  ctx.beginPath();
  ctx.ellipse(-0.5, -14.0 + bY * 0.5, 10.0, 1.8, 0, 0, TWO_PI);
  ctx.fill();

  // 3. Barding, Caparison, Saddlecloth or Draft Harness
  if (bardingStyle === 'heavy_caparison' || bardingStyle === 'scale_cuirassier') {
    // Deeply shaded draped heraldic cloth caparison covering chest, flanks & hindquarters
    const capGrad = ctx.createLinearGradient(-12, -24, 12, -9);
    capGrad.addColorStop(0, heraldic.sunlit);
    capGrad.addColorStop(0.45, heraldic.mid);
    capGrad.addColorStop(1, heraldic.shadow);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.moveTo(8.5, -23.6);
    ctx.bezierCurveTo(2.5, -22.2, -4.0, -22.2, -8.8, -23.6);
    ctx.bezierCurveTo(-12.6, -23.8, -14.8, -21.2, -14.6, -16.8);
    ctx.lineTo(-14.2, -10.8);
    ctx.quadraticCurveTo(-9.5, -9.8, -5.8, -11.4);
    ctx.quadraticCurveTo(-0.5, -10.4, 4.8, -11.4);
    ctx.quadraticCurveTo(9.8, -10.0, 13.8, -11.2);
    ctx.lineTo(13.6, -17.6);
    ctx.bezierCurveTo(13.4, -21.0, 11.4, -23.2, 8.5, -23.6);
    ctx.closePath();
    ctx.fill();

    // Vertical sunlit & shadowed cloth drapery folds
    ctx.fillStyle = heraldic.deep;
    ctx.globalAlpha = 0.42;
    for (const fx of [-10.2, -4.5, 1.2, 7.6]) {
      ctx.beginPath();
      ctx.moveTo(fx, -21.5);
      ctx.lineTo(fx + 1.8, -21.5);
      ctx.lineTo(fx + 1.0, -10.8);
      ctx.lineTo(fx - 0.5, -10.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // Subtle sunlit ridge highlights between drapery folds
    ctx.strokeStyle = heraldic.sunlit;
    ctx.lineWidth = 0.7;
    for (const fx of [-11.5, -6.0, 5.8, 10.6]) {
      ctx.beginPath();
      ctx.moveTo(fx, -21.8);
      ctx.lineTo(fx - 0.3, -12.0);
      ctx.stroke();
    }

    // Hem trim along bottom edge of caparison
    ctx.strokeStyle = hasGoldTrim ? BRASS.light : heraldic.trim;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(-14.2, -11.1);
    ctx.quadraticCurveTo(-9.5, -10.1, -5.8, -11.7);
    ctx.quadraticCurveTo(-0.5, -10.7, 4.8, -11.7);
    ctx.quadraticCurveTo(9.8, -10.3, 13.8, -11.5);
    ctx.stroke();

    if (bardingStyle === 'scale_cuirassier') {
      // Imperial Cuirassier: layered bronze-and-steel scale barding across flank & chest
      const scaleGrad = ctx.createLinearGradient(-12, -23, 12, -14);
      scaleGrad.addColorStop(0, STEEL.light);
      scaleGrad.addColorStop(0.5, STEEL.mid);
      scaleGrad.addColorStop(1, STEEL.shadow);
      ctx.fillStyle = scaleGrad;
      ctx.beginPath();
      ctx.moveTo(-13.4, -21.5);
      ctx.quadraticCurveTo(-1, -22.2, 12.6, -21.2);
      ctx.lineTo(13.0, -15.4);
      ctx.quadraticCurveTo(-0.5, -14.4, -13.6, -15.6);
      ctx.closePath();
      ctx.fill();
      // Subtle overlapping bronze-and-steel scale rows
      ctx.strokeStyle = BRASS.mid;
      ctx.lineWidth = 0.65;
      for (let row = 0; row < 2; row++) {
        const sy = -19.5 + row * 2.3;
        for (let sx = -11.2 + row * 1.4; sx <= 10.8; sx += 3.0) {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.4, 0.1, Math.PI - 0.1);
          ctx.stroke();
        }
      }
      // Specular glint on chest peytral plate
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(8.2, -20.5, 2.8, 0.65);
    } else {
      // Brushed-steel peytral chest guard & crupper trim on heavy destrier tiers
      const pGrad = ctx.createLinearGradient(7, -22, 13.5, -15);
      pGrad.addColorStop(0, STEEL.light);
      pGrad.addColorStop(0.55, STEEL.mid);
      pGrad.addColorStop(1, STEEL.shadow);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(7.8, -22.4);
      ctx.quadraticCurveTo(12.2, -21.2, 13.4, -16.8);
      ctx.quadraticCurveTo(10.0, -15.5, 6.8, -17.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(9.2, -20.6, 2.1, 0.6);
    }
  } else if (bardingStyle === 'saddlecloth' || bardingStyle === 'light_armor') {
    // Weathered saddlecloth with subtle cast shadow & leather saddle/girth
    ctx.fillStyle = 'rgba(22, 14, 10, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-7.2, -22.8);
    ctx.lineTo(5.6, -22.8);
    ctx.lineTo(5.2, -15.4);
    ctx.lineTo(-7.6, -15.6);
    ctx.closePath();
    ctx.fill();

    const scGrad = ctx.createLinearGradient(-6.5, -23.0, 5.0, -16.0);
    scGrad.addColorStop(0, heraldic.sunlit);
    scGrad.addColorStop(0.55, heraldic.mid);
    scGrad.addColorStop(1, heraldic.shadow);
    ctx.fillStyle = scGrad;
    ctx.beginPath();
    ctx.moveTo(-6.8, -23.0);
    ctx.quadraticCurveTo(-0.5, -22.2, 5.2, -23.0);
    ctx.lineTo(5.0, -16.2);
    ctx.quadraticCurveTo(-0.5, -15.6, -7.2, -16.4);
    ctx.closePath();
    ctx.fill();
    // Weathered trim border
    ctx.strokeStyle = hasGoldTrim ? BRASS.light : heraldic.trim;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-7.1, -16.6);
    ctx.quadraticCurveTo(-0.5, -15.8, 4.9, -16.4);
    ctx.stroke();

    // Dark leather breastplate & crupper straps
    ctx.strokeStyle = LEATHER.dark;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(4.2, -21.0);
    ctx.quadraticCurveTo(9.8, -19.8, 13.0, -18.6);
    ctx.moveTo(-6.4, -21.2);
    ctx.quadraticCurveTo(-10.8, -20.5, -13.2, -20.8);
    ctx.stroke();

    if (bardingStyle === 'light_armor') {
      // Brushed-steel chest lamellar guard for Vanguard Rider / Armored Horse Archer / Steppe Horsebow
      ctx.fillStyle = STEEL.mid;
      ctx.beginPath();
      ctx.moveTo(6.5, -22.0);
      ctx.quadraticCurveTo(11.4, -21.0, 12.8, -17.4);
      ctx.quadraticCurveTo(9.4, -16.5, 6.2, -18.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.light;
      ctx.fillRect(8.4, -20.6, 2.2, 0.55);
    }
  } else if (bardingStyle === 'draft_harness') {
    // Heavy padded leather draft collar & harness straps
    ctx.strokeStyle = LEATHER.dark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(7.4, -23.4);
    ctx.quadraticCurveTo(10.5, -19.5, 11.4, -15.8);
    ctx.stroke();
    ctx.strokeStyle = heraldic.mid;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-3.0, -22.6);
    ctx.lineTo(-2.5, -14.0);
    ctx.stroke();
  }

  // Sculpted dark leather saddle cantle & pommel (when ridden)
  if (bardingStyle !== 'draft_harness') {
    ctx.fillStyle = LEATHER.dark;
    ctx.beginPath();
    ctx.moveTo(-5.2, -23.8);
    ctx.quadraticCurveTo(-4.0, -25.2, -2.5, -23.5);
    ctx.lineTo(2.4, -23.5);
    ctx.quadraticCurveTo(3.6, -24.8, 4.4, -23.3);
    ctx.lineTo(3.6, -22.2);
    ctx.lineTo(-4.8, -22.2);
    ctx.closePath();
    ctx.fill();
  }

  // 4. ARCHED MUSCULAR NECK, REFINED HORSE SKULL & MUZZLE, EARS, MANE & BRIDLE
  ctx.save();
  ctx.translate(9.4 + headCounterX, -21.2);
  ctx.rotate(neckNod);

  // Arched muscular neck tapering cleanly to poll & throatlatch
  const neckGrad = ctx.createLinearGradient(-2, -11, 6, 3);
  neckGrad.addColorStop(0, coat.sunlit);
  neckGrad.addColorStop(0.55, coat.mid);
  neckGrad.addColorStop(1, coat.shadow);
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(-2.2, 2.6); // lower chest base
  ctx.bezierCurveTo(-1.2, -3.5, 0.8, -9.2, 4.5, -12.6); // arched crest up to poll
  ctx.lineTo(6.4, -11.6); // forehead brow
  ctx.bezierCurveTo(5.6, -7.2, 4.6, -2.0, 3.0, 4.0); // clean throatlatch down to brisket
  ctx.closePath();
  ctx.fill();

  // Flowing dark mane layered along the arched neck crest
  ctx.strokeStyle = coat.mane;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.2, -0.8);
  ctx.bezierCurveTo(-0.8, -5.2, 1.0, -9.6, 4.2, -12.5);
  ctx.stroke();

  // Optional brushed-steel crinet neck plates on Iron Charger / Crown Lancer / Imperial Cuirassier
  if (hasCrinet) {
    ctx.strokeStyle = STEEL.light;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(-1.0, -2.0);
    ctx.quadraticCurveTo(0.8, -7.2, 4.0, -11.4);
    ctx.stroke();
    ctx.strokeStyle = STEEL.shadow;
    ctx.lineWidth = 0.7;
    for (let k = 0; k < 4; k++) {
      const f = k / 3;
      const cx = -0.6 + f * 4.2;
      const cy = -2.8 - f * 7.8;
      ctx.beginPath();
      ctx.moveTo(cx - 0.8, cy);
      ctx.lineTo(cx + 1.8, cy + 0.9);
      ctx.stroke();
    }
  }

  // Angled sculpted horse skull, cheek & refined tapered muzzle
  const headGrad = ctx.createLinearGradient(4, -12.5, 11, -5);
  headGrad.addColorStop(0, coat.sunlit);
  headGrad.addColorStop(0.6, coat.mid);
  headGrad.addColorStop(1, coat.muzzle);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(4.5, -12.6); // poll
  ctx.lineTo(6.9, -11.8); // forehead
  ctx.lineTo(10.8, -6.5); // nasal bridge to muzzle tip
  ctx.lineTo(10.4, -5.2); // lower lip/chin
  ctx.lineTo(8.4, -5.4); // under-jaw
  ctx.quadraticCurveTo(6.3, -6.4, 5.2, -8.0); // rounded cheek jowl
  ctx.lineTo(4.0, -10.2);
  ctx.closePath();
  ctx.fill();

  // Two small pointed equine ears
  ctx.fillStyle = coat.shadow;
  ctx.beginPath();
  ctx.moveTo(4.1, -12.2);
  ctx.lineTo(4.8, -14.7);
  ctx.lineTo(5.7, -12.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = coat.mid;
  ctx.beginPath();
  ctx.moveTo(5.0, -12.1);
  ctx.lineTo(6.1, -14.5);
  ctx.lineTo(6.6, -11.8);
  ctx.closePath();
  ctx.fill();

  // Subtle natural dark equine eye & nostril detail (tiny, refined, never cartoon dot!)
  ctx.fillStyle = 'rgba(20, 15, 12, 0.72)';
  ctx.beginPath();
  ctx.ellipse(6.9, -10.1, 0.55, 0.38, -0.2, 0, TWO_PI);
  ctx.fill();

  // Brushed-steel chamfron face-armor on heavy warhorses & armored mounts
  if (hasChamfron) {
    const chGrad = ctx.createLinearGradient(5.5, -12.2, 10.6, -6.2);
    chGrad.addColorStop(0, STEEL.light);
    chGrad.addColorStop(0.55, STEEL.mid);
    chGrad.addColorStop(1, STEEL.shadow);
    ctx.fillStyle = chGrad;
    ctx.beginPath();
    ctx.moveTo(5.8, -12.0);
    ctx.lineTo(7.1, -11.8);
    ctx.lineTo(10.6, -6.7);
    ctx.lineTo(9.4, -6.3);
    ctx.lineTo(6.1, -10.4);
    ctx.closePath();
    ctx.fill();
    // Crisp white-silver specular glint along chamfron ridge
    ctx.strokeStyle = STEEL.glint;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(6.6, -11.4);
    ctx.lineTo(9.8, -7.2);
    ctx.stroke();
    if (hasGoldTrim) {
      ctx.fillStyle = BRASS.light;
      ctx.beginPath();
      ctx.arc(6.6, -11.2, 0.65, 0, TWO_PI);
      ctx.fill();
    }
  }

  // Thin dark-leather bridle (cheekpiece, noseband) & taut reins back to rider hand
  ctx.strokeStyle = LEATHER.deep;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(5.1, -11.7);
  ctx.lineTo(9.2, -6.4); // cheek strap
  ctx.moveTo(8.5, -7.5);
  ctx.lineTo(10.0, -6.1); // noseband
  if (bardingStyle !== 'draft_harness') {
    ctx.moveTo(9.3, -6.2);
    ctx.quadraticCurveTo(3.2, -5.8, -6.0, -8.5); // slender rein to rider bridle hand
  }
  ctx.stroke();

  ctx.restore(); // end neck & head
}

function drawArticulatedMountedUnit(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  u: UnitEntity,
  wx: number,
  wy: number,
  fCol: TeamColorDef,
  isMoving: boolean,
  isIdle: boolean,
  isAttacking: boolean,
  fireElapsed: number,
  windupCycle: number,
): void {
  const fState = getFaction(world, u.faction) ?? world.factions[0];
  const tier = getUnitTierIndex(fState, u.type);
  const facingSign = u.facingRight ? 1 : -1;
  const phase = u.stridePhase;
  const heraldic = getWeatheredHeraldicPalette(fCol);
  const unitHash = hashUnitId(u.id);

  // Ultra-subtle breathing on torso only (hooves remain 100% locked flat on y = 0 in IDLE!)
  const breathExpand = isIdle
    ? Math.sin(world.elapsedTime * IDLE_BREATH_FREQ + u.idlePhase) * 0.28
    : 0;

  // Rare, understated calm idle tail swish (legs & hooves stay completely still!)
  const idleTailCycle = (world.elapsedTime * 0.14 + u.idlePhase) % 1;
  const idleTailFlick =
    isIdle && idleTailCycle > 0.88
      ? Math.sin(((idleTailCycle - 0.88) / 0.12) * Math.PI) * 1.4
      : 0;

  // --- MERCHANT WAGON: Anatomically Contoured Draft Horse + Painterly Medieval Covered Wagon ---
  if (u.type === 'merchantWagon') {
    const draftCoat = HORSE_COATS[unitHash % HORSE_COATS.length];
    const rumbleY = isMoving ? Math.sin(phase * 2) * 0.45 : 0;
    const hLift = isMoving ? -(0.5 + 0.5 * Math.sin(phase - 0.5)) * 0.85 : 0;
    const hPitch = isMoving ? Math.sin(phase) * 0.022 : 0;
    const headCounterX = isMoving ? Math.cos(phase) * 0.8 : 0;
    const neckNod = isMoving ? Math.sin(phase - 0.4) * 0.045 : 0;

    // Steady 4-beat walking gait for draft horse (zero motion when IDLE!)
    const walkForeHip = (off: number) => (isMoving ? Math.sin(phase + off) * 0.34 : 0.03);
    const walkForeKnee = (off: number) => (isMoving ? Math.max(0, Math.cos(phase + off)) * 0.38 : 0.03);
    const walkHindHip = (off: number) => (isMoving ? Math.sin(phase + off) * 0.32 - 0.10 : -0.14);
    const walkHindHock = (off: number) => (isMoving ? Math.max(0, -Math.cos(phase + off)) * 0.30 + 0.14 : 0.16);

    ctx.save();
    if (u.dying) ctx.globalAlpha = Math.max(0, u.deathTimer / 0.85);
    ctx.translate(wx, wy);
    ctx.scale(facingSign * 0.90, 0.90);

    // Draft horse positioned ahead of wagon (centered at x = +19)
    ctx.save();
    ctx.translate(19, 0);
    ctx.scale(0.78, 0.78);
    // Far legs
    drawTaperedEquineLeg(ctx, -10.5, -17.2 + hLift, 8.6, 8.6, walkHindHip(0), walkHindHock(0), false, true, draftCoat, true);
    drawTaperedEquineLeg(ctx, 8.5, -17.0 + hLift, 8.5, 8.5, walkForeHip(2.4), walkForeKnee(2.4), true, true, draftCoat, true);
    // Body & neck
    ctx.save();
    ctx.translate(0, hLift);
    ctx.rotate(hPitch);
    drawContouredHorseBodyAndNeck(
      ctx,
      draftCoat,
      heraldic,
      'draft_harness',
      false,
      false,
      false,
      isMoving,
      phase,
      neckNod,
      headCounterX,
      idleTailFlick,
      breathExpand,
    );
    ctx.restore();
    // Near legs
    drawTaperedEquineLeg(ctx, -9.2, -17.2 + hLift, 8.6, 8.6, walkHindHip(Math.PI), walkHindHock(Math.PI), false, false, draftCoat, true);
    drawTaperedEquineLeg(ctx, 9.8, -17.0 + hLift, 8.5, 8.5, walkForeHip(Math.PI + 2.4), walkForeKnee(Math.PI + 2.4), true, false, draftCoat, true);
    ctx.restore();

    // Timber harness shafts linking horse collar to wagon frame
    ctx.strokeStyle = '#57371F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(5, -12 + rumbleY);
    ctx.lineTo(26, -15 + hLift);
    ctx.stroke();

    // Painterly Medieval Timber & Canvas Merchant Wagon
    ctx.save();
    ctx.translate(0, rumbleY);

    // Realistic 1/7-scale seated hooded merchant driver
    ctx.fillStyle = heraldic.shadow;
    ctx.beginPath();
    ctx.moveTo(1.5, -24.5);
    ctx.lineTo(6.2, -24.2);
    ctx.lineTo(5.6, -17.5);
    ctx.lineTo(1.8, -17.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = heraldic.sunlit;
    ctx.fillRect(1.8, -24.2, 2.2, 6.4);
    // Small realistic hooded head (~1/7 scale)
    ctx.fillStyle = '#574336';
    ctx.beginPath();
    ctx.ellipse(4.1, -26.2, 1.35, 1.4, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#4B3221';
    ctx.beginPath();
    ctx.moveTo(1.8, -26.4);
    ctx.quadraticCurveTo(3.8, -28.8, 5.8, -26.5);
    ctx.lineTo(2.4, -25.4);
    ctx.closePath();
    ctx.fill();
    // Slender reins to draft horse
    ctx.strokeStyle = LEATHER.deep;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(6.0, -21.5);
    ctx.lineTo(29.5, -19.5 + hLift);
    ctx.stroke();

    // Shaded oak timber wagon bed
    const bedGrad = ctx.createLinearGradient(-20, -18, 6, -9);
    bedGrad.addColorStop(0, '#855834');
    bedGrad.addColorStop(0.55, '#644023');
    bedGrad.addColorStop(1, '#442A16');
    ctx.fillStyle = bedGrad;
    ctx.fillRect(-20, -18.5, 26.5, 9.5);
    // Plank seams
    ctx.strokeStyle = 'rgba(34, 20, 10, 0.45)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-20, -15.3);
    ctx.lineTo(6.5, -15.3);
    ctx.moveTo(-20, -12.1);
    ctx.lineTo(6.5, -12.1);
    ctx.stroke();
    // Muted gold cargo chest peeking at rear
    ctx.fillStyle = BRASS.mid;
    ctx.fillRect(-18.5, -17.2, 5.0, 3.8);
    ctx.fillStyle = BRASS.light;
    ctx.fillRect(-18.5, -17.2, 5.0, 1.0);

    // Sunlit-to-shaded weathered linen wagon canopy with heraldic stripe
    const canvGrad = ctx.createLinearGradient(-20, -31, 4, -18);
    canvGrad.addColorStop(0, '#E7DCC4');
    canvGrad.addColorStop(0.55, '#CBBCA0');
    canvGrad.addColorStop(1, '#9E8F75');
    ctx.fillStyle = canvGrad;
    ctx.beginPath();
    ctx.arc(-8.2, -18.5, 11.8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // Weathered heraldic band across linen canopy
    ctx.fillStyle = heraldic.mid;
    ctx.fillRect(-19.6, -23.0, 22.8, 3.2);
    ctx.fillStyle = heraldic.sunlit;
    ctx.fillRect(-19.6, -23.0, 10.5, 1.1);
    // Subtle wooden canopy rib creases
    ctx.strokeStyle = 'rgba(92, 74, 52, 0.38)';
    ctx.lineWidth = 0.8;
    for (const rx of [-14.0, -8.2, -2.5]) {
      ctx.beginPath();
      ctx.moveTo(rx, -18.5);
      ctx.lineTo(rx, -29.8);
      ctx.stroke();
    }

    // Two rotating spoked oak-and-iron wheels
    drawSpokedWheel(ctx, -14, -6.2, 6.2, phase, '#6B4423', BRASS.mid);
    drawSpokedWheel(ctx, 1, -6.2, 6.2, phase, '#6B4423', BRASS.mid);
    ctx.restore();
    ctx.restore();
    return;
  }

  // --- WAR TUSKER / IRONCLAD TUSKER / ROYAL TUSKER: Painterly Gritty Medieval War Juggernaut ---
  if (u.type === 'warTusker' || u.type === 'royalTusker') {
    const isRoyal = u.type === 'royalTusker';
    const isIronclad = tier >= 1 || isRoyal;
    const stompPhase =
      isAttacking && fireElapsed < 0.34 ? Math.sin((fireElapsed / 0.34) * Math.PI) : 0;
    const bodyBob = isMoving
      ? -(0.5 + 0.5 * Math.sin(phase)) * 1.25
      : -stompPhase * 2.4;
    const bodyPitch = isMoving
      ? Math.sin(phase) * 0.024
      : -stompPhase * 0.08;

    const eLeg = (off: number) => (isMoving ? Math.sin(phase + off) * 0.26 : 0);
    const eKnee = (off: number) => (isMoving ? Math.max(0, Math.cos(phase + off)) * 0.20 : 0.02);
    const frontLiftAtk = stompPhase * 0.42;

    const skinSunlit = isIronclad ? '#899098' : '#969691';
    const skinMid = isIronclad ? '#686F77' : '#767772';
    const skinShadow = isIronclad ? '#4E545C' : '#595A56';
    const skinDeep = isIronclad ? '#393E45' : '#434440';

    ctx.save();
    if (u.dying) ctx.globalAlpha = Math.max(0, u.deathTimer / 0.85);
    ctx.translate(wx, wy);
    const tuskScale = isRoyal ? 1.38 : 1.32;
    ctx.scale(facingSign * tuskScale, tuskScale);

    // 1. Far tapered pillar legs
    drawTaperedTuskerLeg(ctx, -11.5, -16.5 + bodyBob, 8.6, 8.1, eLeg(Math.PI), eKnee(Math.PI), true, skinSunlit, skinMid, skinShadow, skinDeep);
    drawTaperedTuskerLeg(ctx, 9.5, -16.5 + bodyBob, 8.6, 8.1, eLeg(0) + frontLiftAtk * 0.6, eKnee(0) + frontLiftAtk * 0.4, true, skinSunlit, skinMid, skinShadow, skinDeep);

    ctx.save();
    ctx.translate(0, bodyBob);
    ctx.rotate(bodyPitch);

    // 2. Tail
    ctx.strokeStyle = skinDeep;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17.8, -23.5);
    ctx.quadraticCurveTo(-21.2, -17.5, -19.5 + idleTailFlick * 0.5, -11.5);
    ctx.stroke();

    // 3. Sculpted muscular pachyderm torso (painterly directional top-left lighting)
    const tGrad = ctx.createLinearGradient(-12, -36, 10, -12);
    tGrad.addColorStop(0, skinSunlit);
    tGrad.addColorStop(0.5, skinMid);
    tGrad.addColorStop(0.85, skinShadow);
    tGrad.addColorStop(1, skinDeep);
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.moveTo(-17.5, -22.5);
    ctx.bezierCurveTo(-17.0, -32.5, -8.0, -37.2, 3.0, -36.0);
    ctx.bezierCurveTo(13.0, -34.8, 17.5, -28.0, 16.5, -20.0);
    ctx.bezierCurveTo(15.2, -13.5, 7.0, -12.2 + breathExpand, -2.5, -12.6 + breathExpand);
    ctx.bezierCurveTo(-12.5, -13.0, -18.2, -16.8, -17.5, -22.5);
    ctx.closePath();
    ctx.fill();

    // 4. Weathered heraldic war caparison blanket with drapery folds & optional ironclad plate barding
    const capGrad = ctx.createLinearGradient(-14, -35, 11, -15);
    capGrad.addColorStop(0, heraldic.sunlit);
    capGrad.addColorStop(0.5, heraldic.mid);
    capGrad.addColorStop(1, heraldic.shadow);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.moveTo(-13.8, -33.6);
    ctx.quadraticCurveTo(-1.0, -35.8, 10.6, -34.0);
    ctx.lineTo(13.2, -16.8);
    ctx.quadraticCurveTo(-1.0, -15.4, -15.0, -17.0);
    ctx.closePath();
    ctx.fill();
    // Soft shadow folds & muted brass hem
    ctx.fillStyle = heraldic.deep;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(-9.5, -33.0, 2.4, 15.8);
    ctx.fillRect(-1.5, -33.5, 2.6, 16.5);
    ctx.fillRect(6.2, -33.0, 2.2, 16.0);
    ctx.globalAlpha = 1.0;
    ctx.strokeStyle = isIronclad ? STEEL.light : BRASS.light;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-14.8, -17.0);
    ctx.quadraticCurveTo(-1.0, -15.6, 13.0, -16.8);
    ctx.stroke();

    if (isIronclad) {
      const pGrad = ctx.createLinearGradient(-10, -30, 9, -20);
      pGrad.addColorStop(0, STEEL.light);
      pGrad.addColorStop(0.55, STEEL.mid);
      pGrad.addColorStop(1, STEEL.deep);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(-10.5, -30.5);
      ctx.lineTo(8.5, -30.8);
      ctx.lineTo(9.4, -21.5);
      ctx.lineTo(-11.2, -21.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-7.5, -29.6, 8.5, 0.7);
    }

    // 5. Sculpted head, ear, forehead armor plate, muscular trunk & weathered ivory tusks
    const headBob = isMoving ? Math.sin(phase - 0.35) * 0.05 : -stompPhase * 0.12;
    ctx.save();
    ctx.translate(15.0, -28.0);
    ctx.rotate(headBob);

    const hGrad = ctx.createLinearGradient(-4, -10, 9, 8);
    hGrad.addColorStop(0, skinSunlit);
    hGrad.addColorStop(0.55, skinMid);
    hGrad.addColorStop(1, skinDeep);
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(-4.0, -5.5);
    ctx.bezierCurveTo(-1.5, -11.2, 7.5, -10.0, 9.2, -2.5);
    ctx.bezierCurveTo(10.0, 3.0, 6.5, 7.5, 1.5, 7.2);
    ctx.bezierCurveTo(-3.5, 6.8, -5.8, 1.0, -4.0, -5.5);
    ctx.closePath();
    ctx.fill();

    // Shaded ear flap
    const earFlap = isMoving ? Math.sin(phase * 1.4) * 1.1 : stompPhase * 1.8;
    ctx.fillStyle = skinShadow;
    ctx.beginPath();
    ctx.ellipse(-4.0 - earFlap * 0.45, -1.0, 5.0, 7.2, -0.2, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = skinDeep;
    ctx.beginPath();
    ctx.ellipse(-4.8 - earFlap * 0.45, 0.2, 2.8, 5.2, -0.2, 0, TWO_PI);
    ctx.fill();

    // Forehead bronze / brushed-steel armor plate
    const fPlateGrad = ctx.createLinearGradient(2, -9.5, 9, 4);
    if (isIronclad) {
      fPlateGrad.addColorStop(0, STEEL.light);
      fPlateGrad.addColorStop(0.55, STEEL.mid);
      fPlateGrad.addColorStop(1, STEEL.deep);
    } else {
      fPlateGrad.addColorStop(0, BRASS.light);
      fPlateGrad.addColorStop(0.55, BRASS.mid);
      fPlateGrad.addColorStop(1, BRASS.shadow);
    }
    ctx.fillStyle = fPlateGrad;
    ctx.beginPath();
    ctx.moveTo(1.8, -9.2);
    ctx.lineTo(9.0, -3.8);
    ctx.lineTo(7.6, 4.4);
    ctx.lineTo(1.2, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = STEEL.glint;
    ctx.fillRect(3.2, -7.2, 1.2, 3.8);

    // Tapered muscular trunk
    const trunkSwing = isMoving ? Math.sin(phase) * 2.2 : -stompPhase * 9.5;
    ctx.strokeStyle = skinShadow;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7.5, 1.2);
    ctx.quadraticCurveTo(12.2, 7.8 + trunkSwing * 0.35, 10.5 + trunkSwing * 0.4, 15.2 + trunkSwing);
    ctx.stroke();
    ctx.strokeStyle = skinSunlit;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8.2, 1.2);
    ctx.quadraticCurveTo(12.6, 7.4 + trunkSwing * 0.35, 11.1 + trunkSwing * 0.4, 13.8 + trunkSwing);
    ctx.stroke();

    // Curved shaded ivory tusks (with steel/brass war-sheaths on Ironclad Tusker)
    ctx.strokeStyle = '#DFD4B8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(5.8, 3.8);
    ctx.quadraticCurveTo(15.2, 7.8, 21.8, 1.2 - stompPhase * 3.5);
    ctx.stroke();
    ctx.strokeStyle = '#F7F1E1';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6.2, 3.2);
    ctx.quadraticCurveTo(15.0, 6.8, 21.2, 0.9 - stompPhase * 3.5);
    ctx.stroke();
    if (isIronclad) {
      ctx.strokeStyle = STEEL.light;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(17.5, 4.8);
      ctx.lineTo(22.2, 0.8 - stompPhase * 3.5);
      ctx.stroke();
    }
    ctx.restore();

    // 6. Sculpted Wooden Howdah Saddle Rim & Realistic 1/7-Scale Armored Driver (Gilded Canopy on Royal Tusker!)
    ctx.save();
    ctx.translate(3.2, -35.8);
    ctx.fillStyle = isRoyal ? '#7A251B' : '#5C3A20';
    ctx.fillRect(-12.5, -3.5, 15.5, 5.2);
    ctx.fillStyle = isRoyal ? '#E6BE58' : '#855834';
    ctx.fillRect(-12.5, -3.5, 15.5, 1.4);
    ctx.fillStyle = isRoyal ? BRASS.light : BRASS.mid;
    ctx.fillRect(-12.5, 0.8, 15.5, 1.0);
    if (isRoyal) {
      // Sculpted South Asian gilded royal howdah pavilion canopy & lotus finial!
      ctx.strokeStyle = '#E6BE58';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-11.5, -3.5);
      ctx.lineTo(-11.5, -13.5);
      ctx.moveTo(-3.5, -3.5);
      ctx.lineTo(-3.5, -13.5);
      ctx.stroke();
      ctx.fillStyle = heraldic.mid;
      ctx.beginPath();
      ctx.moveTo(-13.2, -13.0);
      ctx.quadraticCurveTo(-7.5, -18.5, -1.8, -13.0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#F3D27A';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-7.5, -17.5, 1.5, 0, TWO_PI);
      ctx.fill();
    }
    // Seated driver torso
    ctx.fillStyle = heraldic.mid;
    ctx.beginPath();
    ctx.moveTo(-2.4, -10.5);
    ctx.lineTo(3.0, -10.2);
    ctx.lineTo(2.4, -1.8);
    ctx.lineTo(-2.0, -1.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = heraldic.sunlit;
    ctx.fillRect(-2.0, -10.2, 2.2, 7.8);
    // Realistic 1/7-scale conical steel/brass helm
    ctx.fillStyle = '#574336';
    ctx.beginPath();
    ctx.ellipse(0.4, -12.0, 1.35, 1.35, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = isIronclad ? STEEL.light : BRASS.mid;
    ctx.beginPath();
    ctx.moveTo(-1.5, -12.4);
    ctx.lineTo(0.4, -15.2);
    ctx.lineTo(2.2, -12.4);
    ctx.closePath();
    ctx.fill();
    // Slender goad spear
    const goadPush = stompPhase * 5.5;
    ctx.strokeStyle = '#6B4423';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(1.5, -6.8);
    ctx.lineTo(13.5 + goadPush, -13.2 + stompPhase * 3.5);
    ctx.stroke();
    ctx.fillStyle = STEEL.light;
    ctx.beginPath();
    ctx.moveTo(16.2 + goadPush, -14.6 + stompPhase * 3.5);
    ctx.lineTo(12.5 + goadPush, -14.0 + stompPhase * 3.5);
    ctx.lineTo(13.5 + goadPush, -11.4 + stompPhase * 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore(); // end bodyBob/pitch

    // 7. Near tapered pillar legs
    drawTaperedTuskerLeg(ctx, -8.5, -15.5 + bodyBob, 8.6, 8.1, eLeg(Math.PI * 0.5), eKnee(Math.PI * 0.5), false, skinSunlit, skinMid, skinShadow, skinDeep);
    drawTaperedTuskerLeg(ctx, 11.8, -15.5 + bodyBob, 8.6, 8.1, eLeg(Math.PI * 1.5) + frontLiftAtk, eKnee(Math.PI * 1.5) + frontLiftAtk * 0.55, false, skinSunlit, skinMid, skinShadow, skinDeep);

    ctx.restore();
    return;
  }

  // --- DROMEDARY RIDER / HEAVY DROMEDARY: Tall Slender Two-Jointed Dromedary + Curved S-Neck + Realistic Rider ---
  if (u.type === 'dromedaryRider') {
    const isHeavyDrom = tier >= 1;
    const dCoat = DROMEDARY_COATS[unitHash % DROMEDARY_COATS.length];
    const gallopLift = isMoving ? -(0.5 + 0.5 * Math.sin(phase - 0.5)) * 1.25 : 0;
    const gallopPitch = isMoving ? Math.sin(phase) * 0.032 : 0; // <= 1.85 deg
    const headCounterX = isMoving ? Math.cos(phase) * 1.1 : 0;
    const neckNod = isMoving ? Math.sin(phase - 0.4) * 0.045 : 0;
    const meleeLunge =
      isAttacking && fireElapsed < 0.34 ? Math.sin((fireElapsed / 0.34) * Math.PI) : 0;

    // Asymmetrical 4-beat stride with calm grounded stance in IDLE
    const foreHip = (off: number) => (isMoving ? Math.sin(phase + off) * 0.44 : 0.02);
    const foreKnee = (off: number) => (isMoving ? Math.max(0, Math.cos(phase + off)) * 0.52 : 0.03);
    const hindHip = (off: number) => (isMoving ? Math.sin(phase + off) * 0.40 - 0.12 : -0.15);
    const hindHock = (off: number) => (isMoving ? Math.max(0, -Math.cos(phase + off)) * 0.36 + 0.15 : 0.17);

    const hipY = -20.5;
    ctx.save();
    if (u.dying) ctx.globalAlpha = Math.max(0, u.deathTimer / 0.85);
    ctx.translate(wx + meleeLunge * 2.2 * facingSign, wy);
    ctx.scale(facingSign * 1.12, 1.12);

    // 1. Far slender two-jointed dromedary legs
    drawTaperedEquineLeg(ctx, -9.8, hipY + gallopLift, 10.6, 10.2, hindHip(0.0), hindHock(0.0), false, true, dCoat, false, true);
    drawTaperedEquineLeg(ctx, 8.2, hipY + gallopLift, 10.5, 10.2, foreHip(2.55), foreKnee(2.55), true, true, dCoat, false, true);

    // 2. Sculpted dromedary body, single hump, curved S-neck & realistic rider
    ctx.save();
    ctx.translate(0, gallopLift);
    ctx.rotate(gallopPitch);

    // Slender tasseled tail
    ctx.strokeStyle = dCoat.shadow;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12.5, hipY - 2.5);
    ctx.quadraticCurveTo(-15.2, hipY + 1.5, -14.2 + idleTailFlick * 0.5, hipY + 6.5);
    ctx.stroke();

    // Contoured torso + sculpted single hump
    const bodyGrad = ctx.createLinearGradient(-4, hipY - 12, 4, hipY + 3);
    bodyGrad.addColorStop(0, dCoat.sunlit);
    bodyGrad.addColorStop(0.5, dCoat.mid);
    bodyGrad.addColorStop(0.85, dCoat.shadow);
    bodyGrad.addColorStop(1, dCoat.deepShadow);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(6.5, hipY - 5.5);
    ctx.bezierCurveTo(3.5, -28.0, 1.8, -32.2, -1.8, -32.0); // sculpted single hump crest
    ctx.bezierCurveTo(-5.8, -31.8, -7.8, -26.5, -11.5, hipY - 4.8);
    ctx.bezierCurveTo(-13.8, hipY - 3.0, -13.2, hipY + 1.2, -9.5, hipY + 2.0);
    ctx.bezierCurveTo(-3.5, hipY + 3.2 + breathExpand, 3.8, hipY + 2.8 + breathExpand, 8.6, hipY + 1.5);
    ctx.bezierCurveTo(12.2, hipY + 0.2, 12.2, hipY - 4.5, 6.5, hipY - 5.5);
    ctx.closePath();
    ctx.fill();

    // Woven weathered saddle rug & leather tack (+ metallic scale flank barding on Heavy Dromedary)
    const rugGrad = ctx.createLinearGradient(-8, hipY - 11, 7, hipY);
    rugGrad.addColorStop(0, heraldic.sunlit);
    rugGrad.addColorStop(0.55, heraldic.mid);
    rugGrad.addColorStop(1, heraldic.shadow);
    ctx.fillStyle = rugGrad;
    ctx.beginPath();
    ctx.moveTo(-8.8, hipY - 7.5);
    ctx.quadraticCurveTo(-1.5, hipY - 11.8, 6.5, hipY - 7.2);
    ctx.lineTo(8.2, hipY + 1.5);
    ctx.quadraticCurveTo(-1.0, hipY + 2.6, -9.5, hipY + 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isHeavyDrom ? STEEL.light : BRASS.light;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-9.4, hipY + 1.1);
    ctx.quadraticCurveTo(-1.0, hipY + 2.4, 8.1, hipY + 1.4);
    ctx.stroke();

    if (isHeavyDrom) {
      ctx.fillStyle = STEEL.mid;
      ctx.beginPath();
      ctx.moveTo(-7.8, hipY - 5.8);
      ctx.lineTo(6.8, hipY - 5.8);
      ctx.lineTo(7.4, hipY - 1.2);
      ctx.lineTo(-8.2, hipY - 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.light;
      ctx.fillRect(-5.5, hipY - 5.2, 9.0, 0.7);
    }

    // Curved S-Neck & Narrow Sculpted Dromedary Head
    ctx.save();
    ctx.translate(9.5 + headCounterX, hipY - 2.2);
    ctx.rotate(neckNod);
    const sGrad = ctx.createLinearGradient(0, -14, 11, 4);
    sGrad.addColorStop(0, dCoat.sunlit);
    sGrad.addColorStop(0.55, dCoat.mid);
    sGrad.addColorStop(1, dCoat.shadow);
    ctx.strokeStyle = sGrad;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1.2, 0.5);
    ctx.bezierCurveTo(4.2, 3.2, 8.2, -1.5, 9.5, -12.0);
    ctx.stroke();
    // Sunlit front edge of S-neck
    ctx.strokeStyle = dCoat.sunlit;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-0.5, -0.8);
    ctx.bezierCurveTo(4.2, 1.5, 7.6, -2.5, 8.8, -11.5);
    ctx.stroke();
    // Sculpted dromedary head & soft muzzle
    ctx.fillStyle = dCoat.mid;
    ctx.beginPath();
    ctx.moveTo(8.0, -13.2);
    ctx.lineTo(14.8, -12.4);
    ctx.lineTo(15.2, -10.4);
    ctx.lineTo(10.0, -9.8);
    ctx.lineTo(7.6, -11.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dCoat.sunlit;
    ctx.fillRect(8.8, -13.0, 4.8, 0.8);
    // Small rounded ear & leather halter/reins
    ctx.fillStyle = dCoat.shadow;
    ctx.beginPath();
    ctx.arc(8.4, -13.6, 0.9, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = LEATHER.deep;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(13.2, -12.4);
    ctx.lineTo(13.0, -10.2);
    ctx.moveTo(13.0, -10.6);
    ctx.quadraticCurveTo(4.5, -9.5, -7.5, -11.8);
    ctx.stroke();
    ctx.restore();

    // Seated Realistic 1/7-Scale Dromedary Rider
    const saddleSusp = isMoving ? -(0.5 + 0.5 * Math.sin(phase - 0.1)) * 0.25 : 0;
    drawRealisticMedievalRider(
      ctx,
      heraldic,
      'wrapped_conical',
      'saber',
      isHeavyDrom,
      isHeavyDrom,
      isHeavyDrom,
      false,
      false,
      isMoving,
      isAttacking,
      phase,
      meleeLunge,
      windupCycle,
      idleTailFlick,
      -1.2,
      -31.2 + saddleSusp,
    );

    ctx.restore(); // end body/neck/rider

    // 3. Near slender two-jointed dromedary legs
    drawTaperedEquineLeg(ctx, -8.5, hipY + gallopLift, 10.6, 10.2, hindHip(0.85), hindHock(0.85), false, false, dCoat, false, true);
    drawTaperedEquineLeg(ctx, 9.6, hipY + gallopLift, 10.5, 10.2, foreHip(3.45), foreKnee(3.45), true, false, dCoat, false, true);

    ctx.restore();
    return;
  }

  // --- ALL HORSE CAVALRY TIERS ---
  // Outrider / Swift Outrider / Vanguard Rider
  // Heavy Destrier Tiers (Tier 0 / Iron Charger / Crown Lancer)
  // Mounted Archer / Armored Horse Archer / Steppe Horsebow
  // Imperial Cuirassier
  const isHeavyDestrier = u.type === 'heavyLancer' || u.type === 'imperialCuirassier';
  const isCuirassier = u.type === 'imperialCuirassier';
  const isCrownLancer = u.type === 'heavyLancer' && tier >= 2;
  const isIronCharger = u.type === 'heavyLancer' && tier === 1;
  const isBaseLancerKnight = u.type === 'heavyLancer' && tier === 0;
  const isBaseOutrider = u.type === 'outrider' && tier === 0;
  const isSwiftOutrider = u.type === 'outrider' && tier === 1;
  const isVanguardRider = u.type === 'outrider' && tier >= 2;
  const isBowCav = u.type === 'mountedArcher' || u.type === 'steppeHorsebow';
  const isSteppeUnique = u.type === 'steppeHorsebow';
  const isArmoredHorseArcher = u.type === 'mountedArcher' && tier >= 1;

  // Deterministic varied natural horse coat per unit ID!
  const coat = HORSE_COATS[unitHash % HORSE_COATS.length];

  // Tight, realistic 4-beat gallop kinematics (vertical rise <= 1.35px, pitch <= 2.1 deg, counterweight head!)
  const gallopLift = isMoving ? -(0.5 + 0.5 * Math.sin(phase - 0.6)) * 1.35 : 0;
  const gallopPitch = isMoving ? Math.sin(phase) * 0.036 : 0; // ~2.06 deg (strictly <= 2.5 deg)
  const headCounterX = isMoving ? Math.cos(phase) * 1.35 : 0;
  const neckNod = isMoving ? Math.sin(phase - 0.45) * 0.055 : 0;
  const meleeLunge =
    isAttacking && !isBowCav && fireElapsed < 0.34
      ? Math.sin((fireElapsed / 0.34) * Math.PI)
      : 0;
  const lungeX = meleeLunge * 2.4;

  // Asymmetrical 4-beat gallop phase offsets: far-hind (0.0), near-hind (0.85), far-fore (2.55), near-fore (3.45)
  // Completely still, grounded stance with all 4 hooves planted flat when IDLE!
  const foreHip = (off: number) => (isMoving ? Math.sin(phase + off) * 0.54 : 0.03);
  const foreKnee = (off: number) =>
    isMoving ? Math.max(0, Math.cos(phase + off + 0.15)) * 0.72 + 0.04 : 0.03;
  const hindHip = (off: number) => (isMoving ? Math.sin(phase + off) * 0.48 - 0.12 : -0.15);
  const hindHock = (off: number) =>
    isMoving ? Math.max(0, -Math.cos(phase + off)) * 0.42 + 0.14 : 0.17;

  const hipY = -17.0;
  const upperLen = 8.6;
  const lowerLen = 8.5;
  const scaleMod = isCuirassier ? 1.22 : isHeavyDestrier ? 1.18 : 1.12;

  // Resolve distinct per-tier Cavalry visual evolution:
  // Outrider (bare lean horse + leather cap) -> Swift Outrider (chest armor + steel kettle helm + saddlecloth)
  //   -> Vanguard Rider (curved sabre + plumed helm + steel chest barding + tall feathered back-standard wing plumes!)
  // Lancer Knight (steel bascinet + partial cloth saddlecloth) -> Iron Charger (heavier dark-iron plate + chamfron & crinet + caparison)
  //   -> Crown Lancer (gleaming silver-gold fluted plate + tall plumed great helm + full gilded warhorse barding + ornate lance!)
  const bardingStyle = isCuirassier
    ? 'scale_cuirassier'
    : isCrownLancer || isIronCharger
      ? 'heavy_caparison'
      : isVanguardRider || isArmoredHorseArcher || isSteppeUnique
        ? 'light_armor'
        : isBaseOutrider
          ? 'none'
          : 'saddlecloth';

  const hasChamfron = isCuirassier || isCrownLancer || isIronCharger || isVanguardRider || isArmoredHorseArcher;
  const hasCrinet = isCuirassier || isCrownLancer || isIronCharger;
  const hasGoldTrim = isCuirassier || isCrownLancer || isSteppeUnique;

  const helmStyle: RiderHelmStyle = isCuirassier
    ? 'cuirassier_sallet'
    : isCrownLancer
      ? 'great_helm'
      : isIronCharger || isBaseLancerKnight
        ? 'bascinet'
        : isSteppeUnique || isArmoredHorseArcher
          ? 'steppe_conical'
          : isVanguardRider
            ? 'kettle_plume'
            : isSwiftOutrider
              ? 'kettle'
              : 'leather_cap';

  const weaponStyle: RiderWeaponStyle = isBowCav
    ? 'recurve_bow'
    : isCuirassier || isCrownLancer || isIronCharger
      ? 'lance'
      : isVanguardRider
        ? 'saber'
        : 'broadsword';

  const hasShield = isHeavyDestrier || isVanguardRider;
  const hasPauldrons = isHeavyDestrier || isVanguardRider || isSwiftOutrider || isArmoredHorseArcher;

  ctx.save();
  if (u.dying) ctx.globalAlpha = Math.max(0, u.deathTimer / 0.85);
  ctx.translate(wx + lungeX * facingSign, wy);
  ctx.scale(facingSign * scaleMod, scaleMod);

  // 1. FAR PAIR OF SLENDER TWO-JOINTED LEGS (drawn behind torso in deep shadow)
  drawTaperedEquineLeg(
    ctx,
    -10.4,
    hipY + gallopLift,
    upperLen,
    lowerLen,
    hindHip(0.0),
    hindHock(0.0),
    false,
    true,
    coat,
    isHeavyDestrier,
  );
  drawTaperedEquineLeg(
    ctx,
    8.2,
    hipY + gallopLift,
    upperLen,
    lowerLen,
    foreHip(2.55),
    foreKnee(2.55),
    true,
    true,
    coat,
    isHeavyDestrier,
  );

  // 2. CONTOURED EQUINE BODY, BARDING, ARCHED NECK & REALISTIC 1/7-SCALE RIDER
  ctx.save();
  ctx.translate(0, gallopLift);
  ctx.rotate(gallopPitch);

  drawContouredHorseBodyAndNeck(
    ctx,
    coat,
    heraldic,
    bardingStyle,
    hasChamfron,
    hasCrinet,
    hasGoldTrim,
    isMoving,
    phase,
    neckNod,
    headCounterX,
    idleTailFlick,
    breathExpand,
  );

  // Minimal smooth hip suspension (total vertical saddle rise strictly <= 1.5px!)
  const saddleSusp = isMoving ? -(0.5 + 0.5 * Math.sin(phase - 0.15)) * 0.15 : 0;
  drawRealisticMedievalRider(
    ctx,
    heraldic,
    helmStyle,
    weaponStyle,
    isHeavyDestrier || isSwiftOutrider,
    hasPauldrons,
    hasShield,
    isCuirassier,
    isCrownLancer,
    isMoving,
    isAttacking,
    phase,
    meleeLunge,
    windupCycle,
    idleTailFlick,
    -0.8,
    -23.2 + saddleSusp,
    isVanguardRider,
    isIronCharger,
  );

  ctx.restore(); // end gallopLift & gallopPitch

  // 3. NEAR PAIR OF SLENDER TWO-JOINTED LEGS (drawn in front with sunlit leading edges)
  drawTaperedEquineLeg(
    ctx,
    -9.2,
    hipY + gallopLift,
    upperLen,
    lowerLen,
    hindHip(0.85),
    hindHock(0.85),
    false,
    false,
    coat,
    isHeavyDestrier,
  );
  drawTaperedEquineLeg(
    ctx,
    9.6,
    hipY + gallopLift,
    upperLen,
    lowerLen,
    foreHip(3.45),
    foreKnee(3.45),
    true,
    false,
    coat,
    isHeavyDestrier,
  );

  ctx.restore();
}

function drawHealthBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  width: number,
  ratio: number,
  factionColor: string,
  role: DiplomacyRole = 'neutral',
): void {
  const clamped = Math.max(0, Math.min(1, ratio));
  const x0 = cx - width * 0.5;
  // Crisp high-contrast dark frame so health bars read cleanly over highland grass
  ctx.fillStyle = 'rgba(9, 14, 23, 0.94)';
  ctx.fillRect(x0 - 1.5, topY - 1.5, width + 3, 7);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.fillRect(x0, topY, width, 4);

  const fillW = width * clamped;
  if (fillW > 0.2) {
    if (role === 'you') {
      // Emerald-Teal health bar for player forces
      ctx.fillStyle = '#10B981';
      ctx.fillRect(x0, topY, fillW, 4);
      ctx.fillStyle = '#5EEAD4';
      ctx.fillRect(x0, topY, fillW, 1.4);
    } else if (role === 'ally') {
      // Bright Cyan-Gold health bar for Allied forces
      const grad = ctx.createLinearGradient(x0, topY, x0 + width, topY);
      grad.addColorStop(0, '#38BDF8');
      grad.addColorStop(1, '#FACC15');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY, fillW, 4);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(x0, topY, fillW, 1.3);
    } else if (role === 'enemy') {
      // Vivid Crimson-Red health bar for Enemy forces
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(x0, topY, fillW, 4);
      ctx.fillStyle = '#FCA5A5';
      ctx.fillRect(x0, topY, fillW, 1.3);
    } else {
      ctx.fillStyle = factionColor;
      ctx.fillRect(x0, topY, fillW, 4);
    }
  }
  // Crisp active faction color pip on left edge
  ctx.fillStyle = factionColor;
  ctx.fillRect(x0 - 3.5, topY - 1.5, 2.2, 7);
}

// ============================================================================
// PROJECTILES, PARTICLES, MARKERS & PLACEMENT PREVIEW
// ============================================================================

function drawProjectiles(ctx: CanvasRenderingContext2D, world: WorldState): void {
  for (const p of world.projectiles) {
    if (!isTileVisibleToPlayer(world, p.gx, p.gy)) continue;
    const elev = getElevationAt(world, p.gx, p.gy);
    const startElev = getElevationAt(world, p.startGx, p.startGy);
    const endElev = getElevationAt(world, p.targetGx, p.targetGy);
    const startW = gridToWorld(p.startGx, p.startGy, startElev);
    const endW = gridToWorld(p.targetGx, p.targetGy, endElev);

    const t = Math.max(0, Math.min(1, p.progress));
    const groundWx = startW.wx + (endW.wx - startW.wx) * t;
    const groundWy = startW.wy + (endW.wy - startW.wy) * t;
    const arcZ = 4 * t * (1 - t) * p.arcHeight;
    const py = groundWy - arcZ;
    void elev;

    ctx.save();

    // Special continuous flickering orange-gold flame stream for Flame Barge
    if (p.kind === 'flame') {
      const flicker = 0.75 + 0.25 * Math.sin(world.elapsedTime * 35 + groundWx);
      const tTail = Math.max(0, t - 0.36);
      const tailX = startW.wx + (endW.wx - startW.wx) * tTail;
      const tailY = startW.wy + (endW.wy - startW.wy) * tTail - 14;
      const headY = py - 14;
      ctx.strokeStyle = `rgba(249, 115, 22, ${(0.82 * flicker).toFixed(2)})`;
      ctx.lineWidth = 7.5 * (0.65 + t * 0.55);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(groundWx, headY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(groundWx, headY);
      ctx.stroke();

      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(groundWx, headY, Math.max(0, 4.5 + t * 3), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    // 1. Dark ground shadow directly underneath on the ground plane (scales softly with altitude)
    const heightScale = Math.max(0.45, 1 - arcZ / 180);
    const baseShadowR =
      p.kind === 'catapultBoulder'
        ? 10
        : p.kind === 'cannonball'
          ? 8.5
          : p.kind === 'boulder'
            ? 7
            : p.kind === 'hatchet'
              ? 5.5
              : p.kind === 'bolt'
                ? 6
                : 4.5;
    ctx.fillStyle = `rgba(15, 23, 42, ${0.34 * heightScale + 0.1})`;
    ctx.beginPath();
    ctx.ellipse(
      groundWx,
      groundWy + 1,
      Math.max(0, baseShadowR * heightScale),
      Math.max(0, baseShadowR * 0.45 * heightScale),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // 2. Faint parabolic motion trail tracing the curved arc behind projectile
    const trailSteps =
      p.kind === 'catapultBoulder' || p.kind === 'cannonball' || p.kind === 'boulder' ? 5 : 4;
    const trailSpan =
      p.kind === 'catapultBoulder' || p.kind === 'cannonball'
        ? 0.24
        : p.kind === 'boulder'
          ? 0.18
          : 0.14;
    ctx.beginPath();
    let started = false;
    for (let s = trailSteps; s >= 0; s--) {
      const ts = Math.max(0, t - (s / trailSteps) * trailSpan);
      const tx = startW.wx + (endW.wx - startW.wx) * ts;
      const ty = startW.wy + (endW.wy - startW.wy) * ts - 4 * ts * (1 - ts) * p.arcHeight;
      if (!started) {
        ctx.moveTo(tx, ty);
        started = true;
      } else {
        ctx.lineTo(tx, ty);
      }
    }
    ctx.strokeStyle =
      p.kind === 'cannonball'
        ? 'rgba(226, 232, 240, 0.52)'
        : p.kind === 'catapultBoulder'
          ? 'rgba(251, 146, 60, 0.42)'
          : p.kind === 'boulder'
            ? 'rgba(203, 213, 225, 0.35)'
            : p.kind === 'hatchet'
              ? 'rgba(226, 232, 240, 0.38)'
              : p.kind === 'javelin'
                ? 'rgba(251, 191, 36, 0.34)'
                : 'rgba(254, 243, 199, 0.32)';
    ctx.lineWidth =
      p.kind === 'cannonball' || p.kind === 'catapultBoulder'
        ? 3.6
        : p.kind === 'boulder'
          ? 2.4
          : 1.4;
    ctx.stroke();

    // 3. Render projectile body with exact velocity-aligned pitch or hatchet spin
    if (p.kind === 'tracerBolt') {
      // Blazing rapid-fire Clockwork Roadster twin-repeater tracer bolt
      const tailT = Math.max(0, t - 0.34);
      const tx = startW.wx + (endW.wx - startW.wx) * tailT;
      const ty = startW.wy + (endW.wy - startW.wy) * tailT - 12;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(groundWx, py - 12);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(groundWx, py - 12);
      ctx.stroke();
    } else if (p.kind === 'musketShot') {
      // High-velocity glowing iron matchlock shot with bright tracer
      const tailT = Math.max(0, t - 0.22);
      const tx = startW.wx + (endW.wx - startW.wx) * tailT;
      const ty = startW.wy + (endW.wy - startW.wy) * tailT - 4 * tailT * (1 - tailT) * p.arcHeight;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(groundWx, py);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(groundWx, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'cannonball') {
      // Heavy forged iron cannonball with hot ember glow
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(groundWx, py, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(groundWx - 2, py - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'boulder' || p.kind === 'catapultBoulder') {
      const r = p.kind === 'catapultBoulder' ? 8 : 5.5;
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(groundWx, py, Math.max(0, r), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Faceted rock highlight & burning pitch glow
      ctx.fillStyle = p.kind === 'catapultBoulder' ? 'rgba(251, 146, 60, 0.78)' : 'rgba(226, 232, 240, 0.55)';
      ctx.beginPath();
      ctx.arc(groundWx - r * 0.25, py - r * 0.25, Math.max(0, r * 0.45), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'hatchet') {
      // Spinning forged iron throwing hatchet
      const spin = t * Math.PI * 10 * (endW.wx >= startW.wx ? 1 : -1);
      ctx.translate(groundWx, py);
      ctx.rotate(spin);
      // Oak haft
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();
      // Crescent forged steel axe blade
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2, -1);
      ctx.lineTo(7, -6);
      ctx.quadraticCurveTo(9, 0, 7, 6);
      ctx.lineTo(2, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Exact derivative of screen-space parabola for velocity-aligned arrow/javelin/bolt
      const dWx = endW.wx - startW.wx;
      const dWy = (endW.wy - startW.wy) - 4 * (1 - 2 * t) * p.arcHeight;
      const ang = Math.atan2(dWy, dWx);
      ctx.translate(groundWx, py);
      ctx.rotate(ang);
      const len = p.kind === 'bolt' ? 16 : p.kind === 'javelin' ? 14 : 11;
      // Shaft
      ctx.strokeStyle = p.kind === 'bolt' ? '#CBD5E1' : p.kind === 'javelin' ? '#B45309' : '#FDE68A';
      ctx.lineWidth = p.kind === 'bolt' ? 2.6 : p.kind === 'javelin' ? 2.1 : 1.7;
      ctx.beginPath();
      ctx.moveTo(-len * 0.65, 0);
      ctx.lineTo(len * 0.45, 0);
      ctx.stroke();
      // Steel head
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(len * 0.65, 0);
      ctx.lineTo(len * 0.25, -2.2);
      ctx.lineTo(len * 0.25, 2.2);
      ctx.closePath();
      ctx.fill();
      // Fletching tail
      ctx.strokeStyle = getFactionColors(world, p.faction).light;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-len * 0.65, 0);
      ctx.lineTo(-len * 0.85, -2.2);
      ctx.moveTo(-len * 0.65, 0);
      ctx.lineTo(-len * 0.85, 2.2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, world: WorldState): void {
  for (const pt of world.particles) {
    if (!isTileVisibleToPlayer(world, pt.gx, pt.gy)) continue;
    const elev = getElevationAt(world, pt.gx, pt.gy);
    const {wx, wy} = gridToWorld(pt.gx, pt.gy, elev);
    const t = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (pt.kind === 'ring' || pt.kind === 'harmonic' || pt.kind === 'wake') {
      const expand = pt.kind === 'harmonic' ? 28 : pt.kind === 'wake' ? 16 : 22;
      const rad = Math.max(0, pt.size + t * expand);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.kind === 'harmonic' ? 2.5 : pt.kind === 'wake' ? 1.4 : 2;
      ctx.beginPath();
      ctx.ellipse(wx, wy - (pt.kind === 'harmonic' ? 14 : 0), rad, rad * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'heal') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(wx - 4, wy - pt.z - 1, 8, 2);
      ctx.fillRect(wx - 1, wy - pt.z - 4, 2, 8);
    } else if (pt.kind === 'plume') {
      // Towering foaming water plume column
      const r = Math.max(0, pt.size * (1.15 - t * 0.45));
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(wx, wy - Math.max(0, pt.z), r * 0.75, r * 1.45, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'flame') {
      const r = Math.max(0, pt.size * (1.1 - t * 0.65));
      ctx.fillStyle = t < 0.35 ? '#FEF08A' : pt.color;
      ctx.beginPath();
      ctx.arc(wx, wy - pt.z, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'dust') {
      // Soft translucent warm earthy puff behind marching formations & galloping hooves
      ctx.globalAlpha = (1 - t) * 0.42;
      const rx = Math.max(0, pt.size * (0.9 + t * 1.25));
      const ry = Math.max(0, rx * 0.58);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(wx, wy + 1 - Math.max(0, pt.z), rx, ry, 0, 0, TWO_PI);
      ctx.fill();
    } else if (pt.kind === 'splash') {
      const r = Math.max(0, pt.size * (1 - t * 0.45));
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(wx, wy - Math.max(0, pt.z), r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(wx, wy - pt.z, Math.max(0, pt.size * (pt.kind === 'smoke' ? 1 + t * 1.4 : 1 - t * 0.4)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBuildingFireAndSmoke(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cx: number,
  cy: number,
  spreadW: number,
  severity: number, // 0..1
): void {
  const t = world.elapsedTime;
  const count = severity > 0.55 ? 3 : 2;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const frac = (i / (count - 1) - 0.5) * 2;
    const fx = cx + frac * spreadW * 0.65;
    const fy = cy + Math.abs(frac) * 6;
    const flick = Math.sin(t * 14 + i * 2.3 + cx * 0.1);
    const h = (12 + severity * 14) * (0.8 + flick * 0.25);

    // Rising dark smoke wisp
    const smokePhase = (t * 0.9 + i * 0.37) % 1;
    ctx.fillStyle = `rgba(30, 41, 59, ${(0.45 * (1 - smokePhase)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(
      fx + Math.sin(t * 2 + i) * 5 + smokePhase * 7,
      fy - 10 - smokePhase * 28,
      Math.max(0, 6 + smokePhase * 9),
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Outer flickering orange flame tongue
    ctx.fillStyle = 'rgba(249, 115, 22, 0.85)';
    ctx.beginPath();
    ctx.moveTo(fx - 6, fy + 2);
    ctx.quadraticCurveTo(fx - 4 + flick * 3, fy - h * 0.7, fx + flick * 2, fy - h);
    ctx.quadraticCurveTo(fx + 5 + flick * 2, fy - h * 0.5, fx + 6, fy + 2);
    ctx.closePath();
    ctx.fill();

    // Inner incandescent gold core
    ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
    ctx.beginPath();
    ctx.moveTo(fx - 3, fy + 1);
    ctx.quadraticCurveTo(fx, fy - h * 0.6, fx + flick, fy - h * 0.58);
    ctx.quadraticCurveTo(fx + 3, fy - h * 0.3, fx + 3, fy + 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFelledStumps(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  minWx: number,
  maxWx: number,
  minWy: number,
  maxWy: number,
): void {
  if (!world.felledStumps || world.felledStumps.length === 0) return;
  const mw = world.mapWidth;
  const mh = world.mapHeight;
  for (const st of world.felledStumps) {
    const stx = Math.max(0, Math.min(mw - 1, Math.floor(st.gx)));
    const sty = Math.max(0, Math.min(mh - 1, Math.floor(st.gy)));
    const fState = world.fog[sty * mw + stx];
    if (fState === 0) continue;
    const elev = getElevationAt(world, st.gx, st.gy);
    const {wx, wy} = gridToWorld(st.gx, st.gy, elev);
    if (wx < minWx - 40 || wx > maxWx + 40 || wy < minWy - 40 || wy > maxWy + 40) continue;
    const fade = Math.max(0, Math.min(1, st.timer / 2.2));
    ctx.save();
    ctx.globalAlpha = fState === 1 ? fade * 0.55 : fade;
    // Soft ground shadow & woodchip ring
    ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
    ctx.beginPath();
    ctx.ellipse(wx, wy + 2, 10, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bark stump trunk
    ctx.fillStyle = '#5C3A21';
    ctx.strokeStyle = '#2B180B';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(wx - 7, wy + 2);
    ctx.lineTo(wx - 5.5, wy - 5);
    ctx.lineTo(wx + 5.5, wy - 5);
    ctx.lineTo(wx + 7, wy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Freshly sawn pale wood top & growth ring
    ctx.fillStyle = '#D6B483';
    ctx.beginPath();
    ctx.ellipse(wx, wy - 5, 5.5, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#8C5E35';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(wx, wy - 5, 2.8, 1.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Scattered woodchips
    ctx.fillStyle = '#C29B61';
    ctx.fillRect(wx - 10, wy + 2, 3, 1.5);
    ctx.fillRect(wx + 7, wy + 1, 3.2, 1.5);
    ctx.restore();
  }
}

function drawRubblePiles(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  minWx: number,
  maxWx: number,
  minWy: number,
  maxWy: number,
): void {
  for (const r of world.rubblePiles) {
    if (!isTileVisibleToPlayer(world, r.gx, r.gy)) continue;
    const elev = getElevationAt(world, r.gx, r.gy);
    const {wx, wy} = gridToWorld(r.gx, r.gy, elev);
    if (wx < minWx - 90 || wx > maxWx + 90 || wy < minWy - 90 || wy > maxWy + 90) continue;
    const alpha = Math.max(0, Math.min(1, r.timer / 3.5));
    const span = r.size * 15;
    ctx.save();
    ctx.globalAlpha = alpha;
    // Scorched crater earth patch
    ctx.fillStyle = 'rgba(24, 24, 27, 0.48)';
    ctx.beginPath();
    ctx.ellipse(wx, wy + 2, Math.max(0, span * 1.15), Math.max(0, span * 0.56), 0, 0, Math.PI * 2);
    ctx.fill();

    // Scattered masonry blocks & charred oak beams
    const count = 6 + r.size * 2;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + r.variant * 0.7;
      const dist = ((i * 7 + r.variant * 3) % 10) / 10 * span * 0.75;
      const bx = wx + Math.cos(ang) * dist;
      const by = wy + Math.sin(ang) * dist * 0.5;
      if (r.isStone && i % 3 !== 0) {
        ctx.fillStyle = i % 2 === 0 ? '#94A3B8' : '#64748B';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1;
        ctx.fillRect(bx - 4, by - 3, 8, 6);
        ctx.strokeRect(bx - 4, by - 3, 8, 6);
      } else {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang);
        ctx.fillStyle = '#5C3A21';
        ctx.strokeStyle = '#1C1917';
        ctx.lineWidth = 0.9;
        ctx.fillRect(-6, -2, 12, 3.6);
        ctx.strokeRect(-6, -2, 12, 3.6);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

function drawFallenBodies(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  minWx: number,
  maxWx: number,
  minWy: number,
  maxWy: number,
): void {
  for (const fb of world.fallenBodies) {
    if (!isTileVisibleToPlayer(world, fb.gx, fb.gy)) continue;
    const elev = getElevationAt(world, fb.gx, fb.gy);
    const {wx, wy} = gridToWorld(fb.gx, fb.gy, elev);
    if (wx < minWx - 40 || wx > maxWx + 40 || wy < minWy - 40 || wy > maxWy + 40) continue;
    const alpha = Math.max(0, Math.min(0.85, (fb.timer / 2.4) * 0.85));
    const col = getFactionColors(world, fb.faction);
    const dir = fb.facingRight ? 1 : -1;
    const isLarge =
      UNIT_DEFS[fb.type].category === 'cavalry' || UNIT_DEFS[fb.type].category === 'siege';
    const sc = isLarge ? 1.25 : 0.92;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(wx, wy + 2);
    ctx.scale(dir * sc, sc);
    // Ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 11, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Fallen tunic & armor silhouette
    ctx.fillStyle = col.dark;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 8.5, 3.2, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col.primary;
    ctx.fillRect(-5, -2, 7, 3.5);
    // Helmet / head
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(7, -0.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Resting shield or spear beside fallen unit
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, 3);
    ctx.lineTo(5, 4.5);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSelectedWaypointQueues(ctx: CanvasRenderingContext2D, world: WorldState): void {
  if (world.selectedUnitIds.length === 0) return;
  const maxDrawUnits = Math.min(10, world.selectedUnitIds.length);
  ctx.save();
  for (let i = 0; i < maxDrawUnits; i++) {
    const u = world.units.find((x) => x.id === world.selectedUnitIds[i] && !x.dying && !x.garrisonedInId);
    if (!u || u.faction !== getLocalFactionId(world)) continue;
    const points: Array<{gx: number; gy: number; color: string}> = [];

    if (u.order.type === 'patrol' && u.order.gx !== undefined && u.order.gy !== undefined) {
      const ox = u.order.originGx ?? u.gx;
      const oy = u.order.originGy ?? u.gy;
      const p0 = gridToWorld(ox, oy, getElevationAt(world, ox, oy));
      const p1 = gridToWorld(u.order.gx, u.order.gy, getElevationAt(world, u.order.gx, u.order.gy));
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(p0.wx, p0.wy);
      ctx.lineTo(p1.wx, p1.wy);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const pt of [p0, p1]) {
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pt.wx, pt.wy - 5);
        ctx.lineTo(pt.wx + 6, pt.wy);
        ctx.lineTo(pt.wx, pt.wy + 5);
        ctx.lineTo(pt.wx - 6, pt.wy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    if (u.orderQueue.length === 0) continue;
    if (u.order.gx !== undefined && u.order.gy !== undefined) {
      points.push({gx: u.order.gx, gy: u.order.gy, color: '#FDE047'});
    }
    for (const q of u.orderQueue) {
      if (q.gx !== undefined && q.gy !== undefined) {
        points.push({
          gx: q.gx,
          gy: q.gy,
          color: q.type === 'attackMove' || q.type === 'attackUnit' || q.type === 'attackBuilding' ? '#F87171' : '#FACC15',
        });
      }
    }
    if (points.length === 0) continue;

    let prev = gridToWorld(u.gx, u.gy, getElevationAt(world, u.gx, u.gy));
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(prev.wx, prev.wy);
    for (const wp of points) {
      const cur = gridToWorld(wp.gx, wp.gy, getElevationAt(world, wp.gx, wp.gy));
      ctx.lineTo(cur.wx, cur.wy);
      prev = cur;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    for (const wp of points) {
      const cur = gridToWorld(wp.gx, wp.gy, getElevationAt(world, wp.gx, wp.gy));
      ctx.fillStyle = wp.color;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cur.wx, cur.wy - 4.5);
      ctx.lineTo(cur.wx + 5.5, cur.wy);
      ctx.lineTo(cur.wx, cur.wy + 4.5);
      ctx.lineTo(cur.wx - 5.5, cur.wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCommandMarkers(ctx: CanvasRenderingContext2D, world: WorldState): void {
  for (const m of world.commandMarkers) {
    const t = Math.max(0, Math.min(1, m.timer / Math.max(0.05, m.maxTimer)));
    const fade = 1 - t;
    const elev = getElevationAt(world, m.gx, m.gy);
    const {wx, wy} = gridToWorld(m.gx, m.gy, elev);
    ctx.save();

    if (m.kind === 'attack') {
      // Crisp bright red pulsing target ring + contracting tactical crosshair
      const pulse = 1 + Math.sin(t * Math.PI * 3) * 0.1;
      const outerR = Math.max(0, (8 + t * 18) * pulse);
      const innerR = Math.max(0, (20 * (1 - t) + 4) * pulse);

      ctx.globalAlpha = fade * 0.45;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.ellipse(wx, wy, Math.max(0, innerR * 0.72), Math.max(0, innerR * 0.36), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = fade;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(wx, wy, innerR, innerR * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = fade * 0.65;
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(wx, wy, outerR, outerR * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Contracting bright red diagonal crosshair X + target ring
      const armOut = Math.max(4, 13 * (1 - t * 0.42));
      ctx.globalAlpha = fade;
      ctx.strokeStyle = '#FEF2F2';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wx - armOut, wy - armOut * 0.55);
      ctx.lineTo(wx + armOut, wy + armOut * 0.55);
      ctx.moveTo(wx + armOut, wy - armOut * 0.55);
      ctx.lineTo(wx - armOut, wy + armOut * 0.55);
      ctx.stroke();

      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else if (m.kind === 'gather') {
      // Crisp bright gold sparkle ring burst for Gather / Build / Repair / Garrison
      const expandR = Math.max(0, 7 + t * 21);
      const innerR = Math.max(0, (1 - t) * 14 + 3);

      ctx.globalAlpha = fade * 0.32;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.ellipse(wx, wy, Math.max(0, innerR), Math.max(0, innerR * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = fade;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(wx, wy, expandR, expandR * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(wx, wy, innerR, innerR * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 6 radiating golden sparkle diamonds
      const sparkCount = 6;
      for (let i = 0; i < sparkCount; i++) {
        const ang = (i / sparkCount) * Math.PI * 2 + t * 0.65;
        const dist = 5 + t * 22;
        const sx = wx + Math.cos(ang) * dist;
        const sy = wy + Math.sin(ang) * dist * 0.5 - Math.sin(t * Math.PI) * 5;
        const sz = Math.max(0.5, (1 - t * 0.6) * 3.8);
        ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : m.color;
        ctx.beginPath();
        ctx.moveTo(sx, sy - sz);
        ctx.lineTo(sx + sz * 0.75, sy);
        ctx.lineTo(sx, sy + sz);
        ctx.lineTo(sx - sz * 0.75, sy);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Move / Patrol: Crisp bright green contracting & expanding target ring + inward ground chevrons
      const contractR = Math.max(0, (1 - t) * 20 + 3.5);
      const expandR = Math.max(0, 6 + t * 18);

      ctx.globalAlpha = fade * 0.55;
      ctx.strokeStyle = '#86EFAC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(wx, wy, expandR, expandR * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = fade;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(wx, wy, contractR, contractR * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 4 crisp converging green ground chevrons pointing inward to click center
      const chevDist = Math.max(3, 18 * (1 - t * 0.72));
      ctx.strokeStyle = '#DCFCE7';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let k = 0; k < 4; k++) {
        const ang = k * (Math.PI * 0.5) + Math.PI * 0.25;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const px = wx + dx * chevDist;
        const py = wy + dy * chevDist * 0.5;
        const tx = -dx * 5;
        const ty = -dy * 2.5;
        const nx = -dy * 3.2;
        const ny = dx * 1.6;
        ctx.beginPath();
        ctx.moveTo(px - tx + nx, py - ty + ny);
        ctx.lineTo(px, py);
        ctx.lineTo(px - tx - nx, py - ty - ny);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawMapFlares(ctx: CanvasRenderingContext2D, world: WorldState): void {
  if (!world.mapFlares || world.mapFlares.length === 0) return;
  for (const fl of world.mapFlares) {
    const lifeNorm = Math.max(0, Math.min(1, fl.timer / Math.max(0.1, fl.maxTimer)));
    const fade = lifeNorm > 0.78 ? Math.max(0, (1 - lifeNorm) / 0.22) : 1;
    const elev = getElevationAt(world, fl.gx, fl.gy);
    const {wx, wy} = gridToWorld(fl.gx, fl.gy, elev);
    const pulse1 = (fl.timer * 1.45) % 1;
    const pulse2 = (fl.timer * 1.45 + 0.5) % 1;

    ctx.save();
    // Soft ground glow disc
    ctx.globalAlpha = fade * 0.24;
    ctx.fillStyle = fl.color;
    ctx.beginPath();
    ctx.ellipse(wx, wy, 26, 13, 0, 0, TWO_PI);
    ctx.fill();

    // Two staggered expanding team-colored pulse rings
    for (const p of [pulse1, pulse2]) {
      const rx = Math.max(0, 10 + p * 46);
      const ry = rx * 0.5;
      ctx.globalAlpha = fade * (1 - p) * 0.92;
      ctx.strokeStyle = fl.color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(wx, wy, rx, ry, 0, 0, TWO_PI);
      ctx.stroke();

      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(wx, wy, Math.max(0, rx - 2.5), Math.max(0, ry - 1.25), 0, 0, TWO_PI);
      ctx.stroke();
    }

    // Rising vertical luminous signal column & brass-gold diamond crest
    const beamH = 66 + Math.sin(fl.timer * 6) * 6;
    const grad = ctx.createLinearGradient(wx, wy, wx, wy - beamH);
    grad.addColorStop(0, fl.color);
    grad.addColorStop(0.55, '#FEF08A');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.globalAlpha = fade * 0.78;
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx, wy - beamH);
    ctx.stroke();

    // Crisp hovering flare diamond marker
    const markY = wy - 36 - Math.sin(fl.timer * 5.2) * 4;
    ctx.globalAlpha = fade;
    ctx.fillStyle = fl.color;
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(wx, markY - 9);
    ctx.lineTo(wx + 7.5, markY);
    ctx.lineTo(wx, markY + 9);
    ctx.lineTo(wx - 7.5, markY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, world: WorldState): void {
  for (const ft of world.floatingTexts) {
    const t = ft.timer / ft.maxTimer;
    const elev = getElevationAt(world, ft.gx, ft.gy);
    const {wx, wy} = gridToWorld(ft.gx, ft.gy, elev);
    const ty = wy - 28 - t * 24;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = ft.resIcon ? 'left' : 'center';
    const textX = ft.resIcon ? wx - 4 : wx;

    // Crisp vector resource emblem badge beside Settler drop-off "+10" popups
    if (ft.resIcon) {
      const ix = wx - 13;
      const iy = ty - 4;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      if (ft.resIcon === 'wood') {
        ctx.fillStyle = '#A3E635';
        ctx.fillRect(ix - 4.5, iy - 2.5, 9, 5);
        ctx.strokeRect(ix - 4.5, iy - 2.5, 9, 5);
      } else if (ft.resIcon === 'food') {
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(ix, iy, 4.2, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
      } else if (ft.resIcon === 'gold') {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(ix, iy, 4.4, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(ix, iy - 4.4);
        ctx.lineTo(ix + 4.4, iy);
        ctx.lineTo(ix, iy + 4.4);
        ctx.lineTo(ix - 4.4, iy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, textX, ty);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, textX, ty);
    ctx.restore();
  }
}

function drawPlacementPreview(ctx: CanvasRenderingContext2D, world: WorldState): void {
  const pl = world.placement;
  if (!pl) return;
  const def = BUILDING_DEFS[pl.buildingType];
  const pf = world.factions[getLocalFactionId(world)];
  const unitCost = getEffectiveBuildingCost(world, getLocalFactionId(world), pl.buildingType);

  // Draw subtle golden connecting dashed line from selected Settler's last queued foundation to active ghost!
  const selBuilder = world.selectedUnitIds
    .map((id) => world.units.find((u) => u.id === id && u.faction === getLocalFactionId(world) && !u.dying && (u.type === 'settler' || u.type === 'fishingSkiff')))
    .find((u): u is UnitEntity => Boolean(u));
  if (selBuilder) {
    const chainPts: Array<{gx: number; gy: number}> = [];
    const pushBuildTarget = (tid?: string, gx?: number, gy?: number) => {
      if (tid) {
        const b = world.buildings.find((x) => x.id === tid && !x.built);
        if (b) {
          chainPts.push({gx: b.tx + b.size * 0.5, gy: b.ty + b.size * 0.5});
          return;
        }
      }
      if (gx !== undefined && gy !== undefined) chainPts.push({gx, gy});
    };
    if (selBuilder.order.type === 'build') {
      pushBuildTarget(selBuilder.order.targetId, selBuilder.order.gx, selBuilder.order.gy);
    }
    for (const q of selBuilder.orderQueue) {
      if (q.type === 'build') pushBuildTarget(q.targetId, q.gx, q.gy);
    }
    if (chainPts.length > 0) {
      const ghostCx = pl.tx + def.size * 0.5;
      const ghostCy = pl.ty + def.size * 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      const first = gridToWorld(chainPts[0].gx, chainPts[0].gy, getElevationAt(world, chainPts[0].gx, chainPts[0].gy));
      ctx.moveTo(first.wx, first.wy);
      for (let i = 1; i < chainPts.length; i++) {
        const pt = gridToWorld(chainPts[i].gx, chainPts[i].gy, getElevationAt(world, chainPts[i].gx, chainPts[i].gy));
        ctx.lineTo(pt.wx, pt.wy);
      }
      const gPt = gridToWorld(ghostCx, ghostCy, getElevationAt(world, ghostCx, ghostCy));
      ctx.lineTo(gPt.wx, gPt.wy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // Drag-Line Wall Preview (Timber Fence / Fortress Wall) with live validity + total Wood/Stone cost!
  if (pl.lineTiles && pl.lineTiles.length > 0) {
    let validCount = 0;
    for (const tile of pl.lineTiles) {
      if (tile.valid) validCount++;
      const tCol = tile.valid ? '#22C55E' : '#EF4444';
      const tFill = tile.valid ? 'rgba(34, 197, 94, 0.30)' : 'rgba(239, 68, 68, 0.34)';
      drawIsoFootprint(ctx, world, tile.tx, tile.ty, def.size, tCol, tFill, 2.2);
    }
    // Connecting golden preview line through wall segments
    if (pl.lineTiles.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      pl.lineTiles.forEach((tile, idx) => {
        const cx = tile.tx + 0.5;
        const cy = tile.ty + 0.5;
        const p = gridToWorld(cx, cy, getElevationAt(world, cx, cy));
        if (idx === 0) ctx.moveTo(p.wx, p.wy);
        else ctx.lineTo(p.wx, p.wy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    // Live total cost badge floating above end of dragged wall segment
    const endTile = pl.lineTiles[pl.lineTiles.length - 1];
    const endPt = gridToWorld(
      endTile.tx + 0.5,
      endTile.ty + 0.5,
      getElevationAt(world, endTile.tx + 0.5, endTile.ty + 0.5),
    );
    const totalCost = {
      wood: (unitCost.wood ?? 0) * validCount,
      stone: (unitCost.stone ?? 0) * validCount,
      gold: (unitCost.gold ?? 0) * validCount,
      food: (unitCost.food ?? 0) * validCount,
    };
    const affordable =
      validCount > 0 &&
      (isInfiniteResources(world) || (pf ? canAfford(pf, totalCost) : false));
    const costParts: string[] = [];
    if (totalCost.wood > 0) costParts.push(`${totalCost.wood}W`);
    if (totalCost.stone > 0) costParts.push(`${totalCost.stone}S`);
    if (totalCost.gold > 0) costParts.push(`${totalCost.gold}G`);
    const label =
      validCount > 0
        ? `${validCount}× ${def.shortName} · ${costParts.join(' ')}`
        : 'Blocked';
    ctx.save();
    ctx.font = 'bold 11px Inter, sans-serif';
    const tw = ctx.measureText(label).width + 14;
    const bx = endPt.wx - tw * 0.5;
    const by = endPt.wy - 34;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = affordable ? '#5EEAD4' : '#EF4444';
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx, by, tw, 20);
    ctx.strokeRect(bx, by, tw, 20);
    ctx.fillStyle = affordable ? '#FEF08A' : '#FCA5A5';
    ctx.textAlign = 'center';
    ctx.fillText(label, endPt.wx, by + 13.5);
    ctx.restore();
    return;
  }

  const color = pl.valid ? '#22C55E' : '#EF4444';
  const fill = pl.valid ? 'rgba(34, 197, 94, 0.28)' : 'rgba(239, 68, 68, 0.32)';
  drawIsoFootprint(ctx, world, pl.tx, pl.ty, def.size, color, fill, 2.5);

  // Defensive attack range ring preview for Spires & Citadels
  if (def.attackRange) {
    const cx = pl.tx + def.size * 0.5;
    const cy = pl.ty + def.size * 0.5;
    const elev = getElevationAt(world, cx, cy);
    const {wx, wy} = gridToWorld(cx, cy, elev);
    const rx = def.attackRange * TILE_W * 0.72;
    const ry = def.attackRange * TILE_H * 0.72;
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(wx, wy, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ============================================================================
// PRE-BAKED DYNAMIC DIAMOND MINIMAP RENDERER (SUPPORTS SQUARE & NON-SQUARE W×H)
// ============================================================================

function getMinimapTransform(mw: number, mh: number, w: number, h: number) {
  const span = Math.max(1, mw + mh);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const scaleX = (w * 0.92) / span;
  const scaleY = (h * 0.92) / span;
  const halfDiff = (mw - mh) * 0.5;
  const halfSum = span * 0.5;
  return {cx, cy, scaleX, scaleY, halfDiff, halfSum};
}

function getMinimapTerrainRgb(
  code: number,
  elev: number,
  muted: boolean,
  isDirtPlaza = false,
): [number, number, number] {
  if (muted) {
    const isWater = code >= TERRAIN_CODE.shallows;
    return isWater ? [16, 34, 54] : [31, 40, 51];
  }
  if (code === TERRAIN_CODE.grass) {
    if (isDirtPlaza) return [130, 114, 82];
    if (elev >= 2) return [132, 156, 97];
    if (elev === 1) return [111, 141, 85];
    return [91, 122, 74];
  }
  if (code === TERRAIN_CODE.sand) return [200, 177, 126];
  if (code === TERRAIN_CODE.forest) return [44, 75, 40];
  if (code === TERRAIN_CODE.shallows) return [75, 167, 160];
  if (code === TERRAIN_CODE.coastal_water) return [33, 107, 142];
  return [18, 58, 97];
}

function bakeMinimapTerrainCanvas(
  world: WorldState,
  w: number,
  h: number,
  muted: boolean,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, w);
  canvas.height = Math.max(1, h);
  const octx = canvas.getContext('2d');
  if (!octx) return canvas;

  const mw = world.mapWidth;
  const mh = world.mapHeight;
  const {cx, cy, scaleX, scaleY, halfDiff, halfSum} = getMinimapTransform(mw, mh, w, h);
  const imgData = octx.createImageData(w, h);
  const data = imgData.data;

  // Reverse pixel mapping: constant O(w * h) cost (< 1.2ms) whether the map is 80×80 or 400×400!
  for (let py = 0; py < h; py++) {
    const sum = (py + 0.5 - cy) / scaleY + halfSum;
    for (let px = 0; px < w; px++) {
      const diff = (px + 0.5 - cx) / scaleX + halfDiff;
      const gx = Math.floor((sum + diff) * 0.5);
      const gy = Math.floor((sum - diff) * 0.5);
      if (gx < 0 || gy < 0 || gx >= mw || gy >= mh) continue;
      const idx = gy * mw + gx;
      let isPlaza = false;
      if (!muted && world.terrain[idx] === TERRAIN_CODE.grass && world.elevation[idx] === 0) {
        for (let fi = 0; fi < world.factions.length; fi++) {
          const bf = world.factions[fi];
          const dx = gx - bf.baseGx;
          const dy = gy - bf.baseGy;
          if (dx * dx + dy * dy < 22) {
            isPlaza = true;
            break;
          }
        }
      }
      let [r, g, b] = getMinimapTerrainRgb(world.terrain[idx], world.elevation[idx], muted, isPlaza);
      // Subtle top-left sunlit ridge & shaded SE cliff cues baked once into the cached Minimap!
      if (!muted && world.elevation[idx] > 0) {
        const elev = world.elevation[idx];
        const leftLower = gx > 0 && world.elevation[gy * mw + (gx - 1)] < elev;
        const upLower = gy > 0 && world.elevation[(gy - 1) * mw + gx] < elev;
        const rightLower = gx + 1 < mw && world.elevation[gy * mw + (gx + 1)] < elev;
        const downLower = gy + 1 < mh && world.elevation[(gy + 1) * mw + gx] < elev;
        if (leftLower || upLower) {
          r = Math.min(255, r + 24);
          g = Math.min(255, g + 22);
          b = Math.min(255, b + 12);
        } else if (rightLower || downLower) {
          r = Math.max(0, r - 24);
          g = Math.max(0, g - 22);
          b = Math.max(0, b - 18);
        }
      }
      const pIdx = (py * w + px) * 4;
      data[pIdx] = r;
      data[pIdx + 1] = g;
      data[pIdx + 2] = b;
      data[pIdx + 3] = 255;
    }
  }
  octx.putImageData(imgData, 0, 0);
  return canvas;
}

function patchMinimapTerrainTile(
  world: WorldState,
  cache: MinimapCache,
  tx: number,
  ty: number,
): void {
  const octx = cache.terrainCanvas.getContext('2d');
  if (!octx) return;
  const mw = world.mapWidth;
  const mh = world.mapHeight;
  if (tx < 0 || ty < 0 || tx >= mw || ty >= mh) return;
  const {cx, cy, scaleX, scaleY, halfDiff, halfSum} = getMinimapTransform(
    mw,
    mh,
    cache.width,
    cache.height,
  );
  const mx = cx + (tx + 0.5 - (ty + 0.5) - halfDiff) * scaleX;
  const my = cy + (tx + 0.5 + (ty + 0.5) - halfSum) * scaleY;
  const idx = ty * mw + tx;
  const [r, g, b] = getMinimapTerrainRgb(
    world.terrain[idx],
    world.elevation[idx],
    cache.filter !== 'normal',
  );
  octx.fillStyle = `rgb(${r},${g},${b})`;
  octx.fillRect(Math.floor(mx - 1), Math.floor(my - 1), 3, 2);
}

function refreshMinimapFogCanvas(world: WorldState, cache: MinimapCache): void {
  const fw = cache.fogCanvas.width;
  const fh = cache.fogCanvas.height;
  const fctx = cache.fogCanvas.getContext('2d');
  if (!fctx) return;

  const mw = world.mapWidth;
  const mh = world.mapHeight;
  const {cx, cy, scaleX, scaleY, halfDiff, halfSum} = getMinimapTransform(mw, mh, fw, fh);
  const imgData = fctx.createImageData(fw, fh);
  const data = imgData.data;

  for (let py = 0; py < fh; py++) {
    const sum = (py + 0.5 - cy) / scaleY + halfSum;
    for (let px = 0; px < fw; px++) {
      const diff = (px + 0.5 - cx) / scaleX + halfDiff;
      const gx = Math.floor((sum + diff) * 0.5);
      const gy = Math.floor((sum - diff) * 0.5);
      if (gx < 0 || gy < 0 || gx >= mw || gy >= mh) continue;
      const fVal = world.fog[gy * mw + gx];
      if (fVal === 2) continue;
      const pIdx = (py * fw + px) * 4;
      if (fVal === 0) {
        data[pIdx] = 14;
        data[pIdx + 1] = 19;
        data[pIdx + 2] = 27;
        data[pIdx + 3] = 255;
      } else {
        data[pIdx] = 11;
        data[pIdx + 1] = 17;
        data[pIdx + 2] = 28;
        data[pIdx + 3] = 142;
      }
    }
  }
  fctx.putImageData(imgData, 0, 0);
  cache.fogVersion = world.fogVersion;
}

export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  w: number,
  h: number,
  mainCanvasW: number,
  mainCanvasH: number,
  pack?: SpriteRendererPack | null,
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0B111C';
  ctx.fillRect(0, 0, w, h);

  const mw = world.mapWidth;
  const mh = world.mapHeight;
  const {cx, cy, scaleX, scaleY, halfDiff, halfSum} = getMinimapTransform(mw, mh, w, h);

  const toMini = (gx: number, gy: number) => ({
    mx: cx + (gx - gy - halfDiff) * scaleX,
    my: cy + (gx + gy - halfSum) * scaleY,
  });

  const cTop = toMini(0, 0);
  const cRight = toMini(mw, 0);
  const cBot = toMini(mw, mh);
  const cLeft = toMini(0, mh);

  // Isometric Map Polygon Clip (Exact Diamond on Square Maps & Exact Parallelogram on Non-Square Custom Maps!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cTop.mx, cTop.my);
  ctx.lineTo(cRight.mx, cRight.my);
  ctx.lineTo(cBot.mx, cBot.my);
  ctx.lineTo(cLeft.mx, cLeft.my);
  ctx.closePath();
  ctx.fillStyle = '#111827';
  ctx.fill();
  ctx.clip();

  const filter = world.minimapFilter ?? 'normal';
  const isMutedFilter = filter !== 'normal';

  // Fast pre-baked offscreen terrain + cached fog shroud (< 0.3ms/frame even on 400×400!)
  if (pack && typeof document !== 'undefined') {
    let mc = pack.minimapCache;
    if (
      !mc ||
      mc.terrainVersion !== world.terrainVersion ||
      mc.mapWidth !== mw ||
      mc.mapHeight !== mh ||
      mc.width !== w ||
      mc.height !== h ||
      mc.filter !== filter
    ) {
      const fogCanvas = document.createElement('canvas');
      fogCanvas.width = Math.max(1, Math.round(w * 0.65));
      fogCanvas.height = Math.max(1, Math.round(h * 0.65));
      mc = {
        terrainVersion: world.terrainVersion,
        fogVersion: -1,
        filter,
        mapWidth: mw,
        mapHeight: mh,
        width: w,
        height: h,
        terrainCanvas: bakeMinimapTerrainCanvas(world, w, h, isMutedFilter),
        fogCanvas,
      };
      pack.minimapCache = mc;
    }
    if (mc.fogVersion !== world.fogVersion) {
      refreshMinimapFogCanvas(world, mc);
    }
    ctx.drawImage(mc.terrainCanvas, 0, 0, w, h);
    ctx.drawImage(mc.fogCanvas, 0, 0, w, h);
  } else {
    const step = Math.max(2, Math.ceil(Math.max(mw, mh) / 48));
    for (let y = 0; y < mh; y += step) {
      for (let x = 0; x < mw; x += step) {
        const idx = y * mw + x;
        const f = world.fog[idx];
        if (f === 0) continue;
        const [r, g, b] = getMinimapTerrainRgb(world.terrain[idx], world.elevation[idx], isMutedFilter);
        const pt = toMini(x, y);
        ctx.fillStyle = f === 1 ? `rgba(${r},${g},${b},0.48)` : `rgb(${r},${g},${b})`;
        ctx.fillRect(pt.mx - 2.5, pt.my - 1.5, 5, 3);
      }
    }
  }

  // Resources (Hidden in Combat filter; Batched into 5 draw calls instead of 2,500 individual fillRects!)
  if (filter !== 'combat') {
    const isEcon = filter === 'econ';
    const treeSz = isEcon ? 2.0 : 1.8;
    const nodeSz = isEcon ? 3.8 : 2.6;
    const treeHalf = treeSz * 0.5;
    const nodeHalf = nodeSz * 0.5;
    const buckets: Array<{color: string; coords: number[]; sz: number; half: number}> = [
      {color: isEcon ? '#4ADE80' : '#244621', coords: [], sz: treeSz, half: treeHalf},
      {color: '#FBBF24', coords: [], sz: nodeSz, half: nodeHalf},
      {color: '#E2E8F0', coords: [], sz: nodeSz, half: nodeHalf},
      {color: '#F43F5E', coords: [], sz: nodeSz, half: nodeHalf},
      {color: '#38BDF8', coords: [], sz: nodeSz, half: nodeHalf},
    ];
    for (let i = 0; i < world.resources.length; i++) {
      const r = world.resources[i];
      const rx = r.gx < 0 ? 0 : r.gx >= mw ? mw - 1 : r.gx | 0;
      const ry = r.gy < 0 ? 0 : r.gy >= mh ? mh - 1 : r.gy | 0;
      if (world.fog[ry * mw + rx] === 0) continue;
      const mx = cx + (r.gx - r.gy - halfDiff) * scaleX;
      const my = cy + (r.gx + r.gy - halfSum) * scaleY;
      const bi =
        r.kind === 'tree'
          ? 0
          : r.kind === 'gold'
            ? 1
            : r.kind === 'stone'
              ? 2
              : r.kind === 'berry'
                ? 3
                : 4;
      buckets[bi].coords.push(mx, my);
    }
    for (let bi = 0; bi < buckets.length; bi++) {
      const bk = buckets[bi];
      if (bk.coords.length === 0) continue;
      ctx.fillStyle = bk.color;
      ctx.beginPath();
      for (let j = 0; j < bk.coords.length; j += 2) {
        ctx.rect(bk.coords[j] - bk.half, bk.coords[j + 1] - bk.half, bk.sz, bk.sz);
      }
      ctx.fill();
    }
  }

  // Glowing Peace Treaty Indicator on minimap
  if (isTreatyActive(world)) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    if (world.factions.length === 2) {
      ctx.beginPath();
      ctx.moveTo(cTop.mx, cTop.my);
      ctx.lineTo(cBot.mx, cBot.my);
      ctx.stroke();
    } else {
      for (const hf of world.factions) {
        if (hf.eliminated || !isHostile(world, hf.id, getLocalFactionId(world))) continue;
        const pt = toMini(hf.baseGx, hf.baseGy);
        ctx.beginPath();
        ctx.ellipse(
          pt.mx,
          pt.my,
          Math.max(0, world.treatyZoneRadius * scaleX * 1.15),
          Math.max(0, world.treatyZoneRadius * scaleY * 1.15),
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }

  // Memory hostile buildings tinted with each faction's chosen banner color
  for (const mem of Object.values(world.memoryBuildings)) {
    const pt = toMini(mem.tx + mem.size * 0.5, mem.ty + mem.size * 0.5);
    const mCol = getFactionColors(world, mem.faction);
    ctx.fillStyle = `${mCol.primary}8C`;
    ctx.fillRect(pt.mx - 2.5, pt.my - 2.5, 5, 5);
  }

  // Live Buildings across all 2..6 factions (own + allied always shown; hostile requires live LOS or Monument)
  for (const b of world.buildings) {
    const bx = b.tx + b.size * 0.5;
    const by = b.ty + b.size * 0.5;
    const btx = Math.max(0, Math.min(mw - 1, Math.floor(bx)));
    const bty = Math.max(0, Math.min(mh - 1, Math.floor(by)));
    const fState = world.fog[bty * mw + btx];
    if (
      isHostile(world, b.faction, getLocalFactionId(world)) &&
      fState !== 2 &&
      !(b.type === 'grandMonument' && b.built)
    ) {
      continue;
    }
    if (b.faction === NEUTRAL_FACTION && fState === 0) continue;
    const pt = toMini(bx, by);
    if (b.type === 'tradeBuoy' || b.type === 'overlandWaypost') {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(pt.mx, pt.my - 3.5);
      ctx.lineTo(pt.mx + 3.5, pt.my);
      ctx.lineTo(pt.mx, pt.my + 3.5);
      ctx.lineTo(pt.mx - 3.5, pt.my);
      ctx.closePath();
      ctx.fill();
      continue;
    }
    const isFortOrMil =
      b.type === 'citadel' ||
      b.type === 'stoneSpire' ||
      b.type === 'fortressWall' ||
      b.type === 'fortressGate' ||
      b.type === 'garrisonHall' ||
      b.type === 'fletcherYard' ||
      b.type === 'paddock' ||
      b.type === 'artificerYard';
    const isEconBld =
      b.type === 'keepHall' ||
      b.type === 'cropland' ||
      b.type === 'tradePost' ||
      b.type === 'timberWharf' ||
      b.type === 'granary' ||
      b.type === 'sawmill' ||
      b.type === 'oreDepot' ||
      b.type === 'fishWeir';

    if (filter === 'combat' && !isFortOrMil && b.type !== 'keepHall' && b.type !== 'grandMonument') {
      continue;
    }
    if (filter === 'econ' && !isEconBld && b.type !== 'lorehall') {
      continue;
    }

    const bCol = getFactionColors(world, b.faction);
    ctx.fillStyle =
      filter === 'combat' && (b.type === 'citadel' || b.type === 'stoneSpire')
        ? '#FDE047'
        : filter === 'econ' && b.type === 'cropland'
          ? '#A3E635'
          : bCol.primary;
    const baseSz = b.type === 'grandMonument' ? 7.5 : b.size >= 4 ? 6.2 : b.size >= 3 ? 5 : b.type === 'fishWeir' ? 2.5 : 3.8;
    const sz = filter === 'combat' && (b.type === 'citadel' || b.type === 'stoneSpire') ? baseSz + 1.5 : baseSz;
    ctx.fillStyle = 'rgba(9, 14, 23, 0.85)';
    ctx.fillRect(pt.mx - sz * 0.5 - 0.8, pt.my - sz * 0.5 - 0.8, sz + 1.6, sz + 1.6);
    ctx.fillStyle =
      filter === 'combat' && (b.type === 'citadel' || b.type === 'stoneSpire')
        ? '#FDE047'
        : filter === 'econ' && b.type === 'cropland'
          ? '#A3E635'
          : bCol.primary;
    ctx.fillRect(pt.mx - sz * 0.5, pt.my - sz * 0.5, sz, sz);
    if (b.type === 'grandMonument' && b.built) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(pt.mx - 5, pt.my - 5, 10, 10);
    }
  }

  // Golden Crownstone gold-star markers on the diamond minimap
  for (const cs of world.crownstones) {
    if (cs.garrisonedBuildingId) continue;
    const pt = toMini(cs.gx, cs.gy);
    ctx.fillStyle = '#FDE047';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? 4.4 : 1.9;
      const a = -Math.PI * 0.5 + (k * Math.PI) / 5;
      const sx = pt.mx + Math.cos(a) * r;
      const sy = pt.my + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Live Units across all 2..6 factions (filtered cleanly in Combat & Econ views)
  for (const u of world.units) {
    if (u.dying || u.garrisonedInId) continue;
    if (isHostile(world, u.faction, getLocalFactionId(world)) && !isTileVisibleToPlayer(world, u.gx, u.gy)) continue;
    const isEconUnit =
      u.type === 'settler' ||
      u.type === 'fishingSkiff' ||
      u.type === 'merchantBrig' ||
      u.type === 'merchantWagon';
    if (filter === 'combat' && isEconUnit) continue;
    if (filter === 'econ' && !isEconUnit && u.type !== 'lorekeeper') continue;
    const pt = toMini(u.gx, u.gy);
    const uCol = getFactionColors(world, u.faction);
    const sz = filter === 'combat' ? 4.2 : filter === 'econ' ? 3.6 : 3.2;
    ctx.fillStyle = 'rgba(9, 14, 23, 0.88)';
    ctx.fillRect(pt.mx - sz * 0.5 - 0.8, pt.my - sz * 0.5 - 0.8, sz + 1.6, sz + 1.6);
    ctx.fillStyle =
      filter === 'econ' && u.faction === getLocalFactionId(world)
        ? '#FFFFFF'
        : uCol.primary;
    ctx.fillRect(pt.mx - sz * 0.5, pt.my - sz * 0.5, sz, sz);
  }

  // Crown Guard: Bright Pulsing Gold-Crown Markers for Allied & Visible/Revealed Hostile High Sovereigns
  if (isCrownGuardActive(world)) {
    const pulse = 0.5 + 0.5 * Math.sin(world.elapsedTime * 5.2);
    for (const f of world.factions) {
      if (f.eliminated) continue;
      const loc = getSovereignLocation(world, f.id);
      if (!loc) continue;
      const allied = isAllied(world, f.id, getLocalFactionId(world));
      if (!allied && !(world.spyRevealTimer > 0 || isTileVisibleToPlayer(world, loc.gx, loc.gy))) {
        continue;
      }
      const pt = toMini(loc.gx, loc.gy);
      const fCol = getFactionColors(world, f.id);
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = allied ? 1.6 : 2.0;
      ctx.beginPath();
      ctx.arc(pt.mx, pt.my, Math.max(0, 5 + pulse * (allied ? 3 : 5)), 0, Math.PI * 2);
      ctx.stroke();
      drawCrownEmblem(ctx, pt.mx, pt.my, 0.6, '#FDE047', fCol.dark);
    }
  }

  // Raid alert flare rings
  for (const ping of world.minimapPings) {
    const pt = toMini(ping.gx, ping.gy);
    const t = (ping.timer * 2.5) % 1;
    ctx.strokeStyle = ping.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pt.mx, pt.my, Math.max(0, 3 + t * 14), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Team Map Flares: glowing pulsing concentric rings + diamond crosshair on minimap
  if (world.mapFlares) {
    for (const fl of world.mapFlares) {
      const pt = toMini(fl.gx, fl.gy);
      const lifeNorm = Math.max(0, Math.min(1, fl.timer / Math.max(0.1, fl.maxTimer)));
      const fade = lifeNorm > 0.78 ? Math.max(0, (1 - lifeNorm) / 0.22) : 1;
      const p1 = (fl.timer * 1.7) % 1;
      const p2 = (fl.timer * 1.7 + 0.5) % 1;
      ctx.save();
      for (const p of [p1, p2]) {
        ctx.globalAlpha = fade * (1 - p);
        ctx.strokeStyle = fl.color;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(pt.mx, pt.my, Math.max(0, 2.5 + p * 16), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = fl.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pt.mx, pt.my - 4.2);
      ctx.lineTo(pt.mx + 4.2, pt.my);
      ctx.lineTo(pt.mx, pt.my + 4.2);
      ctx.lineTo(pt.mx - 4.2, pt.my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // White Camera Viewport Rectangle normalized cleanly to mapWidth & mapHeight
  const cam = world.camera;
  const halfW = (mainCanvasW * 0.5) / cam.zoom;
  const halfH = (mainCanvasH * 0.5) / cam.zoom;
  const centerGrid = worldToGrid(cam.x, cam.y);
  const cMini = toMini(centerGrid.gx, centerGrid.gy);
  const viewW = Math.max(4, ((halfW * 2) / (TILE_W * 0.5)) * scaleX);
  const viewH = Math.max(3, ((halfH * 2) / (TILE_H * 0.5)) * scaleY);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cMini.mx - viewW * 0.5, cMini.my - viewH * 0.5, viewW, viewH);

  ctx.restore();

  // Aged Brass Frame hugging the exact map diamond/parallelogram
  ctx.strokeStyle = THEME.brassBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cTop.mx, cTop.my);
  ctx.lineTo(cRight.mx, cRight.my);
  ctx.lineTo(cBot.mx, cBot.my);
  ctx.lineTo(cLeft.mx, cLeft.my);
  ctx.closePath();
  ctx.stroke();
}
