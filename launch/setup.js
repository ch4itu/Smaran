'use strict';
// Sets up a fresh Smaran deployment after its programs are deployed: the registry's first groups, the save fund and
// Ludo Freeflow's tables and leaderboard, each delegated to the network's public rollup. Safe to run again: steps
// already done are skipped. Used for the mainnet rehearsal on Devnet and for mainnet itself.
//
// usage: node setup.js <network.json> <operator keypair json> [--steps 1] [--svarga] [--dry-run]
//   network.json: the same file netgen.py reads, plus "baseUrl" and "erUrl" (see MAINNET.md)
//   --steps N: open registry steps 0..N-1 (step 0 = 140 places, steps 0-1 = 420). Default 1.
//   --svarga: also Svarga's accounts in the SmaranWorld program (room 1, chat 1 and the 12 villa accounts). Needs the
//             SmaranWorld program upgraded with instruction 9 (SetVilla) first. Off by default.
//   --offices N: with --svarga, also Svarga's office directory and its first N office accounts (about 0.082 SOL each,
//             reserve included). Needs the SmaranWorld program with instructions 16 to 21.
//   --dry-run: print what would be done and what it costs, send nothing.
const fs = require('fs');
const web3 = require('@solana/web3.js');
const { PublicKey, Keypair, Connection, Transaction, TransactionInstruction, SystemProgram } = web3;

const args = process.argv.slice(2);
const net = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const op = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(args[1], 'utf8'))));
const STEPS = Number(args.includes('--steps') ? args[args.indexOf('--steps') + 1] : 1);
const DRY = args.includes('--dry-run');
const SVARGA = args.includes('--svarga');
for (const k of ['baseUrl', 'erUrl', 'PUBLIC_ROLLUP', 'ADMIN', 'REGISTRY', 'LUDO']) if (!net[k]) throw new Error(`${args[0]} has no ${k}`);
if (net.ADMIN !== op.publicKey.toBase58()) throw new Error(`the keypair is ${op.publicKey.toBase58()}, but the programs were built for operator ${net.ADMIN}`);

const DELEGATION = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const VALIDATOR = new PublicKey(net.PUBLIC_ROLLUP), REGISTRY = new PublicKey(net.REGISTRY), LUDO = new PublicKey(net.LUDO);
const SAVE_FUND = net.SAVE_FUND ? new PublicKey(net.SAVE_FUND) : null;
const VEGAM = net.VEGAM && net.VEGAM !== 'none' ? new PublicKey(net.VEGAM) : null; // Market Ludo
const PLAY = net.PLAY && net.PLAY !== 'none' ? new PublicKey(net.PLAY) : null; // achievements and relics
const CITY = net.CITY && net.CITY !== 'none' ? new PublicKey(net.CITY) : null; // SmaranWorld
const ADS = net.ADS && net.ADS !== 'none' ? new PublicKey(net.ADS) : null; // billboards and banners
const base = new Connection(net.baseUrl, 'confirmed'), er = new Connection(net.erUrl, 'confirmed');
const NO_TIMED_COMMITS = 0xffffffff;
const SHARD_SIZE = 64 + 35 * 288, RESERVE = 25 * 1_000_000; // 25 saves at MagicBlock's announced 0.001 SOL
const BOARD_RESERVE = 300_000_000; // the Ludo leaderboard's save reserve
const TABLE_SIZE = 512, BOARD_SIZE = 16 + 160 * 56, BOARD_IDX = 255, NTABLES = 8;
// Market Ludo: 4 player groups and the race board. They save to Solana at most once a day each (mainnet build).
// A group's reserve of 0.1 SOL is 100 daily saves at MagicBlock's announced 0.001 SOL fee (1,000 at today's).
const VEGAM_GROUP_SIZE = 64 + 79 * 128, VEGAM_BOARD_SIZE = 64 + 8 * 600, VEGAM_GROUP_RESERVE = 100_000_000, VEGAM_BOARD_RESERVE = RESERVE;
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
// Registry shards are delegated with the registry's home payer, so the delegation's rent comes from the program itself
// and anyone can bring a shard back to Solana if the rollup stops for good, with no key (registry instructions 7 and 8).
function delegateKeys(account, program) {
  const keys = [k(op.publicKey, true, true), k(account, false, true), k(program, false, false),
    k(pda([Buffer.from('buffer'), account.toBuffer()], program), false, true),
    k(pda([Buffer.from('delegation'), account.toBuffer()], DELEGATION), false, true),
    k(pda([Buffer.from('delegation-metadata'), account.toBuffer()], DELEGATION), false, true),
    k(DELEGATION, false, false), k(SystemProgram.programId, false, false)];
  if (program.equals(REGISTRY)) keys.push(k(pda([Buffer.from('sabha-home-payer')], REGISTRY), false, true));
  if (PLAY && program.equals(PLAY)) keys.push(k(pda([Buffer.from('play-home-payer')], PLAY), false, true));
  return keys;
}
async function onRollup(account, owner) {
  if (DRY) return true;
  for (let t = 0; t < 30; t++) {
    const a = await er.getAccountInfo(account).catch(() => null);
    if (a && a.owner.equals(owner)) return true;
    await sleep(2000);
  }
  return false;
}
// create (if missing) and delegate (if still on Solana) one account
async function place(label, account, program, init, delegate) {
  let info = await base.getAccountInfo(account);
  if (!info) { await send(`${label} created`, [init()]); info = DRY ? { owner: program } : await base.getAccountInfo(account); }
  if (info.owner.equals(program)) await send(`${label} delegated`, [delegate()]);
  else if (!info.owner.equals(DELEGATION)) throw new Error(`${label} ${account.toBase58()} is owned by ${info.owner.toBase58()}`);
  console.log(`${label} ${account.toBase58()} ${DRY ? '(dry run)' : await onRollup(account, program) ? 'is on the rollup' : 'is NOT on the rollup yet'}`);
}

