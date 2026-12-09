// Playing a shared match: every browser runs the same simulation, one 100 ms turn at a time, with the orders the
// realm stamped for that turn, in the realm's order. A turn is played only once the realm has sealed it (the realm's
// clock reached that turn minus one, so no order can still land in it) and this page holds every record up to the
// realm's order count at that moment. Nobody waits for anybody: a slow page just runs behind and catches up.
import {getFaction, getTeamKey, updateWorld} from '../gameEngine';
import {WorldState} from '../gameTypes';
import {executeMultiplayerCommand, MpCommand} from '../multiplayer';
import {decodeOrder} from './codec';
import {LogRec, PH, readRecords, REC, RealmView} from './realmClient';

export const STEPS_PER_TURN = 6;
export const TURN_SECONDS = 0.1;
export const HASH_EVERY = 50; // turns (5 s): each page posts a checksum of its match, which is also its sign of life

export interface LockstepEvents {
  onChat: (seat: number, text: string) => void;
  onLeft: (seat: number) => void;
  onDesync: (seat: number, turn: number) => void;
  onBehind: (fatal: string) => void;
  sendHash: (turn: number, hash: number) => void;
  /** the match is decided: the turn, the checksum then, and the winning seats (bit i = seat i) */
  onResult: (turn: number, hash: number, mask: number) => void;
}

/** The winners once the whole match is decided, the same on every screen (bit i = seat i), or 0 while it is not.
 *  Decided means: one side left standing, or a time limit, crownstone or monument victory. A match with cheats allowed
 *  never counts. (The game's own winner for a beaten player is only its view: with two or more sides still fighting,
 *  nobody has won yet, so that is not used here.) */
export function matchResult(w: WorldState): number {
  if (w.settings.allowCheats) return 0;
  let win: string | null = null;
  const reason = w.victoryReason;
  if (w.winningTeamKey && (reason === 'time_limit' || reason === 'crownstones' || reason === 'monument')) {
    win = w.winningTeamKey;
  } else {
    const standing = new Set(w.factions.filter((f) => !f.eliminated).map((f) => getTeamKey(w, f.id)));
    if (standing.size !== 1) return 0;
    win = [...standing][0];
  }
  let mask = 0;
  for (const f of w.factions) if (getTeamKey(w, f.id) === win) mask |= 1 << f.id;
  return mask;
}

function fnv(h: number, v: number): number {
  return Math.imul(h ^ (v | 0), 16777619) >>> 0;
}
/** a checksum of everything that decides the match (not what is only drawn) */
export function worldChecksum(w: WorldState): number {
  let h = 2166136261;
  h = fnv(h, w.nextEntityId);
  h = fnv(h, w.rngState);
  for (const u of w.units) {
    h = fnv(h, Number(u.id.slice(2)) || 0);
    h = fnv(h, Math.round(u.gx * 4096));
    h = fnv(h, Math.round(u.gy * 4096));
    h = fnv(h, Math.round(u.hp * 64));
    h = fnv(h, u.faction);
  }
  for (const b of w.buildings) {
    h = fnv(h, Number(b.id.slice(2)) || 0);
    h = fnv(h, Math.round(b.hp * 64));
    h = fnv(h, b.faction);
  }
  for (const f of w.factions) {
    h = fnv(h, Math.round(f.resources.food * 16));
    h = fnv(h, Math.round(f.resources.wood * 16));
    h = fnv(h, Math.round(f.resources.gold * 16));
    h = fnv(h, Math.round(f.resources.stone * 16));
    h = fnv(h, f.era);
  }
  return h;
}

interface TurnItem {
  seq: number;
  seat: number;
  kind: number;
  data: Uint8Array;
}

export class LockstepRunner {
  simTurn = 0;
  private stepInTurn = 0;
  private budget = 0;
  private recs = new Map<number, LogRec>();
  private knownSeq = 0;
  private fetching = false;
  private headers: Array<{turn: number; nextSeq: number}> = [];
  private latest: RealmView | null = null;
  private readyTurn = -1;
  private byTurn = new Map<number, TurnItem[]>();
  private myHashes = new Map<number, number>();
  private reported = new Set<string>();
  private stepDt: number;
  stopped = false;
  private resultSent = false;
  /** the last orders played (for the browser tests) */
  applied: string[] = [];

  constructor(
    private world: WorldState,
    private idx: number,
    gameSpeed: number,
    private mySeat: number,
    startSeq: number,
    private ev: LockstepEvents,
  ) {
    this.knownSeq = startSeq;
    this.stepDt = (TURN_SECONDS * gameSpeed) / STEPS_PER_TURN;
  }

  /** turns sealed but not yet played (how far this page is behind the realm) */
  get lag(): number {
    return Math.max(0, this.readyTurn + 1 - this.simTurn);
  }

