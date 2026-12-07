// Compact bytes for what goes through a realm: the match settings and the game's orders (MpCommand).
// Every player's browser decodes the same bytes into the same values, the issuing player's included, so a
// coordinate is rounded once (1/64 of a tile) and everyone applies the rounded value.
import {
  BANNER_COLOR_ORDER,
  BUILDING_DEFS,
  BuildingTypeId,
  DEFAULT_MATCH_SETTINGS,
  HOUSE_ORDER,
  LobbySlot,
  MatchSettings,
  TEAM_OPTIONS,
  TECH_DEFS,
  TechId,
  UNIT_DEFS,
  UnitTypeId,
} from '../constants';
import {FormationType, ResourceType, UnitStance, WallLineTile} from '../gameTypes';
import type {MpCommand} from '../multiplayer';

// ---------------------------------------------------------------- bytes
export class Writer {
  private buf = new Uint8Array(256);
  private n = 0;
  private room(k: number) {
    if (this.n + k <= this.buf.length) return;
    const next = new Uint8Array(Math.max(this.buf.length * 2, this.n + k));
    next.set(this.buf.subarray(0, this.n));
    this.buf = next;
  }
  u8(v: number) {
    this.room(1);
    this.buf[this.n++] = v & 255;
  }
  uv(v: number) {
    // unsigned varint
    let x = Math.max(0, Math.floor(v));
    do {
      let b = x % 128;
      x = Math.floor(x / 128);
      if (x > 0) b |= 128;
      this.u8(b);
    } while (x > 0);
  }
  sv(v: number) {
    const x = Math.round(v);
    this.uv(x >= 0 ? x * 2 : -x * 2 - 1);
  }
  /** a map coordinate, in 1/64 of a tile */
  co(v: number) {
    this.sv(v * 64);
  }
  bool(v: boolean | undefined) {
    this.u8(v ? 1 : 0);
  }
  str(s: string) {
    const b = new TextEncoder().encode(s);
    this.uv(b.length);
    this.room(b.length);
    this.buf.set(b, this.n);
    this.n += b.length;
  }
  bytes(): Uint8Array {
    return this.buf.slice(0, this.n);
  }
}

export class Reader {
  private o = 0;
  constructor(private b: Uint8Array) {}
  get done() {
    return this.o >= this.b.length;
  }
  u8(): number {
    if (this.o >= this.b.length) throw new Error('short order');
    return this.b[this.o++];
  }
  uv(): number {
    let x = 0;
    let mul = 1;
    for (let i = 0; i < 8; i++) {
      const b = this.u8();
      x += (b & 127) * mul;
      if (!(b & 128)) return x;
      mul *= 128;
    }
    throw new Error('bad varint');
  }
  sv(): number {
    const x = this.uv();
    return x % 2 === 0 ? x / 2 : -(x + 1) / 2;
  }
  co(): number {
    return this.sv() / 64;
  }
  bool(): boolean {
    return this.u8() !== 0;
  }
  str(): string {
    const n = this.uv();
    if (this.o + n > this.b.length) throw new Error('short order');
    const s = new TextDecoder().decode(this.b.subarray(this.o, this.o + n));
    this.o += n;
    return s;
  }
}

// ---------------------------------------------------------------- names <-> numbers
const UNIT_TYPES = Object.keys(UNIT_DEFS) as UnitTypeId[];
const BUILDING_TYPES = Object.keys(BUILDING_DEFS) as BuildingTypeId[];
const TECHS = Object.keys(TECH_DEFS) as TechId[];
const STANCES: UnitStance[] = ['aggressive', 'defensive', 'hold', 'noAttack'];
const FORMATIONS: FormationType[] = ['line', 'box', 'staggered', 'flank'];
const RESOURCES: ResourceType[] = ['wood', 'food', 'gold', 'stone'];
const TRADE_RES = ['wood', 'food', 'stone'] as const;
const ALLY_ACTIONS = ['defend', 'attack', 'trade', 'reqTribute', 'sendTribute'] as const;

function idx<T>(list: readonly T[], v: T): number {
  const i = list.indexOf(v);
  if (i < 0) throw new Error(`unknown value ${String(v)}`);
  return i;
}
function pick<T>(list: readonly T[], i: number): T {
  if (i < 0 || i >= list.length) throw new Error('bad index');
  return list[i];
}

