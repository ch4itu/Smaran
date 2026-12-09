'use strict';
// Makes the ads account for one app (rent plus a reserve that pays for saving changes to Solana) and delegates it to
// MagicBlock's public rollup, where the ads authority changes it with no SOL. Run once per app by the operator after
// deploying programs/ads; safe to run again (a finished step is skipped).
// usage: node programs/ads/setup.js <program address> <operator keypair> [app id, 0 = Sector Siege] [--base url] [--er url]
const fs = require('fs');
const path = require('path');
const web3 = require(require.resolve('@solana/web3.js', { paths: [__dirname, path.join(__dirname, '../save-fund/refill')] }));
const { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } = web3;

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
if (args.length < 2) { console.error('usage: node programs/ads/setup.js <program> <operator keypair> [app] [--base url] [--er url]'); process.exit(2); }
const PROGRAM = new PublicKey(args[0]);
const op = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(args[1], 'utf8'))));
const APP = /^\d+$/.test(args[2] || '') ? Number(args[2]) : 0;
const base = new Connection(opt('--base') || 'https://api.devnet.solana.com', 'confirmed');
const er = new Connection(opt('--er') || 'https://devnet-as.magicblock.app', 'confirmed');
const DELEGATION = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const SIZE = 4096, RESERVE = 50_000_000; // ADS_SIZE in programs/ads; 0.05 SOL: 50 saves at 0.001 SOL each
const pda = (seeds, program) => PublicKey.findProgramAddressSync(seeds, program)[0];
const k = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });
const ADS = pda([Buffer.from('smaran-ads2'), Buffer.from([APP])], PROGRAM);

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
  console.log(`ads account for app ${APP}: ${ADS.toBase58()}`);
  let a = await base.getAccountInfo(ADS);
  if (!a) {
    const lamports = (await base.getMinimumBalanceForRentExemption(SIZE)) + RESERVE;
    const data = Buffer.alloc(10); data[0] = 0; data[1] = APP; data.writeBigUInt64LE(BigInt(lamports), 2);
    console.log('made:', await send(base, [new TransactionInstruction({ programId: PROGRAM, data, keys: [k(op.publicKey, true, true), k(ADS, false, true), k(SystemProgram.programId, false, false)] })]));
    a = await base.getAccountInfo(ADS);
  } else console.log('already made');
  if (a.owner.equals(DELEGATION)) { console.log('already on the rollup'); return; }
  const sig = await send(base, [new TransactionInstruction({ programId: PROGRAM, data: Buffer.from([1, APP]), keys: [
    k(op.publicKey, true, true), k(ADS, false, true), k(PROGRAM, false, false),
    k(pda([Buffer.from('buffer'), ADS.toBuffer()], PROGRAM), false, true),
    k(pda([Buffer.from('delegation'), ADS.toBuffer()], DELEGATION), false, true),
    k(pda([Buffer.from('delegation-metadata'), ADS.toBuffer()], DELEGATION), false, true),
    k(DELEGATION, false, false), k(SystemProgram.programId, false, false)] })]);
  console.log('delegated:', sig);
  for (let i = 0; i < 30; i++) { const e = await er.getAccountInfo(ADS); if (e && e.data.length === SIZE) { console.log('readable on the rollup'); return; } await new Promise(r => setTimeout(r, 1000)); }
  console.log('not yet readable on the rollup; check again in a minute');
})().catch(e => { console.error(e.message || e); process.exit(1); });
