// Online rooms on MagicBlock, behind the same calls the game's lobby already makes to its PeerJS manager
// (hostRoom, joinRoom, broadcastLobbyState, sendSlotUpdate, sendChat, sendCommand, leave). A room is a realm
// (programs/yugam). Nobody hosts the match: the "host" is only the player who opened the room and sets it up.
// When the match starts, every page builds the same world and plays it with LockstepRunner.
/* eslint-disable @typescript-eslint/no-explicit-any */
import {DEFAULT_MATCH_SETTINGS, LobbySlot, MatchSettings, TEAM_COLOR_DEFS} from '../constants';
import {WorldState} from '../gameTypes';
import {MpCallbacks, MpChatEntry, MpCommand, MpConnectionStatus, MpPeerInfo, MpRole, generateRoomCode} from '../multiplayer';
import {colorIndex, decodeSettings, encodeOrder, encodeSettings, encodeSlots, houseIndex, SLOT_HUMAN, slotToLobby, teamIndex} from './codec';
import {LockstepRunner} from './lockstep';
import {
  ChainError,
  CHAIN,
  ix,
  listRealms,
  newSessionKey,
  PH,
  profileWriter,
  readRecords,
  readRealm,
  REC,
  RealmFollower,
  realmOpenable,
  RealmView,
  seatActive,
  send,
} from './realmClient';
import {currentPlayer, needSignIn} from './signin';

export const BUILD_ID = typeof __SV_BUILD__ !== 'undefined' ? __SV_BUILD__ : 'dev';

export interface LockstepStart {
  settings: MatchSettings;
  seed: number;
  localSeat: number;
  view: RealmView;
}

export interface ChainCallbacks extends MpCallbacks {
  onLockstepStart: (s: LockstepStart) => void;
  onLockstepNotice: (text: string, color?: string) => void;
}

/** the match settings a realm describes, with its seats as the game's lobby slots */
export function settingsFromRealm(v: RealmView, base: MatchSettings = DEFAULT_MATCH_SETTINGS): MatchSettings | null {
  const dec = decodeSettings(v.settings);
  if (!dec) return null;
  const slots: LobbySlot[] = [];
  for (let i = 0; i < v.nseats; i++) {
    const sb = v.slots[i];
    const seat = v.seats[i];
    if (sb.kind === SLOT_HUMAN && seat.taken) {
      const s = slotToLobby(i, {...sb, house: seat.house, color: seat.color, team: seat.team}, true, seat.name);
      s.isReady = i === 0 || seat.ready;
      s.peerId = seat.smaran;
      slots.push(s);
    } else {
      // an AI seat, or a player seat nobody took (the AI plays it)
      const s = slotToLobby(i, sb, false);
      slots.push(s);
    }
  }
  return {...base, ...dec.settings, slots} as MatchSettings;
}

export class ChainManager {
  readonly lockstep = true;
  public role: MpRole = 'offline';
  public status: MpConnectionStatus = 'idle';
  public roomCode = '';
  public roomTitle = '';
  public isPublic = true;
  public localName = '';
  public localSlotIndex = 0;
  public peers: MpPeerInfo[] = [];
  public chat: MpChatEntry[] = [];
  public errorMsg: string | null = null;
  public reconnectAttempt = 0;

  private idx = -1;
  private epoch = 0;
  private session: any = null;
  private follower: RealmFollower | null = null;
  private view: RealmView | null = null;
  private runner: LockstepRunner | null = null;
  private started = false;
  private chatSeq = 0;
  private chatFetching = false;
  private configureTimer: number | undefined;
  private lastConfig = '';
  private lastSettings: MatchSettings | null = null;
  private lastSeatSent = '';
  private lastTurnAt = 0;
  private lastTurn = -1;
  private scheduled = false;
  scheduleError = '';

  constructor(private cb: ChainCallbacks) {}

  get inRoom() {
    return this.idx >= 0;
  }
  get currentView() {
    return this.view;
  }
  get matchRunner() {
    return this.runner;
  }

