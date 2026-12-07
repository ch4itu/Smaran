import Peer, {DataConnection} from 'peerjs';
import {
  BANNER_COLOR_ORDER,
  BuildingTypeId,
  GameSpeedPreset,
  HOUSE_ORDER,
  HouseId,
  LobbySlot,
  MatchSettings,
  TEAM_COLOR_DEFS,
  TeamColorId,
  TeamId,
  TechId,
  UNIT_DEFS,
  UnitTypeId,
} from './constants';
import {
  LOBBY_PROTOCOL_VERSION,
  LobbyDirectoryHost,
  RoomListing,
  RoomListingSlot,
} from './lobbyDirectory';
import {
  activateSpyNetwork,
  addBanner,
  addTeamMessage,
  createDefaultAmphibiousOp,
  detonateSelectedPowderSkiffs,
  dropMapFlare,
  executeCheatCommand,
  getFaction,
  issueAllyDefendBase,
  issueAllyJointAttack,
  issueAllyStartTrade,
  issueAttackMoveCommand,
  issueGarrisonCommand,
  issuePatrolCommand,
  issueSmartCommand,
  placeWallLineOrder,
  queueEraAdvance,
  queueTech,
  queueUnitDistributed,
  rebuildBlockedGrid,
  recalcPopulation,
  requestAllyTribute,
  resignPlayerMatch,
  scuttleSelected,
  sendAllyTribute,
  setUnitsFormation,
  setUnitsStance,
  startBuildOrder,
  syncLocalPerspective,
  toggleAutoScout,
  toggleCatapultPack,
  toggleFortressGateLock,
  toggleFullMapReveal,
  tradeResource,
  triggerRallyHorn,
  ungarrisonBuilding,
  ungarrisonRam,
  unloadTransportNow,
  updateFogOfWar,
} from './gameEngine';
import {
  BuildingEntity,
  CrownstoneEntity,
  FactionId,
  FactionState,
  FelledStump,
  FormationType,
  MapFlare,
  Projectile,
  ResourceNode,
  ResourceType,
  TeamChatMessage,
  TradePrices,
  UnitEntity,
  UnitStance,
  WallLineTile,
  WildlifeEntity,
  WorldState,
} from './gameTypes';

// ============================================================================
// SOVEREIGN VALE — WEBRTC P2P MULTIPLAYER ENGINE (HOST-AUTHORITATIVE)
// Works on static hosting (GitHub Pages) and local file:// with zero backend!
// ============================================================================

export type MpRole = 'offline' | 'host' | 'client';
export type MpConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'hosting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface MpPeerInfo {
  peerId: string;
  name: string;
  slotIndex: number;
  connected: boolean;
  pingMs: number;
}

export interface MpChatEntry {
  id: string;
  sender: string;
  color: string;
  text: string;
  ts: number;
}

export type MpCommand =
  | {
      kind: 'smart';
      unitIds: string[];
      gx: number;
      gy: number;
      append: boolean;
      isTouch?: boolean;
    }
  | {
      kind: 'attackMove';
      unitIds: string[];
      gx: number;
      gy: number;
      append: boolean;
    }
  | {
      kind: 'patrol';
      unitIds: string[];
      gx: number;
      gy: number;
      append: boolean;
    }
  | {
      kind: 'garrison';
      unitIds: string[];
      gx?: number;
      gy?: number;
      append: boolean;
    }
  | {
      kind: 'build';
      bType: BuildingTypeId;
      tx: number;
      ty: number;
      builderIds: string[];
      append: boolean;
    }
  | {
      kind: 'wallLine';
      bType: BuildingTypeId;
      tiles: WallLineTile[];
      builderIds: string[];
      append: boolean;
    }
  | {kind: 'queueUnit'; buildingIds: string[]; unitType: UnitTypeId}
  | {kind: 'queueTech'; buildingId: string; techId: TechId}
  | {kind: 'queueEra'; buildingId: string}
  | {kind: 'setRally'; buildingIds: string[]; gx: number; gy: number}
  | {kind: 'trade'; res: 'wood' | 'food' | 'stone'; mode: 'buy' | 'sell'}
  | {kind: 'rallyHorn'; buildingId: string}
  | {kind: 'ungarrisonBld'; buildingId: string}
  | {kind: 'ungarrisonRam'; unitId: string}
  | {kind: 'unloadTransport'; unitId: string}
  | {kind: 'detonate'; unitIds: string[]}
  | {kind: 'gateLock'; buildingIds: string[]}
  | {kind: 'stance'; unitIds: string[]; stance: UnitStance}
  | {kind: 'formation'; unitIds: string[]; formation: FormationType}
  | {kind: 'packCatapult'; unitIds: string[]}
  | {kind: 'autoScout'; unitIds: string[]}
  | {kind: 'scuttle'; unitIds: string[]; buildingIds: string[]}
  | {kind: 'flare'; gx: number; gy: number}
  | {kind: 'spyNetwork'}
  | {
      kind: 'allyCmd';
      action: 'defend' | 'attack' | 'trade' | 'reqTribute' | 'sendTribute';
      res?: ResourceType;
    }
  | {kind: 'cheat'; rawCmd: string}
  | {kind: 'toggleFullMapReveal'}
  | {kind: 'resign'};

export interface CompactUnitSync {
  id: string;
  t: UnitTypeId;
  f: FactionId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  mhp: number;
  fr: boolean;
  fa: number;
  fsm: UnitEntity['fsmState'];
  ct: ResourceType | null;
  ca: number;
  pk: boolean;
  pp: number;
  ipt: boolean;
  gi: string | null;
  gu: string[];
  cs: string | null;
  st: UnitStance;
  ot: UnitEntity['order']['type'];
  d: boolean;
  dt: number;
  hf: number;
}

export interface CompactBuildingSync {
  id: string;
  t: BuildingTypeId;
  f: FactionId;
  tx: number;
  ty: number;
  sz: number;
  hp: number;
  mhp: number;
  bt: boolean;
  bp: number;
  fl?: number;
  ca?: number;
  rx: number;
  ry: number;
  q: BuildingEntity['queue'];
  gu: string[];
  cs: string[];
  rh: boolean;
  ev: BuildingEntity['eraVisual'];
  gl?: boolean;
  go?: number;
  hf: number;
}

export interface CompactWildlifeSync {
  id: string;
  k: WildlifeEntity['kind'];
  of: FactionId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  mhp: number;
  fa: number;
  mf: number;
  al: boolean;
  fr: boolean;
  fsm: WildlifeEntity['fsmState'];
}

export interface CompactProjectileSync {
  id: string;
  f: FactionId;
  k: Projectile['kind'];
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  p: number;
  dur: number;
  ah: number;
}

export interface WorldSyncSnapshot {
  seq: number;
  t: number;
  tr: number;
  tl: number;
  tp: TradePrices;
  spd: GameSpeedPreset;
  paused: boolean;
  cs: CrownstoneEntity[];
  csh: {
    team: string | null;
    fid: FactionId | null;
    cd: number;
  };
  mh: {
    team: string | null;
    fid: FactionId | null;
    cd: number;
    bid: string | null;
  };
  win: string | null;
  vr?: WorldState['victoryReason'];
  f: FactionState[];
  u: CompactUnitSync[];
  b: CompactBuildingSync[];
  r?: ResourceNode[];
  rd?: Array<[string, number]>;
  rr?: string[];
  w: CompactWildlifeSync[];
  p: CompactProjectileSync[];
  fl: MapFlare[];
  tm: TeamChatMessage[];
  st: FelledStump[];
  cr: boolean;
  cf: boolean;
  sb: boolean;
}

export type MpWireMessage =
  | {type: 'hello'; name: string; pid: string}
  | {
      type: 'lobby_state';
      roomCode: string;
      roomTitle?: string;
      isPublic?: boolean;
      settings: MatchSettings;
      peers: MpPeerInfo[];
      yourSlotIndex: number;
      chat: MpChatEntry[];
    }
  | {
      type: 'slot_update';
      house?: HouseId;
      color?: TeamColorId;
      team?: TeamId;
      name?: string;
      ready?: boolean;
    }
  | {type: 'chat'; entry: MpChatEntry}
  | {type: 'chat_send'; text: string}
  | {
      type: 'match_start';
      settings: MatchSettings;
      seed: number;
      localFactionId: FactionId;
      terrainRle: number[];
      elevationRle: number[];
      snap: WorldSyncSnapshot;
      peers?: MpPeerInfo[];
      roomTitle?: string;
      isPublic?: boolean;
    }
  | {type: 'world_snap'; snap: WorldSyncSnapshot}
  | {type: 'cmd'; cmd: MpCommand}
  | {type: 'ping'; ts: number}
  | {type: 'pong'; ts: number}
  | {type: 'room_closed'; reason: string};

