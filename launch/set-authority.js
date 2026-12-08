'use strict';
// Hands a deployed program's upgrade authority to another address (the owner's own wallet), then reads it back.
// After this only the new address can upgrade the program. The current authority signs; nothing else changes.
// usage: node launch/set-authority.js <rpc> <current authority keypair json> <program address> <new authority address> [--yes]
//   without --yes it only shows what it would do
const fs = require('fs'), path = require('path');
const W = require(path.join(__dirname, '..', 'programs/save-fund/refill/node_modules/@solana/web3.js'));
const [rpc, authFile, program, next] = process.argv.slice(2);
if (!rpc || !authFile || !program || !next) { console.error('usage: node launch/set-authority.js <rpc> <authority.json> <program> <new authority> [--yes]'); process.exit(2); }
const LOADER = new W.PublicKey('BPFLoaderUpgradeab1e11111111111111111111111');
const auth = W.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(authFile, 'utf8'))));
const prog = new W.PublicKey(program), to = new W.PublicKey(next);
const c = new W.Connection(rpc, 'confirmed');
const programData = W.PublicKey.findProgramAddressSync([prog.toBuffer()], LOADER)[0];
async function authority() {
  const a = await c.getAccountInfo(programData);
  if (!a || !a.owner.equals(LOADER) || a.data.readUInt32LE(0) !== 3) throw new Error('not an upgradeable program: ' + program);
  return a.data[12] ? new W.PublicKey(a.data.subarray(13, 45)).toBase58() : null;
}
(async () => {
  const now = await authority();
  console.log(`program ${program}\n  upgrade authority now: ${now || 'none (immutable)'}\n  new upgrade authority: ${to.toBase58()}`);
  if (now !== auth.publicKey.toBase58()) throw new Error('the given key is not the current upgrade authority');
  if (!process.argv.includes('--yes')) { console.log('dry run: add --yes to hand it over'); return; }
  // SetAuthority (instruction 4): [program data w, current authority s, new authority]
  const ix = new W.TransactionInstruction({ programId: LOADER, data: Buffer.from([4, 0, 0, 0]), keys: [
    { pubkey: programData, isSigner: false, isWritable: true }, { pubkey: auth.publicKey, isSigner: true, isWritable: false }, { pubkey: to, isSigner: false, isWritable: false }] });
  const sig = await W.sendAndConfirmTransaction(c, new W.Transaction().add(ix), [auth], { commitment: 'confirmed' });
  const after = await authority();
  console.log(`  done (${sig}): upgrade authority is now ${after}`);
  if (after !== to.toBase58()) throw new Error('read back a different authority');
})().catch(e => { console.error(e.message); process.exit(1); });
