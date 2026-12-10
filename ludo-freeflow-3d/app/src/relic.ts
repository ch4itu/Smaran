// The Freeflow Winner relic: a win that brings all four tokens home in an online match earns one relic, drawn with
// MagicBlock VRF by the shared relic program (programs/play) on MagicBlock's private rollup. The n-th relic ever made
// keeps village n in SmaranWorld, so the winner gets a village there too.
//
// How the win reaches the relic program: the Ludo program writes it into the player's Smaran profile on the public
// rollup, the profile saves itself to Solana (at most once an hour), and the relic program reads that saved copy.
// Every step is signed by the player's own Smaran key; the rollups charge nothing, so no SOL anywhere.
import {Online} from './online';

const G = globalThis as any;
const TEE = 'https://devnet-tee.magicblock.app';
const BASE = 'https://api.devnet.solana.com';
const TEE_VALIDATOR = 'MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo';
const ACH_LUDO = 2;
const KIND_NAMES: Record<number, string> = {1: 'Ember', 2: 'Compass', 3: 'Bell', 4: 'Crest'};
const ERRORS: Record<number, string> = {
  6: 'No full online win is saved for you on Solana yet.', 14: 'Your Freeflow Winner relic is already claimed.', 15: 'All relic places are taken.',
  16: 'Relics are not open yet.', 18: 'Ludo relics are not switched on yet.', 20: 'This win already has its relic.',
  21: 'The relic draw is still running. Try again in a few seconds.', 30: 'The save reserve needs a refill.',
};

export type RelicStage = 'out' | 'checking' | 'none' | 'saving' | 'ready' | 'claiming' | 'have' | 'error';
export interface RelicState { stage: RelicStage; text: string; kind?: string }

let state: RelicState = {stage: 'out', text: ''};
const subs = new Set<() => void>();
const set = (s: RelicState) => { state = s; subs.forEach(f => f()); };

function lib() {
  const W = G.solanaWeb3;
  const CFG = (G.SMARAN_CONFIG && typeof G.SMARAN_CONFIG === 'object') ? G.SMARAN_CONFIG : {};
  const enc = new TextEncoder();
  const PLAY = new W.PublicKey(CFG.playProgram || 'HUS4FPeXKqybWdZh4MGb6bjhH87A1oRCoSNQQck2SN5B');
  const PROFILE = new W.PublicKey(CFG.profileProgram || (G.SmaranProfile && G.SmaranProfile.PROGRAM) || '6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem');
  const pda = (p: any, ...seeds: Uint8Array[]) => W.PublicKey.findProgramAddressSync(seeds, p)[0];
  return {
    W, PLAY, PROFILE,
    REG: pda(PLAY, enc.encode('play-reg')), IDENTITY: pda(PLAY, enc.encode('identity')),
    ACH: [0, 1, 2, 3].map(i => pda(PLAY, enc.encode('play-ach'), Uint8Array.of(i))),
    REL: [0, 1, 2, 3].map(i => pda(PLAY, enc.encode('play-rel'), Uint8Array.of(i))),
    GROUPS: [0, 1, 2, 3, 4, 5, 6, 7].map(i => pda(PROFILE, enc.encode('smaran-profile'), Uint8Array.of(i))),
    PAGES: [0, 1, 2, 3, 4, 5, 6, 7].map(i => pda(PROFILE, enc.encode('smaran-profile-p'), Uint8Array.of(i))),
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

async function rpc(url: string, method: string, params: any[]) {
  const r = await fetch(url, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}), signal: AbortSignal.timeout(15000)});
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || 'RPC error');
  return j.result;
}
async function read(url: string, keys: any[], commitment = 'confirmed'): Promise<(Uint8Array | null)[]> {
  const r = await rpc(url, 'getMultipleAccounts', [keys.map(k => k.toBase58()), {encoding: 'base64', commitment}]);
  return r.value.map((v: any) => v ? b64(v.data[0]) : null);
}

