import * as THREE from 'three';
import type {
  BoardSkinId,
  DiceAnimStyle,
  DiceStyleId,
  ForgeSignature,
  MoveAnimStyle,
  MusicTrackId,
  PieceStyleId,
  SfxProfileId,
  ThemeSfxCue,
} from './types';

export const DICE_ANIM_LABELS: Record<DiceAnimStyle, string> = {
  classic: 'Classic Toss',
  lowgrav: 'Low-G Bounce',
  orbital: 'Orbital Swirl',
  warp: 'Quantum Blink',
  cyclone: 'Volt Cyclone',
  slam: 'Meteor Slam',
  float: 'Buoyant Drift',
  snappy: 'Snap Cascade',
};

export const MOVE_ANIM_LABELS: Record<MoveAnimStyle, string> = {
  hop: 'Parabolic Hop',
  teleport: 'Quantum Warp',
  speedster: 'Hyper-Bolt Swish',
  glide: 'Magnetic Glide',
};
import {gameAudio} from './utils/helper';

export interface PieceStyleMeta {
  id: PieceStyleId;
  name: string;
  shortLabel: string;
  swatchA: string;
  swatchB: string;
}

export const PIECE_STYLE_ORDER: readonly PieceStyleId[] = [
  'portal',
  'voltbolt',
  'cursor',
  'glassorb',
  'monolith',
  'quartz',
  'magma',
  'trident',
  'lantern',
  'crown',
  'lander',
  'satellite',
  'rover',
  'quasar',
  'spiral',
  'castle',
  'crystal',
  'beacon',
  'pagoda',
  'mech',
  'pyramid',
  'glacier',
  'totem',
  'cupcake',
  'automaton',
  'rocket',
];

export const PIECE_STYLES: Record<PieceStyleId, PieceStyleMeta> = {
  portal: {
    id: 'portal',
    name: 'Warp Conduit',
    shortLabel: 'WARP',
    swatchA: '#14b8a6',
    swatchB: '#c084fc',
  },
  voltbolt: {
    id: 'voltbolt',
    name: 'Volt Turbine',
    shortLabel: 'VOLT',
    swatchA: '#0891b2',
    swatchB: '#fde047',
  },
  cursor: {
    id: 'cursor',
    name: 'Aero Pointer',
    shortLabel: 'CURSOR',
    swatchA: '#0284c7',
    swatchB: '#84cc16',
  },
  glassorb: {
    id: 'glassorb',
    name: 'Frosted Widget',
    shortLabel: 'WIDGET',
    swatchA: '#334155',
    swatchB: '#5eead4',
  },
  monolith: {
    id: 'monolith',
    name: 'Minimalist Key',
    shortLabel: 'SHELL',
    swatchA: '#3f3f46',
    swatchB: '#fb923c',
  },
  quartz: {
    id: 'quartz',
    name: 'Alumina Monolith',
    shortLabel: 'QUARTZ',
    swatchA: '#cbd5e1',
    swatchB: '#818cf8',
  },
  magma: {
    id: 'magma',
    name: 'Ember Titan',
    shortLabel: 'MAGMA',
    swatchA: '#7f1d1d',
    swatchB: '#fb923c',
  },
  trident: {
    id: 'trident',
    name: 'Coral Trident',
    shortLabel: 'TRIDENT',
    swatchA: '#0e7490',
    swatchB: '#67e8f9',
  },
  lantern: {
    id: 'lantern',
    name: 'Maple Lantern',
    shortLabel: 'MAPLE',
    swatchA: '#9a3412',
    swatchB: '#fbbf24',
  },
  crown: {
    id: 'crown',
    name: 'Sovereign Armillary',
    shortLabel: 'ARMILLARY',
    swatchA: '#c92a3b',
    swatchB: '#f2c864',
  },
  lander: {
    id: 'lander',
    name: 'Lunar Lander',
    shortLabel: 'LANDER',
    swatchA: '#b8c4d4',
    swatchB: '#f0c75e',
  },
  satellite: {
    id: 'satellite',
    name: 'Orbital Relay',
    shortLabel: 'RELAY',
    swatchA: '#1d4ed8',
    swatchB: '#7dd3fc',
  },
  rover: {
    id: 'rover',
    name: 'Mars Explorer',
    shortLabel: 'ROVER',
    swatchA: '#b84222',
    swatchB: '#f6ad55',
  },
  quasar: {
    id: 'quasar',
    name: 'Andromeda Quasar',
    shortLabel: 'QUASAR',
    swatchA: '#7e22ce',
    swatchB: '#22d3ee',
  },
  spiral: {
    id: 'spiral',
    name: 'Galaxy Pulsar',
    shortLabel: 'PULSAR',
    swatchA: '#1e3a8a',
    swatchB: '#fcd34d',
  },
  castle: {
    id: 'castle',
    name: 'Bastion Spire',
    shortLabel: 'BASTION',
    swatchA: '#4e6782',
    swatchB: '#e6eff8',
  },
  crystal: {
    id: 'crystal',
    name: 'Chromatic Singularity',
    shortLabel: 'SINGULAR',
    swatchA: '#5f43c4',
    swatchB: '#f5c74d',
  },
  beacon: {
    id: 'beacon',
    name: 'Solaris Pharos',
    shortLabel: 'PHAROS',
    swatchA: '#1c8a91',
    swatchB: '#fff3d6',
  },
  pagoda: {
    id: 'pagoda',
    name: 'Origami Torii',
    shortLabel: 'TORII',
    swatchA: '#d9537b',
    swatchB: '#ffd4e2',
  },
  mech: {
    id: 'mech',
    name: 'Valkyrie Seraph',
    shortLabel: 'SERAPH',
    swatchA: '#1d2b64',
    swatchB: '#2df5ff',
  },
  pyramid: {
    id: 'pyramid',
    name: 'Helios Sundial',
    shortLabel: 'SUNDIAL',
    swatchA: '#c98834',
    swatchB: '#ffe285',
  },
  glacier: {
    id: 'glacier',
    name: 'Aurora Prism',
    shortLabel: 'AURORA',
    swatchA: '#3d99d6',
    swatchB: '#e3f7ff',
  },
  totem: {
    id: 'totem',
    name: 'Quetzal Relic',
    shortLabel: 'QUETZAL',
    swatchA: '#1e7a52',
    swatchB: '#d9a441',
  },
  cupcake: {
    id: 'cupcake',
    name: 'Patisserie Spire',
    shortLabel: 'SPIRE',
    swatchA: '#eb5ca8',
    swatchB: '#fff0c4',
  },
  automaton: {
    id: 'automaton',
    name: 'Chronos Orrery',
    shortLabel: 'ORRERY',
    swatchA: '#995528',
    swatchB: '#f0b86c',
  },
  rocket: {
    id: 'rocket',
    name: 'Aether Slipstream',
    shortLabel: 'AETHER',
    swatchA: '#56369c',
    swatchB: '#ff9ce6',
  },
};

export interface DiceStyleConfig {
  id: DiceStyleId;
  name: string;
  shortLabel: string;
  bg: string;
  border: string;
  innerFrame: string;
  pipColor: string;
  onePipColor: string;
  pipShape:
    | 'circle'
    | 'diamond'
    | 'star'
    | 'petal'
    | 'ring'
    | 'square'
    | 'snowflake'
    | 'gear';
  cornerStyle: 'filigree' | 'rivets' | 'circuit' | 'stars' | 'dots' | 'clean';
  roughness: number;
  metalness: number;
  emissive?: string;
  emissiveIntensity?: number;
}

export const DICE_STYLE_ORDER: readonly DiceStyleId[] = [
  'quantumCube',
  'arcSurge',
  'meadowGloss',
  'frostedAero',
  'matteKeycap',
  'titaniumPearl',
  'obsidianEmber',
  'abyssalPearl',
  'amberMaple',
  'ivoryGold',
  'lunarCrater',
  'deepSpace',
  'martianOxide',
  'andromedaPulse',
  'galacticCore',
  'alabasterSilver',
  'obsidianGilt',
  'nauticalTeak',
  'sakuraPorcelain',
  'cyberHolo',
  'pharaohGold',
  'glacierCrystal',
  'jadeCarved',
  'pastelCandy',
  'copperGear',
  'nebulaStar',
];

