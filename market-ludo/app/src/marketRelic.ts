// Market Ludo relics: three achievements, each worth one relic drawn with MagicBlock VRF by the shared relic program
// (programs/play) on MagicBlock's private rollup, the same ledger as Magic Over's and Ludo Freeflow's relics.
//
//   Market Winner    win a race
//   Hot Streak       three top-3 finishes in a row
//   Market Champion  30 points
//
// How a result reaches the relic program: the Market Ludo program keeps the player's record on the public rollup; the
// player saves their group to Solana (at most once a minute); the relic program reads that saved copy, checks the
// achievement, and records it; a VRF request then draws the relic, which belongs to the player and can be given away.
// Every step is signed by the player's own Smaran key. The rollups charge nothing, so no SOL anywhere.
import {Online} from './online';
import {Market} from './market';

const G = globalThis as any;
const NETCFG = (G.SMARAN_CONFIG && typeof G.SMARAN_CONFIG === 'object') ? G.SMARAN_CONFIG : {};
/** On mainnet (and its rehearsal) the relic program runs on the public rollup with Market Ludo itself: a claim reads the
 * player's record there directly, so there is no save to wait for and no private-rollup sign-in. */
const PUB = !!NETCFG.playPublic;
const TEE = 'https://devnet-tee.magicblock.app';
const BASE = PUB ? (G.SabhaSol?.DEFAULT_BASE || NETCFG.baseUrl) : 'https://api.devnet.solana.com';
const TEE_VALIDATOR = PUB ? NETCFG.erValidator : 'MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo';
const GAME = 'market-ludo';
export const ACHS = [
  {id: 3, name: 'Market Winner', how: 'Win a race'},
  {id: 4, name: 'Hot Streak', how: 'Finish in the top 3 three races in a row'},
  {id: 5, name: 'Market Champion', how: 'Reach 30 points'},
] as const;
export const KIND_NAMES: Record<number, string> = {1: 'Ember', 2: 'Compass', 3: 'Bell', 4: 'Crest'};
export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Legendary'];
const RARITY_COLOURS = ['#8a8f98', '#3f9b6e', '#3d6fd1', '#c9962b'];
const ERRORS: Record<number, string> = {
  6: 'Your result is not on Solana yet. Try again in a minute.', 14: 'This relic is already claimed.', 15: 'All relic places are taken.',
  16: 'Relics are not open yet.', 18: 'Market Ludo relics are not switched on yet.', 20: 'This relic is already drawn.',
  21: 'The relic draw is still running. Try again in a few seconds.', 30: 'The save reserve needs a refill.',
};

export interface Relic { id: string; kind: number; rarity: number; minted: number; earned?: boolean }
export interface AchState { id: number; name: string; how: string; earned: boolean; status: 'locked' | 'earned' | 'recorded' | 'drawn' }
export interface MRState { busy: boolean; msg: string; bad: boolean; achs: AchState[]; relics: Relic[]; reveal: (Relic & {ach: string}) | null; loaded: boolean; village: boolean }

let state: MRState = {busy: false, msg: '', bad: false, achs: ACHS.map(a => ({...a, earned: false, status: 'locked'})), relics: [], reveal: null, loaded: false, village: false};
const subs = new Set<() => void>();
let version = 0;
const set = (s: Partial<MRState>) => { state = {...state, ...s}; version++; subs.forEach(f => f()); };