/** Where the player's Freeflow Winner achievement is, if recorded: shard, slot, flags (2 = relic drawn). */
function findAch(shards: (Uint8Array | null)[], me: Uint8Array) {
  for (let i = 0; i < 4; i++) {
    const d = shards[i];
    if (!d) continue;
    for (let o = 16; o + 96 <= d.length; o += 96)
      if (d[o] === 1 && u16(d, o + 2) === ACH_LUDO && same(d.subarray(o + 20, o + 52), me)) return {shard: i, slot: (o - 16) / 96, flags: d[o + 1]};
  }
  return null;
}
/** The player's newest relic that started with them (origin), if any. */
function newestRelic(shards: (Uint8Array | null)[], me: Uint8Array) {
  let best: {shard: number; slot: number; kind: number; minted: number} | null = null;
  shards.forEach((d, i) => {
    if (!d) return;
    for (let o = 16; o + 112 <= d.length; o += 112) {
      if (d[o] !== 1 || !same(d.subarray(o + 40, o + 72), me)) continue;
      const minted = u32(d, o + 104);
      if (!best || minted > best.minted) best = {shard: i, slot: (o - 16) / 112, kind: d[o + 1], minted};
    }
  });
  return best as {shard: number; slot: number; kind: number; minted: number} | null;
}
/** The player's profile record on Solana and its Ludo points there. */
async function savedWin(L: ReturnType<typeof lib>, me: Uint8Array) {
  const ds = await read(BASE, [...L.GROUPS, ...L.PAGES]);
  for (let g = 0; g < 8; g++) {
    const gd = ds[g], pd = ds[8 + g];
    if (!gd || !pd) continue;
    for (let r = 0; r < 79; r++) {
      const o = 64 + r * 128;
      if (gd[o + 65] === 1 && same(gd.subarray(o, o + 32), me)) return {group: g, rec: r, points: u32(pd, 64 + r * 64 + 16 + 4)};
    }
  }
  return null;
}

let checking = 0;
/** Works out what the signed-in player can do: nothing yet, wait for the save, claim, or show the relic. */
export async function refresh() {
  const p = Online.state.player;
  if (!p) return set({stage: 'out', text: ''});
  if (state.stage === 'claiming') return;
  const n = ++checking;
  if (state.stage === 'out' || state.stage === 'error') set({stage: 'checking', text: 'Checking your relic…'});
  try {
    const L = lib(), me = new L.W.PublicKey(p.publicKey).toBytes();
    const [ach, rel] = await Promise.all([read(BASE, L.ACH), read(BASE, L.REL)]);
    if (n !== checking) return;
    const a = findAch(ach, me);
    if (a && a.flags === 2) {
      const r = newestRelic(rel, me);
      const kind = r ? KIND_NAMES[r.kind] || 'Relic' : 'Relic';
      return set({stage: 'have', kind, text: `Your ${kind} relic keeps a village in SmaranWorld.`});
    }
    if (a) return set({stage: 'ready', text: 'Your win is recorded. Draw your relic.'});
    const saved = await savedWin(L, me);
    if (n !== checking) return;
    if (saved && saved.points > 0) return set({stage: 'ready', text: 'You won an online match. Claim your relic and your village in SmaranWorld.'});
    // won on the rollup, but the profile has not been saved to Solana yet
    const live = G.SmaranProfile ? await G.SmaranProfile.find(p.publicKey).catch(() => null) : null;
    if (n !== checking) return;
    if (live && live.ludo && live.ludo.points > 0) {
      if (G.SmaranProfile) G.SmaranProfile.saveIfDue(L.W.Keypair.generate(), live).catch(() => {});
      return set({stage: 'saving', text: 'You won! Your win is being saved to Solana. Your relic can be claimed within the hour.'});
    }
    set({stage: 'none', text: 'Win an online match, all four tokens home, to earn a relic and a village in SmaranWorld.'});
  } catch {
    if (n === checking) set({stage: 'error', text: 'Could not check your relic right now.'});
  }
}

// ---------------------------------------------------------------- the claim, on the private rollup
async function teeUrl(p: any) {
  const res = await fetch(`${TEE}/auth/challenge?pubkey=${p.publicKey}`, {signal: AbortSignal.timeout(15000)});
  const {challenge} = await res.json();
  if (!challenge) throw new Error('MagicBlock did not answer. Try again.');
  const sig = p.signMessage(new TextEncoder().encode(challenge));
  const auth = await fetch(`${TEE}/auth/login`, {method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({pubkey: p.publicKey, challenge, signature: G.solanaWeb3.bs58 ? G.solanaWeb3.bs58.encode(sig) : b58(sig)}), signal: AbortSignal.timeout(15000)});
  const j = await auth.json();
  if (!j.token) throw new Error('MagicBlock sign-in was declined. Try again.');
  const url = `${TEE}?token=${encodeURIComponent(j.token)}`;
  const id = await rpc(url, 'getIdentity', []);
  if (id?.identity !== TEE_VALIDATOR) throw new Error('Safety stop: the private rollup is not the expected MagicBlock validator.');
  return url;
}
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58(bytes: Uint8Array) { let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b); let out = ''; while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; } for (const b of bytes) { if (b) break; out = '1' + out; } return out; }