export const DICE_STYLES: Record<DiceStyleId, DiceStyleConfig> = {
  quantumCube: {
    id: 'quantumCube',
    name: 'Quantum Cube',
    shortLabel: 'WARP',
    bg: '#1d103b',
    border: '#34f5c5',
    innerFrame: '#c084fc',
    pipColor: '#34f5c5',
    onePipColor: '#f0abfc',
    pipShape: 'ring',
    cornerStyle: 'stars',
    roughness: 0.15,
    metalness: 0.42,
    emissive: '#103b42',
    emissiveIntensity: 0.55,
  },
  arcSurge: {
    id: 'arcSurge',
    name: 'Arc Surge',
    shortLabel: 'VOLT',
    bg: '#0f1c38',
    border: '#22d3ee',
    innerFrame: '#fde047',
    pipColor: '#fde047',
    onePipColor: '#38bdf8',
    pipShape: 'star',
    cornerStyle: 'circuit',
    roughness: 0.16,
    metalness: 0.44,
    emissive: '#0e3552',
    emissiveIntensity: 0.55,
  },
  meadowGloss: {
    id: 'meadowGloss',
    name: 'Meadow Gloss',
    shortLabel: 'GLOSS',
    bg: '#f0f9ff',
    border: '#0284c7',
    innerFrame: '#84cc16',
    pipColor: '#0369a1',
    onePipColor: '#65a30d',
    pipShape: 'circle',
    cornerStyle: 'dots',
    roughness: 0.12,
    metalness: 0.15,
  },
  frostedAero: {
    id: 'frostedAero',
    name: 'Frosted Deck',
    shortLabel: 'FROSTED',
    bg: '#1e293b',
    border: '#38bdf8',
    innerFrame: '#5eead4',
    pipColor: '#e0f2fe',
    onePipColor: '#2dd4bf',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.18,
    metalness: 0.35,
    emissive: '#0f283d',
    emissiveIntensity: 0.3,
  },
  matteKeycap: {
    id: 'matteKeycap',
    name: 'Matte Keycap',
    shortLabel: 'KEYCAP',
    bg: '#27272a',
    border: '#71717a',
    innerFrame: '#fb923c',
    pipColor: '#f4f4f5',
    onePipColor: '#fb923c',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.55,
    metalness: 0.12,
  },
  titaniumPearl: {
    id: 'titaniumPearl',
    name: 'Titanium Pearl',
    shortLabel: 'PEARL',
    bg: '#dde4f2',
    border: '#6366f1',
    innerFrame: '#a5b4fc',
    pipColor: '#312e81',
    onePipColor: '#4f46e5',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.14,
    metalness: 0.58,
  },
  obsidianEmber: {
    id: 'obsidianEmber',
    name: 'Obsidian Ember',
    shortLabel: 'EMBER',
    bg: '#1c1210',
    border: '#f97316',
    innerFrame: '#fbbf24',
    pipColor: '#fb923c',
    onePipColor: '#ef4444',
    pipShape: 'diamond',
    cornerStyle: 'rivets',
    roughness: 0.28,
    metalness: 0.36,
    emissive: '#4a1508',
    emissiveIntensity: 0.55,
  },
  abyssalPearl: {
    id: 'abyssalPearl',
    name: 'Abyssal Pearl',
    shortLabel: 'ABYSS',
    bg: '#0c2b3b',
    border: '#22d3ee',
    innerFrame: '#a5f3fc',
    pipColor: '#a5f3fc',
    onePipColor: '#f472b6',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.15,
    metalness: 0.32,
    emissive: '#09344a',
    emissiveIntensity: 0.45,
  },
  amberMaple: {
    id: 'amberMaple',
    name: 'Amber Maple',
    shortLabel: 'MAPLE',
    bg: '#fef3c7',
    border: '#b45309',
    innerFrame: '#dc2626',
    pipColor: '#92400e',
    onePipColor: '#dc2626',
    pipShape: 'petal',
    cornerStyle: 'filigree',
    roughness: 0.24,
    metalness: 0.18,
  },
  ivoryGold: {
    id: 'ivoryGold',
    name: 'Ivory & Gold',
    shortLabel: 'IVORY',
    bg: '#faf3e4',
    border: '#c89b3c',
    innerFrame: '#e3c06d',
    pipColor: '#1e1613',
    onePipColor: '#b81d2c',
    pipShape: 'circle',
    cornerStyle: 'filigree',
    roughness: 0.22,
    metalness: 0.12,
  },
  lunarCrater: {
    id: 'lunarCrater',
    name: 'Lunar Regolith',
    shortLabel: 'LUNAR',
    bg: '#c7d1de',
    border: '#475569',
    innerFrame: '#93c5fd',
    pipColor: '#1e293b',
    onePipColor: '#2563eb',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.34,
    metalness: 0.26,
  },
  deepSpace: {
    id: 'deepSpace',
    name: 'Starfield Void',
    shortLabel: 'SPACE',
    bg: '#060a17',
    border: '#38bdf8',
    innerFrame: '#bae6fd',
    pipColor: '#e0f2fe',
    onePipColor: '#38bdf8',
    pipShape: 'star',
    cornerStyle: 'dots',
    roughness: 0.16,
    metalness: 0.42,
    emissive: '#0a1f45',
    emissiveIntensity: 0.5,
  },
  martianOxide: {
    id: 'martianOxide',
    name: 'Martian Basalt',
    shortLabel: 'MARS',
    bg: '#8c3b24',
    border: '#f0a65a',
    innerFrame: '#ffd6a5',
    pipColor: '#ffe8c2',
    onePipColor: '#ffcf48',
    pipShape: 'diamond',
    cornerStyle: 'rivets',
    roughness: 0.34,
    metalness: 0.28,
  },
  andromedaPulse: {
    id: 'andromedaPulse',
    name: 'Andromeda Rift',
    shortLabel: 'ANDROMEDA',
    bg: '#1c1138',
    border: '#2dd4bf',
    innerFrame: '#f472b6',
    pipColor: '#5eead4',
    onePipColor: '#f472b6',
    pipShape: 'ring',
    cornerStyle: 'stars',
    roughness: 0.16,
    metalness: 0.38,
    emissive: '#26144d',
    emissiveIntensity: 0.52,
  },
  galacticCore: {
    id: 'galacticCore',
    name: 'Galactic Gold',
    shortLabel: 'GALAXY',
    bg: '#141c45',
    border: '#facc15',
    innerFrame: '#93c5fd',
    pipColor: '#fde047',
    onePipColor: '#ffffff',
    pipShape: 'star',
    cornerStyle: 'stars',
    roughness: 0.18,
    metalness: 0.48,
    emissive: '#1d255e',
    emissiveIntensity: 0.48,
  },
  alabasterSilver: {
    id: 'alabasterSilver',
    name: 'Alabaster Silver',
    shortLabel: 'SILVER',
    bg: '#f4f8ff',
    border: '#7d95b0',
    innerFrame: '#c4d5e8',
    pipColor: '#1c2a3a',
    onePipColor: '#cf2449',
    pipShape: 'diamond',
    cornerStyle: 'clean',
    roughness: 0.18,
    metalness: 0.28,
  },
  obsidianGilt: {
    id: 'obsidianGilt',
    name: 'Obsidian Gilt',
    shortLabel: 'OBSIDIAN',
    bg: '#1b1f2e',
    border: '#f0be4a',
    innerFrame: '#c7952c',
    pipColor: '#ffe79e',
    onePipColor: '#ff4764',
    pipShape: 'diamond',
    cornerStyle: 'filigree',
    roughness: 0.2,
    metalness: 0.42,
    emissive: '#3a2c10',
    emissiveIntensity: 0.22,
  },
  nauticalTeak: {
    id: 'nauticalTeak',
    name: 'Nautical Brass',
    shortLabel: 'NAUTICAL',
    bg: '#fff7e8',
    border: '#c97538',
    innerFrame: '#299196',
    pipColor: '#125a63',
    onePipColor: '#d64538',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.26,
    metalness: 0.16,
  },
  sakuraPorcelain: {
    id: 'sakuraPorcelain',
    name: 'Sakura Porcelain',
    shortLabel: 'SAKURA',
    bg: '#fff2f6',
    border: '#e07a9c',
    innerFrame: '#f5b8cb',
    pipColor: '#c93463',
    onePipColor: '#9e1946',
    pipShape: 'petal',
    cornerStyle: 'filigree',
    roughness: 0.16,
    metalness: 0.08,
  },
  cyberHolo: {
    id: 'cyberHolo',
    name: 'Cyber Neon',
    shortLabel: 'CYBER',
    bg: '#160d2e',
    border: '#ff2eb8',
    innerFrame: '#19e5ff',
    pipColor: '#ff52c8',
    onePipColor: '#19e5ff',
    pipShape: 'square',
    cornerStyle: 'circuit',
    roughness: 0.18,
    metalness: 0.35,
    emissive: '#470c38',
    emissiveIntensity: 0.55,
  },
  pharaohGold: {
    id: 'pharaohGold',
    name: 'Pharaoh Gold',
    shortLabel: 'GOLD',
    bg: '#f0c869',
    border: '#8c5616',
    innerFrame: '#1d58a8',
    pipColor: '#163c7a',
    onePipColor: '#a81e2c',
    pipShape: 'diamond',
    cornerStyle: 'filigree',
    roughness: 0.24,
    metalness: 0.68,
  },
  glacierCrystal: {
    id: 'glacierCrystal',
    name: 'Glacier Ice',
    shortLabel: 'GLACIER',
    bg: '#dff4ff',
    border: '#4fa3d9',
    innerFrame: '#ffffff',
    pipColor: '#1a68a6',
    onePipColor: '#0e4c85',
    pipShape: 'snowflake',
    cornerStyle: 'stars',
    roughness: 0.12,
    metalness: 0.25,
    emissive: '#1d4c70',
    emissiveIntensity: 0.18,
  },
  jadeCarved: {
    id: 'jadeCarved',
    name: 'Carved Jade',
    shortLabel: 'JADE',
    bg: '#1d694b',
    border: '#e0b048',
    innerFrame: '#70c49a',
    pipColor: '#fce195',
    onePipColor: '#ff7052',
    pipShape: 'square',
    cornerStyle: 'filigree',
    roughness: 0.2,
    metalness: 0.24,
  },
  pastelCandy: {
    id: 'pastelCandy',
    name: 'Candy Swirl',
    shortLabel: 'CANDY',
    bg: '#fff4fa',
    border: '#f26bb0',
    innerFrame: '#5ed9c5',
    pipColor: '#db378a',
    onePipColor: '#ff427b',
    pipShape: 'star',
    cornerStyle: 'dots',
    roughness: 0.16,
    metalness: 0.06,
  },
  copperGear: {
    id: 'copperGear',
    name: 'Clockwork Copper',
    shortLabel: 'COPPER',
    bg: '#cf8c55',
    border: '#4d2b16',
    innerFrame: '#f5d498',
    pipColor: '#29170c',
    onePipColor: '#9e1c1c',
    pipShape: 'gear',
    cornerStyle: 'rivets',
    roughness: 0.28,
    metalness: 0.65,
  },
  nebulaStar: {
    id: 'nebulaStar',
    name: 'Astral Nebula',
    shortLabel: 'NEBULA',
    bg: '#38134f',
    border: '#f0abfc',
    innerFrame: '#fde68a',
    pipColor: '#f5d0fe',
    onePipColor: '#fbbf24',
    pipShape: 'diamond',
    cornerStyle: 'stars',
    roughness: 0.18,
    metalness: 0.38,
    emissive: '#45125c',
    emissiveIntensity: 0.48,
  },
};

export interface MusicTrackCatalogItem {
  id: MusicTrackId;
  name: string;
  shortLabel: string;
  vibe: string;
  url: string;
  swatchA: string;
  swatchB: string;
}

/** 12 commercial-use royalty-free music tracks from the built-in Playground library. */
export const MUSIC_TRACK_ORDER: readonly MusicTrackId[] = [
  'stadium_rush',
  'heroes_journey',
  'titan_clash',
  'high_seas',
  'zen_garden',
  'grid_runner',
  'dusty_trail',
  'frost_festival',
  'island_breeze',
  'candy_pop',
  'tavern_tales',
  'stellar_drift',
];

export const MUSIC_CATALOG: Record<MusicTrackId, MusicTrackCatalogItem> = {
  stadium_rush: {
    id: 'stadium_rush',
    name: 'Stadium Brass',
    shortLabel: 'STADIUM',
    vibe: 'Peppy 140 BPM Brass',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/stadium_rush.mp3',
    swatchA: '#9e2a2b',
    swatchB: '#f2c14e',
  },
  heroes_journey: {
    id: 'heroes_journey',
    name: 'Imperial Horns',
    shortLabel: 'HEROES',
    vibe: 'Epic Orchestral',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/heroes_journey.mp3',
    swatchA: '#3a5d8c',
    swatchB: '#dbeafe',
  },
  titan_clash: {
    id: 'titan_clash',
    name: 'Titan War Drums',
    shortLabel: 'TITAN',
    vibe: 'Epic War Drums',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/titan_clash.mp3',
    swatchA: '#1f2336',
    swatchB: '#f5b83d',
  },
  high_seas: {
    id: 'high_seas',
    name: 'Harbor Shanty',
    shortLabel: 'SHANTY',
    vibe: 'Lively 6/8 Fiddle',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/high_seas.mp3',
    swatchA: '#136b73',
    swatchB: '#f2b880',
  },
  zen_garden: {
    id: 'zen_garden',
    name: 'Koto Blossom',
    shortLabel: 'KOTO',
    vibe: 'Koto & Temple Bells',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/zen_garden.mp3',
    swatchA: '#d9668c',
    swatchB: '#ffe0ec',
  },
  grid_runner: {
    id: 'grid_runner',
    name: 'Cyber Grid',
    shortLabel: 'CYBER',
    vibe: 'Fast Synthwave Beat',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/grid_runner.mp3',
    swatchA: '#192154',
    swatchB: '#26f0ff',
  },
  dusty_trail: {
    id: 'dusty_trail',
    name: 'Desert Trail',
    shortLabel: 'DESERT',
    vibe: 'Sunstone Guitar',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/dusty_trail.mp3',
    swatchA: '#b87633',
    swatchB: '#ffe099',
  },
  frost_festival: {
    id: 'frost_festival',
    name: 'Frost Celesta',
    shortLabel: 'FROST',
    vibe: 'Bells & Celesta',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/frost_festival.mp3',
    swatchA: '#3b8ec4',
    swatchB: '#e0f4ff',
  },
  island_breeze: {
    id: 'island_breeze',
    name: 'Tropical Steel',
    shortLabel: 'ISLAND',
    vibe: 'Peppy Steel Drums',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/island_breeze.mp3',
    swatchA: '#1d7a4f',
    swatchB: '#f2cc63',
  },
  candy_pop: {
    id: 'candy_pop',
    name: 'Candy Pop',
    shortLabel: 'CANDY',
    vibe: 'Bubbly Upbeat Pop',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/candy_pop.mp3',
    swatchA: '#eb5ca8',
    swatchB: '#7af0dc',
  },
  tavern_tales: {
    id: 'tavern_tales',
    name: 'Clockwork Lute',
    shortLabel: 'TAVERN',
    vibe: 'Peppy Folk Lute',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/tavern_tales.mp3',
    swatchA: '#8c4b23',
    swatchB: '#f0be73',
  },
  stellar_drift: {
    id: 'stellar_drift',
    name: 'Nebula Synth',
    shortLabel: 'NEBULA',
    vibe: 'Cosmic Arpeggios',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/stellar_drift.mp3',
    swatchA: '#4c2c8c',
    swatchB: '#ff9ee6',
  },
};

