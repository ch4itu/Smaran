// Whole matches at a table with four chairs, through the built program (in litesvm) and through carrom/src/sim.js with the
// quarter turns the page makes. In some games a player leaves on the way.
// usage: node four.mjs <program.so> [games] [sim.js]     needs: npm i litesvm@1 @solana/web3.js@1
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(path.join(process.cwd(), 'x.js')), { LiteSVM } = req('litesvm'), W = req('@solana/web3.js');
const here = path.dirname(fileURLToPath(import.meta.url)), C = createRequire(import.meta.url)(process.argv[4] ? path.resolve(process.argv[4]) : path.join(here, '../../../carrom/src/sim.js'));
const I = new LiteSVM().inner, pid = W.Keypair.generate().publicKey; I.addProgramFromFile(pid.toBytes(), process.argv[2]);
const K = [0, 1, 2, 3].map(() => ({ id: W.Keypair.generate(), s: W.Keypair.generate() })), X = W.Keypair.generate(); for (const k of [...K.flatMap(k => [k.id, k.s]), X]) I.airdrop(k.publicKey.toBytes(), 10n ** 11n);
const key = i => W.PublicKey.findProgramAddressSync([Buffer.from('cr-table'), Buffer.of(i)], pid)[0], IDX = 9, T = key(IDX), BOARD = key(255), M = { pubkey: BOARD, isSigner: false, isWritable: true }, sys = { pubkey: W.SystemProgram.programId, isSigner: false, isWritable: false };
const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; }, i32 = v => { const b = Buffer.alloc(4); b.writeInt32LE(v); return b; }, u64 = v => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; };
let nonce = 0; function send(by, data, extra = [], to = T) {
  const t = new W.Transaction().add(W.ComputeBudgetProgram.setComputeUnitLimit({ units: 1400000 }), W.ComputeBudgetProgram.setComputeUnitPrice({ microLamports: ++nonce }), new W.TransactionInstruction({ programId: pid, data: Buffer.concat(data.map(x => typeof x === 'number' ? Buffer.of(x) : Buffer.from(x))), keys: [{ pubkey: by.publicKey, isSigner: true, isWritable: true }, { pubkey: to, isSigner: false, isWritable: true }, ...extra] }));
  t.recentBlockhash = I.latestBlockhash(); t.feePayer = by.publicKey; t.sign(by); const r = I.sendLegacyTransaction(t.serialize()); let code = null; if (typeof r.err === 'function') { const e = r.err(), n = typeof e.err === 'function' ? e.err() : e; code = n.code ?? String(e); } return code; }
