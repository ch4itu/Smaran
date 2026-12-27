// Plays whole games through the built program (in litesvm) and through carrom/src/sim.js, comparing the board, the rules'
// result, the queen, the turn and the winner after every stroke. Also tries what the program must refuse.
// usage: node twin.mjs <program.so> [games] [sim.js, when carrom/src is not beside programs/]     needs: npm i litesvm@1 @solana/web3.js@1
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(path.join(process.cwd(), 'x.js')), { LiteSVM } = req('litesvm'), W = req('@solana/web3.js');
const here = path.dirname(fileURLToPath(import.meta.url)), C = createRequire(import.meta.url)(process.argv[4] ? path.resolve(process.argv[4]) : path.join(here, '../../../carrom/src/sim.js'));
const svm = new LiteSVM(), I = svm.inner, pid = W.Keypair.generate().publicKey; I.addProgramFromFile(pid.toBytes(), process.argv[2]);
const vm = { airdrop: (k, n) => I.airdrop(k.toBytes(), n), latestBlockhash: () => I.latestBlockhash(), minimumBalanceForRentExemption: n => I.minimumBalanceForRentExemption(n), getClock: () => I.getClock(), setClock: c => I.setClock(c),
  getAccount: k => { const a = I.getAccount(k.toBytes()); return { data: typeof a.data === 'function' ? a.data() : a.data }; }, sendTransaction: t => I.sendLegacyTransaction(t.serialize()) };
