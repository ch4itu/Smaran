'use strict';
// Long Tail Derby keeper: keeps rounds going. Opens a round when none is running (5 trending Solana tokens from
// CoinGecko, with their prices) and closes a finished one (prices again). Any key can do this; rounds opened by the
// key set as keeper in the board are marked "keeper" in the game. No CoinGecko key is needed (keyless API).
// usage: node derby/keeper.js <program address> <keypair file | env:VAR> [--loop] [--pick 45] [--race 225 (from open, so 3 minutes of racing)] [--er url]
// One step by default (for a scheduled job); --loop keeps going until stopped.
const fs = require('fs');
const path = require('path');
const W = require(require.resolve('@solana/web3.js', { paths: [__dirname, path.join(__dirname, '../programs/save-fund/refill')] }));
const D = require('./derby-core.js');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
if (args.length < 2) { console.error('usage: node derby/keeper.js <program> <keypair file | env:VAR> [--loop]'); process.exit(2); }
const PROGRAM = new W.PublicKey(args[0]);
const secret = args[1].startsWith('env:') ? process.env[args[1].slice(4)] : fs.readFileSync(args[1], 'utf8');
if (!secret) { console.error('no keypair'); process.exit(2); }
const me = W.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret)));
const er = new W.Connection(opt('--er', 'https://devnet-as.magicblock.app'), 'confirmed');
const PICK = Number(opt('--pick', 45)), RACE = Number(opt('--race', 225));
const BOARD = W.PublicKey.findProgramAddressSync([Buffer.from('smaran-derby-board')], PROGRAM)[0];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function send(data) {
  const tx = new W.Transaction({ feePayer: me.publicKey, recentBlockhash: (await er.getLatestBlockhash()).blockhash })
    .add(new W.TransactionInstruction({ programId: PROGRAM, data: Buffer.from(data), keys: [{ pubkey: me.publicKey, isSigner: true, isWritable: false }, { pubkey: BOARD, isSigner: false, isWritable: true }] }));
  tx.sign(me);
  const sig = await er.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  for (let i = 0; i < 60; i++) {
    const st = (await er.getSignatureStatuses([sig])).value[0];
    if (st && st.err) { const c = st.err.InstructionError && st.err.InstructionError[1] && st.err.InstructionError[1].Custom; throw new Error((D.ERRORS[c] || JSON.stringify(st.err)) + ' ' + sig); }
    if (st && st.confirmationStatus) return sig;
    await sleep(500);
  }
  throw new Error('not confirmed ' + sig);
}
async function board() {
  const a = await er.getAccountInfo(BOARD);
  if (!a) throw new Error('board not found on the rollup');
  return D.readBoard(W, a.data);
}

/** One step. Returns seconds to wait before the next useful step. */
async function step() {
  const now = Math.floor(Date.now() / 1000);
  const b = await board();
  const r = b.latest, st = D.stage(r, now);
  if (st === 'ending') {
    const p = await D.prices(r.runners.map((x) => x.mint));
    const ends = r.runners.map((x) => p.get(x.mint) || x.start); // a token CoinGecko no longer prices: no change
    const sig = await send(D.closeData(r.id, ends));
    say(`closed round ${r.id}`, r.runners.map((x, i) => `${x.symbol} ${(Number(ends[i]) / Number(x.start) * 100 - 100).toFixed(2)}%`).join(', '), sig.slice(0, 12));
    return 2;
  }
  if (st === 'none' || st === 'closed' || st === 'void') {
    const runners = await D.trendingRunners(5);
    if (runners.length < 2) { say('CoinGecko gave fewer than 2 usable tokens; trying later'); return 60; }
    const id = b.lastId + 1;
    const sig = await send(D.openData(W, id, PICK, RACE, runners));
    say(`opened round ${id}:`, runners.map((x) => x.symbol).join(', '), sig.slice(0, 12));
    return PICK + 1;
  }
  return Math.max(2, (st === 'picking' ? r.lock : r.end) - now + 1);
}

(async () => {
  say('keeper', me.publicKey.toBase58(), 'board', BOARD.toBase58());
  if (!args.includes('--loop')) { await step(); return; }
  for (;;) {
    let wait = 15;
    try { wait = await step(); } catch (e) { say('error:', e.message); wait = 20; }
    await sleep(wait * 1000);
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
