/* Smaran profiles: read and write a player's profile (programs/profile) on MagicBlock's devnet rollup.
 * Load after login/smaran.js. Defines globalThis.SmaranProfile. Every transaction here costs the player 0 SOL.
 *
 *   SmaranProfile.readAll()            every profile, newest data from the rollup (Sovereign Vale in the profile itself,
 *                                      Sector Siege and Ludo Freeflow from the game pages)
 *   SmaranProfile.magicOver()          Magic Over's totals by player key (base58), from its own leaderboard as saved on
 *                                      Solana (Magic Over runs on another rollup, so it keeps its results there)
 *   SmaranProfile.find(key)            one player's profile (key: base58), or null
 *   SmaranProfile.ensure(player)       the signed-in player's profile, made first if there is none
 *   SmaranProfile.setDynasty(player, profile, d)   home dynasty: 0 none, 1..7 (SmaranProfile.HOUSES[d - 1])
 *   SmaranProfile.saveIfDue(player, profile)        asks the profile's group and game page to save themselves to Solana
 *                                                   (each at most once an hour, when it has changes)
 * `player` is what Smaran.signIn / signUp return (name, keypair()), or a player from SmaranConnect (name, publicKey,
 * signTransaction), which asks for approval in the sign-in window. saveIfDue also takes a plain Keypair (a session key),
 * since anyone may ask a group to save. */