  private emitStatus() {
    this.cb.onStatusChange(this.role, this.status, this.roomCode, [...this.peers], this.localSlotIndex, this.errorMsg);
  }
  private fail(msg: string) {
    this.status = 'error';
    this.errorMsg = msg;
    this.emitStatus();
  }
  private systemChat(text: string) {
    this.pushChat({id: `sys_${Date.now()}_${this.chat.length}`, sender: 'Royal Herald', color: '#FDE047', text, ts: Date.now()});
  }
  private pushChat(e: MpChatEntry) {
    this.chat = [...this.chat.slice(-49), e];
    this.cb.onChatReceived([...this.chat]);
  }

  // ---------------------------------------------------------------- rooms
  public async hostRoom(_playerName: string, settings: MatchSettings, opts?: {title?: string; isPublic?: boolean}): Promise<void> {
    if (!(await needSignIn())) return;
    const me = currentPlayer()!;
    this.leave(false);
    this.role = 'host';
    this.status = 'connecting';
    this.errorMsg = null;
    this.localName = me.name.slice(0, 15);
    this.roomTitle = (opts?.title ?? `${this.localName}'s Realm`).trim().slice(0, 31) || `${this.localName}'s Realm`;
    this.isPublic = opts?.isPublic ?? true;
    this.localSlotIndex = 0;
    this.chat = [];
    this.emitStatus();
    try {
      const {slot, realms} = await listRealms();
      const free = realms.find((r) => realmOpenable(r, slot));
      if (!free) throw new ChainError('All 8 rooms are in use right now. Try again in a few minutes.');
      this.session = newSessionKey();
      this.roomCode = generateRoomCode();
      const slots = settings.slots.slice(0, 6);
      await send(
        me.keypair,
        free.idx,
        ix.open(free.idx, this.roomCode, this.isPublic, slots.length, encodeSlots(slots), this.session.publicKey.toBytes(), this.localName, this.roomTitle, encodeSettings(settings, BUILD_ID)),
      );
      const v = await readRealm(free.idx);
      if (!v || v.code !== this.roomCode) throw new ChainError('Someone opened that room at the same moment. Try again.');
      this.idx = free.idx;
      this.epoch = v.epoch;
      this.lastConfig = this.configKey(settings);
      this.lastSettings = settings;
      this.chatSeq = 0;
      this.status = 'hosting';
      this.follow();
      this.onView(v);
      void this.ensureProfile();
      this.systemChat(`Room ${this.roomCode} is open. ${this.isPublic ? 'It is listed for everyone; you' : 'You'} can also share the code.`);
    } catch (e) {
      this.role = 'offline';
      this.fail((e as Error).message);
    }
  }

  public async joinRoom(code: string, _playerName?: string): Promise<void> {
    const clean = (code || '').trim().toUpperCase();
    if (!clean) return;
    if (!(await needSignIn())) return;
    const me = currentPlayer()!;
    this.leave(false);
    this.role = 'client';
    this.status = 'connecting';
    this.errorMsg = null;
    this.localName = me.name.slice(0, 15);
    this.chat = [];
    this.emitStatus();
    try {
      const {slot, realms} = await listRealms();
      const r = realms.find((x) => x.code === clean && x.phase !== PH.FREE && x.phase !== PH.ENDED);
      if (!r) throw new ChainError(`No open room with the code ${clean}.`);
      if (r.phase !== PH.LOBBY) throw new ChainError('That match has already started.');
      const dec = decodeSettings(r.settings);
      if (dec && dec.build !== BUILD_ID) throw new ChainError('That room runs a different version of the game. Reload this page and try again.');
      const mine = me.keypair.publicKey.toBase58();
      let seat = r.seats.findIndex((s, i) => i > 0 && s.taken && s.smaran === mine);
      if (seat < 0) seat = r.slots.findIndex((sb, i) => i > 0 && i < r.nseats && sb.kind === SLOT_HUMAN && !seatActive(r, i, slot));
      if (seat < 0) throw new ChainError('That room is full.');
      this.session = newSessionKey();
      await send(me.keypair, r.idx, ix.join(r.idx, r.epoch, seat, this.session.publicKey.toBytes(), this.localName));
      this.idx = r.idx;
      this.epoch = r.epoch;
      this.roomCode = r.code;
      this.roomTitle = r.title;
      this.isPublic = r.isPublic;
      this.localSlotIndex = seat;
      this.chatSeq = 0;
      this.status = 'connected';
      this.follow();
      const v = await readRealm(r.idx);
      if (v) this.onView(v);
      void this.ensureProfile();
    } catch (e) {
      this.role = 'offline';
      this.fail((e as Error).message);
    }
  }

