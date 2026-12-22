/* Market Ludo on this table: four trending Solana tokens, one per colour, moved by their live CoinGecko prices.
 * Program 7PZ7J76BcBjiKbzx73Dud9vYoduWh5RZuFoHB9N7JWXN (programs/vegam) on Solana Devnet, its board and player groups
 * delegated to devnet-as.magicblock.app. No money: points only.
 * - No race running: four trending tokens wait. Tapping one starts a race with it as yours (open + take, one transaction).
 * - For the pick window others take free tokens (one player per token); tokens nobody takes race as bots.
 * - Each colour's lead pawn stands where its price puts it: a rise moves it forward, a fall walks it back, a big fall
 *   sends it to its yard. The pawn furthest along is the token that rose most, which is also the result on chain.
 * Prices: our relay (a paid CoinGecko key on a server, every few seconds) when it is up, else CoinGecko's free feed. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import D from '../../../vegam/vegam-core.js';
import {Online} from './online';

const G = globalThis as any;

export const MARKET_COLORS = ['Red', 'Blue', 'Green', 'Yellow'];
const CFG0 = (G.SMARAN_CONFIG && typeof G.SMARAN_CONFIG === 'object') ? G.SMARAN_CONFIG : {};
const PICK_SECS = +CFG0.vegamPickSecs || 15, TOTAL_SECS = +CFG0.vegamRaceSecs || 45, VOID_AFTER = 600, LOBBY_AFTER = 15, CURVE = 3, HOME = 56;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** the times a player sets under Advanced for the races they start (the program allows 10 s to 15 min to join, 20 s to
 *  about an hour of racing); kept in this browser only */
export const JOIN_STEPS = [10, 15, 20, 30, 45, 60, 90, 120], RACE_STEPS = [20, 30, 45, 60, 90, 120, 180, 300];
const TIMES_KEY = 'market-ludo-times-2';
const times = (() => {
  let t = { join: PICK_SECS, race: TOTAL_SECS - PICK_SECS };
  try { const v = JSON.parse(localStorage.getItem(TIMES_KEY) || 'null'); if (v && JOIN_STEPS.includes(v.join) && RACE_STEPS.includes(v.race)) t = v; } catch { /* defaults */ }
  try { // a link can set them too: ?wait=15&race=30
    const q = new URLSearchParams(location.search), w = +(q.get('wait') || 0), r = +(q.get('race') || 0);
    if (JOIN_STEPS.includes(w)) t = { ...t, join: w };
    if (RACE_STEPS.includes(r)) t = { ...t, race: r };
  } catch { /* no URL */ }
  return t;
})();
const now = () => Math.floor(Date.now() / 1000);

export interface Token { mint: string; symbol: string; name: string; image: string; units?: bigint }
export interface MState {
  active: boolean; version: number; stage: 'loading' | 'lobby' | 'picking' | 'racing' | 'ending' | 'closed';
  round: any | null; lastId: number; lobby: Token[]; live: Map<string, bigint>; relay: boolean; changedAt: number;
  /** price samples for the live chart: seconds, and each token's % since the start */
  series: { t: number; p: (number | null)[] }[];
  /** everyone who has raced, most points first */
  players: any[];
  names: Map<string, string>; me: any | null; busy: boolean; msg: string; bad: boolean; images: Map<string, string>;
}
const S: MState = { active: false, version: 0, stage: 'loading', round: null, lastId: 0, lobby: [], live: new Map(), relay: false, changedAt: 0, series: [], players: [],
  names: new Map(), me: null, busy: false, msg: '', bad: false, images: new Map() };
const subs = new Set<() => void>();
const changed = () => { S.version++; subs.forEach(f => f()); };
const say = (msg: string, bad = false) => { S.msg = msg; S.bad = bad; changed(); };

