/* Online Freeflow: Smaran seats, MagicBlock rollup, MagicBlock VRF dice. Ported from the previous page's online code
 * without its page elements: the table screens read this module's state and call its actions.
 * Program 2i2REZWzDeAqKuJBEypH9fBtVZB6jmZbBRX7YH4fiETp on Solana Devnet, tables delegated to devnet-as.magicblock.app.
 * The player signs in with their Smaran name and password. Create, Join and Continue here are signed by the Smaran key
 * and name a session key made here; rolls and moves are then signed by that session key. The board only shows what
 * the chain says: a die appears when the VRF callback has applied it, never before. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import {legalOn} from './freeflow';

const G = globalThis as any;
export const TEAM = ['Red', 'Blue', 'Green', 'Yellow'];
const NT = 8, T_SEATS = 40, SEAT = 104, T_RING = 456, RING = 7, FINISH_HOLD = 20, ABANDON = 900;
export const LOBBY_WAIT = 30;
const ERR: Record<number, string> = {5: 'That is not possible right now.', 6: 'That seat is not yours.', 7: 'The board moved on. Try again.', 8: 'Your last roll is still being played.',
  14: 'That match has ended on this table.', 15: 'That move is not allowed.', 16: 'That token was moved (captured?) before your move arrived. Choose again.',
  17: 'The match is full.', 18: 'You already have a seat in this match.', 19: 'There is no die to play.', 20: 'At least two players are needed to start.',
  21: 'That table is busy. Try another.', 23: 'That die was replaced by a newer roll.', 24: 'Only your own sign-in can do that.',
  25: 'The 30 seconds are not over yet.', 26: 'This match is already on the leaderboard.', 27: 'The leaderboard could not be found.'};

export interface Seat { key: string; session: string; name: string; pieces: number[]; wait: number; pending: number; sixes: number; bonus: number; last: number;
  captures: number; seated: boolean; left: boolean; counted: boolean; seq: number; req: number; reqAt: number }
export interface Ev { n: number; k: number; seat: number; a: number; b: number; c: number; d: number; e: number; f: number }
export interface Table { idx: number; phase: 'free' | 'lobby' | 'playing' | 'finished'; winner: number | null; match: number; active: number; lobbyAt: number;
  count: number; seats: Seat[]; ev: Ev[]; slot?: number }
export interface BoardRow { key: string; name: string; wins: number; games: number; captures: number }
export interface Player { publicKey: string; name: string; signTransaction(tx: any): Promise<any>; signMessage(msg: Uint8Array): Uint8Array; disconnect(): void; onDisconnect(fn: (why: string) => void): void }
export type Effect = {kind: 'roll'; seat: number; value: number; note: '' | 'nomove' | 'forfeit'} | {kind: 'capture'; seat: number; victim: number}
  | {kind: 'home'; seat: number} | {kind: 'win'; seat: number} | {kind: 'start'} | {kind: 'join'; seat: number} | {kind: 'left'; seat: number};

const enc = new TextEncoder(), dec = new TextDecoder();
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n >>> 0, true); return b; };
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
const nameBytes = (n: string) => { let b = enc.encode(String(n)); while (b.length > 15) { n = n.slice(0, -1); b = enc.encode(n); } return cat(Uint8Array.of(b.length), b); };
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58(bytes: Uint8Array) { let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b); let out = ''; while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; } for (const b of bytes) { if (b) break; out = '1' + out; } return out; }

// everything that needs web3.js is made on first use (the Smaran script defines solanaWeb3)
let C: any = null;
function chain() {
  if (C) return C;
  const W = G.solanaWeb3;
  if (!W) throw new Error('Online play could not load. Check your connection and reload.');
  const CFG = (G.SMARAN_CONFIG && typeof G.SMARAN_CONFIG === 'object') ? G.SMARAN_CONFIG : {};
  const PROGRAM = new W.PublicKey(CFG.ludoProgram || '2i2REZWzDeAqKuJBEypH9fBtVZB6jmZbBRX7YH4fiETp');
  const VRF = new W.PublicKey(CFG.vrfProgram || 'Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz');
  const QUEUE = new W.PublicKey(CFG.vrfQueue || '5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc');
  const SLOT_HASHES = new W.PublicKey('SysvarS1otHashes111111111111111111111111111');
  const ER = (G.SabhaSol && G.SabhaSol.DEFAULT_ER) || CFG.erUrl || 'https://devnet-as.magicblock.app';
  const conn = new W.Connection(ER, {commitment: 'confirmed', wsEndpoint: CFG.erWsUrl || ER.replace(/^http/, 'ws')});
  const tableKey = (i: number) => W.PublicKey.findProgramAddressSync([enc.encode('lf-table'), Uint8Array.of(i)], PROGRAM)[0];
  const IDENTITY = W.PublicKey.findProgramAddressSync([enc.encode('identity')], PROGRAM)[0];
  const PROFILE_WRITER = W.PublicKey.findProgramAddressSync([enc.encode('profile-writer')], PROGRAM)[0];
  const k = (pubkey: any, isSigner: boolean, isWritable: boolean) => ({pubkey, isSigner, isWritable});
  const ix = (keys: any[], data: Uint8Array) => new W.TransactionInstruction({programId: PROGRAM, keys, data});
  const I = {
    create: (p: any, i: number, s: any, n: string) => ix([k(p, true, true), k(tableKey(i), false, true)], cat(Uint8Array.of(2, i), s.toBytes(), nameBytes(n))),
    join: (p: any, i: number, m: number, s: any, n: string) => ix([k(p, true, true), k(tableKey(i), false, true)], cat(Uint8Array.of(3, i), u32(m), s.toBytes(), nameBytes(n))),
    start: (p: any, i: number, m: number) => ix([k(p, true, true), k(tableKey(i), false, true)], cat(Uint8Array.of(4, i), u32(m))),
    roll: (p: any, i: number, m: number, seat: number, seq: number) => ix([k(p, true, true), k(tableKey(i), false, true), k(IDENTITY, false, false), k(VRF, false, false), k(QUEUE, false, true),
      k(W.SystemProgram.programId, false, false), k(SLOT_HASHES, false, false)], cat(Uint8Array.of(5, i), u32(m), Uint8Array.of(seat), u32(seq))),
    move: (p: any, i: number, m: number, seat: number, seq: number, token: number, from: number) => ix([k(p, true, true), k(tableKey(i), false, true)],
      cat(Uint8Array.of(6, i), u32(m), Uint8Array.of(seat), u32(seq), Uint8Array.of(token, from))),
    leave: (p: any, i: number, m: number, seat: number) => ix([k(p, true, true), k(tableKey(i), false, true)], cat(Uint8Array.of(7, i), u32(m), Uint8Array.of(seat))),
    record: (p: any, i: number, m: number) => ix([k(p, true, true), k(tableKey(i), false, true), k(tableKey(255), false, true)], cat(Uint8Array.of(10, i), u32(m))),
    // the finished match to the players' Smaran profiles; extra: [profile program, writer, groups and pages ...],
    // entries: [group account, page account, record, seat] (account indices in this instruction)
    profiles: (p: any, i: number, m: number, extra: any[], entries: number[][]) => ix([k(p, true, true), k(tableKey(i), false, true), ...extra],
      cat(Uint8Array.of(11, i), u32(m), Uint8Array.of(entries.length), ...entries.map(e => Uint8Array.of(...e)))),
    rebind: (p: any, i: number, m: number, seat: number, s: any) => ix([k(p, true, true), k(tableKey(i), false, true)], cat(Uint8Array.of(9, i), u32(m), Uint8Array.of(seat), s.toBytes())),
  };
  C = {W, PROGRAM, conn, tableKey, I, k, PROFILE_WRITER};
  return C;
}

function parse(d: Uint8Array, idx: number): Table | null {
  const W = chain().W, v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  if (d.length !== 512 || dec.decode(d.slice(0, 8)) !== 'LUDOFF01') return null;
  const seats = [0, 1, 2, 3].map(s => {
    const o = T_SEATS + s * SEAT;
    return {key: new W.PublicKey(d.slice(o, o + 32)).toBase58(), session: new W.PublicKey(d.slice(o + 32, o + 64)).toBase58(),
      name: dec.decode(d.slice(o + 65, o + 65 + Math.min(15, d[o + 64]))), pieces: [...d.slice(o + 80, o + 84)].map(x => (x === 255 ? -1 : x)),
      wait: d[o + 84], pending: d[o + 85], sixes: d[o + 86], bonus: d[o + 87], last: d[o + 88], captures: d[o + 89],
      seated: !!(d[o + 90] & 1), left: !!(d[o + 90] & 2), counted: !!(d[o + 90] & 4), seq: v.getUint32(o + 92, true), req: v.getUint32(o + 96, true), reqAt: v.getUint32(o + 100, true)};
  });
  const count = v.getUint32(32, true), ev: Ev[] = [];
  for (let n = Math.max(0, count - RING); n < count; n++) { const o = T_RING + (n % RING) * 8; ev.push({n, k: d[o], seat: d[o + 1], a: d[o + 2], b: d[o + 3], c: d[o + 4], d: d[o + 5], e: d[o + 6], f: d[o + 7]}); }
  return {idx, phase: (['free', 'lobby', 'playing', 'finished'] as const)[d[9]] || 'free', winner: d[11] === 255 ? null : d[11], match: v.getUint32(12, true),
    active: Number(v.getBigInt64(24, true)), lobbyAt: v.getUint32(36, true), count, seats, ev};
}
async function readAll(): Promise<(Table | null)[]> {
  const {conn, tableKey} = chain();
  const r = await conn.getMultipleAccountsInfo([...Array(NT).keys()].map(tableKey));
  return r.map((a: any, i: number) => (a ? parse(a.data, i) : null));
}
async function readOne(i: number): Promise<Table | null> {
  const {conn, tableKey} = chain();
  const r = await conn.getAccountInfoAndContext(tableKey(i));
  const t = r.value ? parse(r.value.data, i) : null;
  if (t) t.slot = r.context.slot;
  return t;
}
/** the leaderboard: one account on the same rollup, rows of key, name, wins, games, captures */
export async function readBoard(): Promise<{matches: number; rows: BoardRow[]} | null> {
  const {conn, tableKey, W} = chain();
  const a = await conn.getAccountInfo(tableKey(255));
  if (!a || dec.decode(a.data.slice(0, 8)) !== 'LFBOARD1') return null;
  const d = a.data, v = new DataView(d.buffer, d.byteOffset, d.byteLength), n = v.getUint16(8, true), rows: BoardRow[] = [];
  for (let r = 0; r < n; r++) { const o = 16 + r * 56; rows.push({key: new W.PublicKey(d.slice(o, o + 32)).toBase58(), name: dec.decode(d.slice(o + 33, o + 33 + Math.min(15, d[o + 32]))),
    wins: v.getUint16(o + 48, true), games: v.getUint16(o + 50, true), captures: v.getUint16(o + 52, true)}); }
  return {matches: v.getUint32(12, true), rows: rows.sort((a, b) => b.wins - a.wins || a.games - b.games || b.captures - a.captures)};
}

