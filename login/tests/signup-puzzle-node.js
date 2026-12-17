// The real login/smaran.js solver (no workers in Node: the fallback path), checked against Node's own SHA-256.
const vm = require('vm'), fs = require('fs'), crypto = require('crypto');
const ctx = { console, TextEncoder, TextDecoder, crypto: crypto.webcrypto, performance, setTimeout, clearTimeout, Uint8Array, URL, fetch: () => Promise.reject(new Error('offline')) };
ctx.globalThis = ctx; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('/home/claude/smaran/login/smaran.js', 'utf8'), ctx);
const S = ctx.SabhaSol; if (!S || !S.solveProof) { console.log('keys', Object.keys(ctx).filter(k => /abha|maran/i.test(k))); process.exit(1); }
(async () => {
  const nameHash = crypto.randomBytes(32), owner = crypto.randomBytes(32);
  const t0 = Date.now(); let last = 0;
  const proof = await S.solveProof(new Uint8Array(nameHash), new Uint8Array(owner), p => { if (p.done !== last) last = p.done; });
  const secs = (Date.now() - t0) / 1000;
  const program = Buffer.from(S.b58decode(S.PROGRAM_ID));
  let ok = proof.nonce.length === 132;
  for (let i = 0; i < 32; i++) {
    const seed = crypto.createHash('sha256').update(Buffer.concat([Buffer.from('SABHA-SOL-POW-V2'), program, nameHash, owner, Buffer.from(proof.nonce.subarray(0, 4))])).digest();
    const h = crypto.createHash('sha256').update(Buffer.concat([seed, Buffer.from(proof.nonce.subarray(4 + 4 * i, 8 + 4 * i)), Buffer.from([i])])).digest();
    if (h[0] !== 0 || h[1] !== 0 || (h[2] >> 4) !== 0) ok = false;
  }
  console.log(`all 32 pieces have 20 leading zero bits by Node's SHA-256: ${ok}; one core, no workers: ${secs.toFixed(1)} s`);
  fs.writeFileSync('/tmp/lsvm/proof.json', JSON.stringify({ nameHash: nameHash.toString('hex'), owner: owner.toString('hex'), nonce: Buffer.from(proof.nonce).toString('hex') }));
})();