function lib() {
  const W = G.solanaWeb3;
  const CFG = (G.SMARAN_CONFIG && typeof G.SMARAN_CONFIG === 'object') ? G.SMARAN_CONFIG : {};
  const enc = new TextEncoder();
  const PLAY = new W.PublicKey(CFG.playProgram || 'HUS4FPeXKqybWdZh4MGb6bjhH87A1oRCoSNQQck2SN5B');
  const pda = (p: any, ...seeds: Uint8Array[]) => W.PublicKey.findProgramAddressSync(seeds, p)[0];
  return {
    W, PLAY,
    REG: pda(PLAY, enc.encode('play-reg')), IDENTITY: pda(PLAY, enc.encode('identity')),
    ACH: [0, 1, 2, 3].map(i => pda(PLAY, enc.encode('play-ach'), Uint8Array.of(i))),
    REL: [0, 1, 2, 3].map(i => pda(PLAY, enc.encode('play-rel'), Uint8Array.of(i))),
    VAULT: W.PublicKey.findProgramAddressSync([enc.encode('magic-fee-vault'), new W.PublicKey(TEE_VALIDATOR).toBytes()], new W.PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh'))[0],
    MAGIC: new W.PublicKey('Magic11111111111111111111111111111111111111'),
    CONTEXT: new W.PublicKey('MagicContext1111111111111111111111111111111'),
    VRF: new W.PublicKey(CFG.vrfProgram || 'Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz'),
    QUEUE: new W.PublicKey(CFG.vrfQueue || '5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc'),
    SLOT_HASHES: new W.PublicKey('SysvarS1otHashes111111111111111111111111111'),
  };
}

const b64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const u32 = (d: Uint8Array, o: number) => new DataView(d.buffer, d.byteOffset).getUint32(o, true);
const u16 = (d: Uint8Array, o: number) => d[o] | (d[o + 1] << 8);
const hex = (d: Uint8Array) => Array.from(d, x => x.toString(16).padStart(2, '0')).join('');
const gameIs = (d: Uint8Array, o: number) => new TextDecoder().decode(d.subarray(o, o + 16)).replace(/\0+$/, '') === GAME;

async function rpc(url: string, method: string, params: any[]) {
  const r = await fetch(url, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}), signal: AbortSignal.timeout(15000)});
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || 'RPC error');
  return j.result;
}
async function read(url: string, keys: any[]): Promise<(Uint8Array | null)[]> {
  const r = await rpc(url, 'getMultipleAccounts', [keys.map(k => k.toBase58()), {encoding: 'base64', commitment: 'confirmed'}]);
  return r.value.map((v: any) => v ? b64(v.data[0]) : null);
}

/** The player's Market Ludo achievements in the ledger: id -> {shard, slot, flags}. */
function myAchs(shards: (Uint8Array | null)[], me: Uint8Array) {
  const out = new Map<number, {shard: number; slot: number; flags: number}>();
  shards.forEach((d, i) => {
    if (!d) return;
    for (let o = 16; o + 96 <= d.length; o += 96)
      if (d[o] === 1 && gameIs(d, o + 4) && same(d.subarray(o + 20, o + 52), me)) out.set(u16(d, o + 2), {shard: i, slot: (o - 16) / 96, flags: d[o + 1]});
  });
  return out;
}
/** Every relic the player owns now (from any Smaran game), newest first. */
function myRelics(shards: (Uint8Array | null)[], me: Uint8Array): (Relic & {shard: number})[] {
  const out: (Relic & {shard: number})[] = [];
  shards.forEach((d, i) => {
    if (!d) return;
    for (let o = 16; o + 112 <= d.length; o += 112)
      if (d[o] === 1 && same(d.subarray(o + 40, o + 72), me)) out.push({id: hex(d.subarray(o + 8, o + 40)), kind: d[o + 1], rarity: d[o + 2], minted: u32(d, o + 104), earned: same(d.subarray(o + 72, o + 104), me), shard: i});
  });
  return out.sort((a, b) => b.minted - a.minted);
}
/** True if the player ever earned a relic (its origin), wherever it is now: that keeps their SmaranWorld village for good. */
function earnedAny(shards: (Uint8Array | null)[], me: Uint8Array) {
  return shards.some(d => { if (!d) return false; for (let o = 16; o + 112 <= d.length; o += 112) if (d[o] === 1 && same(d.subarray(o + 72, o + 104), me)) return true; return false; });
}
/** SmaranWorld, opened at the player's own village when they keep one. */
export function worldLink(key?: string | null) {
  const CFG = (G.SMARAN_CONFIG && typeof G.SMARAN_CONFIG === 'object') ? G.SMARAN_CONFIG : {};
  const base = CFG.smaranWorldUrl || 'https://ch4itu.github.io/Smaran/smaranworld/';
  return key ? base + (base.includes('?') ? '&' : '?') + 'keeper=' + encodeURIComponent(key) : base;
}
function earned(id: number, me: any) {
  if (!me) return false;
  return id === 3 ? me.firsts >= 1 : id === 4 ? me.best >= 3 : !!me.champion;
}

