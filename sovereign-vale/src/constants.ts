import {INLINE_ASSETS_MANIFEST, INLINE_BGM_URL} from './generated_assets';
import {SpriteConfig} from './utils/helper';

/**
 * Sovereign Vale — Master Configuration & Data Tables
 */
export const CONFIG = {
  // Preserved template key
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Commander Crest',
    group: 'Visuals',
  },

  // Core game initialization values
  title: {
    value: 'Sovereign Vale',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1600,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 900,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System Constants for the simulation loop
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Thematic elements enforcing the highland aesthetic
  backgroundColor: {
    value: '#0F172A',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#14B8A6',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Cinzel', Georgia, serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Audio defaults
  defaultMusicVolume: {
    value: 0.45,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Tunable RTS Rules (subset exposed in playground_config.json)
  startingFood: {
    value: 200,
    type: 'number',
    label: 'Starting Food',
    group: 'Rules',
  },
  startingWood: {
    value: 200,
    type: 'number',
    label: 'Starting Wood',
    group: 'Rules',
  },
  startingGold: {
    value: 100,
    type: 'number',
    label: 'Starting Gold',
    group: 'Rules',
  },
  startingStone: {
    value: 200,
    type: 'number',
    label: 'Starting Stone',
    group: 'Rules',
  },
  maxPopulation: {
    value: 200,
    type: 'number',
    label: 'Max Population Cap',
    group: 'Rules',
  },
  gatherSpeedMultiplier: {
    value: 1.0,
    type: 'number',
    label: 'Gather Speed Multiplier',
    group: 'Rules',
  },
  gameSpeed: {
    value: 1.0,
    type: 'number',
    label: 'Simulation Speed',
    group: 'Rules',
  },
  aiAggression: {
    value: 1.0,
    type: 'number',
    label: 'Rival AI Pressure',
    group: 'Rules',
  },

  // Camera & Input Controls (constants.ts only)
  cameraPanSpeed: {
    value: 680,
    type: 'number',
    label: 'Camera Pan Speed',
    group: 'CONTROLS',
  },
  cameraZoomMin: {
    value: 0.55,
    type: 'number',
    label: 'Min Camera Zoom',
    group: 'CONTROLS',
  },
  cameraZoomMax: {
    value: 1.75,
    type: 'number',
    label: 'Max Camera Zoom',
    group: 'CONTROLS',
  },
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.5,
    type: 'number',
    label: 'Touch Response Curve',
    group: 'CONTROLS',
  },
  steerRate: {
    value: 12,
    type: 'number',
    label: 'Pan Smooth Rate',
    group: 'CONTROLS',
  },
  steerReturnRate: {
    value: 16,
    type: 'number',
    label: 'Pan Inertia Decay',
    group: 'CONTROLS',
  },
  stickRadiusPx: {
    value: 60,
    type: 'number',
    label: 'Drag Threshold PX',
    group: 'CONTROLS',
  },
  autoAccelerateOnTouch: {
    value: false,
    type: 'boolean',
    label: 'Direct Touch Interaction',
    group: 'CONTROLS',
  },

  // Exact Asset Dimensions & Aspect Ratios derived from read_assets_metadata
  assetKeepHallAspectRatio: {value: 850 / 718, type: 'number', label: 'Keep Hall Ratio', group: 'ASSETS'},
  assetKeepHallWidth: {value: 850, type: 'number', label: 'Keep Hall Width', group: 'ASSETS'},
  assetKeepHallHeight: {value: 718, type: 'number', label: 'Keep Hall Height', group: 'ASSETS'},

  assetCottageAspectRatio: {value: 776 / 904, type: 'number', label: 'Cottage Ratio', group: 'ASSETS'},
  assetCottageWidth: {value: 776, type: 'number', label: 'Cottage Width', group: 'ASSETS'},
  assetCottageHeight: {value: 904, type: 'number', label: 'Cottage Height', group: 'ASSETS'},

  assetGranaryAspectRatio: {value: 624 / 789, type: 'number', label: 'Granary Ratio', group: 'ASSETS'},
  assetGranaryWidth: {value: 624, type: 'number', label: 'Granary Width', group: 'ASSETS'},
  assetGranaryHeight: {value: 789, type: 'number', label: 'Granary Height', group: 'ASSETS'},

  assetSawmillAspectRatio: {value: 949 / 657, type: 'number', label: 'Sawmill Ratio', group: 'ASSETS'},
  assetSawmillWidth: {value: 949, type: 'number', label: 'Sawmill Width', group: 'ASSETS'},
  assetSawmillHeight: {value: 657, type: 'number', label: 'Sawmill Height', group: 'ASSETS'},

  assetOreDepotAspectRatio: {value: 866 / 715, type: 'number', label: 'Ore Depot Ratio', group: 'ASSETS'},
  assetOreDepotWidth: {value: 866, type: 'number', label: 'Ore Depot Width', group: 'ASSETS'},
  assetOreDepotHeight: {value: 715, type: 'number', label: 'Ore Depot Height', group: 'ASSETS'},

  assetGarrisonHallAspectRatio: {value: 926 / 741, type: 'number', label: 'Garrison Hall Ratio', group: 'ASSETS'},
  assetGarrisonHallWidth: {value: 926, type: 'number', label: 'Garrison Hall Width', group: 'ASSETS'},
  assetGarrisonHallHeight: {value: 741, type: 'number', label: 'Garrison Hall Height', group: 'ASSETS'},

  assetFletcherYardAspectRatio: {value: 944 / 780, type: 'number', label: 'Fletcher Yard Ratio', group: 'ASSETS'},
  assetFletcherYardWidth: {value: 944, type: 'number', label: 'Fletcher Yard Width', group: 'ASSETS'},
  assetFletcherYardHeight: {value: 780, type: 'number', label: 'Fletcher Yard Height', group: 'ASSETS'},

  assetPaddockAspectRatio: {value: 940 / 685, type: 'number', label: 'Paddock Ratio', group: 'ASSETS'},
  assetPaddockWidth: {value: 940, type: 'number', label: 'Paddock Width', group: 'ASSETS'},
  assetPaddockHeight: {value: 685, type: 'number', label: 'Paddock Height', group: 'ASSETS'},

  assetForgeworksAspectRatio: {value: 905 / 752, type: 'number', label: 'Forgeworks Ratio', group: 'ASSETS'},
  assetForgeworksWidth: {value: 905, type: 'number', label: 'Forgeworks Width', group: 'ASSETS'},
  assetForgeworksHeight: {value: 752, type: 'number', label: 'Forgeworks Height', group: 'ASSETS'},

  assetTradePostAspectRatio: {value: 840 / 621, type: 'number', label: 'Trade Post Ratio', group: 'ASSETS'},
  assetTradePostWidth: {value: 840, type: 'number', label: 'Trade Post Width', group: 'ASSETS'},
  assetTradePostHeight: {value: 621, type: 'number', label: 'Trade Post Height', group: 'ASSETS'},

  assetStoneSpireAspectRatio: {value: 437 / 875, type: 'number', label: 'Stone Spire Ratio', group: 'ASSETS'},
  assetStoneSpireWidth: {value: 437, type: 'number', label: 'Stone Spire Width', group: 'ASSETS'},
  assetStoneSpireHeight: {value: 875, type: 'number', label: 'Stone Spire Height', group: 'ASSETS'},

  assetCitadelAspectRatio: {value: 880 / 778, type: 'number', label: 'Citadel Ratio', group: 'ASSETS'},
  assetCitadelWidth: {value: 880, type: 'number', label: 'Citadel Width', group: 'ASSETS'},
  assetCitadelHeight: {value: 778, type: 'number', label: 'Citadel Height', group: 'ASSETS'},

  assetArtificerYardAspectRatio: {value: 922 / 730, type: 'number', label: 'Artificer Yard Ratio', group: 'ASSETS'},
  assetArtificerYardWidth: {value: 922, type: 'number', label: 'Artificer Yard Width', group: 'ASSETS'},
  assetArtificerYardHeight: {value: 730, type: 'number', label: 'Artificer Yard Height', group: 'ASSETS'},

  assetLorehallAspectRatio: {value: 909 / 828, type: 'number', label: 'Lorehall Ratio', group: 'ASSETS'},
  assetLorehallWidth: {value: 909, type: 'number', label: 'Lorehall Width', group: 'ASSETS'},
  assetLorehallHeight: {value: 828, type: 'number', label: 'Lorehall Height', group: 'ASSETS'},

  assetAcademyAspectRatio: {value: 966 / 738, type: 'number', label: 'Academy Ratio', group: 'ASSETS'},
  assetAcademyWidth: {value: 966, type: 'number', label: 'Academy Width', group: 'ASSETS'},
  assetAcademyHeight: {value: 738, type: 'number', label: 'Academy Height', group: 'ASSETS'},

  assetOutriderAspectRatio: {value: 869 / 709, type: 'number', label: 'Outrider Ratio', group: 'ASSETS'},
  assetOutriderWidth: {value: 869, type: 'number', label: 'Outrider Width', group: 'ASSETS'},
  assetOutriderHeight: {value: 709, type: 'number', label: 'Outrider Height', group: 'ASSETS'},

  assetHeavyLancerAspectRatio: {value: 907 / 740, type: 'number', label: 'Heavy Lancer Ratio', group: 'ASSETS'},
  assetHeavyLancerWidth: {value: 907, type: 'number', label: 'Heavy Lancer Width', group: 'ASSETS'},
  assetHeavyLancerHeight: {value: 740, type: 'number', label: 'Heavy Lancer Height', group: 'ASSETS'},

  assetSiegeRamAspectRatio: {value: 773 / 612, type: 'number', label: 'Ironclad Ram Ratio', group: 'ASSETS'},
  assetSiegeRamWidth: {value: 773, type: 'number', label: 'Ironclad Ram Width', group: 'ASSETS'},
  assetSiegeRamHeight: {value: 612, type: 'number', label: 'Ironclad Ram Height', group: 'ASSETS'},

  assetSiegeHurlerAspectRatio: {value: 701 / 574, type: 'number', label: 'Stone Hurler Ratio', group: 'ASSETS'},
  assetSiegeHurlerWidth: {value: 701, type: 'number', label: 'Stone Hurler Width', group: 'ASSETS'},
  assetSiegeHurlerHeight: {value: 574, type: 'number', label: 'Stone Hurler Height', group: 'ASSETS'},

  assetSiegeBoltThrowerAspectRatio: {value: 832 / 520, type: 'number', label: 'Bolt Thrower Ratio', group: 'ASSETS'},
  assetSiegeBoltThrowerWidth: {value: 832, type: 'number', label: 'Bolt Thrower Width', group: 'ASSETS'},
  assetSiegeBoltThrowerHeight: {value: 520, type: 'number', label: 'Bolt Thrower Height', group: 'ASSETS'},

  assetCatapultPackedAspectRatio: {value: 858 / 653, type: 'number', label: 'Catapult Packed Ratio', group: 'ASSETS'},
  assetCatapultPackedWidth: {value: 858, type: 'number', label: 'Catapult Packed Width', group: 'ASSETS'},
  assetCatapultPackedHeight: {value: 653, type: 'number', label: 'Catapult Packed Height', group: 'ASSETS'},

  assetCatapultUnpackedAspectRatio: {value: 720 / 859, type: 'number', label: 'Catapult Unpacked Ratio', group: 'ASSETS'},
  assetCatapultUnpackedWidth: {value: 720, type: 'number', label: 'Catapult Unpacked Width', group: 'ASSETS'},
  assetCatapultUnpackedHeight: {value: 859, type: 'number', label: 'Catapult Unpacked Height', group: 'ASSETS'},

  assetTreePineAspectRatio: {value: 495 / 766, type: 'number', label: 'Pine Grove Ratio', group: 'ASSETS'},
  assetTreePineWidth: {value: 495, type: 'number', label: 'Pine Grove Width', group: 'ASSETS'},
  assetTreePineHeight: {value: 766, type: 'number', label: 'Pine Grove Height', group: 'ASSETS'},

  assetTreeOakAspectRatio: {value: 687 / 741, type: 'number', label: 'Temperate Oak Ratio', group: 'ASSETS'},
  assetTreeOakWidth: {value: 687, type: 'number', label: 'Temperate Oak Width', group: 'ASSETS'},
  assetTreeOakHeight: {value: 741, type: 'number', label: 'Temperate Oak Height', group: 'ASSETS'},

  assetTreePalmAspectRatio: {value: 497 / 726, type: 'number', label: 'Coastal Palm Ratio', group: 'ASSETS'},
  assetTreePalmWidth: {value: 497, type: 'number', label: 'Coastal Palm Width', group: 'ASSETS'},
  assetTreePalmHeight: {value: 726, type: 'number', label: 'Coastal Palm Height', group: 'ASSETS'},

  assetShipWarCaravelAspectRatio: {value: 809 / 832, type: 'number', label: 'War Caravel Ratio', group: 'ASSETS'},
  assetShipWarCaravelWidth: {value: 809, type: 'number', label: 'War Caravel Width', group: 'ASSETS'},
  assetShipWarCaravelHeight: {value: 832, type: 'number', label: 'War Caravel Height', group: 'ASSETS'},

  assetBerryThicketAspectRatio: {value: 872 / 592, type: 'number', label: 'Berry Thicket Ratio', group: 'ASSETS'},
  assetBerryThicketWidth: {value: 872, type: 'number', label: 'Berry Thicket Width', group: 'ASSETS'},
  assetBerryThicketHeight: {value: 592, type: 'number', label: 'Berry Thicket Height', group: 'ASSETS'},

  assetGoldSeamAspectRatio: {value: 875 / 560, type: 'number', label: 'Gold Seam Ratio', group: 'ASSETS'},
  assetGoldSeamWidth: {value: 875, type: 'number', label: 'Gold Seam Width', group: 'ASSETS'},
  assetGoldSeamHeight: {value: 560, type: 'number', label: 'Gold Seam Height', group: 'ASSETS'},

  assetStoneQuarryAspectRatio: {value: 765 / 404, type: 'number', label: 'Stone Quarry Ratio', group: 'ASSETS'},
  assetStoneQuarryWidth: {value: 765, type: 'number', label: 'Stone Quarry Width', group: 'ASSETS'},
  assetStoneQuarryHeight: {value: 404, type: 'number', label: 'Stone Quarry Height', group: 'ASSETS'},

  assetSteppeHorsebowAspectRatio: {value: 639 / 692, type: 'number', label: 'Steppe Horsebow Ratio', group: 'ASSETS'},
  assetSteppeHorsebowWidth: {value: 639, type: 'number', label: 'Steppe Horsebow Width', group: 'ASSETS'},
  assetSteppeHorsebowHeight: {value: 692, type: 'number', label: 'Steppe Horsebow Height', group: 'ASSETS'},

  assetImperialCuirassierAspectRatio: {value: 851 / 712, type: 'number', label: 'Imperial Cuirassier Ratio', group: 'ASSETS'},
  assetImperialCuirassierWidth: {value: 851, type: 'number', label: 'Imperial Cuirassier Width', group: 'ASSETS'},
  assetImperialCuirassierHeight: {value: 712, type: 'number', label: 'Imperial Cuirassier Height', group: 'ASSETS'},

  assetWarTuskerAspectRatio: {value: 792 / 752, type: 'number', label: 'War Tusker Ratio', group: 'ASSETS'},
  assetWarTuskerWidth: {value: 792, type: 'number', label: 'War Tusker Width', group: 'ASSETS'},
  assetWarTuskerHeight: {value: 752, type: 'number', label: 'War Tusker Height', group: 'ASSETS'},

  assetDromedaryRiderAspectRatio: {value: 790 / 869, type: 'number', label: 'Dromedary Rider Ratio', group: 'ASSETS'},
  assetDromedaryRiderWidth: {value: 790, type: 'number', label: 'Dromedary Rider Width', group: 'ASSETS'},
  assetDromedaryRiderHeight: {value: 869, type: 'number', label: 'Dromedary Rider Height', group: 'ASSETS'},

  assetFieldBombardAspectRatio: {value: 925 / 514, type: 'number', label: 'Field Bombard Ratio', group: 'ASSETS'},
  assetFieldBombardWidth: {value: 925, type: 'number', label: 'Field Bombard Width', group: 'ASSETS'},
  assetFieldBombardHeight: {value: 514, type: 'number', label: 'Field Bombard Height', group: 'ASSETS'},

  assetGrandMonumentAspectRatio: {value: 644 / 955, type: 'number', label: 'Grand Monument Ratio', group: 'ASSETS'},
  assetGrandMonumentWidth: {value: 644, type: 'number', label: 'Grand Monument Width', group: 'ASSETS'},
  assetGrandMonumentHeight: {value: 955, type: 'number', label: 'Grand Monument Height', group: 'ASSETS'},

  assetTimberWharfAspectRatio: {value: 873 / 713, type: 'number', label: 'Timber Wharf Ratio', group: 'ASSETS'},
  assetTimberWharfWidth: {value: 873, type: 'number', label: 'Timber Wharf Width', group: 'ASSETS'},
  assetTimberWharfHeight: {value: 713, type: 'number', label: 'Timber Wharf Height', group: 'ASSETS'},

  assetMatchlockMarksmanAspectRatio: {value: 539 / 667, type: 'number', label: 'Matchlock Marksman Ratio', group: 'ASSETS'},
  assetMatchlockMarksmanWidth: {value: 539, type: 'number', label: 'Matchlock Marksman Width', group: 'ASSETS'},
  assetMatchlockMarksmanHeight: {value: 667, type: 'number', label: 'Matchlock Marksman Height', group: 'ASSETS'},

  // 16 New Regional Dynasty Painted Buildings (exact read_assets_metadata dimensions)
  assetKeepMediterraneanAspectRatio: {value: 894 / 748, type: 'number', label: 'Mediterranean Keep Ratio', group: 'ASSETS'},
  assetKeepEastAsianAspectRatio: {value: 908 / 822, type: 'number', label: 'East Asian Keep Ratio', group: 'ASSETS'},
  assetKeepSouthAsianAspectRatio: {value: 920 / 857, type: 'number', label: 'South Asian Keep Ratio', group: 'ASSETS'},
  assetKeepMesoamericanAspectRatio: {value: 987 / 769, type: 'number', label: 'Mesoamerican Keep Ratio', group: 'ASSETS'},

  assetCitadelMediterraneanAspectRatio: {value: 970 / 687, type: 'number', label: 'Mediterranean Citadel Ratio', group: 'ASSETS'},
  assetCitadelEastAsianAspectRatio: {value: 815 / 901, type: 'number', label: 'East Asian Citadel Ratio', group: 'ASSETS'},
  assetCitadelSouthAsianAspectRatio: {value: 920 / 857, type: 'number', label: 'South Asian Citadel Ratio', group: 'ASSETS'},
  assetCitadelMesoamericanAspectRatio: {value: 957 / 858, type: 'number', label: 'Mesoamerican Citadel Ratio', group: 'ASSETS'},

  assetCottageMediterraneanAspectRatio: {value: 546 / 594, type: 'number', label: 'Mediterranean Cottage Ratio', group: 'ASSETS'},
  assetCottageEastAsianAspectRatio: {value: 841 / 761, type: 'number', label: 'East Asian Cottage Ratio', group: 'ASSETS'},
  assetCottageSouthAsianAspectRatio: {value: 917 / 905, type: 'number', label: 'South Asian Cottage Ratio', group: 'ASSETS'},
  assetCottageMesoamericanAspectRatio: {value: 935 / 772, type: 'number', label: 'Mesoamerican Cottage Ratio', group: 'ASSETS'},

  assetBarracksMediterraneanAspectRatio: {value: 998 / 810, type: 'number', label: 'Mediterranean Barracks Ratio', group: 'ASSETS'},
  assetBarracksEastAsianAspectRatio: {value: 952 / 736, type: 'number', label: 'East Asian Barracks Ratio', group: 'ASSETS'},
  assetBarracksSouthAsianAspectRatio: {value: 930 / 673, type: 'number', label: 'South Asian Barracks Ratio', group: 'ASSETS'},
  assetBarracksMesoamericanAspectRatio: {value: 961 / 776, type: 'number', label: 'Mesoamerican Barracks Ratio', group: 'ASSETS'},

  // 5 New Painted Unit Classes (exact read_assets_metadata dimensions)
  assetRoyalGuardAspectRatio: {value: 779 / 972, type: 'number', label: 'Royal Guard Ratio', group: 'ASSETS'},
  assetCrossbowmanAspectRatio: {value: 603 / 754, type: 'number', label: 'Crossbowman Ratio', group: 'ASSETS'},
  assetPolearmMasterAspectRatio: {value: 422 / 906, type: 'number', label: 'Polearm Master Ratio', group: 'ASSETS'},
  assetObsidianWardenAspectRatio: {value: 551 / 867, type: 'number', label: 'Obsidian Warden Ratio', group: 'ASSETS'},
  assetPowderSapperAspectRatio: {value: 562 / 716, type: 'number', label: 'Powder Sapper Ratio', group: 'ASSETS'},

  assetSpriteFrameAspectRatio: {value: 1.0, type: 'number', label: 'Animated Unit Frame Ratio', group: 'ASSETS'},
  assetSpriteFrameWidth: {value: 512, type: 'number', label: 'Animated Unit Frame Width', group: 'ASSETS'},
  assetSpriteFrameHeight: {value: 512, type: 'number', label: 'Animated Unit Frame Height', group: 'ASSETS'},
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// ============================================================================
// VISUAL THEME & HIGHLAND PALETTE
// ============================================================================
export const THEME = {
  terrainBase: '#5B7A4A',
  terrainMid: '#6E8C54',
  terrainHigh: '#849B62',
  terrainDirt: '#7A6F52',
  terrainRidge: '#8E996B',
  veridiaPrimary: '#14B8A6',
  veridiaLight: '#5EEAD4',
  veridiaDark: '#0F766E',
  veridiaSilver: '#E2E8F0',
  pyrePrimary: '#EA580C',
  pyreLight: '#FB923C',
  pyreDark: '#9A3412',
  pyreBronze: '#D97706',
  slateBg: '#1A140E',
  slatePanel: '#241C14',
  slateElevated: '#2E2318',
  brassBorder: '#B48A3E',
  brassBright: '#EAB308',
  brassMuted: '#785D2A',
  ivoryText: '#F5E6C8',
  mutedText: '#B8A689',
  fogUnexplored: '#100D0A',
  fogDimmed: 'rgba(16, 13, 10, 0.56)',
  fontDisplay: "'Cinzel', Georgia, serif",
  fontBody: "'Inter', system-ui, sans-serif",
} as const;

export const BGM_URL = INLINE_BGM_URL || 'assets/audio/bgm_highland_skirmish.mp3';

export const TILE_W = 64;
export const TILE_H = 32;
export const ELEVATION_STEP_PX = 10;

export const MAP_SIZE_MIN = 64;
export const MAP_SIZE_MAX = 400;
export const MAP_SIZE_STEP = 16;

export type MapSizePresetId =
  | 'compact'
  | 'small'
  | 'medium'
  | 'standard'
  | 'large'
  | 'giant'
  | 'colossal'
  | 'custom';

export interface MapSizePresetDef {
  id: MapSizePresetId;
  name: string;
  width: number;
  height: number;
  tag: string;
}

export const MAP_SIZE_PRESET_ORDER: MapSizePresetId[] = [
  'compact',
  'small',
  'medium',
  'standard',
  'large',
  'giant',
  'colossal',
  'custom',
];

export const MAP_SIZE_PRESETS: Record<MapSizePresetId, MapSizePresetDef> = {
  compact: {id: 'compact', name: 'Compact', width: 80, height: 80, tag: '80×80'},
  small: {id: 'small', name: 'Small', width: 100, height: 100, tag: '100×100'},
  medium: {id: 'medium', name: 'Medium', width: 128, height: 128, tag: '128×128'},
  standard: {id: 'standard', name: 'Standard', width: 160, height: 160, tag: '160×160'},
  large: {id: 'large', name: 'Large', width: 200, height: 200, tag: '200×200'},
  giant: {id: 'giant', name: 'Giant', width: 240, height: 240, tag: '240×240'},
  colossal: {id: 'colossal', name: 'Colossal', width: 320, height: 320, tag: '320×320'},
  custom: {id: 'custom', name: 'Custom', width: 160, height: 160, tag: 'Custom'},
};

export function clampCustomMapDim(val: number): number {
  const safe = Number.isFinite(val) ? val : 160;
  const snapped = Math.round(safe / MAP_SIZE_STEP) * MAP_SIZE_STEP;
  return Math.max(MAP_SIZE_MIN, Math.min(MAP_SIZE_MAX, snapped));
}

export function resolveMapDimensions(settings: {
  mapSizePreset?: MapSizePresetId;
  customMapWidth?: number;
  customMapHeight?: number;
  mapWidth?: number;
  mapHeight?: number;
}): {mapWidth: number; mapHeight: number} {
  const preset = settings.mapSizePreset ?? 'standard';
  if (preset === 'custom') {
    const w = clampCustomMapDim(settings.customMapWidth ?? settings.mapWidth ?? 160);
    const h = clampCustomMapDim(settings.customMapHeight ?? settings.mapHeight ?? 160);
    return {mapWidth: w, mapHeight: h};
  }
  const def = MAP_SIZE_PRESETS[preset] ?? MAP_SIZE_PRESETS.standard;
  return {mapWidth: def.width, mapHeight: def.height};
}

export function getDynamicMinZoom(mapWidth: number, mapHeight: number): number {
  const maxDim = Math.max(mapWidth, mapHeight);
  const baseMin = getConfig('cameraZoomMin') as number;
  if (maxDim >= 320) return Math.min(baseMin, 0.24);
  if (maxDim >= 240) return Math.min(baseMin, 0.3);
  if (maxDim >= 200) return Math.min(baseMin, 0.36);
  if (maxDim >= 160) return Math.min(baseMin, 0.42);
  if (maxDim >= 128) return Math.min(baseMin, 0.48);
  return baseMin;
}

export const POP_CAP_OPTIONS = [50, 75, 100, 150, 200, 300] as const;
export type PopCapOption = (typeof POP_CAP_OPTIONS)[number];

export type RevealMapMode = 'normal' | 'explored' | 'all_visible';

export type StartingResourcesPreset =
  | 'standard'
  | 'medium'
  | 'high'
  | 'total_war'
  | 'infinite';

export const STARTING_RESOURCES_DEFS: Record<
  StartingResourcesPreset,
  {name: string; summary: string; food: number; wood: number; gold: number; stone: number}
> = {
  standard: {name: 'Standard', summary: '200F / 200W / 100G / 200S', food: 200, wood: 200, gold: 100, stone: 200},
  medium: {name: 'Medium', summary: '500F / 500W / 250G / 250S', food: 500, wood: 500, gold: 250, stone: 250},
  high: {name: 'High', summary: '1000F / 1000W / 700G / 500S', food: 1000, wood: 1000, gold: 700, stone: 500},
  total_war: {name: 'Total War', summary: '20kF / 20kW / 10kG / 5kS', food: 20000, wood: 20000, gold: 10000, stone: 5000},
  infinite: {name: 'Infinite', summary: '99,999 Non-Depleting', food: 99999, wood: 99999, gold: 99999, stone: 99999},
};

export type StartingEraOption = 0 | 1 | 2 | 3 | 'max_sovereign';

export const GAME_SPEED_OPTIONS = [1.0, 1.5, 2.0] as const;
export type GameSpeedPreset = (typeof GAME_SPEED_OPTIONS)[number];

export const GAME_SPEED_LABELS: Record<GameSpeedPreset, string> = {
  1.0: '1.0x Normal',
  1.5: '1.5x Fast',
  2.0: '2.0x Very Fast',
};

export type VictoryConditionId =
  | 'conquest'
  | 'standard'
  | 'time_limit'
  | 'crown_guard';

export const VICTORY_DEFS: Record<
  VictoryConditionId,
  {id: VictoryConditionId; name: string; shortName: string; description: string}
> = {
  conquest: {
    id: 'conquest',
    name: 'Conquest',
    shortName: 'Conquest',
    description: 'Destroy all rival units and buildings to claim total dominance.',
  },
  standard: {
    id: 'standard',
    name: 'Standard',
    shortName: 'Standard',
    description:
      'Win by Conquest, holding all 5 Golden Crownstones for 200s, or defending a completed Grand Monument for 200s.',
  },
  time_limit: {
    id: 'time_limit',
    name: 'Time Limit',
    shortName: 'Time Limit',
    description:
      'Battle until the match countdown hits 0:00 — highest combined Military + Economy + Tech score wins!',
  },
  crown_guard: {
    id: 'crown_guard',
    name: 'Crown Guard',
    shortName: 'Crown Guard',
    description:
      'Protect your High Sovereign inside strongholds and eliminate the rival monarch to win!',
  },
};

export const TIME_LIMIT_OPTIONS = [10, 20, 30] as const;
export type TimeLimitMinutes = (typeof TIME_LIMIT_OPTIONS)[number];

export const TREATY_OPTIONS = [0, 5, 10, 15] as const;
export type TreatyMinutes = (typeof TREATY_OPTIONS)[number];

export type TeamColorId =
  | 'teal'
  | 'amber'
  | 'cobalt'
  | 'emerald'
  | 'crimson'
  | 'gold'
  | 'amethyst';

export interface TeamColorDef {
  id: TeamColorId;
  name: string;
  primary: string;
  light: string;
  dark: string;
  hueShift: number;
}

export const TEAM_COLOR_DEFS: Record<TeamColorId, TeamColorDef> = {
  teal: {id: 'teal', name: 'Teal', primary: '#14B8A6', light: '#5EEAD4', dark: '#0F766E', hueShift: 0},
  amber: {id: 'amber', name: 'Amber', primary: '#EA580C', light: '#FB923C', dark: '#9A3412', hueShift: -150},
  cobalt: {id: 'cobalt', name: 'Cobalt', primary: '#2563EB', light: '#93C5FD', dark: '#1D4ED8', hueShift: 42},
  emerald: {id: 'emerald', name: 'Emerald', primary: '#16A34A', light: '#86EFAC', dark: '#15803D', hueShift: -46},
  crimson: {id: 'crimson', name: 'Crimson', primary: '#DC2626', light: '#FCA5A5', dark: '#991B1B', hueShift: -170},
  gold: {id: 'gold', name: 'Gold', primary: '#EAB308', light: '#FEF08A', dark: '#A16207', hueShift: -128},
  amethyst: {id: 'amethyst', name: 'Amethyst', primary: '#9333EA', light: '#D8B4FE', dark: '#6B21A8', hueShift: 108},
};

export const BANNER_COLOR_ORDER: TeamColorId[] = [
  'teal',
  'amber',
  'cobalt',
  'emerald',
  'crimson',
  'gold',
  'amethyst',
];

export type TeamId = 1 | 2 | 3 | 4 | 'FFA';

export const TEAM_OPTIONS: TeamId[] = [1, 2, 3, 4, 'FFA'];

export type SlotDifficulty = 'easy' | 'moderate' | 'hard';

export interface LobbySlot {
  id: number;
  isHuman: boolean;
  playerName?: string;
  peerId?: string;
  isReady?: boolean;
  house: HouseId;
  team: TeamId;
  color: TeamColorId;
  difficulty: SlotDifficulty;
}

export type FormatPresetId = '1v1' | '2v2' | '3v3' | '4p_ffa' | '6p_ffa';

export const FORMAT_PRESETS: Array<{id: FormatPresetId; label: string}> = [
  {id: '1v1', label: '1v1'},
  {id: '2v2', label: '2v2'},
  {id: '3v3', label: '3v3'},
  {id: '4p_ffa', label: '4P FFA'},
  {id: '6p_ffa', label: '6P FFA'},
];

const DEFAULT_HOUSE_CYCLE: HouseId[] = [
  'veridia',
  'aurelia',
  'windsteppe',
  'surajgarh',
  'soltlan',
  'ironcrest',
];

export function createSlotsForPreset(
  preset: FormatPresetId,
  prevSlots?: LobbySlot[],
): LobbySlot[] {
  const teamsByPreset: Record<FormatPresetId, TeamId[]> = {
    '1v1': [1, 2],
    '2v2': [1, 1, 2, 2],
    '3v3': [1, 1, 1, 2, 2, 2],
    '4p_ffa': ['FFA', 'FFA', 'FFA', 'FFA'],
    '6p_ffa': ['FFA', 'FFA', 'FFA', 'FFA', 'FFA', 'FFA'],
  };
  // High-contrast default team palettes: Allies get Teal/Emerald/Cobalt, Enemies get Amber/Crimson/Amethyst/Gold!
  const colorsByPreset: Record<FormatPresetId, TeamColorId[]> = {
    '1v1': ['teal', 'amber'],
    '2v2': ['teal', 'emerald', 'amber', 'crimson'],
    '3v3': ['teal', 'emerald', 'cobalt', 'amber', 'crimson', 'amethyst'],
    '4p_ffa': ['teal', 'amber', 'cobalt', 'crimson'],
    '6p_ffa': ['teal', 'amber', 'cobalt', 'crimson', 'gold', 'amethyst'],
  };
  const teams = teamsByPreset[preset];
  const presetColors = colorsByPreset[preset];
  const baseDiff: SlotDifficulty =
    prevSlots?.find((s) => !s.isHuman)?.difficulty ?? 'moderate';
  const usedColors = new Set<TeamColorId>();
  const slots: LobbySlot[] = [];

  for (let i = 0; i < teams.length; i++) {
    const prev = prevSlots?.[i];
    const desired = presetColors[i];
    const color: TeamColorId =
      desired && !usedColors.has(desired)
        ? desired
        : BANNER_COLOR_ORDER.find((c) => !usedColors.has(c)) ??
          BANNER_COLOR_ORDER[i % BANNER_COLOR_ORDER.length];
    usedColors.add(color);
    slots.push({
      id: i,
      isHuman: i === 0,
      house: prev?.house ?? DEFAULT_HOUSE_CYCLE[i % DEFAULT_HOUSE_CYCLE.length],
      team: teams[i],
      color,
      difficulty: prev?.difficulty ?? baseDiff,
    });
  }
  return slots;
}

export function getTeamBadgeLabel(team: TeamId): string {
  return team === 'FFA' ? 'FFA' : `T${team}`;
}

export interface MatchFormatInfo {
  isValid: boolean;
  invalidReason?: string;
  formatLabel: string;
  modeLabel: string;
  playButtonLabel: string;
}

export function computeMatchFormatInfo(
  slots: LobbySlot[],
  gameMode: GameModeId,
): MatchFormatInfo {
  const modeLabel =
    gameMode === 'total_war'
      ? 'Total War'
      : gameMode === 'crown_guard'
        ? 'Crown Guard'
        : 'Standard';

  if (slots.length < 2) {
    return {
      isValid: false,
      invalidReason: 'Need at least 2 factions',
      formatLabel: '1v1',
      modeLabel,
      playButtonLabel: `Play ${modeLabel} (1v1)`,
    };
  }

  const counts = new Map<string, number>();
  let soloIdx = 0;
  for (const s of slots) {
    const key = s.team === 'FFA' ? `ffa_${soloIdx++}` : `team_${s.team}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  if (counts.size < 2) {
    return {
      isValid: false,
      invalidReason: 'Assign at least 2 opposing teams',
      formatLabel: `${slots.length}v0`,
      modeLabel,
      playButtonLabel: `Play ${modeLabel}`,
    };
  }

  const allFfa = slots.every((s) => s.team === 'FFA');
  const allSoloGroups = Array.from(counts.values()).every((c) => c === 1);

  let formatLabel: string;
  if (allFfa || (slots.length > 2 && allSoloGroups)) {
    formatLabel = `${slots.length}P FFA`;
  } else {
    const playerKey = slots[0].team === 'FFA' ? 'ffa_0' : `team_${slots[0].team}`;
    const playerCount = counts.get(playerKey) ?? 1;
    const otherCounts: number[] = [];
    for (const [k, c] of counts.entries()) {
      if (k !== playerKey) otherCounts.push(c);
    }
    otherCounts.sort((a, b) => b - a);
    formatLabel = [playerCount, ...otherCounts].join('v');
  }

  return {
    isValid: true,
    formatLabel,
    modeLabel,
    playButtonLabel: `Play ${modeLabel} (${formatLabel})`,
  };
}

export type HealthBarMode = 'always' | 'damaged' | 'selected';

export interface MatchSettings {
  gameMode: GameModeId;
  mapType: MapTypeId;
  mapSizePreset: MapSizePresetId;
  mapWidth: number;
  mapHeight: number;
  customMapWidth: number;
  customMapHeight: number;
  revealMode: RevealMapMode;
  startingResources: StartingResourcesPreset;
  startingEra: StartingEraOption;
  endingEraCap: EraIndex;
  popCap: PopCapOption;
  gameSpeed: GameSpeedPreset;
  victoryCondition: VictoryConditionId;
  timeLimitMinutes: TimeLimitMinutes;
  treatyMinutes: TreatyMinutes;
  allTechs: boolean;
  turboMode: boolean;
  slots: LobbySlot[];
  playerColor: TeamColorId;
  aiColor: TeamColorId;
  lockTeams: boolean;
  allowCheats: boolean;
}

export const DEFAULT_MATCH_SETTINGS: MatchSettings = {
  gameMode: 'standard_skirmish',
  mapType: 'highland_steppe',
  mapSizePreset: 'standard',
  mapWidth: 160,
  mapHeight: 160,
  customMapWidth: 160,
  customMapHeight: 160,
  revealMode: 'normal',
  startingResources: 'standard',
  startingEra: 0,
  endingEraCap: 3,
  popCap: 200,
  gameSpeed: 1.0,
  victoryCondition: 'standard',
  timeLimitMinutes: 20,
  treatyMinutes: 0,
  allTechs: false,
  turboMode: false,
  slots: createSlotsForPreset('1v1'),
  playerColor: 'teal',
  aiColor: 'amber',
  lockTeams: true,
  allowCheats: false,
};

// ============================================================================
// 3 SELECTABLE GAME MODES
// ============================================================================
export type GameModeId = 'standard_skirmish' | 'total_war' | 'crown_guard';

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortName: string;
  tag: string;
  description: string;
}

export const GAME_MODE_ORDER: GameModeId[] = [
  'standard_skirmish',
  'total_war',
  'crown_guard',
];

export const GAME_MODE_DEFS: Record<GameModeId, GameModeDef> = {
  standard_skirmish: {
    id: 'standard_skirmish',
    name: 'Standard Skirmish',
    shortName: 'Skirmish',
    tag: 'Classic',
    description:
      'Settlement Era start (1 Keep Hall, 3 Settlers, 1 Outrider). Win by Conquest or holding all 5 Golden Crownstones for 200s.',
  },
  total_war: {
    id: 'total_war',
    name: 'Total War',
    shortName: 'Total War',
    tag: 'Sovereign',
    description:
      'Sovereign Era start with ALL technologies & unit evolutions researched, 20k Food/Wood, 10k Gold, 5k Stone, 200 Pop & 3x build speed!',
  },
  crown_guard: {
    id: 'crown_guard',
    name: 'Crown Guard',
    shortName: 'Crown Guard',
    tag: 'High Sovereign',
    description:
      'Start with Keep Hall, Citadel, 10 Settlers, 4 Cottages & your High Sovereign. Defeat the rival High Sovereign to claim victory!',
  },
};

// ============================================================================
// MODULAR 6-TILE TERRAIN & PASSABILITY MATRIX
// ============================================================================
export type TerrainTypeId =
  | 'grass'
  | 'sand'
  | 'forest'
  | 'shallows'
  | 'coastal_water'
  | 'deep_water';

export type MovementDomain = 'land' | 'naval' | 'amphibious';

export const TERRAIN_CODE: Record<TerrainTypeId, number> = {
  grass: 0,
  sand: 1,
  forest: 2,
  shallows: 3,
  coastal_water: 4,
  deep_water: 5,
};

export const TERRAIN_BY_CODE: TerrainTypeId[] = [
  'grass',
  'sand',
  'forest',
  'shallows',
  'coastal_water',
  'deep_water',
];

export interface TerrainDef {
  id: TerrainTypeId;
  code: number;
  name: string;
  baseColor: string;
  altColor: string;
  minimapColor: string;
  fogMinimapColor: string;
  passableBy: Record<MovementDomain, boolean>;
  buildableLand: boolean;
  buildableShore: boolean;
  isWater: boolean;
  speedMult: number;
}

export const TERRAIN_DEFS: Record<TerrainTypeId, TerrainDef> = {
  grass: {
    id: 'grass',
    code: 0,
    name: 'Highland Grass',
    baseColor: '#5B7A4A',
    altColor: '#6E8C54',
    minimapColor: '#5B7A4A',
    fogMinimapColor: '#2D3A2A',
    passableBy: {land: true, naval: false, amphibious: true},
    buildableLand: true,
    buildableShore: false,
    isWater: false,
    speedMult: 1.0,
  },
  sand: {
    id: 'sand',
    code: 1,
    name: 'Warm Shoreline Sand',
    baseColor: '#C5AF7C',
    altColor: '#B89F6B',
    minimapColor: '#C9B482',
    fogMinimapColor: '#5A503B',
    passableBy: {land: true, naval: false, amphibious: true},
    buildableLand: true,
    buildableShore: true,
    isWater: false,
    speedMult: 0.96,
  },
  forest: {
    id: 'forest',
    code: 2,
    name: 'Woodland Floor',
    baseColor: '#435F38',
    altColor: '#3A5330',
    minimapColor: '#3B5934',
    fogMinimapColor: '#1E2E1D',
    passableBy: {land: true, naval: false, amphibious: true},
    buildableLand: true,
    buildableShore: false,
    isWater: false,
    speedMult: 0.94,
  },
  shallows: {
    id: 'shallows',
    code: 3,
    name: 'Passable Shallows',
    baseColor: '#4BA6A0',
    altColor: '#57B6AE',
    minimapColor: '#4AA8A6',
    fogMinimapColor: '#234C4D',
    passableBy: {land: true, naval: true, amphibious: true},
    buildableLand: false,
    buildableShore: true,
    isWater: true,
    speedMult: 0.88,
  },
  coastal_water: {
    id: 'coastal_water',
    code: 4,
    name: 'Coastal Water',
    baseColor: '#216A8D',
    altColor: '#29799E',
    minimapColor: '#236B8E',
    fogMinimapColor: '#123244',
    passableBy: {land: false, naval: true, amphibious: true},
    buildableLand: false,
    buildableShore: true,
    isWater: true,
    speedMult: 1.0,
  },
  deep_water: {
    id: 'deep_water',
    code: 5,
    name: 'Deep Water',
    baseColor: '#133C64',
    altColor: '#174674',
    minimapColor: '#153E66',
    fogMinimapColor: '#0C2136',
    passableBy: {land: false, naval: true, amphibious: true},
    buildableLand: false,
    buildableShore: false,
    isWater: true,
    speedMult: 1.05,
  },
};

// ============================================================================
// 6 SELECTABLE SYMMETRICAL 1V1 MAPS
// ============================================================================
export type MapTypeId =
  | 'highland_steppe'
  | 'deepwood_pass'
  | 'walled_courtyard'
  | 'inland_sound'
  | 'twin_fords'
  | 'archipelago_isles';

export interface MapDef {
  id: MapTypeId;
  name: string;
  shortName: string;
  tag: string;
  hasWater: boolean;
  requiresTransport: boolean;
  description: string;
}

export const MAP_ORDER: MapTypeId[] = [
  'highland_steppe',
  'deepwood_pass',
  'walled_courtyard',
  'inland_sound',
  'twin_fords',
  'archipelago_isles',
];

export const MAP_DEFS: Record<MapTypeId, MapDef> = {
  highland_steppe: {
    id: 'highland_steppe',
    name: 'Highland Steppe',
    shortName: 'Steppe',
    tag: 'Open Land',
    hasWater: false,
    requiresTransport: false,
    description:
      'Open sunlit grasslands, scattered woodlines, central highland ridge, wild herds, and contested mineral seams.',
  },
  deepwood_pass: {
    id: 'deepwood_pass',
    name: 'Deepwood Pass',
    shortName: 'Deepwood',
    tag: 'Chokepoints',
    hasWater: false,
    requiresTransport: false,
    description:
      'Dense impassable pine woods split by three narrow cleared passes and hidden central gold clearings.',
  },
  walled_courtyard: {
    id: 'walled_courtyard',
    name: 'Walled Courtyard',
    shortName: 'Courtyard',
    tag: 'Fortified',
    hasWater: false,
    requiresTransport: false,
    description:
      'Both realms begin enclosed inside Fortress Walls and Gates with rich gold and stone vaults in the open center.',
  },
  inland_sound: {
    id: 'inland_sound',
    name: 'Inland Sound',
    shortName: 'Sound',
    tag: 'Hybrid Sea',
    hasWater: true,
    requiresTransport: false,
    description:
      'Wide land corridor along the northern flank bordering a vast central bay teeming with Shore & Deep Sea Fish.',
  },
  twin_fords: {
    id: 'twin_fords',
    name: 'Twin Fords',
    shortName: 'Twin Fords',
    tag: 'River Crossings',
    hasWater: true,
    requiresTransport: false,
    description:
      'Two landmasses parted by navigable rivers linked by three narrow Passable Shallows and treasure river islands.',
  },
  archipelago_isles: {
    id: 'archipelago_isles',
    name: 'Archipelago Isles',
    shortName: 'Isles',
    tag: 'Naval Invasion',
    hasWater: true,
    requiresTransport: true,
    description:
      'Separate island strongholds surrounded by Deep Water and neutral gold isles — build Timber Wharfs & Transport Barges.',
  },
};

export const RAW_ASSETS_MANIFEST: Record<string, string> = {
  building_keep_hall: 'assets/images/building_keep_hall.png',
  building_keep_mediterranean: 'assets/images/building_keep_mediterranean.png',
  building_keep_east_asian: 'assets/images/building_keep_east_asian.png',
  building_keep_south_asian: 'assets/images/building_keep_south_asian.png',
  building_keep_mesoamerican: 'assets/images/building_keep_mesoamerican.png',
  building_cottage: 'assets/images/building_cottage.png',
  building_cottage_mediterranean: 'assets/images/building_cottage_mediterranean.png',
  building_cottage_east_asian: 'assets/images/building_cottage_east_asian.png',
  building_cottage_south_asian: 'assets/images/building_cottage_south_asian.png',
  building_cottage_mesoamerican: 'assets/images/building_cottage_mesoamerican.png',
  building_granary: 'assets/images/building_granary.png',
  building_sawmill: 'assets/images/building_sawmill.png',
  building_ore_depot: 'assets/images/building_ore_depot.png',
  building_garrison_hall: 'assets/images/building_garrison_hall.png',
  building_barracks_mediterranean: 'assets/images/building_barracks_mediterranean.png',
  building_barracks_east_asian: 'assets/images/building_barracks_east_asian.png',
  building_barracks_south_asian: 'assets/images/building_barracks_south_asian.png',
  building_barracks_mesoamerican: 'assets/images/building_barracks_mesoamerican.png',
  building_fletcher_yard: 'assets/images/building_fletcher_yard.png',
  building_paddock: 'assets/images/building_paddock.png',
  building_forgeworks: 'assets/images/building_forgeworks.png',
  building_trade_post: 'assets/images/building_trade_post.png',
  building_stone_spire: 'assets/images/building_stone_spire.png',
  building_citadel: 'assets/images/building_citadel.png',
  building_citadel_mediterranean: 'assets/images/building_citadel_mediterranean.png',
  building_citadel_east_asian: 'assets/images/building_citadel_east_asian.png',
  building_citadel_south_asian: 'assets/images/building_citadel_south_asian.png',
  building_citadel_mesoamerican: 'assets/images/building_citadel_mesoamerican.png',
  building_artificer_yard: 'assets/images/building_artificer_yard.png',
  building_lorehall: 'assets/images/building_lorehall.png',
  building_academy: 'assets/images/building_academy.png',
  building_timber_wharf: 'assets/images/building_timber_wharf.png',
  building_grand_monument: 'assets/images/building_grand_monument.png',
  cavalry_outrider: 'assets/images/cavalry_outrider.png',
  cavalry_heavy_lancer: 'assets/images/cavalry_knight.png',
  unit_royal_guard: 'assets/images/unit_royal_guard.png',
  unit_crossbowman: 'assets/images/unit_crossbowman.png',
  unit_polearm_master: 'assets/images/unit_polearm_master.png',
  unit_obsidian_warden: 'assets/images/unit_obsidian_warden.png',
  unit_powder_sapper: 'assets/images/unit_powder_sapper.png',
  siege_ram: 'assets/images/siege_ram.png',
  siege_hurler: 'assets/images/siege_hurler.png',
  siege_bolt_thrower: 'assets/images/siege_bolt_thrower.png',
  siege_catapult_packed: 'assets/images/siege_catapult_packed.png',
  siege_catapult_unpacked: 'assets/images/siege_catapult_unpacked.png',
  resource_tree_pine: 'assets/images/resource_tree_pine.png',
  resource_tree_oak: 'assets/images/resource_tree_oak.png',
  resource_tree_palm: 'assets/images/resource_tree_palm.png',
  ship_war_caravel: 'assets/images/ship_war_caravel.png',
  resource_berry_thicket: 'assets/images/resource_berry_thicket.png',
  resource_gold_seam: 'assets/images/resource_gold_seam.png',
  resource_stone_quarry: 'assets/images/resource_stone_quarry.png',
  settler_unit_idle: 'assets/images/settler_unit_idle.png',
  settler_unit_walk: 'assets/images/settler_unit_walk.png',
  settler_unit_death: 'assets/images/settler_unit_death.png',
  infantry_swordsman_idle: 'assets/images/infantry_swordsman_idle.png',
  infantry_swordsman_walk: 'assets/images/infantry_swordsman_walk.png',
  infantry_swordsman_sword_attack: 'assets/images/infantry_swordsman_sword_attack.png',
  infantry_swordsman_death: 'assets/images/infantry_swordsman_death.png',
  infantry_lancer_idle: 'assets/images/infantry_lancer_idle.png',
  infantry_lancer_walk: 'assets/images/infantry_lancer_walk.png',
  infantry_lancer_attack: 'assets/images/infantry_lancer_attack.png',
  infantry_lancer_death: 'assets/images/infantry_lancer_death.png',
  bowman_unit_idle: 'assets/images/archer_bowman_idle.png',
  bowman_unit_walk: 'assets/images/archer_bowman_walk.png',
  bowman_unit_death: 'assets/images/archer_bowman_death.png',
  javelineer_unit_idle: 'assets/images/javelineer_unit_idle.png',
  javelineer_unit_walk: 'assets/images/javelineer_unit_walk.png',
  javelineer_unit_death: 'assets/images/javelineer_unit_death.png',
  unit_matchlock_marksman: 'assets/images/unit_matchlock_marksman.png',
  lorekeeper_unit_idle: 'assets/images/lorekeeper_unit_idle.png',
  lorekeeper_unit_walk: 'assets/images/lorekeeper_unit_walk.png',
  lorekeeper_unit_attack: 'assets/images/lorekeeper_unit_attack.png',
  lorekeeper_unit_death: 'assets/images/lorekeeper_unit_death.png',
  unique_hatchet_warden_idle: 'assets/images/unique_hatchet_warden_idle.png',
  unique_hatchet_warden_walk: 'assets/images/unique_hatchet_warden_walk.png',
  unique_hatchet_warden_attack: 'assets/images/unique_hatchet_warden_attack.png',
  unique_hatchet_warden_death: 'assets/images/unique_hatchet_warden_death.png',
  unique_steppe_horsebow: 'assets/images/unique_steppe_horsebow.png',
  unique_imperial_cuirassier: 'assets/images/unique_imperial_cuirassier.png',
  unique_oathsworn_raider_idle: 'assets/images/unique_oathsworn_raider_idle.png',
  unique_oathsworn_raider_walk: 'assets/images/unique_oathsworn_raider_walk.png',
  unique_oathsworn_raider_attack: 'assets/images/unique_oathsworn_raider_attack.png',
  unique_oathsworn_raider_death: 'assets/images/unique_oathsworn_raider_death.png',
  unit_war_tusker: 'assets/images/unit_war_tusker.png',
  unit_dromedary_rider: 'assets/images/unit_dromedary_rider.png',
  unit_field_bombard: 'assets/images/unit_field_bombard.png',
  unit_high_sovereign_idle: 'assets/images/unit_high_sovereign_idle.png',
  unit_high_sovereign_walk: 'assets/images/unit_high_sovereign_walk.png',
  unit_high_sovereign_death: 'assets/images/unit_high_sovereign_death.png',
  highland_ram_quad_idle: 'assets/images/highland_ram_quad_idle.png',
  highland_ram_quad_walk: 'assets/images/highland_ram_quad_walk.png',
  wild_stag_quad_idle: 'assets/images/wild_stag_quad_idle.png',
  wild_stag_quad_running: 'assets/images/wild_stag_quad_running.png',
};

export const ASSETS_MANIFEST: Record<string, string> = {
  ...RAW_ASSETS_MANIFEST,
  ...INLINE_ASSETS_MANIFEST,
};

// ============================================================================
// 5 REGIONAL ARCHITECTURAL STYLES & 7 PLAYABLE HOUSES
// ============================================================================
export type ArchitectureSetId =
  | 'western'
  | 'mediterranean'
  | 'east_asian'
  | 'south_asian'
  | 'mesoamerican';

export interface ArchSetDef {
  id: ArchitectureSetId;
  name: string;
  shortName: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
}

export const ARCH_SET_DEFS: Record<ArchitectureSetId, ArchSetDef> = {
  western: {
    id: 'western',
    name: 'Western European',
    shortName: 'Western',
    badgeBg: 'rgba(51, 65, 85, 0.72)',
    badgeBorder: '#94A3B8',
    badgeText: '#E2E8F0',
  },
  mediterranean: {
    id: 'mediterranean',
    name: 'Mediterranean & Sunstone',
    shortName: 'Sunstone',
    badgeBg: 'rgba(120, 82, 34, 0.65)',
    badgeBorder: '#38BDF8',
    badgeText: '#FDE68A',
  },
  east_asian: {
    id: 'east_asian',
    name: 'East Asian',
    shortName: 'East Asian',
    badgeBg: 'rgba(127, 29, 29, 0.62)',
    badgeBorder: '#34D399',
    badgeText: '#A7F3D0',
  },
  south_asian: {
    id: 'south_asian',
    name: 'South Asian',
    shortName: 'South Asian',
    badgeBg: 'rgba(146, 56, 36, 0.65)',
    badgeBorder: '#F59E0B',
    badgeText: '#FEF08A',
  },
  mesoamerican: {
    id: 'mesoamerican',
    name: 'Mesoamerican',
    shortName: 'Mesoamerican',
    badgeBg: 'rgba(17, 94, 89, 0.65)',
    badgeBorder: '#2DD4BF',
    badgeText: '#CCFBF1',
  },
};

export type HouseId =
  | 'veridia'
  | 'ironcrest'
  | 'windsteppe'
  | 'fjordmark'
  | 'aurelia'
  | 'surajgarh'
  | 'soltlan';

export interface HouseDef {
  id: HouseId;
  name: string;
  shortName: string;
  archetype: string;
  archSet: ArchitectureSetId;
  crestKind:
    | 'stagbow'
    | 'ironaxe'
    | 'windhorse'
    | 'longship'
    | 'bastion'
    | 'sunlotus'
    | 'sunstep';
  accentColor: string;
  uniqueUnitId: UnitTypeId;
  uniqueUnitSummary: string;
  bonuses: [string, string];
}

export const HOUSE_ORDER: HouseId[] = [
  'veridia',
  'ironcrest',
  'windsteppe',
  'fjordmark',
  'aurelia',
  'surajgarh',
  'soltlan',
];

export const HOUSE_DEFS: Record<HouseId, HouseDef> = {
  veridia: {
    id: 'veridia',
    name: 'House Veridia',
    shortName: 'Veridia',
    archetype: 'Highland Marksmen',
    archSet: 'western',
    crestKind: 'stagbow',
    accentColor: '#14B8A6',
    uniqueUnitId: 'warbow',
    uniqueUnitSummary: 'Highland Warbow: Extreme long-range Citadel archer.',
    bonuses: [
      'Fletcher Yards work +20% faster',
      'Bowmen/Marksmen/Steelbows gain +1 Range in Bastion Era & +2 in Sovereign Era',
    ],
  },
  ironcrest: {
    id: 'ironcrest',
    name: 'House Ironcrest',
    shortName: 'Ironcrest',
    archetype: 'Vanguard Cavaliers',
    archSet: 'western',
    crestKind: 'ironaxe',
    accentColor: '#38BDF8',
    uniqueUnitId: 'hatchetWarden',
    uniqueUnitSummary: 'Hatchet Warden: Mid-range infantry hurling melee-damage iron hatchets.',
    bonuses: [
      'Cavalry gain +20% Max HP & Highland Citadels cost -20% Stone',
      'Automatic free Cropland upgrades (+25% capacity & faster harvest each Era)',
    ],
  },
  windsteppe: {
    id: 'windsteppe',
    name: 'House Windsteppe',
    shortName: 'Windsteppe',
    archetype: 'Steppe Riders',
    archSet: 'east_asian',
    crestKind: 'windhorse',
    accentColor: '#F59E0B',
    uniqueUnitId: 'steppeHorsebow',
    uniqueUnitSummary: 'Steppe Horsebow: Fast anti-siege mounted archer.',
    bonuses: [
      '+40% faster wildlife hunting & +30% faster-firing Mounted Archers & Steppe Horsebows',
      '+25% faster Siege unit movement speed',
    ],
  },
  fjordmark: {
    id: 'fjordmark',
    name: 'House Fjordmark',
    shortName: 'Fjordmark',
    archetype: 'Seafaring Raiders',
    archSet: 'western',
    crestKind: 'longship',
    accentColor: '#22D3EE',
    uniqueUnitId: 'oathswornRaider',
    uniqueUnitSummary:
      'Dual Uniques: Oathsworn Raider (self-healing Citadel infantry) & Dragonship (multi-arrow Timber Wharf warship).',
    bonuses: [
      '-20% cheaper Timber Wharves & Warships; Infantry gain +20% Max HP',
      'Unlocks fast multi-arrow Dragonship at Timber Wharf in Bastion Era',
    ],
  },
  aurelia: {
    id: 'aurelia',
    name: 'House Aurelia',
    shortName: 'Aurelia',
    archetype: 'Bastion Wardens',
    archSet: 'mediterranean',
    crestKind: 'bastion',
    accentColor: '#C084FC',
    uniqueUnitId: 'imperialCuirassier',
    uniqueUnitSummary: 'Imperial Cuirassier: Heavy shock cavalry with trample splash & anti-infantry bonus.',
    bonuses: [
      'Lancer & Javelineer lines cost -25% resources',
      'All Buildings gain +10% / +20% / +30% / +40% Max HP across Eras I–IV',
    ],
  },
  surajgarh: {
    id: 'surajgarh',
    name: 'House Surajgarh',
    shortName: 'Surajgarh',
    archetype: 'Sandstone Tusker Lords',
    archSet: 'south_asian',
    crestKind: 'sunlotus',
    accentColor: '#FB923C',
    uniqueUnitId: 'royalTusker',
    uniqueUnitSummary:
      'Royal Tusker: Armored Citadel war juggernaut with gilded howdah & heavy trample splash.',
    bonuses: [
      '-15% cheaper Settlers across all Eras',
      '+15% War Tusker, Royal Tusker & Dromedary Rider HP and +1/+1 Armor',
    ],
  },
  soltlan: {
    id: 'soltlan',
    name: 'House Soltlan',
    shortName: 'Soltlan',
    archetype: 'Sunstone Vanguard',
    archSet: 'mesoamerican',
    crestKind: 'sunstep',
    accentColor: '#2DD4BF',
    uniqueUnitId: 'obsidianWarden',
    uniqueUnitSummary:
      'Obsidian Warden: Fast armored Citadel melee infantry with devastating bonus vs infantry.',
    bonuses: [
      '+15% faster Swift Runners, Talon Runners & Infantry attack speed',
      '+25% faster Golden Crownstone gold generation in Lorehalls',
    ],
  },
};

export interface CostBundle {
  wood?: number;
  food?: number;
  gold?: number;
  stone?: number;
}

export type EraIndex = 0 | 1 | 2 | 3;

export interface EraDef {
  id: EraIndex;
  name: string;
  shortName: string;
  roman: string;
  cost: CostBundle;
  researchTime: number;
  requiredPrevEraBuildings: number;
}

export const ERA_DEFS: EraDef[] = [
  {
    id: 0,
    name: 'Settlement Era',
    shortName: 'Settlement',
    roman: 'I',
    cost: {},
    researchTime: 0,
    requiredPrevEraBuildings: 0,
  },
  {
    id: 1,
    name: 'Frontier Era',
    shortName: 'Frontier',
    roman: 'II',
    cost: {food: 500},
    researchTime: 22,
    requiredPrevEraBuildings: 2,
  },
  {
    id: 2,
    name: 'Bastion Era',
    shortName: 'Bastion',
    roman: 'III',
    cost: {food: 800, gold: 200},
    researchTime: 28,
    requiredPrevEraBuildings: 2,
  },
  {
    id: 3,
    name: 'Sovereign Era',
    shortName: 'Sovereign',
    roman: 'IV',
    cost: {food: 1000, gold: 800},
    researchTime: 34,
    requiredPrevEraBuildings: 2,
  },
];

export type UnitCategory =
  | 'worker'
  | 'infantry'
  | 'ranged'
  | 'cavalry'
  | 'siege'
  | 'support';

export type UnitTypeId =
  | 'settler'
  | 'swordsman'
  | 'lancer'
  | 'swiftRunner'
  | 'bowman'
  | 'javelineer'
  | 'mountedArcher'
  | 'matchlockMarksman'
  | 'outrider'
  | 'heavyLancer'
  | 'dromedaryRider'
  | 'warTusker'
  | 'ironcladRam'
  | 'stoneHurler'
  | 'boltThrower'
  | 'fieldBombard'
  | 'powderSapper'
  | 'warbow'
  | 'hatchetWarden'
  | 'steppeHorsebow'
  | 'oathswornRaider'
  | 'imperialCuirassier'
  | 'royalTusker'
  | 'obsidianWarden'
  | 'catapult'
  | 'lorekeeper'
  | 'highSovereign'
  | 'merchantWagon'
  | 'fishingSkiff'
  | 'merchantBrig'
  | 'transportBarge'
  | 'warCutter'
  | 'flameBarge'
  | 'powderSkiff'
  | 'bombardCaravel'
  | 'dragonship'
  | 'clockworkRoadster';

export interface UnitTierStats {
  name: string;
  hp: number;
  attack: number;
  meleeArmor: number;
  pierceArmor: number;
  range: number;
  speed: number;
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
  antiCavalryResist?: number; // 0..1 fraction of incoming anti-cavalry bonus negated
}

export interface UnitDef {
  id: UnitTypeId;
  category: UnitCategory;
  domain: MovementDomain;
  era: EraIndex;
  requiresTech?: TechId;
  requiresHouse?: HouseId;
  cost: CostBundle;
  trainTime: number;
  popCost: number;
  los: number;
  attackRate: number; // seconds between attacks
  damageType: 'melee' | 'pierce' | 'siege' | 'harmonic';
  minRange?: number;
  splashRadius?: number;
  linePierce?: boolean;
  canPack?: boolean;
  isExplosive?: boolean;
  isNavalCivilian?: boolean;
  isLandCivilian?: boolean;
  selfHealPerSec?: number;
  garrisonCap?: number;
  spriteKey: string;
  isSpritesheet: boolean;
  baseFacing: 'right' | 'left';
  aspectRatioKey?: ConfigKey;
  renderHeight: number;
  counterHint: string;
  tiers: UnitTierStats[];
}

export const UNIT_DEFS: Record<UnitTypeId, UnitDef> = {
  settler: {
    id: 'settler',
    category: 'worker',
    domain: 'land',
    era: 0,
    cost: {food: 50},
    trainTime: 7,
    popCost: 1,
    los: 5.5,
    attackRate: 1.8,
    damageType: 'melee',
    spriteKey: 'settler',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 32,
    counterHint: 'Gathers resources, constructs and repairs buildings, garrisons in Keep Hall.',
    tiers: [
      {name: 'Highland Settler', hp: 35, attack: 3, meleeArmor: 0, pierceArmor: 0, range: 0.9, speed: 2.75},
    ],
  },
  swordsman: {
    id: 'swordsman',
    category: 'infantry',
    domain: 'land',
    era: 0,
    cost: {food: 60, gold: 20},
    trainTime: 8,
    popCost: 1,
    los: 5.5,
    attackRate: 1.45,
    damageType: 'melee',
    spriteKey: 'swordsman',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 37,
    counterHint: 'Sturdy frontline melee infantry. Strong vs Javelineers, Settlers, and buildings.',
    tiers: [
      {name: 'Footman', hp: 48, attack: 5, meleeArmor: 0, pierceArmor: 1, range: 0.95, speed: 2.75, bonusVsBuildings: 2},
      {name: 'Swordsman', hp: 62, attack: 7, meleeArmor: 1, pierceArmor: 1, range: 0.95, speed: 2.8, bonusVsBuildings: 4},
      {name: 'Broadsword', hp: 76, attack: 10, meleeArmor: 1, pierceArmor: 2, range: 0.95, speed: 2.85, bonusVsBuildings: 6},
      {name: 'Royal Guard', hp: 92, attack: 14, meleeArmor: 2, pierceArmor: 2, range: 0.95, speed: 2.9, bonusVsBuildings: 8},
    ],
  },
  lancer: {
    id: 'lancer',
    category: 'infantry',
    domain: 'land',
    era: 1,
    cost: {food: 35, wood: 25},
    trainTime: 7,
    popCost: 1,
    los: 5.5,
    attackRate: 1.65,
    damageType: 'melee',
    spriteKey: 'lancer',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 49,
    counterHint: 'Anti-cavalry polearm counter (+bonus damage vs Cavalry). Weak to Bowmen.',
    tiers: [
      {name: 'Lancer', hp: 48, attack: 4, meleeArmor: 0, pierceArmor: 0, range: 1.15, speed: 2.9, bonusVsCavalry: 15},
      {name: 'Glaive Guard', hp: 62, attack: 6, meleeArmor: 0, pierceArmor: 1, range: 1.15, speed: 2.95, bonusVsCavalry: 24},
      {name: 'Polearm Master', hp: 76, attack: 8, meleeArmor: 1, pierceArmor: 1, range: 1.2, speed: 3.05, bonusVsCavalry: 34},
    ],
  },
  swiftRunner: {
    id: 'swiftRunner',
    category: 'infantry',
    domain: 'land',
    era: 1,
    cost: {food: 20, gold: 50},
    trainTime: 7,
    popCost: 1,
    los: 8.2,
    attackRate: 1.35,
    damageType: 'melee',
    spriteKey: 'unit_obsidian_warden',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetObsidianWardenAspectRatio',
    renderHeight: 37,
    counterHint: 'Fast infantry scout with high pierce armor and bonus damage vs Ranged units & Lorekeepers.',
    tiers: [
      {name: 'Swift Runner', hp: 56, attack: 6, meleeArmor: 0, pierceArmor: 3, range: 0.95, speed: 3.55, bonusVsRanged: 5, bonusVsSupport: 10},
      {name: 'Talon Runner', hp: 72, attack: 9, meleeArmor: 1, pierceArmor: 4, range: 0.95, speed: 3.75, bonusVsRanged: 8, bonusVsSupport: 14},
    ],
  },
  bowman: {
    id: 'bowman',
    category: 'ranged',
    domain: 'land',
    era: 1,
    cost: {wood: 25, gold: 45},
    trainTime: 9,
    popCost: 1,
    los: 7.2,
    attackRate: 1.6,
    damageType: 'pierce',
    spriteKey: 'bowman',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 36,
    counterHint: 'High pierce volley vs Infantry. Countered by Shield Javelineers and Cavalry.',
    tiers: [
      {name: 'Bowman', hp: 34, attack: 5, meleeArmor: 0, pierceArmor: 0, range: 5.2, speed: 2.75},
      {name: 'Marksman', hp: 42, attack: 7, meleeArmor: 0, pierceArmor: 1, range: 5.8, speed: 2.8},
      {name: 'Steelbow', hp: 50, attack: 9, meleeArmor: 1, pierceArmor: 1, range: 6.4, speed: 2.85},
    ],
  },
  javelineer: {
    id: 'javelineer',
    category: 'ranged',
    domain: 'land',
    era: 1,
    cost: {food: 25, wood: 35},
    trainTime: 7,
    popCost: 1,
    los: 6.5,
    attackRate: 1.85,
    damageType: 'pierce',
    minRange: 1.0,
    spriteKey: 'javelineer',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 36,
    counterHint: 'High pierce armor & bonus vs Ranged units. Countered by Cavalry and Swordsmen.',
    tiers: [
      {name: 'Javelineer', hp: 38, attack: 3, meleeArmor: 0, pierceArmor: 4, range: 4.8, speed: 2.8, bonusVsRanged: 5},
      {name: 'Shield Javelineer', hp: 48, attack: 5, meleeArmor: 1, pierceArmor: 6, range: 5.5, speed: 2.85, bonusVsRanged: 8},
    ],
  },
  mountedArcher: {
    id: 'mountedArcher',
    category: 'cavalry',
    domain: 'land',
    era: 2,
    cost: {wood: 40, gold: 60},
    trainTime: 10,
    popCost: 1,
    los: 7.8,
    attackRate: 1.6,
    damageType: 'pierce',
    spriteKey: 'unique_steppe_horsebow',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetSteppeHorsebowAspectRatio',
    renderHeight: 60,
    counterHint: 'Fast mounted ranged archer built for hit-and-run kiting & raiding.',
    tiers: [
      {name: 'Mounted Archer', hp: 56, attack: 6, meleeArmor: 0, pierceArmor: 1, range: 5.0, speed: 4.05},
      {name: 'Armored Horse Archer', hp: 74, attack: 8, meleeArmor: 1, pierceArmor: 2, range: 5.5, speed: 4.15},
    ],
  },
  matchlockMarksman: {
    id: 'matchlockMarksman',
    category: 'ranged',
    domain: 'land',
    era: 3,
    requiresTech: 'blackpowder',
    cost: {food: 45, gold: 50},
    trainTime: 10,
    popCost: 1,
    los: 8.5,
    attackRate: 2.25,
    damageType: 'pierce',
    spriteKey: 'unit_matchlock_marksman',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetMatchlockMarksmanAspectRatio',
    renderHeight: 38,
    counterHint: 'Sovereign powder infantry firing heavy iron shot with massive bonus damage vs melee infantry.',
    tiers: [
      {name: 'Matchlock Marksman', hp: 44, attack: 17, meleeArmor: 1, pierceArmor: 1, range: 7.0, speed: 2.7, bonusVsInfantry: 12},
    ],
  },
  outrider: {
    id: 'outrider',
    category: 'cavalry',
    domain: 'land',
    era: 0,
    cost: {food: 80},
    trainTime: 9,
    popCost: 1,
    los: 8.5,
    attackRate: 1.5,
    damageType: 'melee',
    spriteKey: 'cavalry_outrider',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetOutriderAspectRatio',
    renderHeight: 59,
    counterHint: 'Fast highland scout & raider (upgrades to Swift Outrider & Vanguard Rider). Strong vs Lorekeepers and Siege.',
    tiers: [
      {name: 'Outrider', hp: 58, attack: 5, meleeArmor: 0, pierceArmor: 2, range: 1.0, speed: 4.15, bonusVsSiege: 6},
      {name: 'Swift Outrider', hp: 82, attack: 8, meleeArmor: 1, pierceArmor: 3, range: 1.0, speed: 4.4, bonusVsSiege: 10},
      {name: 'Vanguard Rider', hp: 104, attack: 10, meleeArmor: 1, pierceArmor: 4, range: 1.05, speed: 4.65, bonusVsSiege: 14},
    ],
  },
  heavyLancer: {
    id: 'heavyLancer',
    category: 'cavalry',
    domain: 'land',
    era: 2,
    cost: {food: 60, gold: 75},
    trainTime: 10,
    popCost: 1,
    los: 6.5,
    attackRate: 1.45,
    damageType: 'melee',
    spriteKey: 'cavalry_heavy_lancer',
    isSpritesheet: false,
    baseFacing: 'left',
    aspectRatioKey: 'assetHeavyLancerAspectRatio',
    renderHeight: 63,
    counterHint: 'Heavy shock cavalry with high HP & armor. Crushes Bowmen & Siege; countered by Lancers.',
    tiers: [
      {name: 'Lancer Knight', hp: 115, attack: 11, meleeArmor: 2, pierceArmor: 2, range: 1.05, speed: 3.85},
      {name: 'Iron Charger', hp: 140, attack: 14, meleeArmor: 3, pierceArmor: 3, range: 1.05, speed: 3.95},
      {name: 'Crown Lancer', hp: 175, attack: 17, meleeArmor: 3, pierceArmor: 4, range: 1.05, speed: 4.05},
    ],
  },
  dromedaryRider: {
    id: 'dromedaryRider',
    category: 'cavalry',
    domain: 'land',
    era: 2,
    cost: {food: 55, gold: 60},
    trainTime: 9,
    popCost: 1,
    los: 6.8,
    attackRate: 1.45,
    damageType: 'melee',
    spriteKey: 'unit_dromedary_rider',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetDromedaryRiderAspectRatio',
    renderHeight: 64,
    counterHint: 'Fast anti-cavalry mount with heavy bonus damage vs Lancer Knights, Iron Chargers & Crown Lancers.',
    tiers: [
      {name: 'Dromedary Rider', hp: 105, attack: 7, meleeArmor: 0, pierceArmor: 0, range: 1.05, speed: 4.1, bonusVsCavalry: 16},
      {name: 'Heavy Dromedary', hp: 130, attack: 9, meleeArmor: 1, pierceArmor: 1, range: 1.05, speed: 4.2, bonusVsCavalry: 24},
    ],
  },
  warTusker: {
    id: 'warTusker',
    category: 'cavalry',
    domain: 'land',
    era: 2,
    cost: {food: 110, gold: 70},
    trainTime: 12,
    popCost: 1,
    los: 6.2,
    attackRate: 1.8,
    damageType: 'melee',
    splashRadius: 1.35,
    spriteKey: 'unit_war_tusker',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetWarTuskerAspectRatio',
    renderHeight: 80,
    counterHint: 'Massive armored juggernaut dealing melee trample splash damage to nearby enemies.',
    tiers: [
      {name: 'War Tusker', hp: 270, attack: 14, meleeArmor: 2, pierceArmor: 2, range: 1.15, speed: 2.4, bonusVsBuildings: 12, splashRadius: 1.35},
      {name: 'Ironclad Tusker', hp: 340, attack: 18, meleeArmor: 3, pierceArmor: 3, range: 1.2, speed: 2.5, bonusVsBuildings: 18, splashRadius: 1.5},
    ],
  },
  ironcladRam: {
    id: 'ironcladRam',
    category: 'siege',
    domain: 'land',
    era: 2,
    cost: {wood: 160, gold: 75},
    trainTime: 12,
    popCost: 1,
    los: 5.0,
    attackRate: 2.7,
    damageType: 'siege',
    garrisonCap: 4,
    spriteKey: 'siege_ram',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetSiegeRamAspectRatio',
    renderHeight: 68,
    counterHint: 'Demolishes buildings (+140 bonus). Arrows barely scratch it; garrison infantry to speed up!',
    tiers: [
      {name: 'Ironclad Ram', hp: 230, attack: 6, meleeArmor: 0, pierceArmor: 40, range: 1.2, speed: 1.85, bonusVsBuildings: 140},
    ],
  },
  stoneHurler: {
    id: 'stoneHurler',
    category: 'siege',
    domain: 'land',
    era: 2,
    cost: {wood: 160, gold: 135},
    trainTime: 14,
    popCost: 1,
    los: 8.5,
    attackRate: 3.4,
    damageType: 'siege',
    minRange: 2.2,
    splashRadius: 1.85,
    spriteKey: 'siege_hurler',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetSiegeHurlerAspectRatio',
    renderHeight: 74,
    counterHint: 'Launches arcing splash boulders flattening archer clusters; Great Hurler clears Forest trees!',
    tiers: [
      {name: 'Stone Hurler', hp: 75, attack: 44, meleeArmor: 0, pierceArmor: 6, range: 7.4, speed: 1.75, bonusVsBuildings: 45, splashRadius: 1.85},
      {name: 'Iron Hurler', hp: 90, attack: 58, meleeArmor: 0, pierceArmor: 7, range: 7.8, speed: 1.8, bonusVsBuildings: 60, splashRadius: 2.15},
      {name: 'Great Hurler', hp: 105, attack: 75, meleeArmor: 0, pierceArmor: 8, range: 8.2, speed: 1.85, bonusVsBuildings: 80, splashRadius: 2.5, clearsTrees: true},
    ],
  },
  boltThrower: {
    id: 'boltThrower',
    category: 'siege',
    domain: 'land',
    era: 2,
    cost: {wood: 75, gold: 75},
    trainTime: 11,
    popCost: 1,
    los: 8.0,
    attackRate: 2.4,
    damageType: 'pierce',
    minRange: 1.5,
    linePierce: true,
    spriteKey: 'siege_bolt_thrower',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetSiegeBoltThrowerAspectRatio',
    renderHeight: 64,
    counterHint: 'Fires high-velocity iron bolts piercing multiple enemies along its travel line.',
    tiers: [
      {name: 'Bolt Thrower', hp: 60, attack: 16, meleeArmor: 0, pierceArmor: 7, range: 7.2, speed: 1.85},
      {name: 'Heavy Bolt Thrower', hp: 75, attack: 21, meleeArmor: 0, pierceArmor: 8, range: 7.8, speed: 1.9},
    ],
  },
  fieldBombard: {
    id: 'fieldBombard',
    category: 'siege',
    domain: 'land',
    era: 3,
    requiresTech: 'blackpowder',
    cost: {wood: 225, gold: 225},
    trainTime: 15,
    popCost: 1,
    los: 12.5,
    attackRate: 3.9,
    damageType: 'siege',
    minRange: 2.6,
    splashRadius: 1.35,
    spriteKey: 'unit_field_bombard',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetFieldBombardAspectRatio',
    renderHeight: 64,
    counterHint: 'Mobile long-range powder artillery sniping enemy siege engines, Stone Spires & Citadels.',
    tiers: [
      {name: 'Field Bombard', hp: 95, attack: 48, meleeArmor: 2, pierceArmor: 6, range: 12.0, speed: 2.05, bonusVsSiege: 38, bonusVsBuildings: 195, splashRadius: 1.35},
    ],
  },
  powderSapper: {
    id: 'powderSapper',
    category: 'siege',
    domain: 'land',
    era: 2,
    isExplosive: true,
    cost: {food: 35, gold: 20},
    trainTime: 9,
    popCost: 1,
    los: 6.0,
    attackRate: 1.0,
    damageType: 'siege',
    splashRadius: 2.1,
    spriteKey: 'unit_powder_sapper',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetPowderSapperAspectRatio',
    renderHeight: 37,
    counterHint: 'Fast demolition specialist carrying a fuzed powder keg that blasts open Walls, Gates, Spires & Citadels.',
    tiers: [
      {name: 'Powder Sapper', hp: 50, attack: 45, meleeArmor: 0, pierceArmor: 2, range: 1.15, speed: 3.1, bonusVsBuildings: 480, splashRadius: 2.1},
    ],
  },
  warbow: {
    id: 'warbow',
    category: 'ranged',
    domain: 'land',
    era: 2,
    cost: {wood: 35, gold: 45},
    trainTime: 10,
    popCost: 1,
    los: 9.5,
    attackRate: 1.6,
    damageType: 'pierce',
    spriteKey: 'bowman',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 42,
    counterHint: 'House Veridia Citadel marksman with extreme long-range volleys.',
    tiers: [
      {name: 'Highland Warbow', hp: 48, attack: 9, meleeArmor: 1, pierceArmor: 1, range: 8.6, speed: 2.5},
    ],
  },
  hatchetWarden: {
    id: 'hatchetWarden',
    category: 'infantry',
    domain: 'land',
    era: 2,
    cost: {food: 55, gold: 25},
    trainTime: 10,
    popCost: 1,
    los: 6.8,
    attackRate: 1.65,
    damageType: 'melee',
    spriteKey: 'hatchetWarden',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 42,
    counterHint: 'House Ironcrest Citadel infantry hurling spinning iron hatchets that deal melee damage.',
    tiers: [
      {name: 'Hatchet Warden', hp: 72, attack: 10, meleeArmor: 1, pierceArmor: 1, range: 4.3, speed: 2.45, bonusVsBuildings: 3},
    ],
  },
  steppeHorsebow: {
    id: 'steppeHorsebow',
    category: 'cavalry',
    domain: 'land',
    era: 2,
    cost: {wood: 55, gold: 65},
    trainTime: 11,
    popCost: 1,
    los: 8.5,
    attackRate: 1.48,
    damageType: 'pierce',
    spriteKey: 'unique_steppe_horsebow',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetSteppeHorsebowAspectRatio',
    renderHeight: 62,
    counterHint: 'House Windsteppe Citadel mounted archer. Fast skirmisher with heavy bonus damage vs Siege.',
    tiers: [
      {name: 'Steppe Horsebow', hp: 68, attack: 8, meleeArmor: 0, pierceArmor: 2, range: 5.5, speed: 3.7, bonusVsSiege: 14},
    ],
  },
  oathswornRaider: {
    id: 'oathswornRaider',
    category: 'infantry',
    domain: 'land',
    era: 2,
    selfHealPerSec: 3.5,
    cost: {food: 65, gold: 25},
    trainTime: 10,
    popCost: 1,
    los: 6.5,
    attackRate: 1.4,
    damageType: 'melee',
    spriteKey: 'oathswornRaider',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 43,
    counterHint: 'House Fjordmark Citadel infantry that rapidly regenerates HP during and between battles.',
    tiers: [
      {name: 'Oathsworn Raider', hp: 78, attack: 12, meleeArmor: 1, pierceArmor: 2, range: 1.0, speed: 2.75, bonusVsCavalry: 5},
    ],
  },
  imperialCuirassier: {
    id: 'imperialCuirassier',
    category: 'cavalry',
    domain: 'land',
    era: 2,
    cost: {food: 70, gold: 75},
    trainTime: 12,
    popCost: 1,
    los: 7.0,
    attackRate: 1.55,
    damageType: 'melee',
    splashRadius: 1.15,
    spriteKey: 'unique_imperial_cuirassier',
    isSpritesheet: false,
    baseFacing: 'left',
    aspectRatioKey: 'assetImperialCuirassierAspectRatio',
    renderHeight: 65,
    counterHint: 'House Aurelia Citadel shock cavalry with trample splash, bonus vs Infantry, and anti-polearm resistance.',
    tiers: [
      {
        name: 'Imperial Cuirassier',
        hp: 135,
        attack: 12,
        meleeArmor: 2,
        pierceArmor: 2,
        range: 1.1,
        speed: 3.35,
        bonusVsInfantry: 12,
        antiCavalryResist: 0.72,
      },
    ],
  },
  royalTusker: {
    id: 'royalTusker',
    category: 'cavalry',
    domain: 'land',
    era: 2,
    cost: {food: 135, gold: 80},
    trainTime: 13,
    popCost: 1,
    los: 6.8,
    attackRate: 1.75,
    damageType: 'melee',
    splashRadius: 1.6,
    spriteKey: 'unit_war_tusker',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetWarTuskerAspectRatio',
    renderHeight: 86,
    counterHint: 'House Surajgarh Citadel juggernaut with gilded howdah, heavy armor, and devastating melee trample splash.',
    tiers: [
      {
        name: 'Royal Tusker',
        hp: 360,
        attack: 17,
        meleeArmor: 3,
        pierceArmor: 3,
        range: 1.2,
        speed: 2.55,
        bonusVsBuildings: 22,
        splashRadius: 1.6,
      },
    ],
  },
  obsidianWarden: {
    id: 'obsidianWarden',
    category: 'infantry',
    domain: 'land',
    era: 2,
    cost: {food: 60, gold: 30},
    trainTime: 9,
    popCost: 1,
    los: 6.5,
    attackRate: 1.32,
    damageType: 'melee',
    spriteKey: 'unit_obsidian_warden',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetObsidianWardenAspectRatio',
    renderHeight: 44,
    counterHint: 'House Soltlan Citadel melee vanguard armed with an obsidian-edged warclub and massive bonus vs Infantry.',
    tiers: [
      {
        name: 'Obsidian Warden',
        hp: 80,
        attack: 12,
        meleeArmor: 2,
        pierceArmor: 2,
        range: 1.0,
        speed: 3.15,
        bonusVsInfantry: 11,
        bonusVsBuildings: 4,
      },
    ],
  },
  catapult: {
    id: 'catapult',
    category: 'siege',
    domain: 'land',
    era: 3,
    cost: {wood: 200, gold: 200},
    trainTime: 18,
    popCost: 1,
    los: 12.5,
    attackRate: 4.5,
    damageType: 'siege',
    minRange: 3.5,
    splashRadius: 1.4,
    canPack: true,
    spriteKey: 'siege_catapult_packed',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetCatapultPackedAspectRatio',
    renderHeight: 74,
    counterHint: 'Toggle Unpack to launch massive long-range boulders that shatter Citadels & Spires.',
    tiers: [
      {name: 'Counterweight Catapult', hp: 190, attack: 130, meleeArmor: 1, pierceArmor: 45, range: 13.5, speed: 1.65, bonusVsBuildings: 240},
    ],
  },
  lorekeeper: {
    id: 'lorekeeper',
    category: 'support',
    domain: 'land',
    era: 2,
    cost: {gold: 100},
    trainTime: 14,
    popCost: 1,
    los: 9.0,
    attackRate: 1.2,
    damageType: 'harmonic',
    spriteKey: 'lorekeeper',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 38,
    counterHint: 'Heals allies, rallies enemies via harmonic beam, and carries Golden Crownstones to Lorehalls (+30G/min).',
    tiers: [
      {name: 'Citadel Lorekeeper', hp: 45, attack: 0, meleeArmor: 0, pierceArmor: 0, range: 7.2, speed: 2.05},
    ],
  },
  highSovereign: {
    id: 'highSovereign',
    category: 'support',
    domain: 'land',
    era: 0,
    isLandCivilian: true,
    cost: {},
    trainTime: 1,
    popCost: 1,
    los: 11.5,
    attackRate: 2.0,
    damageType: 'melee',
    spriteKey: 'highSovereign',
    isSpritesheet: true,
    baseFacing: 'right',
    renderHeight: 44,
    counterHint: 'Highland monarch (150 HP, fast speed, wide vision, 0 attack). Protect inside Citadels, Keep Halls, Stone Spires, or Transport Barges!',
    tiers: [
      {name: 'High Sovereign', hp: 150, attack: 0, meleeArmor: 1, pierceArmor: 2, range: 0, speed: 3.45},
    ],
  },
  merchantWagon: {
    id: 'merchantWagon',
    category: 'worker',
    domain: 'land',
    era: 1,
    isLandCivilian: true,
    cost: {wood: 100, gold: 50},
    trainTime: 12,
    popCost: 1,
    los: 6.5,
    attackRate: 2.0,
    damageType: 'melee',
    spriteKey: 'procedural_merchant_wagon',
    isSpritesheet: false,
    baseFacing: 'right',
    renderHeight: 48,
    counterHint: 'Rolls automatically between your Highland Trade Post and an Overland Waypost or distant Trade Post for steady Gold.',
    tiers: [
      {name: 'Merchant Wagon', hp: 75, attack: 0, meleeArmor: 0, pierceArmor: 2, range: 1.0, speed: 2.7},
    ],
  },
  fishingSkiff: {
    id: 'fishingSkiff',
    category: 'worker',
    domain: 'naval',
    era: 0,
    isNavalCivilian: true,
    cost: {wood: 75},
    trainTime: 10,
    popCost: 1,
    los: 6.8,
    attackRate: 2.0,
    damageType: 'melee',
    spriteKey: 'ship_war_caravel',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetShipWarCaravelAspectRatio',
    renderHeight: 56,
    counterHint: 'Harvests Shore Fish, Deep Sea Fish, and Fish Weirs, and can construct renewable Fish Weirs (100W) on water.',
    tiers: [
      {name: 'Fishing Skiff', hp: 65, attack: 0, meleeArmor: 0, pierceArmor: 4, range: 1.0, speed: 2.85},
    ],
  },
  merchantBrig: {
    id: 'merchantBrig',
    category: 'worker',
    domain: 'naval',
    era: 1,
    isNavalCivilian: true,
    cost: {wood: 100, gold: 50},
    trainTime: 12,
    popCost: 1,
    los: 7.2,
    attackRate: 2.0,
    damageType: 'melee',
    spriteKey: 'ship_war_caravel',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetShipWarCaravelAspectRatio',
    renderHeight: 74,
    counterHint: 'Sails automatically between your Timber Wharf and a Harbor Trade Buoy or distant Wharf to generate steady Gold.',
    tiers: [
      {name: 'Merchant Brig', hp: 90, attack: 0, meleeArmor: 0, pierceArmor: 6, range: 1.0, speed: 3.05},
    ],
  },
  transportBarge: {
    id: 'transportBarge',
    category: 'support',
    domain: 'naval',
    era: 0,
    isNavalCivilian: true,
    cost: {wood: 125},
    trainTime: 12,
    popCost: 1,
    los: 7.8,
    attackRate: 2.0,
    damageType: 'melee',
    garrisonCap: 5,
    spriteKey: 'ship_war_caravel',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetShipWarCaravelAspectRatio',
    renderHeight: 76,
    counterHint: 'Carries 5 land units (10 with Hull Pitching, 20 with Slipway Yard) across water. Right-click a shore or click Unload.',
    tiers: [
      {name: 'Transport Barge', hp: 140, attack: 0, meleeArmor: 4, pierceArmor: 8, range: 1.0, speed: 3.15},
    ],
  },
  warCutter: {
    id: 'warCutter',
    category: 'ranged',
    domain: 'naval',
    era: 1,
    cost: {wood: 90, gold: 30},
    trainTime: 12,
    popCost: 1,
    los: 8.5,
    attackRate: 1.75,
    damageType: 'pierce',
    spriteKey: 'ship_war_caravel',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetShipWarCaravelAspectRatio',
    renderHeight: 74,
    counterHint: 'Fast ranged arrow warship firing arcing volleys. Excels in massed fleets and coastal raids; countered by Flame Barges.',
    tiers: [
      {name: 'War Cutter', hp: 120, attack: 7, meleeArmor: 0, pierceArmor: 6, range: 6.0, speed: 3.15, bonusVsShips: 5},
      {name: 'Battle Cutter', hp: 145, attack: 9, meleeArmor: 0, pierceArmor: 7, range: 6.7, speed: 3.25, bonusVsShips: 7},
      {name: 'Royal Caravel', hp: 175, attack: 11, meleeArmor: 0, pierceArmor: 8, range: 7.4, speed: 3.35, bonusVsShips: 9},
    ],
  },
  flameBarge: {
    id: 'flameBarge',
    category: 'ranged',
    domain: 'naval',
    era: 1,
    cost: {wood: 75, gold: 45},
    trainTime: 12,
    popCost: 1,
    los: 7.2,
    attackRate: 0.38,
    damageType: 'pierce',
    spriteKey: 'ship_war_caravel',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetShipWarCaravelAspectRatio',
    renderHeight: 74,
    counterHint: 'Short-range flickering flame stream & heavy pierce armor. Hard-counters War Cutters; vulnerable to Powder Skiffs.',
    tiers: [
      {name: 'Flame Barge', hp: 115, attack: 3, meleeArmor: 0, pierceArmor: 7, range: 3.1, speed: 3.0, bonusVsShips: 2, bonusVsCutters: 3},
      {name: 'Brimstone Barge', hp: 140, attack: 4, meleeArmor: 0, pierceArmor: 9, range: 3.3, speed: 3.1, bonusVsShips: 3, bonusVsCutters: 4},
      {name: 'Swift Flame Barge', hp: 165, attack: 5, meleeArmor: 0, pierceArmor: 10, range: 3.5, speed: 3.35, bonusVsShips: 4, bonusVsCutters: 5},
    ],
  },
  powderSkiff: {
    id: 'powderSkiff',
    category: 'siege',
    domain: 'naval',
    era: 1,
    isExplosive: true,
    cost: {wood: 70, gold: 50},
    trainTime: 11,
    popCost: 1,
    los: 7.4,
    attackRate: 1.0,
    damageType: 'siege',
    splashRadius: 2.9,
    spriteKey: 'ship_war_caravel',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetShipWarCaravelAspectRatio',
    renderHeight: 58,
    counterHint: 'High-speed fuzed explosive vessel. Detonates on contact or via Detonate button for massive splash; hard-counters Flame Barges.',
    tiers: [
      {name: 'Powder Skiff', hp: 55, attack: 95, meleeArmor: 0, pierceArmor: 2, range: 1.45, speed: 3.7, bonusVsBuildings: 110, splashRadius: 2.9},
      {name: 'Blast Ketch', hp: 70, attack: 125, meleeArmor: 0, pierceArmor: 3, range: 1.45, speed: 3.85, bonusVsBuildings: 165, splashRadius: 3.4},
      {name: 'Grand Blast Ketch', hp: 85, attack: 165, meleeArmor: 0, pierceArmor: 4, range: 1.45, speed: 4.05, bonusVsBuildings: 225, splashRadius: 3.9},
    ],
  },
  bombardCaravel: {
    id: 'bombardCaravel',
    category: 'siege',
    domain: 'naval',
    era: 3,
    requiresTech: 'blackpowder',
    cost: {wood: 200, gold: 150},
    trainTime: 18,
    popCost: 1,
    los: 13.0,
    attackRate: 4.2,
    damageType: 'siege',
    minRange: 2.8,
    splashRadius: 1.6,
    spriteKey: 'ship_war_caravel',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetShipWarCaravelAspectRatio',
    renderHeight: 92,
    counterHint: 'Long-range Sovereign powder warship launching high-arcing iron cannonballs that shatter coastal Spires, Citadels & Wharves.',
    tiers: [
      {name: 'Bombard Caravel', hp: 145, attack: 42, meleeArmor: 0, pierceArmor: 7, range: 12.2, speed: 2.4, bonusVsBuildings: 220, splashRadius: 1.6},
      {name: 'Grand Bombard Caravel', hp: 175, attack: 54, meleeArmor: 0, pierceArmor: 9, range: 13.6, speed: 2.55, bonusVsBuildings: 290, splashRadius: 1.9},
    ],
  },
  dragonship: {
    id: 'dragonship',
    category: 'ranged',
    domain: 'naval',
    era: 2,
    requiresHouse: 'fjordmark',
    cost: {wood: 90, gold: 40},
    trainTime: 12,
    popCost: 1,
    los: 9.2,
    attackRate: 1.65,
    damageType: 'pierce',
    spriteKey: 'ship_war_caravel',
    isSpritesheet: false,
    baseFacing: 'right',
    aspectRatioKey: 'assetShipWarCaravelAspectRatio',
    renderHeight: 90,
    counterHint: 'House Fjordmark unique long-hulled warship firing rapid 4-arrow volleys at high speed.',
    tiers: [
      {name: 'Dragonship', hp: 150, attack: 8, meleeArmor: 0, pierceArmor: 7, range: 6.8, speed: 3.55, bonusVsShips: 7},
    ],
  },
  clockworkRoadster: {
    id: 'clockworkRoadster',
    category: 'siege',
    domain: 'land',
    era: 3,
    cost: {},
    trainTime: 1,
    popCost: 1,
    los: 11.0,
    attackRate: 0.16,
    damageType: 'pierce',
    splashRadius: 1.15,
    spriteKey: 'procedural_clockwork_roadster',
    isSpritesheet: false,
    baseFacing: 'right',
    renderHeight: 44,
    counterHint: 'Retro armored brass-and-steel coupe armed with twin rapid-fire repeater turrets.',
    tiers: [
      {
        name: 'Clockwork Roadster',
        hp: 520,
        attack: 22,
        meleeArmor: 10,
        pierceArmor: 12,
        range: 9.5,
        speed: 5.4,
        bonusVsBuildings: 16,
        splashRadius: 1.15,
      },
    ],
  },
};

export type BuildingTypeId =
  | 'keepHall'
  | 'cottage'
  | 'granary'
  | 'sawmill'
  | 'oreDepot'
  | 'timberWharf'
  | 'fishWeir'
  | 'tradeBuoy'
  | 'overlandWaypost'
  | 'garrisonHall'
  | 'timberFence'
  | 'lookoutPost'
  | 'cropland'
  | 'fletcherYard'
  | 'paddock'
  | 'forgeworks'
  | 'tradePost'
  | 'stoneSpire'
  | 'fortressWall'
  | 'fortressGate'
  | 'citadel'
  | 'artificerYard'
  | 'lorehall'
  | 'academy'
  | 'grandMonument';

export interface BuildingDef {
  id: BuildingTypeId;
  name: string;
  shortName: string;
  era: EraIndex;
  buildCategory: 'civic' | 'military' | 'naval' | 'neutral';
  cost: CostBundle;
  buildTime: number;
  maxHp: number;
  size: number; // grid tiles (NxN)
  los: number;
  popBonus?: number;
  dropOffFor?: ('wood' | 'food' | 'gold' | 'stone')[];
  attack?: number;
  attackRange?: number;
  minAttackRange?: number;
  attackRate?: number;
  garrisonCap?: number;
  isWall?: boolean;
  isGate?: boolean;
  isWalkable?: boolean;
  placementRule?: 'land' | 'shoreline' | 'water';
  trains?: UnitTypeId[];
  researches?: TechId[];
  assetKey?: string;
  aspectRatioKey?: ConfigKey;
  renderScale?: number;
  tooltip: string;
}

export const BUILDING_DEFS: Record<BuildingTypeId, BuildingDef> = {
  keepHall: {
    id: 'keepHall',
    name: 'Keep Hall',
    shortName: 'Keep Hall',
    era: 0,
    buildCategory: 'civic',
    cost: {wood: 275, stone: 100},
    buildTime: 26,
    maxHp: 2200,
    size: 4,
    los: 9.5,
    popBonus: 5,
    dropOffFor: ['wood', 'food', 'gold', 'stone'],
    attack: 6,
    attackRange: 6.5,
    attackRate: 1.6,
    garrisonCap: 15,
    trains: ['settler'],
    assetKey: 'building_keep_hall',
    aspectRatioKey: 'assetKeepHallAspectRatio',
    renderScale: 1.48,
    tooltip: 'Headquarters. Trains Settlers, accepts all resources, advances Eras, fires arrows when garrisoned.',
  },
  cottage: {
    id: 'cottage',
    name: 'Highland Cottage',
    shortName: 'Cottage',
    era: 0,
    buildCategory: 'civic',
    cost: {wood: 25},
    buildTime: 7,
    maxHp: 550,
    size: 2,
    los: 4.5,
    popBonus: 5,
    assetKey: 'building_cottage',
    aspectRatioKey: 'assetCottageAspectRatio',
    renderScale: 1.24,
    tooltip: 'Increases Population capacity by +5 (up to 200).',
  },
  granary: {
    id: 'granary',
    name: 'Highland Granary',
    shortName: 'Granary',
    era: 0,
    buildCategory: 'civic',
    cost: {wood: 100},
    buildTime: 10,
    maxHp: 800,
    size: 2,
    los: 5.5,
    dropOffFor: ['food'],
    assetKey: 'building_granary',
    aspectRatioKey: 'assetGranaryAspectRatio',
    renderScale: 1.28,
    tooltip: 'Food drop-off hub. Place near Berry Thickets and Croplands.',
  },
  sawmill: {
    id: 'sawmill',
    name: 'Timber Sawmill',
    shortName: 'Sawmill',
    era: 0,
    buildCategory: 'civic',
    cost: {wood: 100},
    buildTime: 10,
    maxHp: 750,
    size: 2,
    los: 5.5,
    dropOffFor: ['wood'],
    assetKey: 'building_sawmill',
    aspectRatioKey: 'assetSawmillAspectRatio',
    renderScale: 1.48,
    tooltip: 'Wood drop-off shed. Place next to Pine & Birch groves.',
  },
  oreDepot: {
    id: 'oreDepot',
    name: 'Stone Ore Depot',
    shortName: 'Ore Depot',
    era: 0,
    buildCategory: 'civic',
    cost: {wood: 100},
    buildTime: 10,
    maxHp: 750,
    size: 2,
    los: 5.5,
    dropOffFor: ['gold', 'stone'],
    assetKey: 'building_ore_depot',
    aspectRatioKey: 'assetOreDepotAspectRatio',
    renderScale: 1.42,
    tooltip: 'Gold & Stone drop-off depot. Place near Pyrite Seams & Quarries.',
  },
  timberWharf: {
    id: 'timberWharf',
    name: 'Timber Wharf',
    shortName: 'Wharf',
    era: 0,
    buildCategory: 'civic',
    cost: {wood: 150},
    buildTime: 14,
    maxHp: 1600,
    size: 2,
    los: 7.5,
    dropOffFor: ['food'],
    placementRule: 'shoreline',
    trains: [
      'fishingSkiff',
      'transportBarge',
      'merchantBrig',
      'warCutter',
      'flameBarge',
      'powderSkiff',
      'bombardCaravel',
    ],
    researches: [
      'techWovenDriftNets',
      'techHullPitching',
      'techSlipwayYard',
      'techMasterJoinery',
      'tierBattleCutter',
      'tierRoyalCaravel',
      'tierBrimstoneBarge',
      'tierSwiftFlameBarge',
      'tierBlastKetch',
      'tierGrandBlastKetch',
      'tierGrandBombardCaravel',
    ],
    assetKey: 'building_timber_wharf',
    aspectRatioKey: 'assetTimberWharfAspectRatio',
    renderScale: 1.65,
    tooltip: 'Shoreline wharf built on Sand/Shallows bordering water. Trains fleets, transports, fishing & trade vessels, and naval upgrades.',
  },
  fishWeir: {
    id: 'fishWeir',
    name: 'Fish Weir',
    shortName: 'Fish Weir',
    era: 0,
    buildCategory: 'naval',
    cost: {wood: 100},
    buildTime: 7,
    maxHp: 220,
    size: 1,
    los: 3.5,
    isWalkable: true,
    placementRule: 'water',
    tooltip: 'Renewable woven-stake water enclosure holding 450 Food for Fishing Skiffs.',
  },
  tradeBuoy: {
    id: 'tradeBuoy',
    name: 'Harbor Trade Buoy',
    shortName: 'Trade Buoy',
    era: 0,
    buildCategory: 'neutral',
    cost: {},
    buildTime: 1,
    maxHp: 9999,
    size: 1,
    los: 5.0,
    isWalkable: true,
    placementRule: 'water',
    tooltip: 'Neutral sea trade marker. Send Merchant Brigs here to generate steady Gold income.',
  },
  overlandWaypost: {
    id: 'overlandWaypost',
    name: 'Overland Waypost',
    shortName: 'Waypost',
    era: 0,
    buildCategory: 'neutral',
    cost: {},
    buildTime: 1,
    maxHp: 9999,
    size: 2,
    los: 5.0,
    isWalkable: false,
    placementRule: 'land',
    tooltip: 'Neutral highland caravan stop. Send Merchant Wagons here from your Trade Post to generate steady Gold.',
  },
  cropland: {
    id: 'cropland',
    name: 'Cropland',
    shortName: 'Cropland',
    era: 1,
    buildCategory: 'civic',
    cost: {wood: 60},
    buildTime: 6,
    maxHp: 350,
    size: 3,
    los: 3.5,
    isWalkable: true,
    tooltip: 'Walkable 3×3 plowed crop plot holding 250 Food. Progresses through 4 living growth phases and auto-reseeds.',
  },
  tradePost: {
    id: 'tradePost',
    name: 'Highland Trade Post',
    shortName: 'Trade Post',
    era: 1,
    buildCategory: 'civic',
    cost: {wood: 175},
    buildTime: 16,
    maxHp: 1400,
    size: 3,
    los: 6.5,
    trains: ['merchantWagon'],
    assetKey: 'building_trade_post',
    aspectRatioKey: 'assetTradePostAspectRatio',
    renderScale: 1.5,
    tooltip: 'Buy/sell Wood, Food & Stone at dynamic prices and train Merchant Wagons for overland Gold.',
  },
  forgeworks: {
    id: 'forgeworks',
    name: 'Armorer Forgeworks',
    shortName: 'Forgeworks',
    era: 1,
    buildCategory: 'civic',
    cost: {wood: 150},
    buildTime: 15,
    maxHp: 1400,
    size: 3,
    los: 6.0,
    researches: [
      'meleeAtk1',
      'meleeAtk2',
      'meleeAtk3',
      'rangedAtk1',
      'rangedAtk2',
      'rangedAtk3',
      'infArmor1',
      'infArmor2',
      'infArmor3',
      'cavArmor1',
      'cavArmor2',
      'cavArmor3',
      'rngArmor1',
      'rngArmor2',
      'rngArmor3',
    ],
    assetKey: 'building_forgeworks',
    aspectRatioKey: 'assetForgeworksAspectRatio',
    renderScale: 1.44,
    tooltip: 'Researches 3 full tiers of Melee, Ranged (+Range), Infantry, Cavalry & Ranged Armor.',
  },
  academy: {
    id: 'academy',
    name: 'Highland Academy',
    shortName: 'Academy',
    era: 2,
    buildCategory: 'civic',
    cost: {wood: 200},
    buildTime: 18,
    maxHp: 1600,
    size: 3,
    los: 7.0,
    researches: [
      'dressedStonework',
      'vaultedButtresses',
      'leadTargetSight',
      'baseDefenseSlits',
      'blackpowder',
      'siegeCraft',
    ],
    assetKey: 'building_academy',
    aspectRatioKey: 'assetAcademyAspectRatio',
    renderScale: 1.5,
    tooltip: 'Researches Dressed Stonework, Vaulted Buttresses, Lead-Target Sight, Base-Defense Slits, Blackpowder & Siege Craft.',
  },
  garrisonHall: {
    id: 'garrisonHall',
    name: 'Garrison Hall',
    shortName: 'Garrison',
    era: 0,
    buildCategory: 'military',
    cost: {wood: 175},
    buildTime: 15,
    maxHp: 1350,
    size: 3,
    los: 6.5,
    trains: ['swordsman', 'lancer', 'swiftRunner'],
    researches: [
      'tierSwordsman',
      'tierBroadsword',
      'tierRoyalGuard',
      'tierGlaiveGuard',
      'tierPolearmMaster',
      'tierTalonRunner',
    ],
    assetKey: 'building_garrison_hall',
    aspectRatioKey: 'assetGarrisonHallAspectRatio',
    renderScale: 1.48,
    tooltip: 'Trains Swordsmen, anti-cavalry Lancers, and fast Swift Runners.',
  },
  fletcherYard: {
    id: 'fletcherYard',
    name: 'Fletcher Yard',
    shortName: 'Fletcher',
    era: 1,
    buildCategory: 'military',
    cost: {wood: 175},
    buildTime: 15,
    maxHp: 1300,
    size: 3,
    los: 6.5,
    trains: ['bowman', 'javelineer', 'mountedArcher', 'matchlockMarksman'],
    researches: [
      'tierMarksman',
      'tierSteelbow',
      'tierShieldJavelineer',
      'tierArmoredHorseArcher',
    ],
    assetKey: 'building_fletcher_yard',
    aspectRatioKey: 'assetFletcherYardAspectRatio',
    renderScale: 1.48,
    tooltip: 'Trains Bowmen, Javelineers, Mounted Archers, and Sovereign Matchlock Marksmen.',
  },
  paddock: {
    id: 'paddock',
    name: 'Cavalry Paddock',
    shortName: 'Paddock',
    era: 1,
    buildCategory: 'military',
    cost: {wood: 175},
    buildTime: 15,
    maxHp: 1350,
    size: 3,
    los: 6.5,
    trains: ['outrider', 'heavyLancer', 'dromedaryRider', 'warTusker'],
    researches: [
      'tierSwiftOutrider',
      'tierVanguardRider',
      'tierIronCharger',
      'tierCrownLancer',
      'tierHeavyDromedary',
      'tierIroncladTusker',
    ],
    assetKey: 'building_paddock',
    aspectRatioKey: 'assetPaddockAspectRatio',
    renderScale: 1.54,
    tooltip: 'Trains Outriders, Lancer Knights, anti-cavalry Dromedary Riders, and trample War Tuskers.',
  },
  artificerYard: {
    id: 'artificerYard',
    name: 'Artificer Yard',
    shortName: 'Artificer',
    era: 2,
    buildCategory: 'military',
    cost: {wood: 200},
    buildTime: 18,
    maxHp: 1500,
    size: 3,
    los: 6.5,
    trains: ['ironcladRam', 'stoneHurler', 'boltThrower', 'fieldBombard'],
    researches: ['tierIronHurler', 'tierGreatHurler', 'tierHeavyBoltThrower'],
    assetKey: 'building_artificer_yard',
    aspectRatioKey: 'assetArtificerYardAspectRatio',
    renderScale: 1.48,
    tooltip: 'Constructs Ironclad Rams, Stone/Great Hurlers, Heavy Bolt Throwers, and Field Bombards.',
  },
  lorehall: {
    id: 'lorehall',
    name: 'Citadel Lorehall',
    shortName: 'Lorehall',
    era: 2,
    buildCategory: 'military',
    cost: {wood: 175},
    buildTime: 16,
    maxHp: 1450,
    size: 3,
    los: 7.0,
    trains: ['lorekeeper'],
    assetKey: 'building_lorehall',
    aspectRatioKey: 'assetLorehallAspectRatio',
    renderScale: 1.38,
    tooltip: 'Trains Lorekeepers & houses Golden Crownstones (+30 Gold/min each; hold all 5 for 200s to win!).',
  },
  citadel: {
    id: 'citadel',
    name: 'Highland Citadel',
    shortName: 'Citadel',
    era: 2,
    buildCategory: 'military',
    cost: {stone: 650},
    buildTime: 32,
    maxHp: 4600,
    size: 4,
    los: 11.5,
    popBonus: 20,
    attack: 13,
    attackRange: 9.0,
    minAttackRange: 1.4,
    attackRate: 1.35,
    garrisonCap: 15,
    trains: ['warbow', 'powderSapper', 'catapult'],
    assetKey: 'building_citadel',
    aspectRatioKey: 'assetCitadelAspectRatio',
    renderScale: 1.56,
    tooltip: 'Monumental fortress firing heavy arrow volleys. Trains House Unique Unit, Powder Sappers & Catapults.',
  },
  stoneSpire: {
    id: 'stoneSpire',
    name: 'Stone Spire',
    shortName: 'Spire',
    era: 1,
    buildCategory: 'military',
    cost: {wood: 50, stone: 125},
    buildTime: 16,
    maxHp: 1150,
    size: 1,
    los: 10.0,
    attack: 8,
    attackRange: 8.0,
    minAttackRange: 1.2,
    attackRate: 1.5,
    garrisonCap: 5,
    assetKey: 'building_stone_spire',
    aspectRatioKey: 'assetStoneSpireAspectRatio',
    renderScale: 2.05,
    tooltip: 'Defensive Frontier tower firing arrows at approaching foes.',
  },
  lookoutPost: {
    id: 'lookoutPost',
    name: 'Lookout Post',
    shortName: 'Lookout',
    era: 0,
    buildCategory: 'military',
    cost: {wood: 25, stone: 5},
    buildTime: 6,
    maxHp: 420,
    size: 1,
    los: 12.5,
    tooltip: 'Wide-vision wooden beacon spire that clears Fog of War.',
  },
  timberFence: {
    id: 'timberFence',
    name: 'Timber Fence',
    shortName: 'Fence',
    era: 0,
    buildCategory: 'military',
    cost: {wood: 5},
    buildTime: 3,
    maxHp: 300,
    size: 1,
    los: 3.0,
    isWall: true,
    tooltip: 'Quick timber barrier to funnel early raids.',
  },
  fortressWall: {
    id: 'fortressWall',
    name: 'Fortress Wall',
    shortName: 'Wall',
    era: 1,
    buildCategory: 'military',
    cost: {stone: 5},
    buildTime: 4,
    maxHp: 1500,
    size: 1,
    los: 3.5,
    isWall: true,
    tooltip: 'Heavy dressed-stone barrier blocking enemy ground movement.',
  },
  fortressGate: {
    id: 'fortressGate',
    name: 'Fortress Gate',
    shortName: 'Gate',
    era: 1,
    buildCategory: 'military',
    cost: {stone: 30},
    buildTime: 7,
    maxHp: 2100,
    size: 2,
    los: 4.5,
    isWall: true,
    isGate: true,
    tooltip: 'Reinforced stone gate that opens automatically for friendly units.',
  },
  grandMonument: {
    id: 'grandMonument',
    name: 'Grand Monument',
    shortName: 'Monument',
    era: 3,
    buildCategory: 'civic',
    cost: {wood: 1000, stone: 1000, gold: 1000},
    buildTime: 65,
    maxHp: 5200,
    size: 4,
    los: 10.5,
    assetKey: 'building_grand_monument',
    aspectRatioKey: 'assetGrandMonumentAspectRatio',
    renderScale: 1.5,
    tooltip:
      'Sovereign-Era monumental pavilion (1000W/1000S/1000G). Defend it intact for 200 seconds to win in Standard Victory mode!',
  },
};

export type TechId =
  | 'meleeAtk1'
  | 'meleeAtk2'
  | 'meleeAtk3'
  | 'rangedAtk1'
  | 'rangedAtk2'
  | 'rangedAtk3'
  | 'infArmor1'
  | 'infArmor2'
  | 'infArmor3'
  | 'cavArmor1'
  | 'cavArmor2'
  | 'cavArmor3'
  | 'rngArmor1'
  | 'rngArmor2'
  | 'rngArmor3'
  | 'dressedStonework'
  | 'vaultedButtresses'
  | 'leadTargetSight'
  | 'baseDefenseSlits'
  | 'blackpowder'
  | 'siegeCraft'
  | 'techWovenDriftNets'
  | 'techHullPitching'
  | 'techSlipwayYard'
  | 'techMasterJoinery'
  | 'tierBattleCutter'
  | 'tierRoyalCaravel'
  | 'tierBrimstoneBarge'
  | 'tierSwiftFlameBarge'
  | 'tierBlastKetch'
  | 'tierGrandBlastKetch'
  | 'tierGrandBombardCaravel'
  | 'tierSwordsman'
  | 'tierBroadsword'
  | 'tierRoyalGuard'
  | 'tierGlaiveGuard'
  | 'tierPolearmMaster'
  | 'tierTalonRunner'
  | 'tierMarksman'
  | 'tierSteelbow'
  | 'tierShieldJavelineer'
  | 'tierArmoredHorseArcher'
  | 'tierSwiftOutrider'
  | 'tierVanguardRider'
  | 'tierIronCharger'
  | 'tierCrownLancer'
  | 'tierHeavyDromedary'
  | 'tierIroncladTusker'
  | 'tierIronHurler'
  | 'tierGreatHurler'
  | 'tierHeavyBoltThrower';

export interface TechDef {
  id: TechId;
  name: string;
  shortName: string;
  era: EraIndex;
  cost: CostBundle;
  researchTime: number;
  requires?: TechId;
  effect: string;
}

export const TECH_DEFS: Record<TechId, TechDef> = {
  meleeAtk1: {
    id: 'meleeAtk1',
    name: 'Forged Edges',
    shortName: 'Melee I',
    era: 1,
    cost: {food: 150},
    researchTime: 13,
    effect: '+1 Melee Attack for Infantry & Cavalry (Tier 1/3)',
  },
  meleeAtk2: {
    id: 'meleeAtk2',
    name: 'Tempered Steel',
    shortName: 'Melee II',
    era: 2,
    cost: {food: 220, gold: 120},
    researchTime: 16,
    requires: 'meleeAtk1',
    effect: '+1 Melee Attack for Infantry & Cavalry (Tier 2/3)',
  },
  meleeAtk3: {
    id: 'meleeAtk3',
    name: 'Sovereign Blades',
    shortName: 'Melee III',
    era: 3,
    cost: {food: 275, gold: 225},
    researchTime: 20,
    requires: 'meleeAtk2',
    effect: '+1 Melee Attack for Infantry & Cavalry (Tier 3/3)',
  },
  rangedAtk1: {
    id: 'rangedAtk1',
    name: 'Fletched Shafts',
    shortName: 'Ranged I',
    era: 1,
    cost: {food: 100, gold: 50},
    researchTime: 13,
    effect: '+1 Attack & +1 Range for archers, javelineers, towers, Keep Halls, Citadels, War Cutters & Dragonships',
  },
  rangedAtk2: {
    id: 'rangedAtk2',
    name: 'Steel Bodkins',
    shortName: 'Ranged II',
    era: 2,
    cost: {food: 200, gold: 100},
    researchTime: 16,
    requires: 'rangedAtk1',
    effect: '+1 Attack & +1 Range for archers, javelineers, towers, Keep Halls, Citadels, War Cutters & Dragonships',
  },
  rangedAtk3: {
    id: 'rangedAtk3',
    name: 'Recurve Bracing',
    shortName: 'Ranged III',
    era: 3,
    cost: {food: 300, gold: 200},
    researchTime: 20,
    requires: 'rangedAtk2',
    effect: '+1 Attack & +1 Range for archers, javelineers, towers, Keep Halls, Citadels, War Cutters & Dragonships',
  },
  infArmor1: {
    id: 'infArmor1',
    name: 'Padded Brigandine',
    shortName: 'Inf Arm I',
    era: 1,
    cost: {food: 100},
    researchTime: 13,
    effect: '+1/+1 Melee & Pierce Armor for Infantry (Tier 1/3)',
  },
  infArmor2: {
    id: 'infArmor2',
    name: 'Chain Hauberks',
    shortName: 'Inf Arm II',
    era: 2,
    cost: {food: 200, gold: 100},
    researchTime: 16,
    requires: 'infArmor1',
    effect: '+1/+1 Melee & Pierce Armor for Infantry (Tier 2/3)',
  },
  infArmor3: {
    id: 'infArmor3',
    name: 'Highland Plate',
    shortName: 'Inf Arm III',
    era: 3,
    cost: {food: 300, gold: 150},
    researchTime: 20,
    requires: 'infArmor2',
    effect: '+1/+2 Melee & Pierce Armor for Infantry (Tier 3/3)',
  },
  cavArmor1: {
    id: 'cavArmor1',
    name: 'Scale Barding',
    shortName: 'Cav Arm I',
    era: 1,
    cost: {food: 150},
    researchTime: 13,
    effect: '+1/+1 Melee & Pierce Armor for Cavalry (Tier 1/3)',
  },
  cavArmor2: {
    id: 'cavArmor2',
    name: 'Chain Barding',
    shortName: 'Cav Arm II',
    era: 2,
    cost: {food: 250, gold: 150},
    researchTime: 16,
    requires: 'cavArmor1',
    effect: '+1/+1 Melee & Pierce Armor for Cavalry (Tier 2/3)',
  },
  cavArmor3: {
    id: 'cavArmor3',
    name: 'Plate Barding',
    shortName: 'Cav Arm III',
    era: 3,
    cost: {food: 350, gold: 200},
    researchTime: 20,
    requires: 'cavArmor2',
    effect: '+2/+2 Melee & Pierce Armor for Cavalry (Tier 3/3)',
  },
  rngArmor1: {
    id: 'rngArmor1',
    name: 'Stitched Leather',
    shortName: 'Rng Arm I',
    era: 1,
    cost: {food: 100},
    researchTime: 13,
    effect: '+1/+1 Melee & Pierce Armor for Ranged (Tier 1/3)',
  },
  rngArmor2: {
    id: 'rngArmor2',
    name: 'Reinforced Gambeson',
    shortName: 'Rng Arm II',
    era: 2,
    cost: {food: 150, gold: 150},
    researchTime: 16,
    requires: 'rngArmor1',
    effect: '+1/+1 Melee & Pierce Armor for Ranged (Tier 2/3)',
  },
  rngArmor3: {
    id: 'rngArmor3',
    name: 'Ringed Mail',
    shortName: 'Rng Arm III',
    era: 3,
    cost: {food: 250, gold: 250},
    researchTime: 20,
    requires: 'rngArmor2',
    effect: '+1/+2 Melee & Pierce Armor for Ranged (Tier 3/3)',
  },
  dressedStonework: {
    id: 'dressedStonework',
    name: 'Dressed Stonework',
    shortName: 'Stonework',
    era: 2,
    cost: {food: 150, wood: 175},
    researchTime: 16,
    effect: '+10% Building Max HP & +1/+1 Building Armor',
  },
  vaultedButtresses: {
    id: 'vaultedButtresses',
    name: 'Vaulted Buttresses',
    shortName: 'Buttresses',
    era: 3,
    cost: {food: 300, wood: 200},
    researchTime: 20,
    requires: 'dressedStonework',
    effect: '+10% additional Building Max HP & +1/+1 Building Armor',
  },
  leadTargetSight: {
    id: 'leadTargetSight',
    name: 'Lead-Target Sight',
    shortName: 'Lead Sight',
    era: 2,
    cost: {wood: 300, gold: 175},
    researchTime: 20,
    effect: 'Arrows, War Cutters & Dragonships predictively lead moving targets',
  },
  baseDefenseSlits: {
    id: 'baseDefenseSlits',
    name: 'Base-Defense Slits',
    shortName: 'Base Slits',
    era: 2,
    cost: {food: 200, stone: 100},
    researchTime: 18,
    effect: 'Stone Spires & Citadels fire at adjacent units at their base (removes minimum range)',
  },
  blackpowder: {
    id: 'blackpowder',
    name: 'Blackpowder',
    shortName: 'Blackpowder',
    era: 3,
    cost: {food: 300, gold: 200},
    researchTime: 22,
    effect: '+1 missile attack and unlocks Matchlock Marksman, Field Bombard & Bombard Caravel',
  },
  siegeCraft: {
    id: 'siegeCraft',
    name: 'Siege Craft',
    shortName: 'Siege Craft',
    era: 3,
    cost: {food: 500, wood: 600},
    researchTime: 22,
    effect: '+1 Range to all Siege engines and +20% bonus damage vs buildings',
  },
  techWovenDriftNets: {
    id: 'techWovenDriftNets',
    name: 'Woven Drift Nets',
    shortName: 'Drift Nets',
    era: 2,
    cost: {food: 150, wood: 200},
    researchTime: 16,
    effect: '+25% faster Fishing Skiff gathering & Fish Weir harvest rate',
  },
  techHullPitching: {
    id: 'techHullPitching',
    name: 'Hull Pitching',
    shortName: 'Hull Pitch',
    era: 2,
    cost: {food: 250, gold: 150},
    researchTime: 18,
    effect: '+1 Pierce Armor for all ships & +5 Transport Barge capacity (5 → 10)',
  },
  techSlipwayYard: {
    id: 'techSlipwayYard',
    name: 'Slipway Yard',
    shortName: 'Slipway Yard',
    era: 3,
    cost: {food: 600, gold: 400},
    researchTime: 22,
    requires: 'techHullPitching',
    effect: '+15% faster ship movement speed & +10 Transport Barge capacity (10 → 20)',
  },
  techMasterJoinery: {
    id: 'techMasterJoinery',
    name: 'Master Joinery',
    shortName: 'Joinery',
    era: 3,
    cost: {food: 1000, wood: 0, gold: 300},
    researchTime: 24,
    effect: '-20% Wood cost on ships & +35% faster Timber Wharf training',
  },
  tierBattleCutter: {
    id: 'tierBattleCutter',
    name: 'Battle Cutter',
    shortName: 'Battle Cutter',
    era: 2,
    cost: {food: 230, gold: 100},
    researchTime: 16,
    effect: 'Upgrades War Cutters to Battle Cutters (+HP, +Atk, +Range, twin arrow volley)',
  },
  tierRoyalCaravel: {
    id: 'tierRoyalCaravel',
    name: 'Royal Caravel',
    shortName: 'Royal Caravel',
    era: 3,
    cost: {food: 400, gold: 315},
    researchTime: 20,
    requires: 'tierBattleCutter',
    effect: 'Upgrades Battle Cutters to Royal Caravels (heavy triple-arrow broadside)',
  },
  tierBrimstoneBarge: {
    id: 'tierBrimstoneBarge',
    name: 'Brimstone Barge',
    shortName: 'Brimstone',
    era: 2,
    cost: {food: 230, gold: 100},
    researchTime: 16,
    effect: 'Upgrades Flame Barges to Brimstone Barges (+HP, +Pierce Armor, hotter flame)',
  },
  tierSwiftFlameBarge: {
    id: 'tierSwiftFlameBarge',
    name: 'Swift Flame Barge',
    shortName: 'Swift Flame',
    era: 3,
    cost: {wood: 280, gold: 250},
    researchTime: 20,
    requires: 'tierBrimstoneBarge',
    effect: 'Upgrades Brimstone Barges to Swift Flame Barges (high speed & heavy flame stream)',
  },
  tierBlastKetch: {
    id: 'tierBlastKetch',
    name: 'Blast Ketch',
    shortName: 'Blast Ketch',
    era: 2,
    cost: {food: 230, gold: 100},
    researchTime: 16,
    effect: 'Upgrades Powder Skiffs to Blast Ketches (+HP, +Blast Damage, wider splash)',
  },
  tierGrandBlastKetch: {
    id: 'tierGrandBlastKetch',
    name: 'Grand Blast Ketch',
    shortName: 'Grand Ketch',
    era: 3,
    cost: {wood: 200, gold: 300},
    researchTime: 20,
    requires: 'tierBlastKetch',
    effect: 'Upgrades Blast Ketches to Grand Blast Ketches (devastating naval explosion)',
  },
  tierGrandBombardCaravel: {
    id: 'tierGrandBombardCaravel',
    name: 'Grand Bombard Caravel',
    shortName: 'Grand Bombard',
    era: 3,
    cost: {wood: 525, gold: 500},
    researchTime: 22,
    requires: 'blackpowder',
    effect: 'Upgrades Bombard Caravels to Grand Bombard Caravels (+Range, +Siege Splash)',
  },
  tierSwordsman: {
    id: 'tierSwordsman',
    name: 'Swordsman Training',
    shortName: 'Swordsman',
    era: 1,
    cost: {food: 100, gold: 40},
    researchTime: 12,
    effect: 'Upgrades Footmen to Swordsmen',
  },
  tierBroadsword: {
    id: 'tierBroadsword',
    name: 'Broadsword Drill',
    shortName: 'Broadsword',
    era: 2,
    cost: {food: 200, gold: 65},
    researchTime: 16,
    requires: 'tierSwordsman',
    effect: 'Upgrades Swordsmen to Broadswords',
  },
  tierRoyalGuard: {
    id: 'tierRoyalGuard',
    name: 'Royal Guard Charter',
    shortName: 'Royal Guard',
    era: 3,
    cost: {food: 500, gold: 250},
    researchTime: 20,
    requires: 'tierBroadsword',
    effect: 'Upgrades Broadswords to Royal Guards',
  },
  tierGlaiveGuard: {
    id: 'tierGlaiveGuard',
    name: 'Glaive Guard',
    shortName: 'Glaive',
    era: 2,
    cost: {food: 215, gold: 90},
    researchTime: 16,
    effect: 'Upgrades Lancers to Glaive Guards',
  },
  tierPolearmMaster: {
    id: 'tierPolearmMaster',
    name: 'Polearm Master',
    shortName: 'Polearm',
    era: 3,
    cost: {food: 300, gold: 400},
    researchTime: 20,
    requires: 'tierGlaiveGuard',
    effect: 'Upgrades Glaive Guards to Polearm Masters',
  },
  tierMarksman: {
    id: 'tierMarksman',
    name: 'Marksman Volley',
    shortName: 'Marksman',
    era: 2,
    cost: {food: 125, gold: 75},
    researchTime: 14,
    effect: 'Upgrades Bowmen to Marksmen',
  },
  tierSteelbow: {
    id: 'tierSteelbow',
    name: 'Steelbow Tension',
    shortName: 'Steelbow',
    era: 3,
    cost: {food: 350, gold: 250},
    researchTime: 18,
    requires: 'tierMarksman',
    effect: 'Upgrades Marksmen to Steelbows',
  },
  tierShieldJavelineer: {
    id: 'tierShieldJavelineer',
    name: 'Shield Javelineer',
    shortName: 'Shield Jav',
    era: 2,
    cost: {wood: 200, gold: 100},
    researchTime: 16,
    effect: 'Upgrades Javelineers to Shield Javelineers',
  },
  tierSwiftOutrider: {
    id: 'tierSwiftOutrider',
    name: 'Swift Outrider',
    shortName: 'Swift Rider',
    era: 2,
    cost: {food: 150, gold: 50},
    researchTime: 14,
    effect: 'Upgrades Outriders to Swift Outriders',
  },
  tierVanguardRider: {
    id: 'tierVanguardRider',
    name: 'Vanguard Rider',
    shortName: 'Vanguard',
    era: 3,
    cost: {food: 450, gold: 400},
    researchTime: 20,
    requires: 'tierSwiftOutrider',
    effect: 'Upgrades Swift Outriders to elite Vanguard Riders',
  },
  tierIronCharger: {
    id: 'tierIronCharger',
    name: 'Iron Charger',
    shortName: 'Iron Charger',
    era: 3,
    cost: {food: 300, gold: 250},
    researchTime: 18,
    effect: 'Upgrades Lancer Knights to Iron Chargers',
  },
  tierCrownLancer: {
    id: 'tierCrownLancer',
    name: 'Crown Lancer',
    shortName: 'Crown Lancer',
    era: 3,
    cost: {food: 650, gold: 450},
    researchTime: 24,
    requires: 'tierIronCharger',
    effect: 'Upgrades Iron Chargers to Crown Lancers',
  },
  tierTalonRunner: {
    id: 'tierTalonRunner',
    name: 'Talon Runner',
    shortName: 'Talon Run',
    era: 2,
    cost: {food: 200, gold: 200},
    researchTime: 16,
    effect: 'Upgrades Swift Runners to Talon Runners (+HP, +Atk, +Pierce Armor & Speed)',
  },
  tierArmoredHorseArcher: {
    id: 'tierArmoredHorseArcher',
    name: 'Armored Horse Archer',
    shortName: 'Arm Horse',
    era: 3,
    cost: {food: 450, gold: 300},
    researchTime: 20,
    effect: 'Upgrades Mounted Archers to Armored Horse Archers (+HP, +Atk, +Range & Armor)',
  },
  tierHeavyDromedary: {
    id: 'tierHeavyDromedary',
    name: 'Heavy Dromedary',
    shortName: 'Hvy Drom',
    era: 3,
    cost: {food: 325, gold: 360},
    researchTime: 18,
    effect: 'Upgrades Dromedary Riders to Heavy Dromedaries (+HP, +Anti-Cavalry Bonus & Armor)',
  },
  tierIroncladTusker: {
    id: 'tierIroncladTusker',
    name: 'Ironclad Tusker',
    shortName: 'Iron Tusker',
    era: 3,
    cost: {food: 650, gold: 450},
    researchTime: 22,
    effect: 'Upgrades War Tuskers to Ironclad Tuskers (+HP, +Armor & wider trample splash)',
  },
  tierIronHurler: {
    id: 'tierIronHurler',
    name: 'Iron Hurler',
    shortName: 'Iron Hurler',
    era: 3,
    cost: {food: 450, gold: 300},
    researchTime: 18,
    effect: 'Upgrades Stone Hurlers to Iron Hurlers (+HP, +Damage & wider splash)',
  },
  tierGreatHurler: {
    id: 'tierGreatHurler',
    name: 'Great Hurler',
    shortName: 'Great Hurler',
    era: 3,
    cost: {food: 700, gold: 500},
    researchTime: 22,
    requires: 'tierIronHurler',
    effect: 'Upgrades Iron Hurlers to Great Hurlers whose boulders clear Forest trees to carve flanking passes!',
  },
  tierHeavyBoltThrower: {
    id: 'tierHeavyBoltThrower',
    name: 'Heavy Bolt Thrower',
    shortName: 'Hvy Bolt',
    era: 3,
    cost: {food: 500, wood: 450},
    researchTime: 18,
    effect: 'Upgrades Bolt Throwers to Heavy Bolt Throwers (+HP, +Pierce Damage & Range)',
  },
};

export const SETTLEMENT_ERA_BUILDINGS: BuildingTypeId[] = [
  'cottage',
  'granary',
  'sawmill',
  'oreDepot',
  'timberWharf',
  'garrisonHall',
  'timberFence',
  'lookoutPost',
];

export const FRONTIER_ERA_BUILDINGS: BuildingTypeId[] = [
  'cropland',
  'fletcherYard',
  'paddock',
  'forgeworks',
  'tradePost',
  'stoneSpire',
  'fortressWall',
  'fortressGate',
];

export const BASTION_ERA_BUILDINGS: BuildingTypeId[] = [
  'citadel',
  'artificerYard',
  'lorehall',
  'academy',
];

export interface RegionalBuildingAssetSpec {
  assetKey: string;
  aspectRatioKey: ConfigKey;
  isDedicatedRegional: boolean;
  cleanGreenFringe?: boolean;
  cleanCyanShadow?: boolean;
  preserveJadeRoof?: boolean;
}

/**
 * Resolves the exact high-resolution painted building PNG for every `(BuildingTypeId, ArchitectureSetId)`.
 * Keep Hall, Citadel, Cottage, and Garrison Hall map to 16 dedicated dynasty-specific painted PNGs
 * across Mediterranean, East Asian, South Asian, Mesoamerican, and Western European sets;
 * secondary painted buildings inherit bold regional raster masonry & roof color grading.
 */
export function resolveRegionalBuildingAsset(
  type: BuildingTypeId,
  archSet: ArchitectureSetId,
): RegionalBuildingAssetSpec | null {
  if (type === 'keepHall') {
    if (archSet === 'mediterranean') {
      return {assetKey: 'building_keep_mediterranean', aspectRatioKey: 'assetKeepMediterraneanAspectRatio', isDedicatedRegional: true};
    }
    if (archSet === 'east_asian') {
      return {assetKey: 'building_keep_east_asian', aspectRatioKey: 'assetKeepEastAsianAspectRatio', isDedicatedRegional: true, preserveJadeRoof: true};
    }
    if (archSet === 'south_asian') {
      return {assetKey: 'building_keep_south_asian', aspectRatioKey: 'assetKeepSouthAsianAspectRatio', isDedicatedRegional: true};
    }
    if (archSet === 'mesoamerican') {
      return {assetKey: 'building_keep_mesoamerican', aspectRatioKey: 'assetKeepMesoamericanAspectRatio', isDedicatedRegional: true, cleanCyanShadow: true};
    }
    return {assetKey: 'building_keep_hall', aspectRatioKey: 'assetKeepHallAspectRatio', isDedicatedRegional: true};
  }
  if (type === 'citadel') {
    if (archSet === 'mediterranean') {
      return {assetKey: 'building_citadel_mediterranean', aspectRatioKey: 'assetCitadelMediterraneanAspectRatio', isDedicatedRegional: true};
    }
    if (archSet === 'east_asian') {
      return {assetKey: 'building_citadel_east_asian', aspectRatioKey: 'assetCitadelEastAsianAspectRatio', isDedicatedRegional: true, preserveJadeRoof: true};
    }
    if (archSet === 'south_asian') {
      return {assetKey: 'building_citadel_south_asian', aspectRatioKey: 'assetCitadelSouthAsianAspectRatio', isDedicatedRegional: true};
    }
    if (archSet === 'mesoamerican') {
      return {assetKey: 'building_citadel_mesoamerican', aspectRatioKey: 'assetCitadelMesoamericanAspectRatio', isDedicatedRegional: true};
    }
    return {assetKey: 'building_citadel', aspectRatioKey: 'assetCitadelAspectRatio', isDedicatedRegional: true};
  }
  if (type === 'cottage') {
    if (archSet === 'mediterranean') {
      return {assetKey: 'building_cottage_mediterranean', aspectRatioKey: 'assetCottageMediterraneanAspectRatio', isDedicatedRegional: true};
    }
    if (archSet === 'east_asian') {
      return {assetKey: 'building_cottage_east_asian', aspectRatioKey: 'assetCottageEastAsianAspectRatio', isDedicatedRegional: true, preserveJadeRoof: true};
    }
    if (archSet === 'south_asian') {
      return {assetKey: 'building_cottage_south_asian', aspectRatioKey: 'assetCottageSouthAsianAspectRatio', isDedicatedRegional: true};
    }
    if (archSet === 'mesoamerican') {
      return {assetKey: 'building_cottage_mesoamerican', aspectRatioKey: 'assetCottageMesoamericanAspectRatio', isDedicatedRegional: true};
    }
    return {assetKey: 'building_cottage', aspectRatioKey: 'assetCottageAspectRatio', isDedicatedRegional: true};
  }
  if (type === 'garrisonHall') {
    if (archSet === 'mediterranean') {
      return {assetKey: 'building_barracks_mediterranean', aspectRatioKey: 'assetBarracksMediterraneanAspectRatio', isDedicatedRegional: true, cleanCyanShadow: true};
    }
    if (archSet === 'east_asian') {
      return {assetKey: 'building_barracks_east_asian', aspectRatioKey: 'assetBarracksEastAsianAspectRatio', isDedicatedRegional: true, preserveJadeRoof: true};
    }
    if (archSet === 'south_asian') {
      return {assetKey: 'building_barracks_south_asian', aspectRatioKey: 'assetBarracksSouthAsianAspectRatio', isDedicatedRegional: true, cleanGreenFringe: true};
    }
    if (archSet === 'mesoamerican') {
      return {assetKey: 'building_barracks_mesoamerican', aspectRatioKey: 'assetBarracksMesoamericanAspectRatio', isDedicatedRegional: true};
    }
    return {assetKey: 'building_garrison_hall', aspectRatioKey: 'assetGarrisonHallAspectRatio', isDedicatedRegional: true};
  }

  const def = BUILDING_DEFS[type];
  if (def.assetKey && def.aspectRatioKey) {
    return {
      assetKey: def.assetKey,
      aspectRatioKey: def.aspectRatioKey,
      isDedicatedRegional: archSet === 'western',
    };
  }
  return null;
}
