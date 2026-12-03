'use strict';
// Sets up a fresh Smaran deployment after its programs are deployed: the registry's first groups, the save fund and
// Ludo Freeflow's tables and leaderboard, each delegated to the network's public rollup. When the network file names
// Magic Over's programs (GAME, BOARD, PLAY), also its 8 match tables with their private ball accounts, its leaderboard
// and the relic ledger, delegated to the private rollup. Safe to run again: steps already done are skipped. Used for
// the mainnet rehearsal on Devnet and for mainnet itself.
//
// usage: node setup.js <network.json> <operator keypair json> [--steps 1] [--dry-run]
//   network.json: the same file netgen.py reads, plus "baseUrl" and "erUrl" (see MAINNET.md)
//   --steps N: open registry steps 0..N-1 (step 0 = 140 places, steps 0-1 = 420). Default 1.
//   --dry-run: print what would be done and what it costs, send nothing.
//   --privacy: set up the privacy of every Magic Over match table again (done once, right after delegating).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
// the packages installed for the refill script (npm install in programs/save-fund/refill), unless found nearer
const need = name => require(require.resolve(name, { paths: [__dirname, path.join(__dirname, '../programs/save-fund/refill')] }));
const web3 = need('@solana/web3.js');
const nacl = need('tweetnacl');
const bs58m = need('bs58'), bs58 = bs58m.default || bs58m;
const { PublicKey, Keypair, Connection, Transaction, TransactionInstruction, SystemProgram } = web3;

const args = process.argv.slice(2);
const net = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const op = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(args[1], 'utf8'))));
const STEPS = Number(args.includes('--steps') ? args[args.indexOf('--steps') + 1] : 1);
const DRY = args.includes('--dry-run');
const PRIVACY = args.includes('--privacy'); // set up every match table's privacy again (safe: only the secret changes)
for (const k of ['baseUrl', 'erUrl', 'PUBLIC_ROLLUP', 'ADMIN', 'REGISTRY', 'LUDO']) if (!net[k]) throw new Error(`${args[0]} has no ${k}`);
if (net.ADMIN !== op.publicKey.toBase58()) throw new Error(`the keypair is ${op.publicKey.toBase58()}, but the programs were built for operator ${net.ADMIN}`);

const DELEGATION = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const VALIDATOR = new PublicKey(net.PUBLIC_ROLLUP), REGISTRY = new PublicKey(net.REGISTRY), LUDO = new PublicKey(net.LUDO);
const SAVE_FUND = net.SAVE_FUND ? new PublicKey(net.SAVE_FUND) : null;
const base = new Connection(net.baseUrl, 'confirmed'), er = new Connection(net.erUrl, 'confirmed');
const has = key => net[key] && net[key] !== 'none';
const MAGIC_OVER = has('GAME') || has('BOARD') || has('PLAY');
if (MAGIC_OVER) for (const key of ['GAME', 'BOARD', 'PLAY', 'PRIVATE_ROLLUP', 'teeUrl']) if (!has(key)) throw new Error(`${args[0]}: Magic Over needs ${key} too`);
const NO_TIMED_COMMITS = 0xffffffff;
const SHARD_SIZE = 64 + 35 * 288, RESERVE = 25 * 1_000_000; // 25 saves at MagicBlock's announced 0.001 SOL
const TABLE_SIZE = 512, BOARD_SIZE = 16 + 160 * 56, BOARD_IDX = 255, NTABLES = 8;
const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; };
const u64 = v => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; };
const pda = (seeds, program) => PublicKey.findProgramAddressSync(seeds, program)[0];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const k = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });
let spent = 0;

