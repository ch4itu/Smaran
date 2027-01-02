/*! Smaran Relics: shared reader, base-layer vault ownership verifier, SVG art, challenge book and UI panels.
 * Used by Magic Over, EternalBliss and SmaranWorld. Talks directly to Solana RPC (no server). Project code: MIT.
 */
(() => {
  'use strict';
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  var relics_exports = {};
  __export(relics_exports, {
    ChallengeBook: () => ChallengeBook,
    achievementsOf: () => achievementsOf,
    createRelicReader: () => createRelicReader,
    findHolderNames: () => findHolderNames,
    grantsAccess: () => grantsAccess,
    ledgerAddresses: () => ledgerAddresses,
    mountRelicPanels: () => mountRelicPanels,
    ownerOfRelic: () => ownerOfRelic,
    pointsByRarity: () => pointsByRarity,
    rankedOwners: () => rankedOwners,
    saveUnsavedShards: () => saveUnsavedShards,
    readLedger: () => readLedger,
    relicSvg: () => relicSvg,
    relicsOwnedBy: () => relicsOwnedBy,
    verifyRelicOwnership: () => verifyRelicOwnership
  });


  // ---------------------------------------------------------------- saving
  // A relic or achievement record that changed on MagicBlock's rollup but did not reach Solana (a save that was too
  // soon, or a page closed before its retry) stays unsaved until someone saves it, and pages read the saved copy. Any
  // page that shows relics calls this once: it sends the program's save (instruction 2) for each unsaved shard, signed
  // by a throwaway key. The save costs the visitor nothing (the rollup takes no fee, and the save fee comes from the
  // shard's own reserve), and the program refuses saves that are too soon or have nothing to save.
  async function saveUnsavedShards({ programId, erUrl, validator = "MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57", web3 = globalThis.solanaWeb3, fetchImpl = globalThis.fetch }) {
    if (!web3 || !programId || !erUrl) return 0;
    const addrs = await ledgerAddresses(programId);
    const keys = [...addrs.achievements, ...addrs.relics];
    const r = await fetchImpl(erUrl, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [keys, { encoding: "base64", commitment: "confirmed" }] }) });
    const json = await r.json();
    const vals = (json && json.result && json.result.value) || [];
    const W = web3, conn = new W.Connection(erUrl, "confirmed");
    const vault = W.PublicKey.findProgramAddressSync([enc.encode("magic-fee-vault"), new W.PublicKey(validator).toBytes()],
      new W.PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"))[0];
    let sent = 0;
    for (let i = 0; i < keys.length; i++) {
      const v = vals[i];
      if (!v || !Array.isArray(v.data)) continue;
      const d = b64decode(v.data[0]);
      if (d.length < 12 || d[11] !== 1) continue;
      try {
        const kp = W.Keypair.generate();
        const tx = new W.Transaction().add(new W.TransactionInstruction({ programId: new W.PublicKey(programId), keys: [
          { pubkey: kp.publicKey, isSigner: true, isWritable: false },
          { pubkey: new W.PublicKey(keys[i]), isSigner: false, isWritable: true },
          { pubkey: new W.PublicKey("Magic11111111111111111111111111111111111111"), isSigner: false, isWritable: false },
          { pubkey: new W.PublicKey("MagicContext1111111111111111111111111111111"), isSigner: false, isWritable: true },
          { pubkey: vault, isSigner: false, isWritable: true }], data: Uint8Array.of(2) }));
        tx.feePayer = kp.publicKey;
        tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
        tx.sign(kp);
        await conn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
        sent++;
      } catch (_e) { /* too soon or nothing to save: another visit saves it */ }
    }
    return sent;
  }
  // ---------------------------------------------------------------- reader
  var DELEGATION_PROGRAM = "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh";
  var LEDGER_MAGIC = "PPLEDGR1";
  var VERSION = 1;
  var KIND = {
    REGISTRY: 0,
    ACHIEVEMENTS: 1,
    RELICS: 2
  };
  var SHARDS = 4;
  var SHARD_SIZE = 10240;
  var REGISTRY_SIZE = 512;
  var HEADER = 16;
  var ACH_SLOT = 96;
  var ACH_PER = 106;
  var REL_SLOT = 112;
  var REL_PER = 91;
  var GAME_MAGIC_OVER = "magic-over";
  var ACH_SIX_HITTER = 1;
  var FLAGS = {
    0: "eligible",
    1: "relic-requested",
    2: "relic-minted"
  };
  var B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  function b58encode(bytes2) {
    let zeros = 0;
    while (zeros < bytes2.length && bytes2[zeros] === 0) zeros++;
    let n = 0n;
    for (const b of bytes2) n = n << 8n | BigInt(b);
    let s = "";
    while (n > 0n) {
      s = B58[Number(n % 58n)] + s;
      n /= 58n;
    }
    return "1".repeat(zeros) + s;
  }
  function b58decode(str) {
    let zeros = 0;
    while (zeros < str.length && str[zeros] === "1") zeros++;
    let n = 0n;
    for (const c of str) {
      const i = B58.indexOf(c);
      if (i < 0) throw new Error("invalid base58");
      n = n * 58n + BigInt(i);
    }
    const out = [];
    while (n > 0n) {
      out.unshift(Number(n & 0xffn));
      n >>= 8n;
    }
    return new Uint8Array([
      ...new Array(zeros).fill(0),
      ...out
    ]);
  }
  function toHex(b) {
    return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  function fromHex(h) {
    const o = new Uint8Array(h.length / 2);
    for (let i = 0; i < o.length; i++) o[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
    return o;
  }
  function b64decode(s) {
    const bin = atob(s);
    const o = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
    return o;
  }
  var enc = new TextEncoder();
  var dec = new TextDecoder();
  function cat(...parts) {
    const n = parts.reduce((a, p) => a + p.length, 0);
    const o = new Uint8Array(n);
    let k = 0;
    for (const p of parts) {
      o.set(p, k);
      k += p.length;
    }
    return o;
  }
  function sha256js(m) {
    const K = [1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298];
    let h0 = 1779033703, h1 = 3144134277, h2 = 1013904242, h3 = 2773480762, h4 = 1359893119, h5 = 2600822924, h6 = 528734635, h7 = 1541459225;
    const l = m.length, bl = ((l + 9 + 63) & ~63), b = new Uint8Array(bl);
    b.set(m); b[l] = 128;
    const dv = new DataView(b.buffer);
    dv.setUint32(bl - 8, Math.floor(l / 536870912), false);
    dv.setUint32(bl - 4, (l << 3) >>> 0, false);
    const w = new Uint32Array(64);
    for (let o = 0; o < bl; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = (w[i - 15] >>> 7 | w[i - 15] << 25) ^ (w[i - 15] >>> 18 | w[i - 15] << 14) ^ (w[i - 15] >>> 3);
        const s1 = (w[i - 2] >>> 17 | w[i - 2] << 15) ^ (w[i - 2] >>> 19 | w[i - 2] << 13) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, c = h1, d = h2, e = h3, f = h4, g = h5, k = h6, n = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = (f >>> 6 | f << 26) ^ (f >>> 11 | f << 21) ^ (f >>> 25 | f << 7);
        const ch = (f & g) ^ (~f & k);
        const t1 = (n + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
        const mj = (a & c) ^ (a & d) ^ (c & d);
        const t2 = (S0 + mj) >>> 0;
        n = k; k = g; g = f; f = (e + t1) >>> 0; e = d; d = c; c = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + c) >>> 0; h2 = (h2 + d) >>> 0; h3 = (h3 + e) >>> 0;
      h4 = (h4 + f) >>> 0; h5 = (h5 + g) >>> 0; h6 = (h6 + k) >>> 0; h7 = (h7 + n) >>> 0;
    }
    const out = new Uint8Array(32), ov = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, i) => ov.setUint32(i * 4, v, false));
    return out;
  }
  async function sha256(...parts) {
    const data = cat(...parts);
    if (globalThis.crypto && globalThis.crypto.subtle) {
      return new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", data));
    }
    return globalThis.SabhaChainKey?.sha256 ? globalThis.SabhaChainKey.sha256(data) : sha256js(data);
  }
  var P = (1n << 255n) - 19n;
  var D = 37095705934669439343138083508754565189542113879843219016388785533085940283555n;
  function mod(a) {
    const r = a % P;
    return r >= 0n ? r : r + P;
  }
  function pow(b, e) {
    let r = 1n;
    b = mod(b);
    while (e > 0n) {
      if (e & 1n) r = mod(r * b);
      b = mod(b * b);
      e >>= 1n;
    }
    return r;
  }
  function isOnCurve(bytes2) {
    if (bytes2.length !== 32) return false;
    let y = 0n;
    for (let i = 31; i >= 0; i--) y = y << 8n | BigInt(i === 31 ? bytes2[i] & 127 : bytes2[i]);
    y = mod(y);
    const u = mod(y * y - 1n);
    const v = mod(D * y * y + 1n);
    if (v === 0n) return false;
    if (u === 0n) return true;
    const x2 = mod(u * pow(v, P - 2n));
    return pow(x2, (P - 1n) / 2n) === 1n;
  }
  async function findProgramAddress(seeds, programId) {
    const pid = typeof programId === "string" ? b58decode(programId) : programId;
    for (const s of seeds) if (s.length > 32) throw new Error("seed too long");
    for (let bump = 255; bump >= 0; bump--) {
      const h = await sha256(...seeds, new Uint8Array([bump]), pid, enc.encode("ProgramDerivedAddress"));
      if (!isOnCurve(h)) return { address: h, bump };
    }
    throw new Error("no viable bump");
  }
  async function ledgerAddresses(programId) {
    const out = { registry: null, achievements: [], relics: [] };
    out.registry = b58encode((await findProgramAddress([enc.encode("play-reg")], programId)).address);
    for (let i = 0; i < SHARDS; i++) {
      out.achievements.push(b58encode((await findProgramAddress([enc.encode("play-ach"), new Uint8Array([i])], programId)).address));
      out.relics.push(b58encode((await findProgramAddress([enc.encode("play-rel"), new Uint8Array([i])], programId)).address));
    }
    return out;
  }
  function u16(d, o) {
    return d[o] | d[o + 1] << 8;
  }
  function u32(d, o) {
    return (d[o] | d[o + 1] << 8 | d[o + 2] << 16 | d[o + 3] << 24) >>> 0;
  }
  function u64(d, o) {
    return Number(BigInt(u32(d, o)) | BigInt(u32(d, o + 4)) << 32n);
  }
  function trimNul(b) {
    let n = b.length;
    while (n > 0 && b[n - 1] === 0) n--;
    return dec.decode(b.slice(0, n));
  }
  function isZero(b) {
    return b.every((x) => x === 0);
  }
  function header(d, kind, size, idx) {
    if (!(d instanceof Uint8Array) || d.length !== size) throw new Error("BAD_LAYOUT: size");
    if (dec.decode(d.slice(0, 8)) !== LEDGER_MAGIC) throw new Error("BAD_LAYOUT: magic");
    if (d[9] !== VERSION) throw new Error("BAD_LAYOUT: version");
    if (d[8] !== kind) throw new Error("BAD_LAYOUT: kind");
    if (idx !== void 0 && d[10] !== idx) throw new Error("BAD_LAYOUT: index");
    return { unsaved: d[11] === 1 };
  }
  function parseRegistry(d) {
    header(d, KIND.REGISTRY, REGISTRY_SIZE);
    const games = [];
    for (let i = 0; i < Math.min(d[49], 8); i++) {
      const o = 64 + i * 49;
      games.push({
        id: trimNul(d.slice(o, o + 16)),
        program: b58encode(d.slice(o + 16, o + 48)),
        enabled: d[o + 48] === 1
      });
    }
    const kinds2 = [];
    for (let i = 0; i < Math.min(d[50], 8); i++) {
      const o = 456 + i * 4;
      kinds2.push({
        kind: d[o],
        rarity: d[o + 1],
        basisPoints: u16(d, o + 2)
      });
    }
    return {
      admin: b58encode(d.slice(16, 48)),
      oddsFrozen: d[48] === 1,
      games,
      kinds: kinds2
    };
  }
  function parseAchievementShard(d, idx) {
    const h = header(d, KIND.ACHIEVEMENTS, SHARD_SIZE, idx);
    const items = [];
    for (let s = 0; s < ACH_PER; s++) {
      const o = HEADER + s * ACH_SLOT;
      if (d[o] !== 1) continue;
      items.push({
        shard: idx,
        slot: s,
        state: FLAGS[d[o + 1]] ?? "unknown",
        achievement: u16(d, o + 2),
        game: trimNul(d.slice(o + 4, o + 20)),
        player: b58encode(d.slice(o + 20, o + 52)),
        matchNumber: u32(d, o + 52),
        tableIndex: d[o + 56],
        issuedAt: u64(d, o + 60),
        requestSeq: u32(d, o + 68),
        requestedAt: u64(d, o + 72)
      });
    }
    return { unsaved: h.unsaved, items };
  }
  function parseRelicShard(d, idx, includeMoved = false) {
    const h = header(d, KIND.RELICS, SHARD_SIZE, idx);
    const items = [];
    for (let s = 0; s < REL_PER; s++) {
      const o = HEADER + s * REL_SLOT;
      if (includeMoved && d[o] > 2) throw new Error("Invalid relic state");
      if (d[o] !== 1 && !(includeMoved && d[o] === 2)) continue;
      const id = d.slice(o + 8, o + 40);
      items.push({
        shard: idx,
        slot: s,
        id: toHex(id),
        kind: d[o + 1],
        rarity: d[o + 2],
        ...includeMoved ? { moved: d[o] === 2 } : {},
        transferCount: u32(d, o + 4),
        owner: b58encode(d.slice(o + 40, o + 72)),
        origin: b58encode(d.slice(o + 72, o + 104)),
        mintedAt: u64(d, o + 104),
        ownerIsZero: isZero(d.slice(o + 40, o + 72))
      });
    }
    return { unsaved: h.unsaved, items };
  }
  async function readLedger({ rpcUrl, programId, fetchImpl = globalThis.fetch, commitment = "confirmed", includeMoved = false }) {
    const fail = (detail) => ({
      status: "RPC_ERROR",
      detail,
      complete: false,
      slot: null,
      registry: null,
      achievements: [],
      relics: [],
      accounts: [],
      problems: []
    });
    const addrs = await ledgerAddresses(programId);
    const keys = [addrs.registry, ...addrs.achievements, ...addrs.relics];
    let json;
    try {
      const r = await fetchImpl(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getMultipleAccounts",
          params: [keys, { encoding: "base64", commitment }]
        })
      });
      if (!r.ok) return fail("HTTP " + r.status);
      json = await r.json();
    } catch (e) {
      return fail(String(e && e.message ? e.message : e));
    }
    if (!json || json.error || !json.result || !Array.isArray(json.result.value) || json.result.value.length !== keys.length) {
      return fail(json && json.error ? JSON.stringify(json.error) : "unexpected response");
    }
    const accounts = [];
    const problems = [];
    const out = {
      status: "OK",
      complete: false,
      slot: json.result.context ? json.result.context.slot : null,
      registry: null,
      achievements: [],
      relics: [],
      accounts,
      problems
    };
    const take = (i, label, parse) => {
      const v = json.result.value[i];
      if (!v) {
        accounts.push({ address: keys[i], label, state: "NOT_FOUND" });
        problems.push({ label, state: "NOT_FOUND" });
        return null;
      }
      const delegated = v.owner === DELEGATION_PROGRAM;
      if (v.owner !== programId && !delegated) {
        accounts.push({ address: keys[i], label, state: "WRONG_OWNER", owner: v.owner });
        problems.push({ label, state: "WRONG_OWNER", owner: v.owner });
        return null;
      }
      try {
        const parsed = parse(b64decode(v.data[0]));
        accounts.push({ address: keys[i], label, state: "ok", delegated, unsaved: parsed.unsaved ?? false });
        return parsed;
      } catch (e) {
        accounts.push({ address: keys[i], label, state: "BAD_LAYOUT" });
        problems.push({ label, state: "BAD_LAYOUT", detail: String(e.message) });
        return null;
      }
    };
    out.registry = take(0, "registry", (d) => ({ ...parseRegistry(d), unsaved: d[11] === 1 }));
    for (let i = 0; i < SHARDS; i++) {
      const a = take(1 + i, "achievements-" + i, (d) => parseAchievementShard(d, i));
      if (a) out.achievements.push(...a.items);
      const r = take(1 + SHARDS + i, "relics-" + i, (d) => parseRelicShard(d, i, includeMoved));
      if (r) out.relics.push(...r.items);
    }
    out.complete = problems.length === 0;
    return out;
  }

  // ---------------------------------------------------------------- queries & ownership proof
  function relicsOwnedBy(ledger, owner) {
    if (ledger.status !== "OK") return { status: ledger.status, complete: false, relics: [] };
    return { status: "OK", complete: ledger.complete, relics: ledger.relics.filter((r) => r.owner === owner) };
  }
  function achievementsOf(ledger, player) {
    if (ledger.status !== "OK") return { status: ledger.status, complete: false, achievements: [] };
    return { status: "OK", complete: ledger.complete, achievements: ledger.achievements.filter((a) => a.player === player) };
  }
  function ownerOfRelic(ledger, idHex) {
    if (ledger.status !== "OK") return { status: ledger.status, owner: null };
    const r = ledger.relics.find((x) => x.id === idHex);
    if (r) return { status: "OK", owner: r.owner, relic: r };
    return { status: ledger.complete ? "NOT_FOUND" : "INCOMPLETE", owner: null };
  }
  function challengeMessage({ origin, nonce, relic, issuedAt }) {
    if (!origin || !nonce || !relic || !issuedAt) throw new Error("incomplete challenge");
    return `SMARAN PLAY ownership proof v1\norigin:${origin}\nnonce:${nonce}\nrelic:${relic}\nissued:${issuedAt}`;
  }
  class ChallengeBook {
    constructor({ ttlSeconds = 120, now = () => Math.floor(Date.now() / 1000) } = {}) {
      this.ttl = ttlSeconds;
      this.now = now;
      this.open = new Map();
    }
    issue(origin, relic) {
      const b = crypto.getRandomValues(new Uint8Array(16));
      const nonce = toHex(b);
      const issuedAt = this.now();
      this.open.set(nonce, { origin, relic, issuedAt });
      return { origin, relic, nonce, issuedAt, message: challengeMessage({ origin, relic, nonce, issuedAt }) };
    }
    async verify({ nonce, signature, publicKey }) {
      const c = this.open.get(nonce);
      if (!c) return { ok: false, reason: "UNKNOWN_NONCE" };
      this.open.delete(nonce);
      if (this.now() - c.issuedAt > this.ttl) return { ok: false, reason: "EXPIRED" };
      const msg = enc.encode(challengeMessage({ origin: c.origin, nonce, relic: c.relic, issuedAt: c.issuedAt }));
      let rawKey;
      try { rawKey = b58decode(publicKey); } catch (_e) { return { ok: false, reason: "UNSUPPORTED_OR_BAD_KEY" }; }
      if (rawKey.length !== 32) return { ok: false, reason: "UNSUPPORTED_OR_BAD_KEY" };
      if (globalThis.crypto && globalThis.crypto.subtle) {
        try {
          const key = await globalThis.crypto.subtle.importKey("raw", rawKey, { name: "Ed25519" }, false, ["verify"]);
          const good = await globalThis.crypto.subtle.verify({ name: "Ed25519" }, key, signature, msg);
          return good ? { ok: true, relic: c.relic, publicKey } : { ok: false, reason: "BAD_SIGNATURE" };
        } catch (_e) { /* fall back to bundled TweetNaCl on mobile WebViews / file:// */ }
      }
      if (globalThis.nacl && globalThis.nacl.sign && globalThis.nacl.sign.detached && globalThis.nacl.sign.detached.verify) {
        try {
          const sigBytes = signature instanceof Uint8Array ? signature : new Uint8Array(signature);
          const good = sigBytes.length === 64 && globalThis.nacl.sign.detached.verify(msg, sigBytes, rawKey);
          return good ? { ok: true, relic: c.relic, publicKey } : { ok: false, reason: "BAD_SIGNATURE" };
        } catch (_e) {
          return { ok: false, reason: "BAD_SIGNATURE" };
        }
      }
      return { ok: false, reason: "UNSUPPORTED" };
    }
  }
  function grantsAccess(ledger, relicId, verifiedPublicKey) {
    const o = ownerOfRelic(ledger, relicId);
    return o.status === "OK" && o.owner === verifiedPublicKey;
  }

  // ---------------------------------------------------------------- base-layer vault verification
  var enc2 = new TextEncoder();
  var dec2 = new TextDecoder();
  var zero = new Uint8Array(32);
  var SYSTEM = "11111111111111111111111111111111";
  var eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  var view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
  var field = (b, start, length) => b.subarray(start, start + length);
  var appAccount = (account, programId) => account && account.executable === false && account.owner === programId;
  var bytes = (account) => {
    if (!Array.isArray(account?.data) || account.data[1] !== "base64") throw new Error("RPC account encoding");
    return b64decode(account.data[0]);
  };
  async function vaultPageAddress(programId, owner, page) {
    const key = b58decode(owner);
    if (key.length !== 32 || eq(key, zero) || !Number.isInteger(page) || page < 0 || page > 4294967295) {
      throw new Error("Invalid vault page coordinates");
    }
    const pageBytes = new Uint8Array(4);
    view(pageBytes).setUint32(0, page, true);
    return b58encode((await findProgramAddress([enc2.encode("play-vault-v4"), key, pageBytes], programId)).address);
  }
  async function relicIndexAddress(programId, id) {
    if (id.length !== 32 || eq(id, zero)) throw new Error("Invalid relic ID");
    return b58encode((await findProgramAddress([enc2.encode("play-relic-v4"), id], programId)).address);
  }
  function parseIndex(account, programId, id) {
    if (!appAccount(account, programId)) throw new Error("Unexpected vault index owner");
    const d = bytes(account);
    if (d.length !== 136 || dec2.decode(field(d, 0, 8)) !== "PRLX0004" || d[12] >= 4 || view(d).getUint16(13, true) >= REL_PER || d[15] !== 0 || d[24] !== 1 || !eq(field(d, 32, 32), id) || eq(field(d, 64, 32), zero)) {
      throw new Error("Invalid vault index");
    }
    return {
      d,
      owner: b58encode(field(d, 64, 32)),
      page: view(d).getUint32(8, true),
      shard: d[12],
      legacySlot: view(d).getUint16(13, true),
      revision: view(d).getBigUint64(16, true)
    };
  }
  function matchingLegacy(accounts, programId, id) {
    const matches = [];
    for (const [shard, a] of accounts.entries()) {
      if (!appAccount(a, programId) && !appAccount(a, DELEGATION_PROGRAM)) throw new Error("Missing or unrecognized legacy shard");
      const d = bytes(a);
      if (d.length !== SHARD_SIZE || dec2.decode(field(d, 0, 8)) !== "PPLEDGR1" || d[8] !== 2 || d[9] !== 1 || d[10] !== shard) throw new Error("Invalid legacy shard");
      for (let slot = 0; slot < REL_PER; slot++) {
        const row = field(d, HEADER + slot * REL_SLOT, REL_SLOT);
        if (row[0] > 2) throw new Error("Unrecognized legacy relic state");
        if (row[0] && eq(field(row, 8, 32), id)) {
          matches.push({ shard, slot, row, delegated: a.owner === DELEGATION_PROGRAM });
        }
      }
    }
    if (matches.length > 1) throw new Error("Ambiguous legacy relic lineage");
    return matches[0];
  }
  async function verifyRelicOwnership({ programId, rpcUrl, relicId, fetchImpl = fetch, minContextSlot = 0 }) {
    let slot = minContextSlot;
    try {
      if (!Number.isSafeInteger(slot) || slot < 0 || !/^[a-f0-9]{64}$/i.test(relicId) || b58decode(programId).length !== 32) throw new Error("Invalid verifier input");
      const id = fromHex(relicId);
      const [legacy, index] = await Promise.all([
        ledgerAddresses(programId),
        relicIndexAddress(programId, id)
      ]);
      const read = async (keys2) => {
        const response = await fetchImpl(rpcUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(8e3),
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "getMultipleAccounts",
            params: [keys2, { encoding: "base64", commitment: "finalized", minContextSlot: slot }]
          })
        });
        if (!response.ok) throw new Error("RPC HTTP " + response.status);
        const { result, error } = await response.json();
        if (error || !Array.isArray(result?.value) || result.value.length !== keys2.length || !Number.isSafeInteger(result.context?.slot) || result.context.slot < slot) throw new Error("Incomplete or stale RPC response");
        slot = result.context.slot;
        return result.value;
      };
      const keys = [index, ...legacy.relics];
      const [first, ...shards] = await read(keys);
      if (first === null || appAccount(first, SYSTEM) && bytes(first).length === 0) {
        const old2 = matchingLegacy(shards, programId, id);
        if (!old2) return { status: "NOT_FOUND", slot };
        if (old2.row[0] !== 1 || eq(field(old2.row, 40, 32), zero)) throw new Error("Legacy record has no valid ownership index");
        return {
          status: "OWNED",
          source: "legacy-committed",
          slot,
          owner: b58encode(field(old2.row, 40, 32)),
          delegated: old2.delegated
        };
      }
      const hint = parseIndex(first, programId, id);
      const pageKey = await vaultPageAddress(programId, hint.owner, hint.page);
      const [current, ...state] = await read([...keys, pageKey]);
      const pageAccount = state.pop();
      const vault = parseIndex(current, programId, id);
      if (vault.owner !== hint.owner || vault.page !== hint.page || vault.revision !== hint.revision) throw new Error("Ownership changed during verification. Retry.");
      const old = matchingLegacy(state, programId, id);
      if (!old || old.row[0] !== 2 || old.shard !== vault.shard || old.slot !== vault.legacySlot || !eq(field(old.row, 72, 40), field(vault.d, 96, 40)) || !eq(field(old.row, 1, 3), field(vault.d, 25, 3)) || BigInt(view(old.row).getUint32(4, true)) + vault.revision !== BigInt(view(vault.d).getUint32(28, true)) || vault.revision === 0n && !eq(field(old.row, 40, 32), field(vault.d, 64, 32))) throw new Error("Legacy relocation evidence disagrees");
      if (!appAccount(pageAccount, programId)) throw new Error("Missing or unrecognized vault page");
      const page = bytes(pageAccount);
      if (page.length !== 112 || dec2.decode(field(page, 0, 8)) !== "PVLT0004" || b58encode(field(page, 8, 32)) !== vault.owner || view(page).getUint32(40, true) !== vault.page || view(page).getUint32(44, true) !== 0 || Number(eq(field(page, 48, 32), id)) + Number(eq(field(page, 80, 32), id)) !== 1) throw new Error("Vault page disagrees with ownership index");
      return {
        status: "OWNED",
        source: "vault-finalized",
        slot,
        owner: vault.owner,
        index,
        page: pageKey,
        revision: vault.revision.toString(),
        relicId: toHex(id)
      };
    } catch (error) {
      return { status: "UNVERIFIED", reason: String(error?.message ?? error) };
    }
  }

  // ---------------------------------------------------------------- art
  var RARITY = ["#8a8f98", "#3f9b6e", "#3d6fd1", "#c9962b"];
  var byte = (hex, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  function relicSvg({ id, kind, rarity }, size = 120) {
    if (!/^[0-9a-f]{64}$/.test(id)) throw new Error("bad relic id");
    const k = Number.isInteger(kind) ? kind : 0;
    const colour = RARITY[Math.min(Math.max(rarity | 0, 0), 3)];
    const dots = [];
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * 2 * i / 12;
      const r = 3 + byte(id, i) % 5;
      dots.push(`<circle cx="${(60 + 48 * Math.cos(a)).toFixed(1)}" cy="${(60 + 48 * Math.sin(a)).toFixed(1)}" r="${r}" fill="${colour}" opacity="0.55"/>`);
    }
    const hue = byte(id, 20) * 360 / 256;
    const core = `hsl(${hue.toFixed(0)} 55% 62%)`;
    const shapes = {
      1: `<path d="M60 26c16 18 22 30 22 42a22 22 0 0 1-44 0c0-12 6-24 22-42z" fill="${core}"/>`,
      2: `<circle cx="60" cy="60" r="26" fill="none" stroke="${core}" stroke-width="6"/><path d="M60 34l8 26-8 26-8-26z" fill="${core}"/>`,
      3: `<path d="M34 78c0-26 8-40 26-40s26 14 26 40z" fill="${core}"/><circle cx="60" cy="84" r="6" fill="${core}"/>`,
      4: `<path d="M60 30l8 20 22 2-17 14 6 22-19-12-19 12 6-22-17-14 22-2z" fill="${core}"/>`
    };
    const body = shapes[k] || `<rect x="38" y="38" width="44" height="44" rx="8" fill="${core}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="relic"><rect width="120" height="120" rx="22" fill="#14161c"/><circle cx="60" cy="60" r="54" fill="none" stroke="${colour}" stroke-width="3"/>${dots.join("")}${body}</svg>`;
  }

  // ---------------------------------------------------------------- reader + panels
  var pointsByRarity = Object.freeze([1, 2, 4, 8]);
  var kinds = Object.freeze({ 1: "Ember", 2: "Compass", 3: "Bell", 4: "Crest" });
  var zeroKey = "11111111111111111111111111111111";
  var panelSerial = 0;
  function rankedOwners(relics) {
    const owners = new Map();
    const ids = new Set();
    for (const relic of relics) {
      if (ids.has(relic.id)) throw new Error("Duplicate relic in finalized records.");
      ids.add(relic.id);
      const row = owners.get(relic.owner) ?? { owner: relic.owner, points: 0, count: 0 };
      row.points += relic.points;
      row.count++;
      owners.set(relic.owner, row);
    }
    return [...owners.values()].sort((a, b) => b.points - a.points || (a.owner < b.owner ? -1 : Number(a.owner > b.owner)));
  }
  // Which game a relic was earned in: the relic keeps its first holder (origin) and when it was made; the achievement it
  // came from is that player's drawn one whose request came last before the relic was made.
  const GAME_NAMES = { "magic-over": "Magic Over", "ludo-freeflow": "Ludo Freeflow" };
  function originGameOf(relic, achievements) {
    let best = null;
    for (const a of achievements ?? []) {
      if (a.player !== relic.origin || a.state !== "relic-minted" || a.requestedAt > relic.mintedAt) continue;
      if (!best || a.requestedAt > best.requestedAt) best = a;
    }
    return GAME_NAMES[best?.game] ?? "Magic Over";
  }
  function createRelicReader({ programId, rpcUrl, fetchImpl = globalThis.fetch }) {
    let lastSlot = 0;
    return async function finalizedRelics() {
      const finalizedFetch = (url, options) => fetchImpl(url, {
        ...options,
        redirect: "error",
        signal: AbortSignal.timeout(8e3)
      });
      const ledger = await readLedger({
        programId,
        rpcUrl,
        commitment: "finalized",
        includeMoved: true,
        fetchImpl: finalizedFetch
      });
      if (!ledger.complete || !Number.isSafeInteger(ledger.slot) || ledger.slot < lastSlot) {
        throw new Error("Finalized ownership is unavailable. Try again.");
      }
      const ids = new Set(), relics = [];
      let slot = ledger.slot;
      for (const entry of ledger.relics) {
        const points = pointsByRarity[entry.rarity], name = kinds[entry.kind];
        if (!points || !name || /^0{64}$/.test(entry.id) || ids.has(entry.id)) {
          throw new Error("Finalized relic records disagree.");
        }
        ids.add(entry.id);
        let owner = entry.owner;
        if (entry.moved) {
          const ver = await verifyRelicOwnership({
            programId,
            rpcUrl,
            relicId: entry.id,
            fetchImpl: finalizedFetch,
            minContextSlot: slot
          });
          if (ver.status !== "OWNED" || ver.source !== "vault-finalized") throw new Error("Vault ownership is unavailable.");
          owner = ver.owner;
          slot = ver.slot;
        }
        if (owner === zeroKey) throw new Error("Finalized relic has no owner.");
        relics.push({ ...entry, owner, points, name, originGame: originGameOf(entry, ledger.achievements) });
      }
      if (ledger.slot < lastSlot) throw new Error("Finalized ownership changed during refresh. Try again.");
      lastSlot = slot;
      return {
        relics,
        rankings: rankedOwners(relics),
        achievements: ledger.achievements,
        slot
      };
    };
  }

  // The identity registry stores name hashes. Public game records supply candidate
  // spellings; only a registry match can attach one to a finalized relic holder.
  const verifiedHolderNames = new Map();
  async function findHolderNames(owners, publish) {
    const S = globalThis.SabhaSol, C = globalThis.SabhaChainKey;
    if (!S || !C) return;
    const PK = C.solana.PublicKey;
    const CFG = (globalThis.SMARAN_CONFIG && typeof globalThis.SMARAN_CONFIG === "object") ? globalThis.SMARAN_CONFIG : {};
    const wanted = new Set(owners.filter((key) => !verifiedHolderNames.has(key)));
    if (!wanted.size) return;
    const attempts = new Map();
    function candidate(key, name) {
      if (!wanted.has(key) || !/^[a-z0-9][a-z0-9_-]{2,31}$/.test(name)) return;
      const id = key + ":" + name;
      if (attempts.has(id)) return;
      attempts.set(id, S.lookup(name, { erUrl: S.DEFAULT_ER, baseUrl: S.DEFAULT_BASE }).then((found) => {
        if (found.entry && S.b58encode(found.entry.owner) === key) {
          verifiedHolderNames.set(key, name);
          wanted.delete(key);
          publish(key, name);
        }
      }).catch(() => {}));
    }
    const decoder = new TextDecoder();
    function scan(account) {
      if (!account?.data?.[0]) return;
      const d = C.base64ToBytes(account.data[0]);
      function row(at, nameAt, len) {
        if (!len || len > 32 || nameAt + len > d.length) return;
        candidate(S.b58encode(d.subarray(at, at + 32)), decoder.decode(d.subarray(nameAt, nameAt + len)));
      }
      switch (decoder.decode(d.subarray(0, 8))) {
        case "SOVER001":
          row(16, 257, d[256]); row(48, 281, d[280]); break;
        case "LFBOARD1": // the Ludo Freeflow leaderboard: rows of key 32, name (length + 15), then counters
          for (let i = 16, n = d[8] | (d[9] << 8), r = 0; r < n && i + 56 <= d.length; r++, i += 56) row(i, i + 33, d[i + 32]);
          break;
        case "MOBOARD1":
          for (let i = 128; i + 72 <= d.length; i += 72) row(i, i + 33, d[i + 32]);
          break;
        case "SMSTRK01":
          for (let i = 64; i + 128 <= d.length; i += 128) if (d[i + 67] & 1) row(i, i + 33, d[i + 32]);
          break;
        case "SMCITY01":
          for (let i = 16; i + 96 <= d.length; i += 96) row(i, i + 43, d[i + 42]);
          break;
        case "SMSIGN01":
          for (let i = 16; i + 128 <= d.length; i += 128) row(i, i + 38, d[i + 37]);
          break;
        case "EBBOOK01":
          for (let i = 144; i + 112 <= d.length; i += 112) {
            const f = d.subarray(i + 32, i + 64), end = f.indexOf(0);
            row(i, i + 32, end < 0 ? 32 : end);
          }
          break;
      }
    }
    function accounts(program, seed, count) {
      const prefix = new TextEncoder().encode(seed), pk = new PK(program);
      return Array.from({ length: count }, (_, i) => PK.findProgramAddressSync([prefix, Uint8Array.of(i)], pk)[0].toBase58());
    }
    // the Devnet addresses are defaults on Devnet only: another network (mainnet) reads just the programs it names,
    // so its pages never reach a Devnet host
    const dev = !CFG.network || CFG.network === "devnet", pick = (v, d) => v || (dev ? d : null);
    const city = pick(CFG.cityProgram, "HPEA1Ht9rBnqEQVdaEQ9QuqwiWAbY6fgCKs2ZPuQvcCW");
    const streaks = pick(CFG.streaksProgram, "A98As1brXWi2DuJFChgat6bL9XbmaRRiF5vMFZswALoi");
    const eternal = pick(CFG.eternalblissProgram, "6e5ied8gFYVSEoc6wWGwBwVSFAC9DZNYAgKg53M1rGdb");
    const magicOver = pick(CFG.magicOverProgram, "HwXp4A62RG3nBkmxTTaHbSi1wNj8vaVqZ6Kn5VkYBswT");
    const board = pick(CFG.leaderboardAddress, "AbHYLgyXTPC5bUoP1UdZmC8zAVbmddPKGCEjrk4MeJcC");
    const teeUrl = pick(CFG.teeUrl, "https://devnet-tee.magicblock.app");
    const publicKeys = [
      ...(city ? [...accounts(city, "city-room", 1), ...accounts(city, "city-sign", 5)] : []),
      ...(streaks ? accounts(streaks, "smaran-streaks", 4) : []),
      ...(eternal ? accounts(eternal, "eb-book", 4) : []),
      ...(CFG.ludoProgram ? [255, 254, 253].map((i) => PK.findProgramAddressSync([new TextEncoder().encode("lf-table"), Uint8Array.of(i)], new PK(CFG.ludoProgram))[0].toBase58()) : []) // the leaderboard's pages
    ];
    const cricket = magicOver && board ? [board, ...accounts(magicOver, "so-table", 8)] : [];
    async function read(url, keys) {
      const result = await S.rpc(url, "getMultipleAccounts", [keys, { encoding: "base64", commitment: "confirmed" }], 6000);
      for (const account of result.value) scan(account);
    }
    await Promise.allSettled([
      publicKeys.length ? read(S.DEFAULT_ER, publicKeys) : null,
      teeUrl && cricket.length ? read(teeUrl, cricket) : null,
      publicKeys.length + cricket.length ? read(S.DEFAULT_BASE, [...publicKeys, ...cricket]) : null
    ]);
    await Promise.all(attempts.values());
  }

  function mountRelicPanels({ root, read, currentName, currentPlayer, signIn, give }) {
    const doc = root.ownerDocument;
    const make = (tag, text) => {
      const el = doc.createElement(tag);
      if (text) el.textContent = text;
      return el;
    };
    const controls = make("div");
    controls.className = "relic-controls";
    const mine = make("button", "My relics");
    const ranking = make("button", "Relic leaderboard");
    mine.type = ranking.type = "button";
    const dialog = make("dialog"), heading = make("h2", "Relics");
    dialog.className = "relic-dialog";
    heading.id = "relic-panel-title-" + ++panelSerial;
    dialog.setAttribute("aria-labelledby", heading.id);
    const status = make("p"), body = make("div"), close = make("button", "Close"), refresh = make("button", "Refresh");
    status.setAttribute("role", "status");
    close.type = refresh.type = "button";
    dialog.append(heading, status, body, refresh, close);
    controls.append(mine, ranking, dialog);
    root.append(controls);
    let generation = 0, mode;
    close.onclick = () => dialog.close();
    dialog.addEventListener("close", () => {
      generation++;
      body.replaceChildren();
    });
    function render(data, publicKey) {
      if (mode === "leaderboard") {
        if (!data.rankings.length) {
          status.textContent = "No finalized relics yet.";
          return;
        }
        const list2 = make("ol");
        const labels = new Map();
        for (const row of data.rankings) {
          const isMe = row.owner === publicKey;
          const label = make("span", (isMe && currentName?.()) || verifiedHolderNames.get(row.owner) ||
            row.owner.slice(0, 4) + "\u2026" + row.owner.slice(-4));
          const item = make("li");
          item.title = row.owner;
          item.append(isMe ? "You \xB7 " : "", label, " \xB7 " + row.points + " pts");
          list2.append(item);
          labels.set(row.owner, label);
        }
        body.append(list2);
        void findHolderNames([...labels.keys()], (key, name) => {
          labels.get(key).textContent = name;
        }).catch(() => {});
        return;
      }
      const owned = data.relics.filter((relic) => relic.owner === publicKey);
      status.textContent = owned.length ? owned.length + " verified collectible" + (owned.length === 1 ? "" : "s") : "No collectible yet.";
      const list = make("ul");
      list.className = "relic-cards";
      for (const relic of owned) {
        const card = make("li"), art = make("img");
        art.src = "data:image/svg+xml," + encodeURIComponent(relicSvg(relic, 64));
        art.alt = relic.name;
        art.width = art.height = 64;
        card.append(art, make("h3", relic.name + " \xB7 " + relic.points + " pts"), make("p", "Earned in " + relic.originGame), make("p", "Finalized owner \xB7 " + relic.owner));
        if (give) card.append(giveControls(relic, publicKey));
        list.append(card);
      }
      body.append(list);
      const history = data.achievements.filter((a) => a.player === publicKey && a.achievement === ACH_SIX_HITTER && a.game === GAME_MAGIC_OVER);
      if (history.length) {
        const section = make("section"), entries = make("ul");
        section.append(make("h3", "Lifetime achievements"), entries);
        for (const a of history) entries.append(make("li", "Boundary Hitter \xB7 Magic Over match " + a.matchNumber));
        body.append(section);
      }
    }
    function giveControls(relic, publicKey) {
      const box = make("div"), start = make("button", "Give");
      box.className = "relic-give";
      start.type = "button";
      box.append(start);
      start.onclick = () => {
        const fieldEl = make("input"), next = make("button", "Next"), cancel = make("button", "Cancel");
        fieldEl.placeholder = "Player name";
        fieldEl.setAttribute("aria-label", "Player name");
        next.type = cancel.type = "button";
        box.replaceChildren(fieldEl, next, cancel);
        fieldEl.focus();
        cancel.onclick = () => box.replaceChildren(start);
        next.onclick = async () => {
          const name = fieldEl.value.trim();
          if (!name) return;
          next.disabled = true;
          status.textContent = "Finding " + name + "\u2026";
          let to;
          try { to = await give.find(name); } catch (e) { to = null; }
          next.disabled = false;
          if (!to) { status.textContent = "No player named " + name + "."; return; }
          if (to.key === publicKey) { status.textContent = "That is you."; return; }
          status.textContent = "";
          const ask = make("p", "Give this relic to " + to.name + "?"), yes = make("button", "Give"), no = make("button", "Cancel");
          yes.type = no.type = "button";
          box.replaceChildren(ask, yes, no);
          no.onclick = () => box.replaceChildren(start);
          yes.onclick = async () => {
            yes.disabled = no.disabled = true;
            try {
              const r = await give.send(relic, to.key, (t) => { status.textContent = t; });
              status.textContent = r.saved ? "Given to " + to.name + ". Saved on Solana." : "Given to " + to.name + ". Solana is still finalizing; Refresh in a minute.";
              box.replaceChildren(make("p", "Now kept by " + to.name + "."));
            } catch (e) {
              status.textContent = e && e.message || String(e);
              yes.disabled = no.disabled = false;
            }
          };
        };
      };
      return box;
    }
    async function load() {
      const request = ++generation, player = currentPlayer();
      body.replaceChildren();
      if (mode === "mine" && !player) {
        status.textContent = "Sign in to see your relics.";
        return;
      }
      status.textContent = "Checking finalized ownership\u2026";
      try {
        const data = await read();
        if (request !== generation || !dialog.open || player !== currentPlayer()) return;
        status.textContent = "";
        render(data, player);
      } catch {
        if (request === generation && dialog.open) status.textContent = "Could not verify ownership on Solana. Select Refresh to try again.";
      }
    }
    function open(next) {
      mode = next;
      heading.textContent = next === "mine" ? "My relics" : "Relic leaderboard";
      dialog.showModal();
      void load();
    }
    mine.onclick = () => {
      if (signIn && !currentPlayer()) signIn();
      else open("mine");
    };
    ranking.onclick = () => open("leaderboard");
    refresh.onclick = () => void load();
    return {
      openMine: () => open("mine"),
      reset() {
        if (dialog.open) dialog.close();
        generation++;
        body.replaceChildren();
      }
    };
  }

  globalThis.smaranRelics = relics_exports;
})();