// entity ids are "u_123" (units) and "b_45" (buildings): only the number travels
function ids(w: Writer, list: string[], prefix: 'u_' | 'b_') {
  const nums = list.filter((s) => s.startsWith(prefix)).map((s) => Number(s.slice(2))).filter((n) => Number.isInteger(n) && n >= 0);
  w.uv(nums.length);
  for (const n of nums) w.uv(n);
}
function readIds(r: Reader, prefix: 'u_' | 'b_'): string[] {
  const n = r.uv();
  if (n > 2000) throw new Error('too many ids');
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(prefix + r.uv());
  return out;
}

const KINDS: MpCommand['kind'][] = [
  'smart', 'attackMove', 'patrol', 'garrison', 'build', 'wallLine', 'queueUnit', 'queueTech', 'queueEra', 'setRally',
  'trade', 'rallyHorn', 'ungarrisonBld', 'ungarrisonRam', 'unloadTransport', 'detonate', 'gateLock', 'stance', 'formation',
  'packCatapult', 'autoScout', 'scuttle', 'flare', 'spyNetwork', 'allyCmd', 'cheat', 'toggleFullMapReveal', 'resign',
];

export function encodeOrder(cmd: MpCommand): Uint8Array {
  const w = new Writer();
  w.u8(idx(KINDS, cmd.kind));
  switch (cmd.kind) {
    case 'smart':
      ids(w, cmd.unitIds, 'u_');
      w.co(cmd.gx);
      w.co(cmd.gy);
      w.bool(cmd.append);
      w.bool(cmd.isTouch);
      break;
    case 'attackMove':
    case 'patrol':
      ids(w, cmd.unitIds, 'u_');
      w.co(cmd.gx);
      w.co(cmd.gy);
      w.bool(cmd.append);
      break;
    case 'garrison':
      ids(w, cmd.unitIds, 'u_');
      w.bool(cmd.gx !== undefined && cmd.gy !== undefined);
      if (cmd.gx !== undefined && cmd.gy !== undefined) {
        w.co(cmd.gx);
        w.co(cmd.gy);
      }
      w.bool(cmd.append);
      break;
    case 'build':
      w.uv(idx(BUILDING_TYPES, cmd.bType));
      w.sv(cmd.tx);
      w.sv(cmd.ty);
      ids(w, cmd.builderIds, 'u_');
      w.bool(cmd.append);
      break;
    case 'wallLine':
      w.uv(idx(BUILDING_TYPES, cmd.bType));
      w.uv(cmd.tiles.length);
      for (const t of cmd.tiles) {
        w.sv(t.tx);
        w.sv(t.ty);
        w.bool(t.valid);
      }
      ids(w, cmd.builderIds, 'u_');
      w.bool(cmd.append);
      break;
    case 'queueUnit':
      ids(w, cmd.buildingIds, 'b_');
      w.uv(idx(UNIT_TYPES, cmd.unitType));
      break;
    case 'queueTech':
      ids(w, [cmd.buildingId], 'b_');
      w.uv(idx(TECHS, cmd.techId));
      break;
    case 'queueEra':
    case 'rallyHorn':
    case 'ungarrisonBld':
      ids(w, [cmd.buildingId], 'b_');
      break;
    case 'setRally':
      ids(w, cmd.buildingIds, 'b_');
      w.co(cmd.gx);
      w.co(cmd.gy);
      break;
    case 'trade':
      w.u8(idx(TRADE_RES, cmd.res));
      w.u8(cmd.mode === 'buy' ? 0 : 1);
      break;
    case 'ungarrisonRam':
    case 'unloadTransport':
      ids(w, [cmd.unitId], 'u_');
      break;
    case 'detonate':
    case 'packCatapult':
    case 'autoScout':
      ids(w, cmd.unitIds, 'u_');
      break;
    case 'gateLock':
      ids(w, cmd.buildingIds, 'b_');
      break;
    case 'stance':
      ids(w, cmd.unitIds, 'u_');
      w.u8(idx(STANCES, cmd.stance));
      break;
    case 'formation':
      ids(w, cmd.unitIds, 'u_');
      w.u8(idx(FORMATIONS, cmd.formation));
      break;
    case 'scuttle':
      ids(w, cmd.unitIds, 'u_');
      ids(w, cmd.buildingIds, 'b_');
      break;
    case 'flare':
      w.co(cmd.gx);
      w.co(cmd.gy);
      break;
    case 'allyCmd':
      w.u8(idx(ALLY_ACTIONS, cmd.action));
      w.u8(cmd.res ? idx(RESOURCES, cmd.res) + 1 : 0);
      break;
    case 'cheat':
      w.str(cmd.rawCmd.slice(0, 80));
      break;
    case 'spyNetwork':
    case 'toggleFullMapReveal':
    case 'resign':
      break;
  }
  return w.bytes();
}