let checking = 0;
/** Reads what the player has earned (Market Ludo) and holds (the relic ledger on Solana). */
export async function refresh() {
  const p = Online.state.player;
  const me = Market.state.me;
  if (!p) return set({achs: ACHS.map(a => ({...a, earned: false, status: 'locked'})), relics: [], loaded: true});
  const n = ++checking;
  try {
    const L = lib(), key = new L.W.PublicKey(p.publicKey).toBytes();
    const [ach, rel] = await Promise.all([read(BASE, L.ACH), read(BASE, L.REL)]);
    if (n !== checking) return;
    const have = myAchs(ach, key);
    const achs = ACHS.map(a => {
      const h = have.get(a.id), e = earned(a.id, me) || !!h;
      return {...a, earned: e, status: (h ? (h.flags === 2 ? 'drawn' : 'recorded') : e ? 'earned' : 'locked') as AchState['status']};
    });
    set({achs, relics: myRelics(rel, key).map(({shard, ...r}) => r), loaded: true, village: earnedAny(rel, key)});
  } catch { /* keep what we had */ }
}

// ---------------------------------------------------------------- the private rollup
async function teeUrl(p: any) {
  if (PUB) return G.SabhaSol?.DEFAULT_ER || NETCFG.erUrl;
  const res = await fetch(`${TEE}/auth/challenge?pubkey=${p.publicKey}`, {signal: AbortSignal.timeout(15000)});
  const {challenge} = await res.json();
  if (!challenge) throw new Error('MagicBlock did not answer. Try again.');
  const sig = p.signMessage(new TextEncoder().encode(challenge));
  const auth = await fetch(`${TEE}/auth/login`, {method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({pubkey: p.publicKey, challenge, signature: b58(sig)}), signal: AbortSignal.timeout(15000)});
  const j = await auth.json();
  if (!j.token) throw new Error('MagicBlock sign-in was declined. Try again.');
  const url = `${TEE}?token=${encodeURIComponent(j.token)}`;
  const id = await rpc(url, 'getIdentity', []);
  if (id?.identity !== TEE_VALIDATOR) throw new Error('Safety stop: the private rollup is not the expected MagicBlock validator.');
  return url;
}
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58(bytes: Uint8Array) { let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b); let out = ''; while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; } for (const b of bytes) { if (b) break; out = '1' + out; } return out; }

async function sendTee(url: string, p: any, ixs: any[], allow: number[] = []) {
  const W = G.solanaWeb3;
  const {blockhash} = (await rpc(url, 'getLatestBlockhash', [{commitment: 'confirmed'}])).value;
  const tx = new W.Transaction({feePayer: new W.PublicKey(p.publicKey), recentBlockhash: blockhash});
  ixs.forEach(i => tx.add(i));
  await p.signTransaction(tx);
  const raw = tx.serialize();
  let bin = ''; raw.forEach((x: number) => { bin += String.fromCharCode(x); });
  const sig = await rpc(url, 'sendTransaction', [btoa(bin), {encoding: 'base64', skipPreflight: true}]);
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    const st = (await rpc(url, 'getSignatureStatuses', [[sig]])).value[0];
    if (!st) continue;
    if (st.err) {
      const code = st.err?.InstructionError?.[1]?.Custom;
      if (allow.includes(code)) return code;
      throw Object.assign(new Error(ERRORS[code] || 'That did not go through' + (code ? ` (code ${code})` : '') + '. Try again.'), {code});
    }
    if (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized') return 0;
  }
  throw new Error('No answer from MagicBlock yet. Try again in a moment.');
}