let C: any = null;
function chain() {
  if (C) return C;
  const W = G.solanaWeb3, SS = G.SabhaSol;
  if (!W || !SS) throw new Error('Market Ludo could not load. Check your connection and reload.');
  const CFG = (G.SMARAN_CONFIG && typeof G.SMARAN_CONFIG === 'object') ? G.SMARAN_CONFIG : {};
  const PROGRAM = new W.PublicKey(CFG.vegamProgram || '7PZ7J76BcBjiKbzx73Dud9vYoduWh5RZuFoHB9N7JWXN');
  const enc = new TextEncoder();
  const BOARD = W.PublicKey.findProgramAddressSync([enc.encode('smaran-vegam-board')], PROGRAM)[0];
  const GROUPS = [0, 1, 2, 3].map(i => W.PublicKey.findProgramAddressSync([enc.encode('smaran-vegam'), Uint8Array.of(i)], PROGRAM)[0]);
  const conn = new W.Connection(SS.DEFAULT_ER, 'confirmed');
  C = { W, SS, PROGRAM, BOARD, GROUPS, conn, ER: SS.DEFAULT_ER, BASE: SS.DEFAULT_BASE, RELAY: CFG.vegamRelay !== undefined ? CFG.vegamRelay : 'https://play.lil.ooo:8443/vegam/prices',
    MAGIC_PROGRAM: new W.PublicKey('Magic11111111111111111111111111111111111111'), MAGIC_CONTEXT: new W.PublicKey('MagicContext1111111111111111111111111111111'),
    FEE_VAULT: new W.PublicKey(CFG.erFeeVault || '5SRuhQybZ3FqmymaxoipqnieGZ5bNnrQqYwUZSRoCCZQ') };
  return C;
}
const k = (pubkey: any, isSigner: boolean, isWritable: boolean) => ({ pubkey, isSigner, isWritable });

// ---------------------------------------------------------------- reading
let regGroup: any = null, regFor = '';
async function read() {
  const c = chain();
  const list = await c.conn.getMultipleAccountsInfo([c.BOARD, ...c.GROUPS]);
  if (!list[0]) throw new Error('The Market Ludo board was not found.');
  const b = D.readBoard(c.W, list[0].data);
  const players = D.readPlayers(c.W, list.slice(1).map((a: any) => (a ? a.data : null)));
  S.names = new Map(players.map((p: any) => [p.key, p.name]));
  S.players = players.filter((x: any) => x.played > 0).sort((a: any, b: any) => b.points - a.points || b.firsts - a.firsts);
  const p = Online.state.player;
  S.me = p ? players.find((x: any) => x.key === p.publicKey) || null : null;
  const r = b.latest, st = D.stage(r, now());
  if (!r || r.id !== (S.round && S.round.id)) { S.live = new Map(); S.changedAt = 0; S.series = []; }
  S.round = r; S.lastId = b.lastId;
  const was = S.stage;
  S.stage = st === 'none' || st === 'void' || (st === 'closed' && now() - r.closed > LOBBY_AFTER) ? 'lobby' : st === 'closed' ? 'closed' : st;
  if (was !== S.stage && was !== 'loading' && !S.busy) { S.msg = ''; S.bad = false; } // a message belongs to the stage it was said in
}
async function relayPrices(r: any): Promise<Map<string, bigint> | null> {
  const c = chain();
  if (!c.RELAY || Date.now() < relayDownUntil) return null;
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
    const res = await fetch(c.RELAY, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    const j = await res.json();
    if (!res.ok) throw new Error('relay ' + res.status);
    // the relay is up but has not seen this race yet (it looks every few seconds): ask again soon, not in a minute
    if (j.round !== r.id || !j.at || Date.now() - j.at > 15000) { relayDownUntil = Date.now() + 5000; return null; }
    const out = new Map<string, bigint>();
    for (const x of r.runners) if (j.prices[x.mint]) { const u = D.toUnits(j.prices[x.mint]); if (u > 0n) out.set(x.mint, u); }
    if (!out.size) throw new Error('empty');
    return out;
  } catch { relayDownUntil = Date.now() + 60000; return null; }
}
let relayDownUntil = 0, priceAt = 0, lobbyAt = 0, infoFor = 0;
async function prices() {
  const r = S.round;
  if (!r || !(S.stage === 'picking' || S.stage === 'racing' || S.stage === 'ending')) return;
  const up = Date.now() >= relayDownUntil;
  if (Date.now() - priceAt < (up ? 1000 : 10000) - 300) return;
  priceAt = Date.now();
  let p = up ? await relayPrices(r) : null;
  S.relay = !!p;
  if (!p) { try { p = await D.prices(r.runners.map((x: any) => x.mint)); } catch { return; } }
  let moved = false;
  for (const x of r.runners) { const u = p!.get(x.mint); if (u && S.live.get(x.mint) !== u) { if (S.live.has(x.mint)) moved = true; S.live.set(x.mint, u); } }
  if (moved) S.changedAt = Date.now();
  sample();
}
/** one point on the live chart (the start is 0% for everyone) */
function sample() {
  const r = S.round;
  if (!r) return;
  if (!S.series.length) S.series.push({ t: r.open, p: r.runners.map(() => 0) });
  const t = r.phase === 'closed' ? Math.max(r.end, S.series[S.series.length - 1].t) : Date.now() / 1000;
  S.series.push({ t, p: r.runners.map((_: any, i: number) => pct(i)) });
  if (S.series.length > 600) S.series.splice(1, S.series.length - 600);
}
async function logos() {
  const r = S.round;
  if (!r || infoFor === r.id) return;
  infoFor = r.id;
  const missing = r.runners.filter((x: any) => !S.images.has(x.mint)).map((x: any) => x.mint);
  if (!missing.length) return;
  try { const info = await D.tokenInfo(missing); for (const [m, t] of info) if (t.image) S.images.set(m, t.image); } catch { /* the letters will do */ }
}
async function lobby() {
  if (S.stage !== 'lobby' || Date.now() - lobbyAt < 60000) return;
  lobbyAt = Date.now();
  try {
    const t = await D.trendingRunners(4);
    S.lobby = t;
    for (const x of t) if (x.image) S.images.set(x.mint, x.image);
  } catch { lobbyAt = Date.now() - 45000; /* CoinGecko busy: try again soon */ }
}

