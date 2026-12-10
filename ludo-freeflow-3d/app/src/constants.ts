import {MUSIC_CATALOG, MUSIC_TRACK_ORDER} from './themeCatalog';
import {MusicTrack} from './utils/helper';

export {
  applyForgeSignature,
  BOARD_SKIN_ORDER,
  BOARD_SKINS,
  createRandomForgeSignature,
  DICE_ANIM_LABELS,
  DICE_STYLE_ORDER,
  DICE_STYLES,
  getDiceAnimForDiceStyle,
  MOVE_ANIM_LABELS,
  MUSIC_CATALOG,
  MUSIC_TRACK_ORDER,
  PIECE_STYLE_ORDER,
  PIECE_STYLES,
  playThemeSfx,
  type BoardSkinConfig,
  type DiceStyleConfig,
  type MusicTrackCatalogItem,
  type PieceStyleMeta,
} from './themeCatalog';

/** Visual theme palette & typography for Gilded Ludo. */
export const THEME = {
  fontDisplay: "'Cinzel', Georgia, serif",
  fontBody: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
  gold: '#e6b85c',
  goldLight: '#f8df9d',
  goldDark: '#9a6b24',
  mahogany: '#2d1610',
  mahoganyLight: '#4a251b',
  ivory: '#f6efe2',
  ivoryTileAlt: '#ece1cd',
  felt: '#183d2e',
  factions: [
    {
      id: 0,
      name: 'Ruby Crown',
      shortName: 'You',
      primary: '#cf2536',
      light: '#f6606e',
      dark: '#6e0d17',
      tileTint: '#f2b8be',
      emissive: '#ff3344',
      hudBg: 'bg-rose-950/90',
      hudBorder: 'border-rose-400/60',
      hudText: 'text-rose-200',
      dotHex: '#e63946',
      isHuman: true,
      personality: 'human' as const,
    },
    {
      id: 1,
      name: 'Sapphire Fox',
      shortName: 'Sapphire',
      primary: '#2368b5',
      light: '#60a8f5',
      dark: '#10345c',
      tileTint: '#bdd8f5',
      emissive: '#3b82f6',
      hudBg: 'bg-blue-950/90',
      hudBorder: 'border-blue-400/60',
      hudText: 'text-blue-200',
      dotHex: '#3b82f6',
      isHuman: false,
      personality: 'hunter' as const,
    },
    {
      id: 2,
      name: 'Emerald Guard',
      shortName: 'Emerald',
      primary: '#19915d',
      light: '#4cd99a',
      dark: '#0d4d32',
      tileTint: '#b9e8d0',
      emissive: '#22c55e',
      hudBg: 'bg-emerald-950/90',
      hudBorder: 'border-emerald-400/60',
      hudText: 'text-emerald-200',
      dotHex: '#22c55e',
      isHuman: false,
      personality: 'guardian' as const,
    },
    {
      id: 3,
      name: 'Amber Swift',
      shortName: 'Amber',
      primary: '#de8e12',
      light: '#fac44d',
      dark: '#7a4906',
      tileTint: '#f8e0a6',
      emissive: '#f59e0b',
      hudBg: 'bg-amber-950/90',
      hudBorder: 'border-amber-400/60',
      hudText: 'text-amber-200',
      dotHex: '#f59e0b',
      isHuman: false,
      personality: 'sprinter' as const,
    },
  ],
} as const;

export const TOTAL_LEVELS = 3;

export const LEVEL_INFO = [
  {
    level: 1,
    name: 'Courtyard Match',
    subtitle: 'Sunlit Marble Terrace',
    aiSmartness: 0.65,
    winBonus: 500,
  },
  {
    level: 2,
    name: 'Grand Salon',
    subtitle: 'Tactical Rivals Awaken',
    aiSmartness: 0.85,
    winBonus: 800,
  },
  {
    level: 3,
    name: 'Royal Championship',
    subtitle: 'Master Court Finale',
    aiSmartness: 1.0,
    winBonus: 1200,
  },
] as const;

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Ludo Freeflow',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // --- Camera ---
  fov: {
    value: 44,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 30,
    max: 75,
    step: 2,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 15.5,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 14.5,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },

  // --- Visuals / Theme ---
  backgroundColor: {
    value: '#e6d5b8',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#e6b85c',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: 'Cinzel',
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },
  ambientColor: {
    value: '#fff3db',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.65,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 1.5,
    max: 4.0,
    step: 0.1,
  },
  sunColor: {
    value: '#fff4d8',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 3.8,
    type: 'number',
    label: 'Sun Intensity',
    group: 'Visuals',
    min: 2.0,
    max: 8.0,
    step: 0.2,
  },
  hemiSkyColor: {
    value: '#fff6e0',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#8c6239',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.15,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.4,
    max: 2.0,
    step: 0.1,
  },

  // --- Physics ---
  gravity: {
    value: -26,
    type: 'number',
    label: 'Dice Gravity',
    group: 'Physics',
    min: -40,
    max: -10,
    step: 2,
  },
  diceThrowStrength: {
    value: 8.5,
    type: 'number',
    label: 'Dice Throw Impulse',
    group: 'Physics',
    min: 5,
    max: 14,
    step: 0.5,
  },

  // --- Rules & Pace ---
  pawnHopDuration: {
    value: 0.17,
    type: 'number',
    label: 'Pawn Hop Speed (s)',
    group: 'Rules',
    min: 0.1,
    max: 0.35,
    step: 0.01,
  },
  aiThinkDelay: {
    value: 0.45,
    type: 'number',
    label: 'AI Think Delay (s)',
    group: 'Rules',
    min: 0.2,
    max: 1.2,
    step: 0.05,
  },
  capturePoints: {
    value: 150,
    type: 'number',
    label: 'Capture Points',
    group: 'Rules',
    min: 50,
    max: 300,
    step: 25,
  },
  homeFinishPoints: {
    value: 250,
    type: 'number',
    label: 'Home Finish Points',
    group: 'Rules',
    min: 100,
    max: 500,
    step: 50,
  },
  autoMoveSingleOption: {
    value: true,
    type: 'boolean',
    label: 'Auto-Move Forced Pawn',
    group: 'Rules',
  },

  // --- Controls ---
  orbitSensitivity: {
    value: 0.006,
    type: 'number',
    label: 'Orbit Drag Sensitivity',
    group: 'CONTROLS',
    min: 0.002,
    max: 0.015,
    step: 0.001,
  },
  touchHitRadiusBoost: {
    value: 0.58,
    type: 'number',
    label: 'Touch Hit Radius',
    group: 'CONTROLS',
    min: 0.4,
    max: 0.8,
    step: 0.02,
  },

  // --- System ---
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

  // --- Audio (12 commercial-use royalty-free built-in library tracks) ---
  defaultMusicVolume: {
    value: 0.24,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
    min: 0,
    max: 0.6,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
    min: 0,
    max: 1.0,
    step: 0.05,
  },
  backgroundMusicUrl: {
    value: MUSIC_CATALOG.stadium_rush.url,
    type: 'string',
    label: 'Background Music URL',
    group: 'AUDIO',
  },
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

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

/** Optional presets for the game. */
export const PRESETS = {};

/** All 12 royalty-free commercial-use music tracks from the built-in library. */
export const AVAILABLE_MUSIC_TRACKS: readonly MusicTrack[] =
  MUSIC_TRACK_ORDER.map((id) => ({
    name: MUSIC_CATALOG[id].id,
    url: MUSIC_CATALOG[id].url,
    description: `${MUSIC_CATALOG[id].name} — ${MUSIC_CATALOG[id].vibe} (Royalty-free commercial use)`,
  }));