// ---------------------------------------------------------------- state
export interface OnlineState {
  player: Player | null; idx: number | null; match: number; seat: number | null; t: Table | null; busy: boolean; rollSeq: number | null;
  msg: string; bad: boolean; tables: (Table | null)[]; version: number;
}
const O: OnlineState & {session: any; seen: number; slot: number; sub: any; timer: any; clock: any} = {
  player: null, session: null, idx: null, match: 0, seat: null, t: null, seen: 0, slot: 0, sub: null, timer: null, clock: null, busy: false, rollSeq: null,
  msg: '', bad: false, tables: [], version: 0};
const subs = new Set<() => void>();
let effectFn: (e: Effect, t: Table) => void = () => {};
const changed = () => { O.version++; for (const f of subs) f(); };
const say = (text: string, bad = false) => { O.msg = text || ''; O.bad = bad; changed(); };
const STORE = 'ludo-freeflow-session';
function saveSession() { try { sessionStorage.setItem(STORE, JSON.stringify({idx: O.idx, match: O.match, sk: Array.from(O.session.secretKey)})); } catch { /* private mode */ } }
function dropSession() { try { sessionStorage.removeItem(STORE); } catch { /* ignore */ } }
function storedSession() { try { const j = JSON.parse(sessionStorage.getItem(STORE) || 'null'); return j && {...j, kp: chain().W.Keypair.fromSecretKey(Uint8Array.from(j.sk))}; } catch { return null; } }
const setQuery = (q: string) => { try { history.replaceState(null, '', location.pathname + (q || '')); } catch { /* file:// */ } };

