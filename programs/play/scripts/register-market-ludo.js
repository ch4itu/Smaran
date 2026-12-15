// Registers Market Ludo (programs/vegam) as a game in SMARAN PLAY's registry on MagicBlock's private rollup (devnet-tee).
const W = require('@solana/web3.js'), fs = require('fs'), nacl = require('tweetnacl'), bs58 = require('bs58');
const TEE = 'https://devnet-tee.magicblock.app';
const PLAY = new W.PublicKey('HUS4FPeXKqybWdZh4MGb6bjhH87A1oRCoSNQQck2SN5B');
const VEGAM = new W.PublicKey('7PZ7J76BcBjiKbzx73Dud9vYoduWh5RZuFoHB9N7JWXN');
const op = W.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync('/home/claude/secrets/devnet-admin.json'))));
const REG = W.PublicKey.findProgramAddressSync([Buffer.from('play-reg')], PLAY)[0];
const games = (d) => { const out = []; for (let i = 0; i < d[49]; i++) { const o = 64 + i * 49; out.push({ id: Buffer.from(d.subarray(o, o + 16)).toString().replace(/\0+$/, ''), prog: new W.PublicKey(d.subarray(o + 16, o + 48)).toBase58(), on: d[o + 48] }); } return out; };
(async () => {
  // the private rollup asks for a token: sign its challenge with the operator key
  const { challenge } = await (await fetch(`${TEE}/auth/challenge?pubkey=${op.publicKey.toBase58()}`)).json();
  const sigc = nacl.sign.detached(Buffer.from(challenge), op.secretKey);
  const j = await (await fetch(`${TEE}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pubkey: op.publicKey.toBase58(), challenge, signature: (bs58.default || bs58).encode(sigc) }) })).json();
  if (!j.token) throw new Error('no token: ' + JSON.stringify(j).slice(0, 200));
  const c = new W.Connection(`${TEE}?token=${encodeURIComponent(j.token)}`, 'confirmed');
  const before = await c.getAccountInfo(REG);
  console.log('frozen', before.data[48], 'games before', JSON.stringify(games(before.data)));
  const id = Buffer.alloc(16); id.write('market-ludo');
  const data = Buffer.concat([Buffer.from([4]), id, VEGAM.toBuffer(), Buffer.from([1])]);
  const ix = new W.TransactionInstruction({ programId: PLAY, keys: [{ pubkey: op.publicKey, isSigner: true, isWritable: false }, { pubkey: REG, isSigner: false, isWritable: true }], data });
  const tx = new W.Transaction().add(ix); tx.feePayer = op.publicKey; tx.recentBlockhash = (await c.getLatestBlockhash()).blockhash; tx.sign(op);
  const sig = await c.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  const res = await c.confirmTransaction(sig, 'confirmed');
  console.log('register', res.value.err ? 'FAILED ' + JSON.stringify(res.value.err) : 'ok');
  const after = await c.getAccountInfo(REG);
  console.log('games after', JSON.stringify(games(after.data)));
})().catch((e) => { console.error(e.message); process.exit(1); });