const PEER_PREFIX = 'sv-room-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ICE_SERVERS: RTCIceServer[] = [
  {urls: 'stun:stun.l.google.com:19302'},
  {urls: 'stun:stun1.l.google.com:19302'},
  {urls: 'stun:stun.cloudflare.com:3478'},
];

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function sanitizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function getRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('room');
    if (q) return sanitizeRoomCode(q);
    const hashMatch = window.location.hash.match(/room=([A-Za-z0-9]+)/i);
    if (hashMatch) return sanitizeRoomCode(hashMatch[1]);
  } catch {
    // Ignore URL parse errors on unusual origins
  }
  return null;
}

export function buildInviteUrl(roomCode: string): string {
  if (typeof window === 'undefined') return roomCode;
  if (window.location.protocol === 'file:') {
    return roomCode;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?room=${encodeURIComponent(roomCode)}`;
}

const PID_STORAGE_KEY = 'sv_player_id';
const LAST_ROOM_STORAGE_KEY = 'sv_last_room';
const LAST_ROOM_MAX_AGE_MS = 2 * 60 * 60 * 1000;
let memoryPlayerId: string | null = null;

function randomId16(): string {
  const chars = 'abcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 16; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getLocalPlayerId(): string {
  try {
    const existing = window.sessionStorage?.getItem(PID_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = randomId16();
    window.sessionStorage?.setItem(PID_STORAGE_KEY, created);
    return created;
  } catch {
    if (!memoryPlayerId) memoryPlayerId = randomId16();
    return memoryPlayerId;
  }
}

export function getLastRoom(): {code: string; ts: number} | null {
  try {
    const raw = window.sessionStorage?.getItem(LAST_ROOM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {code?: unknown; ts?: unknown};
    if (typeof parsed.code !== 'string' || typeof parsed.ts !== 'number') {
      return null;
    }
    const clean = sanitizeRoomCode(parsed.code);
    if (clean.length < 4 || Date.now() - parsed.ts > LAST_ROOM_MAX_AGE_MS) {
      window.sessionStorage?.removeItem(LAST_ROOM_STORAGE_KEY);
      return null;
    }
    return {code: clean, ts: parsed.ts};
  } catch {
    return null;
  }
}

export function setLastRoom(code: string): void {
  const clean = sanitizeRoomCode(code);
  if (clean.length < 4) return;
  try {
    window.sessionStorage?.setItem(
      LAST_ROOM_STORAGE_KEY,
      JSON.stringify({code: clean, ts: Date.now()}),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLastRoom(): void {
  try {
    window.sessionStorage?.removeItem(LAST_ROOM_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildRoomListing(
  settings: MatchSettings,
  meta: {
    code: string;
    title: string;
    host: string;
    matchActive: boolean;
    createdAt: number;
    startedAt?: number;
  },
): RoomListing {
  const slots: RoomListingSlot[] = settings.slots.slice(0, 6).map((s, idx) => ({
    h: s.house,
    c: s.color,
    t: s.team,
    n: s.isHuman
      ? (s.playerName || (idx === 0 ? meta.host : `Player ${idx + 1}`)).slice(0, 18)
      : undefined,
    ai: !s.isHuman,
    d: !s.isHuman ? s.difficulty : undefined,
    r: s.isHuman ? (idx === 0 ? true : Boolean(s.isReady)) : undefined,
  }));
  const humans = settings.slots.filter((s) => s.isHuman).length;
  const openAiSeats = settings.slots.filter((s, idx) => idx > 0 && !s.isHuman).length;
  const openSeats = openAiSeats + Math.max(0, 6 - settings.slots.length);

  return {
    v: LOBBY_PROTOCOL_VERSION,
    code: meta.code,
    title: meta.title.trim().slice(0, 32) || `${meta.host}'s Realm`.slice(0, 32),
    host: meta.host.trim().slice(0, 18) || 'Host',
    status: meta.matchActive ? 'playing' : 'lobby',
    mode: settings.gameMode,
    map: settings.mapType,
    w: settings.mapWidth,
    h: settings.mapHeight,
    slots,
    humans,
    maxPlayers: 6,
    openSeats,
    era: settings.startingEra,
    pop: settings.popCap,
    spd: settings.gameSpeed,
    vic: settings.victoryCondition,
    res: settings.startingResources,
    treaty: settings.treatyMinutes,
    reveal: settings.revealMode,
    createdAt: meta.createdAt,
    startedAt: meta.matchActive ? meta.startedAt : undefined,
    ts: Date.now(),
  };
}

// ============================================================================
// RLE TERRAIN ENCODING FOR INSTANT MATCH START
// ============================================================================

