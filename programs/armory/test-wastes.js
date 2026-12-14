// The built armory program (Classic claims and the Wastelands instructions) run for real in LiteSVM, a local Solana
// runtime, with a made-up Smaran profile. No network and no deploy.
// usage: cargo build-bpf (in this folder), npm install litesvm@1 @solana/kit @solana/web3.js@1 (anywhere), then
//        NODE_PATH=<that>/node_modules node programs/armory/test-wastes.js
const path = require('path');
const { LiteSVM, FailedTransactionMetadata } = require('litesvm');
const { address, lamports, getTransactionDecoder } = require('@solana/kit');
const W = require('@solana/web3.js');
const A = k => address(k.toBase58());
const so = path.join(__dirname, '..', 'target', 'bpfel-unknown-none', 'release', 'libyantram_armory.so');
const te = new TextEncoder();
const ARMORY = new W.PublicKey('GDJRPvRNp1tgbsWbzRp7HGDG8YSjjCrMibTfihprQrq2');
const PROFILE = new W.PublicKey('6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem');
const MAGIC = new W.PublicKey('Magic11111111111111111111111111111111111111'), CONTEXT = new W.PublicKey('MagicContext1111111111111111111111111111111');
const VALIDATOR = new W.PublicKey('MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57'), DELEGATION = new W.PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const VAULT = W.PublicKey.findProgramAddressSync([te.encode('magic-fee-vault'), VALIDATOR.toBytes()], DELEGATION)[0];
const pda = (seed, g, prog) => W.PublicKey.findProgramAddressSync([te.encode(seed), Uint8Array.of(g)], prog)[0];
const G = 0, R = 3, shard = pda('yt-armory', G, ARMORY), group = pda('smaran-profile', G, PROFILE), page = pda('smaran-profile-p', G, PROFILE);

const svm = new LiteSVM();
svm.addProgramFromFile(A(ARMORY), so);
const pilot = W.Keypair.generate(), other = W.Keypair.generate();
svm.airdrop(A(pilot.publicKey), lamports(1_000_000_000n));
svm.airdrop(A(other.publicKey), lamports(1_000_000_000n));
const put = (key, owner, size, fill) => { const data = new Uint8Array(size); fill(data); svm.setAccount({ address: A(key), lamports: lamports(svm.minimumBalanceForRentExemption(BigInt(size))), data, programAddress: A(owner), executable: false, space: BigInt(size) }); };
put(shard, ARMORY, 5120, d => { d.set(te.encode('SSARMRY1')); d[8] = 1; d[9] = G; });
put(group, PROFILE, 64 + 79 * 128, d => { d.set(te.encode('SMPROF01')); d[8] = G; const o = 64 + R * 128; d.set(pilot.publicKey.toBytes(), o); d[o + 65] = 1; });
// 2 wins against pilots: 4 Classic win points
put(page, PROFILE, 64 + 79 * 64, d => { d.set(te.encode('SMPAGE01')); d[8] = G; new DataView(d.buffer).setUint16(64 + R * 64 + 2, 2, true); });

let t = 1_800_000_000n;
const setTime = s => { const c = svm.getClock(); c.unixTimestamp = s; svm.setClock(c); };
setTime(t);
const send = (who, data, commit, classic) => {
  const keys = [{ pubkey: who.publicKey, isSigner: true, isWritable: true }, { pubkey: shard, isSigner: false, isWritable: true }, { pubkey: group, isSigner: false, isWritable: false }];
  if (classic) keys.push({ pubkey: page, isSigner: false, isWritable: false });
  if (commit) keys.push({ pubkey: MAGIC, isSigner: false, isWritable: false }, { pubkey: CONTEXT, isSigner: false, isWritable: true }, { pubkey: VAULT, isSigner: false, isWritable: true });
  const tx = new W.Transaction().add(new W.TransactionInstruction({ programId: ARMORY, keys, data: Buffer.from(data) }));
  tx.recentBlockhash = svm.latestBlockhash(); tx.feePayer = who.publicKey; tx.sign(who);
  const r = svm.sendTransaction(getTransactionDecoder().decode(tx.serialize()));
  svm.expireBlockhash();
  if (r instanceof FailedTransactionMetadata) { const m = /custom program error: (0x[0-9a-f]+)/.exec(r.meta().logs().join('\n')); return m ? parseInt(m[1], 16) : String(r.err()); }
  return 0;
};
const rec = () => { const d = svm.getAccount(A(shard)).data, o = 64 + R * 64, v = new DataView(d.buffer, d.byteOffset + o, 64);
  return { owner: new W.PublicKey(d.slice(o, o + 32)).toBase58(), classic: v.getUint32(32, true), items: v.getBigUint64(38, true), wins: v.getUint16(46, true), spent: v.getUint16(48, true), gear: [...d.slice(o + 50, o + 58)] }; };
let failed = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) failed++; };

ok(send(pilot, [5, G, R]) === 17, 'a win with no match started is refused (17)');
ok(send(pilot, [4, G, R]) === 0 && rec().owner === pilot.publicKey.toBase58(), 'a match start is stamped on the pilot record');
setTime(t += 30n);
ok(send(pilot, [5, G, R]) === 18, 'a win 30 seconds in is refused (18)');
setTime(t += 31n);
ok(send(pilot, [5, G, R]) === 0 && rec().wins === 1, 'a win a minute in counts: 1 Wastelands win point');
ok(send(pilot, [5, G, R]) === 17, 'the same start does not count twice');
ok(send(pilot, [8, G, R, 10]) === 21, 'a browser save cannot come in after playing on chain (21)');
ok(send(pilot, [6, G, R, 10], true) === 15, 'a heavy weapon (2 points) is refused with 1 point (15)');
ok(send(pilot, [6, G, R, 0], true) === 0 && rec().spent === 1 && rec().items === 1n, 'a main gun (1 point) unlocks, saved on the rollup (no save reserve here)');
ok(send(other, [4, G, R]) === 13, 'someone else cannot use this record (13)');
ok(send(pilot, [7, G, R, 57, 1, 61, 64, 31, 35, 38, 3]) === 0 && rec().gear.join() === '57,1,61,64,31,35,38,3', 'gear and map are saved');
ok(send(pilot, [7, G, R, 57, 2, 61, 64, 31, 35, 38, 3]) === 20, 'gear not unlocked is refused (20)');
// Classic still works the same, and its items count in Wastelands
ok(send(pilot, [2, G, R, 1], true, true) === 0 && rec().classic === 2, 'a Classic claim (4 points, Titan) still works');
ok(send(pilot, [7, G, R, 43, 1, 61, 64, 31, 35, 38, 3]) === 0, 'Titan won in Classic can be worn in Wastelands');
ok(send(pilot, [6, G, R, 42], true) === 14, 'and is not sold again in Wastelands (14)');
for (let i = 0; i < 39; i++) { send(pilot, [4, G, R]); setTime(t += 61n); send(pilot, [5, G, R]); }
send(pilot, [4, G, R]); setTime(t += 61n);
ok(rec().wins <= 40 && send(pilot, [5, G, R]) === 19, 'at most 40 Wastelands wins a day (19)');
ok(send(pilot, [99, G, R]) === 11, 'an unknown instruction is refused (11)');
process.exit(failed ? 1 : 0);