// One transaction. With `smaran`, the player's Smaran key pays (0 SOL: the rollup charges nothing) and signs;
// otherwise the session key signs. Errors carry the program's code.
async function send(ixs: any[], {smaran = false} = {}) {
  const {W, conn} = chain();
  const tx = new W.Transaction().add(...ixs);
  tx.feePayer = smaran ? new W.PublicKey(O.player!.publicKey) : O.session.publicKey;
  tx.recentBlockhash = (await conn.getLatestBlockhash('confirmed')).blockhash;
  if (smaran) await O.player!.signTransaction(tx); else tx.sign(O.session);
  const raw = tx.serialize(), sig = b58(tx.signature);
  await conn.sendRawTransaction(raw, {skipPreflight: true}).catch(() => {});
  // a transaction can be dropped on the way (weak signal, a tab in the background): send the same one again every
  // 2 s while waiting (it can only land once), and give up after 12 s so the player can simply try again
  const end = Date.now() + 12000;
  let sentAt = Date.now();
  while (Date.now() < end) {
    const st = (await conn.getSignatureStatuses([sig]).catch(() => ({value: [null]}))).value[0];
    if (st) {
      if (st.err) { const c = st.err?.InstructionError?.[1]?.Custom; const e: any = new Error(ERR[c] || 'The rollup refused it (' + JSON.stringify(st.err) + ').'); e.code = c; e.sig = sig; throw e; }
      if (st.confirmationStatus) return sig;
    }
    if (Date.now() - sentAt > 2000) { sentAt = Date.now(); conn.sendRawTransaction(raw, {skipPreflight: true}).catch(() => {}); }
    await sleep(150);
  }
  throw new Error('That did not reach the rollup. Try again.');
}