(async () => {
  const shardRent = await base.getMinimumBalanceForRentExemption(SHARD_SIZE);
  const tableRent = await base.getMinimumBalanceForRentExemption(TABLE_SIZE);
  const boardRent = await base.getMinimumBalanceForRentExemption(BOARD_SIZE);
  console.log(`operator ${op.publicKey.toBase58()}, balance ${(await base.getBalance(op.publicKey)) / 1e9} SOL${DRY ? ' (dry run)' : ''}`);
  for (const [name, id] of [['registry', REGISTRY], ['ludo', LUDO], ['save fund', SAVE_FUND], ['market ludo', VEGAM], ['play', PLAY], ['smaranworld', CITY], ['ads', ADS]]) {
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
    // the leaderboard saves to Solana (at most once a day) from its own reserve: 0.3 SOL is 300 saves at MagicBlock's
    // announced 0.001 SOL fee, about 10 months of daily saves (3,000 saves, about 8 years, at today's 0.0001)
    const rent = i === BOARD_IDX ? boardRent + BOARD_RESERVE : tableRent;
    await place(i === BOARD_IDX ? 'ludo leaderboard' : `ludo table ${i}`, table, LUDO,
      () => new TransactionInstruction({ programId: LUDO, keys: [k(op.publicKey, true, true), k(table, false, true), k(SystemProgram.programId, false, false)],
        data: Buffer.concat([Buffer.from([0, i]), u64(rent)]) }),
      () => new TransactionInstruction({ programId: LUDO, keys: delegateKeys(table, LUDO), data: Buffer.concat([Buffer.from([1, i]), u32(NO_TIMED_COMMITS)]) }));
  }
  // 4. Market Ludo: groups 0..3 (kind 0) and the race board (kind 1)
  if (VEGAM) {
    const groupRent = await base.getMinimumBalanceForRentExemption(VEGAM_GROUP_SIZE);
    const vboardRent = await base.getMinimumBalanceForRentExemption(VEGAM_BOARD_SIZE);
    for (const [kind, idx] of [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0]]) {
      const acct = kind ? pda([Buffer.from('smaran-vegam-board')], VEGAM) : pda([Buffer.from('smaran-vegam'), Buffer.from([idx])], VEGAM);
      const lamports = kind ? vboardRent + VEGAM_BOARD_RESERVE : groupRent + VEGAM_GROUP_RESERVE;
      await place(kind ? 'market ludo board' : `market ludo group ${idx}`, acct, VEGAM,
        () => new TransactionInstruction({ programId: VEGAM, keys: [k(op.publicKey, true, true), k(acct, false, true), k(SystemProgram.programId, false, false)],
          data: Buffer.concat([Buffer.from([0, kind, idx]), u64(lamports)]) }),
        () => new TransactionInstruction({ programId: VEGAM, keys: delegateKeys(acct, VEGAM), data: Buffer.concat([Buffer.from([1, kind, idx]), u32(NO_TIMED_COMMITS)]) }));
    }
  }
  // 5. SMARAN PLAY: the registry (kind 0) and 4 achievement (1) and 4 relic (2) shards, on the public rollup, delegated
  // with the program's home payer (the way home with no key) and no timed commits: the program saves after each change
  if (PLAY) {
    const reg = pda([Buffer.from('play-reg')], PLAY);
    const accts = [[0, 0, reg, 512], ...[1, 2].flatMap(kind => [0, 1, 2, 3].map(i => [kind, i, pda([Buffer.from(kind === 1 ? 'play-ach' : 'play-rel'), Buffer.from([i])], PLAY), 10240]))];
    for (const [kind, idx, acct, size] of accts) {
      const lamports = (await base.getMinimumBalanceForRentExemption(size)) + RESERVE;
      await place(`play ${['registry', 'achievements', 'relics'][kind]}${kind ? ' ' + idx : ''}`, acct, PLAY,
        () => new TransactionInstruction({ programId: PLAY, keys: [k(op.publicKey, true, true), k(acct, false, true), k(SystemProgram.programId, false, false)],
          data: Buffer.concat([Buffer.from([0, kind, idx]), u64(lamports)]) }),
        () => new TransactionInstruction({ programId: PLAY, keys: delegateKeys(acct, PLAY), data: Buffer.concat([Buffer.from([1, kind, idx, 1]), VALIDATOR.toBuffer(), u32(NO_TIMED_COMMITS)]) }));
    }
    // on the rollup: Market Ludo as a game, and the relic odds (frozen, so nobody can change them later)
    const ers = async (label, ix) => {
      if (DRY) return console.log(`  would send on the rollup: ${label}`);
      const tx = new Transaction().add(ix); tx.feePayer = op.publicKey; tx.recentBlockhash = (await er.getLatestBlockhash()).blockhash; tx.sign(op);
      const sig = await er.sendRawTransaction(tx.serialize(), { skipPreflight: true });
      const res = await er.confirmTransaction(sig, 'confirmed');
      if (res.value.err) throw new Error(`${label} failed: ${JSON.stringify(res.value.err)}`);
      console.log(`  ${label}: ${sig} (free, on the rollup)`);
    };
    const regKeys = [k(op.publicKey, true, false), k(reg, false, true)];
    const r = DRY ? null : (await er.getAccountInfo(reg)).data;
    const id = Buffer.alloc(16); id.write('market-ludo');
    const games = r ? Array.from({ length: r[49] }, (_, i) => Buffer.from(r.subarray(64 + i * 49, 80 + i * 49))) : [];
    if (VEGAM && !games.some(g => g.equals(id))) await ers('play: Market Ludo registered', new TransactionInstruction({ programId: PLAY, keys: regKeys, data: Buffer.concat([Buffer.from([4]), id, VEGAM.toBuffer(), Buffer.from([1])]) }));
    // Ludo Freeflow: its wins on the leaderboard can be claimed as Freeflow Winner relics (the program reads the Ludo board)
    const lid = Buffer.alloc(16); lid.write('ludo-freeflow');
    if (!games.some(g => g.equals(lid))) await ers('play: Ludo Freeflow registered', new TransactionInstruction({ programId: PLAY, keys: regKeys, data: Buffer.concat([Buffer.from([4]), lid, LUDO.toBuffer(), Buffer.from([1])]) }));
    if (!r || !r[48]) {
      // the Devnet odds: Ember 60%, Compass 30%, Bell 9%, Crest 1% (kind, rarity, weight out of 10,000)
      const odds = Buffer.from('010070170201b80b0302840304036400', 'hex');
      await ers('play: relic odds set', new TransactionInstruction({ programId: PLAY, keys: regKeys, data: Buffer.concat([Buffer.from([5, 4]), odds]) }));
      await ers('play: relic odds frozen', new TransactionInstruction({ programId: PLAY, keys: regKeys, data: Buffer.from([6]) }));
    }
  }
  // 6. SmaranWorld: the room (kind 0), the chat (1), 5 sign (2) and 5 plan (3) accounts, 4,112 bytes each. They never
  // save to Solana, so they need no reserve.
  if (CITY) {
    const seeds = ['city-room', 'city-chat', 'city-sign', 'city-plan'];
    const cityRent = await base.getMinimumBalanceForRentExemption(4112);
    for (const [kind, n] of [[0, 1], [1, 1], [2, 5], [3, 5]]) for (let idx = 0; idx < n; idx++) {
      const acct = pda([Buffer.from(seeds[kind]), Buffer.from([idx])], CITY);
      await place(`smaranworld ${seeds[kind].slice(5)} ${idx}`, acct, CITY,
        () => new TransactionInstruction({ programId: CITY, keys: [k(op.publicKey, true, true), k(acct, false, true), k(SystemProgram.programId, false, false)],
          data: Buffer.concat([Buffer.from([0, kind, idx]), u64(cityRent)]) }),
        () => new TransactionInstruction({ programId: CITY, keys: delegateKeys(acct, CITY), data: Buffer.concat([Buffer.from([1, kind, idx]), u32(NO_TIMED_COMMITS)]) }));
    }
  }
  // 7. Ads: one account per app that shows them (1 SmaranWorld, 2 Market Ludo, 3 Ludo Freeflow), each with a 0.025 SOL
  // reserve for saving the owner's changes to Solana (25 changes at the announced 0.001 SOL fee)
  if (ADS) {
    const adsRent = await base.getMinimumBalanceForRentExemption(4096);
    for (const [app, name] of [[1, 'smaranworld'], [2, 'market ludo'], [3, 'ludo freeflow']].filter(([, n]) => VEGAM || n !== 'market ludo')) {
      const acct = pda([Buffer.from('smaran-ads2'), Buffer.from([app])], ADS);
      await place(`ads for ${name}`, acct, ADS,
        () => new TransactionInstruction({ programId: ADS, keys: [k(op.publicKey, true, true), k(acct, false, true), k(SystemProgram.programId, false, false)],
          data: Buffer.concat([Buffer.from([0, app]), u64(adsRent + RESERVE)]) }),
        () => new TransactionInstruction({ programId: ADS, keys: delegateKeys(acct, ADS), data: Buffer.from([1, app]) }));
    }
  }
  // 8. Svarga (only with --svarga): room 1 and chat 1 of the SmaranWorld program (4,112 bytes each; who is walking and
  // the last chat lines, which never save to Solana, so no reserve), and its 12 villa accounts (9,248 bytes, 12 villas
  // each), which save to Solana at most every 10 minutes from their own 0.025 SOL reserve (250 saves at today's
  // 0.0001 SOL, 25 at MagicBlock's announced 0.001). Then the 4 avatar accounts (10,208 bytes, 212 players each), saved
  // the same way from a 0.01 SOL reserve, so each player's chosen character follows them to any device. And the first 2
  // accounts of the owner's blog (3 posts each, the same reserve); the admin box opens more. Then the words players carry between
  // residents (10,208 bytes, 650 days from 29 December 2026; the same reserve as an avatar account).
  if (SVARGA && CITY) {
    const roomRent = await base.getMinimumBalanceForRentExemption(4112), villaRent = await base.getMinimumBalanceForRentExemption(9248) + RESERVE;
    const avatarRent = await base.getMinimumBalanceForRentExemption(10208) + 10_000_000; // 0.01 SOL: 100 saves at today's fee, 10 at the announced one
    const blogRent = await base.getMinimumBalanceForRentExemption(10208) + 10_000_000; // the owner's blog: 3 posts each
    const BLOG_FIRST = args.includes('--blog-accounts') ? Number(args[args.indexOf('--blog-accounts') + 1]) : 2; // more from the admin box
    const offices = args.includes('--offices') ? Number(args[args.indexOf('--offices') + 1]) : 0; // office accounts to have open: one per office to give
    const dirRent = await base.getMinimumBalanceForRentExemption(10192) + 10_000_000;
    const seeds = ['city-room', 'city-chat', null, null, 'svarga-villas', 'svarga-avatars', 'svarga-blog', 'svarga-offdir', 'svarga-offices', 'svarga-words'];
    const only = args.includes('--avatar-accounts') ? args[args.indexOf('--avatar-accounts') + 1].split(',').map(Number) : null; // e.g. 0 on a thin test network
    for (const [kind, from, to, rent] of [[0, 1, 2, roomRent], [1, 1, 2, roomRent], [4, 0, 12, villaRent], [5, 0, 4, avatarRent], [6, 0, BLOG_FIRST, blogRent], [7, 0, offices ? 1 : 0, dirRent], [8, 0, offices, blogRent], [9, 0, 1, avatarRent]]) for (let idx = from; idx < to; idx++) {
      if (kind === 5 && only && !only.includes(idx)) continue;
      const acct = pda([Buffer.from(seeds[kind]), Buffer.from([idx])], CITY);
      await place(`svarga ${seeds[kind]} ${idx}`, acct, CITY,
        () => new TransactionInstruction({ programId: CITY, keys: [k(op.publicKey, true, true), k(acct, false, true), k(SystemProgram.programId, false, false)],
          data: Buffer.concat([Buffer.from([0, kind, idx]), u64(rent)]) }),
        () => new TransactionInstruction({ programId: CITY, keys: delegateKeys(acct, CITY), data: Buffer.concat([Buffer.from([1, kind, idx]), u32(NO_TIMED_COMMITS)]) }));
    }
  }
  console.log(`done. spent ${spent.toFixed(4)} SOL, operator balance ${(await base.getBalance(op.publicKey)) / 1e9} SOL`);
})().catch(e => { console.error('STOPPED:', e.message, (e.logs || []).join('\n')); process.exit(1); });
