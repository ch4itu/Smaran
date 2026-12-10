'use strict';
// Creates Yantram's 8 arenas on Solana and delegates them to MagicBlock's public rollup. Run once per network by
// the operator after deploying programs/yantram; safe to run again (finished arenas are skipped). After this the arenas
// look after themselves: nobody has to run anything for players to open, join and play matches.
// usage: node yantram/setup-arenas.js <program address> <operator keypair> [--base url] [--er url]
// Needs @solana/web3.js (npm install in programs/save-fund/refill is enough).
const fs = require('fs');
const path = require('path');
const web3 = require(require.resolve('@solana/web3.js', { paths: [__dirname, path.join(__dirname, '../programs/save-fund/refill')] }));
const { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } = web3;

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
if (args.length < 2) { console.error('usage: node yantram/setup-arenas.js <program> <operator keypair> [--base url] [--er url]'); process.exit(2); }
const PROGRAM = new PublicKey(args[0]);
const op = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(args[1], 'utf8'))));
const base = new Connection(opt('--base') || 'https://api.devnet.solana.com', 'confirmed');
const er = new Connection(opt('--er') || 'https://devnet-as.magicblock.app', 'confirmed');
const DELEGATION = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const NARENAS = 8, ARENA_SIZE = 8552; // sim::WORLD_SIZE
const NO_TIMED_COMMITS = 0xffffffff; // matches live on the rollup: nothing in them needs saving to Solana yet

const RESERVE = 5_000_000; // spare lamports in each arena: its Tick crank (Hydra) pays about 8,000 lamports of rent a match from it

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
  const rent = await base.getMinimumBalanceForRentExemption(ARENA_SIZE);
  for (let i = 0; i < NARENAS; i++) {
    const room = pda([Buffer.from('yt-arena2'), Buffer.from([i])], PROGRAM);
    let info = await base.getAccountInfo(room);
    if (!info) {
      await send(`arena ${i} created`, new TransactionInstruction({ programId: PROGRAM,
        keys: [k(op.publicKey, true, true), k(room, false, true), k(SystemProgram.programId, false, false)],
        data: Buffer.concat([Buffer.from([0, i]), u64(rent + RESERVE)]) }));
      info = await base.getAccountInfo(room);
    }
    if (info.owner.equals(PROGRAM)) {
      if (info.lamports < rent + RESERVE) await send(`arena ${i} given its crank reserve`, SystemProgram.transfer({ fromPubkey: op.publicKey, toPubkey: room, lamports: rent + RESERVE - info.lamports }));
      await send(`arena ${i} delegated`, new TransactionInstruction({ programId: PROGRAM, keys: [
        k(op.publicKey, true, true), k(room, false, true), k(PROGRAM, false, false),
        k(pda([Buffer.from('buffer'), room.toBuffer()], PROGRAM), false, true),
        k(pda([Buffer.from('delegation'), room.toBuffer()], DELEGATION), false, true),
        k(pda([Buffer.from('delegation-metadata'), room.toBuffer()], DELEGATION), false, true),
        k(DELEGATION, false, false), k(SystemProgram.programId, false, false)],
        data: Buffer.concat([Buffer.from([1, i]), u32(NO_TIMED_COMMITS)]) }));
    } else if (!info.owner.equals(DELEGATION)) throw new Error(`arena ${i} is owned by ${info.owner.toBase58()}`);
    let onRollup = false;
    for (let t = 0; t < 20 && !onRollup; t++) {
      const a = await er.getAccountInfo(room).catch(() => null);
      onRollup = !!a && a.owner.equals(PROGRAM);
      if (!onRollup) await sleep(2000);
    }
    console.log(`arena ${i} ${room.toBase58()} ${onRollup ? 'is on the rollup' : 'is NOT on the rollup yet'}`);
  }
  console.log(`spent ${((before - await base.getBalance(op.publicKey)) / 1e9).toFixed(4)} SOL`);
})().catch(e => { console.error(e.message || e); process.exit(1); });