// ---------------------------------------------------------------- sending, signed by the player's Smaran key
async function send(ixs: { keys: any[]; data: Uint8Array }[], signer?: any) {
  const c = chain();
  const { blockhash } = await c.conn.getLatestBlockhash();
  const payer = signer ? signer.publicKey : new c.W.PublicKey(Online.state.player!.publicKey);
  let tx = new c.W.Transaction({ feePayer: payer, recentBlockhash: blockhash }).add(...ixs.map(x => new c.W.TransactionInstruction({ programId: c.PROGRAM, keys: x.keys, data: x.data })));
  if (signer) tx.sign(signer); else tx = await Online.state.player!.signTransaction(tx);
  const sig = await c.conn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  for (let i = 0; i < 60; i++) {
    const st = (await c.conn.getSignatureStatuses([sig])).value[0];
    if (st && st.err) {
      const ie = st.err.InstructionError, code = ie && ie[1] && typeof ie[1] === 'object' && 'Custom' in ie[1] ? ie[1].Custom : null;
      throw Object.assign(new Error((D.ERRORS as any)[code] || 'MagicBlock refused it (code ' + code + ').'), { code });
    }
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return sig;
    await sleep(400);
  }
  throw new Error('MagicBlock did not confirm in time. Try again.');
}
async function registry() {
  const p = Online.state.player!;
  if (regGroup && regFor === p.name) return regGroup;
  const c = chain();
  regGroup = new c.W.PublicKey((await c.SS.lookup(p.name, { erUrl: c.ER, baseUrl: c.BASE })).shard);
  regFor = p.name;
  return regGroup;
}
function pickIx(id: number, i: number, save: boolean) {
  const c = chain(), p = Online.state.player!, me = new c.W.PublicKey(p.publicKey);
  const keys = [k(me, true, false), ...c.GROUPS.map((g: any) => k(g, false, true)), k(c.BOARD, false, true), k(regGroup, false, false)];
  if (save) keys.push(k(c.MAGIC_PROGRAM, false, false), k(c.MAGIC_CONTEXT, false, true), k(c.FEE_VAULT, false, true));
  return { keys, data: D.pickData(id, i, p.name) };
}
let spare: any = null;
let closing = false, settling = false;
async function autoClose() {
  const r = S.round;
  if (closing || !r || D.stage(r, now()) !== 'ending') return;
  closing = true;
  try {
    await sleep(Math.random() * 4000);
    await read();
    const r2 = S.round;
    if (!r2 || D.stage(r2, now()) !== 'ending') return;
    const p = (await relayPrices(r2)) || await D.prices(r2.runners.map((x: any) => x.mint));
    const c = chain();
    spare = spare || c.W.Keypair.generate();
    const signer = Online.state.player ? undefined : spare;
    const who = signer ? signer.publicKey : new c.W.PublicKey(Online.state.player!.publicKey);
    await send([{ keys: [k(who, true, false), k(c.BOARD, false, true)], data: D.closeData(r2.id, r2.runners.map((x: any) => p.get(x.mint) || x.start)) }], signer);
  } catch { /* another page closed it first, or CoinGecko was busy */ } finally { closing = false; }
}
async function autoSettle() {
  const m = S.me;
  if (settling || !m || !m.pending || !Online.state.player) return;
  const r = S.round && S.round.id === m.pending ? S.round : null;
  const st = r ? D.stage(r, now()) : 'gone';
  if (!(st === 'closed' || st === 'void' || st === 'gone')) return;
  settling = true;
  try {
    const c = chain(), me = new c.W.PublicKey(Online.state.player.publicKey);
    await send([{ keys: [k(me, true, false), ...c.GROUPS.map((g: any) => k(g, false, true)), k(c.BOARD, false, false)], data: Uint8Array.of(6) }]);
  } catch { /* nothing to score yet */ } finally { settling = false; }
}

