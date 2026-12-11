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
    bg: '#231e35',
    border: '#95d5bf',
    innerFrame: '#ab8dcd',
    pipColor: '#88d8bd',
    onePipColor: '#e1b8e8',
    pipShape: 'ring',
    cornerStyle: 'stars',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#16282b',
    emissiveIntensity: 0.3,
  },
  arcSurge: {
    id: 'arcSurge',
    name: 'Arc Surge',
    shortLabel: 'VOLT',
    bg: '#1d2534',
    border: '#84bcc8',
    innerFrame: '#dfd18b',
    pipColor: '#dfd18b',
    onePipColor: '#77b9db',
    pipShape: 'star',
    cornerStyle: 'circuit',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#142432',
    emissiveIntensity: 0.3,
  },
  meadowGloss: {
    id: 'meadowGloss',
    name: 'Meadow Gloss',
    shortLabel: 'GLOSS',
    bg: '#e0e5e8',
    border: '#587e9c',
    innerFrame: '#94b773',
    pipColor: '#416886',
    onePipColor: '#779c56',
    pipShape: 'circle',
    cornerStyle: 'dots',
    roughness: 0.35,
    metalness: 0.15,
  },
  frostedAero: {
    id: 'frostedAero',
    name: 'Frosted Deck',
    shortLabel: 'FROSTED',
    bg: '#29303a',
    border: '#7eadc7',
    innerFrame: '#8fd1c4',
    pipColor: '#d5dfe5',
    onePipColor: '#7ccabc',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#101b24',
    emissiveIntensity: 0.17,
  },
  matteKeycap: {
    id: 'matteKeycap',
    name: 'Matte Keycap',
    shortLabel: 'KEYCAP',
    bg: '#2e2e30',
    border: '#707074',
    innerFrame: '#d19870',
    pipColor: '#e1e1e2',
    onePipColor: '#dfa174',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.55,
    metalness: 0.12,
  },
  titaniumPearl: {
    id: 'titaniumPearl',
    name: 'Titanium Pearl',
    shortLabel: 'PEARL',
    bg: '#d0d3db',
    border: '#6d74a8',
    innerFrame: '#a3acd3',
    pipColor: '#393c68',
    onePipColor: '#555caf',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.35,
    metalness: 0.35,
  },
  obsidianEmber: {
    id: 'obsidianEmber',
    name: 'Obsidian Ember',
    shortLabel: 'EMBER',
    bg: '#211c1a',
    border: '#c2896d',
    innerFrame: '#d8b878',
    pipColor: '#d19870',
    onePipColor: '#cc6a64',
    pipShape: 'diamond',
    cornerStyle: 'rivets',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#2c140e',
    emissiveIntensity: 0.3,
  },
  abyssalPearl: {
    id: 'abyssalPearl',
    name: 'Abyssal Pearl',
    shortLabel: 'ABYSS',
    bg: '#223039',
    border: '#84bcc8',
    innerFrame: '#b4dce0',
    pipColor: '#b4dce0',
    onePipColor: '#d88ab0',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.35,
    metalness: 0.32,
    emissive: '#12232d',
    emissiveIntensity: 0.25,
  },
  amberMaple: {
    id: 'amberMaple',
    name: 'Amber Maple',
    shortLabel: 'MAPLE',
    bg: '#e6e0c9',
    border: '#91664f',
    innerFrame: '#aa5e56',
    pipColor: '#7d503b',
    onePipColor: '#ba574e',
    pipShape: 'petal',
    cornerStyle: 'filigree',
    roughness: 0.35,
    metalness: 0.18,
  },
  ivoryGold: {
    id: 'ivoryGold',
    name: 'Ivory & Gold',
    shortLabel: 'IVORY',
    bg: '#e5e1d9',
    border: '#968365',
    innerFrame: '#b9aa8a',
    pipColor: '#2e2723',
    onePipColor: '#a2463f',
    pipShape: 'circle',
    cornerStyle: 'filigree',
    roughness: 0.45,
    metalness: 0.05,
  },
  lunarCrater: {
    id: 'lunarCrater',
    name: 'Lunar Regolith',
    shortLabel: 'LUNAR',
    bg: '#bdc3ca',
    border: '#50565f',
    innerFrame: '#9db8d6',
    pipColor: '#29303a',
    onePipColor: '#476ebb',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.35,
    metalness: 0.26,
  },
  deepSpace: {
    id: 'deepSpace',
    name: 'Starfield Void',
    shortLabel: 'SPACE',
    bg: '#11141b',
    border: '#7eadc7',
    innerFrame: '#bcd3df',
    pipColor: '#d5dfe5',
    onePipColor: '#77b9db',
    pipShape: 'star',
    cornerStyle: 'dots',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#0b1527',
    emissiveIntensity: 0.28,
  },
  martianOxide: {
    id: 'martianOxide',
    name: 'Martian Basalt',
    shortLabel: 'MARS',
    bg: '#784c3f',
    border: '#c7a788',
    innerFrame: '#e0cab0',
    pipColor: '#e5d8c4',
    onePipColor: '#eed38d',
    pipShape: 'diamond',
    cornerStyle: 'rivets',
    roughness: 0.35,
    metalness: 0.28,
  },
  andromedaPulse: {
    id: 'andromedaPulse',
    name: 'Andromeda Rift',
    shortLabel: 'ANDROMEDA',
    bg: '#221e34',
    border: '#84bbb1',
    innerFrame: '#cb85a7',
    pipColor: '#8fd1c4',
    onePipColor: '#d88ab0',
    pipShape: 'ring',
    cornerStyle: 'stars',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#18122b',
    emissiveIntensity: 0.29,
  },
  galacticCore: {
    id: 'galacticCore',
    name: 'Galactic Gold',
    shortLabel: 'GALAXY',
    bg: '#20273d',
    border: '#d5c289',
    innerFrame: '#9db8d6',
    pipColor: '#dfd18b',
    onePipColor: '#ffffff',
    pipShape: 'star',
    cornerStyle: 'stars',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#161c36',
    emissiveIntensity: 0.26,
  },
  alabasterSilver: {
    id: 'alabasterSilver',
    name: 'Alabaster Silver',
    shortLabel: 'SILVER',
    bg: '#e3e5e9',
    border: '#838e9a',
    innerFrame: '#bdc6d0',
    pipColor: '#293039',
    onePipColor: '#af525b',
    pipShape: 'diamond',
    cornerStyle: 'clean',
    roughness: 0.35,
    metalness: 0.28,
  },
  obsidianGilt: {
    id: 'obsidianGilt',
    name: 'Obsidian Gilt',
    shortLabel: 'OBSIDIAN',
    bg: '#24272f',
    border: '#ccb78b',
    innerFrame: '#ae9364',
    pipColor: '#e3d7b1',
    onePipColor: '#da7279',
    pipShape: 'diamond',
    cornerStyle: 'filigree',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#251f13',
    emissiveIntensity: 0.12,
  },
  nauticalTeak: {
    id: 'nauticalTeak',
    name: 'Nautical Brass',
    shortLabel: 'NAUTICAL',
    bg: '#e9e4dc',
    border: '#a57f67',
    innerFrame: '#598789',
    pipColor: '#39585d',
    onePipColor: '#b76358',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.35,
    metalness: 0.16,
  },
  sakuraPorcelain: {
    id: 'sakuraPorcelain',
    name: 'Sakura Porcelain',
    shortLabel: 'SAKURA',
    bg: '#e8e1e3',
    border: '#b78996',
    innerFrame: '#d6b4be',
    pipColor: '#a45969',
    onePipColor: '#863d4d',
    pipShape: 'petal',
    cornerStyle: 'filigree',
    roughness: 0.35,
    metalness: 0.08,
  },
  cyberHolo: {
    id: 'cyberHolo',
    name: 'Cyber Neon',
    shortLabel: 'CYBER',
    bg: '#1d1a2c',
    border: '#b67e9b',
    innerFrame: '#80cddb',
    pipColor: '#c681aa',
    onePipColor: '#86dceb',
    pipShape: 'square',
    cornerStyle: 'circuit',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#2a1123',
    emissiveIntensity: 0.3,
  },
  pharaohGold: {
    id: 'pharaohGold',
    name: 'Pharaoh Gold',
    shortLabel: 'GOLD',
    bg: '#d3be8e',
    border: '#775f48',
    innerFrame: '#3f5c87',
    pipColor: '#2f4365',
    onePipColor: '#8e4241',
    pipShape: 'diamond',
    cornerStyle: 'filigree',
    roughness: 0.35,
    metalness: 0.35,
  },
  glacierCrystal: {
    id: 'glacierCrystal',
    name: 'Glacier Ice',
    shortLabel: 'GLACIER',
    bg: '#d5e0e6',
    border: '#7798b0',
    innerFrame: '#ebebeb',
    pipColor: '#446889',
    onePipColor: '#2e4d6e',
    pipShape: 'snowflake',
    cornerStyle: 'stars',
    roughness: 0.35,
    metalness: 0.25,
    emissive: '#223646',
    emissiveIntensity: 0.1,
  },
  jadeCarved: {
    id: 'jadeCarved',
    name: 'Carved Jade',
    shortLabel: 'JADE',
    bg: '#416453',
    border: '#bfab83',
    innerFrame: '#87b29a',
    pipColor: '#e0d2aa',
    onePipColor: '#de8976',
    pipShape: 'square',
    cornerStyle: 'filigree',
    roughness: 0.35,
    metalness: 0.24,
  },
  pastelCandy: {
    id: 'pastelCandy',
    name: 'Candy Swirl',
    shortLabel: 'CANDY',
    bg: '#e9e3e6',
    border: '#c186a0',
    innerFrame: '#88c3b7',
    pipColor: '#ad6582',
    onePipColor: '#d87186',
    pipShape: 'star',
    cornerStyle: 'dots',
    roughness: 0.35,
    metalness: 0.06,
  },
  copperGear: {
    id: 'copperGear',
    name: 'Clockwork Copper',
    shortLabel: 'COPPER',
    bg: '#b28e71',
    border: '#46362d',
    innerFrame: '#d9c8a8',
    pipColor: '#2c211b',
    onePipColor: '#853e37',
    pipShape: 'gear',
    cornerStyle: 'rivets',
    roughness: 0.35,
    metalness: 0.35,
  },
  nebulaStar: {
    id: 'nebulaStar',
    name: 'Astral Nebula',
    shortLabel: 'NEBULA',
    bg: '#382645',
    border: '#ceafd3',
    innerFrame: '#e2d6a7',
    pipColor: '#dbc7e0',
    onePipColor: '#e8c57d',
    pipShape: 'diamond',
    cornerStyle: 'stars',
    roughness: 0.35,
    metalness: 0.35,
    emissive: '#291932',
    emissiveIntensity: 0.26,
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
    swatchPrimary: '#1f2433',
    swatchAccent: '#95d5bf',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'portal',
    defaultDiceStyle: 'quantumCube',
    sfxProfile: 'synth',
    diceAnim: 'warp',
    moveAnim: 'teleport',
    bgColor: '#1e222e',
    ambientColor: '#edf8f5',
    ambientIntensity: 1.36,
    sunColor: '#f4fbfa',
    sunIntensity: 2.42,
    hemiSkyColor: '#cee8e2',
    hemiGroundColor: '#3c2f55',
    hemiIntensity: 1.01,
    boardChassisColor: '#1d212f',
    tableColor: '#272d40',
    tablePedestalColor: '#191c27',
    woodGrainBase: '#222839',
    woodGrainDark: 'rgba(19, 22, 31, 0.47)',
    woodGrainLight: 'rgba(136, 216, 189, 0.21)',
    groutColor: '#95d5bf',
    tileLight: '#31394f',
    tileAlt: '#262d3f',
    tileBorderColor: '#9acec4',
    starTileBg: '#393053',
    yardInnerColor: '#242a3b',
    metalTrimColor: '#95d5bf',
    metalTrimLight: '#c2b2d3',
    metalness: 0.4,
    feltBase: '#2a3d41',
    feltLight: 'rgba(136, 216, 189, 0.29)',
    feltDark: 'rgba(25, 33, 39, 0.37)',
    courtyardTileA: '#292f41',
    courtyardTileB: '#202533',
    pillarColor: '#3c455f',
    pillarCapColor: '#95d5bf',
    planterPotColor: '#2f2c47',
    foliageBaseColor: '#548881',
    lanternGlow: '#6dac96',
    moteColor: '#9a8bab',
    factionColors: [
      {primary: '#b44157', light: '#d27a8f', emissive: '#472026'},
      {primary: '#2459b0', light: '#6488b8', emissive: '#1b2e4c'},
      {primary: '#4cb588', light: '#87e0bd', emissive: '#0f3626'},
      {primary: '#f6bc5b', light: '#ebd97f', emissive: '#3e2903'},
    ],
  },
  hyperbolt: {
    id: 'hyperbolt',
    name: 'Hyper-Bolt',
    shortLabel: 'VOLT',
    swatchPrimary: '#20293a',
    swatchAccent: '#84bcc8',
    defaultMusicId: 'stadium_rush',
    defaultPieceStyle: 'voltbolt',
    defaultDiceStyle: 'arcSurge',
    sfxProfile: 'synth',
    diceAnim: 'cyclone',
    moveAnim: 'speedster',
    bgColor: '#1e2431',
    ambientColor: '#edf4f6',
    ambientIntensity: 1.36,
    sunColor: '#fbfaf2',
    sunIntensity: 2.48,
    hemiSkyColor: '#b4cbd7',
    hemiGroundColor: '#303f54',
    hemiIntensity: 1.01,
    boardChassisColor: '#1e2635',
    tableColor: '#283348',
    tablePedestalColor: '#181d29',
    woodGrainBase: '#232c3e',
    woodGrainDark: 'rgba(18, 22, 31, 0.47)',
    woodGrainLight: 'rgba(223, 209, 139, 0.24)',
    groutColor: '#84bcc8',
    tileLight: '#303c55',
    tileAlt: '#252e42',
    tileBorderColor: '#dcd199',
    starTileBg: '#364c5e',
    yardInnerColor: '#242d40',
    metalTrimColor: '#84bcc8',
    metalTrimLight: '#e2ddb3',
    metalness: 0.4,
    feltBase: '#233343',
    feltLight: 'rgba(120, 191, 204, 0.31)',
    feltDark: 'rgba(23, 31, 42, 0.37)',
    courtyardTileA: '#273143',
    courtyardTileB: '#202837',
    pillarColor: '#3d4a66',
    pillarCapColor: '#dcd199',
    planterPotColor: '#303f54',
    foliageBaseColor: '#4f7fa3',
    lanternGlow: '#b2a770',
    moteColor: '#76a6ac',
    factionColors: [
      {primary: '#b5414e', light: '#d37a89', emissive: '#472023'},
      {primary: '#2d58b1', light: '#6088c0', emissive: '#1d2d4c'},
      {primary: '#56b38f', light: '#81e0bf', emissive: '#133528'},
      {primary: '#f6bc5b', light: '#ebd97f', emissive: '#3e2903'},
    ],
  },
  meadow01: {
    id: 'meadow01',
    name: 'Meadow 2001',
    shortLabel: 'MEADOW',
    swatchPrimary: '#4f7fa3',
    swatchAccent: '#98b47f',
    defaultMusicId: 'candy_pop',
    defaultPieceStyle: 'cursor',
    defaultDiceStyle: 'meadowGloss',
    sfxProfile: 'pop',
    diceAnim: 'snappy',
    moveAnim: 'glide',
    bgColor: '#afcada',
    ambientColor: '#f8fafb',
    ambientIntensity: 1.15,
    sunColor: '#ffffff',
    sunIntensity: 2.42,
    hemiSkyColor: '#e7eff3',
    hemiGroundColor: '#749657',
    hemiIntensity: 0.91,
    boardChassisColor: '#416886',
    tableColor: '#4f7fa3',
    tablePedestalColor: '#385971',
    woodGrainBase: '#619bbf',
    woodGrainDark: 'rgba(65, 104, 134, 0.29)',
    woodGrainLight: 'rgba(213, 223, 229, 0.41)',
    groutColor: '#486780',
    tileLight: '#ebebeb',
    tileAlt: '#d5dfe5',
    tileBorderColor: '#7eadc7',
    starTileBg: '#d0e2b1',
    yardInnerColor: '#e6e8ea',
    metalTrimColor: '#98b47f',
    metalTrimLight: '#dee5d0',
    metalness: 0.4,
    feltBase: '#497653',
    feltLight: 'rgba(148, 183, 115, 0.3)',
    feltDark: 'rgba(52, 81, 60, 0.29)',
    courtyardTileA: '#94b773',
    courtyardTileB: '#749657',
    pillarColor: '#e0e5e8',
    pillarCapColor: '#7eadc7',
    planterPotColor: '#4f7fa3',
    foliageBaseColor: '#5b7545',
    lanternGlow: '#97ad77',
    moteColor: '#bebebe',
    factionColors: [
      {primary: '#b5414d', light: '#d47a84', emissive: '#472022'},
      {primary: '#2d58b1', light: '#5c89c0', emissive: '#1d2d4c'},
      {primary: '#5ab56e', light: '#91e0a6', emissive: '#15361c'},
      {primary: '#fcba43', light: '#ffcf83', emissive: '#3e2903'},
    ],
  },
  prismdesk: {
    id: 'prismdesk',
    name: 'Frosted Deck',
    shortLabel: 'DECK',
    swatchPrimary: '#29303a',
    swatchAccent: '#7eadc7',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'glassorb',
    defaultDiceStyle: 'frostedAero',
    sfxProfile: 'crystal',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#29303a',
    ambientColor: '#ebf0f4',
    ambientIntensity: 1.33,
    sunColor: '#f9fafa',
    sunIntensity: 2.36,
    hemiSkyColor: '#d4e1e8',
    hemiGroundColor: '#3d4550',
    hemiIntensity: 0.98,
    boardChassisColor: '#1b202b',
    tableColor: '#29303a',
    tablePedestalColor: '#1b202b',
    woodGrainBase: '#29303a',
    woodGrainDark: 'rgba(27, 32, 43, 0.42)',
    woodGrainLight: 'rgba(115, 174, 206, 0.2)',
    groutColor: '#7eadc7',
    tileLight: '#3d4550',
    tileAlt: '#313842',
    tileBorderColor: '#9acec4',
    starTileBg: '#354f5a',
    yardInnerColor: '#29303a',
    metalTrimColor: '#7eadc7',
    metalTrimLight: '#b5dbd2',
    metalness: 0.4,
    feltBase: '#283c44',
    feltLight: 'rgba(115, 174, 206, 0.26)',
    feltDark: 'rgba(27, 32, 43, 0.37)',
    courtyardTileA: '#323a45',
    courtyardTileB: '#29303a',
    pillarColor: '#4f5662',
    pillarCapColor: '#7eadc7',
    planterPotColor: '#3d4550',
    foliageBaseColor: '#548881',
    lanternGlow: '#72a59b',
    moteColor: '#96a8b2',
    factionColors: [
      {primary: '#b5414f', light: '#c0868d', emissive: '#472023'},
      {primary: '#2459b0', light: '#6989ad', emissive: '#1b2e4c'},
      {primary: '#4cb588', light: '#92ddbc', emissive: '#0f3626'},
      {primary: '#f6bc5b', light: '#f0d685', emissive: '#3e2903'},
    ],
  },
  nordicshell: {
    id: 'nordicshell',
    name: 'Nordic Shell',
    shortLabel: 'NORDIC',
    swatchPrimary: '#2e2e30',
    swatchAccent: '#ca9b7b',
    defaultMusicId: 'zen_garden',
    defaultPieceStyle: 'monolith',
    defaultDiceStyle: 'matteKeycap',
    sfxProfile: 'stone',
    diceAnim: 'snappy',
    moveAnim: 'glide',
    bgColor: '#434347',
    ambientColor: '#f4f4f4',
    ambientIntensity: 1.24,
    sunColor: '#fcfbf6',
    sunIntensity: 2.29,
    hemiSkyColor: '#e4e4e5',
    hemiGroundColor: '#545459',
    hemiIntensity: 0.94,
    boardChassisColor: '#202022',
    tableColor: '#2e2e30',
    tablePedestalColor: '#202022',
    woodGrainBase: '#2e2e30',
    woodGrainDark: 'rgba(18, 18, 19, 0.38)',
    woodGrainLight: 'rgba(112, 112, 117, 0.21)',
    groutColor: '#545459',
    tileLight: '#e1e1e2',
    tileAlt: '#d4d4d5',
    tileBorderColor: '#707074',
    starTileBg: '#e0cbb3',
    yardInnerColor: '#e7e7e7',
    metalTrimColor: '#ca9b7b',
    metalTrimLight: '#e5ddd2',
    metalness: 0.4,
    feltBase: '#343437',
    feltLight: 'rgba(209, 152, 112, 0.21)',
    feltDark: 'rgba(32, 32, 34, 0.36)',
    courtyardTileA: '#545459',
    courtyardTileB: '#434347',
    pillarColor: '#707075',
    pillarCapColor: '#ca9b7b',
    planterPotColor: '#434347',
    foliageBaseColor: '#5b7545',
    lanternGlow: '#a47758',
    moteColor: '#b3a28f',
    factionColors: [
      {primary: '#b6433b', light: '#d57b78', emissive: '#47211d'},
      {primary: '#2d58b1', light: '#5c89c0', emissive: '#1d2d4c'},
      {primary: '#69b27a', light: '#91e0a6', emissive: '#1a3520'},
      {primary: '#fcba43', light: '#ffcf83', emissive: '#3e2903'},
    ],
  },
  alumina: {
    id: 'alumina',
    name: 'Alumina Studio',
    shortLabel: 'ALUMINA',
    swatchPrimary: '#c1c6cd',
    swatchAccent: '#868ebe',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'quartz',
    defaultDiceStyle: 'titaniumPearl',
    sfxProfile: 'chime',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#d2d6dc',
    ambientColor: '#ffffff',
    ambientIntensity: 1.18,
    sunColor: '#ffffff',
    sunIntensity: 2.29,
    hemiSkyColor: '#f3f5f6',
    hemiGroundColor: '#929ba6',
    hemiIntensity: 0.91,
    boardChassisColor: '#69727e',
    tableColor: '#c1c6cd',
    tablePedestalColor: '#929ba6',
    woodGrainBase: '#cfd2d7',
    woodGrainDark: 'rgba(146, 155, 166, 0.2)',
    woodGrainLight: 'rgba(235, 235, 235, 0.55)',
    groutColor: '#6a727c',
    tileLight: '#ebebeb',
    tileAlt: '#e0e2e4',
    tileBorderColor: '#949aa4',
    starTileBg: '#d3d6e3',
    yardInnerColor: '#e5e7e8',
    metalTrimColor: '#949aa4',
    metalTrimLight: '#e6e7e7',
    metalness: 0.4,
    feltBase: '#393c68',
    feltLight: 'rgba(132, 141, 199, 0.26)',
    feltDark: 'rgba(38, 39, 65, 0.31)',
    courtyardTileA: '#d4d7db',
    courtyardTileB: '#c1c6cd',
    pillarColor: '#e5e7e8',
    pillarCapColor: '#a5adcd',
    planterPotColor: '#929ba6',
    foliageBaseColor: '#4f5662',
    lanternGlow: '#8087a6',
    moteColor: '#bebebe',
    factionColors: [
      {primary: '#b5414d', light: '#d47a84', emissive: '#472022'},
      {primary: '#4b50b0', light: '#767fc6', emissive: '#262a4b'},
      {primary: '#5cb28c', light: '#87e0b7', emissive: '#153527'},
      {primary: '#f4bd61', light: '#fad27e', emissive: '#3d2a06'},
    ],
  },
  volcano: {
    id: 'volcano',
    name: 'Volcanic Caldera',
    shortLabel: 'VOLCANO',
    swatchPrimary: '#2b201e',
    swatchAccent: '#c2896d',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'magma',
    defaultDiceStyle: 'obsidianEmber',
    sfxProfile: 'metal',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#2f211f',
    ambientColor: '#eee5df',
    ambientIntensity: 1.3,
    sunColor: '#e5d6c7',
    sunIntensity: 2.48,
    hemiSkyColor: '#d7c2b5',
    hemiGroundColor: '#522d25',
    hemiIntensity: 0.98,
    boardChassisColor: '#211a19',
    tableColor: '#2d2220',
    tablePedestalColor: '#1a1514',
    woodGrainBase: '#281e1c',
    woodGrainDark: 'rgba(18, 13, 13, 0.47)',
    woodGrainLight: 'rgba(203, 133, 97, 0.26)',
    groutColor: '#c2896d',
    tileLight: '#3c2e2a',
    tileAlt: '#2d2321',
    tileBorderColor: '#ca9b7b',
    starTileBg: '#6b4033',
    yardInnerColor: '#2c211f',
    metalTrimColor: '#c2896d',
    metalTrimLight: '#dcd199',
    metalness: 0.4,
    feltBase: '#40241f',
    feltLight: 'rgba(203, 133, 97, 0.31)',
    feltDark: 'rgba(35, 21, 18, 0.41)',
    courtyardTileA: '#342724',
    courtyardTileB: '#271e1c',
    pillarColor: '#463430',
    pillarCapColor: '#c2896d',
    planterPotColor: '#3a2925',
    foliageBaseColor: '#824b3b',
    lanternGlow: '#a47758',
    moteColor: '#b2a770',
    factionColors: [
      {primary: '#b64244', light: '#d47a81', emissive: '#47201f'},
      {primary: '#2d58b1', light: '#5c89c0', emissive: '#1d2d4c'},
      {primary: '#5ab56e', light: '#91e0a6', emissive: '#15361c'},
      {primary: '#f6bc5b', light: '#ebd97f', emissive: '#3e2903'},
    ],
  },
  atlantis: {
    id: 'atlantis',
    name: 'Atlantis Reef',
    shortLabel: 'ATLANTIS',
    swatchPrimary: '#314b59',
    swatchAccent: '#84bcc8',
    defaultMusicId: 'island_breeze',
    defaultPieceStyle: 'trident',
    defaultDiceStyle: 'abyssalPearl',
    sfxProfile: 'coastal',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#2c404c',
    ambientColor: '#e9f3f5',
    ambientIntensity: 1.33,
    sunColor: '#eff7f8',
    sunIntensity: 2.42,
    hemiSkyColor: '#b4cbd7',
    hemiGroundColor: '#283c44',
    hemiIntensity: 0.98,
    boardChassisColor: '#23343d',
    tableColor: '#304855',
    tablePedestalColor: '#1d2a33',
    woodGrainBase: '#2b3f4b',
    woodGrainDark: 'rgba(23, 33, 40, 0.42)',
    woodGrainLight: 'rgba(120, 191, 204, 0.24)',
    groutColor: '#84bcc8',
    tileLight: '#cddfe2',
    tileAlt: '#afd0d6',
    tileBorderColor: '#5d8694',
    starTileBg: '#b4dce0',
    yardInnerColor: '#dbe6e8',
    metalTrimColor: '#84bcc8',
    metalTrimLight: '#d0e3e4',
    metalness: 0.4,
    feltBase: '#324f56',
    feltLight: 'rgba(120, 191, 204, 0.29)',
    feltDark: 'rgba(27, 40, 46, 0.36)',
    courtyardTileA: '#344d5a',
    courtyardTileB: '#2a3e49',
    pillarColor: '#4b6a77',
    pillarCapColor: '#9ecfd6',
    planterPotColor: '#466f7e',
    foliageBaseColor: '#548881',
    lanternGlow: '#76a6ac',
    moteColor: '#90afb3',
    factionColors: [
      {primary: '#b5414d', light: '#d47a84', emissive: '#472022'},
      {primary: '#2d58b1', light: '#5c89c0', emissive: '#1d2d4c'},
      {primary: '#5cafa5', light: '#89ddce', emissive: '#153430'},
      {primary: '#f6bc5b', light: '#ebd97f', emissive: '#3e2903'},
    ],
  },
  autumn: {
    id: 'autumn',
    name: 'Feywild Autumn',
    shortLabel: 'AUTUMN',
    swatchPrimary: '#824b3b',
    swatchAccent: '#d3b986',
    defaultMusicId: 'tavern_tales',
    defaultPieceStyle: 'lantern',
    defaultDiceStyle: 'amberMaple',
    sfxProfile: 'wood',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#d8c7b5',
    ambientColor: '#f7f3ee',
    ambientIntensity: 1.08,
    sunColor: '#f1eadf',
    sunIntensity: 2.42,
    hemiSkyColor: '#f4efe8',
    hemiGroundColor: '#824b3b',
    hemiIntensity: 0.88,
    boardChassisColor: '#58352b',
    tableColor: '#724638',
    tablePedestalColor: '#482c24',
    woodGrainBase: '#683f33',
    woodGrainDark: 'rgba(52, 31, 25, 0.32)',
    woodGrainLight: 'rgba(207, 160, 105, 0.29)',
    groutColor: '#4f342c',
    tileLight: '#e9e4de',
    tileAlt: '#ddd0c0',
    tileBorderColor: '#91664f',
    starTileBg: '#e2d6a7',
    yardInnerColor: '#e9e6e1',
    metalTrimColor: '#c8a276',
    metalTrimLight: '#e2ddb3',
    metalness: 0.4,
    feltBase: '#5d3431',
    feltLight: 'rgba(207, 160, 105, 0.26)',
    feltDark: 'rgba(64, 32, 30, 0.31)',
    courtyardTileA: '#cfbda8',
    courtyardTileB: '#c0a992',
    pillarColor: '#ddd2c5',
    pillarCapColor: '#c8a276',
    planterPotColor: '#824b3b',
    foliageBaseColor: '#a05c46',
    lanternGlow: '#aa925f',
    moteColor: '#b4ab86',
    factionColors: [
      {primary: '#b6433b', light: '#d57b78', emissive: '#47211d'},
      {primary: '#3157b1', light: '#5c89c0', emissive: '#1e2d4c'},
      {primary: '#69b27a', light: '#91e0a6', emissive: '#1a3520'},
      {primary: '#f4bd61', light: '#fad27e', emissive: '#3d2a06'},
    ],
  },
  mahogany: {
    id: 'mahogany',
    name: 'Royal Mahogany',
    shortLabel: 'ROYAL',
    swatchPrimary: '#5a4232',
    swatchAccent: '#968569',
    defaultMusicId: 'stadium_rush',
    defaultPieceStyle: 'crown',
    defaultDiceStyle: 'ivoryGold',
    sfxProfile: 'wood',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#332d28',
    ambientColor: '#fef8f1',
    ambientIntensity: 0.78,
    sunColor: '#fef9f2',
    sunIntensity: 2.0,
    hemiSkyColor: '#f6f3ed',
    hemiGroundColor: '#6c5d4e',
    hemiIntensity: 0.6,
    boardChassisColor: '#4c372a',
    tableColor: '#5a4232',
    tablePedestalColor: '#382b22',
    woodGrainBase: '#413025',
    woodGrainDark: 'rgba(29, 22, 17, 0.28)',
    woodGrainLight: 'rgba(97, 76, 60, 0.28)',
    groutColor: '#31271f',
    tileLight: '#e5e1da',
    tileAlt: '#dbd5ca',
    tileBorderColor: '#887864',
    starTileBg: '#d2cbbf',
    yardInnerColor: '#e4dfd8',
    metalTrimColor: '#8a785e',
    metalTrimLight: '#ab9d83',
    metalness: 0.3,
    feltBase: '#334c41',
    feltLight: 'rgba(75, 107, 93, 0.21)',
    feltDark: 'rgba(25, 37, 31, 0.27)',
    courtyardTileA: '#968b7b',
    courtyardTileB: '#8b7f70',
    pillarColor: '#a19685',
    pillarCapColor: '#98886e',
    planterPotColor: '#795c4a',
    foliageBaseColor: '#435a48',
    lanternGlow: '#7e6848',
    moteColor: '#625748',
    factionColors: [
      {primary: '#ac463e', light: '#c37d75', emissive: '#3d1512'},
      {primary: '#355f98', light: '#7693ba', emissive: '#13253f'},
      {primary: '#5fa370', light: '#96c0a1', emissive: '#1d3a25'},
      {primary: '#dfb352', light: '#e6cf97', emissive: '#4a3712'},
    ],
  },
  moon: {
    id: 'moon',
    name: 'Moon Crater',
    shortLabel: 'MOON',
    swatchPrimary: '#8b929a',
    swatchAccent: '#a1b7d0',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'lander',
    defaultDiceStyle: 'lunarCrater',
    sfxProfile: 'stone',
    diceAnim: 'lowgrav',
    moveAnim: 'hop',
    bgColor: '#292e37',
    ambientColor: '#ebeff3',
    ambientIntensity: 1.27,
    sunColor: '#f7f9fa',
    sunIntensity: 2.42,
    hemiSkyColor: '#e4eaf0',
    hemiGroundColor: '#51565e',
    hemiIntensity: 0.94,
    boardChassisColor: '#3e434b',
    tableColor: '#575e67',
    tablePedestalColor: '#363a41',
    woodGrainBase: '#4f555e',
    woodGrainDark: 'rgba(36, 39, 46, 0.36)',
    woodGrainLight: 'rgba(193, 198, 205, 0.29)',
    groutColor: '#454b54',
    tileLight: '#d7dbdf',
    tileAlt: '#bcc2c9',
    tileBorderColor: '#6a727c',
    starTileBg: '#c3d1e1',
    yardInnerColor: '#dde0e4',
    metalTrimColor: '#c2c6cb',
    metalTrimLight: '#e6e7e7',
    metalness: 0.4,
    feltBase: '#2d3847',
    feltLight: 'rgba(121, 157, 203, 0.24)',
    feltDark: 'rgba(27, 32, 43, 0.32)',
    courtyardTileA: '#7a8189',
    courtyardTileB: '#686e77',
    pillarColor: '#a7adb5',
    pillarCapColor: '#a1b7d0',
    planterPotColor: '#4f5662',
    foliageBaseColor: '#69727e',
    lanternGlow: '#7799aa',
    moteColor: '#abb3b8',
    factionColors: [
      {primary: '#b5414b', light: '#d47a86', emissive: '#472022'},
      {primary: '#2d58b1', light: '#6187c2', emissive: '#1d2d4c'},
      {primary: '#5bb38b', light: '#87e0ba', emissive: '#153527'},
      {primary: '#f3bd66', light: '#f0d685', emissive: '#3d2a08'},
    ],
  },
  space: {
    id: 'space',
    name: 'Deep Space',
    shortLabel: 'SPACE',
    swatchPrimary: '#1b202d',
    swatchAccent: '#7eadc7',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'satellite',
    defaultDiceStyle: 'deepSpace',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#1a1f2a',
    ambientColor: '#e4eaf0',
    ambientIntensity: 1.4,
    sunColor: '#f5f8fa',
    sunIntensity: 2.42,
    hemiSkyColor: '#c5d3df',
    hemiGroundColor: '#323c51',
    hemiIntensity: 1.01,
    boardChassisColor: '#1c222f',
    tableColor: '#242c3f',
    tablePedestalColor: '#171b26',
    woodGrainBase: '#1f2635',
    woodGrainDark: 'rgba(17, 20, 28, 0.47)',
    woodGrainLight: 'rgba(121, 157, 203, 0.22)',
    groutColor: '#7eadc7',
    tileLight: '#323c51',
    tileAlt: '#262f3f',
    tileBorderColor: '#809dc3',
    starTileBg: '#344865',
    yardInnerColor: '#242c3d',
    metalTrimColor: '#9dc0d2',
    metalTrimLight: '#d6dee4',
    metalness: 0.4,
    feltBase: '#1e2b3f',
    feltLight: 'rgba(115, 174, 206, 0.29)',
    feltDark: 'rgba(19, 26, 38, 0.36)',
    courtyardTileA: '#242b39',
    courtyardTileB: '#1d232f',
    pillarColor: '#3e4960',
    pillarCapColor: '#7eadc7',
    planterPotColor: '#2c374b',
    foliageBaseColor: '#4f6ea9',
    lanternGlow: '#5a88a1',
    moteColor: '#96a8b2',
    factionColors: [
      {primary: '#b54150', light: '#d37a8b', emissive: '#472023'},
      {primary: '#225ab0', light: '#6488b9', emissive: '#1b2e4c'},
      {primary: '#4bb588', light: '#83e1bc', emissive: '#0e3626'},
      {primary: '#f6bc5b', light: '#ebd97f', emissive: '#3e2903'},
    ],
  },
  mars: {
    id: 'mars',
    name: 'Mars Frontier',
    shortLabel: 'MARS',
    swatchPrimary: '#995c4b',
    swatchAccent: '#cdac89',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'rover',
    defaultDiceStyle: 'martianOxide',
    sfxProfile: 'stone',
    diceAnim: 'lowgrav',
    moveAnim: 'hop',
    bgColor: '#aa7965',
    ambientColor: '#f2ebe6',
    ambientIntensity: 1.18,
    sunColor: '#ede3da',
    sunIntensity: 2.48,
    hemiSkyColor: '#e8dbd1',
    hemiGroundColor: '#6a4035',
    hemiIntensity: 0.91,
    boardChassisColor: '#52322a',
    tableColor: '#6c4237',
    tablePedestalColor: '#422821',
    woodGrainBase: '#5e3930',
    woodGrainDark: 'rgba(48, 29, 24, 0.36)',
    woodGrainLight: 'rgba(183, 126, 104, 0.31)',
    groutColor: '#3b2722',
    tileLight: '#dac8bb',
    tileAlt: '#c3a592',
    tileBorderColor: '#734f43',
    starTileBg: '#d5b793',
    yardInnerColor: '#ded0c6',
    metalTrimColor: '#bf9a7d',
    metalTrimLight: '#decdb8',
    metalness: 0.4,
    feltBase: '#472b26',
    feltLight: 'rgba(150, 91, 76, 0.27)',
    feltDark: 'rgba(43, 26, 23, 0.32)',
    courtyardTileA: '#9b6957',
    courtyardTileB: '#875949',
    pillarColor: '#a67562',
    pillarCapColor: '#c7a788',
    planterPotColor: '#5d3a31',
    foliageBaseColor: '#795142',
    lanternGlow: '#a67a5a',
    moteColor: '#b3a38f',
    factionColors: [
      {primary: '#b54249', light: '#d47a83', emissive: '#472021'},
      {primary: '#275ba9', light: '#5e88c1', emissive: '#1a2e4c'},
      {primary: '#61b190', light: '#89dfbc', emissive: '#173529'},
      {primary: '#f2bd68', light: '#f0d685', emissive: '#3d2a09'},
    ],
  },
  andromeda: {
    id: 'andromeda',
    name: 'Andromeda Rift',
    shortLabel: 'ANDROM',
    swatchPrimary: '#362b4e',
    swatchAccent: '#84bbb1',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'quasar',
    defaultDiceStyle: 'andromedaPulse',
    sfxProfile: 'crystal',
    diceAnim: 'warp',
    moveAnim: 'teleport',
    bgColor: '#272238',
    ambientColor: '#edf3f6',
    ambientIntensity: 1.4,
    sunColor: '#f2eff5',
    sunIntensity: 2.42,
    hemiSkyColor: '#cee8e2',
    hemiGroundColor: '#52386d',
    hemiIntensity: 1.01,
    boardChassisColor: '#211d30',
    tableColor: '#2d2643',
    tablePedestalColor: '#1b1726',
    woodGrainBase: '#27213a',
    woodGrainDark: 'rgba(20, 18, 30, 0.44)',
    woodGrainLight: 'rgba(120, 190, 177, 0.21)',
    groutColor: '#84bbb1',
    tileLight: '#393053',
    tileAlt: '#2b243f',
    tileBorderColor: '#9acec4',
    starTileBg: '#48325a',
    yardInnerColor: '#29233d',
    metalTrimColor: '#84bbb1',
    metalTrimLight: '#d1adbf',
    metalness: 0.4,
    feltBase: '#2a3c43',
    feltLight: 'rgba(120, 190, 177, 0.29)',
    feltDark: 'rgba(25, 32, 40, 0.36)',
    courtyardTileA: '#2e2843',
    courtyardTileB: '#252036',
    pillarColor: '#453b65',
    pillarCapColor: '#84bbb1',
    planterPotColor: '#382f52',
    foliageBaseColor: '#548881',
    lanternGlow: '#72a59b',
    moteColor: '#a98698',
    factionColors: [
      {primary: '#b3415c', light: '#d17a93', emissive: '#472027'},
      {primary: '#2b58b1', light: '#6687ba', emissive: '#1d2d4c'},
      {primary: '#4bb58d', light: '#83e0c0', emissive: '#0e3627'},
      {primary: '#f6bc5b', light: '#ebd97f', emissive: '#3e2903'},
    ],
  },
  galaxy: {
    id: 'galaxy',
    name: 'Spiral Galaxy',
    shortLabel: 'GALAXY',
    swatchPrimary: '#232b44',
    swatchAccent: '#d5c289',
    defaultMusicId: 'heroes_journey',
    defaultPieceStyle: 'spiral',
    defaultDiceStyle: 'galacticCore',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#202538',
    ambientColor: '#ebeef3',
    ambientIntensity: 1.4,
    sunColor: '#f8f6ec',
    sunIntensity: 2.48,
    hemiSkyColor: '#d1d9e4',
    hemiGroundColor: '#4a3a75',
    hemiIntensity: 1.01,
    boardChassisColor: '#1e2336',
    tableColor: '#2a314e',
    tablePedestalColor: '#191e2e',
    woodGrainBase: '#242b43',
    woodGrainDark: 'rgba(19, 21, 32, 0.46)',
    woodGrainLight: 'rgba(217, 194, 122, 0.21)',
    groutColor: '#d5c289',
    tileLight: '#353f61',
    tileAlt: '#29314b',
    tileBorderColor: '#dcd199',
    starTileBg: '#494265',
    yardInnerColor: '#272e47',
    metalTrimColor: '#d5c289',
    metalTrimLight: '#e2ddb3',
    metalness: 0.4,
    feltBase: '#262647',
    feltLight: 'rgba(132, 141, 199, 0.29)',
    feltDark: 'rgba(23, 23, 42, 0.37)',
    courtyardTileA: '#2a3149',
    courtyardTileB: '#22273b',
    pillarColor: '#424c70',
    pillarCapColor: '#d5c289',
    planterPotColor: '#343c5a',
    foliageBaseColor: '#585f9e',
    lanternGlow: '#b2a770',
    moteColor: '#b7b289',
    factionColors: [
      {primary: '#b54151', light: '#d37a89', emissive: '#472024'},
      {primary: '#2559b0', light: '#6288bc', emissive: '#1b2e4c'},
      {primary: '#4cb684', light: '#85e1b8', emissive: '#0f3624'},
      {primary: '#f6bc5d', light: '#ebd97f', emissive: '#3e2904'},
    ],
  },
  marble: {
    id: 'marble',
    name: 'Imperial Marble',
    shortLabel: 'MARBLE',
    swatchPrimary: '#d9dce0',
    swatchAccent: '#778695',
    defaultMusicId: 'heroes_journey',
    defaultPieceStyle: 'castle',
    defaultDiceStyle: 'alabasterSilver',
    sfxProfile: 'stone',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#cdd3da',
    ambientColor: '#f5f7f9',
    ambientIntensity: 1.12,
    sunColor: '#ffffff',
    sunIntensity: 2.23,
    hemiSkyColor: '#f3f5f8',
    hemiGroundColor: '#717b87',
    hemiIntensity: 0.88,
    boardChassisColor: '#404954',
    tableColor: '#c4cacf',
    tablePedestalColor: '#8c959e',
    woodGrainBase: '#c0c5cb',
    woodGrainDark: 'rgba(114, 124, 135, 0.24)',
    woodGrainLight: 'rgba(231, 233, 234, 0.38)',
    groutColor: '#49515a',
    tileLight: '#ebebeb',
    tileAlt: '#d5d9de',
    tileBorderColor: '#747d88',
    starTileBg: '#cbd5e0',
    yardInnerColor: '#e5e7e9',
    metalTrimColor: '#c7ccd1',
    metalTrimLight: '#e0e3e5',
    metalness: 0.4,
    feltBase: '#2b354d',
    feltLight: 'rgba(74, 91, 130, 0.26)',
    feltDark: 'rgba(24, 29, 42, 0.29)',
    courtyardTileA: '#d6dade',
    courtyardTileB: '#c4cad1',
    pillarColor: '#e3e5e7',
    pillarCapColor: '#b4bac2',
    planterPotColor: '#6a7682',
    foliageBaseColor: '#415d50',
    lanternGlow: '#809bad',
    moteColor: '#abb3b8',
    factionColors: [
      {primary: '#b5414f', light: '#d47a86', emissive: '#472023'},
      {primary: '#2f59ad', light: '#6385c8', emissive: '#1d2d4c'},
      {primary: '#5eb28f', light: '#84e0bc', emissive: '#163528'},
      {primary: '#f1be6a', light: '#f3d486', emissive: '#3c2a0a'},
    ],
  },
  obsidian: {
    id: 'obsidian',
    name: 'Midnight Obsidian',
    shortLabel: 'NIGHT',
    swatchPrimary: '#26282e',
    swatchAccent: '#d1bd90',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'crystal',
    defaultDiceStyle: 'obsidianGilt',
    sfxProfile: 'metal',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#343844',
    ambientColor: '#e3e6ee',
    ambientIntensity: 1.3,
    sunColor: '#f6f2e7',
    sunIntensity: 2.42,
    hemiSkyColor: '#d2d8e3',
    hemiGroundColor: '#50463f',
    hemiIntensity: 0.94,
    boardChassisColor: '#212328',
    tableColor: '#2b2d35',
    tablePedestalColor: '#1e1f25',
    woodGrainBase: '#25282e',
    woodGrainDark: 'rgba(18, 19, 23, 0.42)',
    woodGrainLight: 'rgba(79, 85, 100, 0.26)',
    groutColor: '#b9a57d',
    tileLight: '#3e424e',
    tileAlt: '#30333c',
    tileBorderColor: '#c5b28a',
    starTileBg: '#4b4335',
    yardInnerColor: '#2d3038',
    metalTrimColor: '#ceb98d',
    metalTrimLight: '#e1d7b8',
    metalness: 0.4,
    feltBase: '#48272b',
    feltLight: 'rgba(111, 59, 64, 0.27)',
    feltDark: 'rgba(43, 24, 26, 0.31)',
    courtyardTileA: '#363b45',
    courtyardTileB: '#2c2f38',
    pillarColor: '#4e535f',
    pillarCapColor: '#b29e7a',
    planterPotColor: '#3e3a42',
    foliageBaseColor: '#3c574d',
    lanternGlow: '#ad9467',
    moteColor: '#b4a780',
    factionColors: [
      {primary: '#b5424a', light: '#d47a83', emissive: '#472021'},
      {primary: '#1e5ab0', light: '#5d8abb', emissive: '#1a2e4c'},
      {primary: '#54b582', light: '#86e1b0', emissive: '#123623'},
      {primary: '#f5bc5e', light: '#f3d48b', emissive: '#3e2a05'},
    ],
  },
  coastal: {
    id: 'coastal',
    name: 'Coastal Teak',
    shortLabel: 'COAST',
    swatchPrimary: '#9f7b61',
    swatchAccent: '#648b8d',
    defaultMusicId: 'high_seas',
    defaultPieceStyle: 'beacon',
    defaultDiceStyle: 'nauticalTeak',
    sfxProfile: 'coastal',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#c6d4d7',
    ambientColor: '#fbf9f5',
    ambientIntensity: 1.08,
    sunColor: '#f9f6ef',
    sunIntensity: 2.36,
    hemiSkyColor: '#f2f8f9',
    hemiGroundColor: '#8c7864',
    hemiIntensity: 0.84,
    boardChassisColor: '#7b5b47',
    tableColor: '#906e57',
    tablePedestalColor: '#684d3b',
    woodGrainBase: '#886650',
    woodGrainDark: 'rgba(84, 59, 45, 0.27)',
    woodGrainLight: 'rgba(189, 158, 130, 0.31)',
    groutColor: '#524237',
    tileLight: '#e9e7e1',
    tileAlt: '#dcd4c7',
    tileBorderColor: '#897869',
    starTileBg: '#c5d9d6',
    yardInnerColor: '#e8e5e0',
    metalTrimColor: '#b28c74',
    metalTrimLight: '#d1b59f',
    metalness: 0.4,
    feltBase: '#406567',
    feltLight: 'rgba(96, 149, 151, 0.26)',
    feltDark: 'rgba(44, 69, 71, 0.29)',
    courtyardTileA: '#d4cdc1',
    courtyardTileB: '#c7beb0',
    pillarColor: '#e2dfd7',
    pillarCapColor: '#b8a18d',
    planterPotColor: '#4f777a',
    foliageBaseColor: '#4f6e52',
    lanternGlow: '#ad9171',
    moteColor: '#bab5a2',
    factionColors: [
      {primary: '#b6433f', light: '#d57b75', emissive: '#47211e'},
      {primary: '#285f9b', light: '#5a8abc', emissive: '#1a2f47'},
      {primary: '#60afa0', light: '#89ddcd', emissive: '#17342e'},
      {primary: '#f3bd65', light: '#f6d388', emissive: '#3d2a08'},
    ],
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Courtyard',
    shortLabel: 'SAKURA',
    swatchPrimary: '#d4b4be',
    swatchAccent: '#925866',
    defaultMusicId: 'zen_garden',
    defaultPieceStyle: 'pagoda',
    defaultDiceStyle: 'sakuraPorcelain',
    sfxProfile: 'chime',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#ddd0d5',
    ambientColor: '#faf7f8',
    ambientIntensity: 1.08,
    sunColor: '#f8f3f5',
    sunIntensity: 2.29,
    hemiSkyColor: '#f5eff1',
    hemiGroundColor: '#8c6e77',
    hemiIntensity: 0.84,
    boardChassisColor: '#54353e',
    tableColor: '#6c4953',
    tablePedestalColor: '#452c33',
    woodGrainBase: '#5e3e47',
    woodGrainDark: 'rgba(47, 29, 34, 0.3)',
    woodGrainLight: 'rgba(160, 116, 130, 0.27)',
    groutColor: '#6a4c55',
    tileLight: '#e9e5e6',
    tileAlt: '#e1d5da',
    tileBorderColor: '#ae8b96',
    starTileBg: '#e2cad3',
    yardInnerColor: '#e9e5e6',
    metalTrimColor: '#c9b1a3',
    metalTrimLight: '#e1d3ca',
    metalness: 0.4,
    feltBase: '#553442',
    feltLight: 'rgba(128, 83, 104, 0.26)',
    feltDark: 'rgba(53, 32, 42, 0.3)',
    courtyardTileA: '#ddd5d8',
    courtyardTileB: '#cec3c8',
    pillarColor: '#e4dfe1',
    pillarCapColor: '#be9ea9',
    planterPotColor: '#885866',
    foliageBaseColor: '#b77b8e',
    lanternGlow: '#aa808f',
    moteColor: '#b299a2',
    factionColors: [
      {primary: '#b54153', light: '#d37a8a', emissive: '#472024'},
      {primary: '#325aa9', light: '#6586c3', emissive: '#1d2d4c'},
      {primary: '#64b091', light: '#8ddfbc', emissive: '#183429'},
      {primary: '#f1be6a', light: '#fcd08b', emissive: '#3c2a0a'},
    ],
  },
  cyber: {
    id: 'cyber',
    name: 'Neon Synthgrid',
    shortLabel: 'NEON',
    swatchPrimary: '#201c32',
    swatchAccent: '#b67e9b',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'mech',
    defaultDiceStyle: 'cyberHolo',
    sfxProfile: 'synth',
    diceAnim: 'cyclone',
    moveAnim: 'speedster',
    bgColor: '#251f37',
    ambientColor: '#ede0e9',
    ambientIntensity: 1.36,
    sunColor: '#f1f5f7',
    sunIntensity: 2.42,
    hemiSkyColor: '#d1bdcb',
    hemiGroundColor: '#2a3455',
    hemiIntensity: 0.98,
    boardChassisColor: '#1e1a2d',
    tableColor: '#28223e',
    tablePedestalColor: '#1a1728',
    woodGrainBase: '#231e35',
    woodGrainDark: 'rgba(18, 16, 27, 0.47)',
    woodGrainLight: 'rgba(190, 120, 158, 0.21)',
    groutColor: '#b67e9b',
    tileLight: '#332b4c',
    tileAlt: '#242036',
    tileBorderColor: '#be87a7',
    starTileBg: '#354c5d',
    yardInnerColor: '#231e33',
    metalTrimColor: '#b87f9d',
    metalTrimLight: '#acdbde',
    metalness: 0.4,
    feltBase: '#3a2340',
    feltLight: 'rgba(190, 120, 158, 0.3)',
    feltDark: 'rgba(31, 23, 41, 0.37)',
    courtyardTileA: '#2c2543',
    courtyardTileB: '#221d33',
    pillarColor: '#40345b',
    pillarCapColor: '#b87f9d',
    planterPotColor: '#302848',
    foliageBaseColor: '#619bbf',
    lanternGlow: '#935d7a',
    moteColor: '#a8779a',
    factionColors: [
      {primary: '#b44155', light: '#d27a90', emissive: '#472025'},
      {primary: '#2559b0', light: '#6288bc', emissive: '#1b2e4c'},
      {primary: '#43b68a', light: '#7ce2be', emissive: '#0b3626'},
      {primary: '#f8bb53', light: '#f2d48a', emissive: '#3e2903'},
    ],
  },
  desert: {
    id: 'desert',
    name: 'Sahara Sunstone',
    shortLabel: 'SAHARA',
    swatchPrimary: '#bda07b',
    swatchAccent: '#445c7f',
    defaultMusicId: 'dusty_trail',
    defaultPieceStyle: 'pyramid',
    defaultDiceStyle: 'pharaohGold',
    sfxProfile: 'stone',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#d5c8b1',
    ambientColor: '#f7f3ea',
    ambientIntensity: 1.08,
    sunColor: '#f5f1e4',
    sunIntensity: 2.48,
    hemiSkyColor: '#f7f4eb',
    hemiGroundColor: '#927759',
    hemiIntensity: 0.84,
    boardChassisColor: '#7c6249',
    tableColor: '#9e8162',
    tablePedestalColor: '#6e573f',
    woodGrainBase: '#a98d6c',
    woodGrainDark: 'rgba(111, 84, 61, 0.27)',
    woodGrainLight: 'rgba(219, 201, 169, 0.34)',
    groutColor: '#405472',
    tileLight: '#e5ded0',
    tileAlt: '#d5c9b2',
    tileBorderColor: '#88735b',
    starTileBg: '#d7c191',
    yardInnerColor: '#e4dfd2',
    metalTrimColor: '#ccb78c',
    metalTrimLight: '#e1d8b8',
    metalness: 0.4,
    feltBase: '#314667',
    feltLight: 'rgba(78, 110, 157, 0.27)',
    feltDark: 'rgba(31, 43, 65, 0.32)',
    courtyardTileA: '#d4c8b3',
    courtyardTileB: '#c5b79d',
    pillarColor: '#d9cfbf',
    pillarCapColor: '#bfab83',
    planterPotColor: '#3c577d',
    foliageBaseColor: '#576f4c',
    lanternGlow: '#ac8f62',
    moteColor: '#b6ac8a',
    factionColors: [
      {primary: '#b6433d', light: '#d57b77', emissive: '#47211d'},
      {primary: '#2d5ba6', light: '#5d87c8', emissive: '#1c2e4b'},
      {primary: '#66b08d', light: '#8bdfba', emissive: '#193428'},
      {primary: '#f2bd69', light: '#fbd187', emissive: '#3d2a0a'},
    ],
  },
  arctic: {
    id: 'arctic',
    name: 'Frost Palace',
    shortLabel: 'FROST',
    swatchPrimary: '#b9d0dd',
    swatchAccent: '#526f8f',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'glacier',
    defaultDiceStyle: 'glacierCrystal',
    sfxProfile: 'crystal',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#cad8e0',
    ambientColor: '#f4f7f9',
    ambientIntensity: 1.15,
    sunColor: '#ffffff',
    sunIntensity: 2.29,
    hemiSkyColor: '#f1f5f7',
    hemiGroundColor: '#6a8092',
    hemiIntensity: 0.91,
    boardChassisColor: '#435970',
    tableColor: '#a1b9cb',
    tablePedestalColor: '#6b8499',
    woodGrainBase: '#b6cbd8',
    woodGrainDark: 'rgba(87, 115, 141, 0.24)',
    woodGrainLight: 'rgba(235, 235, 235, 0.47)',
    groutColor: '#496177',
    tileLight: '#e5e8ea',
    tileAlt: '#cfdbe3',
    tileBorderColor: '#6e8aa1',
    starTileBg: '#b9d0de',
    yardInnerColor: '#e2e6e9',
    metalTrimColor: '#d1d9df',
    metalTrimLight: '#ebebeb',
    metalness: 0.4,
    feltBase: '#2d3c55',
    feltLight: 'rgba(88, 117, 159, 0.29)',
    feltDark: 'rgba(27, 35, 51, 0.32)',
    courtyardTileA: '#dae1e5',
    courtyardTileB: '#c8d5dc',
    pillarColor: '#e2e5e9',
    pillarCapColor: '#9eb7c8',
    planterPotColor: '#56748e',
    foliageBaseColor: '#496968',
    lanternGlow: '#7aa2af',
    moteColor: '#bebebe',
    factionColors: [
      {primary: '#b5414e', light: '#d37a88', emissive: '#472023'},
      {primary: '#2e58af', light: '#6385c8', emissive: '#1d2d4c'},
      {primary: '#60b192', light: '#84e0c0', emissive: '#173529'},
      {primary: '#f2bd68', light: '#f9d287', emissive: '#3d2a09'},
    ],
  },
  jungle: {
    id: 'jungle',
    name: 'Emerald Temple',
    shortLabel: 'JUNGLE',
    swatchPrimary: '#456853',
    swatchAccent: '#b9a27a',
    defaultMusicId: 'island_breeze',
    defaultPieceStyle: 'totem',
    defaultDiceStyle: 'jadeCarved',
    sfxProfile: 'wood',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#c4d0c2',
    ambientColor: '#f6f9f3',
    ambientIntensity: 1.08,
    sunColor: '#faf8ef',
    sunIntensity: 2.36,
    hemiSkyColor: '#eff5ed',
    hemiGroundColor: '#626e55',
    hemiIntensity: 0.88,
    boardChassisColor: '#374a3d',
    tableColor: '#4b6251',
    tablePedestalColor: '#303f34',
    woodGrainBase: '#425747',
    woodGrainDark: 'rgba(34, 47, 36, 0.32)',
    woodGrainLight: 'rgba(118, 146, 119, 0.27)',
    groutColor: '#344238',
    tileLight: '#dfe1d9',
    tileAlt: '#ccd3c3',
    tileBorderColor: '#5f7262',
    starTileBg: '#c3d3b8',
    yardInnerColor: '#dde1d8',
    metalTrimColor: '#b9a27a',
    metalTrimLight: '#dcd1ae',
    metalness: 0.4,
    feltBase: '#334c3f',
    feltLight: 'rgba(85, 127, 104, 0.26)',
    feltDark: 'rgba(31, 46, 38, 0.31)',
    courtyardTileA: '#c7cdbf',
    courtyardTileB: '#b8bfaa',
    pillarColor: '#ced2c5',
    pillarCapColor: '#ac9874',
    planterPotColor: '#906552',
    foliageBaseColor: '#446849',
    lanternGlow: '#b19f6f',
    moteColor: '#b3ba91',
    factionColors: [
      {primary: '#b64242', light: '#d57b7b', emissive: '#47201f'},
      {primary: '#2a5da2', light: '#5c88c3', emissive: '#1b2e49'},
      {primary: '#64b281', light: '#8ae1ae', emissive: '#183523'},
      {primary: '#f3bd65', light: '#f6d385', emissive: '#3d2a08'},
    ],
  },
  candy: {
    id: 'candy',
    name: 'Sugar Kingdom',
    shortLabel: 'CANDY',
    swatchPrimary: '#d197b2',
    swatchAccent: '#95c6bc',
    defaultMusicId: 'candy_pop',
    defaultPieceStyle: 'cupcake',
    defaultDiceStyle: 'pastelCandy',
    sfxProfile: 'pop',
    diceAnim: 'snappy',
    moveAnim: 'hop',
    bgColor: '#e1d3db',
    ambientColor: '#faf7f9',
    ambientIntensity: 1.12,
    sunColor: '#fbfaf8',
    sunIntensity: 2.29,
    hemiSkyColor: '#f7f2f5',
    hemiGroundColor: '#a07f90',
    hemiIntensity: 0.88,
    boardChassisColor: '#8e516e',
    tableColor: '#c58da8',
    tablePedestalColor: '#a66b88',
    woodGrainBase: '#ce9eb6',
    woodGrainDark: 'rgba(148, 88, 117, 0.21)',
    woodGrainLight: 'rgba(232, 224, 229, 0.38)',
    groutColor: '#a16982',
    tileLight: '#e9e6e8',
    tileAlt: '#d6e4e2',
    tileBorderColor: '#be8ea5',
    starTileBg: '#e6debe',
    yardInnerColor: '#e9e6e8',
    metalTrimColor: '#d3bd98',
    metalTrimLight: '#e4dec6',
    metalness: 0.4,
    feltBase: '#553350',
    feltLight: 'rgba(136, 82, 128, 0.27)',
    feltDark: 'rgba(53, 32, 50, 0.31)',
    courtyardTileA: '#e5dbe1',
    courtyardTileB: '#dae5e3',
    pillarColor: '#e9e5e7',
    pillarCapColor: '#97c5bc',
    planterPotColor: '#81b5ab',
    foliageBaseColor: '#ca8aa8',
    lanternGlow: '#ad8997',
    moteColor: '#b9b590',
    factionColors: [
      {primary: '#b3415d', light: '#d17a93', emissive: '#472028'},
      {primary: '#3057b1', light: '#6985c0', emissive: '#1e2d4c'},
      {primary: '#57b296', light: '#86dfc8', emissive: '#13352b'},
      {primary: '#f5bd60', light: '#f3d48b', emissive: '#3d2a05'},
    ],
  },
  steampunk: {
    id: 'steampunk',
    name: 'Clockwork Brass',
    shortLabel: 'CLOCK',
    swatchPrimary: '#7a5642',
    swatchAccent: '#b69a7c',
    defaultMusicId: 'tavern_tales',
    defaultPieceStyle: 'automaton',
    defaultDiceStyle: 'copperGear',
    sfxProfile: 'metal',
    diceAnim: 'snappy',
    moveAnim: 'hop',
    bgColor: '#cbc3b6',
    ambientColor: '#f6f2eb',
    ambientIntensity: 1.05,
    sunColor: '#f3eee3',
    sunIntensity: 2.36,
    hemiSkyColor: '#f6f1e9',
    hemiGroundColor: '#6e5846',
    hemiIntensity: 0.8,
    boardChassisColor: '#372c27',
    tableColor: '#4f3e34',
    tablePedestalColor: '#302621',
    woodGrainBase: '#45362e',
    woodGrainDark: 'rgba(31, 25, 22, 0.36)',
    woodGrainLight: 'rgba(146, 110, 87, 0.27)',
    groutColor: '#342d29',
    tileLight: '#ded7ca',
    tileAlt: '#c3b5a4',
    tileBorderColor: '#786251',
    starTileBg: '#cdb897',
    yardInnerColor: '#dcd4c7',
    metalTrimColor: '#ac8970',
    metalTrimLight: '#d1b79c',
    metalness: 0.4,
    feltBase: '#502d2e',
    feltLight: 'rgba(118, 67, 68, 0.26)',
    feltDark: 'rgba(48, 27, 28, 0.31)',
    courtyardTileA: '#c6beb2',
    courtyardTileB: '#b3a999',
    pillarColor: '#b7ad9f',
    pillarCapColor: '#a6836b',
    planterPotColor: '#674d3e',
    foliageBaseColor: '#52604b',
    lanternGlow: '#a87e5b',
    moteColor: '#b2a080',
    factionColors: [
      {primary: '#b6433f', light: '#d57b7a', emissive: '#47211e'},
      {primary: '#315e98', light: '#6189b8', emissive: '#1d2f46'},
      {primary: '#68b08d', light: '#8edeba', emissive: '#1a3427'},
      {primary: '#f1be6b', light: '#f8d28a', emissive: '#3c2a0b'},
    ],
  },
  cosmic: {
    id: 'cosmic',
    name: 'Astral Nebula',
    shortLabel: 'COSMIC',
    swatchPrimary: '#3e345a',
    swatchAccent: '#d4a8c7',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'rocket',
    defaultDiceStyle: 'nebulaStar',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'teleport',
    bgColor: '#36304a',
    ambientColor: '#e5e0eb',
    ambientIntensity: 1.36,
    sunColor: '#f8f4f7',
    sunIntensity: 2.42,
    hemiSkyColor: '#cdc4d9',
    hemiGroundColor: '#543e5b',
    hemiIntensity: 0.98,
    boardChassisColor: '#252034',
    tableColor: '#312a47',
    tablePedestalColor: '#201b2d',
    woodGrainBase: '#2c263f',
    woodGrainDark: 'rgba(22, 19, 32, 0.42)',
    woodGrainLight: 'rgba(171, 137, 202, 0.24)',
    groutColor: '#d1b8d7',
    tileLight: '#433a5e',
    tileAlt: '#342d49',
    tileBorderColor: '#cdb7d7',
    starTileBg: '#564166',
    yardInnerColor: '#302944',
    metalTrimColor: '#d0b7d7',
    metalTrimLight: '#e2d8c1',
    metalness: 0.4,
    feltBase: '#232542',
    feltLight: 'rgba(87, 86, 146, 0.3)',
    feltDark: 'rgba(23, 23, 43, 0.36)',
    courtyardTileA: '#3c3453',
    courtyardTileB: '#2f2943',
    pillarColor: '#51476d',
    pillarCapColor: '#d0bc98',
    planterPotColor: '#453a60',
    foliageBaseColor: '#624e84',
    lanternGlow: '#aa7c9e',
    moteColor: '#b7ae91',
    factionColors: [
      {primary: '#b44159', light: '#d27a90', emissive: '#472026'},
      {primary: '#2659b1', light: '#6288bb', emissive: '#1c2d4c'},
      {primary: '#4cb58c', light: '#85e0be', emissive: '#0f3627'},
      {primary: '#f6bc5d', light: '#f1d590', emissive: '#3e2904'},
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
  const accent = new THREE.Color().setHSL(hue, 0.34, 0.55);
  const accentLight = new THREE.Color().setHSL((hue + 0.04) % 1, 0.36, 0.74);
  const surface = new THREE.Color().setHSL((hue + 0.52) % 1, 0.2, 0.2);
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
