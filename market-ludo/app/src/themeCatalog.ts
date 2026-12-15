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
// The music is inside the page (64 kbps mono copies of the Playground library tracks), so nothing loads from outside.
import MUSIC_stadium_rush from './music/stadium_rush.mp3';
import MUSIC_heroes_journey from './music/heroes_journey.mp3';
import MUSIC_titan_clash from './music/titan_clash.mp3';
import MUSIC_high_seas from './music/high_seas.mp3';
import MUSIC_zen_garden from './music/zen_garden.mp3';
import MUSIC_grid_runner from './music/grid_runner.mp3';
import MUSIC_dusty_trail from './music/dusty_trail.mp3';
import MUSIC_frost_festival from './music/frost_festival.mp3';
import MUSIC_island_breeze from './music/island_breeze.mp3';
import MUSIC_candy_pop from './music/candy_pop.mp3';
import MUSIC_tavern_tales from './music/tavern_tales.mp3';
import MUSIC_stellar_drift from './music/stellar_drift.mp3';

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
    bg: '#1f1638',
    border: '#87e4c6',
    innerFrame: '#b88ae8',
    pipColor: '#68eac3',
    onePipColor: '#eab0f4',
    pipShape: 'ring',
    cornerStyle: 'stars',
    roughness: 0.25,
    metalness: 0.4,
    emissive: '#192f33',
    emissiveIntensity: 0.41,
  },
  arcSurge: {
    id: 'arcSurge',
    name: 'Arc Surge',
    shortLabel: 'VOLT',
    bg: '#141f36',
    border: '#76c8d8',
    innerFrame: '#f2db6d',
    pipColor: '#f2db6d',
    onePipColor: '#56bced',
    pipShape: 'star',
    cornerStyle: 'circuit',
    roughness: 0.25,
    metalness: 0.4,
    emissive: '#172b3b',
    emissiveIntensity: 0.41,
  },
  meadowGloss: {
    id: 'meadowGloss',
    name: 'Meadow Gloss',
    shortLabel: 'GLOSS',
    bg: '#ebf2f7',
    border: '#4a82aa',
    innerFrame: '#8cc44e',
    pipColor: '#2a6995',
    onePipColor: '#6ca135',
    pipShape: 'circle',
    cornerStyle: 'dots',
    roughness: 0.25,
    metalness: 0.15,
  },
  frostedAero: {
    id: 'frostedAero',
    name: 'Frosted Deck',
    shortLabel: 'FROSTED',
    bg: '#222b3a',
    border: '#72b6da',
    innerFrame: '#7ae0ce',
    pipColor: '#ddebf5',
    onePipColor: '#55d0be',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.25,
    metalness: 0.35,
    emissive: '#12202c',
    emissiveIntensity: 0.22,
  },
  matteKeycap: {
    id: 'matteKeycap',
    name: 'Matte Keycap',
    shortLabel: 'KEYCAP',
    bg: '#29292c',
    border: '#717176',
    innerFrame: '#ea9758',
    pipColor: '#eeeeef',
    onePipColor: '#f19855',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.55,
    metalness: 0.12,
  },
  titaniumPearl: {
    id: 'titaniumPearl',
    name: 'Titanium Pearl',
    shortLabel: 'PEARL',
    bg: '#d9deea',
    border: '#6a73c1',
    innerFrame: '#a5b2eb',
    pipColor: '#333575',
    onePipColor: '#5153ca',
    pipShape: 'square',
    cornerStyle: 'clean',
    roughness: 0.25,
    metalness: 0.4,
  },
  obsidianEmber: {
    id: 'obsidianEmber',
    name: 'Obsidian Ember',
    shortLabel: 'EMBER',
    bg: '#1e1514',
    border: '#d8865c',
    innerFrame: '#edbe57',
    pipColor: '#ea9758',
    onePipColor: '#e25551',
    pipShape: 'diamond',
    cornerStyle: 'rivets',
    roughness: 0.28,
    metalness: 0.36,
    emissive: '#351710',
    emissiveIntensity: 0.41,
  },
  abyssalPearl: {
    id: 'abyssalPearl',
    name: 'Abyssal Pearl',
    shortLabel: 'ABYSS',
    bg: '#162d3a',
    border: '#76c8d8',
    innerFrame: '#aeebf2',
    pipColor: '#aeebf2',
    onePipColor: '#ea7cb4',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.25,
    metalness: 0.32,
    emissive: '#142936',
    emissiveIntensity: 0.34,
  },
  amberMaple: {
    id: 'amberMaple',
    name: 'Amber Maple',
    shortLabel: 'MAPLE',
    bg: '#f5edca',
    border: '#9d6241',
    innerFrame: '#c54a41',
    pipColor: '#894827',
    onePipColor: '#ce4039',
    pipShape: 'petal',
    cornerStyle: 'filigree',
    roughness: 0.25,
    metalness: 0.18,
  },
  ivoryGold: {
    id: 'ivoryGold',
    name: 'Ivory & Gold',
    shortLabel: 'IVORY',
    bg: '#f2ede3',
    border: '#9c8662',
    innerFrame: '#c2b08a',
    pipColor: '#2a221d',
    onePipColor: '#a8403a',
    pipShape: 'circle',
    cornerStyle: 'filigree',
    roughness: 0.45,
    metalness: 0.05,
  },
  lunarCrater: {
    id: 'lunarCrater',
    name: 'Lunar Regolith',
    shortLabel: 'LUNAR',
    bg: '#c4ccd7',
    border: '#4d5562',
    innerFrame: '#99c1ed',
    pipColor: '#222b3a',
    onePipColor: '#3468d7',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.34,
    metalness: 0.26,
  },
  deepSpace: {
    id: 'deepSpace',
    name: 'Starfield Void',
    shortLabel: 'SPACE',
    bg: '#090d18',
    border: '#72b6da',
    innerFrame: '#bddff2',
    pipColor: '#ddebf5',
    onePipColor: '#56bced',
    pipShape: 'star',
    cornerStyle: 'dots',
    roughness: 0.25,
    metalness: 0.4,
    emissive: '#0e1a2f',
    emissiveIntensity: 0.38,
  },
  martianOxide: {
    id: 'martianOxide',
    name: 'Martian Basalt',
    shortLabel: 'MARS',
    bg: '#834331',
    border: '#d8ab7f',
    innerFrame: '#f3d3ac',
    pipColor: '#f5e3c5',
    onePipColor: '#f9d167',
    pipShape: 'diamond',
    cornerStyle: 'rivets',
    roughness: 0.34,
    metalness: 0.28,
  },
  andromedaPulse: {
    id: 'andromedaPulse',
    name: 'Andromeda Rift',
    shortLabel: 'ANDROMEDA',
    bg: '#1e1635',
    border: '#76c7b9',
    innerFrame: '#e37cb0',
    pipColor: '#7ae0ce',
    onePipColor: '#ea7cb4',
    pipShape: 'ring',
    cornerStyle: 'stars',
    roughness: 0.25,
    metalness: 0.38,
    emissive: '#1d1534',
    emissiveIntensity: 0.39,
  },
  galacticCore: {
    id: 'galacticCore',
    name: 'Galactic Gold',
    shortLabel: 'GALAXY',
    bg: '#182041',
    border: '#e6cb78',
    innerFrame: '#99c1ed',
    pipColor: '#f2db6d',
    onePipColor: '#ffffff',
    pipShape: 'star',
    cornerStyle: 'stars',
    roughness: 0.25,
    metalness: 0.4,
    emissive: '#1a2141',
    emissiveIntensity: 0.36,
  },
  alabasterSilver: {
    id: 'alabasterSilver',
    name: 'Alabaster Silver',
    shortLabel: 'SILVER',
    bg: '#eef2f7',
    border: '#8392a3',
    innerFrame: '#c2d0df',
    pipColor: '#212c39',
    onePipColor: '#c33b50',
    pipShape: 'diamond',
    cornerStyle: 'clean',
    roughness: 0.25,
    metalness: 0.28,
  },
  obsidianGilt: {
    id: 'obsidianGilt',
    name: 'Obsidian Gilt',
    shortLabel: 'OBSIDIAN',
    bg: '#1e222e',
    border: '#dcbe7f',
    innerFrame: '#bd954b',
    pipColor: '#f5e2a9',
    onePipColor: '#ef5d6d',
    pipShape: 'diamond',
    cornerStyle: 'filigree',
    roughness: 0.25,
    metalness: 0.4,
    emissive: '#2c2415',
    emissiveIntensity: 0.17,
  },
  nauticalTeak: {
    id: 'nauticalTeak',
    name: 'Nautical Brass',
    shortLabel: 'NAUTICAL',
    bg: '#f7f1e5',
    border: '#b27e5c',
    innerFrame: '#448d91',
    pipColor: '#275960',
    onePipColor: '#cb5245',
    pipShape: 'ring',
    cornerStyle: 'dots',
    roughness: 0.26,
    metalness: 0.16,
  },
  sakuraPorcelain: {
    id: 'sakuraPorcelain',
    name: 'Sakura Porcelain',
    shortLabel: 'SAKURA',
    bg: '#f7ecf0',
    border: '#c7879b',
    innerFrame: '#e9b8c7',
    pipColor: '#ba4866',
    onePipColor: '#952b49',
    pipShape: 'petal',
    cornerStyle: 'filigree',
    roughness: 0.25,
    metalness: 0.08,
  },
  cyberHolo: {
    id: 'cyberHolo',
    name: 'Cyber Neon',
    shortLabel: 'CYBER',
    bg: '#18122c',
    border: '#ca76a5',
    innerFrame: '#5ddcf0',
    pipColor: '#e173b9',
    onePipColor: '#56e2f8',
    pipShape: 'square',
    cornerStyle: 'circuit',
    roughness: 0.25,
    metalness: 0.35,
    emissive: '#33132a',
    emissiveIntensity: 0.41,
  },
  pharaohGold: {
    id: 'pharaohGold',
    name: 'Pharaoh Gold',
    shortLabel: 'GOLD',
    bg: '#e5c57d',
    border: '#7e5d3c',
    innerFrame: '#2e5a99',
    pipColor: '#223f70',
    onePipColor: '#9e3035',
    pipShape: 'diamond',
    cornerStyle: 'filigree',
    roughness: 0.25,
    metalness: 0.4,
  },
  glacierCrystal: {
    id: 'glacierCrystal',
    name: 'Glacier Ice',
    shortLabel: 'GLACIER',
    bg: '#ddedf6',
    border: '#6f9ebf',
    innerFrame: '#f8f8f8',
    pipColor: '#316899',
    onePipColor: '#1d4d7d',
    pipShape: 'snowflake',
    cornerStyle: 'stars',
    roughness: 0.25,
    metalness: 0.25,
    emissive: '#253e53',
    emissiveIntensity: 0.14,
  },
  jadeCarved: {
    id: 'jadeCarved',
    name: 'Carved Jade',
    shortLabel: 'JADE',
    bg: '#30674e',
    border: '#cdb077',
    innerFrame: '#7cbd9b',
    pipColor: '#f1dca1',
    onePipColor: '#f37a60',
    pipShape: 'square',
    cornerStyle: 'filigree',
    roughness: 0.25,
    metalness: 0.24,
  },
  pastelCandy: {
    id: 'pastelCandy',
    name: 'Candy Swirl',
    shortLabel: 'CANDY',
    bg: '#f7eef3',
    border: '#d481a8',
    innerFrame: '#75d1c0',
    pipColor: '#c75187',
    onePipColor: '#ed5d80',
    pipShape: 'star',
    cornerStyle: 'dots',
    roughness: 0.25,
    metalness: 0.06,
  },
  copperGear: {
    id: 'copperGear',
    name: 'Clockwork Copper',
    shortLabel: 'COPPER',
    bg: '#c38e63',
    border: '#463125',
    innerFrame: '#ead0a1',
    pipColor: '#291b12',
    onePipColor: '#952c28',
    pipShape: 'gear',
    cornerStyle: 'rivets',
    roughness: 0.28,
    metalness: 0.4,
  },
  nebulaStar: {
    id: 'nebulaStar',
    name: 'Astral Nebula',
    shortLabel: 'NEBULA',
    bg: '#371c4a',
    border: '#ddb3e4',
    innerFrame: '#f3e19a',
    pipColor: '#ebcef2',
    onePipColor: '#f4c151',
    pipShape: 'diamond',
    cornerStyle: 'stars',
    roughness: 0.25,
    metalness: 0.38,
    emissive: '#331941',
    emissiveIntensity: 0.36,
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
    url: MUSIC_stadium_rush,
    swatchA: '#9e2a2b',
    swatchB: '#f2c14e',
  },
  heroes_journey: {
    id: 'heroes_journey',
    name: 'Imperial Horns',
    shortLabel: 'HEROES',
    vibe: 'Epic Orchestral',
    url: MUSIC_heroes_journey,
    swatchA: '#3a5d8c',
    swatchB: '#dbeafe',
  },
  titan_clash: {
    id: 'titan_clash',
    name: 'Titan War Drums',
    shortLabel: 'TITAN',
    vibe: 'Epic War Drums',
    url: MUSIC_titan_clash,
    swatchA: '#1f2336',
    swatchB: '#f5b83d',
  },
  high_seas: {
    id: 'high_seas',
    name: 'Harbor Shanty',
    shortLabel: 'SHANTY',
    vibe: 'Lively 6/8 Fiddle',
    url: MUSIC_high_seas,
    swatchA: '#136b73',
    swatchB: '#f2b880',
  },
  zen_garden: {
    id: 'zen_garden',
    name: 'Koto Blossom',
    shortLabel: 'KOTO',
    vibe: 'Koto & Temple Bells',
    url: MUSIC_zen_garden,
    swatchA: '#d9668c',
    swatchB: '#ffe0ec',
  },
  grid_runner: {
    id: 'grid_runner',
    name: 'Cyber Grid',
    shortLabel: 'CYBER',
    vibe: 'Fast Synthwave Beat',
    url: MUSIC_grid_runner,
    swatchA: '#192154',
    swatchB: '#26f0ff',
  },
  dusty_trail: {
    id: 'dusty_trail',
    name: 'Desert Trail',
    shortLabel: 'DESERT',
    vibe: 'Sunstone Guitar',
    url: MUSIC_dusty_trail,
    swatchA: '#b87633',
    swatchB: '#ffe099',
  },
  frost_festival: {
    id: 'frost_festival',
    name: 'Frost Celesta',
    shortLabel: 'FROST',
    vibe: 'Bells & Celesta',
    url: MUSIC_frost_festival,
    swatchA: '#3b8ec4',
    swatchB: '#e0f4ff',
  },
  island_breeze: {
    id: 'island_breeze',
    name: 'Tropical Steel',
    shortLabel: 'ISLAND',
    vibe: 'Peppy Steel Drums',
    url: MUSIC_island_breeze,
    swatchA: '#1d7a4f',
    swatchB: '#f2cc63',
  },
  candy_pop: {
    id: 'candy_pop',
    name: 'Candy Pop',
    shortLabel: 'CANDY',
    vibe: 'Bubbly Upbeat Pop',
    url: MUSIC_candy_pop,
    swatchA: '#eb5ca8',
    swatchB: '#7af0dc',
  },
  tavern_tales: {
    id: 'tavern_tales',
    name: 'Clockwork Lute',
    shortLabel: 'TAVERN',
    vibe: 'Peppy Folk Lute',
    url: MUSIC_tavern_tales,
    swatchA: '#8c4b23',
    swatchB: '#f0be73',
  },
  stellar_drift: {
    id: 'stellar_drift',
    name: 'Nebula Synth',
    shortLabel: 'NEBULA',
    vibe: 'Cosmic Arpeggios',
    url: MUSIC_stellar_drift,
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
    swatchPrimary: '#171e34',
    swatchAccent: '#87e4c6',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'portal',
    defaultDiceStyle: 'quantumCube',
    sfxProfile: 'synth',
    diceAnim: 'warp',
    moveAnim: 'teleport',
    bgColor: '#171c2d',
    ambientColor: '#e8faf5',
    ambientIntensity: 1.13,
    sunColor: '#f1fcfa',
    sunIntensity: 1.99,
    hemiSkyColor: '#c1ece3',
    hemiGroundColor: '#3b255f',
    hemiIntensity: 0.79,
    boardChassisColor: '#161b2f',
    tableColor: '#1f2744',
    tablePedestalColor: '#121626',
    woodGrainBase: '#1a223b',
    woodGrainDark: 'rgba(12, 15, 29, 0.52)',
    woodGrainLight: 'rgba(99, 235, 195, 0.24)',
    groutColor: '#87e4c6',
    tileLight: '#293555',
    tileAlt: '#1e2842',
    tileBorderColor: '#91dcce',
    starTileBg: '#37275d',
    yardInnerColor: '#1c253e',
    metalTrimColor: '#87e4c6',
    metalTrimLight: '#cdb7e5',
    metalness: 0.55,
    feltBase: '#1d3b41',
    feltLight: 'rgba(99, 235, 195, 0.32)',
    feltDark: 'rgba(16, 28, 37, 0.42)',
    courtyardTileA: '#212a44',
    courtyardTileB: '#181f35',
    pillarColor: '#344168',
    pillarCapColor: '#87e4c6',
    planterPotColor: '#2b254d',
    foliageBaseColor: '#379085',
    lanternGlow: '#6ac7aa',
    moteColor: '#b19cc9',
    factionColors: [
      {primary: '#c32850', light: '#df6f8c', emissive: '#5a242d'},
      {primary: '#1156c0', light: '#5d88c1', emissive: '#1e3761'},
      {primary: '#2ab984', light: '#75e3bb', emissive: '#05432d'},
      {primary: '#feb938', light: '#efd869', emissive: '#4c3300'},
    ],
  },
  hyperbolt: {
    id: 'hyperbolt',
    name: 'Hyper-Bolt',
    shortLabel: 'VOLT',
    swatchPrimary: '#16233d',
    swatchAccent: '#76c8d8',
    defaultMusicId: 'stadium_rush',
    defaultPieceStyle: 'voltbolt',
    defaultDiceStyle: 'arcSurge',
    sfxProfile: 'synth',
    diceAnim: 'cyclone',
    moveAnim: 'speedster',
    bgColor: '#151e32',
    ambientColor: '#e9f5f9',
    ambientIntensity: 1.18,
    sunColor: '#fcfaed',
    sunIntensity: 2.15,
    hemiSkyColor: '#a6cde1',
    hemiGroundColor: '#253c5a',
    hemiIntensity: 0.82,
    boardChassisColor: '#152036',
    tableColor: '#1f2e4e',
    tablePedestalColor: '#0f1729',
    woodGrainBase: '#192642',
    woodGrainDark: 'rgba(10, 15, 29, 0.52)',
    woodGrainLight: 'rgba(242, 219, 106, 0.27)',
    groutColor: '#76c8d8',
    tileLight: '#27385d',
    tileAlt: '#1c2947',
    tileBorderColor: '#ecdc8b',
    starTileBg: '#274b66',
    yardInnerColor: '#1b2844',
    metalTrimColor: '#76c8d8',
    metalTrimLight: '#f1e9ae',
    metalness: 0.55,
    feltBase: '#172f47',
    feltLight: 'rgba(84, 204, 225, 0.34)',
    feltDark: 'rgba(13, 25, 42, 0.42)',
    courtyardTileA: '#1e2c47',
    courtyardTileB: '#172239',
    pillarColor: '#344771',
    pillarCapColor: '#ecdc8b',
    planterPotColor: '#253c5a',
    foliageBaseColor: '#3183b9',
    lanternGlow: '#cebe6e',
    moteColor: '#79bfc9',
    factionColors: [
      {primary: '#c42845', light: '#e16f85', emissive: '#5a2429'},
      {primary: '#1d52c6', light: '#5887cb', emissive: '#213661'},
      {primary: '#3eb78d', light: '#6de4bd', emissive: '#0e4230'},
      {primary: '#feb938', light: '#efd869', emissive: '#4c3300'},
    ],
  },
  meadow01: {
    id: 'meadow01',
    name: 'Meadow 2001',
    shortLabel: 'MEADOW',
    swatchPrimary: '#3183b9',
    swatchAccent: '#96c06d',
    defaultMusicId: 'candy_pop',
    defaultPieceStyle: 'cursor',
    defaultDiceStyle: 'meadowGloss',
    sfxProfile: 'pop',
    diceAnim: 'snappy',
    moveAnim: 'glide',
    bgColor: '#acd6ee',
    ambientColor: '#f7fafc',
    ambientIntensity: 0.97,
    sunColor: '#ffffff',
    sunIntensity: 2.04,
    hemiSkyColor: '#e3f0f6',
    hemiGroundColor: '#6c9e38',
    hemiIntensity: 0.72,
    boardChassisColor: '#276996',
    tableColor: '#3183b9',
    tablePedestalColor: '#22597d',
    woodGrainBase: '#40a2d9',
    woodGrainDark: 'rgba(39, 105, 150, 0.32)',
    woodGrainLight: 'rgba(221, 235, 245, 0.46)',
    groutColor: '#3b688a',
    tileLight: '#f8f8f8',
    tileAlt: '#ddebf5',
    tileBorderColor: '#72b6da',
    starTileBg: '#d6f1a7',
    yardInnerColor: '#f2f5f8',
    metalTrimColor: '#96c06d',
    metalTrimLight: '#e9f3d5',
    metalness: 0.55,
    feltBase: '#317c46',
    feltLight: 'rgba(140, 196, 78, 0.33)',
    feltDark: 'rgba(36, 82, 51, 0.32)',
    courtyardTileA: '#8cc44e',
    courtyardTileB: '#6c9e38',
    pillarColor: '#ebf2f7',
    pillarCapColor: '#72b6da',
    planterPotColor: '#3183b9',
    foliageBaseColor: '#53792c',
    lanternGlow: '#a8c878',
    moteColor: '#d7d7d7',
    factionColors: [
      {primary: '#c42843', light: '#df727f', emissive: '#5a2428'},
      {primary: '#1d52c6', light: '#5388ca', emissive: '#213661'},
      {primary: '#44b964', light: '#7de59b', emissive: '#124320'},
      {primary: '#fcba42', light: '#fecf87', emissive: '#4b3304'},
    ],
  },
  prismdesk: {
    id: 'prismdesk',
    name: 'Frosted Deck',
    shortLabel: 'DECK',
    swatchPrimary: '#222b3a',
    swatchAccent: '#72b6da',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'glassorb',
    defaultDiceStyle: 'frostedAero',
    sfxProfile: 'crystal',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#222b3a',
    ambientColor: '#e9f1f7',
    ambientIntensity: 1.16,
    sunColor: '#f9fafb',
    sunIntensity: 2.05,
    hemiSkyColor: '#cde2ee',
    hemiGroundColor: '#374253',
    hemiIntensity: 0.8,
    boardChassisColor: '#131a2a',
    tableColor: '#222b3a',
    tablePedestalColor: '#131a2a',
    woodGrainBase: '#222b3a',
    woodGrainDark: 'rgba(19, 26, 42, 0.47)',
    woodGrainLight: 'rgba(87, 184, 232, 0.23)',
    groutColor: '#72b6da',
    tileLight: '#374253',
    tileAlt: '#2a3444',
    tileBorderColor: '#91dcce',
    starTileBg: '#254e5f',
    yardInnerColor: '#222b3a',
    metalTrimColor: '#72b6da',
    metalTrimLight: '#b3e9de',
    metalness: 0.55,
    feltBase: '#1a3945',
    feltLight: 'rgba(87, 184, 232, 0.28)',
    feltDark: 'rgba(19, 26, 42, 0.42)',
    courtyardTileA: '#2b3747',
    courtyardTileB: '#222b3a',
    pillarColor: '#4a5566',
    pillarCapColor: '#72b6da',
    planterPotColor: '#374253',
    foliageBaseColor: '#379085',
    lanternGlow: '#74bfb1',
    moteColor: '#a6c0ce',
    factionColors: [
      {primary: '#c42846', light: '#c7828b', emissive: '#5a2429'},
      {primary: '#1156c0', light: '#6389b4', emissive: '#1e3761'},
      {primary: '#2ab984', light: '#85e1ba', emissive: '#05432d'},
      {primary: '#feb938', light: '#f5d572', emissive: '#4c3300'},
    ],
  },
  nordicshell: {
    id: 'nordicshell',
    name: 'Nordic Shell',
    shortLabel: 'NORDIC',
    swatchPrimary: '#29292c',
    swatchAccent: '#dd9d6f',
    defaultMusicId: 'zen_garden',
    defaultPieceStyle: 'monolith',
    defaultDiceStyle: 'matteKeycap',
    sfxProfile: 'stone',
    diceAnim: 'snappy',
    moveAnim: 'glide',
    bgColor: '#404046',
    ambientColor: '#f4f4f5',
    ambientIntensity: 1.09,
    sunColor: '#fdfbf3',
    sunIntensity: 2.02,
    hemiSkyColor: '#e4e4e6',
    hemiGroundColor: '#53535a',
    hemiIntensity: 0.79,
    boardChassisColor: '#1b1b1d',
    tableColor: '#29292c',
    tablePedestalColor: '#1b1b1d',
    woodGrainBase: '#29292c',
    woodGrainDark: 'rgba(12, 12, 14, 0.43)',
    woodGrainLight: 'rgba(113, 113, 120, 0.24)',
    groutColor: '#535359',
    tileLight: '#eeeeef',
    tileAlt: '#dfdfe1',
    tileBorderColor: '#717176',
    starTileBg: '#f3d3af',
    yardInnerColor: '#f4f4f4',
    metalTrimColor: '#dd9d6f',
    metalTrimLight: '#f3e8d9',
    metalness: 0.45,
    feltBase: '#303034',
    feltLight: 'rgba(235, 150, 86, 0.24)',
    feltDark: 'rgba(27, 27, 29, 0.4)',
    courtyardTileA: '#53535a',
    courtyardTileB: '#404046',
    pillarColor: '#717178',
    pillarCapColor: '#dd9d6f',
    planterPotColor: '#404046',
    foliageBaseColor: '#53792c',
    lanternGlow: '#c38457',
    moteColor: '#cfb79d',
    factionColors: [
      {primary: '#c52c28', light: '#df7472', emissive: '#5a2520'},
      {primary: '#1d52c6', light: '#5388ca', emissive: '#213661'},
      {primary: '#5cb572', light: '#7de59b', emissive: '#1c4125'},
      {primary: '#fcba42', light: '#fecf87', emissive: '#4b3304'},
    ],
  },
  alumina: {
    id: 'alumina',
    name: 'Alumina Studio',
    shortLabel: 'ALUMINA',
    swatchPrimary: '#c8d0da',
    swatchAccent: '#8790d2',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'quartz',
    defaultDiceStyle: 'titaniumPearl',
    sfxProfile: 'chime',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#dbe1ea',
    ambientColor: '#ffffff',
    ambientIntensity: 0.98,
    sunColor: '#ffffff',
    sunIntensity: 1.91,
    hemiSkyColor: '#f3f5f7',
    hemiGroundColor: '#94a0b1',
    hemiIntensity: 0.71,
    boardChassisColor: '#667386',
    tableColor: '#c8d0da',
    tablePedestalColor: '#94a0b1',
    woodGrainBase: '#d8dde5',
    woodGrainDark: 'rgba(148, 160, 177, 0.23)',
    woodGrainLight: 'rgba(248, 248, 248, 0.62)',
    groutColor: '#697381',
    tileLight: '#f8f8f8',
    tileAlt: '#ebeff2',
    tileBorderColor: '#97a0ad',
    starTileBg: '#dce1f5',
    yardInnerColor: '#f2f3f5',
    metalTrimColor: '#97a0ad',
    metalTrimLight: '#f2f3f5',
    metalness: 0.55,
    feltBase: '#333477',
    feltLight: 'rgba(130, 141, 229, 0.28)',
    feltDark: 'rgba(33, 32, 71, 0.34)',
    courtyardTileA: '#dde2e9',
    courtyardTileB: '#c8d0da',
    pillarColor: '#f2f3f5',
    pillarCapColor: '#a9b3df',
    planterPotColor: '#94a0b1',
    foliageBaseColor: '#4a5566',
    lanternGlow: '#8f99c4',
    moteColor: '#d7d7d7',
    factionColors: [
      {primary: '#c42843', light: '#df727f', emissive: '#5a2428'},
      {primary: '#4947c5', light: '#737dd2', emissive: '#2e3361'},
      {primary: '#48b689', light: '#76e4b4', emissive: '#13422f'},
      {primary: '#fcba44', light: '#fed170', emissive: '#4c3200'},
    ],
  },
  volcano: {
    id: 'volcano',
    name: 'Volcanic Caldera',
    shortLabel: 'VOLCANO',
    swatchPrimary: '#2a1916',
    swatchAccent: '#d8865c',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'magma',
    defaultDiceStyle: 'obsidianEmber',
    sfxProfile: 'metal',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#2e1a17',
    ambientColor: '#f3e3da',
    ambientIntensity: 1.42,
    sunColor: '#ecd4ba',
    sunIntensity: 2.7,
    hemiSkyColor: '#e1bfa9',
    hemiGroundColor: '#582116',
    hemiIntensity: 1.0,
    boardChassisColor: '#1e1312',
    tableColor: '#2c1c19',
    tablePedestalColor: '#160e0d',
    woodGrainBase: '#251815',
    woodGrainDark: 'rgba(12, 6, 6, 0.52)',
    woodGrainLight: 'rgba(232, 124, 63, 0.28)',
    groutColor: '#d8865c',
    tileLight: '#3c2823',
    tileAlt: '#2c1d19',
    tileBorderColor: '#dd9d6f',
    starTileBg: '#753521',
    yardInnerColor: '#2a1b18',
    metalTrimColor: '#d8865c',
    metalTrimLight: '#ecdc8b',
    metalness: 0.55,
    feltBase: '#431a13',
    feltLight: 'rgba(232, 124, 63, 0.34)',
    feltDark: 'rgba(33, 13, 9, 0.46)',
    courtyardTileA: '#33201c',
    courtyardTileB: '#251714',
    pillarColor: '#482d28',
    pillarCapColor: '#d8865c',
    planterPotColor: '#3a211c',
    foliageBaseColor: '#913f26',
    lanternGlow: '#c38457',
    moteColor: '#cebe6e',
    factionColors: [
      {primary: '#c52a37', light: '#e2707b', emissive: '#5a2424'},
      {primary: '#1d52c6', light: '#5388ca', emissive: '#213661'},
      {primary: '#44b964', light: '#7de59b', emissive: '#124320'},
      {primary: '#feb938', light: '#efd869', emissive: '#4c3300'},
    ],
  },
  atlantis: {
    id: 'atlantis',
    name: 'Atlantis Reef',
    shortLabel: 'ATLANTIS',
    swatchPrimary: '#1f4a5f',
    swatchAccent: '#76c8d8',
    defaultMusicId: 'island_breeze',
    defaultPieceStyle: 'trident',
    defaultDiceStyle: 'abyssalPearl',
    sfxProfile: 'coastal',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#1e3e4f',
    ambientColor: '#e4f4f8',
    ambientIntensity: 1.21,
    sunColor: '#ebf8fa',
    sunIntensity: 2.2,
    hemiSkyColor: '#a6cde1',
    hemiGroundColor: '#1a3945',
    hemiIntensity: 0.84,
    boardChassisColor: '#16313f',
    tableColor: '#20475a',
    tablePedestalColor: '#122632',
    woodGrainBase: '#1c3d4f',
    woodGrainDark: 'rgba(13, 28, 38, 0.47)',
    woodGrainLight: 'rgba(84, 204, 225, 0.27)',
    groutColor: '#76c8d8',
    tileLight: '#d1edf2',
    tileAlt: '#aadde7',
    tileBorderColor: '#508b9f',
    starTileBg: '#adebf2',
    yardInnerColor: '#e3f4f7',
    metalTrimColor: '#76c8d8',
    metalTrimLight: '#d6f0f3',
    metalness: 0.55,
    feltBase: '#204f59',
    feltLight: 'rgba(84, 204, 225, 0.32)',
    feltDark: 'rgba(15, 36, 44, 0.4)',
    courtyardTileA: '#254c5f',
    courtyardTileB: '#1c3c4c',
    pillarColor: '#3a6d7f',
    pillarCapColor: '#95dce6',
    planterPotColor: '#2d7289',
    foliageBaseColor: '#379085',
    lanternGlow: '#79bfc9',
    moteColor: '#9cc9cf',
    factionColors: [
      {primary: '#c42843', light: '#df727f', emissive: '#5a2428'},
      {primary: '#1d52c6', light: '#5388ca', emissive: '#213661'},
      {primary: '#49b2a6', light: '#79e0ce', emissive: '#14403b'},
      {primary: '#feb938', light: '#efd869', emissive: '#4c3300'},
    ],
  },
  autumn: {
    id: 'autumn',
    name: 'Feywild Autumn',
    shortLabel: 'AUTUMN',
    swatchPrimary: '#913f26',
    swatchAccent: '#e4c076',
    defaultMusicId: 'tavern_tales',
    defaultPieceStyle: 'lantern',
    defaultDiceStyle: 'amberMaple',
    sfxProfile: 'wood',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#e8cfb4',
    ambientColor: '#f9f3ea',
    ambientIntensity: 1.04,
    sunColor: '#f5e9d7',
    sunIntensity: 2.33,
    hemiSkyColor: '#f7eee3',
    hemiGroundColor: '#913f26',
    hemiIntensity: 0.79,
    boardChassisColor: '#5e2b1c',
    tableColor: '#7e3c27',
    tablePedestalColor: '#4c2317',
    woodGrainBase: '#723523',
    woodGrainDark: 'rgba(53, 22, 14, 0.36)',
    woodGrainLight: 'rgba(230, 160, 68, 0.32)',
    groutColor: '#512d22',
    tileLight: '#f7f1e7',
    tileAlt: '#eed9c1',
    tileBorderColor: '#9d6241',
    starTileBg: '#f3e198',
    yardInnerColor: '#f8f3eb',
    metalTrimColor: '#daa566',
    metalTrimLight: '#f1e9ae',
    metalness: 0.55,
    feltBase: '#662725',
    feltLight: 'rgba(230, 160, 68, 0.28)',
    feltDark: 'rgba(67, 20, 18, 0.34)',
    courtyardTileA: '#dfc4a4',
    courtyardTileB: '#d0ae8b',
    pillarColor: '#ecdcc8',
    pillarCapColor: '#daa566',
    planterPotColor: '#913f26',
    foliageBaseColor: '#b54e2c',
    lanternGlow: '#c8a45a',
    moteColor: '#d0c28d',
    factionColors: [
      {primary: '#c2332d', light: '#df7472', emissive: '#5a2520'},
      {primary: '#2451c7', light: '#5388ca', emissive: '#233661'},
      {primary: '#5cb572', light: '#7de59b', emissive: '#1c4125'},
      {primary: '#fcba44', light: '#fed170', emissive: '#4c3200'},
    ],
  },
  mahogany: {
    id: 'mahogany',
    name: 'Royal Mahogany',
    shortLabel: 'ROYAL',
    swatchPrimary: '#5a3f2c',
    swatchAccent: '#9c8866',
    defaultMusicId: 'stadium_rush',
    defaultPieceStyle: 'crown',
    defaultDiceStyle: 'ivoryGold',
    sfxProfile: 'wood',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#2f2823',
    ambientColor: '#fff8ef',
    ambientIntensity: 0.78,
    sunColor: '#fff9f0',
    sunIntensity: 2.0,
    hemiSkyColor: '#f7f3ec',
    hemiGroundColor: '#6e5c4a',
    hemiIntensity: 0.6,
    boardChassisColor: '#4b3323',
    tableColor: '#5a3f2c',
    tablePedestalColor: '#35261b',
    woodGrainBase: '#3f2b1f',
    woodGrainDark: 'rgba(24, 16, 10, 0.3)',
    woodGrainLight: 'rgba(98, 74, 54, 0.3)',
    groutColor: '#2e2219',
    tileLight: '#f2ede4',
    tileAlt: '#e7e0d3',
    tileBorderColor: '#8c7a62',
    starTileBg: '#ddd5c6',
    yardInnerColor: '#f0ebe2',
    metalTrimColor: '#8f7a5a',
    metalTrimLight: '#b3a283',
    metalness: 0.3,
    feltBase: '#2c4a3e',
    feltLight: 'rgba(70, 108, 92, 0.22)',
    feltDark: 'rgba(18, 32, 26, 0.28)',
    courtyardTileA: '#9c8e7b',
    courtyardTileB: '#8f816f',
    pillarColor: '#a89a86',
    pillarCapColor: '#9e8b6c',
    planterPotColor: '#7d5a45',
    foliageBaseColor: '#3e5a45',
    lanternGlow: '#8a6f48',
    moteColor: '#6b5d4c',
    factionColors: [
      // Market Ludo: deeper, heritage-board tones (a painted wooden Ludo board, not plastic)
      {primary: '#a63c34', light: '#c47b70', emissive: '#3a1611'},
      {primary: '#305b8e', light: '#7a95b8', emissive: '#14243a'},
      {primary: '#4c8a5c', light: '#8db497', emissive: '#1b3322'},
      {primary: '#c9993a', light: '#dcc08a', emissive: '#3f2f12'},
    ],
  },
  moon: {
    id: 'moon',
    name: 'Moon Crater',
    shortLabel: 'MOON',
    swatchPrimary: '#8d97a3',
    swatchAccent: '#a1c0e2',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'lander',
    defaultDiceStyle: 'lunarCrater',
    sfxProfile: 'stone',
    diceAnim: 'lowgrav',
    moveAnim: 'hop',
    bgColor: '#222937',
    ambientColor: '#e9eff7',
    ambientIntensity: 1.1,
    sunColor: '#f7f9fc',
    sunIntensity: 2.09,
    hemiSkyColor: '#e1ebf4',
    hemiGroundColor: '#4d5561',
    hemiIntensity: 0.77,
    boardChassisColor: '#39404c',
    tableColor: '#545d6b',
    tablePedestalColor: '#303741',
    woodGrainBase: '#4b5461',
    woodGrainDark: 'rgba(29, 34, 44, 0.4)',
    woodGrainLight: 'rgba(200, 208, 218, 0.32)',
    groutColor: '#414955',
    tileLight: '#e1e7ed',
    tileAlt: '#c2cbd7',
    tileBorderColor: '#697381',
    starTileBg: '#c8dcf4',
    yardInnerColor: '#e8edf2',
    metalTrimColor: '#cad0d7',
    metalTrimLight: '#f2f3f5',
    metalness: 0.55,
    feltBase: '#24344a',
    feltLight: 'rgba(108, 163, 232, 0.27)',
    feltDark: 'rgba(19, 26, 42, 0.36)',
    courtyardTileA: '#7a8390',
    courtyardTileB: '#666f7c',
    pillarColor: '#abb4c1',
    pillarCapColor: '#a1c0e2',
    planterPotColor: '#4a5566',
    foliageBaseColor: '#667386',
    lanternGlow: '#7eafc7',
    moteColor: '#c1cbd3',
    factionColors: [
      {primary: '#c52941', light: '#e16f80', emissive: '#5a2427'},
      {primary: '#1d52c6', light: '#5986cc', emissive: '#213661'},
      {primary: '#46b688', light: '#75e4b7', emissive: '#12422f'},
      {primary: '#faba4b', light: '#f5d572', emissive: '#4b3303'},
    ],
  },
  space: {
    id: 'space',
    name: 'Deep Space',
    shortLabel: 'SPACE',
    swatchPrimary: '#121a2d',
    swatchAccent: '#72b6da',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'satellite',
    defaultDiceStyle: 'deepSpace',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#121929',
    ambientColor: '#e1ebf4',
    ambientIntensity: 1.24,
    sunColor: '#f4f8fb',
    sunIntensity: 2.15,
    hemiSkyColor: '#bdd5e8',
    hemiGroundColor: '#293757',
    hemiIntensity: 0.85,
    boardChassisColor: '#141c2f',
    tableColor: '#1b2742',
    tablePedestalColor: '#0f1524',
    woodGrainBase: '#172036',
    woodGrainDark: 'rgba(9, 13, 25, 0.52)',
    woodGrainLight: 'rgba(108, 163, 232, 0.25)',
    groutColor: '#72b6da',
    tileLight: '#293857',
    tileAlt: '#1e2a42',
    tileBorderColor: '#7aa3d7',
    starTileBg: '#274470',
    yardInnerColor: '#1b273f',
    metalTrimColor: '#99cbe4',
    metalTrimLight: '#e0ebf2',
    metalness: 0.55,
    feltBase: '#132543',
    feltLight: 'rgba(87, 184, 232, 0.32)',
    feltDark: 'rgba(10, 19, 38, 0.4)',
    courtyardTileA: '#1c263b',
    courtyardTileB: '#151d2f',
    pillarColor: '#364668',
    pillarCapColor: '#72b6da',
    planterPotColor: '#233350',
    foliageBaseColor: '#3b6acc',
    lanternGlow: '#599cbf',
    moteColor: '#a6c0ce',
    factionColors: [
      {primary: '#c42847', light: '#e06f88', emissive: '#5a2429'},
      {primary: '#0a56c1', light: '#5c88c2', emissive: '#1d3761'},
      {primary: '#28b983', light: '#70e4b9', emissive: '#05432d'},
      {primary: '#feb938', light: '#efd869', emissive: '#4c3300'},
    ],
  },
  mars: {
    id: 'mars',
    name: 'Mars Frontier',
    shortLabel: 'MARS',
    swatchPrimary: '#ac5037',
    swatchAccent: '#deb180',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'rover',
    defaultDiceStyle: 'martianOxide',
    sfxProfile: 'stone',
    diceAnim: 'lowgrav',
    moveAnim: 'hop',
    bgColor: '#bd7456',
    ambientColor: '#f6eae1',
    ambientIntensity: 1.18,
    sunColor: '#f2e2d2',
    sunIntensity: 2.49,
    hemiSkyColor: '#efd9c9',
    hemiGroundColor: '#743626',
    hemiIntensity: 0.86,
    boardChassisColor: '#58281d',
    tableColor: '#763728',
    tablePedestalColor: '#451e15',
    woodGrainBase: '#662f22',
    woodGrainDark: 'rgba(48, 20, 13, 0.4)',
    woodGrainLight: 'rgba(205, 120, 86, 0.34)',
    groutColor: '#3b2019',
    tileLight: '#ebd0bd',
    tileAlt: '#d4a88c',
    tileBorderColor: '#7b4939',
    starTileBg: '#e9bc84',
    yardInnerColor: '#eedaca',
    metalTrimColor: '#cf9c73',
    metalTrimLight: '#eed7b9',
    metalness: 0.55,
    feltBase: '#4a221b',
    feltLight: 'rgba(169, 80, 57, 0.3)',
    feltDark: 'rgba(42, 17, 14, 0.36)',
    courtyardTileA: '#ad6247',
    courtyardTileB: '#955139',
    pillarColor: '#b97053',
    pillarCapColor: '#d8ab7f',
    planterPotColor: '#643124',
    foliageBaseColor: '#854a33',
    lanternGlow: '#c68759',
    moteColor: '#d0b99c',
    factionColors: [
      {primary: '#c5293e', light: '#e26f7e', emissive: '#5a2426'},
      {primary: '#1759b6', light: '#5588cb', emissive: '#1c3761'},
      {primary: '#50b48d', light: '#78e3b9', emissive: '#174131'},
      {primary: '#fabb4e', light: '#f5d572', emissive: '#4b3304'},
    ],
  },
  andromeda: {
    id: 'andromeda',
    name: 'Andromeda Rift',
    shortLabel: 'ANDROM',
    swatchPrimary: '#342156',
    swatchAccent: '#76c7b9',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'quasar',
    defaultDiceStyle: 'andromedaPulse',
    sfxProfile: 'crystal',
    diceAnim: 'warp',
    moveAnim: 'teleport',
    bgColor: '#231a3a',
    ambientColor: '#eaf4f9',
    ambientIntensity: 1.21,
    sunColor: '#f3eef8',
    sunIntensity: 2.09,
    hemiSkyColor: '#c1ece3',
    hemiGroundColor: '#552a7d',
    hemiIntensity: 0.82,
    boardChassisColor: '#1d1531',
    tableColor: '#2a1d49',
    tablePedestalColor: '#161026',
    woodGrainBase: '#23193d',
    woodGrainDark: 'rgba(15, 10, 28, 0.49)',
    woodGrainLight: 'rgba(87, 204, 186, 0.24)',
    groutColor: '#76c7b9',
    tileLight: '#36275c',
    tileAlt: '#271c43',
    tileBorderColor: '#91dcce',
    starTileBg: '#4a2764',
    yardInnerColor: '#251a41',
    metalTrimColor: '#76c7b9',
    metalTrimLight: '#e2b0ca',
    metalness: 0.55,
    feltBase: '#1d3944',
    feltLight: 'rgba(87, 204, 186, 0.32)',
    feltDark: 'rgba(17, 27, 38, 0.4)',
    courtyardTileA: '#2b2049',
    courtyardTileB: '#211739',
    pillarColor: '#453271',
    pillarCapColor: '#76c7b9',
    planterPotColor: '#36265b',
    foliageBaseColor: '#379085',
    lanternGlow: '#74bfb1',
    moteColor: '#c695af',
    factionColors: [
      {primary: '#c22856', light: '#de6f92', emissive: '#59242f'},
      {primary: '#1853c6', light: '#6087c4', emissive: '#203761'},
      {primary: '#29b98a', light: '#70e4be', emissive: '#05432f'},
      {primary: '#feb938', light: '#efd869', emissive: '#4c3300'},
    ],
  },
  galaxy: {
    id: 'galaxy',
    name: 'Spiral Galaxy',
    shortLabel: 'GALAXY',
    swatchPrimary: '#1b244a',
    swatchAccent: '#e6cb78',
    defaultMusicId: 'heroes_journey',
    defaultPieceStyle: 'spiral',
    defaultDiceStyle: 'galacticCore',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'glide',
    bgColor: '#181f3a',
    ambientColor: '#eaeef6',
    ambientIntensity: 1.2,
    sunColor: '#faf6e6',
    sunIntensity: 2.14,
    hemiSkyColor: '#ccdaeb',
    hemiGroundColor: '#4a2b88',
    hemiIntensity: 0.82,
    boardChassisColor: '#161c38',
    tableColor: '#212b56',
    tablePedestalColor: '#12172f',
    woodGrainBase: '#1b2449',
    woodGrainDark: 'rgba(11, 15, 30, 0.51)',
    woodGrainLight: 'rgba(238, 201, 81, 0.24)',
    groutColor: '#e6cb78',
    tileLight: '#2d3a6d',
    tileAlt: '#212b52',
    tileBorderColor: '#ecdc8b',
    starTileBg: '#473b70',
    yardInnerColor: '#1f284d',
    metalTrimColor: '#e6cb78',
    metalTrimLight: '#f1e9ae',
    metalness: 0.55,
    feltBase: '#201d4e',
    feltLight: 'rgba(130, 141, 229, 0.32)',
    feltDark: 'rgba(17, 15, 43, 0.42)',
    courtyardTileA: '#222b4f',
    courtyardTileB: '#1a213f',
    pillarColor: '#3a477e',
    pillarCapColor: '#e6cb78',
    planterPotColor: '#2d3764',
    foliageBaseColor: '#5257bf',
    lanternGlow: '#cebe6e',
    moteColor: '#d2ca90',
    factionColors: [
      {primary: '#c42848', light: '#e16f85', emissive: '#5a242a'},
      {primary: '#0a54c6', light: '#5a88c6', emissive: '#1e3761'},
      {primary: '#2cb97e', light: '#72e4b5', emissive: '#06432a'},
      {primary: '#feb93c', light: '#efd869', emissive: '#4c3202'},
    ],
  },
  marble: {
    id: 'marble',
    name: 'Imperial Marble',
    shortLabel: 'MARBLE',
    swatchPrimary: '#e3e8ee',
    swatchAccent: '#75899f',
    defaultMusicId: 'heroes_journey',
    defaultPieceStyle: 'castle',
    defaultDiceStyle: 'alabasterSilver',
    sfxProfile: 'stone',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#d4dee8',
    ambientColor: '#f4f7fb',
    ambientIntensity: 0.99,
    sunColor: '#ffffff',
    sunIntensity: 1.98,
    hemiSkyColor: '#f1f5fa',
    hemiGroundColor: '#6f7e8f',
    hemiIntensity: 0.73,
    boardChassisColor: '#3a4757',
    tableColor: '#ccd4dc',
    tablePedestalColor: '#8d9aa7',
    woodGrainBase: '#c7cfd8',
    woodGrainDark: 'rgba(112, 127, 143, 0.27)',
    woodGrainLight: 'rgba(244, 246, 248, 0.43)',
    groutColor: '#444f5c',
    tileLight: '#f8f8f8',
    tileAlt: '#dfe5ec',
    tileBorderColor: '#73808e',
    starTileBg: '#d2e0f0',
    yardInnerColor: '#f1f3f8',
    metalTrimColor: '#cfd6de',
    metalTrimLight: '#eceff3',
    metalness: 0.55,
    feltBase: '#223054',
    feltLight: 'rgba(64, 88, 147, 0.28)',
    feltDark: 'rgba(16, 23, 41, 0.32)',
    courtyardTileA: '#dfe6ed',
    courtyardTileB: '#cbd5df',
    pillarColor: '#eef2f5',
    pillarCapColor: '#bac3cd',
    planterPotColor: '#67788b',
    foliageBaseColor: '#325f4c',
    lanternGlow: '#8bb1cb',
    moteColor: '#c1cbd3',
    factionColors: [
      {primary: '#c42845', light: '#e16f80', emissive: '#5a2429'},
      {primary: '#2456bb', light: '#5c84d4', emissive: '#203661'},
      {primary: '#4bb58c', light: '#72e4b9', emissive: '#144130'},
      {primary: '#f9bb51', light: '#f8d373', emissive: '#4c3301'},
    ],
  },
  obsidian: {
    id: 'obsidian',
    name: 'Midnight Obsidian',
    shortLabel: 'NIGHT',
    swatchPrimary: '#20232c',
    swatchAccent: '#e0c485',
    defaultMusicId: 'titan_clash',
    defaultPieceStyle: 'crystal',
    defaultDiceStyle: 'obsidianGilt',
    sfxProfile: 'metal',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#2e3446',
    ambientColor: '#e1e6f3',
    ambientIntensity: 1.23,
    sunColor: '#f8f1df',
    sunIntensity: 2.29,
    hemiSkyColor: '#ced8eb',
    hemiGroundColor: '#514238',
    hemiIntensity: 0.84,
    boardChassisColor: '#1b1e25',
    tableColor: '#252834',
    tablePedestalColor: '#171a21',
    woodGrainBase: '#1f232c',
    woodGrainDark: 'rgba(11, 13, 18, 0.47)',
    woodGrainLight: 'rgba(75, 83, 106, 0.28)',
    groutColor: '#c7aa71',
    tileLight: '#393f50',
    tileAlt: '#2a2f3c',
    tileBorderColor: '#d3b880',
    starTileBg: '#4b402a',
    yardInnerColor: '#272b38',
    metalTrimColor: '#dec182',
    metalTrimLight: '#f1e2b7',
    metalness: 0.55,
    feltBase: '#4c1c23',
    feltLight: 'rgba(123, 45, 55, 0.3)',
    feltDark: 'rgba(42, 14, 18, 0.34)',
    courtyardTileA: '#313746',
    courtyardTileB: '#262a38',
    pillarColor: '#4a5163',
    pillarCapColor: '#bea36f',
    planterPotColor: '#3b3642',
    foliageBaseColor: '#2e584a',
    lanternGlow: '#cba766',
    moteColor: '#d0be85',
    factionColors: [
      {primary: '#c5293f', light: '#e26f7e', emissive: '#5a2427'},
      {primary: '#0a58bc', light: '#538ac5', emissive: '#1c3861'},
      {primary: '#3ab87c', light: '#6ee6aa', emissive: '#0d432a'},
      {primary: '#fdb93e', light: '#f8d379', emissive: '#4b3302'},
    ],
  },
  coastal: {
    id: 'coastal',
    name: 'Coastal Teak',
    shortLabel: 'COAST',
    swatchPrimary: '#ae7850',
    swatchAccent: '#599194',
    defaultMusicId: 'high_seas',
    defaultPieceStyle: 'beacon',
    defaultDiceStyle: 'nauticalTeak',
    sfxProfile: 'coastal',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#cbe1e5',
    ambientColor: '#fcf9f2',
    ambientIntensity: 0.98,
    sunColor: '#fbf6ea',
    sunIntensity: 2.12,
    hemiSkyColor: '#eff9fb',
    hemiGroundColor: '#96785a',
    hemiIntensity: 0.71,
    boardChassisColor: '#855737',
    tableColor: '#9e6b47',
    tablePedestalColor: '#70482c',
    woodGrainBase: '#94623f',
    woodGrainDark: 'rgba(89, 53, 30, 0.3)',
    woodGrainLight: 'rgba(207, 160, 118, 0.34)',
    groutColor: '#543e2e',
    tileLight: '#f8f4eb',
    tileAlt: '#eadfcb',
    tileBorderColor: '#907963',
    starTileBg: '#c8e7e3',
    yardInnerColor: '#f6f2ea',
    metalTrimColor: '#c18c6a',
    metalTrimLight: '#e1bb9c',
    metalness: 0.55,
    feltBase: '#2b676b',
    feltLight: 'rgba(69, 157, 162, 0.28)',
    feltDark: 'rgba(27, 68, 71, 0.32)',
    courtyardTileA: '#e1d7c5',
    courtyardTileB: '#d3c7b1',
    pillarColor: '#f0ebe0',
    pillarCapColor: '#c5a68a',
    planterPotColor: '#3a7b81',
    foliageBaseColor: '#417247',
    lanternGlow: '#cba375',
    moteColor: '#d4ceb3',
    factionColors: [
      {primary: '#c42d30', light: '#e2716c', emissive: '#5a2522'},
      {primary: '#155ea6', light: '#4f8ac5', emissive: '#1c395a'},
      {primary: '#4eb2a1', light: '#78e1ce', emissive: '#164039'},
      {primary: '#fbba49', light: '#fcd175', emissive: '#4b3302'},
    ],
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Courtyard',
    shortLabel: 'SAKURA',
    swatchPrimary: '#e7b7c7',
    swatchAccent: '#9f5064',
    defaultMusicId: 'zen_garden',
    defaultPieceStyle: 'pagoda',
    defaultDiceStyle: 'sakuraPorcelain',
    sfxProfile: 'chime',
    diceAnim: 'float',
    moveAnim: 'hop',
    bgColor: '#ecd9e0',
    ambientColor: '#fbf6f8',
    ambientIntensity: 1.02,
    sunColor: '#faf2f5',
    sunIntensity: 2.16,
    hemiSkyColor: '#f8eef1',
    hemiGroundColor: '#976b78',
    hemiIntensity: 0.74,
    boardChassisColor: '#592c3a',
    tableColor: '#744151',
    tablePedestalColor: '#48232e',
    woodGrainBase: '#653545',
    woodGrainDark: 'rgba(46, 20, 28, 0.33)',
    woodGrainLight: 'rgba(176, 111, 133, 0.3)',
    groutColor: '#704753',
    tileLight: '#f8f1f3',
    tileAlt: '#f0dee6',
    tileBorderColor: '#bb8b9a',
    starTileBg: '#f4d1de',
    yardInnerColor: '#f8f1f3',
    metalTrimColor: '#d8b7a4',
    metalTrimLight: '#f0ddd1',
    metalness: 0.55,
    feltBase: '#5a2a41',
    feltLight: 'rgba(140, 73, 106, 0.28)',
    feltDark: 'rgba(53, 22, 38, 0.33)',
    courtyardTileA: '#ebdfe3',
    courtyardTileB: '#dccbd2',
    pillarColor: '#f3eaed',
    pillarCapColor: '#cca1af',
    planterPotColor: '#954e65',
    foliageBaseColor: '#cc7391',
    lanternGlow: '#c98ea3',
    moteColor: '#ceacb9',
    factionColors: [
      {primary: '#c4284b', light: '#e06f86', emissive: '#5a242b'},
      {primary: '#2857b6', light: '#5e85ce', emissive: '#213661'},
      {primary: '#55b38e', light: '#7de2b9', emissive: '#194131'},
      {primary: '#f9bb52', light: '#fecf85', emissive: '#4c3202'},
    ],
  },
  cyber: {
    id: 'cyber',
    name: 'Neon Synthgrid',
    shortLabel: 'NEON',
    swatchPrimary: '#1c1434',
    swatchAccent: '#ca76a5',
    defaultMusicId: 'grid_runner',
    defaultPieceStyle: 'mech',
    defaultDiceStyle: 'cyberHolo',
    sfxProfile: 'synth',
    diceAnim: 'cyclone',
    moveAnim: 'speedster',
    bgColor: '#21163a',
    ambientColor: '#f2dded',
    ambientIntensity: 1.31,
    sunColor: '#eef6fa',
    sunIntensity: 2.32,
    hemiSkyColor: '#dab8d0',
    hemiGroundColor: '#212d5f',
    hemiIntensity: 0.88,
    boardChassisColor: '#19122e',
    tableColor: '#241943',
    tablePedestalColor: '#150f28',
    woodGrainBase: '#1f1638',
    woodGrainDark: 'rgba(13, 8, 25, 0.52)',
    woodGrainLight: 'rgba(217, 104, 170, 0.24)',
    groutColor: '#ca76a5',
    tileLight: '#302253',
    tileAlt: '#201738',
    tileBorderColor: '#d380b3',
    starTileBg: '#264b64',
    yardInnerColor: '#1f1536',
    metalTrimColor: '#cc78a6',
    metalTrimLight: '#a6eaee',
    metalness: 0.55,
    feltBase: '#3a1844',
    feltLight: 'rgba(217, 104, 170, 0.33)',
    feltDark: 'rgba(28, 14, 41, 0.42)',
    courtyardTileA: '#291c48',
    courtyardTileB: '#1e1536',
    pillarColor: '#3f2a66',
    pillarCapColor: '#cc78a6',
    planterPotColor: '#2d1e4f',
    foliageBaseColor: '#40a2d9',
    lanternGlow: '#b4618f',
    moteColor: '#c882b3',
    factionColors: [
      {primary: '#c3284e', light: '#df6f8e', emissive: '#5a242c'},
      {primary: '#0a54c6', light: '#5a88c6', emissive: '#1e3761'},
      {primary: '#0fba85', light: '#65e6bb', emissive: '#05432e'},
      {primary: '#feb939', light: '#f7d379', emissive: '#4c3301'},
    ],
  },
  desert: {
    id: 'desert',
    name: 'Sahara Sunstone',
    shortLabel: 'SAHARA',
    swatchPrimary: '#cea36a',
    swatchAccent: '#3a5b8c',
    defaultMusicId: 'dusty_trail',
    defaultPieceStyle: 'pyramid',
    defaultDiceStyle: 'pharaohGold',
    sfxProfile: 'stone',
    diceAnim: 'slam',
    moveAnim: 'hop',
    bgColor: '#e4d1ae',
    ambientColor: '#f9f3e5',
    ambientIntensity: 1.0,
    sunColor: '#f8f0dc',
    sunIntensity: 2.29,
    hemiSkyColor: '#faf4e4',
    hemiGroundColor: '#9e7547',
    hemiIntensity: 0.73,
    boardChassisColor: '#865f37',
    tableColor: '#ac8151',
    tablePedestalColor: '#75532e',
    woodGrainBase: '#b98d5b',
    woodGrainDark: 'rgba(119, 79, 42, 0.3)',
    woodGrainLight: 'rgba(237, 210, 160, 0.38)',
    groutColor: '#36527c',
    tileLight: '#f4ead4',
    tileAlt: '#e4d2af',
    tileBorderColor: '#907351',
    starTileBg: '#eac97d',
    yardInnerColor: '#f3ebd7',
    metalTrimColor: '#dcbe80',
    metalTrimLight: '#f1e3b7',
    metalness: 0.55,
    feltBase: '#234274',
    feltLight: 'rgba(62, 109, 181, 0.3)',
    feltDark: 'rgba(19, 37, 70, 0.36)',
    courtyardTileA: '#e3d2b1',
    courtyardTileB: '#d3be97',
    pillarColor: '#e8d9c1',
    pillarCapColor: '#cdb077',
    planterPotColor: '#2c548e',
    foliageBaseColor: '#4e733e',
    lanternGlow: '#caa160',
    moteColor: '#d1c393',
    factionColors: [
      {primary: '#c32f2d', light: '#e3716e', emissive: '#5a2521'},
      {primary: '#2059b4', light: '#5486d4', emissive: '#1e3760'},
      {primary: '#57b38a', light: '#7be3b7', emissive: '#1a4130'},
      {primary: '#f9bb4f', light: '#ffd07b', emissive: '#4c3300'},
    ],
  },
  arctic: {
    id: 'arctic',
    name: 'Frost Palace',
    shortLabel: 'FROST',
    swatchPrimary: '#badcef',
    swatchAccent: '#47709c',
    defaultMusicId: 'frost_festival',
    defaultPieceStyle: 'glacier',
    defaultDiceStyle: 'glacierCrystal',
    sfxProfile: 'crystal',
    diceAnim: 'float',
    moveAnim: 'glide',
    bgColor: '#cfe5f1',
    ambientColor: '#f2f7fb',
    ambientIntensity: 0.99,
    sunColor: '#ffffff',
    sunIntensity: 1.98,
    hemiSkyColor: '#eef6fa',
    hemiGroundColor: '#62839e',
    hemiIntensity: 0.73,
    boardChassisColor: '#36587b',
    tableColor: '#9fc3dd',
    tablePedestalColor: '#6188a7',
    woodGrainBase: '#b6d6ea',
    woodGrainDark: 'rgba(74, 117, 156, 0.27)',
    woodGrainLight: 'rgba(248, 248, 248, 0.52)',
    groutColor: '#406180',
    tileLight: '#f1f5f8',
    tileAlt: '#d5e8f3',
    tileBorderColor: '#678eaf',
    starTileBg: '#badcf1',
    yardInnerColor: '#edf3f7',
    metalTrimColor: '#d9e5ee',
    metalTrimLight: '#f8f8f8',
    metalness: 0.55,
    feltBase: '#22385d',
    feltLight: 'rgba(73, 118, 182, 0.32)',
    feltDark: 'rgba(17, 29, 52, 0.36)',
    courtyardTileA: '#e4eef4',
    courtyardTileB: '#cde1ec',
    pillarColor: '#edf2f7',
    pillarCapColor: '#9dc0d8',
    planterPotColor: '#48769e',
    foliageBaseColor: '#396c6a',
    lanternGlow: '#81bbcc',
    moteColor: '#d7d7d7',
    factionColors: [
      {primary: '#c42845', light: '#e16f83', emissive: '#5a2429'},
      {primary: '#2255be', light: '#5c84d4', emissive: '#213661'},
      {primary: '#4eb490', light: '#71e4be', emissive: '#164132'},
      {primary: '#fabb4e', light: '#ffd074', emissive: '#4b3304'},
    ],
  },
  jungle: {
    id: 'jungle',
    name: 'Emerald Temple',
    shortLabel: 'JUNGLE',
    swatchPrimary: '#346c4c',
    swatchAccent: '#c7a66e',
    defaultMusicId: 'island_breeze',
    defaultPieceStyle: 'totem',
    defaultDiceStyle: 'jadeCarved',
    sfxProfile: 'wood',
    diceAnim: 'classic',
    moveAnim: 'hop',
    bgColor: '#cbddc6',
    ambientColor: '#f5faf0',
    ambientIntensity: 0.97,
    sunColor: '#fbf8e9',
    sunIntensity: 2.12,
    hemiSkyColor: '#ecf6e9',
    hemiGroundColor: '#5e714b',
    hemiIntensity: 0.74,
    boardChassisColor: '#2d4a36',
    tableColor: '#41644a',
    tablePedestalColor: '#263e2d',
    woodGrainBase: '#385840',
    woodGrainDark: 'rgba(24, 43, 29, 0.36)',
    woodGrainLight: 'rgba(110, 154, 113, 0.3)',
    groutColor: '#2c4132',
    tileLight: '#eaeee2',
    tileAlt: '#d4e0c7',
    tileBorderColor: '#5b755f',
    starTileBg: '#c7e1b7',
    yardInnerColor: '#e9eee0',
    metalTrimColor: '#c7a66e',
    metalTrimLight: '#ebdcaa',
    metalness: 0.55,
    feltBase: '#234c39',
    feltLight: 'rgba(65, 134, 100, 0.28)',
    feltDark: 'rgba(19, 43, 32, 0.34)',
    courtyardTileA: '#d0d8c3',
    courtyardTileB: '#bfcaaa',
    pillarColor: '#d7ddca',
    pillarCapColor: '#b89c68',
    planterPotColor: '#9f5f42',
    foliageBaseColor: '#336c3d',
    lanternGlow: '#ceb56f',
    moteColor: '#cbd59a',
    factionColors: [
      {primary: '#c52a34', light: '#e37073', emissive: '#5a2423'},
      {primary: '#1a5baf', light: '#5388cd', emissive: '#1d385e'},
      {primary: '#54b57b', light: '#79e4a9', emissive: '#184129'},
      {primary: '#fbba4a', light: '#fbd271', emissive: '#4b3303'},
    ],
  },
  candy: {
    id: 'candy',
    name: 'Sugar Kingdom',
    shortLabel: 'CANDY',
    swatchPrimary: '#e993bc',
    swatchAccent: '#8dd3c5',
    defaultMusicId: 'candy_pop',
    defaultPieceStyle: 'cupcake',
    defaultDiceStyle: 'pastelCandy',
    sfxProfile: 'pop',
    diceAnim: 'snappy',
    moveAnim: 'hop',
    bgColor: '#f1dce8',
    ambientColor: '#fcf7f9',
    ambientIntensity: 1.0,
    sunColor: '#fcf9f6',
    sunIntensity: 2.05,
    hemiSkyColor: '#f9f1f6',
    hemiGroundColor: '#ad7d97',
    hemiIntensity: 0.74,
    boardChassisColor: '#9e4371',
    tableColor: '#db87b2',
    tablePedestalColor: '#b8618f',
    woodGrainBase: '#e39cc2',
    woodGrainDark: 'rgba(165, 74, 121, 0.24)',
    woodGrainLight: 'rgba(247, 235, 243, 0.43)',
    groutColor: '#af6287',
    tileLight: '#f8f2f5',
    tileAlt: '#ddf3ee',
    tileBorderColor: '#ce8dad',
    starTileBg: '#f6eab9',
    yardInnerColor: '#f8f2f5',
    metalTrimColor: '#e3c58f',
    metalTrimLight: '#f3eac8',
    metalness: 0.55,
    feltBase: '#5a2754',
    feltLight: 'rgba(149, 68, 140, 0.3)',
    feltDark: 'rgba(53, 21, 50, 0.34)',
    courtyardTileA: '#f4e6ee',
    courtyardTileB: '#e3f3f0',
    pillarColor: '#f8f1f4',
    pillarCapColor: '#8fd1c5',
    planterPotColor: '#6dc2b3',
    foliageBaseColor: '#e282b2',
    lanternGlow: '#cb99ac',
    moteColor: '#d4ce99',
    factionColors: [
      {primary: '#c22859', light: '#de6f92', emissive: '#592430'},
      {primary: '#2653c2', light: '#6384cb', emissive: '#223661'},
      {primary: '#40b595', light: '#74e2c7', emissive: '#104134'},
      {primary: '#fdba41', light: '#f8d379', emissive: '#4b3303'},
    ],
  },
  steampunk: {
    id: 'steampunk',
    name: 'Clockwork Brass',
    shortLabel: 'CLOCK',
    swatchPrimary: '#855031',
    swatchAccent: '#c49e73',
    defaultMusicId: 'tavern_tales',
    defaultPieceStyle: 'automaton',
    defaultDiceStyle: 'copperGear',
    sfxProfile: 'metal',
    diceAnim: 'snappy',
    moveAnim: 'hop',
    bgColor: '#d8ccb8',
    ambientColor: '#f9f2e6',
    ambientIntensity: 1.03,
    sunColor: '#f7eddb',
    sunIntensity: 2.31,
    hemiSkyColor: '#f8f1e3',
    hemiGroundColor: '#75543a',
    hemiIntensity: 0.74,
    boardChassisColor: '#36261e',
    tableColor: '#52382a',
    tablePedestalColor: '#2e2019',
    woodGrainBase: '#463024',
    woodGrainDark: 'rgba(28, 18, 14, 0.4)',
    woodGrainLight: 'rgba(159, 107, 71, 0.3)',
    groutColor: '#312823',
    tileLight: '#ede2ce',
    tileAlt: '#d1bca3',
    tileBorderColor: '#7f6049',
    starTileBg: '#debe8c',
    yardInnerColor: '#eadfcb',
    metalTrimColor: '#ba8a66',
    metalTrimLight: '#e2bd97',
    metalness: 0.55,
    feltBase: '#552225',
    feltLight: 'rgba(130, 55, 58, 0.28)',
    feltDark: 'rgba(48, 18, 20, 0.34)',
    courtyardTileA: '#d2c7b4',
    courtyardTileB: '#beaf98',
    pillarColor: '#c3b49e',
    pillarCapColor: '#b38361',
    planterPotColor: '#6e4831',
    foliageBaseColor: '#4c6242',
    lanternGlow: '#c78d59',
    moteColor: '#ceb587',
    factionColors: [
      {primary: '#c23133', light: '#e37071', emissive: '#5a2522'},
      {primary: '#265ea2', light: '#5a89c1', emissive: '#213958'},
      {primary: '#59b389', light: '#80e2b7', emissive: '#1b412f'},
      {primary: '#f9bb52', light: '#fdd078', emissive: '#4c3202'},
    ],
  },
  cosmic: {
    id: 'cosmic',
    name: 'Astral Nebula',
    shortLabel: 'COSMIC',
    swatchPrimary: '#3c2b64',
    swatchAccent: '#e6aad5',
    defaultMusicId: 'stellar_drift',
    defaultPieceStyle: 'rocket',
    defaultDiceStyle: 'nebulaStar',
    sfxProfile: 'synth',
    diceAnim: 'orbital',
    moveAnim: 'teleport',
    bgColor: '#332950',
    ambientColor: '#e6dff1',
    ambientIntensity: 1.3,
    sunColor: '#faf3f9',
    sunIntensity: 2.3,
    hemiSkyColor: '#d0c1e4',
    hemiGroundColor: '#573661',
    hemiIntensity: 0.88,
    boardChassisColor: '#211936',
    tableColor: '#2e224d',
    tablePedestalColor: '#1b142d',
    woodGrainBase: '#281d43',
    woodGrainDark: 'rgba(16, 11, 30, 0.47)',
    woodGrainLight: 'rgba(187, 129, 235, 0.27)',
    groutColor: '#dfbde9',
    tileLight: '#423269',
    tileAlt: '#31244f',
    tileBorderColor: '#dbbce8',
    starTileBg: '#5a3871',
    yardInnerColor: '#2c2149',
    metalTrimColor: '#dfbce8',
    metalTrimLight: '#f1e3c3',
    metalness: 0.55,
    feltBase: '#1d1c48',
    feltLight: 'rgba(85, 79, 170, 0.33)',
    feltDark: 'rgba(17, 15, 44, 0.4)',
    courtyardTileA: '#3a2c5b',
    courtyardTileB: '#2c2148',
    pillarColor: '#51407a',
    pillarCapColor: '#dfc391',
    planterPotColor: '#45316b',
    foliageBaseColor: '#664497',
    lanternGlow: '#c989b8',
    moteColor: '#d2c69c',
    factionColors: [
      {primary: '#c32852', light: '#df6f8e', emissive: '#5a242d'},
      {primary: '#0d54c6', light: '#5a88c4', emissive: '#1f3761'},
      {primary: '#2bb989', light: '#72e4bc', emissive: '#06432f'},
      {primary: '#feb93b', light: '#f6d480', emissive: '#4c3301'},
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
  const accent = new THREE.Color().setHSL(hue, 0.5, 0.56);
  const accentLight = new THREE.Color().setHSL((hue + 0.04) % 1, 0.55, 0.76);
  const surface = new THREE.Color().setHSL((hue + 0.52) % 1, 0.28, 0.2);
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