const bad = m => { console.log('FAIL', m); process.exit(1); }, must = (what, code, want = null) => { if (code !== want) bad(`${what}: got ${code}, want ${want}`); };
const at = s => s < 2 ? 40 + 104 * s : 2048 + 104 * (s - 2), data = k => { const a = I.getAccount(k.toBytes()); return Buffer.from(typeof a.data === 'function' ? a.data() : a.data); };
const st = () => { const d = data(T); return { d, phase: d[9], seated: d[10], winner: d[11], match: d.readUInt32LE(12), shot: d.readUInt32LE(32), turn: d[36], first: d[37], queen: d[38], running: d[39], slot: d[2256], alive: d.readUInt32LE(512 + 1440), hash: d.readUInt32LE(284), result: d.readUInt32LE(268), owed: [d[40 + 81], d[144 + 81]], flags: [0, 1, 2, 3].map(s => d[at(s) + 80]), xy: [...Array(20).keys()].map(i => [Number(d.readBigInt64LE(512 + 72 * i)), Number(d.readBigInt64LE(520 + 72 * i))]) }; };
const nm = s => [s.length, Buffer.from(s)], NAMES = ['asha', 'bala', 'chitra', 'dev'], wait = n => { const c = I.getClock(); c.unixTimestamp += BigInt(n); I.setClock(c); };
must('init', send(X, [0, IDX, u64(I.minimumBalanceForRentExemption(2304n))], [sys])); must('board', send(X, [0, 255, u64(I.minimumBalanceForRentExemption(8976n))], [sys], BOARD)); must('no thirteenth table', send(X, [0, 12, u64(I.minimumBalanceForRentExemption(2304n))], [sys], key(12)), 12); wait(100000);
const sit = (p, seat, m) => send(K[p].id, [18, IDX, u32(m), seat, K[p].s.publicKey.toBytes(), ...nm(NAMES[p])]), create = () => send(K[0].id, [2, IDX, K[0].s.publicKey.toBytes(), ...nm(NAMES[0])]), quarter = (m, k) => { while (k--) for (let i = 1; i < 20; i++) if (m.alive >> i & 1) { const x = m.x[i]; m.x[i] = m.y[i]; m.y[i] = -x; } };
let seed = 5; const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; let strokes = 0, left = 0, seen = 0, wins = [0, 0], dropped = 0, last = null;
for (let g = 0; g < (+process.argv[3] || 8); g++) {
  let s = st(), away; const again = last && last.length === 4; if (last && !again) must('no rematch after someone left', send(K[last[0]].s, [15, IDX, u32(s.match), last[0]]), 5);
  if (again) { for (const p of last) must('rematch', send(K[p].s, [15, IDX, u32(s.match), p])); s = st(); if (s.phase !== 2) bad('rematch did not begin'); away = new Set([0, 1, 2, 3].filter(p => !last.includes(p))); }
  else {
    if (g) wait(25); must('create', create()); s = st(); const m = s.match; must('the old Join is for two chairs', send(K[1].id, [3, IDX, u32(m), K[1].s.publicKey.toBytes(), ...nm('bala')]), 5); must('a taken chair', sit(1, 0, m), 21);
    must('move', sit(0, 2, m)); must('and back', sit(0, 0, m)); must('sit', sit(1, 3, m)); must('move across', sit(1, 1, m)); must('sit', sit(2, 2, m));
    must('leave the lobby', send(K[2].s, [7, IDX, u32(m), 2])); if (st().seated !== 3) bad('lobby seats'); must('sit again', sit(2, 2, m)); must('fourth', sit(3, 3, m)); away = new Set;
    s = st(); if (s.phase !== 2) bad('did not begin');
  }
  const holder = q => away.has(q) ? q ^ 2 : q, m = new C.Sim(), owed = [0, 0]; let slot = s.match & 3, turn = holder(slot), queen = 255, winner = 255; const white = slot & 1;
  const go = q => { const to = holder(q); quarter(m, (to - turn + 4) % 4); slot = q; turn = to; };
  for (let n = 0; ; n++) {
    s = st(); const same = [s.turn === turn, s.slot === slot, s.alive === m.alive, s.queen === queen, s.owed[0] === owed[0] && s.owed[1] === owed[1], s.xy.every((p, i) => p[0] === m.x[i] && p[1] === m.y[i])].indexOf(false); if (same >= 0) bad(`game ${g} stroke ${n} check ${same}: ${s.turn}/${turn} ${s.slot}/${slot}`);
    if (n === 6 && g % 2 === 0 && !away.size) { const p = g % 4 ? turn : (turn + 1) % 4; must('leave', send(K[p].s, [7, IDX, u32(s.match), p])); away.add(p); left++; if (p === turn) go(slot); if (st().phase !== 2) bad('the match should go on'); continue; }
    if (n === 9 && g % 4 === 3 && !away.size) { const p = turn; for (const q of [0, 1, 2, 3]) must('present', send(K[q].s, [17, IDX, u32(s.match), q, u32(s.shot), i32(0), 0, 0, 0, 0, 0, 0])); wait(46); must('time', send(K[(p + 1) % 4].s, [6, IDX, u32(s.match), (p + 1) % 4, u32(s.shot)])); away.add(p); dropped++; if (queen === 2 + (p & 1)) { m.putBack(1); queen = 255; } go((slot + 1) % 4); continue; }
    const team = turn & 1, mine = team === white ? C.WHITE : C.BLACK; let best = null; while (!best) for (let k = 0; k < (n > 20 ? 40 : 6); k++) { const x = Math.round((R() * 2 - 1) * C.LINE_X), ids = []; for (let i = 1; i < 20; i++) if (m.alive >> i & 1 && (i === 1 || mine >> i & 1)) ids.push(i); const c = ids[Math.floor(R() * ids.length)], an = Math.atan2(m.y[c] + C.LINE_Y, m.x[c] - x) + (R() - .5) * .12, t = [x, Math.round(Math.cos(an) * 16384), Math.round(Math.sin(an) * 16384), Math.round(C.S_MIN + R() * (C.S_MAX - C.S_MIN))]; if (m.check(0, ...t)) continue; const q = m.copy(); q.strike(0, ...t); q.run(); const pot = m.alive & ~q.alive, v = C.count(pot & mine) * 2 + (pot & 2 ? 1 : 0) - (q.alive & 1 ? 0 : 3) + R() * .1; if (!best || v > best.v) best = { v, t }; }
    const hit = p => send(K[p].s, [5, IDX, u32(s.match), p, u32(s.shot), ...best.t.map(i32)]); if (n < 3) must('out of turn', hit(holder((slot + 1) % 4)), 13); must('stroke', hit(turn)); strokes++; while (st().running) must('settle', send(X, [4, IDX, u32(s.match)]));
    const before = m.alive; m.strike(0, ...best.t); m.run(); const S = { queen, owed: owed[team], white: team === white, seat: team }, o = C.rules(m, before, S); queen = S.queen; owed[team] = S.owed; seen |= o.result; const q = st(); if (q.hash !== o.hash || q.result !== o.result || q.winner !== o.winner) bad(`game ${g} stroke ${n} result`);
    if (o.winner < 2) { winner = o.winner; break; } if (!(o.result & C.R.AGAIN)) go((slot + 1) % 4); if (n > 500) bad('no end');
  }
  wins[winner === white ? 0 : 1]++; must('record', send(X, [10, IDX, u32(st().match)], [M])); must('once', send(X, [10, IDX, u32(st().match)], [M]), 26); last = [0, 1, 2, 3].filter(p => !away.has(p));
}
// a team with nobody left loses, and a table everybody left opens again
wait(25); must('create', create()); let m = st().match; for (const p of [1, 2, 3]) must('sit', sit(p, p, m)); must('leave', send(K[1].s, [7, IDX, u32(m), 1])); must('leave', send(K[3].s, [7, IDX, u32(m), 3])); if (st().phase !== 3 || st().winner !== 0) bad('an empty team should lose');
wait(25); must('create', create()); m = st().match; must('sit', sit(1, 1, m)); wait(80); must('a silent chair can be taken', sit(2, 1, m));
const b = data(BOARD); const rows = [...Array(b.readUInt16LE(8)).keys()].map(r => { const o = 16 + 56 * r; return b.subarray(o + 33, o + 33 + b[o + 32]) + ' ' + b.readUInt16LE(o + 48) + '/' + b.readUInt16LE(o + 50); });
console.log(`ok: ${strokes} strokes equal, white won ${wins[0]}, black ${wins[1]}; ${left} left on the way, ${dropped} dropped by the clock; outcomes seen ${seen.toString(2)}; wins/games: ${rows.join(', ')}`);
