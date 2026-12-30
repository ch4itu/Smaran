// The city's program itself, run in a small local Solana (litesvm): a player carries a word between two residents.
// usage: node svarga/tests/words-program.js programs/target/bpfel-unknown-none/release/libsmaran_city.so
const { LiteSVM } = require('litesvm'), { address, lamports, getTransactionDecoder } = require('@solana/kit'), W = require('@solana/web3.js'), fs = require('fs');
const CITY = new W.PublicKey(JSON.parse(fs.readFileSync(__dirname + '/../../launch/devnet.json')).CITY), A = (k) => address(k.toBase58()), pda = (s, i) => W.PublicKey.findProgramAddressSync([Buffer.from(s), Buffer.from([i])], CITY)[0];
let failed = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) failed++; };
const svm = new LiteSVM(); svm.addProgramFromFile(A(CITY), process.argv[2]);
const player = () => { const k = W.Keypair.generate(); svm.airdrop(A(k.publicKey), lamports(1_000_000_000n)); return k; }, clock = (t) => { const c = svm.getClock(); c.unixTimestamp = BigInt(t); svm.setClock(c); };
const put = (key, magic, idx) => { const data = new Uint8Array(10208); data.set(Buffer.from(magic)); data[8] = idx; data[9] = 1; svm.setAccount({ address: A(key), data, executable: false, lamports: lamports(100_000_000n), programAddress: A(CITY), space: 10208n }); };
const read = (key) => new Uint8Array(svm.getAccount(A(key)).data), WORDS = pda('svarga-words', 0), SECOND = pda('svarga-words', 1); put(WORDS, 'SVWORDS1', 0); put(SECOND, 'SVWORDS1', 1); for (let i = 0; i < 4; i++) put(pda('svarga-avatars', i), 'SVAVATR1', i);
const meta = (pubkey, isWritable, isSigner = false) => ({ pubkey, isSigner, isWritable }), mine = (k) => pda('svarga-avatars', k.publicKey.toBytes()[0] % 4);
const send = (k, keys, data) => { const t = new W.Transaction().add(new W.TransactionInstruction({ programId: CITY, keys: [meta(k.publicKey, true, true), ...keys], data: Buffer.from(data) })); t.recentBlockhash = svm.latestBlockhash(); t.feePayer = k.publicKey; t.sign(k); const r = svm.sendTransaction(getTransactionDecoder().decode(t.serialize())); svm.expireBlockhash(); if (!r.meta) return 0; const m = /custom program error: 0x([0-9a-f]+)/.exec(r.meta().logs().join(' ')); return m ? parseInt(m[1], 16) : -1; };
const arrive = (k) => send(k, [meta(mine(k), true)], [11, k.publicKey.toBytes()[0] % 4, 3]), carry = (k, couple, acct = WORDS, idx = 0, av = mine(k)) => send(k, [meta(acct, true), meta(av, true)], [23, idx, couple]);
const T = 1798502400, bit = (d, c) => read(WORDS)[32 + 84 * 36 + d * 11 + (c >> 3)] >> (c & 7) & 1, a = player(), b = player(), c = player();
clock(T + 3 * 86400 + 100);
ok(carry(a, 7) === 1, 'a player with no entry in the city is refused'); ok(arrive(a) === 0 && arrive(b) === 0, 'two players arrive');
ok(carry(a, 7) === 0 && bit(3, 7) === 1 && bit(2, 7) === 0 && bit(3, 6) === 0, 'a word is kept for that couple and day, and no other');
{ const w = read(WORDS), o = 32 + 7 * 36; ok(Buffer.from(w.slice(o, o + 32)).equals(a.publicKey.toBuffer()) && w[o + 32] === 4, 'with who carried it, and when'); ok(w[20] === 1 && read(mine(a))[20] === 1, 'and both accounts wait to be saved'); }
ok(carry(a, 8) === 25, 'one word a day'); ok(carry(b, 7) === 27 && carry(b, 9) === 0, 'one a day for a couple, and whoever was second keeps theirs');
clock(T + 4 * 86400); ok(carry(a, 7) === 0 && bit(4, 7) === 1, 'a new word the next day'); clock(T + 5 * 86400); ok(carry(a, 84) === 12, 'there is no couple 84'); ok(carry(a, 1, SECOND, 1) === 12, 'nor a day of another account');
{ const other = [0, 1, 2, 3].map((i) => pda('svarga-avatars', i)).find((k) => !k.equals(mine(a))); ok(carry(a, 1, WORDS, 0, other) === 9, 'an avatar account that is not theirs is refused'); }
{ const f = W.Keypair.generate(); svm.setAccount({ address: A(f.publicKey), data: read(WORDS), executable: false, lamports: lamports(100_000_000n), programAddress: A(CITY), space: 10208n }); ok(carry(a, 1, f.publicKey) === 9, 'and so is an account that only looks like the words'); }
ok(arrive(a) === 0 && carry(a, 1) === 0, 'after all that, today\'s word still works'); clock(T - 5); ok(arrive(c) === 0 && carry(c, 1) === 12, 'and none before the first day');
console.log(failed ? failed + ' failed' : 'all passed'); process.exit(failed ? 1 : 0);
