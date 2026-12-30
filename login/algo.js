/* smaran algorand */
// The second list of names, on Algorand (algorand/names.teal). Used when Solana cannot be reached, or when nobody there pays
// the fee of a new name. The key and the lock are the same as on Solana. Off unless SMARAN_CONFIG.algorand is given:
//   { app: number, servers: ['https://...'], fund: '<the compiled rule of the fund, base64>' }
// Needs no Algorand library: the two transactions of a sign-up are written out here by hand.
globalThis.SmaranAlgo = (() => {
  'use strict';
  const S = globalThis.SabhaSol, C = globalThis.SabhaChainKey, nacl = globalThis.nacl, CFG = (globalThis.SMARAN_CONFIG || {}).algorand;
  if (!CFG || !CFG.app || !CFG.fund || !(CFG.servers || []).length) return null;
  const te = C.te, APP = Number(CFG.app), SERVERS = CFG.servers.map(u => String(u).replace(/\/+$/, '')), PIECES = 8, BITS = CFG.bits || 22, BOX = 112900, sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---- SHA-512/256: browsers do not have it
  const K = [], M = (1n << 64n) - 1n;
  { // the round numbers are the fractions of the cube roots of the first 80 primes
    const root = n => { let x = 1n << 72n; for (;;) { const y = (2n * x + n / (x * x)) / 3n; if (y >= x) return x; x = y; } };
    for (let p = 2; K.length < 80; p++) { let prime = true; for (let d = 2; d * d <= p; d++) if (p % d === 0) { prime = false; break; } if (prime) K.push(root(BigInt(p) << 192n) & M); }
  }
  const rot = (x, n) => ((x >> BigInt(n)) | (x << BigInt(64 - n))) & M;
  const sha512_256 = msg => hash(msg, iv(), 32);
  // the starting value is itself made with SHA-512 (FIPS 180-4, 5.3.6)
  let IV = null;
  function iv() { if (!IV) { const S5 = [0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n, 0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n].map(x => x ^ 0xa5a5a5a5a5a5a5a5n); const h = hash(te.encode('SHA-512/256'), S5, 64), v = new DataView(h.buffer); IV = Array.from({ length: 8 }, (_, i) => v.getBigUint64(8 * i)); } return IV; }
  function hash(msg, start, size) {
    const n = Math.ceil((msg.length + 17) / 128) * 128, b = new Uint8Array(n), v = new DataView(b.buffer), h = [...start], w = new Array(80); b.set(msg); b[msg.length] = 128; v.setBigUint64(n - 8, BigInt(msg.length) * 8n);
    for (let o = 0; o < n; o += 128) {
      for (let i = 0; i < 16; i++) w[i] = v.getBigUint64(o + 8 * i);
      for (let i = 16; i < 80; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = (w[i - 16] + (rot(x, 1) ^ rot(x, 8) ^ (x >> 7n)) + w[i - 7] + (rot(y, 19) ^ rot(y, 61) ^ (y >> 6n))) & M; }
      let [a, c, d, e, f, g, j, k] = h;
      for (let i = 0; i < 80; i++) { const t = (k + (rot(f, 14) ^ rot(f, 18) ^ rot(f, 41)) + ((f & g) ^ (~f & M & j)) + K[i] + w[i]) & M, u = ((rot(a, 28) ^ rot(a, 34) ^ rot(a, 39)) + ((a & c) ^ (a & d) ^ (c & d))) & M; k = j; j = g; g = f; f = (e + t) & M; e = d; d = c; c = a; a = (t + u) & M; }
      [a, c, d, e, f, g, j, k].forEach((x, i) => { h[i] = (h[i] + x) & M; });
    }
    const out = new Uint8Array(64), q = new DataView(out.buffer); h.forEach((x, i) => q.setBigUint64(8 * i, x)); return out.slice(0, size);
  }

  // ---- the small part of MessagePack that Algorand's transactions need: keys in order, nothing that is empty
  function pack(x) {
    const out = [], num = n => { if (n < 128) out.push(n); else if (n < 256) out.push(0xcc, n); else if (n < 65536) out.push(0xcd, n >> 8, n & 255); else if (n < 4294967296) out.push(0xce, ...be(n, 4)); else out.push(0xcf, ...be(n, 8)); }, be = (n, l) => { const b = []; let v = BigInt(n); for (let i = 0; i < l; i++) { b.unshift(Number(v & 255n)); v >>= 8n; } return b; };
    const go = v => {
      if (typeof v === 'number') return num(v);
      if (typeof v === 'string') { const b = te.encode(v); out.push(...(b.length < 32 ? [0xa0 | b.length] : [0xd9, b.length]), ...b); return; }
      if (v instanceof Uint8Array) { out.push(...(v.length < 256 ? [0xc4, v.length] : [0xc5, v.length >> 8, v.length & 255]), ...v); return; }
      if (Array.isArray(v)) { out.push(0x90 | v.length); v.forEach(go); return; }
      const keys = Object.keys(v).filter(k => v[k] !== undefined && v[k] !== 0 && v[k] !== '' && !(v[k] instanceof Uint8Array && !v[k].length)).sort(); out.push(0x80 | keys.length); for (const k of keys) { go(k); go(v[k]); }
    };
    go(x); return Uint8Array.from(out);
  }
  const addressOf = bytes => sha512_256(C.concat(te.encode('Program'), bytes)), rule = C.base64ToBytes(CFG.fund), FUND = addressOf(rule), u64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n)); return b; }, APP_ADDRESS = sha512_256(C.concat(te.encode('appID'), u64(APP)));
  function group(p, owner, args) { // the two transactions: the fund pays, the new player makes the name
    const both = { fv: p.first, lv: p.first + 100, gen: p.gen, gh: p.gh }, pay = { ...both, type: 'pay', snd: FUND, rcv: APP_ADDRESS, amt: BOX, fee: 2 * p.fee }, call = { ...both, type: 'appl', snd: owner, apid: APP, apaa: args, apbx: [{ n: args[1] }] };
    const id = t => sha512_256(C.concat(te.encode('TX'), pack(t))), grp = sha512_256(C.concat(te.encode('TG'), pack({ txlist: [id(pay), id(call)] }))); pay.grp = call.grp = grp; return { pay, call };
  }

  // ---- talking to a public server; any of them will do
  let at = 0;
  async function ask(path, body) {
    for (let k = 0; ; k++) {
      const now = at, ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 9000);
      try {
        const r = await fetch(SERVERS[now] + path, body ? { method: 'POST', body, headers: { 'content-type': 'application/x-binary' }, signal: ctl.signal } : { signal: ctl.signal });
        if (r.status >= 500 || r.status === 429 || r.status === 403) throw new Error('busy'); const j = await r.json().catch(() => ({})); return { status: r.status, j };
      } catch (e) { if (k + 1 >= SERVERS.length) throw Object.assign(new Error('Algorand could not be reached.'), { code: 'NO_ALGORAND' }); if (at === now) at = (now + 1) % SERVERS.length; } finally { clearTimeout(timer); }
    }
  }
  const good = r => { if (r.status !== 200) throw new Error('Algorand answered: ' + (r.j.message || r.status)); return r.j; };
  /** The entry of a name: { owner, envelope }, or null when there is none. */
  async function find(nameHash) {
    const r = await ask(`/v2/applications/${APP}/box?name=${encodeURIComponent('b64:' + C.bytesToBase64(nameHash))}`); if (r.status === 404) return null; const v = C.base64ToBytes(good(r).value);
    if (v.length !== 244) throw new Error('Algorand gave a wrong entry.'); return { owner: v.slice(0, 32), envelope: v.slice(32) };
  }
  async function now() { // the time that the program will see, and how hard the puzzle is
    const s = good(await ask('/v2/status')), b = good(await ask(`/v2/blocks/${s['last-round']}?header-only=true`)), g = Object.fromEntries((good(await ask('/v2/applications/' + APP)).params['global-state'] || []).map(x => [atob(x.key), Number(x.value.uint || 0)])), t = b.block.ts, slot = Math.floor(t / 600);
    if (g.d === Math.floor(t / 86400) && g.k >= 40) throw Object.assign(new Error('No more new names today. Please come back tomorrow.'), { code: 'DAY' }); return { slot, rush: Math.max(g.w === slot ? Math.min(5, Math.floor((g.n || 0) / 3)) : 0, g.d === Math.floor(t / 86400) ? Math.floor((g.k || 0) / 8) : 0) };
  }
  async function register({ nameHash, account, envelope, onProgress = () => {} }) {
    const owner = new globalThis.solanaWeb3.PublicKey(account.addr).toBytes();
    for (let attempt = 0; ; attempt++) {
      const n = await now(), slot = u64(n.slot), seed = await C.sha256(C.concat(te.encode('SMARAN-ALGO-POW-V1'), u64(APP), nameHash, owner, slot)), solved = await S.solvePieces(S.blocksOf(seed), PIECES, BITS + n.rush + (attempt ? 1 : 0), n.rush, e => onProgress({ phase: 'proof', ...e }));
      onProgress({ phase: 'send' }); const q = good(await ask('/v2/transactions/params')), { pay, call } = group({ first: q['last-round'], gen: q['genesis-id'], gh: C.base64ToBytes(q['genesis-hash']), fee: Math.min(2000, Math.max(1000, q['min-fee'] || 0, Math.ceil((q.fee || 0) * 1000))) }, owner, [te.encode('reg'), nameHash, slot, solved.nonces, envelope]);
      const wire = C.concat(pack({ lsig: { l: rule }, txn: pay }), pack({ sig: nacl.sign.detached(C.concat(te.encode('TX'), pack(call)), account.sk), txn: call })), r = await ask('/v2/transactions', wire);
      const mine = async () => { const e = await find(nameHash); return e && C.equalBytes(e.owner, owner) && C.equalBytes(e.envelope, envelope); };
      if (r.status !== 200) { const e = await find(nameHash); if (e) { if (await mine()) return true; throw new Error('That username is taken. Use Sign in instead.'); } if (/overspend|below min/i.test(r.j.message || '')) throw Object.assign(new Error('The fund for new names is empty.'), { code: 'NO_FUND' }); if (attempt < 4) continue; // others made names meanwhile, and the puzzle grew: once more, one step harder than needed
        throw new Error('Algorand did not take the new name. Please try again in a few minutes.'); }
      for (let k = 0; k < 40; k++) { if (await mine().catch(() => false)) return true; await sleep(700); } if (attempt >= 4) throw new Error('Your name was sent to Algorand, but Algorand has not answered yet. In a minute, use Sign in with the same name and password.');
    }
  }
  return Object.freeze({ APP, FUND, find, register, sha512_256, pack, group });
})();