let looping = false, finishedFor = 0;
async function loop() {
  if (looping) return;
  looping = true;
  while (S.active) {
    try { await read(); await Promise.all([prices(), logos(), lobby()]); autoClose(); autoSettle(); if (S.bad && S.msg.startsWith('Could not reach')) say(''); }
    catch (e: any) { say('Could not reach MagicBlock. Retrying…', true); }
    changed();
    if (S.round && S.round.phase === 'closed' && S.series.length && finishedFor !== S.round.id) { finishedFor = S.round.id; sample(); } // the finish point, from the prices on chain
    await sleep(1000);
  }
  looping = false;
}

// ---------------------------------------------------------------- the table reads these
/** % change of token i since the start (null: no price yet) */
function pct(i: number): number | null {
  const r = S.round;
  if (S.stage === 'lobby' || !r || !r.runners[i]) return 0;
  const x = r.runners[i];
  if (r.phase === 'closed') return (Number(x.end) / Number(x.start) - 1) * 100;
  const u = S.live.get(x.mint);
  return u ? (Number(u) / Number(x.start) - 1) * 100 : null;
}
/** the square of colour i's lead pawn: -1 its yard, 0..50 the track, 51..55 its home lane, 56 home */
function square(i: number): number {
  const p = pct(i);
  if (p == null || p <= 0) return 0;
  // like real Ludo: every pawn starts on its own start square; a rise walks it towards home (about 15 squares for +1%,
  // home at about +15%), and a coin that is down waits at the start
  return Math.min(HOME, Math.round(HOME * (1 - Math.exp(-p / CURVE))));
}
function series() { return S.series; }
/** changes when a new race begins, so the board puts the pawns back at the start without walking them there */
function raceKey() { return S.stage === 'lobby' || S.stage === 'loading' || !S.round ? 'lobby' : 'r' + S.round.id; }
function tokens(): Token[] { return S.stage === 'lobby' ? S.lobby : S.round ? S.round.runners.map((x: any) => ({ mint: x.mint, symbol: x.symbol, name: '', image: '' })) : []; }
function owner(i: number): string | null { return S.stage === 'lobby' || !S.round ? null : S.round.runners[i]?.owner || null; }
function myIndex(): number | null {
  const p = Online.state.player;
  if (!p || S.stage === 'lobby' || !S.round) return null;
  const i = S.round.runners.findIndex((x: any) => x.owner === p.publicKey);
  return i >= 0 ? i : null;
}
function places(): number[] {
  const r = S.round;
  if (!r || S.stage === 'lobby') return [0, 0, 0, 0];
  if (r.phase === 'closed') return r.runners.map((x: any) => x.rank);
  const v = r.runners.map((_: any, i: number) => ({ i, p: pct(i) }));
  const known = v.filter((o: any) => o.p != null).sort((a: any, b: any) => b.p - a.p || a.i - b.i);
  return v.map((o: any) => (o.p == null ? 0 : known.indexOf(o) + 1));
}