export function decodeOrder(bytes: Uint8Array): MpCommand {
  const r = new Reader(bytes);
  const kind = pick(KINDS, r.u8());
  let cmd: MpCommand;
  switch (kind) {
    case 'smart': {
      const unitIds = readIds(r, 'u_');
      cmd = {kind, unitIds, gx: r.co(), gy: r.co(), append: r.bool(), isTouch: r.bool()};
      break;
    }
    case 'attackMove':
    case 'patrol': {
      const unitIds = readIds(r, 'u_');
      cmd = {kind, unitIds, gx: r.co(), gy: r.co(), append: r.bool()};
      break;
    }
    case 'garrison': {
      const unitIds = readIds(r, 'u_');
      const at = r.bool();
      const gx = at ? r.co() : undefined;
      const gy = at ? r.co() : undefined;
      cmd = {kind, unitIds, gx, gy, append: r.bool()};
      break;
    }
    case 'build': {
      const bType = pick(BUILDING_TYPES, r.uv());
      const tx = r.sv();
      const ty = r.sv();
      cmd = {kind, bType, tx, ty, builderIds: readIds(r, 'u_'), append: r.bool()};
      break;
    }
    case 'wallLine': {
      const bType = pick(BUILDING_TYPES, r.uv());
      const n = r.uv();
      if (n > 400) throw new Error('too many tiles');
      const tiles: WallLineTile[] = [];
      for (let i = 0; i < n; i++) tiles.push({tx: r.sv(), ty: r.sv(), valid: r.bool()});
      cmd = {kind, bType, tiles, builderIds: readIds(r, 'u_'), append: r.bool()};
      break;
    }
    case 'queueUnit': {
      const buildingIds = readIds(r, 'b_');
      cmd = {kind, buildingIds, unitType: pick(UNIT_TYPES, r.uv())};
      break;
    }
    case 'queueTech': {
      const [buildingId] = readIds(r, 'b_');
      cmd = {kind, buildingId: buildingId ?? '', techId: pick(TECHS, r.uv())};
      break;
    }
    case 'queueEra':
    case 'rallyHorn':
    case 'ungarrisonBld': {
      const [buildingId] = readIds(r, 'b_');
      cmd = {kind, buildingId: buildingId ?? ''} as MpCommand;
      break;
    }
    case 'setRally': {
      const buildingIds = readIds(r, 'b_');
      cmd = {kind, buildingIds, gx: r.co(), gy: r.co()};
      break;
    }
    case 'trade':
      cmd = {kind, res: pick(TRADE_RES, r.u8()), mode: r.u8() === 0 ? 'buy' : 'sell'};
      break;
    case 'ungarrisonRam':
    case 'unloadTransport': {
      const [unitId] = readIds(r, 'u_');
      cmd = {kind, unitId: unitId ?? ''} as MpCommand;
      break;
    }
    case 'detonate':
    case 'packCatapult':
    case 'autoScout':
      cmd = {kind, unitIds: readIds(r, 'u_')} as MpCommand;
      break;
    case 'gateLock':
      cmd = {kind, buildingIds: readIds(r, 'b_')};
      break;
    case 'stance': {
      const unitIds = readIds(r, 'u_');
      cmd = {kind, unitIds, stance: pick(STANCES, r.u8())};
      break;
    }
    case 'formation': {
      const unitIds = readIds(r, 'u_');
      cmd = {kind, unitIds, formation: pick(FORMATIONS, r.u8())};
      break;
    }
    case 'scuttle': {
      const unitIds = readIds(r, 'u_');
      cmd = {kind, unitIds, buildingIds: readIds(r, 'b_')};
      break;
    }
    case 'flare':
      cmd = {kind, gx: r.co(), gy: r.co()};
      break;
    case 'allyCmd': {
      const action = pick(ALLY_ACTIONS, r.u8());
      const res = r.u8();
      cmd = {kind, action, res: res ? pick(RESOURCES, res - 1) : undefined};
      break;
    }
    case 'cheat':
      cmd = {kind, rawCmd: r.str()};
      break;
    default:
      cmd = {kind} as MpCommand;
  }
  if (!r.done) throw new Error('order too long');
  return cmd;
}