  private follow() {
    this.follower?.close();
    this.follower = new RealmFollower(this.idx, (v) => this.onView(v));
  }

  private onView(v: RealmView) {
    if (v.idx !== this.idx) return;
    if (v.epoch !== this.epoch || v.phase === PH.FREE) {
      if (this.role !== 'offline') this.closedByRoom(this.role === 'host' ? 'The room was closed.' : 'The host closed the room.');
      return;
    }
    const prev = this.view;
    this.view = v;
    const me = currentPlayer();
    const mine = me?.keypair.publicKey.toBase58();
    const seat = v.seats[this.localSlotIndex];
    if (!seat?.taken || seat.smaran !== mine) {
      this.closedByRoom('You are no longer in that room.');
      return;
    }
    this.roomTitle = v.title;
    this.isPublic = v.isPublic;
    this.peers = v.seats
      .map((s, i) => ({s, i}))
      .filter(({s, i}) => s.taken && i < v.nseats)
      .map(({s, i}) => ({peerId: s.smaran, name: s.name, slotIndex: i, connected: !s.left, pingMs: 0}));
    if (v.phase === PH.LOBBY) {
      const settings = settingsFromRealm(v);
      if (settings) {
        if (this.role === 'host') {
          // the host's own edits win; the realm only says who sits where and what they chose
          this.cb.onHostSettingsMutate((cur) => ({
            ...cur,
            slots: cur.slots.map((s, i) => {
              const r = settings.slots[i];
              if (i > 0 && r?.isHuman) return {...s, ...r};
              return {...s, id: i, isHuman: i === 0, isReady: i === 0, playerName: i === 0 ? this.localName : undefined, peerId: i === 0 ? 'host' : undefined};
            }),
          }));
        } else {
          this.cb.onLobbySettingsReceived(settings);
        }
      }
    }
    if (!prev || prev.seats.some((s, i) => s.taken !== v.seats[i].taken || s.name !== v.seats[i].name || s.ready !== v.seats[i].ready)) this.emitStatus();
    if (v.nextSeq > this.chatSeq && !this.runner) void this.fetchLobbyChat();
    // the match starts for everyone at once
    if (v.phase === PH.PLAYING && !this.started) {
      this.started = true;
      const settings = settingsFromRealm(v);
      if (!settings) {
        this.fail('This room\'s settings could not be read.');
        return;
      }
      this.status = this.role === 'host' ? 'hosting' : 'connected';
      this.cb.onLockstepStart({settings, seed: (v.seed % 90000) + 100, localSeat: this.localSlotIndex, view: v});
    }
    if (this.runner) {
      this.runner.onView(v);
      this.keepClock(v);
      this.flushHeld(v);
      if (v.recorded && !this.recordedShown) {
        this.recordedShown = true;
        this.cb.onLockstepNotice('The result is saved to everyone\'s profile.', '#E8C87A');
      }
    }
  }

  private closedByRoom(reason: string) {
    const wasInMatch = !!this.runner;
    this.shutdown();
    this.cb.onDisconnected(wasInMatch ? reason : reason);
  }

  /** chat in the lobby (in a match the runner reads the log) */
  private async fetchLobbyChat() {
    if (this.chatFetching || !this.view) return;
    this.chatFetching = true;
    try {
      const v = this.view;
      const from = Math.max(this.chatSeq, v.nextSeq - 64);
      const recs = await readRecords(this.idx, from, v.nextSeq, v.slot);
      for (const r of recs) if (r.kind === REC.CHAT) this.deliverChat(r.seat, new TextDecoder().decode(r.data));
      this.chatSeq = v.nextSeq;
    } catch {
      /* the next update tries again */
    } finally {
      this.chatFetching = false;
    }
  }
  private deliverChat(seat: number, text: string) {
    const v = this.view;
    const s = v?.seats[seat];
    const colorId = settingsFromRealm(v!)?.slots[seat]?.color ?? 'teal';
    this.pushChat({id: `c_${Date.now()}_${this.chat.length}`, sender: s?.name || `Player ${seat + 1}`, color: TEAM_COLOR_DEFS[colorId]?.light ?? '#5EEAD4', text, ts: Date.now()});
  }