async function send(url: string, p: any, ixs: any[], allow: number[] = []) {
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
      if (allow.includes(code)) return;
      const e: any = new Error(ERRORS[code] || 'That did not go through' + (code ? ` (code ${code})` : '') + '. Try again.');
      e.code = code;
      throw e;
    }
    if (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized') return;
  }
  throw new Error('No answer from MagicBlock yet. Try again in a moment.');
}

/** Claim Freeflow Winner, draw the relic with VRF and save both to Solana. */
export async function claim() {
  const p = Online.state.player as any;
  if (!p || state.stage === 'claiming') return;
  set({stage: 'claiming', text: 'Signing in to MagicBlock…'});
  try {
    const L = lib(), W = L.W, me = new W.PublicKey(p.publicKey), meB = me.toBytes();
    const k = (pubkey: any, isSigner: boolean, isWritable: boolean) => ({pubkey, isSigner, isWritable});
    const ix = (keys: any[], data: Uint8Array) => new W.TransactionInstruction({programId: L.PLAY, keys, data});
    const url = await teeUrl(p);
    let a = findAch(await read(url, L.ACH), meB);
    if (!a) {
      const saved = await savedWin(L, meB);
      if (!saved || saved.points === 0) throw new Error(ERRORS[6]);
      set({stage: 'claiming', text: 'Recording your win…'});
      await send(url, p, [ix([k(me, true, false), k(L.REG, false, false), ...L.ACH.map(x => k(x, false, true)), k(L.GROUPS[saved.group], false, false),
        k(L.PAGES[saved.group], false, false), k(L.MAGIC, false, false), k(L.CONTEXT, false, true), k(L.VAULT, false, true)], Uint8Array.of(7, ACH_LUDO, 0, saved.group, saved.rec))], [14]);
      for (let i = 0; i < 10 && !a; i++) { a = findAch(await read(url, L.ACH), meB); if (!a) await sleep(500); }
      if (!a) throw new Error('Your win was recorded but could not be read back. Try again.');
    }
    if (a.flags !== 2) {
      set({stage: 'claiming', text: 'Drawing your relic with MagicBlock VRF…'});
      await send(url, p, [ix([k(me, true, true), k(L.ACH[a.shard], false, true), k(L.IDENTITY, false, false), k(L.VRF, false, false), k(L.QUEUE, false, true),
        k(W.SystemProgram.programId, false, false), k(L.SLOT_HASHES, false, false), k(L.REG, false, false)], Uint8Array.of(8, a.slot & 255, a.slot >> 8))], [21]);
      for (let i = 0; i < 60; i++) { const x = findAch(await read(url, L.ACH), meB); if (x?.flags === 2) { a = x; break; } await sleep(1500); }
      if (a.flags !== 2) throw new Error('The relic draw has not come back yet. Press Claim again in a few seconds.');
    }
    const relic = newestRelic(await read(url, L.REL), meB);
    set({stage: 'claiming', text: 'Saving to Solana…'});
    const save = (acc: any) => send(url, p, [ix([k(me, true, false), k(acc, false, true), k(L.MAGIC, false, false), k(L.CONTEXT, false, true), k(L.VAULT, false, true)], Uint8Array.of(2))], [29, 33]).catch(() => {});
    await save(L.ACH[a.shard]);
    if (relic) await save(L.REL[relic.shard]);
    const kind = relic ? KIND_NAMES[relic.kind] || 'Relic' : 'Relic';
    set({stage: 'have', kind, text: `Your ${kind} relic keeps a village in SmaranWorld. It can take a minute to show there.`});
  } catch (e: any) {
    set({stage: 'error', text: e.message || String(e)});
  }
}

export const Relic = {
  get state() { return state; },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  refresh, claim,
};

// check again whenever the signed-in player changes, and after a finished online match
let lastKey: string | null = null, lastPhase = '';
Online.subscribe(() => {
  const s = Online.state, key = s.player ? s.player.publicKey : null;
  const phase = s.t ? s.t.phase : '';
  if (key !== lastKey) { lastKey = key; refresh(); }
  else if (phase === 'finished' && lastPhase !== 'finished') setTimeout(refresh, 4000);
  lastPhase = phase;
});
G.LudoRelic = Relic;