export interface BoardSkinConfig {
  id: BoardSkinId;
  name: string;
  shortLabel: string;
  swatchPrimary: string;
  swatchAccent: string;
  // Theme-specific paired music, token, dice, acoustic SFX, dice roll & move animations
  defaultMusicId: MusicTrackId;
  defaultPieceStyle: PieceStyleId;
  defaultDiceStyle: DiceStyleId;
  sfxProfile: SfxProfileId;
  diceAnim: DiceAnimStyle;
  moveAnim: MoveAnimStyle;
  // Atmosphere & lighting (physically scaled intensities: ambient >= 1.6, sun >= 3.5)
  bgColor: string;
  ambientColor: string;
  ambientIntensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  // Tabletop & board materials
  boardChassisColor: string;
  tableColor: string;
  tablePedestalColor: string;
  woodGrainBase: string;
  woodGrainDark: string;
  woodGrainLight: string;
  groutColor: string;
  tileLight: string;
  tileAlt: string;
  tileBorderColor: string;
  starTileBg: string;
  yardInnerColor: string;
  metalTrimColor: string;
  metalTrimLight: string;
  metalness: number;
  feltBase: string;
  feltLight: string;
  feltDark: string;
  // Environment props
  courtyardTileA: string;
  courtyardTileB: string;
  pillarColor: string;
  pillarCapColor: string;
  planterPotColor: string;
  foliageBaseColor: string;
  lanternGlow: string;
  moteColor: string;
  // Faction colors tuned for crisp contrast against this skin
  factionColors: readonly [
    {primary: string; light: string; emissive: string},
    {primary: string; light: string; emissive: string},
    {primary: string; light: string; emissive: string},
    {primary: string; light: string; emissive: string},
  ];
}

export const BOARD_SKIN_ORDER: readonly BoardSkinId[] = [
  'quantum',
  'hyperbolt',
  'meadow01',
  'prismdesk',
  'nordicshell',
  'alumina',
  'volcano',
  'atlantis',
  'autumn',
  'mahogany',
  'moon',
  'space',
  'mars',
  'andromeda',
  'galaxy',
  'marble',
  'obsidian',
  'coastal',
  'sakura',
  'cyber',
  'desert',
  'arctic',
  'jungle',
  'candy',
  'steampunk',
  'cosmic',
];

