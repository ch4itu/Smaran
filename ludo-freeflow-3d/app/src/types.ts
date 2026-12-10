// tslint:disable
/* eslint-disable */
/** 3D Vector. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 3D Position as a tuple. */
export type Position3D = [number, number, number];

/** Represents an object in the 3D scene. */
export interface Entity3D {
  id: string | number;
  type?: string;
  position: Vec3 | Position3D;
  rotation?: Vec3 | Position3D;
  scale?: Vec3 | Position3D;
  velocity?: Vec3;
  active?: boolean;
  [key: string]: any;
}

/** Represents a particle in a particle system. */
export interface Particle {
  id: string | number;
  position: Vec3 | Position3D;
  velocity?: Vec3 | Position3D;
  life: number;
  maxLife: number;
  color?: string;
  size?: number;
  [key: string]: any;
}

/** Faction indices: 0 = Ruby (Player), 1 = Emerald, 2 = Sapphire, 3 = Amber */
export type FactionId = 0 | 1 | 2 | 3;

export type CameraPreset = 'CLASSIC' | 'TOP_DOWN' | 'ACTION';

export type BoardSkinId =
  | 'quantum'
  | 'hyperbolt'
  | 'meadow01'
  | 'prismdesk'
  | 'nordicshell'
  | 'alumina'
  | 'volcano'
  | 'atlantis'
  | 'autumn'
  | 'mahogany'
  | 'moon'
  | 'space'
  | 'mars'
  | 'andromeda'
  | 'galaxy'
  | 'marble'
  | 'obsidian'
  | 'coastal'
  | 'sakura'
  | 'cyber'
  | 'desert'
  | 'arctic'
  | 'jungle'
  | 'candy'
  | 'steampunk'
  | 'cosmic';

export type PieceStyleId =
  | 'portal'
  | 'voltbolt'
  | 'cursor'
  | 'glassorb'
  | 'monolith'
  | 'quartz'
  | 'magma'
  | 'trident'
  | 'lantern'
  | 'crown'
  | 'lander'
  | 'satellite'
  | 'rover'
  | 'quasar'
  | 'spiral'
  | 'castle'
  | 'crystal'
  | 'beacon'
  | 'pagoda'
  | 'mech'
  | 'pyramid'
  | 'glacier'
  | 'totem'
  | 'cupcake'
  | 'automaton'
  | 'rocket';

export type DiceStyleId =
  | 'quantumCube'
  | 'arcSurge'
  | 'meadowGloss'
  | 'frostedAero'
  | 'matteKeycap'
  | 'titaniumPearl'
  | 'obsidianEmber'
  | 'abyssalPearl'
  | 'amberMaple'
  | 'ivoryGold'
  | 'lunarCrater'
  | 'deepSpace'
  | 'martianOxide'
  | 'andromedaPulse'
  | 'galacticCore'
  | 'alabasterSilver'
  | 'obsidianGilt'
  | 'nauticalTeak'
  | 'sakuraPorcelain'
  | 'cyberHolo'
  | 'pharaohGold'
  | 'glacierCrystal'
  | 'jadeCarved'
  | 'pastelCandy'
  | 'copperGear'
  | 'nebulaStar';

export type DiceAnimStyle =
  | 'classic'
  | 'lowgrav'
  | 'orbital'
  | 'warp'
  | 'cyclone'
  | 'slam'
  | 'float'
  | 'snappy';

export type MoveAnimStyle = 'hop' | 'teleport' | 'speedster' | 'glide';

export type MusicTrackId =
  | 'stadium_rush'
  | 'heroes_journey'
  | 'titan_clash'
  | 'high_seas'
  | 'zen_garden'
  | 'grid_runner'
  | 'dusty_trail'
  | 'frost_festival'
  | 'island_breeze'
  | 'candy_pop'
  | 'tavern_tales'
  | 'stellar_drift';

export type SfxProfileId =
  | 'wood'
  | 'stone'
  | 'metal'
  | 'coastal'
  | 'chime'
  | 'synth'
  | 'crystal'
  | 'pop';

export interface ForgeSignature {
  code: string;
  hueShift: number;
  accentHex: string;
  accentLightHex: string;
  surfaceHex: string;
  patternSeed: number;
}

export type ThemeSfxCue =
  | 'diceRoll'
  | 'diceBounce'
  | 'diceSettle'
  | 'hop'
  | 'land'
  | 'deploy'
  | 'safe'
  | 'capture'
  | 'finish'
  | 'select'
  | 'themeSwitch';

export type TurnPhase =
  | 'WAIT_ROLL'
  | 'ROLLING'
  | 'SELECT_PAWN'
  | 'MOVING'
  | 'TRANSITION';

export interface PawnState {
  id: string;
  faction: FactionId;
  index: number; // 0..3
  /** -1 = in yard, 0..50 = perimeter loop, 51..55 = home stretch, 56 = finished in sanctuary */
  progress: number;
}

export interface LegalMove {
  pawnId: string;
  pawnIndex: number;
  fromProgress: number;
  toProgress: number;
  isDeploy: boolean;
  isFinish: boolean;
  isSafeLanding: boolean;
  capturedPawnIds: string[];
  pathPoints: Position3D[];
  destinationPos: Position3D;
}

export interface LudoHudSnapshot {
  currentTurn: FactionId;
  phase: TurnPhase;
  diceValue: number;
  consecutiveSixes: number;
  homeCounts: [number, number, number, number];
  bannerText: string;
  bannerTone: 'gold' | 'crimson' | 'emerald' | 'neutral';
  legalPawnIndices: number[];
  focusedPawnIndex: number | null;
  capturesByPlayer: number;
  winnerFaction: FactionId | null;
  /** Ludo Freeflow: every seat's last roll and its die waiting to be played */
  rolls?: (number | null)[];
  waiting?: (number | null)[];
  names?: string[];
  me?: number | null;
  online?: boolean;
}

export interface TouchState {
  stickX: number;
  stickY: number;
  stickActive: boolean;
  held: Record<string, boolean>;
  taps: Record<string, number>;
  usingTouch: boolean;
}
