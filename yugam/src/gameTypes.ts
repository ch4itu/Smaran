import {
  BuildingTypeId,
  EraIndex,
  GameModeId,
  HealthBarMode,
  HouseId,
  MapTypeId,
  MatchSettings,
  PopCapOption,
  TeamColorId,
  TeamId,
  UnitTypeId,
} from './constants';
import {SpriteAnimationState} from './SpriteRenderer';

/**
 * Generalized faction identifier:
 * -1 = Neutral (wildlife, trade buoys, wayposts, unowned crownstones)
 *  0 = Human Player (Slot 1)
 * 1..5 = AI Factions (Slots 2..6)
 */
export type FactionId = number;
export const NEUTRAL_FACTION: FactionId = -1;
export const PLAYER_FACTION: FactionId = 0;

export function getLocalFactionId(
  world?: {localFactionId?: FactionId} | null,
): FactionId {
  return world && typeof world.localFactionId === 'number'
    ? world.localFactionId
    : PLAYER_FACTION;
}

export type Difficulty = 'easy' | 'moderate' | 'hard';
export type ResourceType = 'wood' | 'food' | 'gold' | 'stone';
export type UnitStance = 'aggressive' | 'defensive' | 'hold' | 'noAttack';
export type FormationType = 'line' | 'box' | 'staggered' | 'flank';
export type MinimapFilterMode = 'normal' | 'combat' | 'econ';
export type CommandTargetMode = 'none' | 'attackMove' | 'patrol' | 'garrison' | 'flare';
export type AmphibiousStage =
  | 'IDLE'
  | 'STAGING'
  | 'EMBARKING'
  | 'ESCORTED_CROSSING'
  | 'BEACHHEAD_AND_REINFORCE';

export interface AmphibiousOpState {
  stage: AmphibiousStage;
  stageTimer: number;
  stagingGx: number;
  stagingGy: number;
  stagingWaterGx: number;
  stagingWaterGy: number;
  targetBeachGx: number;
  targetBeachGy: number;
  targetWaterGx: number;
  targetWaterGy: number;
  targetFactionId: FactionId;
  bargeIds: string[];
  squadUnitIds: string[];
  escortShipIds: string[];
  cooldown: number;
}

