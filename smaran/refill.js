/*! Smaran refill: tops up, from the save fund, the arcade accounts whose save reserve runs low. MIT, github.com/ch4itu/Smaran.
 * What programs/save-fund/refill/refill.js does, for a page: every account the save fund may pay for is checked; one
 * with fewer than 10 saves left (at MagicBlock's announced 0.001 SOL) comes back from the rollup to Solana, the fund
 * tops it up, and it goes back on the rollup with the same settings. The fund program decides how much and to whom:
 * nothing here can send its SOL anywhere else. The payer (the operator in the admin box, or a visitor's own wallet on
 * the Fuel page) pays only the small fees and MagicBlock's delegation deposit. Defines globalThis.SmaranRefill. */
(function (global) {
  "use strict";
  const SAVE_FEE = 1000000, LOW = 10 * SAVE_FEE;
  const enc = (s) => new TextEncoder().encode(s);
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of a) { o.set(x, at); at += x.length; } return o; };
  const NO_COMMITS = new Uint8Array(4).fill(255);

  // net: { REGISTRY, PLAY, LUDO, VEGAM, SAVE_FUND, PUBLIC_ROLLUP } as the network file names them (missing = not on it)
  function accounts(W, net) {
    const PK = (s) => new W.PublicKey(s), list = [], mas1 = PK(net.PUBLIC_ROLLUP || "MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57").toBytes(), of = (...b) => Uint8Array.from(b);
    const add = (name, program, seeds, entry, a, b, handBack, delegate) => program && program !== "none" && list.push({ name, program: PK(program),
      address: W.PublicKey.findProgramAddressSync(seeds.map((x) => (typeof x === "string" ? enc(x) : Uint8Array.from(x))), PK(program))[0],
      entry, a, b, handBack: Uint8Array.from(handBack), delegate: cat(...delegate) });
    // with a door (programs/door) the names stay on Solana: nothing to refill, nothing to put back
    if (!net.DOOR) for (let i = 0; i < 4; i++) add("names " + i, net.REGISTRY, ["sabha-reg", [i]], 0, i, 0, [5], [of(3, i, 1), mas1, NO_COMMITS]);
    if (!net.DOOR) for (let g = 1; g <= 5; g++) for (let i = 0; i < 4 << g; i++) add("names " + g + "." + i, net.REGISTRY, ["sabha-reg", [g], [i]], 1, g, i, [5], [of(3, i, 1), mas1, NO_COMMITS]);
    add("relic register", net.PLAY, ["play-reg"], 2, 0, 0, [3, 0, 0], [of(1, 0, 0, 1), mas1, NO_COMMITS]);
    for (let i = 0; i < 4; i++) add("achievements " + i, net.PLAY, ["play-ach", [i]], 3, i, 0, [3, 1, i], [of(1, 1, i, 1), mas1, NO_COMMITS]);
    for (let i = 0; i < 4; i++) add("relics " + i, net.PLAY, ["play-rel", [i]], 4, i, 0, [3, 2, i], [of(1, 2, i, 1), mas1, NO_COMMITS]);
    add("Ludo leaderboard", net.LUDO, ["lf-table", [255]], 11, 255, 0, [8, 255], [of(1, 255), NO_COMMITS]);
    for (let i = 0; i < 4; i++) add("Market Ludo group " + i, net.VEGAM, ["smaran-vegam", [i]], 12, i, 0, [8, 0, i], [of(1, 0, i), NO_COMMITS]);
    add("Market Ludo board", net.VEGAM, ["smaran-vegam-board"], 13, 0, 0, [8, 1, 0], [of(1, 1, 0), NO_COMMITS]);
    // Svarga (the city program): villas, kept characters and the owner's blog. Only the operator may hand these back and
    // delegate them, so only the admin box refills them.
    const city = (name, seed, entry, kind, count) => { for (let i = 0; i < count; i++) {
      const before = list.length;
      add(name + " " + i, net.CITY, [seed, [i]], entry, i, 0, [8, kind, i], [of(1, kind, i), NO_COMMITS]);
      if (list.length > before) list[list.length - 1].operatorOnly = true;
    } };
    city("Svarga villas", "svarga-villas", 14, 4, 12);
    city("Svarga characters", "svarga-avatars", 15, 5, 4);
    city("Blog", "svarga-blog", 16, 6, 64);
    return list;
  }

  // payer: a PublicKey; sign(tx): returns the signed transaction (a Keypair's sign, or a wallet's signTransaction)
  async function run({ W, net, conn, er, payer, sign, progress = () => {} }) {
    const PK = (s) => new W.PublicKey(s), k = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });
    const DELEGATION = PK("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
    const MAGIC = PK("Magic11111111111111111111111111111111111111"), MAGIC_CONTEXT = PK("MagicContext1111111111111111111111111111111");
    const fund = W.PublicKey.findProgramAddressSync([enc("smaran-save-fund")], PK(net.SAVE_FUND))[0];
    const home = {};
    if (net.REGISTRY) home[net.REGISTRY] = "sabha-home-payer";
    if (net.PLAY && net.PLAY !== "none") home[net.PLAY] = "play-home-payer";
    async function send(on, ixs) {
      const tx = new W.Transaction().add(...ixs);
      tx.feePayer = payer;
      tx.recentBlockhash = (await on.getLatestBlockhash("confirmed")).blockhash;
      const signed = await sign(tx);
      const sig = await on.sendRawTransaction(signed.serialize(), { preflightCommitment: "confirmed" });
      for (let i = 0; i < 60; i++) {
        const st = (await on.getSignatureStatuses([sig])).value[0];
        if (st && st.err) throw new Error("refused on the chain: " + JSON.stringify(st.err));
        if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) return sig;
        await new Promise((r) => setTimeout(r, 1000));
      }
      throw new Error("not confirmed in 60 s: " + sig);
    }
    const refillIx = (x) => new W.TransactionInstruction({ programId: PK(net.SAVE_FUND), keys: [k(fund, false, true), k(x.address, false, true)], data: Uint8Array.of(1, x.entry, x.a, x.b) });
    const delegateIx = (x) => new W.TransactionInstruction({ programId: x.program, data: x.delegate, keys: [
      k(payer, true, true), k(x.address, false, true), k(x.program, false, false),
      k(W.PublicKey.findProgramAddressSync([enc("buffer"), x.address.toBytes()], x.program)[0], false, true),
      k(W.PublicKey.findProgramAddressSync([enc("delegation"), x.address.toBytes()], DELEGATION)[0], false, true),
      k(W.PublicKey.findProgramAddressSync([enc("delegation-metadata"), x.address.toBytes()], DELEGATION)[0], false, true),
      k(DELEGATION, false, false), k(W.SystemProgram.programId, false, false),
      ...(home[x.program.toBase58()] ? [k(W.PublicKey.findProgramAddressSync([enc(home[x.program.toBase58()])], x.program)[0], false, true)] : [])] });
    const handBackIx = (x) => new W.TransactionInstruction({ programId: x.program, data: x.handBack, keys: [
      k(payer, true, true), k(x.address, false, true), k(MAGIC, false, false), k(MAGIC_CONTEXT, false, true)] });

    const isOperator = !!net.ADMIN && payer.toBase58() === net.ADMIN;
    const list = accounts(W, net).filter((x) => isOperator || !x.operatorOnly), infos = [], rents = {};
    for (let i = 0; i < list.length; i += 10) infos.push(...(await conn.getMultipleAccountsInfo(list.slice(i, i + 10).map((x) => x.address))));
    const rentOf = async (len) => rents[len] ?? (rents[len] = await conn.getMinimumBalanceForRentExemption(len));
    let checked = 0, done = 0, lowest = Infinity;
    const notDone = [];
    for (let n = 0; n < list.length; n++) {
      const x = list[n];
      let info = infos[n];
      if (!info) continue; // not opened yet
      checked++;
      const rent = await rentOf(info.data.length);
      progress(`Checking ${x.name} (${checked})…`);
      if (info.owner.equals(DELEGATION)) {
        const onEr = await er.getAccountInfo(x.address);
        if (!onEr) continue;
        const left = Math.floor((onEr.lamports - rent) / SAVE_FEE);
        lowest = Math.min(lowest, left);
        if (onEr.lamports >= rent + LOW) continue;
        progress(`${x.name}: ${left} saves left. Bringing it back to Solana…`);
        await send(er, [handBackIx(x)]);
        for (let t = 0; t < 60; t++) {
          await new Promise((r) => setTimeout(r, 3000));
          info = await conn.getAccountInfo(x.address);
          if (info && info.owner.equals(x.program)) break;
        }
        if (!info || !info.owner.equals(x.program)) { notDone.push(x.name + " (still on its way back to Solana)"); continue; }
      }
      if (info.owner.equals(x.program)) {
        const low = info.lamports < rent + LOW;
        progress(`${x.name}: ${low ? "refilling and " : ""}putting it back on the rollup…`);
        if (low) {
          // if the fund cannot pay (empty, or its 0.1 SOL a day limit), the account still goes back on the rollup
          try { await send(conn, [refillIx(x), delegateIx(x)]); done++; }
          catch (e) { await send(conn, [delegateIx(x)]); notDone.push(x.name + " (the fund could not pay: " + String((e && e.message) || e).slice(0, 60) + ")"); }
        } else await send(conn, [delegateIx(x)]);
      }
    }
    const tail = isOperator ? "" : " Svarga's homes, characters and the blog are refilled from the owner's admin box.";
    if (notDone.length) return `Refilled ${done}. Not done: ${notDone.join("; ")}. Try again later.` + tail;
    return (done ? `Refilled ${done} of ${checked} accounts from the save fund.` : `All ${checked} accounts have enough: the lowest has ${lowest === Infinity ? "plenty of" : lowest} saves left.`) + tail;
  }

  global.SmaranRefill = Object.freeze({ accounts, run, LOW, SAVE_FEE });
})(globalThis);