  // ---------------------------------------------------------------- lobby edits
  private configKey(s: MatchSettings) {
    const slots = s.slots.map((x) => x.difficulty + x.house + x.color + x.team).join('|');
    return JSON.stringify([this.roomTitle, this.isPublic, slots, new TextDecoder().decode(encodeSettings(s, BUILD_ID))]);
  }

  /** the host changed the lobby: send it to the realm (a moment later, so a burst of clicks is one transaction) */
  public broadcastLobbyState(settings: MatchSettings) {
    if (this.role !== 'host' || !this.view || this.view.phase !== PH.LOBBY) return;
    this.lastSettings = settings;
    window.clearTimeout(this.configureTimer);
    this.configureTimer = window.setTimeout(() => void this.pushConfig(settings), 450);
  }
  private async pushConfig(settings: MatchSettings) {
    if (!this.session || this.idx < 0) return;
    const key = this.configKey(settings);
    try {
      if (key !== this.lastConfig) {
        const slots = settings.slots.slice(0, 6);
        await send(this.session, this.idx, ix.configure(this.idx, this.epoch, this.isPublic, slots.length, encodeSlots(slots), this.roomTitle, encodeSettings(settings, BUILD_ID)));
        this.lastConfig = key;
      }
      // the host's own house, colour and team are the seat's, like everyone else's
      const s0 = settings.slots[0];
      if (s0) await this.sendSeat({house: s0.house, color: s0.color, team: s0.team, ready: true});
    } catch (e) {
      this.cb.onLockstepNotice((e as Error).message, '#F87171');
    }
  }

  public setRoomVisibility(isPublic: boolean) {
    if (this.role !== 'host' || this.isPublic === isPublic) return;
    this.isPublic = isPublic;
    this.emitStatus();
    if (this.lastSettings) this.broadcastLobbyState(this.lastSettings);
  }

  private mySeatState() {
    const v = this.view;
    const seat = v?.seats[this.localSlotIndex];
    return seat;
  }

  public sendSlotUpdate(patch: {house?: LobbySlot['house']; color?: LobbySlot['color']; team?: LobbySlot['team']; name?: string; ready?: boolean}) {
    void this.sendSeat(patch);
  }
  private async sendSeat(patch: {house?: LobbySlot['house']; color?: LobbySlot['color']; team?: LobbySlot['team']; ready?: boolean}) {
    const seat = this.mySeatState();
    if (!seat || !this.session || !this.view || this.view.phase !== PH.LOBBY) return;
    const house = patch.house !== undefined ? houseIndex(patch.house) : seat.house;
    const color = patch.color !== undefined ? colorIndex(patch.color) : seat.color;
    const team = patch.team !== undefined ? teamIndex(patch.team) : seat.team;
    const ready = patch.ready !== undefined ? patch.ready : seat.ready;
    const key = [house, color, team, ready].join(',');
    if (key === this.lastSeatSent && seat.house === house && seat.color === color && seat.team === team && seat.ready === ready) return;
    this.lastSeatSent = key;
    try {
      await send(this.session, this.idx, ix.seat(this.idx, this.epoch, this.localSlotIndex, house, color, team, ready));
    } catch (e) {
      this.lastSeatSent = '';
      this.cb.onLockstepNotice((e as Error).message, '#F87171');
    }
  }

