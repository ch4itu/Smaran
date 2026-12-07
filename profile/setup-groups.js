'use strict';
// Creates the 8 Smaran profile groups on Solana (rent plus a reserve that pays for saving them to Solana) and delegates
// them to MagicBlock's public rollup. Run once per network by the operator after deploying programs/profile; safe to
// run again (finished groups are skipped). After this the groups
// look after themselves: players make their own profiles, and games write their results to them.
// With --pages it makes the 8 game pages instead (Sector Siege and the games after it write their results there).
// usage: node profile/setup-groups.js <program address> <operator keypair> [--pages] [--base url] [--er url]
// Needs @solana/web3.js (npm install in programs/save-fund/refill is enough).
const fs = require('fs');
const path = require('path');
const web3 = require(require.resolve('@solana/web3.js', { paths: [__dirname, path.join(__dirname, '../programs/save-fund/refill')] }));
const { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } = web3;

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
if (args.length < 2) { console.error('usage: node profile/setup-groups.js <program> <operator keypair> [--base url] [--er url]'); process.exit(2); }
const PROGRAM = new PublicKey(args[0]);
const op = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(args[1], 'utf8'))));
const base = new Connection(opt('--base') || 'https://api.devnet.solana.com', 'confirmed');
const er = new Connection(opt('--er') || 'https://devnet-as.magicblock.app', 'confirmed');
const DELEGATION = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const PAGES = args.includes('--pages');
const NARENAS = 8, ARENA_SIZE = PAGES ? 5120 : 10176; // PAGE_SIZE and GROUP_SIZE in programs/profile
const SEED = PAGES ? 'smaran-profile-p' : 'smaran-profile', WHAT = PAGES ? 'page' : 'group';
const KIND = PAGES ? Buffer.from([1]) : Buffer.alloc(0); // the kind byte: none for a group
const RESERVE = 50_000_000; // 0.05 SOL a group or page: 50 saves to Solana at 0.001 SOL each, refilled from the save fund
const NO_TIMED_COMMITS = 0xffffffff; // matches live on the rollup: nothing in them needs saving to Solana yet

const pda = (seeds, program) => PublicKey.findProgramAddressSync(seeds, program)[0];
const k = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });
const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; };
const u64 = v => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function send(label, ix) {
  for (let attempt = 1; ; attempt++) {
    try {
      const sig = await web3.sendAndConfirmTransaction(base, new Transaction().add(ix), [op], { commitment: 'confirmed' });
      console.log(`  ${label}: ${sig}`);
      return;
    } catch (e) {
      if (attempt >= 4) throw e;
      await sleep(3000 * attempt);
    }
  }
}

(async () => {
  const prog = await base.getAccountInfo(PROGRAM);
  if (!prog || !prog.executable) throw new Error(`${PROGRAM.toBase58()} is not a deployed program`);
  const before = await base.getBalance(op.publicKey);
  const rent = (await base.getMinimumBalanceForRentExemption(ARENA_SIZE)) + RESERVE;
  for (let i = 0; i < NARENAS; i++) {
    const room = pda([Buffer.from(SEED), Buffer.from([i])], PROGRAM);
    let info = await base.getAccountInfo(room);
    if (!info) {
      await send(`${WHAT} ${i} created`, new TransactionInstruction({ programId: PROGRAM,
        keys: [k(op.publicKey, true, true), k(room, false, true), k(SystemProgram.programId, false, false)],
        data: Buffer.concat([Buffer.from([0, i]), u64(rent), KIND]) }));
      info = await base.getAccountInfo(room);
    }
    if (info.owner.equals(PROGRAM)) {
      await send(`${WHAT} ${i} delegated`, new TransactionInstruction({ programId: PROGRAM, keys: [
        k(op.publicKey, true, true), k(room, false, true), k(PROGRAM, false, false),
        k(pda([Buffer.from('buffer'), room.toBuffer()], PROGRAM), false, true),
        k(pda([Buffer.from('delegation'), room.toBuffer()], DELEGATION), false, true),
        k(pda([Buffer.from('delegation-metadata'), room.toBuffer()], DELEGATION), false, true),
        k(DELEGATION, false, false), k(SystemProgram.programId, false, false)],
        data: Buffer.concat([Buffer.from([1, i]), u32(NO_TIMED_COMMITS), KIND]) }));
    } else if (!info.owner.equals(DELEGATION)) throw new Error(`${WHAT} ${i} is owned by ${info.owner.toBase58()}`);
    let onRollup = false;
    for (let t = 0; t < 20 && !onRollup; t++) {
      const a = await er.getAccountInfo(room).catch(() => null);
      onRollup = !!a && a.owner.equals(PROGRAM);
      if (!onRollup) await sleep(2000);
    }
    console.log(`${WHAT} ${i} ${room.toBase58()} ${onRollup ? 'is on the rollup' : 'is NOT on the rollup yet'}`);
  }
  console.log(`spent ${((before - await base.getBalance(op.publicKey)) / 1e9).toFixed(4)} SOL`);
})().catch(e => { console.error(e.message || e); process.exit(1); });
