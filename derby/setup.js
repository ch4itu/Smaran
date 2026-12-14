'use strict';
// Makes Long Tail Derby's board and four player groups (rent plus a 0.05 SOL reserve that pays for saving to Solana),
// delegates them to MagicBlock's devnet rollup, and sets the keeper. Run once by the operator after deploying
// programs/derby; safe to run again (a finished step is skipped).
// usage: node derby/setup.js <program address> <operator keypair> [--keeper <pubkey>] [--base url] [--er url]
const fs = require('fs');
const path = require('path');
const web3 = require(require.resolve('@solana/web3.js', { paths: [__dirname, path.join(__dirname, '../programs/save-fund/refill')] }));
const { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } = web3;

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
if (args.length < 2) { console.error('usage: node derby/setup.js <program> <operator keypair> [--keeper pubkey]'); process.exit(2); }
const PROGRAM = new PublicKey(args[0]);
const op = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(args[1], 'utf8'))));
const base = new Connection(opt('--base') || 'https://api.devnet.solana.com', 'confirmed');
const er = new Connection(opt('--er') || 'https://devnet-as.magicblock.app', 'confirmed');
const DELEGATION = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const GROUP_SIZE = 10176, BOARD_SIZE = 3648, RESERVE = 50_000_000; // sizes in programs/derby
const pda = (seeds, program) => PublicKey.findProgramAddressSync(seeds, program)[0];
const k = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });
const accounts = [{ kind: 1, idx: 0, size: BOARD_SIZE, key: pda([Buffer.from('smaran-derby-board')], PROGRAM), name: 'board' }]
  .concat([0, 1, 2, 3].map(i => ({ kind: 0, idx: i, size: GROUP_SIZE, key: pda([Buffer.from('smaran-derby'), Buffer.from([i])], PROGRAM), name: 'group ' + i })));

async function send(conn, ixs) {
  const tx = new Transaction().add(...ixs);
  tx.feePayer = op.publicKey;
  tx.recentBlockhash = (await conn.getLatestBlockhash('confirmed')).blockhash;
  tx.sign(op);
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  await conn.confirmTransaction(sig, 'confirmed');
  return sig;
}
(async () => {
  for (const a of accounts) {
    console.log(`${a.name}: ${a.key.toBase58()}`);
    let info = await base.getAccountInfo(a.key);
    if (!info) {
      const lamports = (await base.getMinimumBalanceForRentExemption(a.size)) + RESERVE;
      const data = Buffer.alloc(11); data[0] = 0; data[1] = a.kind; data[2] = a.idx; data.writeBigUInt64LE(BigInt(lamports), 3);
      console.log('made:', await send(base, [new TransactionInstruction({ programId: PROGRAM, data, keys: [k(op.publicKey, true, true), k(a.key, false, true), k(SystemProgram.programId, false, false)] })]));
      info = await base.getAccountInfo(a.key);
    } else console.log('already made');
    if (info.owner.equals(DELEGATION)) { console.log('already on the rollup'); continue; }
    const data = Buffer.alloc(7); data[0] = 1; data[1] = a.kind; data[2] = a.idx; data.writeUInt32LE(0xffffffff, 3);
    console.log('delegated:', await send(base, [new TransactionInstruction({ programId: PROGRAM, data, keys: [
      k(op.publicKey, true, true), k(a.key, false, true), k(PROGRAM, false, false),
      k(pda([Buffer.from('buffer'), a.key.toBuffer()], PROGRAM), false, true),
      k(pda([Buffer.from('delegation'), a.key.toBuffer()], DELEGATION), false, true),
      k(pda([Buffer.from('delegation-metadata'), a.key.toBuffer()], DELEGATION), false, true),
      k(DELEGATION, false, false), k(SystemProgram.programId, false, false)] })]));
  }
  for (let i = 0; i < 40; i++) {
    let ok = 0;
    for (const a of accounts) { const e = await er.getAccountInfo(a.key); if (e && e.data.length === a.size) ok++; }
    if (ok === accounts.length) break;
    if (i === 39) { console.log('not all readable on the rollup yet; run again in a minute'); return; }
    await new Promise(r => setTimeout(r, 1500));
  }
  console.log('all five readable on the rollup');
  const keeper = opt('--keeper');
  if (keeper) {
    const board = accounts[0].key;
    const cur = (await er.getAccountInfo(board)).data.subarray(24, 56);
    if (Buffer.compare(cur, new PublicKey(keeper).toBuffer()) === 0) { console.log('keeper already set'); return; }
    const data = Buffer.concat([Buffer.from([2]), new PublicKey(keeper).toBuffer()]);
    console.log('keeper set:', await send(er, [new TransactionInstruction({ programId: PROGRAM, data, keys: [k(op.publicKey, true, false), k(board, false, true)] })]));
  }
})().catch(e => { console.error(e.message || e); process.exit(1); });