const A = W.Keypair.generate(), B = W.Keypair.generate(), sa = W.Keypair.generate(), sb = W.Keypair.generate(), X = W.Keypair.generate();
for (const k of [A, B, sa, sb, X]) vm.airdrop(k.publicKey, 10n ** 11n);
const key = i => W.PublicKey.findProgramAddressSync([Buffer.from('cr-table'), Buffer.of(i)], pid)[0], T = key(0), BOARD = key(255);
const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; }, i32 = v => { const b = Buffer.alloc(4); b.writeInt32LE(v); return b; }, u64 = v => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; };
let nonce = 0;
function send(signer, data, extra = []) {
  const t = new W.Transaction().add(W.ComputeBudgetProgram.setComputeUnitLimit({ units: 1400000 }), W.ComputeBudgetProgram.setComputeUnitPrice({ microLamports: ++nonce }),
    new W.TransactionInstruction({ programId: pid, data: Buffer.concat(data.map(x => typeof x === 'number' ? Buffer.of(x) : Buffer.from(x))), keys: [{ pubkey: signer.publicKey, isSigner: true, isWritable: true }, { pubkey: T, isSigner: false, isWritable: true }, ...extra] }));
  t.recentBlockhash = vm.latestBlockhash(); t.feePayer = signer.publicKey; t.sign(signer);
  const r = vm.sendTransaction(t), m = typeof r.meta === 'function' ? r.meta() : r;
  let code = null; if (typeof r.err === 'function') { const e = r.err(); const inner = typeof e.err === 'function' ? e.err() : e; code = inner.code ?? String(e); }
  return { code, cu: Number(m.computeUnitsConsumed()) };
}
const must = (what, r, want = null) => { if (r.code !== want) { console.log('FAIL', what, 'got', r.code, 'want', want); process.exit(1); } };
const st = () => { const d = Buffer.from(vm.getAccount(T).data); const xy = []; for (let i = 0; i < 20; i++) xy.push([Number(d.readBigInt64LE(512 + 72 * i)), Number(d.readBigInt64LE(520 + 72 * i))]); return { d, phase: d[9], winner: d[11], match: d.readUInt32LE(12), shot: d.readUInt32LE(32), turn: d[36], first: d[37], queen: d[38], running: d[39], owed: [d[40 + 81], d[144 + 81]], potted: d.readUInt32LE(264), result: d.readUInt32LE(268), hash: d.readUInt32LE(284), xy, alive: d.readUInt32LE(512 + 1440) }; };
const sys = { pubkey: W.SystemProgram.programId, isSigner: false, isWritable: false };
must('init', send(X, [0, 0, u64(vm.minimumBalanceForRentExemption(2048n))], [sys]));
{ const save = T; const t = new W.Transaction().add(new W.TransactionInstruction({ programId: pid, data: Buffer.concat([Buffer.of(0, 255), u64(vm.minimumBalanceForRentExemption(8976n))]), keys: [{ pubkey: X.publicKey, isSigner: true, isWritable: true }, { pubkey: BOARD, isSigner: false, isWritable: true }, sys] })); t.recentBlockhash = vm.latestBlockhash(); t.feePayer = X.publicKey; t.sign(X); const r = vm.sendTransaction(t); if (typeof r.err === 'function') { console.log('FAIL board init', String(r.err())); process.exit(1); } }
let seed = 11; const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const games = +process.argv[3] || 30, cus = []; let strokes = 0, settles = 0, seen = 0, wins = [0, 0];
const nm = s => [s.length, Buffer.from(s)];
must('create', send(A, [2, 0, sa.publicKey.toBytes(), ...nm('asha')])); let s = st();
must('join own table', send(A, [3, 0, u32(s.match), sa.publicKey.toBytes(), ...nm('asha')]), 18);
must('join wrong match', send(B, [3, 0, u32(s.match + 1), sb.publicKey.toBytes(), ...nm('bala')]), 14);
must('join', send(B, [3, 0, u32(s.match), sb.publicKey.toBytes(), ...nm('bala')]));
must('create on a busy table', send(X, [2, 0, X.publicKey.toBytes(), ...nm('x')]), 21);
const strike = (who, seat, shot, a, m = s.match) => send(who, [5, 0, u32(m), seat, u32(shot), ...a.map(i32)]);
for (let g = 0; g < games; g++) {
  s = st(); const m = new C.Sim(), owed = [0, 0]; let queen = 255, turn = s.first, n = 0;
  if (s.first !== (s.match & 1)) { console.log('FAIL first'); process.exit(1); }
  for (;; n++) {
    // aim at a random coin of the player's own, from a clear place on the line
    const white = turn === s.first, mine = white ? C.WHITE : C.BLACK, sess = turn ? sb : sa, sy = turn ? C.LINE_Y : -C.LINE_Y;
    let a; for (;;) {
      // seeded random play, helped along by keeping the best of a few tries so that games end
      let best = null;
      for (let k = 0; k < (n > 25 ? 40 : 6); k++) {
        const x = Math.round((R() * 2 - 1) * C.LINE_X), ids = []; for (let i = 1; i < 20; i++) if (m.alive >> i & 1 && (i === 1 || mine >> i & 1)) ids.push(i);
        const c = ids[Math.floor(R() * ids.length)],
          an = R() < .85 ? Math.atan2(m.y[c] - sy, m.x[c] - x) + (R() - .5) * .12 : R() * Math.PI * 2; // any direction, backwards too
        const t = [x, Math.round(Math.cos(an) * 16384), Math.round(Math.sin(an) * 16384), Math.round(C.S_MIN + R() * (C.S_MAX - C.S_MIN))];
        if (m.check(turn, ...t)) continue; const c2 = m.copy(); c2.strike(turn, ...t); c2.run(); const pot = m.alive & ~c2.alive, v = C.count(pot & mine) * 2 + (pot & 2 ? 1 : 0) - (c2.alive & 1 ? 0 : 3) + R() * .1;
        if (!best || v > best.v) best = { v, t };
      }
      if (best) { a = best.t; break; }
    }
    if (g === 0 && n === 0) {
      must('strike out of turn', strike(turn ? sa : sb, 1 - turn, s.shot, a), 13); must('a stranger', strike(X, turn, s.shot, a), 6);
      must('wrong stroke number', strike(sess, turn, s.shot + 1, a), 7); must('too fast', strike(sess, turn, s.shot, [a[0], a[1], a[2], C.S_MAX + 1]), 15);
      must('off the line', strike(sess, turn, s.shot, [C.LINE_X + 1, a[1], a[2], a[3]]), 15);
      must('not a unit direction', strike(sess, turn, s.shot, [a[0], a[1] * 2, a[2] * 2, a[3]]), 15); must('early time call', send(turn ? sa : sb, [6, 0, u32(s.match), 1 - turn, u32(s.shot)]), 25);
      must('early record', send(X, [10, 0, u32(s.match)], [{ pubkey: BOARD, isSigner: false, isWritable: true }]), 5);
    }
    const before = m.alive, r = strike(sess, turn, s.shot, a); must('strike', r); let cu = r.cu, q = st();
    while (q.running) { settles++; must('busy', strike(sess, turn, q.shot, a), 8); const z = send(X, [4, 0, u32(q.match)]); must('settle', z); cu += z.cu; q = st(); }
    cus.push(cu); strokes++;
    m.strike(turn, ...a); m.run(); const S = { queen, owed: owed[turn], white, seat: turn }, o = C.rules(m, before, S); queen = S.queen; owed[turn] = S.owed; seen |= o.result;
    if (!(o.result & C.R.AGAIN) && o.winner > 1) turn = 1 - turn;
    const bad = [q.hash === o.hash, q.potted === o.potted, q.result === o.result, q.queen === queen, q.winner === o.winner, q.alive === m.alive, o.winner < 2 || q.turn === turn, q.owed[0] === owed[0] && q.owed[1] === owed[1], q.xy.every((p, i) => p[0] === m.x[i] && p[1] === m.y[i])].indexOf(false);
    if (bad >= 0) { console.log(`FAIL twin: game ${g} stroke ${n} check ${bad}`, q.result, o.result, q.queen, queen); process.exit(1); }
    s = q; if (o.winner < 2) { wins[o.winner === s.first ? 0 : 1]++; break; } if (n > 400) { console.log('no end'); process.exit(1); }
    // physics invariant: nothing outside, no two coins far inside each other
    for (let i = 1; i < 20; i++) if (m.alive >> i & 1) { if (Math.abs(m.x[i]) > C.HALF || Math.abs(m.y[i]) > C.HALF) { console.log('FAIL outside'); process.exit(1); } for (let j = 1; j < i; j++) if (m.alive >> j & 1 && Math.hypot(m.x[i] - m.x[j], m.y[i] - m.y[j]) < 2 * C.RC * .9) { console.log('FAIL overlap', Math.hypot(m.x[i] - m.x[j], m.y[i] - m.y[j]) / 2 / C.RC); process.exit(1); } }
  }
  const M = { pubkey: BOARD, isSigner: false, isWritable: true };
  must('rematch before record', send(sa, [15, 0, u32(s.match), 0]), 28); must('record', send(X, [10, 0, u32(s.match)], [M])); must('record twice', send(X, [10, 0, u32(s.match)], [M]), 26);
  must('emote', send(sa, [13, 0, u32(s.match), 0, 3])); must('rematch a', send(sa, [15, 0, u32(s.match), 0])); must('rematch b', send(sb, [15, 0, u32(s.match), 1]));
}
s = st(); const slow = s.turn, other = 1 - slow, O = other ? sb : sa; let clock = vm.getClock(), shot = s.shot;
{ // the live aim: shown, never used; and the slow player's own page may pass the turn
  clock.unixTimestamp += 5n; vm.setClock(clock);
  const i16 = v => { const b = Buffer.alloc(2); b.writeInt16LE(v); return b; }, on = 1 - other, son = on ? sb : sa, aim = (who, seat, n, x) => send(who, [17, 0, u32(s.match), seat, u32(n), i32(x), i16(16384), i16(-5), i16(700)]);
  must('aim', aim(son, on, shot, 12345)); let d = st().d; if (d.readUInt32LE(456) !== shot || d.readInt32LE(460) !== 12345 || d.readInt16LE(464) !== 16384 || d.readUInt16LE(468) !== 700 || d.readUInt32LE(472 + 4 * on) !== Number(clock.unixTimestamp)) { console.log('FAIL aim bytes'); process.exit(1); }
  must('present', aim(other ? sb : sa, other, shot, 999)); d = st().d; if (d.readInt32LE(460) !== 12345 || !d.readUInt32LE(472 + 4 * other)) { console.log('FAIL the waiting player changed the aim'); process.exit(1); }
  must('aim by a stranger', aim(X, on, shot, 1), 6); must('aim for another match', send(son, [17, 0, u32(s.match + 1), on, u32(shot), i32(0), i16(0), i16(0), i16(0)]), 14);
  must('slow player passes too early', send(son, [6, 0, u32(s.match), on, u32(shot)]), 25);
}
const page = (who, seat) => send(who, [17, 0, u32(s.match), seat, u32(shot), i32(0), ...[0, 0, 0].map(() => Buffer.alloc(2))]);
if (process.argv.includes('--quit')) { // the player on turn closed the page: one missed turn, the other wins and is counted
  clock.unixTimestamp += 46n; vm.setClock(clock); must('time call', send(O, [6, 0, u32(s.match), other, u32(shot)])); const q = st();
  if (q.phase !== 3 || q.winner !== other) { console.log('FAIL quitting', q.phase, q.winner); process.exit(1); }
  must('record after quitting', send(O, [10, 0, u32(s.match)], [{ pubkey: BOARD, isSigner: false, isWritable: true }])); console.log('ok: closing the page loses, and the win is counted'); process.exit(0);
}
for (let i = 0; i < 1; i++) { clock.unixTimestamp += 20n; vm.setClock(clock); must('still there', page(slow ? sb : sa, slow)); clock.unixTimestamp += 26n; vm.setClock(clock); must('time call', send(O, [6, 0, u32(s.match), other, u32(shot)])); }
{ const q = st(); if (q.turn !== other) { console.log('FAIL the turn did not pass'); process.exit(1); } clock.unixTimestamp += 46n; vm.setClock(clock);
  must('own time call', send(O, [6, 0, u32(q.match), other, u32(q.shot)])); if (st().turn !== slow) { console.log('FAIL own time call'); process.exit(1); } }
{ // both pages silent: the table can be taken after 90 seconds, not while either page is heard
  const take = () => send(X, [2, 0, X.publicKey.toBytes(), ...nm('x')]), here = (who, seat) => send(who, [17, 0, u32(st().match), seat, u32(0), i32(0), ...[0, 0, 0].map(() => Buffer.alloc(2))]);
  clock.unixTimestamp += 60n; vm.setClock(clock); must('one page is heard', here(sa, 0)); clock.unixTimestamp += 60n; vm.setClock(clock); must('taken while a player is there', take(), 21);
  if (process.argv.includes('--away')) { clock.unixTimestamp += 31n; vm.setClock(clock); must('taken when both have left', take()); console.log('ok: a table both players left is open again'); process.exit(0); } }
must('leave', send(O, [7, 0, u32(s.match), other])); if (st().winner !== slow) { console.log('FAIL leave winner'); process.exit(1); }
const b = Buffer.from(vm.getAccount(BOARD).data); cus.sort((x, y) => x - y);
console.log(`ok: ${games} games, ${strokes} strokes equal (white won ${wins[0]}, black ${wins[1]}); outcomes seen ${seen.toString(2)}`);
console.log(`compute per stroke: median ${cus[cus.length >> 1]}, max ${cus.at(-1)}; strokes needing a second transaction: ${settles}`);
console.log('board row 0:', b.subarray(17 + 32, 17 + 36).toString(), 'wins', b.readUInt16LE(64), 'games', b.readUInt16LE(66), 'coins', b.readUInt16LE(68), 'queens', b.readUInt16LE(70));