function enterOnline(idx: number, match: number, seat: number | null) {
  const {conn, tableKey} = chain();
  Object.assign(O, {idx, match, seat, t: null, seen: -1, slot: 0, rollSeq: null});
  if (O.sub !== null) conn.removeAccountChangeListener(O.sub).catch(() => {});
  O.sub = conn.onAccountChange(tableKey(idx), (a: any, c: any) => { const t = parse(a.data, idx); if (t) { t.slot = c.slot; apply(t); } }, 'confirmed');
  clearInterval(O.timer);
  O.timer = setInterval(() => readOne(idx).then(t => t && apply(t)).catch(() => {}), 1500);
  clearInterval(O.clock);
  O.clock = setInterval(() => { if (O.t && O.t.phase === 'lobby') { tick(); changed(); } }, 1000);
  changed();
  readOne(idx).then(t => t && apply(t)).catch(e => say(e.message, true));
}
function leaveOnline(note?: string) {
  if (O.sub !== null) { try { chain().conn.removeAccountChangeListener(O.sub).catch(() => {}); } catch { /* not loaded */ } }
  clearInterval(O.timer); clearInterval(O.clock);
  Object.assign(O, {idx: null, match: 0, seat: null, t: null, sub: null, timer: null, session: null, rollSeq: null});
  dropSession();
  say(note || '');
  refreshTables();
}

