// The city's program itself, run in a small local Solana (litesvm): points from the two games' leaderboards, and places
// and deliveries counted one at a time by the program's clock.
// usage: node svarga/tests/passport-program.js programs/target/bpfel-unknown-none/release/libsmaran_city.so   (needs npm i litesvm @solana/kit @solana/web3.js@1)
const { LiteSVM } = require('litesvm'), { address, lamports, getTransactionDecoder } = require('@solana/kit'), W = require('@solana/web3.js'), fs = require('fs');
const net = JSON.parse(fs.readFileSync(__dirname + '/../../launch/devnet.json')), [CITY, LUDO, CARROM] = [net.CITY, net.LUDO, net.CARROM].map((x) => new W.PublicKey(x)), A = (k) => address(k.toBase58());
const pda = (s, i, p) => W.PublicKey.findProgramAddressSync([Buffer.from(s), Buffer.from([i])], p)[0]; let failed = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) failed++; };
const svm = new LiteSVM(); svm.addProgramFromFile(A(CITY), process.argv[2]); const clock = (t) => { const c = svm.getClock(); c.unixTimestamp = BigInt(t); svm.setClock(c); };
const set = (key, data, owner) => svm.setAccount({ address: A(key), data, executable: false, lamports: lamports(100_000_000n), programAddress: A(owner), space: BigInt(data.length) });
const me = W.Keypair.generate(); svm.airdrop(A(me.publicKey), lamports(1_000_000_000n)); const n = me.publicKey.toBytes()[0] % 4, AV = pda('svarga-avatars', n, CITY);
{ const d = new Uint8Array(10208); d.set(Buffer.from('SVAVATR1')); d[8] = n; d[9] = 1; set(AV, d, CITY); }
const board = (magic, rows) => { const d = Buffer.alloc(16 + 160 * 56); d.write(magic); d.writeUInt16LE(rows.length, 8); rows.forEach(([k, w], r) => { k.toBuffer().copy(d, 16 + r * 56); d.writeUInt16LE(w, 16 + r * 56 + 48); }); return new Uint8Array(d); };
const other = W.Keypair.generate().publicKey, L = [255, 254, 253].map((i) => pda('lf-table', i, LUDO)), C = [255, 254, 253].map((i) => pda('cr-table', i, CARROM));
set(L[0], board('LFBOARD1', [[other, 50]]), LUDO); set(L[1], board('LFBOARD1', []), LUDO); set(C[0], board('CRBOARD1', [[other, 9], [me.publicKey, 1]]), CARROM); set(C[1], board('CRBOARD1', []), CARROM);
const fake = W.Keypair.generate().publicKey; set(fake, board('CRBOARD1', [[me.publicKey, 99]]), CARROM);
let tick = 0; const pass = (stamps, done, pets, pet, boards) => { const d = Buffer.alloc(11); d[0] = 22; d[1] = n; d.writeUInt32LE(stamps, 3); d.writeUInt16LE(done, 7); d[9] = pets; d[10] = pet;
  const t = new W.Transaction().add(W.ComputeBudgetProgram.setComputeUnitPrice({ microLamports: ++tick }), new W.TransactionInstruction({ programId: CITY, data: d, keys: [{ pubkey: me.publicKey, isSigner: true, isWritable: true }, { pubkey: AV, isSigner: false, isWritable: true }, ...boards.map((pubkey) => ({ pubkey, isSigner: false, isWritable: false }))] }));
  t.recentBlockhash = svm.latestBlockhash(); t.feePayer = me.publicKey; t.sign(me); const r = svm.sendTransaction(getTransactionDecoder().decode(t.serialize())); cu = r.computeUnitsConsumed ? Number(r.computeUnitsConsumed()) : cu;
  if (typeof r.err !== 'function') return 0; const e = r.err(), i = typeof e.err === 'function' ? e.err() : e; return i.code ?? String(e); }; let cu = 0;
const T = 1800000000; clock(T);
ok(pass(0, 0, 0b010, 2, L.slice(0, 2)) === 12, 'a 45 point companion is refused without the Carroms win');
ok(pass(0, 0, 0b010, 2, [fake]) === 9, 'a made-up leaderboard is refused'); ok(pass(0, 0, 0b010, 2, [C[0], L[0]]) === 9, 'and pages out of order'); ok(pass(0, 0, 0b010, 2, [C[0], C[0]]) === 9, 'a page given twice never counts twice');
ok(pass(0, 0, 0b010, 2, [L[0], L[1], C[0], C[1]]) === 0, 'one Carroms win buys it: 25 + 30 points'); console.log('     compute units', cu);
ok(pass(0b11, 0, 0b010, 2, []) === 25, 'two places at once are refused'); ok(pass(0, 500, 0b010, 2, []) === 25, 'and 500 deliveries at once');
ok(pass(1, 0, 0b010, 2, []) === 25, 'a place right away is too soon'); clock(T + 10); ok(pass(1, 0, 0b010, 2, []) === 0, 'after 10 seconds it counts');
clock(T + 29); ok(pass(1, 1, 0b010, 2, []) === 25, 'a delivery after 19 seconds is too soon'); clock(T + 30); ok(pass(1, 1, 0b010, 2, []) === 0, 'after 20 it counts');
{ const d = svm.getAccount(A(AV)).data, o = 32; ok(d[o + 37] === 1 && d[o + 41] === 1 && d[o + 43] === 2 && d[o + 44] === 2, 'all of it is on the chain'); }
console.log(failed ? failed + ' failed' : 'all passed'); process.exit(failed ? 1 : 0);