/** True once Solana's saved copy of the player's group shows the achievement. */
async function savedShows(group: any, rec: number, id: number) {
  const [d] = await read(BASE, [group]);
  if (!d) return false;
  const o = 64 + rec * 128;
  return id === 3 ? u32(d, o + 84) >= 1 : id === 4 ? u16(d, o + 90) >= 3 : (d[o + 67] & 2) !== 0;
}

/** Claim one achievement and draw its relic. */
export async function claim(id: number) {
  const p = Online.state.player as any, me = Market.state.me;
  const a = ACHS.find(x => x.id === id);
  if (!p || !me || !a || state.busy) return;
  set({busy: true, bad: false, msg: PUB ? 'One moment…' : 'Saving your result to Solana…', reveal: null});
  try {
    const L = lib(), W = L.W, who = new W.PublicKey(p.publicKey), whoB = who.toBytes();
    const k = (pubkey: any, isSigner: boolean, isWritable: boolean) => ({pubkey, isSigner, isWritable});
    const ix = (keys: any[], data: Uint8Array) => new W.TransactionInstruction({programId: L.PLAY, keys, data});
    const c = Market.chain(), group = c.GROUPS[me.group];
    // 1. Solana's copy of the player's group must show the achievement (saves are allowed once a minute)
    for (let t = 0; !PUB && t < 12 && !(await savedShows(group, me.rec, id)); t++) {
      if (t % 4 === 0) {
        try {
          await Market.send([{keys: [k(who, true, false), k(group, false, true), k(c.MAGIC_PROGRAM, false, false), k(c.MAGIC_CONTEXT, false, true), k(c.FEE_VAULT, false, true)], data: Uint8Array.of(7, 0, me.group)}]);
        } catch (e: any) {
          if (e.code !== 35 && e.code !== 37) throw e; // 35 nothing new to save, 37 saved under a minute ago: just wait
        }
      }
      set({msg: 'Saving your result to Solana… (up to a minute)'});
      await sleep(5000);
    }
    if (!PUB && !(await savedShows(group, me.rec, id))) throw new Error('Solana has not caught up yet. Try again in a minute.');
    // 2. record the achievement on the private rollup (it reads the saved copy)
    if (!PUB) set({msg: 'Signing in to MagicBlock…'});
    const url = await teeUrl(p);
    let h = myAchs(await read(url, L.ACH), whoB).get(id);
    if (!h) {
      set({msg: `Recording ${a.name}…`});
      for (let t = 0; ; t++) {
        try {
          await sendTee(url, p, [ix([k(who, true, false), k(L.REG, false, false), ...L.ACH.map(x => k(x, false, true)), k(group, false, false),
            k(L.MAGIC, false, false), k(L.CONTEXT, false, true), k(L.VAULT, false, true)], Uint8Array.of(7, id & 255, id >> 8, me.group, me.rec))], [14]);
          break;
        } catch (e: any) {
          if (e.code !== 6 || t >= 8) throw e; // the rollup may still hold the older copy for a few seconds
          await sleep(4000);
        }
      }
      for (let i = 0; i < 10 && !h; i++) { h = myAchs(await read(url, L.ACH), whoB).get(id); if (!h) await sleep(500); }
      if (!h) throw new Error('Recorded, but it could not be read back. Try again.');
    }
    // 3. draw the relic with MagicBlock VRF
    if (h.flags !== 2) {
      set({msg: 'Drawing your relic with MagicBlock VRF…'});
      await sendTee(url, p, [ix([k(who, true, true), k(L.ACH[h.shard], false, true), k(L.IDENTITY, false, false), k(L.VRF, false, false), k(L.QUEUE, false, true),
        k(W.SystemProgram.programId, false, false), k(L.SLOT_HASHES, false, false), k(L.REG, false, false)], Uint8Array.of(8, h.slot & 255, h.slot >> 8))], [21]);
      for (let i = 0; i < 60; i++) { const x = myAchs(await read(url, L.ACH), whoB).get(id); if (x?.flags === 2) { h = x; break; } await sleep(1500); }
      if (h.flags !== 2) throw new Error('The relic draw has not come back yet. Tap Claim again in a few seconds.');
    }
    const rels = myRelics(await read(url, L.REL), whoB);
    const relic = rels[0];
    // 4. save both to Solana, so the relic shows in every Smaran game
    set({msg: 'Saving your relic to Solana…'});
    const save = (acc: any) => sendTee(url, p, [ix([k(who, true, false), k(acc, false, true), k(L.MAGIC, false, false), k(L.CONTEXT, false, true), k(L.VAULT, false, true)], Uint8Array.of(2))], [29, 33]).catch(() => 0);
    await save(L.ACH[h.shard]);
    if (relic) await save(L.REL[relic.shard]);
    const achs = state.achs.map(x => x.id === id ? {...x, earned: true, status: 'drawn' as const} : x);
    const relics = rels.map(({shard, ...r}) => r);
    set({busy: false, msg: '', achs, relics, village: true, reveal: relic ? {id: relic.id, kind: relic.kind, rarity: relic.rarity, minted: relic.minted, ach: a.name} : null});
  } catch (e: any) {
    set({busy: false, bad: true, msg: e.message || String(e)});
  }
}