  /** everyone seated is ready: the host starts the match for all (the realm sets the seed and the start) */
  public async startMatch(settings: MatchSettings): Promise<void> {
    if (this.role !== 'host' || !this.session) return;
    window.clearTimeout(this.configureTimer);
    try {
      await this.pushConfig(settings);
      await send(this.session, this.idx, ix.start(this.idx, this.epoch));
      // MagicBlock runs Tick every 100 ms for this match (60,000 times: 100 minutes; after that the pages tick)
      send(this.session, this.idx, ix.schedule(this.idx, this.epoch, 60000), {crank: this.epoch})
        .then(() => (this.scheduled = true))
        .catch((e) => (this.scheduleError = String((e as Error)?.message ?? e)));
    } catch (e) {
      this.cb.onLockstepNotice((e as Error).message, '#F87171');
    }
  }

  public sendChat(text: string, _world?: WorldState | null) {
    const clean = text.trim().slice(0, 180);
    if (!clean || !this.session || this.idx < 0) return;
    send(this.session, this.idx, ix.order(this.idx, this.epoch, this.localSlotIndex, REC.CHAT, new TextEncoder().encode(clean)), {wait: false}).catch(() => {});
  }

  // ---------------------------------------------------------------- the match
  public attachWorld(world: WorldState, gameSpeed: number) {
    world.lockstep = true;
    this.runner = new LockstepRunner(world, this.idx, gameSpeed, this.localSlotIndex, this.chatSeq, {
      onChat: (seat, text) => this.deliverChat(seat, text),
      onLeft: (seat) => {
        const name = this.view?.seats[seat]?.name || `Player ${seat + 1}`;
        this.cb.onLockstepNotice(`${name} left. The AI leads their house now.`, '#FDE047');
      },
      onDesync: (seat) => {
        const name = this.view?.seats[seat]?.name || `Player ${seat + 1}`;
        this.cb.onLockstepNotice(`This match no longer matches ${name}'s. One of you may need to leave and start a new room.`, '#F87171');
      },
      onBehind: (msg) => this.cb.onLockstepNotice(`${msg}. Leave the match and join a new room.`, '#F87171'),
      onResult: (turn, hash, mask) => {
        this.reportPromise = this.sendReport(turn, hash, mask);
      },
      sendHash: (turn, hash) => {
        if (!this.session) return;
        send(this.session, this.idx, ix.hash(this.idx, this.epoch, this.localSlotIndex, turn, hash), {wait: false}).catch(() => {});
      },
    });
    if (this.view) this.runner.onView(this.view);
  }

  // ---------------------------------------------------------------- profiles and results
  private recordedShown = false;
  private reportPromise: Promise<void> | null = null;

  /** every player gets a Smaran profile (free) when they enter a room, so their results have somewhere to go */
  private async ensureProfile() {
    const SP = (globalThis as any).SmaranProfile;
    const me = currentPlayer();
    if (!SP || !me) return;
    try {
      await SP.ensure({name: me.name, keypair: () => me.keypair});
    } catch {
      // the match works without it; this player's results just have no profile to go to
    }
  }

