// Puts a prepared list of programs and accounts on Solana from the owner's own browser (launch/move-page.js makes the page).
// The operator key never leaves the page. Every step first reads what is already there, so it can be stopped and started
// again at any point: nothing is paid twice, and an upload goes on where it was.
// plan: { programs: [{ name, id, so: Uint8Array, key?: 64 bytes for a new program }], accounts: [{ label, program, address, size,
//   reserve, init: [..., 'L'] (L = the lamports, 8 bytes), lend: [...], payer?: address }] }
(function (root) {
  'use strict';
  const LOADER = 'BPFLoaderUpgradeab1e11111111111111111111111', DLP = 'DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh', CHUNK = 950;
  const LEND = 3_300_000, FEES = 12_000_000; // the small deposit for lending one account to MagicBlock (rounded up), and all fees together
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
  function mover({ W, conn, er, op, plan, say = () => {} }) {
    const PK = (s) => new W.PublicKey(s), L = PK(LOADER), D = PK(DLP), SYS = W.SystemProgram.programId, me = op.publicKey;
    const enc = (s) => new TextEncoder().encode(s), pda = (seeds, p) => W.PublicKey.findProgramAddressSync(seeds, p)[0];
    const k = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });
    const u32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return [...b]; };
    const u64 = (v) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v), true); return [...b]; };
    const ix = (programId, keys, data) => new W.TransactionInstruction({ programId, keys, data: globalThis.Buffer ? globalThis.Buffer.from(data) : Uint8Array.from(data) });
    const price = (units) => [W.ComputeBudgetProgram.setComputeUnitLimit({ units }), W.ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50000 })];
    const rents = new Map(), rent = async (n) => { if (!rents.has(n)) rents.set(n, await again(() => conn.getMinimumBalanceForRentExemption(n))); return rents.get(n); };
    async function again(fn) { for (let n = 1; ; n++) try { return await fn(); } catch (e) { if (n >= 8) throw e; await sleep(700 * n); } }
    const info = (a) => again(() => conn.getAccountInfo(a, 'confirmed'));
    const dataOf = (p) => pda([p.toBytes()], L);

    async function build(ixs, signers, units) {
      const tx = new W.Transaction().add(...price(units), ...ixs);
      tx.feePayer = me; tx.recentBlockhash = (await again(() => conn.getLatestBlockhash('confirmed'))).blockhash; tx.sign(op, ...signers);
      return tx.serialize();
    }
    // one step: sent, and waited for. Before it is tried again its old transaction can no longer count.
    async function send(ixs, signers = [], units = 200000) {
      const raw = await build(ixs, signers, units), sig = await conn.sendRawTransaction(raw, { preflightCommitment: 'confirmed' });
      for (let t = 0; t < 75; t++) {
        await sleep(1200);
        const st = (await again(() => conn.getSignatureStatuses([sig]))).value[0];
        if (st && st.err) throw new Error('Solana refused a step: ' + JSON.stringify(st.err));
        if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return sig;
        if (t % 5 === 4) conn.sendRawTransaction(raw, { skipPreflight: true }).catch(() => {});
      }
      throw new Error('Solana did not answer in time. Press the button again: it goes on where it was.');
    }
    async function bufferOf(p) {
      const h = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', p.so)), seed = 'fa' + [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
      return { seed, key: await W.PublicKey.createWithSeed(me, seed, L) };
    }
    async function programState(p) {
      const id = PK(p.id), a = await info(id);
      if (!a) return { id, there: false };
      if (!a.executable || !a.owner.equals(L)) throw new Error(`${p.name}: something else is at its address.`);
      const d = await info(dataOf(id)), now = d.data.subarray(45);
      if (d.data[12] !== 1 || !PK(d.data.subarray(13, 45)).equals(me)) throw new Error(`${p.name}: this key may not change it.`);
      return { id, there: true, room: now.length, done: now.length >= p.so.length && same(now.subarray(0, p.so.length), p.so) && now.subarray(p.so.length).every((b) => b === 0) };
    }
    async function accountState(x) {
      const key = PK(x.address), a = await info(key), owner = a && a.owner.toBase58();
      if (!a || owner === SYS.toBase58()) return { key, made: false, lent: false };
      if (owner !== DLP && owner !== x.program) throw new Error(`${x.label}: owned by someone else.`);
      return { key, made: true, lent: owner === DLP };
    }

    // what is left to do, and how much SOL the operator must hold to do it (the uploads' deposits come back)
    async function look() {
      let out = 0, top = 0; const todo = [], need = (n) => { top = Math.max(top, out + n); };
      for (const p of plan.programs) {
        const s = await programState(p); if (s.done) continue;
        const buf = await info((await bufferOf(p)).key), held = buf ? buf.lamports : 0, deposit = await rent(37 + p.so.length); todo.push(p.name);
        need(deposit - held);
        out -= held; // comes back when the program is switched
        if (!s.there) out += await rent(36) + await rent(45 + p.so.length); else if (p.so.length > s.room) out += await rent(45 + s.room + Math.max(10240, p.so.length - s.room)) - await rent(45 + s.room);
        need(0);
      }
      for (const x of plan.accounts) {
        const s = await accountState(x); if (s.lent) continue;
        todo.push(x.label); out += (s.made ? 0 : await rent(x.size) + x.reserve) + LEND; need(0);
      }
      const have = await again(() => conn.getBalance(me, 'confirmed'));
      return { have, need: todo.length ? top + FEES : 0, spend: out, todo };
    }

    async function upload(p) {
      const { seed, key } = await bufferOf(p), len = 37 + p.so.length;
      if (!await info(key)) {
        say(`${p.name}: making room for the upload`);
        await send([W.SystemProgram.createAccountWithSeed({ fromPubkey: me, newAccountPubkey: key, basePubkey: me, seed, lamports: await rent(len), space: len, programId: L }), ix(L, [k(key, false, true), k(me, false, false)], u32(0))]);
      }
      for (let round = 0; round < 40; round++) {
        const a = await info(key); if (!a) { await sleep(1500); continue; }
        const have = a.data.subarray(37), left = [];
        for (let off = 0; off < p.so.length; off += CHUNK) if (!same(have.subarray(off, Math.min(off + CHUNK, p.so.length)), p.so.subarray(off, off + CHUNK))) left.push(off);
        const total = Math.ceil(p.so.length / CHUNK), pct = () => Math.floor(100 * (total - left.length) / total);
        say(`${p.name}: ${pct()}% uploaded`, pct());
        if (!left.length) return key;
        let fails = 0;
        for (let i = 0; i < left.length; i += 6) {
          const blockhash = (await again(() => conn.getLatestBlockhash('confirmed'))).blockhash;
          await Promise.all(left.slice(i, i + 6).map(async (off) => {
            const part = p.so.subarray(off, off + CHUNK), tx = new W.Transaction().add(...price(5000), ix(L, [k(key, false, true), k(me, true, false)], [...u32(1), ...u32(off), ...u64(part.length), ...part]));
            tx.feePayer = me; tx.recentBlockhash = blockhash; tx.sign(op);
            await conn.sendRawTransaction(tx.serialize(), { skipPreflight: true }).catch(() => { fails++; });
          }));
          const now = Math.floor(100 * (total - left.length + Math.min(i + 6, left.length)) / total); say(`${p.name}: sending, ${now}%`, now);
          await sleep(fails ? 1500 : 450); fails = 0;
        }
        await sleep(6000); // then it is read back, and only what is missing is sent again
      }
      throw new Error(`${p.name}: the upload is slow just now. Press the button again: it goes on where it was.`);
    }
    async function program(p) {
      let s = await programState(p); if (s.done) return say(`${p.name}: already there`);
      const buffer = await upload(p), pd = dataOf(s.id), RENT = W.SYSVAR_RENT_PUBKEY, CLOCK = W.SYSVAR_CLOCK_PUBKEY;
      if (!s.there) {
        if (!p.key) throw new Error(`${p.name}: its address is not on this network.`);
        const kp = W.Keypair.fromSecretKey(p.key); say(`${p.name}: switching it on`);
        await send([W.SystemProgram.createAccount({ fromPubkey: me, newAccountPubkey: kp.publicKey, lamports: await rent(36), space: 36, programId: L }),
          ix(L, [k(me, true, true), k(pd, false, true), k(kp.publicKey, false, true), k(buffer, false, true), k(RENT, false, false), k(CLOCK, false, false), k(SYS, false, false), k(me, true, false)], [...u32(2), ...u64(p.so.length)])], [kp], 400000);
      } else {
        if (p.so.length > s.room) { say(`${p.name}: making it bigger`); await send([ix(L, [k(pd, false, true), k(s.id, false, true), k(SYS, false, false), k(me, true, true)], [...u32(6), ...u32(Math.max(10240, p.so.length - s.room))])]); await sleep(2000); }
        say(`${p.name}: switching to the new version`);
        await send([ix(L, [k(pd, false, true), k(s.id, false, true), k(buffer, false, true), k(me, false, true), k(RENT, false, false), k(CLOCK, false, false), k(me, true, false)], u32(3))], [], 400000);
      }
      for (let t = 0; t < 20; t++) { s = await programState(p); if (s.done) { await sleep(2500); return say(`${p.name}: done, and read back from Solana`); } await sleep(1500); }
      throw new Error(`${p.name}: what Solana holds is not what was sent.`);
    }
    async function account(x) {
      let s = await accountState(x); const P = PK(x.program); if (s.lent) return;
      if (!s.made) {
        const lamports = await rent(x.size) + x.reserve; say(`${x.label}: opening`);
        await send([ix(P, [k(me, true, true), k(s.key, false, true), k(SYS, false, false)], x.init.flatMap((b) => b === 'L' ? u64(lamports) : [b]))]);
      }
      say(`${x.label}: handing it to MagicBlock`);
      const near = (word, p) => pda([enc(word), s.key.toBytes()], p), keys = [k(me, true, true), k(s.key, false, true), k(P, false, false), k(near('buffer', P), false, true), k(near('delegation', D), false, true), k(near('delegation-metadata', D), false, true), k(D, false, false), k(SYS, false, false)];
      if (x.payer) keys.push(k(PK(x.payer), false, true));
      await send([ix(P, keys, x.lend)]);
      for (let t = 0; t < 40; t++) { const a = await er.getAccountInfo(s.key).catch(() => null); if (a && a.owner.equals(P)) return say(`${x.label}: open`); await sleep(1500); }
      throw new Error(`${x.label}: MagicBlock does not show it yet. Press the button again in a minute.`);
    }
    async function run() {
      const l = await look(); if (l.have < l.need) throw new Error(`The operator needs ${((l.need - l.have) / 1e9).toFixed(3)} SOL more first.`);
      let n = 0; const all = plan.programs.length + plan.accounts.length;
      for (const p of plan.programs) { await program(p); say(null, null, ++n, all); }
      for (const x of plan.accounts) { await account(x); say(null, null, ++n, all); }
      const end = await look(); if (end.todo.length) throw new Error('Not finished: ' + end.todo.join(', '));
      return end;
    }
    return { look, run };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = mover; else root.FAMover = mover;
})(typeof globalThis !== 'undefined' ? globalThis : this);
