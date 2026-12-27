'use strict';
// Makes Carrom's tables (0-7 for two, 8-11 for four; TABLES=8-11 makes only those) and its leaderboard on Solana and delegates them to MagicBlock's public rollup.
// Safe to run again: steps already done are skipped. Any funded key can run it (the program makes the same accounts
// for everyone); its only power is to pay.
//
// usage: node programs/carrom/setup.js <network.json> <funded keypair json> [--dry-run]
//   network.json needs CARROM (the program), PUBLIC_ROLLUP, baseUrl and erUrl
const fs = require('fs'), path = require('path');
const W = (() => { for (const p of [path.join(__dirname, '../save-fund/refill/node_modules/@solana/web3.js'), '@solana/web3.js', path.join(process.cwd(), 'node_modules/@solana/web3.js')]) try { return require(p); } catch (e) { /* next */ } throw new Error('npm i @solana/web3.js@1'); })();
const [file, keyFile] = process.argv.slice(2), DRY = process.argv.includes('--dry-run');
const net = JSON.parse(fs.readFileSync(file, 'utf8')), payer = W.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyFile, 'utf8'))));
const PROGRAM = new W.PublicKey(net.CARROM), DLP = new W.PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const base = new W.Connection(net.baseUrl || 'https://api.devnet.solana.com', 'confirmed'), er = new W.Connection(net.erUrl || 'https://devnet-as.magicblock.app', 'confirmed');
const FOUR_FROM = 8, WANT = String(process.env.TABLES || '0-11').split('-').map(Number), TABLE = 2048, TABLE4 = 2304, BOARD = 16 + 160 * 56, RESERVE = Number(process.env.BOARD_RESERVE || 25_000_000); // 25 saves at 0.001 SOL
const pda = (s, p) => W.PublicKey.findProgramAddressSync(s, p)[0], k = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable }), sleep = ms => new Promise(r => setTimeout(r, ms));
const send = async (label, ix) => { if (DRY) return console.log('would send', label); console.log(label, await W.sendAndConfirmTransaction(base, new W.Transaction().add(ix), [payer], { commitment: 'confirmed' })); };
(async () => {
  let cost = 0;
  for (const idx of [...Array(12).keys()].filter(i => i >= WANT[0] && i <= WANT[1]).concat(255)) {
    const acc = pda([Buffer.from('cr-table'), Buffer.of(idx)], PROGRAM), size = idx === 255 ? BOARD : idx >= FOUR_FROM ? TABLE4 : TABLE, name = idx === 255 ? 'leaderboard' : 'table ' + idx;
    let info = await base.getAccountInfo(acc);
    if (!info) {
      const lamports = await base.getMinimumBalanceForRentExemption(size) + (idx === 255 ? RESERVE : 0); cost += lamports;
      const d = Buffer.alloc(10); d[1] = idx; d.writeBigUInt64LE(BigInt(lamports), 2);
      await send(name + ' made', new W.TransactionInstruction({ programId: PROGRAM, keys: [k(payer.publicKey, true, true), k(acc, false, true), k(W.SystemProgram.programId, false, false)], data: d }));
      info = DRY ? { owner: PROGRAM } : await base.getAccountInfo(acc);
    }
    if (info.owner.equals(PROGRAM)) await send(name + ' delegated', new W.TransactionInstruction({ programId: PROGRAM, data: Buffer.of(1, idx, 255, 255, 255, 255), keys: [k(payer.publicKey, true, true), k(acc, false, true), k(PROGRAM, false, false),
      k(pda([Buffer.from('buffer'), acc.toBuffer()], PROGRAM), false, true), k(pda([Buffer.from('delegation'), acc.toBuffer()], DLP), false, true), k(pda([Buffer.from('delegation-metadata'), acc.toBuffer()], DLP), false, true), k(DLP, false, false), k(W.SystemProgram.programId, false, false)] }));
    if (DRY) continue;
    let on = false; for (let t = 0; t < 30 && !on; t++) { const a = await er.getAccountInfo(acc).catch(() => null); on = !!a && a.owner.equals(PROGRAM); if (!on) await sleep(1000); }
    console.log(name, acc.toBase58(), on ? 'is on the rollup' : 'is NOT on the rollup yet');
  }
  if (DRY) console.log('rent and reserve:', cost / 1e9, 'SOL, plus about 0.003 SOL for each delegation');
})().catch(e => { console.error(e); process.exit(1); });