  onView(v: RealmView) {
    if (this.stopped || v.phase !== PH.PLAYING && v.phase !== PH.ENDED) return;
    this.latest = v;
    if (v.phase === PH.PLAYING) {
      this.headers.push({turn: v.turn, nextSeq: v.nextSeq});
      if (this.headers.length > 200) this.headers.splice(0, this.headers.length - 200);
    }
    this.updateReady();
    if (v.nextSeq > this.knownSeq) void this.fetch();
    // other pages' checksums against ours
    v.seats.forEach((s, seat) => {
      if (seat === this.mySeat || !s.taken || !s.hashTurn) return;
      const mine = this.myHashes.get(s.hashTurn);
      const key = `${seat}:${s.hashTurn}`;
      if (mine !== undefined && mine !== s.hash >>> 0 && !this.reported.has(key)) {
        this.reported.add(key);
        this.ev.onDesync(seat, s.hashTurn);
      }
    });
  }

  private updateReady() {
    for (const h of this.headers) {
      if (h.nextSeq <= this.knownSeq && h.turn + 1 > this.readyTurn) this.readyTurn = h.turn + 1;
    }
    this.headers = this.headers.filter((h) => h.nextSeq > this.knownSeq);
  }

  private async fetch() {
    if (this.fetching || this.stopped) return;
    this.fetching = true;
    try {
      while (this.latest && this.latest.nextSeq > this.knownSeq && !this.stopped) {
        const target = this.latest.nextSeq;
        const got = await readRecords(this.idx, this.knownSeq, target, this.latest.slot);
        for (const r of got) this.recs.set(r.seq, r);
        this.assemble(this.knownSeq, target);
        this.knownSeq = target;
        this.updateReady();
      }
    } catch (e) {
      // the log is a ring of 64 records: a page that falls far behind cannot rebuild the match
      this.stopped = true;
      this.ev.onBehind(e instanceof Error ? e.message : String(e));
    } finally {
      this.fetching = false;
    }
  }

  private assemble(from: number, to: number) {
    for (let seq = from; seq < to; seq++) {
      const r = this.recs.get(seq);
      if (!r || r.part !== r.parts - 1) continue;
      const parts: LogRec[] = [];
      for (let k = r.parts - 1; k >= 0; k--) {
        const p = this.recs.get(seq - k);
        if (!p) return;
        parts.push(p);
      }
      const data = new Uint8Array(parts.reduce((n, p) => n + p.data.length, 0));
      let o = 0;
      for (const p of parts) {
        data.set(p.data, o);
        o += p.data.length;
      }
      for (const p of parts) this.recs.delete(p.seq);
      if (r.kind === REC.CHAT) {
        this.ev.onChat(r.seat, new TextDecoder().decode(data).slice(0, 200));
        continue;
      }
      const list = this.byTurn.get(r.turn) ?? [];
      list.push({seq: seq - (r.parts - 1), seat: r.seat, kind: r.kind, data});
      this.byTurn.set(r.turn, list);
    }
  }

  private applyTurn(turn: number) {
    const items = this.byTurn.get(turn);
    if (!items) return;
    this.byTurn.delete(turn);
    items.sort((a, b) => a.seq - b.seq);
    for (const it of items) {
      if (it.kind === REC.LEFT) {
        const f = getFaction(this.world, it.seat);
        if (f) f.isHuman = false;
        this.ev.onLeft(it.seat);
        continue;
      }
      if (it.kind !== REC.ORDER) continue;
      let cmd: MpCommand;
      try {
        cmd = decodeOrder(it.data);
      } catch {
        continue; // an order this version cannot read is skipped by everyone the same way
      }
      if (cmd.kind === 'cheat' && !this.world.settings.allowCheats) continue;
      this.applied.push(`${turn}:${it.seat}:${cmd.kind}`);
      if (this.applied.length > 20) this.applied.shift();
      executeMultiplayerCommand(this.world, it.seat, cmd);
    }
  }

  /** play as many turns as real time allows, faster when behind */
  frame(dtReal: number) {
    if (this.stopped || this.world.outcome !== 'playing') return;
    const lag = this.lag;
    const rate = lag > 6 ? 4 : lag > 3 ? 1.6 : lag < 1 ? 0.85 : 1;
    this.budget = Math.min(this.budget + (dtReal / (TURN_SECONDS / STEPS_PER_TURN)) * rate, STEPS_PER_TURN * 12);
    let ran = 0;
    while (this.budget >= 1 && ran < STEPS_PER_TURN * 12) {
      if (this.stepInTurn === 0) {
        if (this.simTurn > this.readyTurn) {
          this.budget = Math.min(this.budget, 1);
          break;
        }
        this.applyTurn(this.simTurn);
      }
      updateWorld(this.world, this.stepDt, false, 1);
      if (!this.resultSent) {
        const mask = matchResult(this.world);
        if (mask) {
          this.resultSent = true;
          this.ev.onResult(this.simTurn, worldChecksum(this.world), mask);
        }
      }
      this.budget -= 1;
      ran++;
      if (++this.stepInTurn === STEPS_PER_TURN) {
        this.stepInTurn = 0;
        const t = this.simTurn++;
        if (t > 0 && t % HASH_EVERY === 0) {
          const h = worldChecksum(this.world);
          this.myHashes.set(t, h);
          if (this.myHashes.size > 40) this.myHashes.delete(this.myHashes.keys().next().value as number);
          this.ev.sendHash(t, h);
        }
        if (this.world.outcome !== 'playing') break;
      }
    }
  }

  /** a hidden tab gets no animation frames: keep the match going from a timer */
  background(ms: number) {
    this.frame(ms / 1000);
  }
}