export function encodeUint8Rle(arr: Uint8Array): number[] {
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

export function decodeUint8Rle(rle: number[], totalLen: number): Uint8Array {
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

// ============================================================================
// COMPACT SNAPSHOT SERIALIZATION & SMOOTH CLIENT RECONCILIATION
// ============================================================================

const r2 = (n: number): number => Math.round(n * 100) / 100;

export function buildWorldSyncSnapshot(
  world: WorldState,
  seq: number,
  gameSpeed: GameSpeedPreset,
  isSimPaused: boolean,
  includeResources: boolean,
  resourceDelta?: {changed: Array<[string, number]>; removed: string[]},
): WorldSyncSnapshot {
  return {
    seq,
    t: r2(world.elapsedTime),
    tr: r2(world.treatyRemaining),
    tl: r2(world.timeLimitRemaining),
    tp: {...world.tradePrices},
    spd: gameSpeed,
    paused: isSimPaused,
    cs: world.crownstones.map((c) => ({...c, gx: r2(c.gx), gy: r2(c.gy)})),
    csh: {
      team: world.crownstoneHolderTeam,
      fid: world.crownstoneHolderFactionId,
      cd: r2(world.crownstoneCountdown),
    },
    mh: {
      team: world.monumentHolderTeam,
      fid: world.monumentHolderFactionId,
      cd: r2(world.monumentCountdown),
      bid: world.monumentBuildingId,
    },
    win: world.winningTeamKey,
    vr: world.victoryReason,
    f: world.factions.map((fac) => ({
      ...fac,
      resources: {
        wood: Math.floor(fac.resources.wood),
        food: Math.floor(fac.resources.food),
        gold: Math.floor(fac.resources.gold),
        stone: Math.floor(fac.resources.stone),
      },
      techs: {...fac.techs},
      researchingTechs: {...fac.researchingTechs},
      totalGathered: {...fac.totalGathered},
      erasReachedAt: {...fac.erasReachedAt},
    })),
    u: world.units.map((u) => ({
      id: u.id,
      t: u.type,
      f: u.faction,
      x: r2(u.gx),
      y: r2(u.gy),
      vx: r2(u.vx),
      vy: r2(u.vy),
      hp: Math.round(u.hp),
      mhp: Math.round(u.maxHp),
      fr: u.facingRight,
      fa: r2(u.facingAngle),
      fsm: u.fsmState,
      ct: u.carryType,
      ca: Math.round(u.carryAmount),
      pk: u.packed,
      pp: r2(u.packProgress),
      ipt: u.isPackingToggle,
      gi: u.garrisonedInId,
      gu: u.garrisonedUnitIds,
      cs: u.carryingCrownstoneId,
      st: u.stance,
      ot: u.order.type,
      d: u.dying,
      dt: r2(u.deathTimer),
      hf: r2(u.hitFlashTimer),
    })),
    b: world.buildings.map((b) => ({
      id: b.id,
      t: b.type,
      f: b.faction,
      tx: b.tx,
      ty: b.ty,
      sz: b.size,
      hp: Math.round(b.hp),
      mhp: Math.round(b.maxHp),
      bt: b.built,
      bp: r2(b.buildProgress),
      fl: b.foodLeft !== undefined ? Math.round(b.foodLeft) : undefined,
      ca: b.cropAge !== undefined ? r2(b.cropAge) : undefined,
      rx: r2(b.rallyGx),
      ry: r2(b.rallyGy),
      q: b.queue,
      gu: b.garrisonedUnitIds,
      cs: b.crownstoneIds,
      rh: b.rallyHornActive,
      ev: b.eraVisual,
      gl: b.gateLocked,
      go: b.gateOpenProgress !== undefined ? r2(b.gateOpenProgress) : undefined,
      hf: r2(b.hitFlashTimer),
    })),
    r: includeResources
      ? world.resources.map((res) => ({
          ...res,
          gx: r2(res.gx),
          gy: r2(res.gy),
          amount: Math.round(res.amount),
        }))
      : undefined,
    rd:
      !includeResources && resourceDelta && resourceDelta.changed.length > 0
        ? resourceDelta.changed
        : undefined,
    rr:
      !includeResources && resourceDelta && resourceDelta.removed.length > 0
        ? resourceDelta.removed
        : undefined,
    w: world.wildlife.map((wl) => ({
      id: wl.id,
      k: wl.kind,
      of: wl.ownerFaction,
      x: r2(wl.gx),
      y: r2(wl.gy),
      vx: r2(wl.vx),
      vy: r2(wl.vy),
      hp: Math.round(wl.hp),
      mhp: Math.round(wl.maxHp),
      fa: Math.round(wl.foodAmount),
      mf: Math.round(wl.maxFood),
      al: wl.alive,
      fr: wl.facingRight,
      fsm: wl.fsmState,
    })),
    p: world.projectiles.slice(0, 90).map((pr) => ({
      id: pr.id,
      f: pr.faction,
      k: pr.kind,
      x: r2(pr.gx),
      y: r2(pr.gy),
      sx: r2(pr.startGx),
      sy: r2(pr.startGy),
      tx: r2(pr.targetGx),
      ty: r2(pr.targetGy),
      p: r2(pr.progress),
      dur: r2(pr.duration),
      ah: r2(pr.arcHeight),
    })),
    fl: world.mapFlares,
    tm: world.teamMessages,
    st: world.felledStumps.slice(-80),
    cr: world.cheatRevealMap,
    cf: world.cheatClearFog,
    sb: world.cheatSwiftBuild,
  };
}

function fsmToAnimAction(fsm: UnitEntity['fsmState']): string {
  if (fsm === 'MOVE') return 'walk';
  if (fsm === 'ATTACK') return 'attack';
  if (fsm === 'DIE') return 'death';
  return 'idle';
}

export function applyWorldSyncSnapshot(
  world: WorldState,
  snap: WorldSyncSnapshot,
): void {
  world.elapsedTime = snap.t;
  world.treatyRemaining = snap.tr;
  world.timeLimitRemaining = snap.tl;
  world.tradePrices = {...snap.tp};
  world.crownstones = snap.cs;
  world.crownstoneHolderTeam = snap.csh.team;
  world.crownstoneHolderFactionId = snap.csh.fid;
  world.crownstoneCountdown = snap.csh.cd;
  world.monumentHolderTeam = snap.mh.team;
  world.monumentHolderFactionId = snap.mh.fid;
  world.monumentCountdown = snap.mh.cd;
  world.monumentBuildingId = snap.mh.bid;
  world.winningTeamKey = snap.win;
  world.victoryReason = snap.vr;
  world.cheatRevealMap = snap.cr;
  world.cheatClearFog = snap.cf;
  world.cheatSwiftBuild = snap.sb;

  // Factions
  world.factions = snap.f.map((fac, idx) => ({
    ...fac,
    aiAmphibious: fac.aiAmphibious ?? createDefaultAmphibiousOp(idx),
  }));

  // Units (preserve local animation continuity + gentle interpolation)
  const prevUnits = new Map<string, UnitEntity>();
  for (const u of world.units) prevUnits.set(u.id, u);

  const nextUnits: UnitEntity[] = [];
  for (const cu of snap.u) {
    const existing = prevUnits.get(cu.id);
    if (existing) {
      const dist = Math.hypot(cu.x - existing.gx, cu.y - existing.gy);
      if (dist > 3.5) {
        existing.gx = cu.x;
        existing.gy = cu.y;
      } else {
        // Blend smoothly toward authoritative position
        existing.gx = existing.gx * 0.35 + cu.x * 0.65;
        existing.gy = existing.gy * 0.35 + cu.y * 0.65;
      }
      existing.type = cu.t;
      existing.faction = cu.f;
      existing.vx = cu.vx;
      existing.vy = cu.vy;
      existing.hp = cu.hp;
      existing.maxHp = cu.mhp;
      existing.facingRight = cu.fr;
      existing.facingAngle = cu.fa;
      existing.visualAngle = cu.fa;
      existing.fsmState = cu.fsm;
      existing.measuredSpeed = Math.hypot(cu.vx, cu.vy);
      existing.carryType = cu.ct;
      existing.carryAmount = cu.ca;
      existing.packed = cu.pk;
      existing.packProgress = cu.pp;
      existing.isPackingToggle = cu.ipt;
      existing.garrisonedInId = cu.gi;
      existing.garrisonedUnitIds = cu.gu;
      existing.carryingCrownstoneId = cu.cs;
      existing.stance = cu.st;
      existing.order = {type: cu.ot};
      existing.dying = cu.d;
      existing.deathTimer = cu.dt;
      existing.hitFlashTimer = cu.hf;
      const desiredAction = fsmToAnimAction(cu.fsm);
      if (existing.animState.currentAction !== desiredAction) {
        existing.animState = {
          currentAction: desiredAction,
          currentFrame: 0,
          timer: 0,
        };
      }
      nextUnits.push(existing);
    } else {
      nextUnits.push({
        id: cu.id,
        type: cu.t,
        faction: cu.f,
        gx: cu.x,
        gy: cu.y,
        vx: cu.vx,
        vy: cu.vy,
        facingRight: cu.fr,
        facingAngle: cu.fa,
        visualAngle: cu.fa,
        bankAngle: 0,
        facingFlipCooldown: 0,
        hp: cu.hp,
        maxHp: cu.mhp,
        stance: cu.st,
        anchorGx: cu.x,
        anchorGy: cu.y,
        currentOrder: 'NONE',
        order: {type: cu.ot},
        orderQueue: [],
        moveOrderId: 0,
        arrivedOrderId: 0,
        moveGroupDestGx: cu.x,
        moveGroupDestGy: cu.y,
        moveGroupRadius: 2,
        path: [],
        repathTimer: 0,
        attackCooldown: 0,
        gatherTimer: 0,
        carryType: cu.ct,
        carryAmount: cu.ca,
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
        lastCheckGx: cu.x,
        lastCheckGy: cu.y,
        stuckCheckTimer: 0,
        stuckAnchorX: cu.x,
        stuckAnchorY: cu.y,
        ghostPassTimer: 0,
        approachBlockedTimer: 0,
        flankDir: 1,
        packed: cu.pk,
        packProgress: cu.pp,
        isPackingToggle: cu.ipt,
        garrisonedInId: cu.gi,
        garrisonedUnitIds: cu.gu,
        convertProgress: 0,
        convertingTargetId: null,
        carryingCrownstoneId: cu.cs,
        hitFlashTimer: cu.hf,
        dying: cu.d,
        deathTimer: cu.dt,
        fsmState: cu.fsm,
        stridePhase: 0,
        idlePhase: Math.random() * Math.PI * 2,
        workPhase: 0,
        measuredSpeed: Math.hypot(cu.vx, cu.vy),
        isSettled: true,
        settledTimer: 0.3,
        crowdBlockedTimer: 0,
        attackAnimTimer: 0,
        attackAnimDuration: UNIT_DEFS[cu.t]?.attackRate ?? 1.2,
        dustTimer: 0.2,
        animState: {
          currentAction: fsmToAnimAction(cu.fsm),
          currentFrame: 0,
          timer: 0,
        },
      });
    }
  }
  world.units = nextUnits;

  // Prune dead units from local selection cleanly
  const aliveUnitIds = new Set(
    nextUnits.filter((u) => !u.dying && !u.garrisonedInId).map((u) => u.id),
  );
  world.selectedUnitIds = world.selectedUnitIds.filter((id) =>
    aliveUnitIds.has(id),
  );

  // Buildings
  const prevBuildingCount = world.buildings.length;
  let buildingLayoutChanged = prevBuildingCount !== snap.b.length;
  const prevBuildings = new Map<string, BuildingEntity>();
  for (const b of world.buildings) prevBuildings.set(b.id, b);

  const nextBuildings: BuildingEntity[] = snap.b.map((cb) => {
    const prev = prevBuildings.get(cb.id);
    if (!prev || prev.gateLocked !== cb.gl || prev.built !== cb.bt) {
      buildingLayoutChanged = true;
    }
    return {
      id: cb.id,
      type: cb.t,
      faction: cb.f,
      tx: cb.tx,
      ty: cb.ty,
      size: cb.sz,
      hp: cb.hp,
      maxHp: cb.mhp,
      built: cb.bt,
      buildProgress: cb.bp,
      foodLeft: cb.fl,
      cropAge: cb.ca,
      rallyGx: cb.rx,
      rallyGy: cb.ry,
      queue: cb.q,
      garrisonedUnitIds: cb.gu,
      crownstoneIds: cb.cs,
      attackCooldown: 0,
      rallyHornActive: cb.rh,
      hitFlashTimer: cb.hf,
      eraVisual: cb.ev,
      gateLocked: cb.gl,
      gateOpenProgress: cb.go,
    };
  });
  world.buildings = nextBuildings;

  const aliveBldIds = new Set(nextBuildings.map((b) => b.id));
  world.selectedBuildingIds = world.selectedBuildingIds.filter((id) =>
    aliveBldIds.has(id),
  );
  if (world.selectedBuildingId && !aliveBldIds.has(world.selectedBuildingId)) {
    world.selectedBuildingId = world.selectedBuildingIds[0] ?? null;
  }

  // Resources (full sync at match start, tiny delta updates during gameplay!)
  if (snap.r) {
    const resCountChanged = world.resources.length !== snap.r.length;
    world.resources = snap.r;
    if (resCountChanged) buildingLayoutChanged = true;
  } else {
    if (snap.rr && snap.rr.length > 0) {
      const removedSet = new Set(snap.rr);
      const prevLen = world.resources.length;
      world.resources = world.resources.filter((res) => !removedSet.has(res.id));
      if (world.resources.length !== prevLen) buildingLayoutChanged = true;
    }
    if (snap.rd && snap.rd.length > 0) {
      const deltaMap = new Map<string, number>(snap.rd);
      for (let i = 0; i < world.resources.length; i++) {
        const amt = deltaMap.get(world.resources[i].id);
        if (amt !== undefined) world.resources[i].amount = amt;
      }
    }
  }

  // Wildlife
  const prevWildlife = new Map<string, WildlifeEntity>();
  for (const wl of world.wildlife) prevWildlife.set(wl.id, wl);
  world.wildlife = snap.w.map((cw) => {
    const ex = prevWildlife.get(cw.id);
    if (ex) {
      ex.ownerFaction = cw.of;
      ex.gx = ex.gx * 0.35 + cw.x * 0.65;
      ex.gy = ex.gy * 0.35 + cw.y * 0.65;
      ex.vx = cw.vx;
      ex.vy = cw.vy;
      ex.hp = cw.hp;
      ex.maxHp = cw.mhp;
      ex.foodAmount = cw.fa;
      ex.alive = cw.al;
      ex.facingRight = cw.fr;
      ex.fsmState = cw.fsm;
      return ex;
    }
    return {
      id: cw.id,
      kind: cw.k,
      ownerFaction: cw.of,
      gx: cw.x,
      gy: cw.y,
      vx: cw.vx,
      vy: cw.vy,
      targetGx: cw.x,
      targetGy: cw.y,
      facingRight: cw.fr,
      facingFlipCooldown: 0,
      hp: cw.hp,
      maxHp: cw.mhp,
      foodAmount: cw.fa,
      maxFood: cw.mf,
      alive: cw.al,
      wanderTimer: 2,
      fsmState: cw.fsm,
      stridePhase: 0,
      idlePhase: 0,
      measuredSpeed: Math.hypot(cw.vx, cw.vy),
      animState: {currentAction: cw.fsm === 'MOVE' ? 'walk' : 'idle', currentFrame: 0, timer: 0},
    };
  });

  // Projectiles
  world.projectiles = snap.p.map((cp) => ({
    id: cp.id,
    faction: cp.f,
    kind: cp.k,
    gx: cp.x,
    gy: cp.y,
    startGx: cp.sx,
    startGy: cp.sy,
    targetGx: cp.tx,
    targetGy: cp.ty,
    progress: cp.p,
    duration: cp.dur,
    arcHeight: cp.ah,
    damage: 0,
    damageType: 'pierce',
  }));

  world.mapFlares = snap.fl;
  world.teamMessages = snap.tm;
  world.felledStumps = snap.st;

  if (buildingLayoutChanged) {
    rebuildBlockedGrid(world);
    recalcPopulation(world);
    updateFogOfWar(world);
    world.fogUpdateTimer = 0.24;
  } else if (world.fogUpdateTimer <= 0) {
    updateFogOfWar(world);
    world.fogUpdateTimer = 0.24;
  }
  syncLocalPerspective(world);
}

export function interpolateClientWorld(world: WorldState, dt: number): void {
  const step = Math.min(0.05, dt);
  if (world.fogUpdateTimer > 0) {
    world.fogUpdateTimer = Math.max(0, world.fogUpdateTimer - step);
  }
  for (const u of world.units) {
    if (u.dying) {
      u.deathTimer = Math.max(0, u.deathTimer - step);
      continue;
    }
    if (u.garrisonedInId) continue;
    u.gx = Math.max(1, Math.min(world.mapWidth - 2, u.gx + u.vx * step));
    u.gy = Math.max(1, Math.min(world.mapHeight - 2, u.gy + u.vy * step));
    u.idlePhase += step * 2.2;
    if (u.fsmState === 'MOVE') u.stridePhase += step * 7.2;
    if (u.fsmState === 'WORK') u.workPhase += step * 6.0;
    if (u.hitFlashTimer > 0) u.hitFlashTimer = Math.max(0, u.hitFlashTimer - step);
  }
  for (const wl of world.wildlife) {
    if (!wl.alive) continue;
    wl.gx = Math.max(1, Math.min(world.mapWidth - 2, wl.gx + wl.vx * step));
    wl.gy = Math.max(1, Math.min(world.mapHeight - 2, wl.gy + wl.vy * step));
    wl.idlePhase += step * 2.0;
    if (wl.fsmState === 'MOVE') wl.stridePhase += step * 6.5;
  }
  for (const pr of world.projectiles) {
    if (pr.duration > 0) {
      pr.progress = Math.min(1, pr.progress + step / pr.duration);
      pr.gx = pr.startGx + (pr.targetGx - pr.startGx) * pr.progress;
      pr.gy = pr.startGy + (pr.targetGy - pr.startGy) * pr.progress;
    }
  }
  for (let i = world.commandMarkers.length - 1; i >= 0; i--) {
    world.commandMarkers[i].timer += step;
    if (world.commandMarkers[i].timer >= world.commandMarkers[i].maxTimer) {
      world.commandMarkers.splice(i, 1);
    }
  }
  for (let i = world.minimapPings.length - 1; i >= 0; i--) {
    world.minimapPings[i].timer += step;
    if (world.minimapPings[i].timer >= world.minimapPings[i].maxTimer) {
      world.minimapPings.splice(i, 1);
    }
  }
  if (world.lastAlertBanner) {
    world.lastAlertBanner.timer -= step;
    if (world.lastAlertBanner.timer <= 0) world.lastAlertBanner = null;
  }
}

// ============================================================================
// HOST-SIDE REMOTE COMMAND EXECUTION
// ============================================================================

export function executeMultiplayerCommand(
  world: WorldState,
  factionId: FactionId,
  cmd: MpCommand,
): void {
  const f = getFaction(world, factionId);
  if (!f || f.eliminated) return;

  switch (cmd.kind) {
    case 'smart':
      issueSmartCommand(world, cmd.unitIds, cmd.gx, cmd.gy, factionId, cmd.append, cmd.isTouch);
      break;
    case 'attackMove':
      issueAttackMoveCommand(world, cmd.unitIds, cmd.gx, cmd.gy, factionId, cmd.append);
      break;
    case 'patrol':
      issuePatrolCommand(world, cmd.unitIds, cmd.gx, cmd.gy, factionId, cmd.append);
      break;
    case 'garrison':
      issueGarrisonCommand(world, cmd.unitIds, cmd.gx, cmd.gy, cmd.append, factionId);
      break;
    case 'build':
      startBuildOrder(world, factionId, cmd.bType, cmd.tx, cmd.ty, cmd.builderIds, cmd.append, true);
      break;
    case 'wallLine':
      placeWallLineOrder(world, factionId, cmd.bType, cmd.tiles, cmd.builderIds, cmd.append);
      break;
    case 'queueUnit':
      queueUnitDistributed(world, cmd.buildingIds, cmd.unitType, factionId);
      break;
    case 'queueTech': {
      const b = world.buildings.find((x) => x.id === cmd.buildingId && x.faction === factionId);
      if (b) queueTech(world, b, cmd.techId);
      break;
    }
    case 'queueEra': {
      const b = world.buildings.find((x) => x.id === cmd.buildingId && x.faction === factionId);
      if (b) queueEraAdvance(world, b);
      break;
    }
    case 'setRally':
      for (const bid of cmd.buildingIds) {
        const b = world.buildings.find((x) => x.id === bid && x.faction === factionId);
        if (b) {
          b.rallyGx = Math.max(1, Math.min(world.mapWidth - 2, cmd.gx));
          b.rallyGy = Math.max(1, Math.min(world.mapHeight - 2, cmd.gy));
        }
      }
      break;
    case 'trade':
      tradeResource(world, factionId, cmd.res, cmd.mode);
      break;
    case 'rallyHorn': {
      const b = world.buildings.find((x) => x.id === cmd.buildingId && x.faction === factionId);
      if (b) triggerRallyHorn(world, b);
      break;
    }
    case 'ungarrisonBld': {
      const b = world.buildings.find((x) => x.id === cmd.buildingId && x.faction === factionId);
      if (b) ungarrisonBuilding(world, b);
      break;
    }
    case 'ungarrisonRam': {
      const u = world.units.find((x) => x.id === cmd.unitId && x.faction === factionId);
      if (u) ungarrisonRam(world, u);
      break;
    }
    case 'unloadTransport': {
      const u = world.units.find((x) => x.id === cmd.unitId && x.faction === factionId);
      if (u) unloadTransportNow(world, u);
      break;
    }
    case 'detonate':
      detonateSelectedPowderSkiffs(world, cmd.unitIds, factionId);
      break;
    case 'gateLock':
      toggleFortressGateLock(world, cmd.buildingIds, factionId);
      break;
    case 'stance': {
      const owned = cmd.unitIds.filter((id) =>
        world.units.some((u) => u.id === id && u.faction === factionId),
      );
      setUnitsStance(world, owned, cmd.stance);
      break;
    }
    case 'formation':
      setUnitsFormation(world, cmd.formation, cmd.unitIds, factionId);
      break;
    case 'packCatapult': {
      const owned = cmd.unitIds.filter((id) =>
        world.units.some((u) => u.id === id && u.faction === factionId),
      );
      toggleCatapultPack(world, owned);
      break;
    }
    case 'autoScout':
      toggleAutoScout(world, cmd.unitIds, factionId);
      break;
    case 'scuttle':
      scuttleSelected(world, cmd.unitIds, cmd.buildingIds, factionId);
      break;
    case 'flare':
      dropMapFlare(world, factionId, cmd.gx, cmd.gy);
      break;
    case 'spyNetwork':
      activateSpyNetwork(world, factionId);
      break;
    case 'allyCmd':
      if (cmd.action === 'defend') issueAllyDefendBase(world, factionId);
      else if (cmd.action === 'attack') issueAllyJointAttack(world, factionId);
      else if (cmd.action === 'trade') issueAllyStartTrade(world, factionId);
      else if (cmd.action === 'reqTribute' && cmd.res) requestAllyTribute(world, cmd.res, factionId);
      else if (cmd.action === 'sendTribute' && cmd.res) sendAllyTribute(world, cmd.res, factionId);
      break;
    case 'cheat':
      executeCheatCommand(world, cmd.rawCmd, factionId);
      break;
    case 'toggleFullMapReveal':
      if (world.settings.allowCheats) {
        toggleFullMapReveal(world);
      }
      break;
    case 'resign':
      resignPlayerMatch(world, factionId);
      addTeamMessage(world, factionId, `${f.name} has resigned from the battle.`);
      break;
  }
}

// ============================================================================
// WEBRTC PEERJS MULTIPLAYER SESSION MANAGER
// ============================================================================

export interface MpCallbacks {
  onStatusChange: (
    role: MpRole,
    status: MpConnectionStatus,
    roomCode: string,
    peers: MpPeerInfo[],
    localSlotIndex: number,
    errorMsg: string | null,
  ) => void;
  onLobbySettingsReceived: (settings: MatchSettings) => void;
  onChatReceived: (chat: MpChatEntry[]) => void;
  onRemoteCommand: (factionId: FactionId, cmd: MpCommand) => void;
  onClientMatchStart: (
    settings: MatchSettings,
    seed: number,
    localFactionId: FactionId,
    terrainRle: number[],
    elevationRle: number[],
    snap: WorldSyncSnapshot,
  ) => void;
  onClientSnapshot: (snap: WorldSyncSnapshot) => void;
  onHostSettingsMutate: (mutator: (prev: MatchSettings) => MatchSettings) => void;
  onHostClientRejoined: (peerId: string) => void;
  onDisconnected: (reason: string) => void;
}

export class MultiplayerManager {
  public role: MpRole = 'offline';
  public status: MpConnectionStatus = 'idle';
  public roomCode = '';
  public roomTitle = '';
  public isPublic = true;
  public localName = 'Commander';
  public localSlotIndex = 0;
  public peers: MpPeerInfo[] = [];
  public chat: MpChatEntry[] = [];
  public errorMsg: string | null = null;
  public reconnectAttempt = 0;

  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private clientConns = new Map<string, DataConnection>();
  private pingTimer: number | null = null;
  private snapSeq = 0;
  private lastResAmounts = new Map<string, number>();
  private latestHostSettings: MatchSettings | null = null;
  private directory: LobbyDirectoryHost | null = null;
  private directoryHeartbeatTimer: number | null = null;
  private publishDebounceTimer: number | null = null;
  private matchActive = false;
  private inMatch = false;
  private leavingIntentionally = false;
  private reconnectTimer: number | null = null;
  private pidBySlot = new Map<number, string>();
  private createdAt = Date.now();
  private startedAt: number | undefined = undefined;
  private cb: MpCallbacks;

  constructor(callbacks: MpCallbacks) {
    this.cb = callbacks;
  }

  private emitStatus() {
    this.cb.onStatusChange(
      this.role,
      this.status,
      this.roomCode,
      [...this.peers],
      this.localSlotIndex,
      this.errorMsg,
    );
  }

  public async hostRoom(
    playerName: string,
    initialSettings: MatchSettings,
    opts?: {title?: string; isPublic?: boolean},
  ): Promise<void> {
    this.leave(false);
    this.leavingIntentionally = false;
    this.role = 'host';
    this.status = 'connecting';
    this.errorMsg = null;
    this.localName = playerName.trim().slice(0, 18) || 'Host';
    this.roomTitle =
      (opts?.title ?? `${this.localName}'s Realm`).trim().slice(0, 32) ||
      `${this.localName}'s Realm`;
    this.isPublic = opts?.isPublic ?? true;
    this.createdAt = Date.now();
    this.startedAt = undefined;
    this.matchActive = false;
    this.localSlotIndex = 0;
    this.roomCode = generateRoomCode();
    this.chat = [];
    this.pidBySlot.clear();
    this.pidBySlot.set(0, getLocalPlayerId());

    const hostSlots: LobbySlot[] = initialSettings.slots.map((s, idx) => ({
      ...s,
      id: idx,
      isHuman: idx === 0,
      isReady: idx === 0,
      playerName: idx === 0 ? this.localName : undefined,
      peerId: idx === 0 ? 'host' : undefined,
    }));
    this.latestHostSettings = {...initialSettings, slots: hostSlots};
    this.peers = [
      {
        peerId: 'host',
        name: this.localName,
        slotIndex: 0,
        connected: true,
        pingMs: 0,
      },
    ];
    this.emitStatus();

    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    const p = new Peer(peerId, {
      config: {iceServers: ICE_SERVERS},
      debug: 0,
    });
    this.peer = p;

    p.on('open', () => {
      this.status = 'hosting';
      this.errorMsg = null;
      this.cb.onHostSettingsMutate((prev) => {
        const nextSlots = prev.slots.map((s, idx) => ({
          ...s,
          id: idx,
          isHuman: idx === 0,
          isReady: idx === 0,
          playerName: idx === 0 ? this.localName : undefined,
          peerId: idx === 0 ? 'host' : undefined,
        }));
        const merged = {...prev, slots: nextSlots};
        this.latestHostSettings = merged;
        return merged;
      });
      this.pushSystemChat(
        `Room ${this.roomCode} opened. ${this.isPublic ? 'Listed in Lobby Browser & ' : ''}Share Code / Invite Link!`,
      );
      this.emitStatus();
      this.startPingLoop();
      if (this.isPublic) {
        this.directory = new LobbyDirectoryHost(this.roomCode);
        this.schedulePublish();
      }
      this.startDirectoryHeartbeat();
    });

    p.on('connection', (conn) => {
      this.handleIncomingClient(conn);
    });

    p.on('disconnected', () => {
      try {
        if (!this.leavingIntentionally && this.peer === p && !p.destroyed) {
          p.reconnect();
        }
      } catch {
        // Ignore PeerJS signaling reconnect errors
      }
    });

    p.on('error', (err) => {
      const msg = err?.message || String(err);
      this.status = 'error';
      this.errorMsg = `Network error: ${msg}`;
      this.emitStatus();
    });
  }

  public setRoomVisibility(isPublic: boolean) {
    if (this.role !== 'host') return;
    if (this.isPublic === isPublic) return;
    this.isPublic = isPublic;
    if (!isPublic) {
      this.directory?.close();
      this.directory = null;
      this.pushSystemChat('Room switched to Private (invite code only).');
    } else {
      if (!this.directory && this.roomCode) {
        this.directory = new LobbyDirectoryHost(this.roomCode);
      }
      this.publishListingNow();
      this.pushSystemChat('Room is now Public in the Lobby Browser.');
    }
    if (this.latestHostSettings) {
      this.broadcastLobbyState(this.latestHostSettings);
    }
    this.emitStatus();
  }

  private startDirectoryHeartbeat() {
    if (this.directoryHeartbeatTimer !== null) {
      window.clearInterval(this.directoryHeartbeatTimer);
    }
    this.directoryHeartbeatTimer = window.setInterval(() => {
      this.publishListingNow();
    }, 20000);
  }

  private schedulePublish() {
    if (this.role !== 'host' || !this.isPublic) return;
    if (this.publishDebounceTimer !== null) {
      window.clearTimeout(this.publishDebounceTimer);
    }
    this.publishDebounceTimer = window.setTimeout(() => {
      this.publishDebounceTimer = null;
      this.publishListingNow();
    }, 750);
  }

  private publishListingNow() {
    if (
      this.role !== 'host' ||
      !this.isPublic ||
      !this.directory ||
      !this.latestHostSettings ||
      !this.roomCode
    ) {
      return;
    }
    const listing = buildRoomListing(this.latestHostSettings, {
      code: this.roomCode,
      title: this.roomTitle,
      host: this.localName,
      matchActive: this.matchActive,
      createdAt: this.createdAt,
      startedAt: this.startedAt,
    });
    this.directory.publish(listing);
  }

  public async joinRoom(rawCode: string, playerName: string): Promise<void> {
    const cleanCode = sanitizeRoomCode(rawCode);
    if (cleanCode.length < 4) {
      this.status = 'error';
      this.errorMsg = 'Enter a valid 6-character Room Code.';
      this.emitStatus();
      return;
    }

    this.leave(false);
    this.leavingIntentionally = false;
    this.role = 'client';
    this.status = 'connecting';
    this.errorMsg = null;
    this.roomCode = cleanCode;
    this.roomTitle = '';
    this.localName = playerName.trim().slice(0, 18) || 'Commander';
    this.inMatch = false;
    this.reconnectAttempt = 0;
    this.peers = [];
    this.chat = [];
    this.emitStatus();

    this.connectToHost(cleanCode);
  }

  private destroyPeerOnly() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.hostConn) {
      const c = this.hostConn;
      this.hostConn = null;
      try {
        c.close();
      } catch {
        // Ignore close errors
      }
    }
    if (this.peer) {
      const oldPeer = this.peer;
      this.peer = null;
      try {
        oldPeer.destroy();
      } catch {
        // Ignore destroy errors
      }
    }
  }

  private connectToHost(cleanCode: string) {
    this.destroyPeerOnly();
    const p = new Peer({
      config: {iceServers: ICE_SERVERS},
      debug: 0,
    });
    this.peer = p;

    p.on('open', () => {
      if (this.peer !== p) return;
      const conn = p.connect(`${PEER_PREFIX}${cleanCode}`, {reliable: true});
      this.hostConn = conn;

      conn.on('open', () => {
        if (this.hostConn !== conn) return;
        this.errorMsg = null;
        this.sendToHost({
          type: 'hello',
          name: this.localName,
          pid: getLocalPlayerId(),
        });
        if (!this.inMatch) {
          this.status = 'connected';
          this.emitStatus();
        }
        this.startPingLoop();
      });

      conn.on('data', (raw) => {
        this.handleHostMessage(raw as MpWireMessage);
      });

      conn.on('close', () => {
        if (this.hostConn !== conn) return;
        if (this.role === 'client' && !this.leavingIntentionally) {
          if (this.inMatch) {
            this.beginReconnect();
          } else {
            this.leave(false);
            this.cb.onDisconnected('Disconnected from Host.');
          }
        }
      });

      conn.on('error', (err) => {
        if (this.hostConn !== conn) return;
        if (this.role === 'client' && this.inMatch && !this.leavingIntentionally) {
          this.beginReconnect();
          return;
        }
        this.status = 'error';
        this.errorMsg = `Connection error: ${err?.message || String(err)}`;
        this.emitStatus();
      });
    });

    p.on('disconnected', () => {
      try {
        if (!this.leavingIntentionally && this.peer === p && !p.destroyed) {
          p.reconnect();
        }
      } catch {
        // Ignore reconnect errors
      }
    });

    p.on('error', (err) => {
      if (this.peer !== p) return;
      if (this.role === 'client' && this.inMatch && !this.leavingIntentionally) {
        this.beginReconnect();
        return;
      }
      const msg = err?.message || String(err);
      this.status = 'error';
      this.errorMsg = msg.includes('Could not connect to peer')
        ? `Room "${cleanCode}" not found. Check the code and ensure Host is open.`
        : `Network error: ${msg}`;
      this.emitStatus();
    });
  }

  private beginReconnect() {
    if (this.leavingIntentionally || this.role !== 'client' || !this.inMatch) {
      return;
    }
    this.destroyPeerOnly();
    if (this.reconnectTimer !== null) {
      return;
    }
    if (this.reconnectAttempt >= 10) {
      clearLastRoom();
      this.leave(false);
      this.cb.onDisconnected('Lost connection to the Host — the battle may have ended.');
      return;
    }
    this.reconnectAttempt++;
    this.status = 'reconnecting';
    this.emitStatus();
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.role === 'client' && this.inMatch && !this.leavingIntentionally) {
        this.connectToHost(this.roomCode);
      }
    }, 3000);
  }

  public debugDropConnection() {
    this.leavingIntentionally = false;
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // Ignore debug close errors
      }
    }
  }

  private handleIncomingClient(conn: DataConnection) {
    conn.on('open', () => {
      this.clientConns.set(conn.peer, conn);
    });

    conn.on('data', (raw) => {
      const msg = raw as MpWireMessage;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'hello') {
        const cleanName = (msg.name || 'Player').trim().slice(0, 18) || 'Player';
        const cleanPid =
          typeof msg.pid === 'string' && msg.pid.trim().length >= 4
            ? msg.pid.trim().slice(0, 32)
            : conn.peer;
        this.assignPeerToSlot(conn.peer, cleanName, cleanPid);
        return;
      }

      if (msg.type === 'ping') {
        this.safeSend(conn, {type: 'pong', ts: msg.ts});
        return;
      }

      if (msg.type === 'pong') {
        const peerInfo = this.peers.find((x) => x.peerId === conn.peer);
        if (peerInfo) {
          peerInfo.pingMs = Math.max(1, Math.round((Date.now() - msg.ts) * 0.5));
          this.emitStatus();
        }
        return;
      }

      const peerInfo = this.peers.find((x) => x.peerId === conn.peer);
      if (!peerInfo) return;

      if (msg.type === 'slot_update') {
        this.cb.onHostSettingsMutate((prev) => {
          const idx = peerInfo.slotIndex;
          const slots = [...prev.slots];
          const cur = slots[idx];
          if (!cur) return prev;
          let nextSlots = slots;
          if (msg.color && msg.color !== cur.color) {
            const oldCol = cur.color;
            const swapIdx = nextSlots.findIndex((s, i) => i !== idx && s.color === msg.color);
            nextSlots = nextSlots.map((s, i) => {
              if (i === idx) return {...s, color: msg.color!};
              if (i === swapIdx) return {...s, color: oldCol};
              return s;
            });
          }
          nextSlots = nextSlots.map((s, i) =>
            i === idx
              ? {
                  ...s,
                  house: msg.house ?? s.house,
                  team: msg.team ?? s.team,
                  isReady: typeof msg.ready === 'boolean' ? msg.ready : s.isReady,
                  playerName: msg.name ? msg.name.slice(0, 18) : s.playerName,
                }
              : s,
          );
          if (msg.name) peerInfo.name = msg.name.slice(0, 18);
          const merged = {
            ...prev,
            slots: nextSlots,
            playerColor: nextSlots[0]?.color ?? prev.playerColor,
            aiColor: nextSlots[1]?.color ?? prev.aiColor,
          };
          this.latestHostSettings = merged;
          this.broadcastLobbyState(merged);
          return merged;
        });
        return;
      }

      if (msg.type === 'chat_send') {
        const text = (msg.text || '').trim().slice(0, 180);
        if (!text) return;
        const slot = this.latestHostSettings?.slots[peerInfo.slotIndex];
        const color = slot ? TEAM_COLOR_DEFS[slot.color].light : '#FDE68A';
        this.broadcastChatEntry({
          id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sender: peerInfo.name,
          color,
          text,
          ts: Date.now(),
        });
        return;
      }

      if (msg.type === 'cmd') {
        this.cb.onRemoteCommand(peerInfo.slotIndex, msg.cmd);
      }
    });

    conn.on('close', () => {
      this.handleClientDisconnect(conn.peer);
    });
  }

  private assignPeerToSlot(peerId: string, name: string, pid: string) {
    if (this.matchActive) {
      let rejoinIdx = -1;
      for (const [slotIdx, savedPid] of this.pidBySlot.entries()) {
        if (slotIdx > 0 && savedPid === pid) {
          rejoinIdx = slotIdx;
          break;
        }
      }
      if (rejoinIdx === -1) {
        const conn = this.clientConns.get(peerId);
        if (conn) {
          this.safeSend(conn, {
            type: 'room_closed',
            reason: 'This battle is already in progress.',
          });
          conn.close();
        }
        return;
      }

      this.peers = this.peers.filter(
        (p) => p.slotIndex !== rejoinIdx && p.peerId !== peerId,
      );
      this.peers.push({
        peerId,
        name,
        slotIndex: rejoinIdx,
        connected: true,
        pingMs: 25,
      });

      this.cb.onHostSettingsMutate((prev) => {
        const slots = prev.slots.map((s, idx) =>
          idx === rejoinIdx ? {...s, isHuman: true, playerName: name, peerId} : s,
        );
        const merged = {...prev, slots};
        this.latestHostSettings = merged;
        return merged;
      });
      this.pushSystemChat(`${name} rejoined the battle!`);
      this.emitStatus();
      this.schedulePublish();
      this.cb.onHostClientRejoined(peerId);
      return;
    }

    this.cb.onHostSettingsMutate((prev) => {
      const slots = [...prev.slots];
      let slotIdx = slots.findIndex((s, i) => i > 0 && !s.isHuman);
      if (slotIdx === -1) {
        if (slots.length < 6) {
          const usedColors = new Set(slots.map((s) => s.color));
          const nextColor =
            BANNER_COLOR_ORDER.find((c) => !usedColors.has(c)) ??
            BANNER_COLOR_ORDER[slots.length % BANNER_COLOR_ORDER.length];
          const usedHouses = new Set(slots.map((s) => s.house));
          const nextHouse =
            HOUSE_ORDER.find((h) => !usedHouses.has(h)) ??
            HOUSE_ORDER[slots.length % HOUSE_ORDER.length];
          const allFfa = slots.every((s) => s.team === 'FFA');
          const t1 = slots.filter((s) => s.team === 1).length;
          const t2 = slots.filter((s) => s.team === 2).length;
          const nextTeam: TeamId = allFfa ? 'FFA' : t1 <= t2 ? 1 : 2;
          slotIdx = slots.length;
          slots.push({
            id: slotIdx,
            isHuman: true,
            isReady: false,
            playerName: name,
            peerId,
            house: nextHouse,
            team: nextTeam,
            color: nextColor,
            difficulty: 'moderate',
          });
        } else {
          // Room full — notify and close
          const conn = this.clientConns.get(peerId);
          if (conn) {
            this.safeSend(conn, {type: 'room_closed', reason: 'Room is full (6/6 players).'});
            conn.close();
          }
          return prev;
        }
      } else {
        slots[slotIdx] = {
          ...slots[slotIdx],
          isHuman: true,
          isReady: false,
          playerName: name,
          peerId,
        };
      }

      this.pidBySlot.set(slotIdx, pid);
      this.peers = this.peers.filter((p) => p.peerId !== peerId);
      this.peers.push({
        peerId,
        name,
        slotIndex: slotIdx,
        connected: true,
        pingMs: 25,
      });

      const merged = {...prev, slots};
      this.latestHostSettings = merged;
      this.pushSystemChat(`${name} joined in Slot ${slotIdx + 1}!`);
      this.broadcastLobbyState(merged);
      this.emitStatus();
      this.schedulePublish();
      return merged;
    });
  }

  private handleClientDisconnect(peerId: string) {
    this.clientConns.delete(peerId);
    const departing = this.peers.find((p) => p.peerId === peerId);
    if (!departing) return;

    if (this.matchActive) {
      departing.connected = false;
      this.pushSystemChat(
        `${departing.name} lost connection — they can rejoin from the same tab.`,
      );
      this.emitStatus();
      this.schedulePublish();
      return;
    }

    this.pidBySlot.delete(departing.slotIndex);
    this.peers = this.peers.filter((p) => p.peerId !== peerId);

    this.cb.onHostSettingsMutate((prev) => {
      const slots = prev.slots.map((s, idx) =>
        idx === departing.slotIndex && s.peerId === peerId
          ? {
              ...s,
              isHuman: false,
              isReady: false,
              playerName: undefined,
              peerId: undefined,
            }
          : s,
      );
      const merged = {...prev, slots};
      this.latestHostSettings = merged;
      this.pushSystemChat(`${departing.name} left the room (Slot ${departing.slotIndex + 1} reverted to AI).`);
      this.broadcastLobbyState(merged);
      this.emitStatus();
      this.schedulePublish();
      return merged;
    });
  }

  private handleHostMessage(msg: MpWireMessage) {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ping') {
      this.sendToHost({type: 'pong', ts: msg.ts});
      return;
    }

    if (msg.type === 'pong') {
      const rtt = Math.max(1, Math.round((Date.now() - msg.ts) * 0.5));
      const me = this.peers.find((p) => p.slotIndex === this.localSlotIndex);
      if (me) me.pingMs = rtt;
      this.emitStatus();
      return;
    }

    if (msg.type === 'lobby_state') {
      this.roomCode = msg.roomCode;
      if (msg.roomTitle !== undefined) this.roomTitle = msg.roomTitle;
      if (typeof msg.isPublic === 'boolean') this.isPublic = msg.isPublic;
      this.peers = msg.peers;
      this.localSlotIndex = msg.yourSlotIndex;
      this.chat = msg.chat;
      this.cb.onLobbySettingsReceived(msg.settings);
      this.cb.onChatReceived([...this.chat]);
      this.emitStatus();
      return;
    }

    if (msg.type === 'chat') {
      this.chat = [...this.chat.slice(-49), msg.entry];
      this.cb.onChatReceived([...this.chat]);
      return;
    }

    if (msg.type === 'match_start') {
      this.inMatch = true;
      this.status = 'connected';
      this.reconnectAttempt = 0;
      if (this.reconnectTimer !== null) {
        window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      setLastRoom(this.roomCode);
      this.localSlotIndex = msg.localFactionId;
      if (msg.peers) this.peers = msg.peers;
      if (msg.roomTitle !== undefined) this.roomTitle = msg.roomTitle;
      if (typeof msg.isPublic === 'boolean') this.isPublic = msg.isPublic;
      this.emitStatus();
      this.cb.onClientMatchStart(
        msg.settings,
        msg.seed,
        msg.localFactionId,
        msg.terrainRle,
        msg.elevationRle,
        msg.snap,
      );
      return;
    }

    if (msg.type === 'world_snap') {
      this.cb.onClientSnapshot(msg.snap);
      return;
    }

    if (msg.type === 'room_closed') {
      const reason = msg.reason || 'Host closed the room.';
      clearLastRoom();
      this.leave(false);
      this.cb.onDisconnected(reason);
    }
  }

  public broadcastLobbyState(settings: MatchSettings) {
    if (this.role !== 'host') return;
    // Keep peer slot indices synchronized with slots array
    const syncedSlots = settings.slots.map((s, idx) => {
      if (idx === 0) {
        return {
          ...s,
          id: 0,
          isHuman: true,
          isReady: true,
          playerName: this.localName,
          peerId: 'host',
        };
      }
      const p = this.peers.find((x) => x.peerId === s.peerId);
      if (p) {
        p.slotIndex = idx;
        return {
          ...s,
          id: idx,
          isHuman: true,
          isReady: Boolean(s.isReady),
          playerName: p.name,
          peerId: p.peerId,
        };
      }
      return {
        ...s,
        id: idx,
        isHuman: false,
        isReady: false,
        playerName: undefined,
        peerId: undefined,
      };
    });
    const cleanSettings: MatchSettings = {...settings, slots: syncedSlots};
    this.latestHostSettings = cleanSettings;

    for (const [pid, conn] of this.clientConns.entries()) {
      const peerInfo = this.peers.find((x) => x.peerId === pid);
      if (!peerInfo) continue;
      this.safeSend(conn, {
        type: 'lobby_state',
        roomCode: this.roomCode,
        roomTitle: this.roomTitle,
        isPublic: this.isPublic,
        settings: cleanSettings,
        peers: this.peers,
        yourSlotIndex: peerInfo.slotIndex,
        chat: this.chat,
      });
    }
    this.schedulePublish();
  }

  public sendSlotUpdate(patch: {
    house?: HouseId;
    color?: TeamColorId;
    team?: TeamId;
    name?: string;
    ready?: boolean;
  }) {
    if (this.role !== 'client') return;
    this.sendToHost({type: 'slot_update', ...patch});
  }

  public sendChat(text: string, world?: WorldState | null) {
    const clean = text.trim().slice(0, 180);
    if (!clean) return;
    if (this.role === 'host') {
      const slot = this.latestHostSettings?.slots[0];
      const color = slot ? TEAM_COLOR_DEFS[slot.color].light : '#5EEAD4';
      this.broadcastChatEntry({
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: this.localName,
        color,
        text: clean,
        ts: Date.now(),
      });
      if (world) {
        addTeamMessage(world, 0, clean);
      }
    } else if (this.role === 'client') {
      this.sendToHost({type: 'chat_send', text: clean});
    }
  }

  private pushSystemChat(text: string) {
    this.broadcastChatEntry({
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: 'Royal Herald',
      color: '#FDE047',
      text,
      ts: Date.now(),
    });
  }

  private broadcastChatEntry(entry: MpChatEntry) {
    this.chat = [...this.chat.slice(-49), entry];
    this.cb.onChatReceived([...this.chat]);
    for (const conn of this.clientConns.values()) {
      this.safeSend(conn, {type: 'chat', entry});
    }
  }

  private resetResourceBaseline(world: WorldState) {
    this.lastResAmounts.clear();
    for (let i = 0; i < world.resources.length; i++) {
      const r = world.resources[i];
      this.lastResAmounts.set(r.id, Math.round(r.amount));
    }
  }

  public broadcastMatchStart(
    world: WorldState,
    settings: MatchSettings,
    gameSpeed: GameSpeedPreset,
    isSimPaused: boolean,
  ) {
    if (this.role !== 'host') return;
    this.matchActive = true;
    this.startedAt = Date.now();
    this.snapSeq = 1;
    this.resetResourceBaseline(world);
    const terrainRle = encodeUint8Rle(world.terrain);
    const elevationRle = encodeUint8Rle(world.elevation);
    const snap = buildWorldSyncSnapshot(world, this.snapSeq, gameSpeed, isSimPaused, true);

    for (const [pid, conn] of this.clientConns.entries()) {
      const peerInfo = this.peers.find((x) => x.peerId === pid && x.connected);
      if (!peerInfo) continue;
      this.safeSend(conn, {
        type: 'match_start',
        settings,
        seed: world.mapSeed,
        localFactionId: peerInfo.slotIndex,
        terrainRle,
        elevationRle,
        snap,
        peers: this.peers,
        roomTitle: this.roomTitle,
        isPublic: this.isPublic,
      });
    }
    this.schedulePublish();
  }

  public sendMatchStartTo(
    peerId: string,
    world: WorldState,
    settings: MatchSettings,
    gameSpeed: GameSpeedPreset,
    isSimPaused: boolean,
  ) {
    if (this.role !== 'host') return;
    const conn = this.clientConns.get(peerId);
    const peerInfo = this.peers.find((x) => x.peerId === peerId);
    if (!conn || !peerInfo) return;
    this.resetResourceBaseline(world);
    const terrainRle = encodeUint8Rle(world.terrain);
    const elevationRle = encodeUint8Rle(world.elevation);
    const snap = buildWorldSyncSnapshot(
      world,
      ++this.snapSeq,
      gameSpeed,
      isSimPaused,
      true,
    );
    this.safeSend(conn, {
      type: 'match_start',
      settings,
      seed: world.mapSeed,
      localFactionId: peerInfo.slotIndex,
      terrainRle,
      elevationRle,
      snap,
      peers: this.peers,
      roomTitle: this.roomTitle,
      isPublic: this.isPublic,
    });
  }

  public broadcastWorldSnapshot(
    world: WorldState,
    gameSpeed: GameSpeedPreset,
    isSimPaused: boolean,
    includeResources: boolean,
  ) {
    if (this.role !== 'host' || this.clientConns.size === 0) return;
    this.snapSeq++;
    let delta: {changed: Array<[string, number]>; removed: string[]} | undefined;
    if (!includeResources) {
      const changed: Array<[string, number]> = [];
      const seen = new Set<string>();
      for (let i = 0; i < world.resources.length; i++) {
        const r = world.resources[i];
        const amt = Math.round(r.amount);
        seen.add(r.id);
        const prev = this.lastResAmounts.get(r.id);
        if (prev !== amt) {
          changed.push([r.id, amt]);
          this.lastResAmounts.set(r.id, amt);
        }
      }
      const removed: string[] = [];
      for (const id of this.lastResAmounts.keys()) {
        if (!seen.has(id)) {
          removed.push(id);
          this.lastResAmounts.delete(id);
        }
      }
      if (changed.length > 0 || removed.length > 0) {
        delta = {changed, removed};
      }
    }
    const snap = buildWorldSyncSnapshot(
      world,
      this.snapSeq,
      gameSpeed,
      isSimPaused,
      includeResources,
      delta,
    );
    for (const conn of this.clientConns.values()) {
      this.safeSend(conn, {type: 'world_snap', snap});
    }
  }

  public sendCommand(cmd: MpCommand) {
    if (this.role !== 'client') return;
    this.sendToHost({type: 'cmd', cmd});
  }

  public getRemotePeerCount(): number {
    return this.role === 'host'
      ? this.clientConns.size
      : Math.max(0, this.peers.length - 1);
  }

  public leave(notifyPeers = true) {
    this.leavingIntentionally = true;
    if (notifyPeers) {
      clearLastRoom();
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.publishDebounceTimer !== null) {
      window.clearTimeout(this.publishDebounceTimer);
      this.publishDebounceTimer = null;
    }
    if (this.directoryHeartbeatTimer !== null) {
      window.clearInterval(this.directoryHeartbeatTimer);
      this.directoryHeartbeatTimer = null;
    }
    if (this.directory) {
      this.directory.close();
      this.directory = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (notifyPeers && this.role === 'host') {
      for (const conn of this.clientConns.values()) {
        this.safeSend(conn, {type: 'room_closed', reason: 'Host ended the session.'});
      }
    }
    for (const conn of this.clientConns.values()) {
      try {
        conn.close();
      } catch {
        // Ignore close errors
      }
    }
    this.clientConns.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // Ignore close errors
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore destroy errors
      }
      this.peer = null;
    }
    this.role = 'offline';
    this.status = 'idle';
    this.roomCode = '';
    this.roomTitle = '';
    this.isPublic = true;
    this.localSlotIndex = 0;
    this.peers = [];
    this.errorMsg = null;
    this.matchActive = false;
    this.inMatch = false;
    this.reconnectAttempt = 0;
    this.startedAt = undefined;
    this.pidBySlot.clear();
    this.emitStatus();
  }

  private startPingLoop() {
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => {
      const now = Date.now();
      if (this.role === 'host') {
        for (const conn of this.clientConns.values()) {
          this.safeSend(conn, {type: 'ping', ts: now});
        }
      } else if (this.role === 'client') {
        this.sendToHost({type: 'ping', ts: now});
      }
    }, 2500);
  }

  private sendToHost(msg: MpWireMessage) {
    if (this.hostConn && this.hostConn.open) {
      this.safeSend(this.hostConn, msg);
    }
  }

  private safeSend(conn: DataConnection, msg: MpWireMessage) {
    try {
      if (conn.open) conn.send(msg);
    } catch {
      // Ignore transient WebRTC send errors
    }
  }
}

export function showLocalMpBanner(world: WorldState, text: string, color = '#5EEAD4') {
  addBanner(world, text, color);
}