async function send(label, ixs) {
  if (DRY) { console.log(`  would send: ${label}`); return; }
  const before = await base.getBalance(op.publicKey);
  const tx = new Transaction().add(web3.ComputeBudgetProgram.setComputeUnitLimit({ units: 200000 }), ...ixs);
  const sig = await web3.sendAndConfirmTransaction(base, tx, [op], { commitment: 'confirmed' });
  const cost = (before - await base.getBalance(op.publicKey)) / 1e9;
  spent += cost;
  console.log(`  ${label}: ${sig} (${cost.toFixed(4)} SOL)`);
}
function delegateKeys(account, program) {
  return [k(op.publicKey, true, true), k(account, false, true), k(program, false, false),
    k(pda([Buffer.from('buffer'), account.toBuffer()], program), false, true),
    k(pda([Buffer.from('delegation'), account.toBuffer()], DELEGATION), false, true),
    k(pda([Buffer.from('delegation-metadata'), account.toBuffer()], DELEGATION), false, true),
    k(DELEGATION, false, false), k(SystemProgram.programId, false, false)];
}
async function onRollup(account, owner, rollup = er) {
  if (DRY) return true;
  for (let t = 0; t < 30; t++) {
    const a = await rollup.getAccountInfo(account).catch(() => null);
    if (a && a.owner.equals(owner)) return true;
    await sleep(2000);
  }
  return false;
}
// create (if missing) and delegate (if still on Solana) one account
// rollup: where to look for the account afterwards; null for a private account the rollup does not show anyone.
// Returns true when this run delegated it.
async function place(label, account, program, init, delegate, rollup = er) {
  let info = await base.getAccountInfo(account), delegated = false;
  if (!info) { await send(`${label} created`, [await init()]); info = DRY ? { owner: program } : await base.getAccountInfo(account); }
  if (info.owner.equals(program)) { await send(`${label} delegated`, [delegate()]); delegated = true; }
  else if (!info.owner.equals(DELEGATION)) throw new Error(`${label} ${account.toBase58()} is owned by ${info.owner.toBase58()}`);
  const where = DRY ? '(dry run)' : rollup === null ? 'is delegated (private: the rollup shows it to no one)'
    : await onRollup(account, program, rollup) ? 'is on the rollup' : 'is NOT on the rollup yet';
  console.log(`${label} ${account.toBase58()} ${where}`);
  return delegated;
}

