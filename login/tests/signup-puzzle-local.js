const { LiteSVM } = require('litesvm'); const { address, lamports, getTransactionDecoder } = require('@solana/kit');
const W = require('@solana/web3.js'); const vm = require('vm'), fs = require('fs'), crypto = require('crypto');
const ctx = { console, TextEncoder, TextDecoder, crypto: crypto.webcrypto, performance, setTimeout, clearTimeout, Uint8Array, URL, fetch: () => Promise.reject(new Error('offline')) };
ctx.globalThis = ctx; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('/home/claude/smaran/login/smaran.js', 'utf8'), ctx); const S = ctx.SabhaSol;
const A = k => address(k.toBase58()); const R = new W.PublicKey('CW9AQnTKvTnBfsdUChQiYKfCPhWb7FWkUWyVxv1iaN5P'); const SYS = W.SystemProgram.programId;
let pass = 0, fail = 0; const C = (n, ok, d = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' | ' + d : '')); };
const m = (pubkey, s, w) => ({ pubkey, isSigner: s, isWritable: w });
(async () => {
  const svm = new LiteSVM(); svm.addProgramFromFile(A(R), process.argv[2]);
  const payer = W.Keypair.generate(); svm.airdrop(A(payer.publicKey), lamports(10_000_000_000n));
  const c = svm.getClock(); c.unixTimestamp = 1_800_000_000n; svm.setClock(c);
  const send = (signers, keys, data) => { const t = new W.Transaction().add(W.ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }), new W.TransactionInstruction({ programId: R, keys, data: Buffer.from(data) }));
    t.recentBlockhash = svm.latestBlockhash(); t.feePayer = payer.publicKey; t.sign(payer, ...signers); const r = svm.sendTransaction(getTransactionDecoder().decode(t.serialize())); svm.expireBlockhash();
    if (r.constructor.name === 'FailedTransactionMetadata') { const code = (r.meta().logs().join(' ').match(/custom program error: 0x([0-9a-f]+)/) || [])[1]; return { err: String(r.err()), code: code ? parseInt(code, 16) : null, logs: r.meta().logs() }; }
    return { err: null, cu: r.computeUnitsConsumed ? Number(r.computeUnitsConsumed()) : null }; };
  const owner = W.Keypair.generate(); let nameHash; do { nameHash = crypto.randomBytes(32); } while (nameHash[0] % 4 !== 1);
  const shard = W.PublicKey.findProgramAddressSync([Buffer.from('sabha-reg'), Buffer.from([1])], R)[0];
  const u64 = v => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; };
  let r = send([], [m(payer.publicKey, true, true), m(shard, false, true), m(SYS, false, false)], Buffer.concat([Buffer.from([0, 1]), u64(80_000_000)]));
  C('shard created', !r.err, r.err || '');
  const t0 = Date.now(); const proof = await S.solveProof(new Uint8Array(nameHash), owner.publicKey.toBytes(), () => {}, 0, Math.floor(1_800_000_000 / 600)); console.log(`solved in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const env = crypto.randomBytes(212); const reg = (sig, nonce) => send([sig], [m(sig.publicKey, true, false), m(shard, false, true)], Buffer.concat([Buffer.from([1]), nameHash, nonce, env]));
  r = reg(owner, Buffer.concat([Buffer.alloc(8), ])); C('the old one-nonce format is refused', r.code === 4, 'code ' + r.code);
  const bad = Buffer.from(proof.nonce); bad[77] ^= 1; r = reg(owner, bad); C('one wrong piece is refused', r.code === 6, 'code ' + r.code);
  const thief = W.Keypair.generate(); r = reg(thief, Buffer.from(proof.nonce)); C("someone else's solved puzzle is refused (it is bound to the owner key)", r.code === 6, 'code ' + r.code);
  // a puzzle solved for a slot that has passed (stockpiled ahead) is refused
  const old = await S.solveProof(new Uint8Array(nameHash), owner.publicKey.toBytes(), () => {}, 0, Math.floor(1_800_000_000 / 600) - 2);
  r = reg(owner, Buffer.from(old.nonce)); C('a puzzle solved for an old time slot is refused', r.code === 6, 'code ' + r.code);
  const next = await S.solveProof(new Uint8Array(nameHash), owner.publicKey.toBytes(), () => {}, 0, Math.floor(1_800_000_000 / 600) + 1);
  r = reg(owner, Buffer.from(next.nonce)); C('a puzzle for a future slot is refused', r.code === 6, 'code ' + r.code);
  r = reg(owner, Buffer.from(proof.nonce)); C('a solved puzzle signs up the name', !r.err, r.err || r.logs?.slice(-3).join(' | '));
  if (!r.err) console.log('compute used by the sign-up:', r.cu);
  const d = Buffer.from(svm.getAccount(A(shard)).data); C('the name is in the shard', d.includes(nameHash) && d.includes(owner.publicKey.toBuffer()));
  r = reg(owner, Buffer.from(proof.nonce)); C('the same name cannot be taken twice', !!r.err, 'code ' + r.code);
  console.log(`${pass} passed, ${fail} failed`);
})().catch(e => { console.error('ERROR', e.stack); process.exit(1); });