export const BOARD_SKINS: Record<BoardSkinId, BoardSkinConfig> = {
  quantum: {
    id: 'quantum',
    name: 'Quantum Rift',
    shortLabel: 'TELEPORT',
    swatchPrimary: '#131b36',
    swatchAccent: '#34f5c5',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'portal',
    defaultDiceStyle: 'quantumCube',
    sfxProfile: 'synth',
    diceAnim: 'warp',
    moveAnim: 'teleport',
    bgColor: '#13192e',
    ambientColor: '#d9fff5',
    ambientIntensity: 2.2,
    sunColor: '#e8fffb',
    sunIntensity: 3.9,
    hemiSkyColor: '#99f6e4',
    hemiGroundColor: '#3b1d66',
    hemiIntensity: 1.45,
    boardChassisColor: '#121830',
    tableColor: '#1b2447',
    tablePedestalColor: '#0e1326',
    woodGrainBase: '#161f3d',
    woodGrainDark: 'rgba(8, 12, 28, 0.55)',
    woodGrainLight: 'rgba(52, 245, 197, 0.25)',
    groutColor: '#34f5c5',
    tileLight: '#243259',
    tileAlt: '#1a2545',
    tileBorderColor: '#5eead4',
    starTileBg: '#372063',
    yardInnerColor: '#182240',
    metalTrimColor: '#34f5c5',
    metalTrimLight: '#d8b4fe',
    metalness: 0.92,
    feltBase: '#133a42',
    feltLight: 'rgba(52, 245, 197, 0.34)',
    feltDark: 'rgba(10, 26, 36, 0.44)',
    courtyardTileA: '#1d2747',
    courtyardTileB: '#141c36',
    pillarColor: '#303f6e',
    pillarCapColor: '#34f5c5',
    planterPotColor: '#292052',
    foliageBaseColor: '#0d9488',
    lanternGlow: '#34f5c5',
    moteColor: '#d8b4fe',
    factionColors: [
      {primary: '#f42c63', light: '#ff7098', emissive: '#ff2b65'},
      {primary: '#3b82f6', light: '#7db5ff', emissive: '#3b82f6'},
      {primary: '#10b981', light: '#5ef2c0', emissive: '#10b981'},
      {primary: '#f59e0b', light: '#fde047', emissive: '#f59e0b'},
    ],
  },
  hyperbolt: {
    id: 'hyperbolt',
    name: 'Hyper-Bolt',
    shortLabel: 'VOLT',
    swatchPrimary: '#112040',
    swatchAccent: '#22d3ee',
    defaultMusicId: 'stadium_rush',
    defaultPieceStyle: 'voltbolt',
    defaultDiceStyle: 'arcSurge',
    sfxProfile: 'synth',
    diceAnim: 'cyclone',
    moveAnim: 'speedster',
    bgColor: '#111b33',
    ambientColor: '#e0f7ff',
    ambientIntensity: 2.2,
    sunColor: '#fffbe0',
    sunIntensity: 4.0,
    hemiSkyColor: '#7dd3fc',
    hemiGroundColor: '#1e3a5f',
    hemiIntensity: 1.45,
    boardChassisColor: '#101d38',
    tableColor: '#192b52',
    tablePedestalColor: '#0b1429',
    woodGrainBase: '#142345',
    woodGrainDark: 'rgba(6, 12, 28, 0.55)',
    woodGrainLight: 'rgba(253, 224, 71, 0.28)',
    groutColor: '#22d3ee',
    tileLight: '#213563',
    tileAlt: '#17264a',
    tileBorderColor: '#fde047',
    starTileBg: '#1c4a6b',
    yardInnerColor: '#162547',
    metalTrimColor: '#22d3ee',
    metalTrimLight: '#fef08a',
    metalness: 0.94,
    feltBase: '#0d2d4a',
    feltLight: 'rgba(34, 211, 238, 0.36)',
    feltDark: 'rgba(8, 22, 42, 0.44)',
    courtyardTileA: '#19294a',
    courtyardTileB: '#121f3b',
    pillarColor: '#2e4578',
    pillarCapColor: '#fde047',
    planterPotColor: '#1e3a5f',
    foliageBaseColor: '#0284c7',
    lanternGlow: '#fde047',
    moteColor: '#67e8f9',
    factionColors: [
      {primary: '#ef2350', light: '#ff6b8b', emissive: '#ff2454'},
      {primary: '#2563eb', light: '#6ba8ff', emissive: '#3b82f6'},
      {primary: '#0ea57a', light: '#4bf0c0', emissive: '#10b981'},
      {primary: '#f59e0b', light: '#fde047', emissive: '#f59e0b'},
    ],
  },
  meadow01: {
    id: 'meadow01',
    name: 'Meadow 2001',
    shortLabel: 'MEADOW',
    swatchPrimary: '#0284c7',
    swatchAccent: '#84cc16',
    defaultMusicId: 'candy_pop',
    defaultPieceStyle: 'cursor',
    defaultDiceStyle: 'meadowGloss',
    sfxProfile: 'pop',
    diceAnim: 'snappy',
    moveAnim: 'glide',
    bgColor: '#a8dcfa',
    ambientColor: '#f5fbff',
    ambientIntensity: 1.85,
    sunColor: '#ffffff',
    sunIntensity: 3.9,
    hemiSkyColor: '#d9f2ff',
    hemiGroundColor: '#65a30d',
    hemiIntensity: 1.3,
    boardChassisColor: '#0369a1',
    tableColor: '#0284c7',
    tablePedestalColor: '#075985',
    woodGrainBase: '#0ea5e9',
    woodGrainDark: 'rgba(3, 105, 161, 0.34)',
    woodGrainLight: 'rgba(224, 242, 254, 0.48)',
    groutColor: '#0369a1',
    tileLight: '#ffffff',
    tileAlt: '#e0f2fe',
    tileBorderColor: '#38bdf8',
    starTileBg: '#d9f99d',
    yardInnerColor: '#f8fcff',
    metalTrimColor: '#84cc16',
    metalTrimLight: '#ecfccb',
    metalness: 0.65,
    feltBase: '#15803d',
    feltLight: 'rgba(132, 204, 22, 0.35)',
    feltDark: 'rgba(20, 83, 45, 0.34)',
    courtyardTileA: '#84cc16',
    courtyardTileB: '#65a30d',
    pillarColor: '#f0f9ff',
    pillarCapColor: '#38bdf8',
    planterPotColor: '#0284c7',
    foliageBaseColor: '#4d7c0f',
    lanternGlow: '#bef264',
    moteColor: '#ffffff',
    factionColors: [
      {primary: '#e11d48', light: '#fb7185', emissive: '#f43f5e'},
      {primary: '#2563eb', light: '#60a5fa', emissive: '#3b82f6'},
      {primary: '#16a34a', light: '#4ade80', emissive: '#22c55e'},
      {primary: '#ea580c', light: '#fb923c', emissive: '#f97316'},
    ],
  },
  prismdesk: {
    id: 'prismdesk',
    name: 'Frosted Deck',
    shortLabel: 'DECK',
    swatchPrimary: '#1e293b',
    swatchAccent: '#38bdf8',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'glassorb',
    defaultDiceStyle: 'frostedAero',
    sfxProfile: 'crystal',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#1e293b',
    ambientColor: '#e2f2ff',
    ambientIntensity: 2.15,
    sunColor: '#f8fafc',
    sunIntensity: 3.8,
    hemiSkyColor: '#bae6fd',
    hemiGroundColor: '#334155',
    hemiIntensity: 1.4,
    boardChassisColor: '#0f172a',
    tableColor: '#1e293b',
    tablePedestalColor: '#0f172a',
    woodGrainBase: '#1e293b',
    woodGrainDark: 'rgba(15, 23, 42, 0.5)',
    woodGrainLight: 'rgba(56, 189, 248, 0.24)',
    groutColor: '#38bdf8',
    tileLight: '#334155',
    tileAlt: '#263245',
    tileBorderColor: '#5eead4',
    starTileBg: '#164e63',
    yardInnerColor: '#1e293b',
    metalTrimColor: '#38bdf8',
    metalTrimLight: '#99f6e4',
    metalness: 0.86,
    feltBase: '#0f3847',
    feltLight: 'rgba(56, 189, 248, 0.3)',
    feltDark: 'rgba(15, 23, 42, 0.44)',
    courtyardTileA: '#273549',
    courtyardTileB: '#1e293b',
    pillarColor: '#475569',
    pillarCapColor: '#38bdf8',
    planterPotColor: '#334155',
    foliageBaseColor: '#0d9488',
    lanternGlow: '#5eead4',
    moteColor: '#bae6fd',
    factionColors: [
      {primary: '#f43f5e', light: '#fda4af', emissive: '#f43f5e'},
      {primary: '#3b82f6', light: '#93c5fd', emissive: '#3b82f6'},
      {primary: '#10b981', light: '#6ee7b7', emissive: '#10b981'},
      {primary: '#f59e0b', light: '#fcd34d', emissive: '#f59e0b'},
    ],
  },
  nordicshell: {
    id: 'nordicshell',
    name: 'Nordic Shell',
    shortLabel: 'NORDIC',
    swatchPrimary: '#27272a',
    swatchAccent: '#fb923c',
    defaultMusicId: 'zen_garden',
    defaultPieceStyle: 'monolith',
    defaultDiceStyle: 'matteKeycap',
    sfxProfile: 'stone',
    diceAnim: 'snappy',
    moveAnim: 'glide',
    bgColor: '#3f3f46',
    ambientColor: '#f4f4f5',
    ambientIntensity: 2.0,
    sunColor: '#fffbeb',
    sunIntensity: 3.7,
    hemiSkyColor: '#e4e4e7',
    hemiGroundColor: '#52525b',
    hemiIntensity: 1.35,
    boardChassisColor: '#18181b',
    tableColor: '#27272a',
    tablePedestalColor: '#18181b',
    woodGrainBase: '#27272a',
    woodGrainDark: 'rgba(9, 9, 11, 0.45)',
    woodGrainLight: 'rgba(113, 113, 122, 0.25)',
    groutColor: '#52525b',
    tileLight: '#f4f4f5',
    tileAlt: '#e4e4e7',
    tileBorderColor: '#71717a',
    starTileBg: '#fed7aa',
    yardInnerColor: '#fafafa',
    metalTrimColor: '#fb923c',
    metalTrimLight: '#ffedd5',
    metalness: 0.45,
    feltBase: '#2e2e33',
    feltLight: 'rgba(251, 146, 60, 0.25)',
    feltDark: 'rgba(24, 24, 27, 0.42)',
    courtyardTileA: '#52525b',
    courtyardTileB: '#3f3f46',
    pillarColor: '#71717a',
    pillarCapColor: '#fb923c',
    planterPotColor: '#3f3f46',
    foliageBaseColor: '#4d7c0f',
    lanternGlow: '#fb923c',
    moteColor: '#fed7aa',
    factionColors: [
      {primary: '#dc2626', light: '#f87171', emissive: '#ef4444'},
      {primary: '#2563eb', light: '#60a5fa', emissive: '#3b82f6'},
      {primary: '#15803d', light: '#4ade80', emissive: '#22c55e'},
      {primary: '#ea580c', light: '#fb923c', emissive: '#f97316'},
    ],
  },
  alumina: {
    id: 'alumina',
    name: 'Alumina Studio',
    shortLabel: 'ALUMINA',
    swatchPrimary: '#cbd5e1',
    swatchAccent: '#818cf8',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'quartz',
    defaultDiceStyle: 'titaniumPearl',
    sfxProfile: 'chime',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#dfe7f2',
    ambientColor: '#ffffff',
    ambientIntensity: 1.9,
    sunColor: '#ffffff',
    sunIntensity: 3.7,
    hemiSkyColor: '#f1f5f9',
    hemiGroundColor: '#94a3b8',
    hemiIntensity: 1.3,
    boardChassisColor: '#64748b',
    tableColor: '#cbd5e1',
    tablePedestalColor: '#94a3b8',
    woodGrainBase: '#dce3ec',
    woodGrainDark: 'rgba(148, 163, 184, 0.24)',
    woodGrainLight: 'rgba(255, 255, 255, 0.65)',
    groutColor: '#64748b',
    tileLight: '#ffffff',
    tileAlt: '#f1f5f9',
    tileBorderColor: '#94a3b8',
    starTileBg: '#e0e7ff',
    yardInnerColor: '#f8fafc',
    metalTrimColor: '#94a3b8',
    metalTrimLight: '#f8fafc',
    metalness: 0.88,
    feltBase: '#312e81',
    feltLight: 'rgba(129, 140, 248, 0.3)',
    feltDark: 'rgba(30, 27, 75, 0.36)',
    courtyardTileA: '#e2e8f0',
    courtyardTileB: '#cbd5e1',
    pillarColor: '#f8fafc',
    pillarCapColor: '#a5b4fc',
    planterPotColor: '#94a3b8',
    foliageBaseColor: '#475569',
    lanternGlow: '#a5b4fc',
    moteColor: '#ffffff',
    factionColors: [
      {primary: '#e11d48', light: '#fb7185', emissive: '#f43f5e'},
      {primary: '#4f46e5', light: '#818cf8', emissive: '#6366f1'},
      {primary: '#059669', light: '#34d399', emissive: '#10b981'},
      {primary: '#d97706', light: '#fbbf24', emissive: '#f59e0b'},
    ],
  },
  volcano: {
    id: 'volcano',
    name: 'Volcanic Caldera',
    shortLabel: 'VOLCANO',
    swatchPrimary: '#291512',
    swatchAccent: '#f97316',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'magma',
    defaultDiceStyle: 'obsidianEmber',
    sfxProfile: 'metal',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#2e1612',
    ambientColor: '#ffe0cc',
    ambientIntensity: 2.1,
    sunColor: '#ffcf99',
    sunIntensity: 4.0,
    hemiSkyColor: '#ffb380',
    hemiGroundColor: '#5c180a',
    hemiIntensity: 1.4,
    boardChassisColor: '#1c100e',
    tableColor: '#2b1815',
    tablePedestalColor: '#140b09',
    woodGrainBase: '#241411',
    woodGrainDark: 'rgba(10, 4, 4, 0.55)',
    woodGrainLight: 'rgba(249, 115, 22, 0.3)',
    groutColor: '#f97316',
    tileLight: '#3d241e',
    tileAlt: '#2b1915',
    tileBorderColor: '#fb923c',
    starTileBg: '#7c2d12',
    yardInnerColor: '#291714',
    metalTrimColor: '#f97316',
    metalTrimLight: '#fde047',
    metalness: 0.85,
    feltBase: '#45120b',
    feltLight: 'rgba(249, 115, 22, 0.36)',
    feltDark: 'rgba(32, 8, 5, 0.48)',
    courtyardTileA: '#331c18',
    courtyardTileB: '#241310',
    pillarColor: '#4a2923',
    pillarCapColor: '#f97316',
    planterPotColor: '#3b1d17',
    foliageBaseColor: '#9a3412',
    lanternGlow: '#fb923c',
    moteColor: '#fde047',
    factionColors: [
      {primary: '#ef233c', light: '#ff6b7d', emissive: '#ff2b44'},
      {primary: '#2563eb', light: '#60a5fa', emissive: '#3b82f6'},
      {primary: '#16a34a', light: '#4ade80', emissive: '#22c55e'},
      {primary: '#f59e0b', light: '#fde047', emissive: '#f59e0b'},
    ],
  },
  atlantis: {
    id: 'atlantis',
    name: 'Atlantis Reef',
    shortLabel: 'ATLANTIS',
    swatchPrimary: '#0e4a63',
    swatchAccent: '#22d3ee',
    defaultMusicId: 'island_breeze',
    defaultPieceStyle: 'trident',
    defaultDiceStyle: 'abyssalPearl',
    sfxProfile: 'coastal',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#133d52',
    ambientColor: '#d6f8ff',
    ambientIntensity: 2.15,
    sunColor: '#e0fbff',
    sunIntensity: 3.9,
    hemiSkyColor: '#7dd3fc',
    hemiGroundColor: '#0f3847',
    hemiIntensity: 1.4,
    boardChassisColor: '#0c2f40',
    tableColor: '#12465e',
    tablePedestalColor: '#092433',
    woodGrainBase: '#0f3c52',
    woodGrainDark: 'rgba(6, 26, 38, 0.5)',
    woodGrainLight: 'rgba(34, 211, 238, 0.28)',
    groutColor: '#22d3ee',
    tileLight: '#d2f4fa',
    tileAlt: '#a5e4f0',
    tileBorderColor: '#0891b2',
    starTileBg: '#a5f3fc',
    yardInnerColor: '#e6fbff',
    metalTrimColor: '#22d3ee',
    metalTrimLight: '#cffafe',
    metalness: 0.88,
    feltBase: '#0b4f5c',
    feltLight: 'rgba(34, 211, 238, 0.34)',
    feltDark: 'rgba(6, 34, 44, 0.42)',
    courtyardTileA: '#174c63',
    courtyardTileB: '#103b4f',
    pillarColor: '#2c6e85',
    pillarCapColor: '#67e8f9',
    planterPotColor: '#0e7490',
    foliageBaseColor: '#0d9488',
    lanternGlow: '#67e8f9',
    moteColor: '#a5f3fc',
    factionColors: [
      {primary: '#e11d48', light: '#fb7185', emissive: '#f43f5e'},
      {primary: '#2563eb', light: '#60a5fa', emissive: '#3b82f6'},
      {primary: '#0d9488', light: '#5eead4', emissive: '#14b8a6'},
      {primary: '#f59e0b', light: '#fde047', emissive: '#f59e0b'},
    ],
  },
  autumn: {
    id: 'autumn',
    name: 'Feywild Autumn',
    shortLabel: 'AUTUMN',
    swatchPrimary: '#9a3412',
    swatchAccent: '#fbbf24',
    defaultMusicId: 'tavern_tales',
    defaultPieceStyle: 'lantern',
    defaultDiceStyle: 'amberMaple',
    sfxProfile: 'wood',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#f2d3b1',
    ambientColor: '#fff2e0',
    ambientIntensity: 1.75,
    sunColor: '#ffe7c2',
    sunIntensity: 3.9,
    hemiSkyColor: '#ffedd5',
    hemiGroundColor: '#9a3412',
    hemiIntensity: 1.25,
    boardChassisColor: '#632411',
    tableColor: '#853419',
    tablePedestalColor: '#4f1c0d',
    woodGrainBase: '#782d16',
    woodGrainDark: 'rgba(54, 16, 6, 0.38)',
    woodGrainLight: 'rgba(245, 158, 11, 0.34)',
    groutColor: '#5c210e',
    tileLight: '#fff7eb',
    tileAlt: '#f7dec0',
    tileBorderColor: '#b45309',
    starTileBg: '#fde68a',
    yardInnerColor: '#fff9f0',
    metalTrimColor: '#f59e0b',
    metalTrimLight: '#fef08a',
    metalness: 0.82,
    feltBase: '#6b1d1d',
    feltLight: 'rgba(245, 158, 11, 0.3)',
    feltDark: 'rgba(69, 10, 10, 0.36)',
    courtyardTileA: '#e8c7a0',
    courtyardTileB: '#d9b084',
    pillarColor: '#f5e1c8',
    pillarCapColor: '#f59e0b',
    planterPotColor: '#9a3412',
    foliageBaseColor: '#c2410c',
    lanternGlow: '#fbbf24',
    moteColor: '#fde68a',
    factionColors: [
      {primary: '#b91c1c', light: '#f87171', emissive: '#ef4444'},
      {primary: '#1d4ed8', light: '#60a5fa', emissive: '#3b82f6'},
      {primary: '#15803d', light: '#4ade80', emissive: '#22c55e'},
      {primary: '#d97706', light: '#fbbf24', emissive: '#f59e0b'},
    ],
  },
  mahogany: {
    id: 'mahogany',
    name: 'Royal Mahogany',
    shortLabel: 'ROYAL',
    swatchPrimary: '#6a2f1d',
    swatchAccent: '#e6b85c',
    defaultMusicId: 'stadium_rush',
    defaultPieceStyle: 'crown',
    defaultDiceStyle: 'ivoryGold',
    sfxProfile: 'wood',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#e6d5b8',
    ambientColor: '#fff3db',
    ambientIntensity: 1.65,
    sunColor: '#fff4d8',
    sunIntensity: 3.8,
    hemiSkyColor: '#fff6e0',
    hemiGroundColor: '#8c6239',
    hemiIntensity: 1.15,
    boardChassisColor: '#4a2417',
    tableColor: '#5c3222',
    tablePedestalColor: '#3a1c12',
    woodGrainBase: '#3d1e14',
    woodGrainDark: 'rgba(22, 9, 5, 0.36)',
    woodGrainLight: 'rgba(96, 52, 34, 0.36)',
    groutColor: '#2c150d',
    tileLight: '#fcf6ea',
    tileAlt: '#efe2c9',
    tileBorderColor: '#8a6b48',
    starTileBg: '#f5e1a8',
    yardInnerColor: '#fbf4e7',
    metalTrimColor: '#e6b85c',
    metalTrimLight: '#fae2a0',
    metalness: 0.85,
    feltBase: '#164232',
    feltLight: 'rgba(42, 112, 82, 0.28)',
    feltDark: 'rgba(10, 32, 22, 0.32)',
    courtyardTileA: '#dfd2bc',
    courtyardTileB: '#d1c1a6',
    pillarColor: '#efe6d6',
    pillarCapColor: '#d8c39b',
    planterPotColor: '#b25f3c',
    foliageBaseColor: '#2c5c36',
    lanternGlow: '#ffae33',
    moteColor: '#ffe9ad',
    factionColors: [
      {primary: '#cf2536', light: '#f6606e', emissive: '#ff3344'},
      {primary: '#2368b5', light: '#60a8f5', emissive: '#3b82f6'},
      {primary: '#19915d', light: '#4cd99a', emissive: '#22c55e'},
      {primary: '#de8e12', light: '#fac44d', emissive: '#f59e0b'},
    ],
  },
  moon: {
    id: 'moon',
    name: 'Moon Crater',
    shortLabel: 'MOON',
    swatchPrimary: '#8d99a8',
    swatchAccent: '#93c5fd',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'lander',
    defaultDiceStyle: 'lunarCrater',
    sfxProfile: 'stone',
    diceAnim: 'lowgrav',
    moveAnim: 'hop',
    bgColor: '#1e2738',
    ambientColor: '#e4f0ff',
    ambientIntensity: 2.05,
    sunColor: '#f5f9ff',
    sunIntensity: 3.9,
    hemiSkyColor: '#d9ecff',
    hemiGroundColor: '#4b5563',
    hemiIntensity: 1.35,
    boardChassisColor: '#363f4d',
    tableColor: '#525d6e',
    tablePedestalColor: '#2d3542',
    woodGrainBase: '#495363',
    woodGrainDark: 'rgba(26, 32, 44, 0.42)',
    woodGrainLight: 'rgba(203, 213, 225, 0.34)',
    groutColor: '#3b485c',
    tileLight: '#e6edf5',
    tileAlt: '#c5d0de',
    tileBorderColor: '#64748b',
    starTileBg: '#c9e2ff',
    yardInnerColor: '#edf3fa',
    metalTrimColor: '#cbd5e1',
    metalTrimLight: '#f8fafc',
    metalness: 0.9,
    feltBase: '#1e324d',
    feltLight: 'rgba(96, 165, 250, 0.28)',
    feltDark: 'rgba(15, 23, 42, 0.38)',
    courtyardTileA: '#7a8594',
    courtyardTileB: '#657080',
    pillarColor: '#adb8c7',
    pillarCapColor: '#93c5fd',
    planterPotColor: '#475569',
    foliageBaseColor: '#64748b',
    lanternGlow: '#7dd3fc',
    moteColor: '#e0f2fe',
    factionColors: [
      {primary: '#dc2646', light: '#ff6b85', emissive: '#f43f5e'},
      {primary: '#2563eb', light: '#6ba5ff', emissive: '#3b82f6'},
      {primary: '#109c6d', light: '#4ae3ad', emissive: '#10b981'},
      {primary: '#e09112', light: '#fcd34d', emissive: '#f59e0b'},
    ],
  },
  space: {
    id: 'space',
    name: 'Deep Space',
    shortLabel: 'SPACE',
    swatchPrimary: '#0e172e',
    swatchAccent: '#38bdf8',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'satellite',
    defaultDiceStyle: 'deepSpace',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#0e1629',
    ambientColor: '#d9ecff',
    ambientIntensity: 2.25,
    sunColor: '#f0f9ff',
    sunIntensity: 3.9,
    hemiSkyColor: '#a6d8ff',
    hemiGroundColor: '#24355c',
    hemiIntensity: 1.45,
    boardChassisColor: '#0f1930',
    tableColor: '#162445',
    tablePedestalColor: '#0b1224',
    woodGrainBase: '#121d38',
    woodGrainDark: 'rgba(6, 10, 24, 0.55)',
    woodGrainLight: 'rgba(96, 165, 250, 0.26)',
    groutColor: '#38bdf8',
    tileLight: '#24365c',
    tileAlt: '#192745',
    tileBorderColor: '#60a5fa',
    starTileBg: '#1e4278',
    yardInnerColor: '#162442',
    metalTrimColor: '#7dd3fc',
    metalTrimLight: '#e0f2fe',
    metalness: 0.92,
    feltBase: '#0b2247',
    feltLight: 'rgba(56, 189, 248, 0.34)',
    feltDark: 'rgba(6, 16, 38, 0.42)',
    courtyardTileA: '#17233d',
    courtyardTileB: '#111a30',
    pillarColor: '#31446e',
    pillarCapColor: '#38bdf8',
    planterPotColor: '#1e3054',
    foliageBaseColor: '#2563eb',
    lanternGlow: '#38bdf8',
    moteColor: '#bae6fd',
    factionColors: [
      {primary: '#f42c57', light: '#ff7092', emissive: '#ff2e63'},
      {primary: '#2b7fff', light: '#7ab3ff', emissive: '#3b82f6'},
      {primary: '#0fba81', light: '#52f2bd', emissive: '#10b981'},
      {primary: '#f59e0b', light: '#fde047', emissive: '#f59e0b'},
    ],
  },
  mars: {
    id: 'mars',
    name: 'Mars Frontier',
    shortLabel: 'MARS',
    swatchPrimary: '#b84625',
    swatchAccent: '#f6ad55',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'rover',
    defaultDiceStyle: 'martianOxide',
    sfxProfile: 'stone',
    diceAnim: 'lowgrav',
    moveAnim: 'hop',
    bgColor: '#c96f4a',
    ambientColor: '#ffe8d6',
    ambientIntensity: 1.9,
    sunColor: '#ffdfbf',
    sunIntensity: 4.0,
    hemiSkyColor: '#ffd4b3',
    hemiGroundColor: '#7a2e1a',
    hemiIntensity: 1.3,
    boardChassisColor: '#5c2114',
    tableColor: '#7d2f1d',
    tablePedestalColor: '#47180d',
    woodGrainBase: '#6b2818',
    woodGrainDark: 'rgba(48, 14, 6, 0.42)',
    woodGrainLight: 'rgba(219, 114, 72, 0.36)',
    groutColor: '#42160c',
    tileLight: '#f5d4bc',
    tileAlt: '#dfa986',
    tileBorderColor: '#8c3b20',
    starTileBg: '#f5be78',
    yardInnerColor: '#f7decb',
    metalTrimColor: '#e8954d',
    metalTrimLight: '#ffd9a8',
    metalness: 0.84,
    feltBase: '#4d1b14',
    feltLight: 'rgba(180, 70, 42, 0.32)',
    feltDark: 'rgba(42, 12, 8, 0.38)',
    courtyardTileA: '#b85c3a',
    courtyardTileB: '#9e4a2c',
    pillarColor: '#c46b47',
    pillarCapColor: '#f0a65a',
    planterPotColor: '#692a1a',
    foliageBaseColor: '#8c4427',
    lanternGlow: '#ff9640',
    moteColor: '#ffd9a8',
    factionColors: [
      {primary: '#c81e3a', light: '#ff5c78', emissive: '#f43f5e'},
      {primary: '#1e64c8', light: '#66a8ff', emissive: '#3b82f6'},
      {primary: '#148f68', light: '#47dca9', emissive: '#10b981'},
      {primary: '#d98c0a', light: '#fcd34d', emissive: '#f59e0b'},
    ],
  },
  andromeda: {
    id: 'andromeda',
    name: 'Andromeda Rift',
    shortLabel: 'ANDROM',
    swatchPrimary: '#34195c',
    swatchAccent: '#2dd4bf',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'quasar',
    defaultDiceStyle: 'andromedaPulse',
    sfxProfile: 'crystal',
    diceAnim: 'warp',
    moveAnim: 'teleport',
    bgColor: '#21153d',
    ambientColor: '#e2f6ff',
    ambientIntensity: 2.25,
    sunColor: '#f5ecff',
    sunIntensity: 3.9,
    hemiSkyColor: '#99f6e4',
    hemiGroundColor: '#581c87',
    hemiIntensity: 1.45,
    boardChassisColor: '#1b1033',
    tableColor: '#29174d',
    tablePedestalColor: '#140b26',
    woodGrainBase: '#221340',
    woodGrainDark: 'rgba(12, 6, 28, 0.52)',
    woodGrainLight: 'rgba(45, 212, 191, 0.25)',
    groutColor: '#2dd4bf',
    tileLight: '#362063',
    tileAlt: '#261647',
    tileBorderColor: '#5eead4',
    starTileBg: '#4c1d6b',
    yardInnerColor: '#241445',
    metalTrimColor: '#2dd4bf',
    metalTrimLight: '#f9a8d4',
    metalness: 0.92,
    feltBase: '#133845',
    feltLight: 'rgba(45, 212, 191, 0.34)',
    feltDark: 'rgba(12, 24, 38, 0.42)',
    courtyardTileA: '#2a1a4d',
    courtyardTileB: '#1f123b',
    pillarColor: '#452b7a',
    pillarCapColor: '#2dd4bf',
    planterPotColor: '#361f61',
    foliageBaseColor: '#0d9488',
    lanternGlow: '#5eead4',
    moteColor: '#f9a8d4',
    factionColors: [
      {primary: '#ec2a68', light: '#ff70a0', emissive: '#f43f5e'},
      {primary: '#3378ff', light: '#7db0ff', emissive: '#3b82f6'},
      {primary: '#0db887', light: '#54f2c4', emissive: '#10b981'},
      {primary: '#f59e0b', light: '#fde047', emissive: '#f59e0b'},
    ],
  },
  galaxy: {
    id: 'galaxy',
    name: 'Spiral Galaxy',
    shortLabel: 'GALAXY',
    swatchPrimary: '#16204f',
    swatchAccent: '#facc15',
    defaultMusicId: 'heroes_journey',
    defaultPieceStyle: 'spiral',
    defaultDiceStyle: 'galacticCore',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#141b3d',
    ambientColor: '#e6eeff',
    ambientIntensity: 2.25,
    sunColor: '#fff6d6',
    sunIntensity: 4.0,
    hemiSkyColor: '#bfdbfe',
    hemiGroundColor: '#4c1d95',
    hemiIntensity: 1.45,
    boardChassisColor: '#12183b',
    tableColor: '#1d275c',
    tablePedestalColor: '#0e1330',
    woodGrainBase: '#17204d',
    woodGrainDark: 'rgba(8, 11, 30, 0.54)',
    woodGrainLight: 'rgba(250, 204, 21, 0.25)',
    groutColor: '#facc15',
    tileLight: '#283675',
    tileAlt: '#1d2757',
    tileBorderColor: '#fde047',
    starTileBg: '#473678',
    yardInnerColor: '#1b2452',
    metalTrimColor: '#facc15',
    metalTrimLight: '#fef08a',
    metalness: 0.94,
    feltBase: '#1e1654',
    feltLight: 'rgba(129, 140, 248, 0.34)',
    feltDark: 'rgba(14, 10, 44, 0.44)',
    courtyardTileA: '#1e2754',
    courtyardTileB: '#161d42',
    pillarColor: '#364487',
    pillarCapColor: '#facc15',
    planterPotColor: '#29336b',
    foliageBaseColor: '#4f46e5',
    lanternGlow: '#fde047',
    moteColor: '#fef08a',
    factionColors: [
      {primary: '#eb2654', light: '#ff6b8b', emissive: '#ff2b5e'},
      {primary: '#2678ff', light: '#73aeff', emissive: '#3b82f6'},
      {primary: '#10b87a', light: '#54f0b5', emissive: '#10b981'},
      {primary: '#f5a614', light: '#fde047', emissive: '#f59e0b'},
    ],
  },
  marble: {
    id: 'marble',
    name: 'Imperial Marble',
    shortLabel: 'MARBLE',
    swatchPrimary: '#e8eef5',
    swatchAccent: '#6a8caf',
    defaultMusicId: 'heroes_journey',
    defaultPieceStyle: 'castle',
    defaultDiceStyle: 'alabasterSilver',
    sfxProfile: 'stone',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#d8e4f0',
    ambientColor: '#f2f7ff',
    ambientIntensity: 1.8,
    sunColor: '#ffffff',
    sunIntensity: 3.6,
    hemiSkyColor: '#eef6ff',
    hemiGroundColor: '#6d7f94',
    hemiIntensity: 1.25,
    boardChassisColor: '#364659',
    tableColor: '#cfd9e3',
    tablePedestalColor: '#8d9dad',
    woodGrainBase: '#cad4df',
    woodGrainDark: 'rgba(110, 128, 148, 0.28)',
    woodGrainLight: 'rgba(250, 253, 255, 0.45)',
    groutColor: '#3d4f63',
    tileLight: '#ffffff',
    tileAlt: '#e3ebf4',
    tileBorderColor: '#6d8299',
    starTileBg: '#d5e6fa',
    yardInnerColor: '#f7faff',
    metalTrimColor: '#d0dce8',
    metalTrimLight: '#f0f6fc',
    metalness: 0.9,
    feltBase: '#1d2d59',
    feltLight: 'rgba(58, 86, 158, 0.3)',
    feltDark: 'rgba(12, 20, 42, 0.34)',
    courtyardTileA: '#e4ecf4',
    courtyardTileB: '#cedae6',
    pillarColor: '#f4f8fc',
    pillarCapColor: '#b9c8d8',
    planterPotColor: '#647990',
    foliageBaseColor: '#25614a',
    lanternGlow: '#93d5ff',
    moteColor: '#e0f2fe',
    factionColors: [
      {primary: '#d42047', light: '#ff5c7c', emissive: '#ff2b55'},
      {primary: '#2458c4', light: '#6699ff', emissive: '#3b82f6'},
      {primary: '#0f946b', light: '#3ee0ac', emissive: '#10b981'},
      {primary: '#d4880c', light: '#facc48', emissive: '#f59e0b'},
    ],
  },
  obsidian: {
    id: 'obsidian',
    name: 'Midnight Obsidian',
    shortLabel: 'NIGHT',
    swatchPrimary: '#1d202b',
    swatchAccent: '#f4c552',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'crystal',
    defaultDiceStyle: 'obsidianGilt',
    sfxProfile: 'metal',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#2b3248',
    ambientColor: '#dce6ff',
    ambientIntensity: 2.1,
    sunColor: '#fff1cc',
    sunIntensity: 3.9,
    hemiSkyColor: '#c4d8ff',
    hemiGroundColor: '#524034',
    hemiIntensity: 1.35,
    boardChassisColor: '#181b24',
    tableColor: '#222634',
    tablePedestalColor: '#141720',
    woodGrainBase: '#1c202c',
    woodGrainDark: 'rgba(8, 10, 16, 0.5)',
    woodGrainLight: 'rgba(72, 82, 110, 0.3)',
    groutColor: '#d9a940',
    tileLight: '#363d52',
    tileAlt: '#272d3d',
    tileBorderColor: '#e5b953',
    starTileBg: '#4c3e22',
    yardInnerColor: '#242938',
    metalTrimColor: '#f2c14e',
    metalTrimLight: '#ffe79e',
    metalness: 0.92,
    feltBase: '#4f131f',
    feltLight: 'rgba(130, 32, 50, 0.32)',
    feltDark: 'rgba(42, 8, 14, 0.36)',
    courtyardTileA: '#2e3547',
    courtyardTileB: '#232838',
    pillarColor: '#485066',
    pillarCapColor: '#cfa244',
    planterPotColor: '#3a3442',
    foliageBaseColor: '#225948',
    lanternGlow: '#ffc247',
    moteColor: '#ffe07d',
    factionColors: [
      {primary: '#e62e49', light: '#ff6b81', emissive: '#ff2e4c'},
      {primary: '#2678eb', light: '#6bb2ff', emissive: '#3b82f6'},
      {primary: '#16ad6e', light: '#4bf2a7', emissive: '#10b981'},
      {primary: '#f09c11', light: '#ffd159', emissive: '#f59e0b'},
    ],
  },
  coastal: {
    id: 'coastal',
    name: 'Coastal Teak',
    shortLabel: 'COAST',
    swatchPrimary: '#b87643',
    swatchAccent: '#28999e',
    defaultMusicId: 'high_seas',
    defaultPieceStyle: 'beacon',
    defaultDiceStyle: 'nauticalTeak',
    sfxProfile: 'coastal',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#cde7ec',
    ambientColor: '#fff9eb',
    ambientIntensity: 1.75,
    sunColor: '#fff6de',
    sunIntensity: 3.8,
    hemiSkyColor: '#e8fbff',
    hemiGroundColor: '#9c7852',
    hemiIntensity: 1.2,
    boardChassisColor: '#8c532a',
    tableColor: '#a6683a',
    tablePedestalColor: '#754420',
    woodGrainBase: '#9c5f32',
    woodGrainDark: 'rgba(92, 48, 18, 0.32)',
    woodGrainLight: 'rgba(218, 160, 108, 0.36)',
    groutColor: '#5c381e',
    tileLight: '#fffaf0',
    tileAlt: '#f2e4cc',
    tileBorderColor: '#9c7752',
    starTileBg: '#c8eee9',
    yardInnerColor: '#fdf8ee',
    metalTrimColor: '#d98448',
    metalTrimLight: '#f7b986',
    metalness: 0.78,
    feltBase: '#13696e',
    feltLight: 'rgba(38, 162, 168, 0.3)',
    feltDark: 'rgba(10, 68, 72, 0.34)',
    courtyardTileA: '#e8dcc6',
    courtyardTileB: '#dacbb0',
    pillarColor: '#f7f1e3',
    pillarCapColor: '#d6a476',
    planterPotColor: '#257e85',
    foliageBaseColor: '#367540',
    lanternGlow: '#ffbc6b',
    moteColor: '#fff4c7',
    factionColors: [
      {primary: '#d9383a', light: '#ff706b', emissive: '#ef4444'},
      {primary: '#1f6bb8', light: '#5ca9f5', emissive: '#2563eb'},
      {primary: '#128f7e', light: '#47d9c3', emissive: '#14b8a6'},
      {primary: '#e08d10', light: '#ffca4d', emissive: '#f59e0b'},
    ],
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Courtyard',
    shortLabel: 'SAKURA',
    swatchPrimary: '#f2b8cb',
    swatchAccent: '#b83360',
    defaultMusicId: 'zen_garden',
    defaultPieceStyle: 'pagoda',
    defaultDiceStyle: 'sakuraPorcelain',
    sfxProfile: 'chime',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#f5dde6',
    ambientColor: '#fff5f8',
    ambientIntensity: 1.75,
    sunColor: '#fff0f5',
    sunIntensity: 3.7,
    hemiSkyColor: '#ffebf2',
    hemiGroundColor: '#9e6879',
    hemiIntensity: 1.2,
    boardChassisColor: '#5c2638',
    tableColor: '#7a3b50',
    tablePedestalColor: '#4a1d2c',
    woodGrainBase: '#692f43',
    woodGrainDark: 'rgba(46, 15, 25, 0.35)',
    woodGrainLight: 'rgba(186, 106, 134, 0.32)',
    groutColor: '#7d3b52',
    tileLight: '#fff7fa',
    tileAlt: '#f9e3ec',
    tileBorderColor: '#cf829d',
    starTileBg: '#ffd4e4',
    yardInnerColor: '#fff7fa',
    metalTrimColor: '#eab696',
    metalTrimLight: '#ffe0cc',
    metalness: 0.82,
    feltBase: '#5e2340',
    feltLight: 'rgba(148, 66, 108, 0.3)',
    feltDark: 'rgba(54, 16, 36, 0.35)',
    courtyardTileA: '#f2e4e9',
    courtyardTileB: '#e3cfd7',
    pillarColor: '#faf0f3',
    pillarCapColor: '#e09bb3',
    planterPotColor: '#9e4765',
    foliageBaseColor: '#d96c93',
    lanternGlow: '#ff9ec2',
    moteColor: '#ffc7dc',
    factionColors: [
      {primary: '#c91e4a', light: '#ff5c85', emissive: '#f43f5e'},
      {primary: '#2c5ec4', light: '#6fa0ff', emissive: '#3b82f6'},
      {primary: '#1b8c67', light: '#4cd6a5', emissive: '#10b981'},
      {primary: '#d68914', light: '#ffbe4d', emissive: '#f59e0b'},
    ],
  },
  cyber: {
    id: 'cyber',
    name: 'Neon Synthgrid',
    shortLabel: 'NEON',
    swatchPrimary: '#1a0e36',
    swatchAccent: '#ff2eb8',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'mech',
    defaultDiceStyle: 'cyberHolo',
    sfxProfile: 'synth',
    diceAnim: 'cyclone',
    moveAnim: 'speedster',
    bgColor: '#1f103d',
    ambientColor: '#ffd6f5',
    ambientIntensity: 2.2,
    sunColor: '#e8f7ff',
    sunIntensity: 3.9,
    hemiSkyColor: '#ff9ee6',
    hemiGroundColor: '#1c2866',
    hemiIntensity: 1.4,
    boardChassisColor: '#170d30',
    tableColor: '#231347',
    tablePedestalColor: '#130a29',
    woodGrainBase: '#1d103b',
    woodGrainDark: 'rgba(10, 5, 24, 0.55)',
    woodGrainLight: 'rgba(255, 46, 184, 0.25)',
    groutColor: '#ff2eb8',
    tileLight: '#2f1c59',
    tileAlt: '#1e123b',
    tileBorderColor: '#ff52c8',
    starTileBg: '#194a69',
    yardInnerColor: '#1d1038',
    metalTrimColor: '#ff38b8',
    metalTrimLight: '#7ef7ff',
    metalness: 0.9,
    feltBase: '#3b0e47',
    feltLight: 'rgba(255, 46, 184, 0.35)',
    feltDark: 'rgba(26, 8, 42, 0.44)',
    courtyardTileA: '#28154d',
    courtyardTileB: '#1c0f38',
    pillarColor: '#3f226e',
    pillarCapColor: '#ff38b8',
    planterPotColor: '#2c1754',
    foliageBaseColor: '#0ea5e9',
    lanternGlow: '#ff38b8',
    moteColor: '#ff8ae0',
    factionColors: [
      {primary: '#ff2463', light: '#ff6e99', emissive: '#ff1f62'},
      {primary: '#2678ff', light: '#73aeff', emissive: '#3b82f6'},
      {primary: '#00c48c', light: '#4dffca', emissive: '#00e6a4'},
      {primary: '#ff9d00', light: '#ffd259', emissive: '#ffaa00'},
    ],
  },
  desert: {
    id: 'desert',
    name: 'Sahara Sunstone',
    shortLabel: 'SAHARA',
    swatchPrimary: '#d9a45b',
    swatchAccent: '#1f57a8',
    defaultMusicId: 'dusty_trail',
    defaultPieceStyle: 'pyramid',
    defaultDiceStyle: 'pharaohGold',
    sfxProfile: 'stone',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#edd5aa',
    ambientColor: '#fff2d6',
    ambientIntensity: 1.75,
    sunColor: '#fff0c7',
    sunIntensity: 4.0,
    hemiSkyColor: '#fff4d4',
    hemiGroundColor: '#a67438',
    hemiIntensity: 1.2,
    boardChassisColor: '#8c5d28',
    tableColor: '#b58042',
    tablePedestalColor: '#7a5020',
    woodGrainBase: '#c28d4c',
    woodGrainDark: 'rgba(125, 76, 26, 0.32)',
    woodGrainLight: 'rgba(247, 214, 152, 0.4)',
    groutColor: '#1f4f94',
    tileLight: '#fcf0d5',
    tileAlt: '#edd6ab',
    tileBorderColor: '#9e6f31',
    starTileBg: '#f5cc6c',
    yardInnerColor: '#fbf1d8',
    metalTrimColor: '#f0be4d',
    metalTrimLight: '#ffe89e',
    metalness: 0.88,
    feltBase: '#183f7d',
    feltLight: 'rgba(48, 108, 196, 0.32)',
    feltDark: 'rgba(12, 34, 74, 0.38)',
    courtyardTileA: '#ebd6ae',
    courtyardTileB: '#dbc191',
    pillarColor: '#f0dec0',
    pillarCapColor: '#e0b048',
    planterPotColor: '#1f5299',
    foliageBaseColor: '#487532',
    lanternGlow: '#ffba3b',
    moteColor: '#ffe794',
    factionColors: [
      {primary: '#c92a2a', light: '#f56565', emissive: '#ef4444'},
      {primary: '#1b58b8', light: '#5c9bff', emissive: '#2563eb'},
      {primary: '#14855c', light: '#45d49f', emissive: '#10b981'},
      {primary: '#d48208', light: '#ffc145', emissive: '#f59e0b'},
    ],
  },
  arctic: {
    id: 'arctic',
    name: 'Frost Palace',
    shortLabel: 'FROST',
    swatchPrimary: '#b8e2fa',
    swatchAccent: '#2570b8',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'glacier',
    defaultDiceStyle: 'glacierCrystal',
    sfxProfile: 'crystal',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#d1ebfa',
    ambientColor: '#eef8ff',
    ambientIntensity: 1.85,
    sunColor: '#ffffff',
    sunIntensity: 3.7,
    hemiSkyColor: '#e8f7ff',
    hemiGroundColor: '#5c85a6',
    hemiIntensity: 1.3,
    boardChassisColor: '#2c5882',
    tableColor: '#9bc8e8',
    tablePedestalColor: '#5a8ab0',
    woodGrainBase: '#b5dcf5',
    woodGrainDark: 'rgba(64, 118, 166, 0.28)',
    woodGrainLight: 'rgba(255, 255, 255, 0.55)',
    groutColor: '#266194',
    tileLight: '#f7fcff',
    tileAlt: '#d7eefc',
    tileBorderColor: '#4e91c7',
    starTileBg: '#b8e2fc',
    yardInnerColor: '#f2faff',
    metalTrimColor: '#d9ecfa',
    metalTrimLight: '#ffffff',
    metalness: 0.9,
    feltBase: '#1b3563',
    feltLight: 'rgba(62, 118, 196, 0.34)',
    feltDark: 'rgba(12, 26, 54, 0.38)',
    courtyardTileA: '#e8f5fc',
    courtyardTileB: '#cfe7f5',
    pillarColor: '#f2f9ff',
    pillarCapColor: '#8cc7ed',
    planterPotColor: '#3c77a8',
    foliageBaseColor: '#2b6e6c',
    lanternGlow: '#7ae2ff',
    moteColor: '#ffffff',
    factionColors: [
      {primary: '#d41f46', light: '#ff6183', emissive: '#f43f5e'},
      {primary: '#1f54c4', light: '#6699ff', emissive: '#2563eb'},
      {primary: '#0e8f6b', light: '#3ee0b2', emissive: '#10b981'},
      {primary: '#d9880f', light: '#ffc547', emissive: '#f59e0b'},
    ],
  },
  jungle: {
    id: 'jungle',
    name: 'Emerald Temple',
    shortLabel: 'JUNGLE',
    swatchPrimary: '#246e48',
    swatchAccent: '#dba43b',
    defaultMusicId: 'island_breeze',
    defaultPieceStyle: 'totem',
    defaultDiceStyle: 'jadeCarved',
    sfxProfile: 'wood',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#cde3c8',
    ambientColor: '#f2fce8',
    ambientIntensity: 1.75,
    sunColor: '#fff8db',
    sunIntensity: 3.8,
    hemiSkyColor: '#e6fae0',
    hemiGroundColor: '#5c7344',
    hemiIntensity: 1.25,
    boardChassisColor: '#254a32',
    tableColor: '#3a6646',
    tablePedestalColor: '#203d29',
    woodGrainBase: '#31593c',
    woodGrainDark: 'rgba(18, 42, 24, 0.38)',
    woodGrainLight: 'rgba(104, 158, 108, 0.32)',
    groutColor: '#1f422b',
    tileLight: '#f0f5e6',
    tileAlt: '#d8e6c8',
    tileBorderColor: '#4e7a56',
    starTileBg: '#c9e8b5',
    yardInnerColor: '#eef5e4',
    metalTrimColor: '#dba43b',
    metalTrimLight: '#fae08c',
    metalness: 0.82,
    feltBase: '#164d36',
    feltLight: 'rgba(46, 138, 96, 0.3)',
    feltDark: 'rgba(10, 42, 28, 0.36)',
    courtyardTileA: '#d4dec4',
    courtyardTileB: '#c2cfa8',
    pillarColor: '#dce3cc',
    pillarCapColor: '#c99b3b',
    planterPotColor: '#a85a36',
    foliageBaseColor: '#236e34',
    lanternGlow: '#ffd452',
    moteColor: '#f0ff99',
    factionColors: [
      {primary: '#d42c37', light: '#ff6970', emissive: '#ef4444'},
      {primary: '#1f64bd', light: '#61a5ff', emissive: '#2563eb'},
      {primary: '#128a50', light: '#47db92', emissive: '#10b981'},
      {primary: '#e0910f', light: '#ffcb47', emissive: '#f59e0b'},
    ],
  },
  candy: {
    id: 'candy',
    name: 'Sugar Kingdom',
    shortLabel: 'CANDY',
    swatchPrimary: '#f78ec2',
    swatchAccent: '#5fe0cb',
    defaultMusicId: 'candy_pop',
    defaultPieceStyle: 'cupcake',
    defaultDiceStyle: 'pastelCandy',
    sfxProfile: 'pop',
    diceAnim: 'snappy',
    moveAnim: 'hop',
    bgColor: '#fae0ef',
    ambientColor: '#fff5fa',
    ambientIntensity: 1.8,
    sunColor: '#fff9f2',
    sunIntensity: 3.7,
    hemiSkyColor: '#ffeef8',
    hemiGroundColor: '#b57b9b',
    hemiIntensity: 1.25,
    boardChassisColor: '#a83673',
    tableColor: '#e882b8',
    tablePedestalColor: '#c45893',
    woodGrainBase: '#f099c8',
    woodGrainDark: 'rgba(176, 62, 124, 0.25)',
    woodGrainLight: 'rgba(255, 240, 250, 0.45)',
    groutColor: '#c9498d',
    tileLight: '#fff8fc',
    tileAlt: '#dffaf5',
    tileBorderColor: '#e87eb5',
    starTileBg: '#fff0b3',
    yardInnerColor: '#fff8fc',
    metalTrimColor: '#f7c568',
    metalTrimLight: '#fff0b8',
    metalness: 0.72,
    feltBase: '#5e1d57',
    feltLight: 'rgba(158, 56, 148, 0.32)',
    feltDark: 'rgba(54, 14, 50, 0.36)',
    courtyardTileA: '#fcebf5',
    courtyardTileB: '#e6faf6',
    pillarColor: '#fff7fb',
    pillarCapColor: '#66decb',
    planterPotColor: '#5bc9b7',
    foliageBaseColor: '#f07bb8',
    lanternGlow: '#ffadce',
    moteColor: '#fff599',
    factionColors: [
      {primary: '#e62968', light: '#ff70a0', emissive: '#f43f5e'},
      {primary: '#3668e0', light: '#7aa4ff', emissive: '#3b82f6'},
      {primary: '#14a382', light: '#54ebca', emissive: '#10b981'},
      {primary: '#eb9610', light: '#ffd159', emissive: '#f59e0b'},
    ],
  },
  steampunk: {
    id: 'steampunk',
    name: 'Clockwork Brass',
    shortLabel: 'CLOCK',
    swatchPrimary: '#8c4b23',
    swatchAccent: '#d99a4e',
    defaultMusicId: 'tavern_tales',
    defaultPieceStyle: 'automaton',
    defaultDiceStyle: 'copperGear',
    sfxProfile: 'metal',
    diceAnim: 'snappy',
    moveAnim: 'hop',
    bgColor: '#dfd0b8',
    ambientColor: '#fff1d9',
    ambientIntensity: 1.7,
    sunColor: '#ffecc7',
    sunIntensity: 3.8,
    hemiSkyColor: '#fff0d4',
    hemiGroundColor: '#7a5230',
    hemiIntensity: 1.15,
    boardChassisColor: '#362319',
    tableColor: '#543524',
    tablePedestalColor: '#2e1d14',
    woodGrainBase: '#472d1e',
    woodGrainDark: 'rgba(26, 15, 10, 0.42)',
    woodGrainLight: 'rgba(168, 104, 58, 0.32)',
    groutColor: '#33241c',
    tileLight: '#f5e7cf',
    tileAlt: '#d9bfa0',
    tileBorderColor: '#8c5b32',
    starTileBg: '#e8c182',
    yardInnerColor: '#f2e4cc',
    metalTrimColor: '#d18243',
    metalTrimLight: '#f7bc7c',
    metalness: 0.88,
    feltBase: '#591a20',
    feltLight: 'rgba(138, 44, 52, 0.3)',
    feltDark: 'rgba(48, 12, 16, 0.36)',
    courtyardTileA: '#d9cbb4',
    courtyardTileB: '#c4b295',
    pillarColor: '#c9b79c',
    pillarCapColor: '#c97b3e',
    planterPotColor: '#734427',
    foliageBaseColor: '#48633b',
    lanternGlow: '#ff9e3b',
    moteColor: '#ffd485',
    factionColors: [
      {primary: '#c4272d', light: '#f26368', emissive: '#ef4444'},
      {primary: '#235fa8', light: '#619ee6', emissive: '#2563eb'},
      {primary: '#1a855c', light: '#4bd19d', emissive: '#10b981'},
      {primary: '#d48712', light: '#fcc44c', emissive: '#f59e0b'},
    ],
  },
  cosmic: {
    id: 'cosmic',
    name: 'Astral Nebula',
    shortLabel: 'COSMIC',
    swatchPrimary: '#3c246b',
    swatchAccent: '#ff9ee6',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'rocket',
    defaultDiceStyle: 'nebulaStar',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'teleport',
    bgColor: '#322454',
    ambientColor: '#eadbff',
    ambientIntensity: 2.2,
    sunColor: '#fff0fc',
    sunIntensity: 3.9,
    hemiSkyColor: '#d8b8ff',
    hemiGroundColor: '#593066',
    hemiIntensity: 1.4,
    boardChassisColor: '#1f1438',
    tableColor: '#2d1c52',
    tablePedestalColor: '#190f2e',
    woodGrainBase: '#271847',
    woodGrainDark: 'rgba(14, 7, 30, 0.5)',
    woodGrainLight: 'rgba(196, 122, 255, 0.28)',
    groutColor: '#f0b8ff',
    tileLight: '#422c70',
    tileAlt: '#301f54',
    tileBorderColor: '#eab8ff',
    starTileBg: '#5c3178',
    yardInnerColor: '#2b1c4d',
    metalTrimColor: '#f0b6ff',
    metalTrimLight: '#ffe8b3',
    metalness: 0.9,
    feltBase: '#1b164d',
    feltLight: 'rgba(84, 72, 186, 0.35)',
    feltDark: 'rgba(14, 10, 46, 0.42)',
    courtyardTileA: '#392761',
    courtyardTileB: '#2b1c4c',
    pillarColor: '#523b82',
    pillarCapColor: '#f2c46d',
    planterPotColor: '#452b73',
    foliageBaseColor: '#693ca3',
    lanternGlow: '#ff94e6',
    moteColor: '#ffeaa3',
    factionColors: [
      {primary: '#eb2f64', light: '#ff709b', emissive: '#ff2b6b'},
      {primary: '#2e7bff', light: '#75b1ff', emissive: '#3b82f6'},
      {primary: '#12b886', light: '#57f2c1', emissive: '#10b981'},
      {primary: '#f5a114', light: '#ffd466', emissive: '#f59e0b'},
    ],
  },
};