export interface MapFlare {
  id: string;
  faction: FactionId;
  gx: number;
  gy: number;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface TeamChatMessage {
  id: string;
  senderFaction: FactionId;
  senderLabel: string;
  color: string;
  text: string;
  timer: number;
  maxTimer: number;
}
export type AnimFsmState = 'IDLE' | 'MOVE' | 'ATTACK' | 'WORK' | 'DIE';
export type PersistentOrderState =
  | 'NONE'
  | 'MOVE'
  | 'ATTACK_MOVE'
  | 'ATTACK'
  | 'GATHER'
  | 'BUILD'
  | 'REPAIR'
  | 'GARRISON'
  | 'PATROL'
  | 'BOARD'
  | 'UNLOAD'
  | 'TRADE';

export interface ResourcePool {
  wood: number;
  food: number;
  gold: number;
  stone: number;
}

export interface ResourceNode {
  id: string;
  kind: 'tree' | 'berry' | 'gold' | 'stone' | 'shoreFish' | 'deepFish';
  resourceType: ResourceType;
  gx: number;
  gy: number;
  amount: number;
  maxAmount: number;
  variant: number;
  swayTimer?: number;
  swayDir?: number;
}

export interface WildlifeEntity {
  id: string;
  kind: 'ram' | 'stag' | 'wild_boar';
  ownerFaction: FactionId; // Rams can be claimed/herded by nearby faction
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  targetGx: number;
  targetGy: number;
  homeGx?: number;
  homeGy?: number;
  aggroTargetUnitId?: string | null;
  aggroTimer?: number;
  attackCooldown?: number;
  facingRight: boolean;
  facingFlipCooldown: number;
  hp: number;
  maxHp: number;
  foodAmount: number;
  maxFood: number;
  alive: boolean;
  wanderTimer: number;
  fsmState: AnimFsmState;
  stridePhase: number;
  idlePhase: number;
  measuredSpeed: number;
  animState: SpriteAnimationState;
}

export type UnitOrderType =
  | 'idle'
  | 'move'
  | 'attackMove'
  | 'patrol'
  | 'attackUnit'
  | 'attackBuilding'
  | 'attackGround'
  | 'gatherNode'
  | 'gatherWildlife'
  | 'gatherCropland'
  | 'gatherFishWeir'
  | 'returnResource'
  | 'tradeRun'
  | 'landTradeRun'
  | 'build'
  | 'repair'
  | 'garrisonBuilding'
  | 'garrisonRam'
  | 'boardTransport'
  | 'unloadTransport'
  | 'healUnit'
  | 'convertUnit'
  | 'pickupCrownstone'
  | 'depositCrownstone'
  | 'autoScout';

export interface CrownstoneEntity {
  id: string;
  gx: number;
  gy: number;
  carrierUnitId: string | null;
  garrisonedBuildingId: string | null;
  ownerFaction: FactionId;
}

export interface UnitOrder {
  type: UnitOrderType;
  gx?: number;
  gy?: number;
  originGx?: number;
  originGy?: number;
  patrolForward?: boolean;
  targetId?: string;
  moveOrderId?: number;
  groupDestGx?: number;
  groupDestGy?: number;
  groupRadius?: number;
}

export interface UnitEntity {
  id: string;
  type: UnitTypeId;
  faction: FactionId;
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  facingRight: boolean;
  facingAngle: number;
  visualAngle: number;
  bankAngle: number;
  facingFlipCooldown: number;
  hp: number;
  maxHp: number;
  stance: UnitStance;
  anchorGx: number;
  anchorGy: number;
  // Decoupled persistent task/order state (independent of visual animation state)
  currentOrder: PersistentOrderState;
  order: UnitOrder;
  orderQueue: UnitOrder[];
  // Group move arrival coordination
  moveOrderId: number;
  arrivedOrderId: number;
  moveGroupDestGx: number;
  moveGroupDestGy: number;
  moveGroupRadius: number;
  path: Array<{gx: number; gy: number}>;
  repathTimer: number;
  attackCooldown: number;
  gatherTimer: number;
  carryType: ResourceType | null;
  carryAmount: number;
  carryFromFish?: boolean;
  savedWorkOrder?: UnitOrder | null;
  lastGatherTargetId: string | null;
  lastGatherKind: 'node' | 'wildlife' | 'cropland' | 'fishWeir' | null;
  lastGatherResourceType: ResourceType | null;
  lastGatherNodeKind: ResourceNode['kind'] | null;
  // Naval & overland trade + wake state
  tradeHomeWharfId: string | null;
  tradePartnerId: string | null;
  tradeOutbound: boolean;
  tradeGoldCarry: number;
  wakeTimer: number;
  stuckTimer: number;
  lastCheckGx: number;
  lastCheckGy: number;
  // Anti-deadlock unstuck pass-through failsafe & approach/flank timers
  stuckCheckTimer: number;
  stuckAnchorX: number;
  stuckAnchorY: number;
  ghostPassTimer: number;
  approachBlockedTimer: number;
  flankDir: number;
  // Special unit states
  packed: boolean; // For Counterweight Catapult
  packProgress: number; // 0..1 when toggling
  isPackingToggle: boolean;
  garrisonedInId: string | null; // Inside Keep Hall, Spire, Citadel, Ironclad Ram, or Transport Barge
  garrisonedUnitIds: string[]; // For Ironclad Ram & Transport Barge
  convertProgress: number; // 0..1 when being rallied by enemy Lorekeeper
  convertingTargetId: string | null;
  carryingCrownstoneId: string | null;
  hitFlashTimer: number;
  dying: boolean;
  deathTimer: number;
  // Strict Finite Animation State Machine & Distance-Driven Kinematics
  fsmState: AnimFsmState;
  stridePhase: number;
  idlePhase: number;
  workPhase: number;
  measuredSpeed: number;
  isSettled: boolean;
  settledTimer: number;
  crowdBlockedTimer: number;
  attackAnimTimer: number;
  attackAnimDuration: number;
  dustTimer: number;
  animState: SpriteAnimationState;
}

export interface QueueItem {
  kind: 'unit' | 'tech' | 'era';
  id: string; // UnitTypeId | TechId | EraIndex string
  label: string;
  progress: number;
  duration: number;
}

export interface BuildingEntity {
  id: string;
  type: BuildingTypeId;
  faction: FactionId;
  tx: number; // top-left grid tile X
  ty: number; // top-left grid tile Y
  size: number;
  hp: number;
  maxHp: number;
  built: boolean;
  buildProgress: number; // 0..1
  foodLeft?: number; // For Cropland & Fish Weir
  cropAge?: number; // For 4-phase living Cropland growth progression
  rallyGx: number;
  rallyGy: number;
  queue: QueueItem[];
  garrisonedUnitIds: string[];
  crownstoneIds: string[];
  attackCooldown: number;
  rallyHornActive: boolean;
  hitFlashTimer: number;
  repairActiveTimer?: number;
  eraVisual: EraIndex;
  eraShimmerTimer?: number;
  gateLocked?: boolean;
  gateOpenProgress?: number; // 0 = closed, 1 = wide open
}

export interface MemoryBuilding {
  id: string;
  type: BuildingTypeId;
  faction: FactionId;
  tx: number;
  ty: number;
  size: number;
  eraVisual: EraIndex;
}

export interface Projectile {
  id: string;
  faction: FactionId;
  kind:
    | 'arrow'
    | 'javelin'
    | 'hatchet'
    | 'bolt'
    | 'boulder'
    | 'catapultBoulder'
    | 'flame'
    | 'cannonball'
    | 'musketShot'
    | 'tracerBolt';
  gx: number;
  gy: number;
  startGx: number;
  startGy: number;
  targetGx: number;
  targetGy: number;
  targetId?: string;
  targetKind?: 'unit' | 'building' | 'wildlife';
  progress: number; // 0..1
  duration: number;
  arcHeight: number;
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
  piercedIds?: string[];
}

export interface VfxParticle {
  gx: number;
  gy: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind:
    | 'spark'
    | 'smoke'
    | 'ring'
    | 'chip'
    | 'heal'
    | 'harmonic'
    | 'splash'
    | 'wake'
    | 'flame'
    | 'plume'
    | 'dust';
}

export interface CommandMarker {
  gx: number;
  gy: number;
  color: string;
  timer: number;
  maxTimer: number;
  kind: 'move' | 'attack' | 'gather';
}

export interface MinimapPing {
  gx: number;
  gy: number;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface FloatingText {
  gx: number;
  gy: number;
  text: string;
  color: string;
  timer: number;
  maxTimer: number;
  resIcon?: ResourceType;
}

export interface RubblePile {
  gx: number;
  gy: number;
  size: number;
  timer: number;
  maxTimer: number;
  isStone: boolean;
  variant: number;
}

export interface FallenBody {
  gx: number;
  gy: number;
  type: UnitTypeId;
  faction: FactionId;
  facingRight: boolean;
  timer: number;
  maxTimer: number;
}

export interface FelledStump {
  gx: number;
  gy: number;
  timer: number;
  maxTimer: number;
  variant: number;
}

export interface FactionState {
  id: FactionId;
  isHuman: boolean;
  name: string;
  house: HouseId;
  team: TeamId;
  color: TeamColorId;
  difficulty: Difficulty;
  eliminated: boolean;
  resigned: boolean;
  baseGx: number;
  baseGy: number;
  resources: ResourcePool;
  era: EraIndex;
  advancingEra: EraIndex | null;
  techs: Record<string, boolean>;
  researchingTechs: Record<string, boolean>;
  popCurrent: number;
  popCap: number;
  // Per-faction AI brain, economic manager, amphibious ops & allied coordination
  aiWaveTimer: number;
  aiWallsBuilt: number;
  aiNavalTimer: number;
  aiEcoWatchdogTimer: number;
  aiRaidClearTimer: number;
  aiSettlersGarrisonedForRaid: boolean;
  aiAllyMonitorTimer: number;
  aiTradeRequested: boolean;
  aiCommandCooldown: number;
  aiAmphibious: AmphibiousOpState;
  aiUnderAttackTimer: number;
  aiUnderAttackGx: number;
  aiUnderAttackGy: number;
  crownstoneGoldAccum: number;
  // Post-game statistics
  unitsTrained: number;
  unitsLost: number;
  unitsKilled: number;
  buildingsRazed: number;
  buildingsLost: number;
  peakArmySize: number;
  tradeGoldEarned: number;
  shipsBuilt: number;
  shipsSunk: number;
  fishHarvested: number;
  troopsFerried: number;
  amphibiousLandings: number;
  totalGathered: ResourcePool;
  erasReachedAt: Partial<Record<EraIndex, number>>;
}

export interface TradePrices {
  wood: number;
  food: number;
  stone: number;
}

export interface TimelineSample {
  timeSec: number;
  scores: number[];
  armies: number[];
  economies: number[];
  workers: number[];
  eras: EraIndex[];
}

export interface CameraState {
  x: number; // World pixel center X
  y: number; // World pixel center Y
  zoom: number;
  vx: number;
  vy: number;
  shakeTimer: number;
  shakeIntensity: number;
}

export interface WallLineTile {
  tx: number;
  ty: number;
  valid: boolean;
}

export interface PlacementPreview {
  buildingType: BuildingTypeId;
  tx: number;
  ty: number;
  valid: boolean;
  dragStartTx?: number;
  dragStartTy?: number;
  lineTiles?: WallLineTile[];
}

export interface WorldState {
  mapWidth: number;
  mapHeight: number;
  mapSeed: number;
  mapType: MapTypeId;
  gameMode: GameModeId;
  popCapLimit: PopCapOption;
  settings: MatchSettings;
  terrain: Uint8Array; // TERRAIN_CODE values (0..5), length mapWidth * mapHeight
  terrainVersion: number;
  fogVersion: number;
  elevation: Uint8Array; // 0, 1, 2
  terrainTint: Float32Array; // subtle noise variation
  fog: Uint8Array; // 0 = unexplored, 1 = explored, 2 = visible (shared by Player 0 & teammates)
  blocked: Uint8Array; // 1 = blocked by static land obstacle/building
  elapsedTime: number;
  difficulty: Difficulty;
  nextEntityId: number;
  /** Seeded match randomness state, see simRandom. */
  rngState: number;
  /** True in a shared online match where every browser runs the same simulation. */
  lockstep?: boolean;
  /** Per-faction formation for group moves in a shared match. */
  factionFormations?: Partial<Record<FactionId, FormationType>>;
  /** Per-house last flare (Joint Attack target) in a shared match. */
  factionLastFlare?: Partial<Record<FactionId, {gx: number; gy: number; time: number}>>;
  nextMoveOrderId: number;
  localFactionId: FactionId;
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
  healthBarMode: HealthBarMode;
  autoReseedCroplands: boolean;
  showTerrainGrid: boolean;
  diplomacyColors: boolean;
  dirtyTerrainTiles: Array<{tx: number; ty: number}>;
  memoryBuildings: Record<string, MemoryBuilding>;
  projectiles: Projectile[];
  freeProjectiles: Projectile[];
  particles: VfxParticle[];
  freeParticles: VfxParticle[];
  commandMarkers: CommandMarker[];
  freeCommandMarkers: CommandMarker[];
  minimapPings: MinimapPing[];
  mapFlares: MapFlare[];
  teamMessages: TeamChatMessage[];
  lastPlayerFlare: {gx: number; gy: number; time: number} | null;
  floatingTexts: FloatingText[];
  rubblePiles: RubblePile[];
  fallenBodies: FallenBody[];
  felledStumps: FelledStump[];
  selectedUnitIds: string[];
  selectedBuildingId: string | null;
  selectedBuildingIds: string[];
  formation: FormationType;
  minimapFilter: MinimapFilterMode;
  commandMode: CommandTargetMode;
  controlGroups: Record<number, string[]>;
  camera: CameraState;
  placement: PlacementPreview | null;
  timeline: TimelineSample[];
  nextTimelineSampleAt: number;
  fogUpdateTimer: number;
  aiThinkTimer: number;
  aiBrainCursor: number;
  raidWarningCooldown: number;
  sovereignWarningCooldown: number;
  spyRevealTimer: number;
  spyNetworkCooldown: number;
  playerSpectating: boolean;
  winningTeamKey: string | null;
  lastAlertBanner: {text: string; color: string; timer: number} | null;
  outcome: 'playing' | 'victory' | 'defeat';
  victoryReason?:
    | 'conquest'
    | 'crownstones'
    | 'monument'
    | 'time_limit'
    | 'resignation'
    | 'sovereign'
    | 'cheat';
}