(() => {
  'use strict';
  const W = globalThis.solanaWeb3, S = globalThis.SabhaSol;
  if (!W || !S) throw new Error('SmaranProfile: load login/smaran.js first.');
  // profiles live on Devnet only for now: a page built for another network (SMARAN_CONFIG) gets no SmaranProfile
  // unless that network names its own profile program, so no game there writes to a Devnet address
  const NET = globalThis.SMARAN_CONFIG;
  if (NET && NET.network && NET.network !== 'devnet' && !NET.profileProgram) return;
  const CFG = Object.assign({program: (NET && NET.profileProgram) || '6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem'}, globalThis.PROFILE_CONFIG || {});
  const ER = S.DEFAULT_ER, BASE = S.DEFAULT_BASE;
  const PROGRAM = new W.PublicKey(CFG.program);
  const MAGIC_PROGRAM = new W.PublicKey('Magic11111111111111111111111111111111111111');
  const MAGIC_CONTEXT = new W.PublicKey('MagicContext1111111111111111111111111111111');
  const FEE_VAULT = new W.PublicKey('5SRuhQybZ3FqmymaxoipqnieGZ5bNnrQqYwUZSRoCCZQ'); // MagicBlock's fee vault for the devnet rollup
  const te = new TextEncoder(), td = new TextDecoder();
  const NGROUPS = 8, HEADER = 64, REC = 128, RECS = 79, SAVE_EVERY = 3600;
  const GROUPS = Array.from({length: NGROUPS}, (_, i) => W.PublicKey.findProgramAddressSync([te.encode('smaran-profile'), Uint8Array.of(i)], PROGRAM)[0]);
  // game pages: page g holds 64 bytes for each record of group g, 16 per game (Sector Siege first)
  const PREC = 64, SLOT = 16, KIND_PAGE = 1;
  const PAGES = Array.from({length: NGROUPS}, (_, i) => W.PublicKey.findProgramAddressSync([te.encode('smaran-profile-p'), Uint8Array.of(i)], PROGRAM)[0]);
  // Sovereign Vale's houses, in the game's order (the home dynasty is 1 + this index)
  const HOUSES = ['House Veridia', 'House Ironcrest', 'House Windsteppe', 'House Fjordmark', 'House Aurelia', 'House Surajgarh', 'House Soltlan'];
  const conn = new W.Connection(ER, 'confirmed');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ERRORS = {30: 'That username is not registered to this account.', 17: 'All profile places are taken right now.', 33: 'That profile is not yours.', 39: 'Pick a dynasty from the list.'};

  /** one game's results in a page entry (game slot 0: Sector Siege) */
  function gameSlot(p, rec, slot) {
    if (!p) return {played: 0, won: 0, points: 0, soloPlayed: 0, soloWon: 0, lastMatch: 0};
    const v = new DataView(p.buffer, p.byteOffset + HEADER + rec * PREC + slot * SLOT, SLOT);
    return {played: v.getUint16(0, true), won: v.getUint16(2, true), points: v.getUint32(4, true), soloPlayed: v.getUint16(8, true), soloWon: v.getUint16(10, true), lastMatch: v.getUint32(12, true)};
  }
  function parse(d, group, rec, page) {
    const o = HEADER + rec * REC;
    if (!(d[o + 65] & 1)) return null;
    const v = new DataView(d.buffer, d.byteOffset + o, REC);
    const u16 = (x) => v.getUint16(x, true), u32 = (x) => v.getUint32(x, true);
    const houses = Array.from({length: 7}, (_, h) => ({played: u16(88 + h * 4), won: u16(90 + h * 4)}));
    return {
      group,
      rec,
      owner: new W.PublicKey(d.subarray(o, o + 32)).toBase58(),
      name: td.decode(d.subarray(o + 33, o + 33 + Math.min(32, d[o + 32]))),
      dynasty: d[o + 66],
      joined: u32(68),
      vale: {played: u16(72), won: u16(74), points: u32(76), soloPlayed: u16(80), soloWon: u16(82), lastMatch: u32(84), houses},
      siege: gameSlot(page, rec, 0),
      ludo: gameSlot(page, rec, 1),
    };
  }
  function groupState(d) {
    const v = new DataView(d.buffer, d.byteOffset, HEADER);
    return {unsaved: d[12] === 1, saved: v.getUint32(16, true), used: v.getUint16(10, true)};
  }
  /** [groups, pages]: account data from the rollup, null for one that is not there */
  async function readAccounts() {
    const infos = await conn.getMultipleAccountsInfo([...GROUPS, ...PAGES], 'confirmed');
    const ds = infos.map((a) => (a && a.owner.equals(PROGRAM) ? new Uint8Array(a.data) : null));
    return [ds.slice(0, NGROUPS), ds.slice(NGROUPS)];
  }
  async function readGroups() {
    return (await readAccounts())[0];
  }
  async function readAll() {
    const [gs, ps] = await readAccounts();
    const out = [];
    gs.forEach((d, g) => {
      if (!d) return;
      for (let r = 0; r < RECS; r++) {
        const p = parse(d, g, r, ps[g]);
        if (p) out.push(p);
      }
    });
    return out;
  }
  async function find(key) {
    return (await readAll()).find((p) => p.owner === key) || null;
  }

  /** one shape for every kind of player: {publicKey, sign(tx)} */
  function signerOf(p) {
    if (p instanceof W.Keypair) return {publicKey: p.publicKey, sign: async (tx) => { tx.sign(p); }};
    if (p && typeof p.keypair === 'function') {
      const kp = p.keypair();
      return {publicKey: kp.publicKey, sign: async (tx) => { tx.sign(kp); }};
    }
    if (p && typeof p.signTransaction === 'function') {
      return {publicKey: new W.PublicKey(p.publicKey), sign: async (tx) => { await p.signTransaction(tx); }};
    }
    throw new Error('SmaranProfile: unknown player');
  }

  let nonce = 0;
  async function send(signer, keys, data) {
    nonce = (nonce + 1) % 4096;
    const tx = new W.Transaction().add(
      W.ComputeBudgetProgram.setComputeUnitLimit({units: 400_000 + nonce}),
      new W.TransactionInstruction({programId: PROGRAM, keys, data}),
    );
    tx.feePayer = signer.publicKey;
    tx.recentBlockhash = (await conn.getLatestBlockhash('confirmed')).blockhash;
    await signer.sign(tx);
    const raw = tx.serialize();
    const sig = await conn.sendRawTransaction(raw, {skipPreflight: true});
    const end = Date.now() + 20000;
    let sentAt = Date.now();
    while (Date.now() < end) {
      const st = (await conn.getSignatureStatuses([sig])).value[0];
      if (st) {
        if (st.err) {
          const c = st.err?.InstructionError?.[1]?.Custom;
          throw new Error(ERRORS[c] || 'The profile could not be saved. Try again.');
        }
        if (st.confirmationStatus) return sig;
      }
      if (Date.now() - sentAt > 2000) {
        sentAt = Date.now();
        conn.sendRawTransaction(raw, {skipPreflight: true}).catch(() => {});
      }
      await sleep(200);
    }
    throw new Error('The profile did not reach the network. Check your connection and try again.');
  }
  const k = (pubkey, isSigner, isWritable) => ({pubkey, isSigner, isWritable});

  async function ensure(player) {
    const kp = signerOf(player);
    const mine = kp.publicKey.toBase58();
    const have = await find(mine);
    if (have) return have;
    const name = te.encode(player.name);
    const reg = new W.PublicKey((await S.lookup(player.name, {erUrl: ER, baseUrl: BASE})).shard);
    const data = new Uint8Array(2 + name.length);
    data[0] = 2;
    data[1] = name.length;
    data.set(name, 2);
    await send(kp, [k(kp.publicKey, true, false), ...GROUPS.map((g) => k(g, false, true)), k(reg, false, false)], data);
    for (let i = 0; i < 10; i++) {
      const p = await find(mine);
      if (p) return p;
      await sleep(400);
    }
    throw new Error('The profile was made but could not be read yet. Reload in a moment.');
  }

  async function setDynasty(player, profile, d) {
    const kp = signerOf(player);
    await send(kp, [k(kp.publicKey, true, false), k(GROUPS[profile.group], false, true)], Uint8Array.of(3, profile.group, profile.rec, d));
    return find(kp.publicKey.toBase58());
  }

  /** a group saves itself to Solana at most once an hour, when it has changes; anyone may ask */
  async function saveIfDue(player, profile) {
    const [gs, ps] = await readAccounts();
    const kp = signerOf(player);
    const due = (d) => {
      if (!d) return false;
      const st = groupState(d);
      return st.unsaved && Date.now() / 1000 - st.saved >= SAVE_EVERY;
    };
    const g = profile.group;
    const saveKeys = (acc) => [k(kp.publicKey, true, false), k(acc, false, true), k(MAGIC_PROGRAM, false, false), k(MAGIC_CONTEXT, false, true), k(FEE_VAULT, false, true)];
    let saved = false;
    if (due(gs[g])) {
      await send(kp, saveKeys(GROUPS[g]), Uint8Array.of(4, g));
      saved = true;
    }
    if (due(ps[g])) {
      await send(kp, saveKeys(PAGES[g]), Uint8Array.of(4, g, KIND_PAGE));
      saved = true;
    }
    return saved;
  }

  // Magic Over's leaderboard (programs/leaderboard), as last saved on Solana: friend matches only, a win 3 points, a draw 1
  const MO_BOARD = new W.PublicKey(CFG.magicOverBoard || 'AbHYLgyXTPC5bUoP1UdZmC8zAVbmddPKGCEjrk4MeJcC');
  const MO_PROGRAM = CFG.magicOverBoardProgram || 'BcS2Gb1Gihfzqs1UkViNnbQzjGcCGyvXu81VhwsFrUzU';
  const DELEGATION = 'DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh';
  const baseConn = new W.Connection(BASE, 'confirmed');
  async function magicOver() {
    const out = new Map();
    const a = await baseConn.getAccountInfo(MO_BOARD, 'confirmed');
    if (!a || ![MO_PROGRAM, DELEGATION].includes(a.owner.toBase58())) return out;
    const d = new Uint8Array(a.data);
    if (d.length !== 10208 || td.decode(d.subarray(0, 8)) !== 'MOBOARD1' || (d[8] !== 1 && d[8] !== 2)) return out;
    const v = new DataView(d.buffer, d.byteOffset, d.byteLength), v2 = d[8] === 2, count = Math.min(140, v.getUint16(10, true));
    for (let i = 0; i < count; i++) {
      const o = 128 + i * 72;
      const [wins, losses, draws] = v2 ? [56, 58, 60].map((f) => v.getUint16(o + f, true)) : [56, 60, 64].map((f) => v.getUint32(o + f, true));
      const row = {wins, losses, draws, played: wins + losses + draws, points: wins * 3 + draws};
      if (v2) Object.assign(row, {runs: v.getUint16(o + 62, true), fours: v.getUint16(o + 64, true), sixes: v.getUint16(o + 66, true), wickets: v.getUint16(o + 68, true)});
      out.set(new W.PublicKey(d.subarray(o, o + 32)).toBase58(), row);
    }
    return out;
  }

  async function groupInfo(g) {
    const d = (await readGroups())[g];
    return d ? groupState(d) : null;
  }

  globalThis.SmaranProfile = Object.freeze({PROGRAM: CFG.program, GROUPS: GROUPS.map((g) => g.toBase58()), PAGES: PAGES.map((g) => g.toBase58()), HOUSES, readAll, find, ensure, setDynasty, saveIfDue, groupInfo, magicOver});
})();