/** Resolves the theme-paired dice animation style for any given DiceStyleId. */
export function getDiceAnimForDiceStyle(
  diceId: DiceStyleId,
  fallback: DiceAnimStyle,
): DiceAnimStyle {
  for (const id of BOARD_SKIN_ORDER) {
    if (BOARD_SKINS[id].defaultDiceStyle === diceId) {
      return BOARD_SKINS[id].diceAnim;
    }
  }
  return fallback;
}

/**
 * Dispatches theme-tailored procedural Web Audio sound effects across 8 distinct acoustic
 * profiles (wood, stone, metal, coastal, chime, synth, crystal, pop).
 */
export function playThemeSfx(skinId: BoardSkinId, cue: ThemeSfxCue): void {
  const profile: SfxProfileId = BOARD_SKINS[skinId]?.sfxProfile ?? 'wood';

  if (profile === 'stone') {
    switch (cue) {
      case 'diceRoll':
      case 'diceBounce':
      case 'hop':
        gameAudio.playFootstepStone();
        return;
      case 'diceSettle':
        gameAudio.playFootstepStone();
        gameAudio.playHoverMicroTone();
        return;
      case 'land':
        gameAudio.playFootstepStone();
        gameAudio.playTone({type: 'sine', freq: 640, freqTo: 480, dur: 0.08, gain: 0.06});
        return;
      case 'deploy':
        gameAudio.playConfirmSelect();
        gameAudio.playHoverMicroTone();
        return;
      case 'safe':
        gameAudio.playHoverMicroTone();
        gameAudio.playCoinPickup();
        return;
      case 'capture':
        gameAudio.playSwordClash();
        return;
      case 'finish':
        gameAudio.playLevelUpStinger();
        return;
      case 'select':
        gameAudio.playHoverMicroTone();
        return;
      case 'themeSwitch':
        gameAudio.playConfirmSelect();
        return;
    }
  }

  if (profile === 'metal') {
    switch (cue) {
      case 'diceRoll':
      case 'diceSettle':
      case 'land':
        gameAudio.playShieldBlock();
        return;
      case 'diceBounce':
        gameAudio.playFootstepStone();
        return;
      case 'hop':
        gameAudio.playTone({type: 'triangle', freq: 220, freqTo: 95, dur: 0.09, gain: 0.11});
        return;
      case 'deploy':
        gameAudio.playPowerupChime();
        return;
      case 'safe':
        gameAudio.playTone({type: 'sine', freq: 740, freqTo: 1180, dur: 0.16, gain: 0.08});
        gameAudio.playHoverMicroTone();
        return;
      case 'capture':
        gameAudio.playMeleePunch();
        gameAudio.playSwordClash();
        return;
      case 'finish':
        gameAudio.playLevelUpStinger();
        return;
      case 'select':
        gameAudio.playTone({type: 'triangle', freq: 420, freqTo: 620, dur: 0.07, gain: 0.08});
        return;
      case 'themeSwitch':
        gameAudio.playShieldBlock();
        gameAudio.playTone({type: 'sine', freq: 587.33, freqTo: 880, dur: 0.16, gain: 0.07});
        return;
    }
  }

  if (profile === 'coastal') {
    switch (cue) {
      case 'diceRoll':
        gameAudio.playFootstepWood();
        gameAudio.playTone({type: 'sine', freq: 380, freqTo: 520, dur: 0.07, gain: 0.06});
        return;
      case 'diceBounce':
      case 'land':
        gameAudio.playFootstepWood();
        return;
      case 'diceSettle':
      case 'capture':
        gameAudio.playMeleePunch();
        return;
      case 'hop':
        gameAudio.playFootstepWood();
        gameAudio.playTone({type: 'sine', freq: 520, freqTo: 760, dur: 0.06, gain: 0.06});
        return;
      case 'deploy':
      case 'themeSwitch':
        gameAudio.playPotionGulp();
        gameAudio.playConfirmSelect();
        return;
      case 'safe':
        gameAudio.playConfirmSelect();
        return;
      case 'finish':
        gameAudio.playLevelUpStinger();
        return;
      case 'select':
        gameAudio.playRetroJump();
        return;
    }
  }

  if (profile === 'chime') {
    switch (cue) {
      case 'diceRoll':
        gameAudio.playFootstepWood();
        gameAudio.playTone({type: 'sine', freq: 987.77, freqTo: 1318.5, dur: 0.12, gain: 0.05});
        return;
      case 'diceBounce':
        gameAudio.playFootstepWood();
        return;
      case 'diceSettle':
      case 'land':
        gameAudio.playTone({type: 'sine', freq: 880, freqTo: 659.25, dur: 0.14, gain: 0.06});
        return;
      case 'hop':
        gameAudio.playTone({type: 'sine', freq: 784, freqTo: 1046.5, dur: 0.08, gain: 0.06});
        return;
      case 'deploy':
      case 'themeSwitch':
        gameAudio.playConfirmSelect();
        gameAudio.playTone({type: 'sine', freq: 1318.5, dur: 0.22, gain: 0.05});
        return;
      case 'safe':
        gameAudio.playPowerupChime();
        return;
      case 'capture':
        gameAudio.playSwordClash();
        return;
      case 'finish':
        gameAudio.playLevelUpStinger();
        return;
      case 'select':
        gameAudio.playHoverMicroTone();
        return;
    }
  }

  if (profile === 'synth') {
    switch (cue) {
      case 'diceRoll':
        gameAudio.playArcadeLaser();
        return;
      case 'diceBounce':
        gameAudio.playTone({type: 'sawtooth', freq: 520, freqTo: 240, dur: 0.05, gain: 0.05});
        return;
      case 'diceSettle':
        gameAudio.playConfirmSelect();
        return;
      case 'hop':
        gameAudio.playTone({type: 'square', freq: 340, freqTo: 680, dur: 0.06, gain: 0.06});
        return;
      case 'land':
        gameAudio.playTone({type: 'triangle', freq: 260, freqTo: 130, dur: 0.09, gain: 0.09});
        return;
      case 'deploy':
        gameAudio.playPowerupChime();
        return;
      case 'safe':
        gameAudio.playCoinPickup();
        return;
      case 'capture':
        gameAudio.playArcadeLaser();
        gameAudio.playMeleePunch();
        return;
      case 'finish':
        gameAudio.playLevelUpStinger();
        return;
      case 'select':
        gameAudio.playTone({type: 'square', freq: 720, freqTo: 1080, dur: 0.05, gain: 0.05});
        return;
      case 'themeSwitch':
        gameAudio.playArcadeLaser();
        gameAudio.playConfirmSelect();
        return;
    }
  }

  if (profile === 'crystal') {
    switch (cue) {
      case 'diceRoll':
        gameAudio.playHoverMicroTone();
        gameAudio.playTone({type: 'sine', freq: 1568, freqTo: 2093, dur: 0.14, gain: 0.06});
        return;
      case 'diceBounce':
        gameAudio.playHoverMicroTone();
        return;
      case 'diceSettle':
      case 'land':
        gameAudio.playTone({type: 'sine', freq: 1396.9, freqTo: 1760, dur: 0.14, gain: 0.06});
        return;
      case 'hop':
        gameAudio.playTone({type: 'sine', freq: 1174.7, freqTo: 1568, dur: 0.07, gain: 0.05});
        return;
      case 'deploy':
      case 'safe':
      case 'themeSwitch':
        gameAudio.playPowerupChime();
        return;
      case 'capture':
        gameAudio.playSwordClash();
        return;
      case 'finish':
        gameAudio.playLevelUpStinger();
        return;
      case 'select':
        gameAudio.playHoverMicroTone();
        return;
    }
  }

  if (profile === 'pop') {
    switch (cue) {
      case 'diceRoll':
        gameAudio.playRetroJump();
        return;
      case 'diceBounce':
        gameAudio.playPotionGulp();
        return;
      case 'diceSettle':
      case 'land':
        gameAudio.playConfirmSelect();
        return;
      case 'hop':
        gameAudio.playRetroJump();
        return;
      case 'deploy':
      case 'safe':
        gameAudio.playCoinPickup();
        return;
      case 'capture':
        gameAudio.playMeleePunch();
        gameAudio.playRetroJump();
        return;
      case 'finish':
        gameAudio.playLevelUpStinger();
        return;
      case 'select':
        gameAudio.playCrispClick();
        return;
      case 'themeSwitch':
        gameAudio.playCoinPickup();
        return;
    }
  }

  // Default: 'wood' (Royal Mahogany & Emerald Temple)
  switch (cue) {
    case 'diceRoll':
    case 'diceBounce':
    case 'hop':
      gameAudio.playFootstepWood();
      return;
    case 'diceSettle':
    case 'land':
      gameAudio.playJumpLandingThud();
      return;
    case 'deploy':
    case 'themeSwitch':
      gameAudio.playPowerupChime();
      return;
    case 'safe':
      gameAudio.playCoinPickup();
      return;
    case 'capture':
      gameAudio.playSwordClash();
      return;
    case 'finish':
      gameAudio.playLevelUpStinger();
      return;
    case 'select':
      gameAudio.playCrispClick();
      return;
  }
}

