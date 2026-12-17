// Session keys in LiteSVM (npm litesvm, @solana/kit, @solana/web3.js). usage: node sessions-local.js <eternalbliss_world.so>
const { LiteSVM } = require('litesvm'); const { address, lamports, getTransactionDecoder } = require('@solana/kit');
const W = require('@solana/web3.js'); const crypto = require('crypto'); const te = s => Buffer.from(s);
const A = k => address(k.toBase58()); const SYS = W.SystemProgram.programId;
const EB = new W.PublicKey('6e5ied8gFYVSEoc6wWGwBwVSFAC9DZNYAgKg53M1rGdb'), REG = new W.PublicKey('CW9AQnTKvTnBfsdUChQiYKfCPhWb7FWkUWyVxv1iaN5P');
const pda = (s, p) => W.PublicKey.findProgramAddressSync(s, p)[0];
const WORLD = pda([te('eb-land'), Buffer.from([0])], EB), BOOK = pda([te('eb-book'), Buffer.from([0])], EB);
let pass = 0, fail = 0; const C = (n, ok, d = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' | ' + d : '')); };
const m = (pubkey, s, w) => ({ pubkey, isSigner: s, isWritable: w });
const svm = new LiteSVM(); svm.addProgramFromFile(A(EB), process.argv[2]);
const payer = W.Keypair.generate(); svm.airdrop(A(payer.publicKey), lamports(10_000_000_000n));
const send = (signers, keys, data) => { const t = new W.Transaction().add(W.ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }), new W.TransactionInstruction({ programId: EB, keys, data: Buffer.from(data) }));
  t.recentBlockhash = svm.latestBlockhash(); t.feePayer = payer.publicKey; t.sign(payer, ...signers.filter(s => !s.publicKey.equals(payer.publicKey)));
  const r = svm.sendTransaction(getTransactionDecoder().decode(t.serialize())); svm.expireBlockhash();
  if (r.constructor.name === 'FailedTransactionMetadata') { const e = String(r.err()); const code = (r.meta().logs().join(' ').match(/custom program error: 0x([0-9a-f]+)/) || [])[1]; return { err: e, code: code ? parseInt(code, 16) : null, logs: r.meta().logs() }; }
  return { err: null }; };
const u64 = v => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; };
// a registry shard (step 0) holding the given names
function registry(names) {
  const shards = {};
  for (const [name, owner] of names) {
    const h = crypto.createHash('sha256').update(Buffer.concat([te('SABHA-CHAINKEY-NAME-V1\0'), te(name)])).digest();
    const idx = h[0] % 4; const key = pda([te('sabha-reg'), Buffer.from([idx])], REG);
    const d = shards[idx]?.d || Buffer.alloc(10144); d.write('SABREG01', 0); d[8] = idx; d[15] = 0;
    let s = (h[1] | (h[2] << 8)) % 35; while (d[64 + s * 288]) s = (s + 1) % 35;
    const e = 64 + s * 288; d[e] = 1; h.copy(d, e + 8); owner.toBuffer().copy(d, e + 40);
    shards[idx] = { d, key };
    svm.setAccount({ address: A(key), lamports: lamports(100_000_000n), data: new Uint8Array(d), programAddress: A(REG), executable: false, space: 10144n });
  }
  return name => { const h = crypto.createHash('sha256').update(Buffer.concat([te('SABHA-CHAINKEY-NAME-V1\0'), te(name)])).digest(); return pda([te('sabha-reg'), Buffer.from([h[0] % 4])], REG); };
}
const world = () => Buffer.from(svm.getAccount(A(WORLD)).data), book = () => Buffer.from(svm.getAccount(A(BOOK)).data);
const seats = () => { const w = world(), out = []; for (let i = 0; i < 32; i++) { const at = 64 + i * 112; const o = w.subarray(at, at + 32); if (o.some(b => b)) out.push({ i, owner: new W.PublicKey(o).toBase58(), name: w.subarray(at + 32, at + 64).toString().replace(/\0+$/, ''), seq: w.readUInt32LE(at + 84) }); } return out; };
const record = name => { const b = book(); for (let r = 0; r < 80; r++) { const at = 144 + r * 112; if (b.subarray(at + 32, at + 64).toString().replace(/\0+$/, '') === name) return { owner: new W.PublicKey(b.subarray(at, at + 32)).toBase58(), place: b[64 + r], gold: b.readUInt32LE(at + 76) }; } return null; };
const joinS = (smaran, session, name, shard, seat = 255) => send([smaran], [m(smaran.publicKey, true, true), m(WORLD, false, true), m(shard, false, false), m(BOOK, false, true)], Buffer.concat([Buffer.from([31, seat, 0, 0, 0]), session.toBuffer(), te(name)]));
const join18 = (smaran, name, shard) => send([smaran], [m(smaran.publicKey, true, true), m(WORLD, false, true), m(shard, false, false), m(BOOK, false, true)], Buffer.concat([Buffer.from([18, 255, 0, 0, 0]), te(name)]));
const op = (signer, code, seq, books = []) => { const d = Buffer.alloc(5); d[0] = code; d.writeUInt32LE(seq, 1); return send([signer], [m(signer.publicKey, true, true), m(WORLD, false, true), ...books.map(b => m(b, false, true))], d); };
const seqOf = name => seats().find(s => s.name === name).seq;