// ---------------------------------------------------------------- settings
// The lobby settings except the seats, as compact JSON with one-letter keys. `b` is the page's build, so players
// with different versions of the game (which would play different matches) are told to reload instead.
const SETTING_KEYS: Array<[string, keyof MatchSettings]> = [
  ['g', 'gameMode'], ['m', 'mapType'], ['z', 'mapSizePreset'], ['w', 'customMapWidth'], ['h', 'customMapHeight'],
  ['r', 'revealMode'], ['s', 'startingResources'], ['e', 'startingEra'], ['c', 'endingEraCap'], ['p', 'popCap'],
  ['v', 'gameSpeed'], ['k', 'victoryCondition'], ['l', 'timeLimitMinutes'], ['t', 'treatyMinutes'], ['a', 'allTechs'],
  ['u', 'turboMode'], ['x', 'lockTeams'], ['y', 'allowCheats'],
];

export function encodeSettings(s: MatchSettings, build: string): Uint8Array {
  const o: Record<string, unknown> = {b: build};
  for (const [k, key] of SETTING_KEYS) {
    const v = s[key];
    o[k] = typeof v === 'boolean' ? (v ? 1 : 0) : v;
  }
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  if (bytes.length > 256) throw new Error('settings too long');
  return bytes;
}

export function decodeSettings(bytes: Uint8Array): {settings: Partial<MatchSettings>; build: string} | null {
  try {
    const o = JSON.parse(new TextDecoder().decode(bytes));
    const settings: Partial<MatchSettings> = {};
    for (const [k, key] of SETTING_KEYS) {
      if (!(k in o)) continue;
      const def = DEFAULT_MATCH_SETTINGS[key];
      const v = o[k];
      (settings as Record<string, unknown>)[key] = typeof def === 'boolean' ? !!v : v;
    }
    return {settings, build: String(o.b ?? '')};
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- seats (5 bytes each: kind, difficulty, house, colour, team)
export const SLOT_OFF = 0;
export const SLOT_HUMAN = 1;
export const SLOT_AI = 2;
const DIFFS = ['easy', 'moderate', 'hard'] as const;

export function encodeSlots(slots: LobbySlot[]): Uint8Array {
  const out = new Uint8Array(30);
  slots.slice(0, 6).forEach((s, i) => {
    // every seat is open to players; one nobody takes is played by the AI at this difficulty
    out[i * 5] = SLOT_HUMAN;
    out[i * 5 + 1] = Math.max(0, DIFFS.indexOf(s.difficulty));
    out[i * 5 + 2] = Math.max(0, HOUSE_ORDER.indexOf(s.house));
    out[i * 5 + 3] = Math.max(0, BANNER_COLOR_ORDER.indexOf(s.color));
    out[i * 5 + 4] = Math.max(0, TEAM_OPTIONS.indexOf(s.team));
  });
  return out;
}

export interface SlotBytes {
  kind: number;
  difficulty: number;
  house: number;
  color: number;
  team: number;
}

export function slotToLobby(i: number, b: SlotBytes, isHuman: boolean, name?: string): LobbySlot {
  return {
    id: i,
    isHuman,
    playerName: name,
    house: HOUSE_ORDER[b.house] ?? HOUSE_ORDER[0],
    color: BANNER_COLOR_ORDER[b.color] ?? BANNER_COLOR_ORDER[i % BANNER_COLOR_ORDER.length],
    team: TEAM_OPTIONS[b.team] ?? 'FFA',
    difficulty: DIFFS[b.difficulty] ?? 'moderate',
  };
}

export const houseIndex = (h: LobbySlot['house']) => Math.max(0, HOUSE_ORDER.indexOf(h));
export const colorIndex = (c: LobbySlot['color']) => Math.max(0, BANNER_COLOR_ORDER.indexOf(c));
export const teamIndex = (t: LobbySlot['team']) => Math.max(0, TEAM_OPTIONS.indexOf(t));