// ---------------------------------------------------------------- Magic Over (private rollup)
// The private rollup answers only signed-in callers: sign its challenge with the operator key.
async function teeConnection() {
  const res = await fetch(`${net.teeUrl}/auth/challenge?pubkey=${op.publicKey.toBase58()}`);
  const { challenge } = await res.json();
  if (!challenge) throw new Error('the private rollup gave no sign-in challenge');
  const signature = bs58.encode(nacl.sign.detached(Buffer.from(challenge, 'utf8'), op.secretKey));
  const login = await fetch(`${net.teeUrl}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pubkey: op.publicKey.toBase58(), challenge, signature }) });
  const { token, error } = await login.json();
  if (!token) throw new Error('private rollup sign-in failed: ' + (error || login.status));
  const conn = new Connection(`${net.teeUrl}?token=${encodeURIComponent(token)}`, 'confirmed');
  const id = (await (await fetch(conn.rpcEndpoint, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getIdentity' }) })).json()).result?.identity;
  if (id !== net.PRIVATE_ROLLUP) throw new Error(`${net.teeUrl} is validator ${id}, not ${net.PRIVATE_ROLLUP}`);
  return conn;
}
// a transaction on a rollup: free, signed by the operator
async function sendOn(conn, label, ixs) {
  if (DRY) { console.log(`  would send on the private rollup: ${label}`); return; }
  const tx = new Transaction().add(...ixs);
  tx.feePayer = op.publicKey;
  tx.recentBlockhash = (await conn.getLatestBlockhash('confirmed')).blockhash;
  tx.sign(op);
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false, preflightCommitment: 'confirmed' });
  for (let t = 0; t < 40; t++) {
    const st = (await conn.getSignatureStatuses([sig])).value[0];
    if (st && st.err) throw new Error(`${label} failed: ${JSON.stringify(st.err)}`);
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) { console.log(`  ${label}: ${sig}`); return; }
    await sleep(500);
  }
  throw new Error(`${label}: not confirmed`);
}
async function magicOver() {
  const GAME = new PublicKey(net.GAME), BOARD = new PublicKey(net.BOARD), PLAY = new PublicKey(net.PLAY);
  const TEE = new PublicKey(net.PRIVATE_ROLLUP);
  const ACL = new PublicKey('ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1');
  const VAULT = new PublicKey('MagicVau1t999999999999999999999999999999999');
  const MAGIC = new PublicKey('Magic11111111111111111111111111111111111111');
  for (const [name, id] of [['game', GAME], ['leaderboard', BOARD], ['relics', PLAY]]) {
    const a = await base.getAccountInfo(id);
    if (!a || !a.executable) throw new Error(`${name} program ${id.toBase58()} is not deployed on ${net.baseUrl}`);
  }
  const tee = DRY ? null : await teeConnection();
  const rent = n => base.getMinimumBalanceForRentExemption(n);
  const toTee = (which, extra = []) => Buffer.concat([Buffer.from(which), Buffer.from([1]), TEE.toBuffer(), ...extra]);
  // 4. match tables 0..7: public state and private ball, both on the private rollup; then the ball's permission
  //    (only the current bowler may read it) and a fresh secret, set on the rollup
  const [stateRent, ballRent] = [await rent(384), await rent(96)];
  for (let i = 0; i < NTABLES; i++) {
    const state = pda([Buffer.from('so-table'), Buffer.from([i])], GAME), ball = pda([Buffer.from('so-ball'), Buffer.from([i])], GAME);
    const init = () => new TransactionInstruction({ programId: GAME, keys: [k(op.publicKey, true, true), k(state, false, true), k(ball, false, true), k(SystemProgram.programId, false, false)],
      data: Buffer.concat([Buffer.from([0, i]), u64(stateRent + 1_000_000), u64(ballRent + 2_500_000)]) });
    if (!await base.getAccountInfo(state)) await send(`match table ${i} created`, [init()]);
    let fresh = false;
    for (const [which, acct] of [[0, state], [1, ball]])
      fresh = await place(`match table ${i} ${which ? 'ball' : 'state'}`, acct, GAME, init,
        () => new TransactionInstruction({ programId: GAME, keys: delegateKeys(acct, GAME), data: toTee([1, i, which], [u32(NO_TIMED_COMMITS)]) }), which ? null : tee) || fresh;
    // The permission is private too, so a later run cannot see it: set it up right after delegating, or with --privacy.
    const permission = pda([Buffer.from('permission:'), ball.toBuffer()], ACL);
    if (!fresh && !PRIVACY) continue;
    await sendOn(tee, `match table ${i} privacy`, [new TransactionInstruction({ programId: GAME,
      keys: [k(op.publicKey, true, false), k(ball, false, true), k(permission, false, true), k(VAULT, false, true), k(MAGIC, false, false), k(ACL, false, false)],
      data: Buffer.concat([Buffer.from([2, i]), crypto.randomBytes(32)]) })]);
  }
  // 5. the friend leaderboard (board 0)
  const board = pda([Buffer.from('mo-board'), Buffer.from([0])], BOARD);
  await place('magic over leaderboard', board, BOARD,
    async () => new TransactionInstruction({ programId: BOARD, keys: [k(op.publicKey, true, true), k(board, false, true), k(SystemProgram.programId, false, false)],
      data: Buffer.concat([Buffer.from([0, 0]), u64(await rent(10208) + RESERVE)]) }),
    () => new TransactionInstruction({ programId: BOARD, keys: delegateKeys(board, BOARD), data: toTee([1, 0, 0], [u32(NO_TIMED_COMMITS)]) }), tee);
  // 6. the relic ledger: registry and 4 + 4 shards, saved every 30 s; then Magic Over registered and the odds frozen
  const PLAY_COMMIT_MS = 30000;
  const ledger = [[0, 0, pda([Buffer.from('play-reg')], PLAY), 512]];
  for (let i = 0; i < 4; i++) ledger.push([1, i, pda([Buffer.from('play-ach'), Buffer.from([i])], PLAY), 10240], [2, i, pda([Buffer.from('play-rel'), Buffer.from([i])], PLAY), 10240]);
  for (const [kind, i, acct, size] of ledger)
    await place(`relic ledger ${['registry', 'achievements', 'relics'][kind]}${kind ? ' ' + i : ''}`, acct, PLAY,
      async () => new TransactionInstruction({ programId: PLAY, keys: [k(op.publicKey, true, true), k(acct, false, true), k(SystemProgram.programId, false, false)],
        data: Buffer.concat([Buffer.from([0, kind, i]), u64(await rent(size) + RESERVE)]) }),
      () => new TransactionInstruction({ programId: PLAY, keys: delegateKeys(acct, PLAY), data: toTee([1, kind, i], [u32(PLAY_COMMIT_MS)]) }), tee);
  const reg = ledger[0][2];
  const regData = DRY ? null : (await tee.getAccountInfo(reg)).data;
  const game = Buffer.concat([Buffer.from('magic-over'), Buffer.alloc(6)]);
  if (regData && regData[49] >= 1 && regData.subarray(64, 80).equals(game)) console.log('relics: Magic Over already registered');
  else await sendOn(tee, 'relics: Magic Over registered', [new TransactionInstruction({ programId: PLAY,
    keys: [k(op.publicKey, true, false), k(reg, false, true)], data: Buffer.concat([Buffer.from([4]), game, GAME.toBuffer(), Buffer.from([1])]) })]);
  if (regData && regData[48] === 1) { console.log('relics: odds already frozen'); return; }
  // the Devnet odds: kind 1 common 60%, 2 rare 30%, 3 epic 9%, 4 legendary 1% (basis points)
  const odds = [[1, 0, 6000], [2, 1, 3000], [3, 2, 900], [4, 3, 100]];
  await sendOn(tee, 'relics: odds set', [new TransactionInstruction({ programId: PLAY, keys: [k(op.publicKey, true, false), k(reg, false, true)],
    data: Buffer.concat([Buffer.from([5, odds.length]), ...odds.map(([kd, r, w]) => Buffer.concat([Buffer.from([kd, r]), Buffer.from(Uint16Array.of(w).buffer)]))]) })]);
  await sendOn(tee, 'relics: odds frozen', [new TransactionInstruction({ programId: PLAY, keys: [k(op.publicKey, true, false), k(reg, false, true)], data: Buffer.from([6]) })]);
}

(async () => {
  const shardRent = await base.getMinimumBalanceForRentExemption(SHARD_SIZE);
  const tableRent = await base.getMinimumBalanceForRentExemption(TABLE_SIZE);
  const boardRent = await base.getMinimumBalanceForRentExemption(BOARD_SIZE);
  console.log(`operator ${op.publicKey.toBase58()}, balance ${(await base.getBalance(op.publicKey)) / 1e9} SOL${DRY ? ' (dry run)' : ''}`);
  for (const [name, id] of [['registry', REGISTRY], ['ludo', LUDO], ['save fund', SAVE_FUND]]) {
    if (!id) continue;
    const a = await base.getAccountInfo(id);
    if (!a || !a.executable) throw new Error(`${name} program ${id.toBase58()} is not deployed on ${net.baseUrl}`);
  }
  // 1. registry groups: step 0 has 4, step g has 4 << g
  for (let g = 0; g < STEPS; g++) {
    for (let i = 0; i < (4 << g); i++) {
      const seeds = g === 0 ? [Buffer.from('sabha-reg'), Buffer.from([i])] : [Buffer.from('sabha-reg'), Buffer.from([g]), Buffer.from([i])];
      const shard = pda(seeds, REGISTRY);
      await place(`registry ${g}.${i}`, shard, REGISTRY,
        () => new TransactionInstruction({ programId: REGISTRY, keys: [k(op.publicKey, true, true), k(shard, false, true), k(SystemProgram.programId, false, false)],
          data: Buffer.concat([Buffer.from([0, i]), u64(shardRent + RESERVE), ...(g ? [Buffer.from([g])] : [])]) }),
        () => new TransactionInstruction({ programId: REGISTRY, keys: delegateKeys(shard, REGISTRY),
          data: Buffer.concat([Buffer.from([3, i, 1]), VALIDATOR.toBuffer(), u32(NO_TIMED_COMMITS)]) }));
    }
  }
  // 2. the save fund (lives on Solana, never delegated)
  if (SAVE_FUND) {
    const fund = pda([Buffer.from('smaran-save-fund')], SAVE_FUND);
    if (await base.getAccountInfo(fund)) console.log(`save fund ${fund.toBase58()} exists`);
    else await send(`save fund ${fund.toBase58()} created`, [new TransactionInstruction({ programId: SAVE_FUND,
      keys: [k(op.publicKey, true, true), k(fund, false, true), k(SystemProgram.programId, false, false)], data: Buffer.from([0]) })]);
  }
  // 3. Ludo tables 0..7 and the leaderboard (index 255)
  for (const i of [...Array(NTABLES).keys(), BOARD_IDX]) {
    const table = pda([Buffer.from('lf-table'), Buffer.from([i])], LUDO);
    const rent = i === BOARD_IDX ? boardRent : tableRent;
    await place(i === BOARD_IDX ? 'ludo leaderboard' : `ludo table ${i}`, table, LUDO,
      () => new TransactionInstruction({ programId: LUDO, keys: [k(op.publicKey, true, true), k(table, false, true), k(SystemProgram.programId, false, false)],
        data: Buffer.concat([Buffer.from([0, i]), u64(rent)]) }),
      () => new TransactionInstruction({ programId: LUDO, keys: delegateKeys(table, LUDO), data: Buffer.concat([Buffer.from([1, i]), u32(NO_TIMED_COMMITS)]) }));
  }
  if (MAGIC_OVER) await magicOver();
  console.log(`done. spent ${spent.toFixed(4)} SOL, operator balance ${(await base.getBalance(op.publicKey)) / 1e9} SOL`);
})().catch(e => { console.error('STOPPED:', e.message, (e.logs || []).join('\n')); process.exit(1); });