export const Market = {
  get state() { return S; },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  version: () => S.version,
  get active() { return S.active; },
  enter() { if (S.active) return; S.active = true; S.stage = 'loading'; lobbyAt = 0; changed(); loop(); },
  leave() { S.active = false; changed(); },
  pct, square, tokens, owner, myIndex, places, series,
  pickSecs: PICK_SECS, totalSecs: TOTAL_SECS, raceKey, champion: 30,
  /** the join and race times for races this player starts */
  get times() { return { ...times }; },
  setTimes(join: number, race: number) {
    if (JOIN_STEPS.includes(join)) times.join = join;
    if (RACE_STEPS.includes(race)) times.race = race;
    try { localStorage.setItem(TIMES_KEY, JSON.stringify(times)); } catch { /* fine: this browser only */ }
    changed();
  },
  /** for the relic flow (marketRelic.ts): the chain handles and the signed sender of the public rollup */
  chain, send,
  ownerName(i: number) { const o = owner(i); if (!o) return null; return o === Online.state.player?.publicKey ? 'You' : S.names.get(o) || o.slice(0, 4) + '…'; },
  image(i: number) { const t = tokens()[i]; return t ? S.images.get(t.mint) || t.image || '' : ''; },
  /** the last finished race, whatever the screen shows now: places, finish %, who had each token */
  results() {
    const r = S.round;
    if (!r || r.phase !== 'closed') return null;
    const p = Online.state.player?.publicKey || null;
    const mine = p ? r.runners.findIndex((x: any) => x.owner === p) : -1;
    const rows = r.runners.map((x: any, i: number) => ({
      i, rank: x.rank, symbol: x.symbol, pct: (Number(x.end) / Number(x.start) - 1) * 100, image: S.images.get(x.mint) || '',
      who: !x.owner ? 'bot' : x.owner === p ? 'You' : S.names.get(x.owner) || x.owner.slice(0, 4) + '…',
    })).filter((x: any) => x.rank > 0).sort((a: any, b: any) => a.rank - b.rank);
    return { id: r.id, rows, mine: mine >= 0 ? mine : null };
  },
  clock(): number | null { const r = S.round; if (!r) return null; if (S.stage === 'picking') return Math.max(0, r.lock - now()); if (S.stage === 'racing') return Math.max(0, r.end - now()); return null; },
  /** start a race with lobby token i as yours, or join the running pick window with free token i */
  async take(i: number) {
    if (S.busy || !Online.state.player) return;
    S.busy = true; say(S.stage === 'lobby' ? 'Starting the race…' : 'Joining…');
    try {
      await registry();
      await read();
      const c = chain();
      if (S.stage === 'lobby') {
        const t = S.lobby;
        if (!t[i]) throw new Error('Pick a token first.');
        const id = S.lastId + 1, me = new c.W.PublicKey(Online.state.player.publicKey);
        const open = { keys: [k(me, true, false), k(c.BOARD, false, true)], data: D.openData(c.W, id, times.join, times.join + times.race, t) };
        try { await send([open, pickIx(id, i, true)]); } catch (e: any) { if (e.code !== 10 && e.code !== 1) throw e; await send([open, pickIx(id, i, false)]); }
        lobbyAt = 0;
        say('Race started. $' + t[i].symbol + ' is yours. Others have a minute to join.');
      } else if (S.stage === 'picking') {
        const r = S.round;
        if (r.runners[i].owner) throw new Error('Someone has that token. Pick a free one.');
        try { await send([pickIx(r.id, i, true)]); } catch (e: any) { if (e.code !== 10 && e.code !== 1) throw e; await send([pickIx(r.id, i, false)]); }
        say('$' + r.runners[i].symbol + ' is yours.');
      } else throw new Error('A race is running. Start the next one when it ends.');
      await read();
    } catch (e: any) {
      say(e.code === 40 || e.code === 41 ? 'Someone just started a race. Join it with a free token.' : (e.message || String(e)), true);
    } finally { S.busy = false; changed(); }
  },
  voidAfter: VOID_AFTER,
};
(G as any).VegamMarket = Market; // for tests
