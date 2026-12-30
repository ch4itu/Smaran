// What sign-up through the door does when Solana goes silent in the middle. No network. node login/tests/door-stall.js [page or bundle]
const fs = require('fs'), src = fs.readFileSync(process.argv[2] || __dirname + '/../../magic-over/index.html', 'utf8'), at = src.indexOf('  async function sendThroughDoor('), code = src.slice(at, src.indexOf('\n  }\n', at) + 4);
let bad = 0; const ok = (n, p, d = '') => { if (!p) bad++; console.log(p ? 'PASS' : 'FAIL', n, d); };
function world(rpc, doors) { // the function itself, with a clock and an RPC of our own
  const w = { t: 0, sent: 0, calls: 0 }; const env = { assertDevnet: async () => {}, sleep: async (ms) => { w.t += ms; if (++w.calls > 5000) throw new Error('WAITS FOR EVER'); }, doorsNow: async () => doors, DOOR_FULL: 100000, playerKey: () => null, compileMessage: () => new Uint8Array(4), computeIx: () => 0, fillIx: () => 0, nacl: { sign: { detached: () => new Uint8Array(64) } }, C: { bytesToBase64: () => 'x', concat: () => new Uint8Array(1) }, shortvec: () => [2], b58encode: () => 'SIG', customCode: (e) => e?.InstructionError?.[1]?.Custom ?? null, ERRORS: {}, explainTxError: () => 'no',
    Date: { now: () => w.t }, rpc: async (u, m) => { if (m === 'getLatestBlockhash') return { value: { blockhash: 'b', lastValidBlockHeight: 100 } }; if (m === 'sendTransaction') w.sent++; w.t += 50; return rpc(m, w); } };
  w.run = new Function(...Object.keys(env), code + '\nreturn sendThroughDoor;')(...Object.values(env)); return w;
}
const one = [{ door: { addr: 'D', sk: 0 }, left: 20000 }], go = (w) => w.run('u', { sk: 0 }, [{ data: [1] }], 'Sign-up').then((r) => ({ r }), (e) => ({ e }));
(async () => {
  { const w = world((m) => { if (m === 'sendTransaction') return 'SIG'; throw new Error('timeout'); }, one), x = await go(w); ok('no answer after sending: it ends, says that it is not known, and keeps the signature', x.e?.code === 'NO_ANSWER' && x.e.signature === 'SIG' && /not known/.test(x.e.message) && w.t < 200000, `${Math.round(w.t / 1000)} s, ${x.e?.message.slice(0, 40)}`); }
  { let n = 0; const w = world((m) => { if (m === 'sendTransaction' && n++ === 0) throw new Error('timeout'); if (m === 'getSignatureStatuses') return { value: [{ confirmationStatus: 'confirmed' }] }; return 1; }, one), x = await go(w); ok('the answer to sending is lost, but it arrived: that is seen, and nothing about an empty fund', x.r === 'SIG' && w.sent === 1, x.e?.message || ''); }
  { const w = world((m) => { if (m === 'sendTransaction') throw Object.assign(new Error('busy'), { rpc: { data: {} } }); return null; }, one), x = await go(w); ok('a door that is refused is still left for another one', x.e?.code === 'NO_DOOR'); }
  { const w = world((m) => (m === 'getSignatureStatuses' ? { value: [{ confirmationStatus: 'confirmed' }] } : 1), one), x = await go(w); ok('the usual way still works', x.r === 'SIG'); }
  process.exit(bad ? 1 : 0);
})();