// the chain's table becomes the state; effects play once per event
function apply(t: Table) {
  if (O.idx === null || t.idx !== O.idx) return;
  // the websocket and the polling fallback can deliver out of order: never step back to an older state
  if (t.slot !== undefined) { if (t.slot < O.slot) return; O.slot = t.slot; }
  if (t.match !== O.match) { leaveOnline('That match is over and the table has a new one.'); return; }
  if (O.seat !== null && O.session && t.seats[O.seat].session !== O.session.publicKey.toBase58()) {
    O.seat = null; O.session = null; dropSession();
    say('This seat is now played from another device. You are watching here.');
  }
  O.t = t;
  if (O.seat !== null && O.rollSeq !== null && t.seats[O.seat].pending === 0 && t.seats[O.seat].req === O.rollSeq) O.rollSeq = null;
  if (O.seen < 0) O.seen = t.count; // joining or resuming: no replay of earlier effects
  for (const e of t.ev) if (e.n >= O.seen) effect(e, t);
  O.seen = t.count;
  tick();
  changed();
}
function effect(e: Ev, t: Table) {
  switch (e.k) {
    case 1: effectFn({kind: 'join', seat: e.seat}, t); break;
    case 2: effectFn({kind: 'start'}, t); break;
    case 3: case 8: case 7: effectFn({kind: 'roll', seat: e.seat, value: e.a, note: e.k === 8 ? 'nomove' : e.k === 7 ? 'forfeit' : ''}, t); break;
    case 5: effectFn({kind: 'capture', seat: e.seat, victim: e.c}, t); break;
    case 6: effectFn({kind: 'home', seat: e.seat}, t); break;
    case 9: effectFn({kind: 'win', seat: e.seat}, t); break;
    case 10: effectFn({kind: 'left', seat: e.seat}, t); break;
  }
}
const mine = () => (O.t && O.seat !== null ? O.t.seats[O.seat] : null);
// a roll whose VRF answer never came: after 10 s the program accepts a new roll, which replaces it
const unanswered = (s: Seat | null) => !!(s && s.pending && Date.now() / 1000 - s.reqAt > 10);
const legalNow = () => { const s = mine(); return s && s.wait && O.t ? legalOn(O.t.seats.map(x => x.pieces), O.seat!, s.wait) : []; };
// what the lobby and a finished match need from any seated page: start, record, profiles
function tick() {
  const t = O.t;
  if (!t) return;
  if (t.phase === 'lobby') { const n = t.seats.filter(x => x.seated).length, left = t.lobbyAt ? t.lobbyAt + LOBBY_WAIT - Date.now() / 1000 : 1; if (n >= 2 && left <= 0) autoStart(); }
  if (t.phase === 'finished') { autoRecord(t); autoProfiles(t); }
}
// No server: when the 30 seconds are over, every seated page asks the program to start; the first one wins and
// the others get "not possible right now". Too early by the chain's clock: try again a moment later.
let starting = 0;
function autoStart() {
  if (O.seat === null || !O.session || O.busy || Date.now() - starting < 2500) return;
  starting = Date.now();
  send([chain().I.start(O.session.publicKey, O.idx, O.match)]).then(() => readOne(O.idx!).then(x => x && apply(x))).catch((e: any) => { if (e.code !== 5 && e.code !== 25) say(e.message || String(e), true); });
}
// A finished match goes to every seated player's Smaran profile; any seated page may send it, and the profile counts
// each match once per player, so repeats change nothing.
let profiledMatch = -1;
async function sendProfiles(t: Table) {
  const SP = G.SmaranProfile, {W, k, I, PROFILE_WRITER} = chain();
  if (!SP || !O.session) return;
  const byKey = new Map((await SP.readAll()).map((p: any) => [p.owner, p]));
  const extra: any[] = [k(new W.PublicKey(SP.PROGRAM), false, false), k(PROFILE_WRITER, false, false)], at = new Map<string, number>();
  const acc = (addr: string, writable: boolean) => { if (!at.has(addr)) { at.set(addr, 2 + extra.length); extra.push(k(new W.PublicKey(addr), false, writable)); } return at.get(addr)!; };
  const entries: number[][] = [];
  t.seats.forEach((s, seat) => { const p: any = s.seated && byKey.get(s.key); if (p) entries.push([acc(SP.GROUPS[p.group], false), acc(SP.PAGES[p.group], true), p.rec, seat]); });
  if (!entries.length) return;
  await send([I.profiles(O.session.publicKey, t.idx, t.match, extra, entries)]);
  // anyone may ask a group to save, so the session key asks: no approval needed
  const me: any = O.player && byKey.get(O.player.publicKey);
  if (me) SP.saveIfDue(O.session, me).catch(() => {});
}
function autoProfiles(t: Table) {
  if (t.winner === null || !O.session || O.seat === null || profiledMatch === t.idx * 1e6 + t.match) return;
  profiledMatch = t.idx * 1e6 + t.match;
  sendProfiles(t).catch(() => { profiledMatch = -1; });
}
// A finished match goes on the leaderboard once; any seated page may send it.
let recordedMatch = -1;
function autoRecord(t: Table) {
  if (t.winner === null || t.seats[t.winner].counted || !O.session || O.seat === null || recordedMatch === t.idx * 1e6 + t.match) return;
  recordedMatch = t.idx * 1e6 + t.match;
  send([chain().I.record(O.session.publicKey, O.idx, O.match)]).catch((e: any) => { if (e.code !== 26) recordedMatch = -1; });
}
async function act(fn: () => Promise<any>, onError?: (e: any) => void) {
  O.busy = true; say('');
  try { await fn(); readOne(O.idx!).then(t => t && apply(t)).catch(() => {}); }
  catch (e: any) { if (onError) onError(e); say(e.message || String(e), true); if (e.code === 7 || e.code === 16) readOne(O.idx!).then(t => t && apply(t)).catch(() => {}); }
  finally { O.busy = false; changed(); }
}