  /** this screen saw the match decided: report it, with where every seated player's profile is */
  private async sendReport(turn: number, hash: number, mask: number) {
    const v = this.view;
    const session = this.session;
    const SP = (globalThis as any).SmaranProfile;
    if (!v || !session || this.idx < 0) return;
    const w = (globalThis as any).solanaWeb3;
    const groups: string[] = [];
    const loc = new Uint8Array(12);
    try {
      const all: Array<{owner: string; group: number; rec: number}> = SP ? await SP.readAll() : [];
      v.seats.forEach((seat, i) => {
        if (!seat.taken) return;
        const p = all.find((x) => x.owner === seat.smaran);
        if (!p) return;
        const g = SP.GROUPS[p.group] as string;
        let gi = groups.indexOf(g);
        if (gi < 0) {
          groups.push(g);
          gi = groups.length - 1;
        }
        loc[i * 2] = 4 + gi;
        loc[i * 2 + 1] = p.rec;
      });
    } catch {
      // without the profiles the report still counts for the match; nobody's profile changes
    }
    const extra = [
      {pubkey: new w.PublicKey(SP?.PROGRAM ?? CHAIN.profileProgram), isSigner: false, isWritable: false},
      {pubkey: profileWriter(), isSigner: false, isWritable: false},
      ...groups.map((g) => ({pubkey: new w.PublicKey(g), isSigner: false, isWritable: true})),
    ];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await send(session, this.idx, ix.report(this.idx, this.epoch, this.localSlotIndex, turn, hash, mask, loc), {extra});
        return;
      } catch (e) {
        if ((e as ChainError).code === 15) return; // already reported
        if (attempt === 1) this.cb.onLockstepNotice('The result could not be sent. It will not count.', '#F87171');
      }
    }
  }

  /** run the match for this frame (or for a hidden tab's timer). The match is paced by the real clock, not by the
   *  frame's (capped) time step, so a slow phone frame does not make the page fall behind the room. */
  private lastFrameAt = 0;
  public frame(_dt: number) {
    if (!this.runner) return;
    const now = performance.now();
    const real = this.lastFrameAt ? Math.min(0.5, (now - this.lastFrameAt) / 1000) : 0;
    this.lastFrameAt = now;
    this.runner.frame(real);
  }

  /** if the crank stops, any page moves the realm's clock on by sending Tick itself */
  private keepClock(v: RealmView) {
    if (v.turn !== this.lastTurn) {
      this.lastTurn = v.turn;
      this.lastTurnAt = performance.now();
    }
  }
  private lastTickSentAt = 0;
  public pulse() {
    const v = this.view;
    if (!this.runner || !v || v.phase !== PH.PLAYING || !this.session) return;
    // the clock stands still in the start countdown; after it, tick only if the crank has been quiet for 0.5 s,
    // and at most twice a second
    const now = performance.now();
    if (v.slot < v.startSlot || now - this.lastTurnAt < 500 || now - this.lastTickSentAt < 500) return;
    this.lastTickSentAt = now;
    send(this.session, this.idx, ix.tick(this.idx), {wait: false, noSigner: true}).catch(() => {});
  }

  /** orders given during the start countdown wait for the first turn (the room takes none before it) */
  private held: Uint8Array[] = [];
  public sendCommand(cmd: MpCommand) {
    if (!this.session || !this.runner || this.idx < 0) return;
    let payload: Uint8Array;
    try {
      payload = encodeOrder(cmd);
    } catch {
      return;
    }
    if (payload.length > 8 * 112) return;
    const v = this.view;
    if (v && v.slot < v.startSlot + 2) {
      this.held.push(payload);
      return;
    }
    this.sendOrder(payload);
  }
  private sendOrder(payload: Uint8Array) {
    send(this.session, this.idx, ix.order(this.idx, this.epoch, this.localSlotIndex, REC.ORDER, payload), {wait: false}).catch(() => {});
  }
  private flushHeld(v: RealmView) {
    if (!this.held.length || v.slot < v.startSlot + 2) return;
    const list = this.held;
    this.held = [];
    for (const p of list) this.sendOrder(p);
  }

  public getRemotePeerCount(): number {
    return Math.max(0, this.peers.length - 1);
  }

  private shutdown() {
    window.clearTimeout(this.configureTimer);
    this.follower?.close();
    this.follower = null;
    if (this.runner) this.runner.stopped = true;
    this.runner = null;
    this.view = null;
    this.idx = -1;
    this.started = false;
    this.scheduled = false;
    this.held = [];
    this.lastFrameAt = 0;
    this.role = 'offline';
    this.status = 'idle';
    this.roomCode = '';
    this.roomTitle = '';
    this.localSlotIndex = 0;
    this.peers = [];
    this.lastConfig = '';
    this.lastSeatSent = '';
    this.emitStatus();
  }

  public leave(notify = true) {
    if (notify && this.session && this.idx >= 0) {
      // a result report must reach the room before the leave does (a player who left cannot report)
      const [session, idx, epoch, seat, pending] = [this.session, this.idx, this.epoch, this.localSlotIndex, this.reportPromise];
      const go = () => send(session, idx, ix.leave(idx, epoch, seat), {wait: false}).catch(() => {});
      if (pending) void pending.finally(go);
      else go();
    }
    this.reportPromise = null;
    this.recordedShown = false;
    this.session = null;
    this.shutdown();
  }
}