const forgeColorScratch = new THREE.Color();

function shiftHexHue(hex: string, dh: number, ds = 0, dl = 0): string {
  forgeColorScratch.set(hex);
  forgeColorScratch.offsetHSL(dh, ds, dl);
  return `#${forgeColorScratch.getHexString()}`;
}

/** Generates a truly one-of-a-kind procedural Forge Signature remixing metallic trim, atmosphere & engravings. */
export function createRandomForgeSignature(): ForgeSignature {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SIG-';
  for (let i = 0; i < 4; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  const hue = Math.random();
  const accent = new THREE.Color().setHSL(hue, 0.72, 0.58);
  const accentLight = new THREE.Color().setHSL((hue + 0.04) % 1, 0.78, 0.78);
  const surface = new THREE.Color().setHSL((hue + 0.52) % 1, 0.36, 0.19);
  return {
    code,
    hueShift: (Math.random() - 0.5) * 0.75,
    accentHex: `#${accent.getHexString()}`,
    accentLightHex: `#${accentLight.getHexString()}`,
    surfaceHex: `#${surface.getHexString()}`,
    patternSeed: Math.floor(1000 + Math.random() * 8999),
  };
}

/** Returns a procedurally remixed BoardSkinConfig when a ForgeSignature is active, preserving crisp contrast. */
export function applyForgeSignature(
  base: BoardSkinConfig,
  sig: ForgeSignature | null,
): BoardSkinConfig {
  if (!sig) return base;
  const dh = sig.hueShift;
  return {
    ...base,
    name: `${base.name} · ${sig.code}`,
    swatchPrimary: sig.surfaceHex,
    swatchAccent: sig.accentHex,
    bgColor: shiftHexHue(base.bgColor, dh * 0.65),
    boardChassisColor: sig.surfaceHex,
    tableColor: shiftHexHue(sig.surfaceHex, 0.03, 0.04, 0.06),
    tablePedestalColor: shiftHexHue(sig.surfaceHex, -0.02, 0, -0.05),
    woodGrainBase: sig.surfaceHex,
    metalTrimColor: sig.accentHex,
    metalTrimLight: sig.accentLightHex,
    groutColor: shiftHexHue(base.groutColor, dh * 0.5),
    starTileBg: shiftHexHue(base.starTileBg, dh * 0.4),
    feltBase: shiftHexHue(base.feltBase, dh * 0.7),
    pillarCapColor: sig.accentHex,
    lanternGlow: sig.accentLightHex,
    moteColor: sig.accentLightHex,
    foliageBaseColor: shiftHexHue(base.foliageBaseColor, dh * 0.4),
    planterPotColor: shiftHexHue(base.planterPotColor, dh * 0.6),
  };
}