/** The relic's own picture: the same art as everywhere else in Smaran (smaran/relics.js), from its id, kind and rarity. */
export function relicSvg(r: {id: string; kind: number; rarity: number}, size = 120) {
  const byte = (i: number) => parseInt(r.id.slice(i * 2, i * 2 + 2), 16) || 0;
  const colour = RARITY_COLOURS[Math.min(Math.max(r.rarity | 0, 0), 3)];
  const dots: string[] = [];
  for (let i = 0; i < 12; i++) {
    const t = Math.PI * 2 * i / 12, rr = 3 + byte(i) % 5;
    dots.push(`<circle cx="${(60 + 48 * Math.cos(t)).toFixed(1)}" cy="${(60 + 48 * Math.sin(t)).toFixed(1)}" r="${rr}" fill="${colour}" opacity="0.55"/>`);
  }
  const core = `hsl(${(byte(20) * 360 / 256).toFixed(0)} 55% 62%)`;
  const shapes: Record<number, string> = {
    1: `<path d="M60 26c16 18 22 30 22 42a22 22 0 0 1-44 0c0-12 6-24 22-42z" fill="${core}"/>`,
    2: `<circle cx="60" cy="60" r="26" fill="none" stroke="${core}" stroke-width="6"/><path d="M60 34l8 26-8 26-8-26z" fill="${core}"/>`,
    3: `<path d="M34 78c0-26 8-40 26-40s26 14 26 40z" fill="${core}"/><circle cx="60" cy="84" r="6" fill="${core}"/>`,
    4: `<path d="M60 30l8 20 22 2-17 14 6 22-19-12-19 12 6-22-17-14 22-2z" fill="${core}"/>`,
  };
  const body = shapes[r.kind] || `<rect x="38" y="38" width="44" height="44" rx="8" fill="${core}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="relic"><rect width="120" height="120" rx="22" fill="#14161c"/><circle cx="60" cy="60" r="54" fill="none" stroke="${colour}" stroke-width="3"/>${dots.join('')}${body}</svg>`;
}
export const rarityColour = (r: number) => RARITY_COLOURS[Math.min(Math.max(r | 0, 0), 3)];

export const MarketRelic = {
  get state() { return state; },
  version: () => version,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  refresh, claim,
  closeReveal() { set({reveal: null}); },
};
G.MarketRelic = MarketRelic;

// check again when the player changes, and after each race the player was scored in
let lastKey: string | null = null, lastScored = 0;
Online.subscribe(() => {
  const key = Online.state.player ? Online.state.player.publicKey : null;
  if (key !== lastKey) { lastKey = key; refresh(); }
});
Market.subscribe(() => {
  const me = Market.state.me;
  if (me && me.last && me.last !== lastScored && !me.pending) { lastScored = me.last; refresh(); }
});