const clock = svm.getClock(); clock.unixTimestamp = 1_800_000_000n; svm.setClock(clock);
let r = send([payer], [m(payer.publicKey, true, true), m(WORLD, false, true), m(SYS, false, false)], Buffer.concat([Buffer.from([16, 0]), u64(1_000_000_000)]));
C('world created', !r.err, r.err || ''); r = send([payer], [m(payer.publicKey, true, true), m(BOOK, false, true), m(SYS, false, false)], Buffer.concat([Buffer.from([40, 0]), u64(1_000_000_000)]));
C('book created', !r.err, r.err || '');
const alice = W.Keypair.generate(), bob = W.Keypair.generate(); [alice, bob].forEach(k => svm.airdrop(A(k.publicKey), lamports(1_000_000_000n)));
const shardOf = registry([['alice', alice.publicKey], ['bobby', bob.publicKey]]);
const s1 = W.Keypair.generate(), s2 = W.Keypair.generate(), s3 = W.Keypair.generate(), sb = W.Keypair.generate();
[s1, s2, s3, sb].forEach(k => svm.airdrop(A(k.publicKey), lamports(100_000_000n)));

r = joinS(alice, s1.publicKey, 'alice', shardOf('alice')); C('device 1 joins with a session key', !r.err, r.err || r.logs?.slice(-3).join(' | '));
C('the seat answers to the session key', seats().length === 1 && seats()[0].owner === s1.publicKey.toBase58());
C('the book keeps the Smaran key', record('alice')?.owner === alice.publicKey.toBase58() && record('alice').place === 1);
r = op(s1, 25, seqOf('alice')); C('device 1 plays with its session key', !r.err, r.err || '');
r = op(alice, 25, seqOf('alice')); C('the Smaran key itself no longer moves this seat', !!r.err, 'code ' + r.code);
r = joinS(alice, s2.publicKey, 'alice', shardOf('alice')); C('device 2 joins with its own session key', !r.err, r.err || r.logs?.slice(-3).join(' | '));
C('still one seat, now held by device 2', seats().length === 1 && seats()[0].owner === s2.publicKey.toBase58());
r = op(s1, 25, seqOf('alice')); C('device 1 is refused at once', !!r.err && r.code === 35, 'code ' + r.code);
r = op(s2, 25, seqOf('alice')); C('device 2 plays', !r.err, r.err || '');
r = join18(alice, 'alice', shardOf('alice')); C('an older page (plain join) takes the same seat back', !r.err && seats().length === 1 && seats()[0].owner === alice.publicKey.toBase58(), r.err || '');
r = op(s2, 25, seqOf('alice')); C('then device 2 is refused', !!r.err);
r = joinS(alice, s3.publicKey, 'alice', shardOf('alice')); C('a new session takes it again', !r.err && seats()[0].owner === s3.publicKey.toBase58(), r.err || '');
r = joinS(bob, sb.publicKey, 'bobby', shardOf('bobby')); C('bobby joins', !r.err && seats().length === 2, r.err || '');
r = joinS(bob, s3.publicKey, 'bobby', shardOf('bobby')); C("bobby cannot use alice's session key", !!r.err, 'code ' + r.code);
r = joinS(bob, W.Keypair.generate().publicKey, 'alice', shardOf('alice')); C("bobby cannot join as alice", !!r.err, 'code ' + r.code);
const zero = new W.PublicKey(Buffer.alloc(32)); r = joinS(alice, zero, 'alice', shardOf('alice')); C('an empty session key is refused', !!r.err);
r = op(s3, 24, seqOf('alice'), [BOOK]); C('leave with the session key', !r.err, r.err || r.logs?.slice(-3).join(' | '));
const rec = record('alice'); C('back in the book with the Smaran key, place free', rec && rec.owner === alice.publicKey.toBase58() && rec.place === 0, JSON.stringify(rec));
C('the seat is free', seats().length === 1 && seats()[0].name === 'bobby');
r = joinS(alice, s1.publicKey, 'alice', shardOf('alice')); C('rejoin later, any device', !r.err && seats().length === 2, r.err || '');
r = op(sb, 24, seqOf('bobby')); C('bobby leaves without his book (seat kept)', !r.err, r.err || ''); r = op(sb, 28, seqOf('bobby'), [BOOK]); C('bobby releases his unused character with his session key', !r.err && !record('bobby') && seats().length === 1, r.err || JSON.stringify(record('bobby')));
console.log(`${pass} passed, ${fail} failed`);