// ---------------------------------------------------------------- tables: create, join, continue, watch
export const freeTable = (t: Table | null) => !!t && (t.phase === 'free' || (t.phase === 'finished' && Date.now() / 1000 - t.active >= FINISH_HOLD + 2)
  || ((t.phase === 'lobby' || t.phase === 'playing') && Date.now() / 1000 - t.active >= ABANDON + 2));
async function refreshTables() {
  if (O.idx !== null) return;
  try { O.tables = await readAll(); changed(); } catch (e: any) { say('Could not read the tables: ' + (e.message || e), true); }
}
function enterOnlineAs(t: Table) {
  const seat = t.seats.findIndex(s => s.seated && s.session === O.session.publicKey.toBase58());
  enterOnline(t.idx, t.match, seat < 0 ? null : seat);
  saveSession();
  setQuery('?t=' + t.idx + '&m=' + t.match);
}

// the Smaran player as this page uses it: its key signs Create, Join and Continue here
function asPlayer(me: any): Player {
  const W = chain().W, listeners: ((why: string) => void)[] = [];
  return {
    publicKey: new W.PublicKey(me.publicKey).toBase58(), name: me.name,
    // a copy of the key for this one signature, wiped right after
    async signTransaction(tx: any) { const sk = Uint8Array.from(me.secretKey); try { tx.partialSign(W.Keypair.fromSecretKey(sk)); } finally { sk.fill(0); } return tx; },
    // the private rollup's sign-in challenge (relic claims run there)
    signMessage(msg: Uint8Array) { const sk = Uint8Array.from(me.secretKey); try { return G.nacl.sign.detached(msg, sk); } finally { sk.fill(0); } },
    disconnect() { me.forget(); listeners.splice(0).forEach(fn => fn('signed-out')); },
    onDisconnect(fn) { listeners.push(fn); },
  };
}

