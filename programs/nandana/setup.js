'use strict';
// Makes the garden (255), its words (254) and the parties of Naraka (0-7) on Solana and delegates them to MagicBlock's public rollup.
// Safe to run again: steps already done are skipped. Any funded key can run it (the program makes the same accounts for everyone); its only
// power is to pay.
//
// usage: node programs/nandana/setup.js <network.json> <funded keypair json> [--dry-run]
//   network.json needs NANDANA (the program), and may have baseUrl and erUrl
const fs = require('fs'), path = require('path');
const W = require(require.resolve('@solana/web3.js', { paths: [__dirname, path.join(__dirname, '../save-fund/refill'), process.cwd()] }));
const [file, keyFile] = process.argv.slice(2), DRY = process.argv.includes('--dry-run');
const net = JSON.parse(fs.readFileSync(file, 'utf8')), payer = W.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyFile, 'utf8'))));
const PROGRAM = new W.PublicKey(net.NANDANA), DLP = new W.PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh'), SYS = W.SystemProgram.programId;
const base = new W.Connection(net.baseUrl || 'https://api.devnet.solana.com', 'confirmed'), er = new W.Connection(net.erUrl || 'https://devnet-as.magicblock.app', 'confirmed');
const MORE = Number((process.argv.find(a => a.startsWith('--gardens=')) || '=1').split('=')[1]) - 1, GARDENS = Array.from({ length: MORE }, (_, i) => 240 + i); // --gardens=4: the first and three more, 21 plots each
const SIZE = { 255: 10212, 254: 5552, ...Object.fromEntries(GARDENS.map(i => [i, 10212])) }, PARTY = 640, RESERVE = 30_000_000;
const pda = (s, p) => W.PublicKey.findProgramAddressSync(s.map(x => typeof x === 'string' ? Buffer.from(x) : x), p)[0], k = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable }), sleep = ms => new Promise(r => setTimeout(r, ms));
const send = async (label, keys, data) => { if (DRY) return console.log('would send', label); for (let n = 1; ; n++) try { return console.log(label, await W.sendAndConfirmTransaction(base, new W.Transaction().add(new W.TransactionInstruction({ programId: PROGRAM, keys, data: Buffer.from(data) })), [payer], { commitment: 'confirmed' })); } catch (e) { if (n >= 4) throw e; await sleep(2500 * n); } };
(async () => {
  const before = await base.getBalance(payer.publicKey); let cost = 0;
  for (const idx of [255, 254, ...GARDENS, 0, 1, 2, 3, 4, 5, 6, 7]) {
    const acc = pda(['quarter', Buffer.of(idx)], PROGRAM), name = { 255: 'garden', 254: 'words' }[idx] || (idx >= 240 ? 'garden ' + idx : 'party ' + idx);
    let info = await base.getAccountInfo(acc);
    if (!info || info.owner.equals(SYS)) {
      cost += await base.getMinimumBalanceForRentExemption(SIZE[idx] || PARTY) + (SIZE[idx] === 10212 ? RESERVE : 0);
      await send(name + ' made', [k(payer.publicKey, true, true), k(acc, false, true), k(SYS, false, false)], [0, idx]);
      info = DRY ? { owner: PROGRAM } : await base.getAccountInfo(acc);
    }
    if (info.owner.equals(PROGRAM)) await send(name + ' lent to MagicBlock', [k(payer.publicKey, true, true), k(acc, false, true), k(PROGRAM, false, false), k(pda(['buffer', acc.toBuffer()], PROGRAM), false, true), k(pda(['delegation', acc.toBuffer()], DLP), false, true), k(pda(['delegation-metadata', acc.toBuffer()], DLP), false, true), k(DLP, false, false), k(SYS, false, false), k(pda(['nandana-home-payer'], PROGRAM), false, true)], [1, idx]);
    if (DRY) continue;
    let on = false; for (let t = 0; t < 30 && !on; t++) { const a = await er.getAccountInfo(acc).catch(() => null); on = !!a && a.owner.equals(PROGRAM); if (!on) await sleep(1000); }
    console.log(name, acc.toBase58(), on ? 'is on the rollup' : 'is NOT on the rollup yet');
  }
  if (DRY) console.log('rent and reserve:', cost / 1e9, 'SOL, plus the home payer 0.01 and the rent of 10 delegations');
  else console.log('spent', (before - await base.getBalance(payer.publicKey)) / 1e9, 'SOL');
})().catch(e => { console.error(e); process.exit(1); });
