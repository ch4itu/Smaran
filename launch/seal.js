// Locks key files to a Smaran player, so only that player, signed in with their password, can open them.
//
//   node launch/seal.js <player address> <out.json> <label>=<key file> [<label>=<key file> ...]
//
// The player's Smaran key is an ed25519 key. It is turned into its X25519 twin (the standard birational map), and each
// key file is put in a NaCl box from a fresh one-time key to that twin. The output holds only public data: the one-time
// public keys, nonces and boxes. The player's page opens them with the X25519 twin of their secret key
// (the first 32 bytes of SHA-512 of the seed), which never leaves their browser.
// Needs tweetnacl (programs/save-fund/refill has it: NODE_PATH=programs/save-fund/refill/node_modules).
'use strict';
const fs = require('fs');
const nacl = require('tweetnacl');

const ALPHA = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58decode(s) {
  let n = 0n;
  for (const c of s) { const i = ALPHA.indexOf(c); if (i < 0) throw new Error('not base58: ' + s); n = n * 58n + BigInt(i); }
  const out = [];
  while (n > 0n) { out.unshift(Number(n & 255n)); n >>= 8n; }
  for (const c of s) { if (c !== '1') break; out.unshift(0); }
  return Uint8Array.from(out);
}
const P = 2n ** 255n - 19n;
const modpow = (b, e) => { let r = 1n; b %= P; while (e > 0n) { if (e & 1n) r = r * b % P; b = b * b % P; e >>= 1n; } return r; };
// ed25519 public key -> X25519 public key: u = (1 + y) / (1 - y) mod p
function edToX(pub) {
  if (pub.length !== 32) throw new Error('an ed25519 public key is 32 bytes');
  let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(i === 31 ? pub[i] & 0x7f : pub[i]);
  const u = (1n + y) * modpow((1n - y + P) % P, P - 2n) % P;
  const out = new Uint8Array(32);
  let v = u;
  for (let i = 0; i < 32; i++) { out[i] = Number(v & 255n); v >>= 8n; }
  return out;
}
// the X25519 secret of an ed25519 seed (what the page computes)
const xSecretOf = (seed32) => nacl.hash(seed32).slice(0, 32);

function selfTest() {
  const kp = nacl.sign.keyPair();
  const xs = xSecretOf(kp.secretKey.slice(0, 32));
  const want = nacl.box.keyPair.fromSecretKey(xs).publicKey;
  if (Buffer.compare(Buffer.from(edToX(kp.publicKey)), Buffer.from(want)) !== 0) throw new Error('self-test: the ed25519 to X25519 map disagrees');
  const eph = nacl.box.keyPair(), nonce = nacl.randomBytes(24), msg = nacl.randomBytes(64);
  const box = nacl.box(msg, nonce, edToX(kp.publicKey), eph.secretKey);
  const back = nacl.box.open(box, nonce, eph.publicKey, xs);
  if (!back || Buffer.compare(Buffer.from(back), Buffer.from(msg)) !== 0) throw new Error('self-test: a box did not open');
}

function main() {
  const [player, out, ...pairs] = process.argv.slice(2);
  if (!player || !out || !pairs.length) { console.error('usage: node launch/seal.js <player address> <out.json> <label>=<key file> ...'); process.exit(1); }
  for (let i = 0; i < 20; i++) selfTest();
  const to = edToX(b58decode(player));
  const items = pairs.map((p) => {
    const at = p.indexOf('=');
    const label = p.slice(0, at), file = p.slice(at + 1);
    const secret = Uint8Array.from(JSON.parse(fs.readFileSync(file, 'utf8')));
    if (secret.length !== 64) throw new Error(file + ': expected a 64-byte Solana key');
    const pub = nacl.sign.keyPair.fromSecretKey(secret).publicKey;
    const eph = nacl.box.keyPair(), nonce = nacl.randomBytes(24);
    const box = nacl.box(secret, nonce, to, eph.secretKey);
    eph.secretKey.fill(0);
    return { label, address: b58encode(pub), eph: Buffer.from(eph.publicKey).toString('base64'), nonce: Buffer.from(nonce).toString('base64'), box: Buffer.from(box).toString('base64') };
  });
  fs.writeFileSync(out, JSON.stringify({ v: 1, for: player, made: new Date().toISOString().slice(0, 10), items }, null, 1) + '\n');
  console.log(`sealed ${items.length} key(s) to ${player}: ${items.map((x) => x.label + ' ' + x.address).join(', ')}`);
}
function b58encode(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let s = '';
  while (n > 0n) { s = ALPHA[Number(n % 58n)] + s; n /= 58n; }
  for (const b of bytes) { if (b !== 0) break; s = '1' + s; }
  return s;
}
main();