export const Online = {
  get state(): OnlineState { return O; },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  version: () => O.version,
  onEffect(f: (e: Effect, t: Table) => void) { effectFn = f; },
  get inMatch() { return O.idx !== null; },
  get mine() { return mine(); },
  legalNow,
  unanswered: () => unanswered(mine()),
  canMove: () => !O.busy && !!O.t && O.t.phase === 'playing',
  readBoard,
  refreshTables,
  async signIn(name: string, passphrase: string, creating: boolean) {
    if (!G.Smaran) throw new Error('Sign-in could not load. Check your connection and reload.');
    const me = creating ? await G.Smaran.signUp({name, passphrase}) : await G.Smaran.signIn({name, passphrase});
    // the player's Smaran profile, made now if there is none, so a finished match has somewhere to go
    if (G.SmaranProfile) G.SmaranProfile.ensure(me).catch(() => {});
    const player = asPlayer(me);
    O.player = player;
    player.onDisconnect(() => { if (O.player === player) { O.player = null; changed(); } });
    changed();
    refreshTables();
  },
  signOut() { O.player?.disconnect(); },
  async create(at?: number) {
    if (!O.player || O.busy) return;
    O.busy = true; say('Finding a free table…');
    try {
      const all = await readAll();
      const t = Number.isInteger(at) ? (freeTable(all[at!]) ? all[at!] : null) : all.find(freeTable);
      if (!t) throw new Error(Number.isInteger(at) ? 'That table was just taken. Pick another.' : 'All 8 tables are busy. Try again in a minute, or join an open match.');
      O.session = chain().W.Keypair.generate();
      say('Creating the match…');
      await send([chain().I.create(new (chain().W.PublicKey)(O.player.publicKey), t.idx, O.session.publicKey, O.player.name)], {smaran: true});
      const now = (await readOne(t.idx))!;
      O.busy = false;
      enterOnlineAs(now);
      say('Match created. Code ' + now.idx + '-' + now.match + '.');
    } catch (e: any) { O.busy = false; O.session = null; say(e.message || String(e), true); }
  },
  async join(code: string) {
    const m = /^\s*(\d)\s*[-:/ ]\s*(\d+)\s*$/.exec(code || '');
    if (!m) return say('A match code looks like 3-12 (table, match).', true);
    if (!O.player) return say('Sign in first, then join.', true);
    if (O.busy) return;
    const idx = Number(m[1]), match = Number(m[2]);
    O.busy = true;
    try {
      const t = await readOne(idx);
      if (!t || t.match !== match || t.phase !== 'lobby') throw new Error(t && t.match === match && t.phase === 'playing' ? 'That match has already started.' : 'No open match with that code.');
      O.session = chain().W.Keypair.generate();
      say('Joining…');
      await send([chain().I.join(new (chain().W.PublicKey)(O.player.publicKey), idx, match, O.session.publicKey, O.player.name)], {smaran: true});
      O.busy = false;
      enterOnlineAs((await readOne(idx))!);
      say('Joined. The match starts 30 seconds after the second player joins.');
    } catch (e: any) { O.busy = false; O.session = null; say(e.message || String(e), true); }
  },
  // another device (or a page that lost its session key): the Smaran key names a new session key for the seat
  async resume(idx: number) {
    if (!O.player || O.busy) return;
    O.busy = true;
    try {
      const t = (await readOne(idx))!;
      const seat = t.seats.findIndex(s => s.seated && !s.left && s.key === O.player!.publicKey);
      if (seat < 0 || (t.phase !== 'lobby' && t.phase !== 'playing')) throw new Error('You no longer have a seat there.');
      O.session = chain().W.Keypair.generate();
      say('Moving your seat to this page…');
      await send([chain().I.rebind(new (chain().W.PublicKey)(O.player.publicKey), idx, t.match, seat, O.session.publicKey)], {smaran: true});
      O.busy = false;
      enterOnlineAs((await readOne(idx))!);
      say('Continuing here. Your other device can no longer move for you.');
    } catch (e: any) { O.busy = false; O.session = null; say(e.message || String(e), true); }
  },
  async watch(code: string) {
    const m = /^(\d)-(\d+)$/.exec(code || '');
    if (!m || O.busy) return;
    const idx = Number(m[1]), match = Number(m[2]);
    try {
      const t = await readOne(idx);
      if (!t || t.match !== match) { say('That match has moved on.', true); return refreshTables(); }
      O.session = null;
      enterOnline(idx, match, null);
      setQuery('?t=' + idx + '&m=' + match);
      say('Watching table ' + idx + '.');
    } catch (e: any) { say(e.message || String(e), true); }
  },
  async leave() {
    const t = O.t, s = mine();
    if (t && s && !s.left && (t.phase === 'lobby' || t.phase === 'playing') && O.session) {
      try { O.busy = true; changed(); await send([chain().I.leave(O.session.publicKey, O.idx, O.match, O.seat)]); }
      catch (e: any) { O.busy = false; return say(e.message || String(e), true); }
      O.busy = false;
    }
    setQuery('');
    leaveOnline(t && t.phase === 'playing' ? 'You left the match.' : '');
  },
  async roll() {
    const t = O.t, s = mine();
    if (!t || O.busy || O.seat === null || t.phase !== 'playing' || !s) return false;
    if ((s.pending || O.rollSeq !== null) && !unanswered(s)) return false;
    if (s.wait) {
      const opts = legalNow();
      if (opts.length) { Online.move(opts[0]); return false; }
      await act(() => send([chain().I.move(O.session.publicKey, O.idx, O.match, O.seat, s.seq, 255, 0)])); // a die that can no longer move: pass
      return false;
    }
    O.rollSeq = s.seq; changed();
    act(() => send([chain().I.roll(O.session.publicKey, O.idx, O.match, O.seat, s.seq)]), () => { O.rollSeq = null; });
    return true;
  },
  move(i: number) {
    const s = mine();
    if (!s || !s.wait || O.busy) return;
    const from = s.pieces[i] === -1 ? 255 : s.pieces[i];
    return act(() => send([chain().I.move(O.session.publicKey, O.idx, O.match, O.seat, s.seq, i, from)]));
  },
  /** invite: a link on the web, the code from a file */
  async share() {
    const code = O.idx + '-' + O.match;
    const isWeb = (location.protocol === 'https:' || location.protocol === 'http:') && location.origin && location.origin !== 'null';
    const text = isWeb ? location.origin + location.pathname + '?t=' + O.idx + '&m=' + O.match : code;
    try { await navigator.clipboard.writeText(text); say((isWeb ? 'Invite link' : 'Match code') + ' copied: ' + text); } catch { say((isWeb ? 'Invite link: ' : 'Match code: ') + text); }
  },
  /** a reloaded tab keeps playing with its session key; an invite link shows that match. Returns 'match', 'invite' or '' */
  async boot(): Promise<'match' | 'invite' | ''> {
    const q = new URLSearchParams(location.search);
    try {
      const stored = storedSession();
      if (stored) {
        const t = await readOne(stored.idx);
        const seat = t ? t.seats.findIndex(s => s.seated && !s.left && s.session === stored.kp.publicKey.toBase58()) : -1;
        if (t && t.match === stored.match && seat >= 0 && t.phase !== 'free') { O.session = stored.kp; enterOnline(t.idx, t.match, seat); return 'match'; }
        dropSession();
      }
      if (q.has('t') && q.has('m')) {
        const idx = Number(q.get('t')), match = Number(q.get('m'));
        const t = idx >= 0 && idx < NT ? await readOne(idx) : null;
        if (t && t.match === match && t.phase !== 'free') {
          if (t.phase === 'lobby') { say('Invite to match ' + idx + '-' + match + '. Press Join.'); return 'invite'; }
          enterOnline(idx, match, null); say('Watching match ' + idx + '-' + match + '.'); return 'match';
        }
      }
    } catch { /* bots still work offline */ }
    refreshTables();
    return '';
  },
  inviteCode(): string { const q = new URLSearchParams(location.search); return q.has('t') && q.has('m') ? q.get('t') + '-' + q.get('m') : ''; },
};
setInterval(() => { if (O.idx === null && !document.hidden && (O.player || O.tables.length)) refreshTables(); }, 6000);
addEventListener('pagehide', () => { if (O.player) O.player.disconnect(); });
G.LudoOnline = Online; // for tests
