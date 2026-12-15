/*! Vegam core: CoinGecko (GeckoTerminal keyless API) and the Vegam board on MagicBlock's rollup. MIT. */
// Used by the Vegam page (inlined by login/build.py) and by vegam/keeper.js (Node). Needs solanaWeb3 (`W`).
// Data by CoinGecko: https://www.coingecko.com/en/api . The keyless API needs no key, so nothing secret is in here.
(function (root) {
  'use strict';
  const API = 'https://api.geckoterminal.com/api/v2';
  const SOL = 'So11111111111111111111111111111111111111112';
  const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
  const SKIP = new Set([SOL, USDC, 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs']);
  const SCALE_DIGITS = 12; // prices on chain are whole units of 1e-12 USD
  const MIN_RESERVE = 25000, MIN_VOLUME = 100000; // USD: skip pools too thin to price fairly
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /** GET a GeckoTerminal path as JSON, retrying politely on 429 and network errors. */
  async function cg(path, tries = 4) {
    let wait = 2500;
    for (let i = 0; ; i++) {
      try {
        const res = await fetch(API + path, { headers: { accept: 'application/json' } });
        if (res.status === 429 || res.status >= 500) throw Object.assign(new Error('CoinGecko is busy (' + res.status + ')'), { retry: true });
        if (!res.ok) throw new Error('CoinGecko answered ' + res.status);
        return await res.json();
      } catch (e) {
        if (i + 1 >= tries || e.retry === false) throw e;
        await sleep(wait); wait *= 2;
      }
    }
  }

  /** "0.00184649..." to whole units of 1e-12 USD (a BigInt), truncating. */
  function toUnits(s) {
    const m = /^(\d*)(?:\.(\d*))?$/.exec(String(s).trim());
    if (!m) return 0n;
    const frac = (m[2] || '').padEnd(SCALE_DIGITS, '0').slice(0, SCALE_DIGITS);
    return BigInt(m[1] || '0') * 10n ** BigInt(SCALE_DIGITS) + BigInt(frac || '0');
  }
  /** Whole units of 1e-12 USD to a Number of USD (for display). */
  const toUsd = (u) => Number(u) / 1e12;

  /** Up to `n` runners from Solana's trending pools: {mint, symbol, name, image, units}. */
  async function trendingRunners(n = 5) {
    const d = await cg('/networks/solana/trending_pools?include=base_token,quote_token');
    const tokens = new Map((d.included || []).map((t) => [t.id, t.attributes || {}]));
    const out = [], seen = new Set();
    for (const p of d.data || []) {
      const a = p.attributes || {}, rel = p.relationships || {};
      const baseId = rel.base_token && rel.base_token.data && rel.base_token.data.id;
      const quoteId = rel.quote_token && rel.quote_token.data && rel.quote_token.data.id;
      if (!baseId || !quoteId) continue;
      const mint = baseId.split('_').slice(1).join('_'), quote = quoteId.split('_').slice(1).join('_');
      if (SKIP.has(mint) || seen.has(mint) || (quote !== SOL && quote !== USDC)) continue;
      if (Number(a.reserve_in_usd) < MIN_RESERVE || Number((a.volume_usd || {}).h24) < MIN_VOLUME) continue;
      const units = toUnits(a.base_token_price_usd);
      if (units < 1000n) continue; // below $0.000000001: too small to rank fairly
      const t = tokens.get(baseId) || {};
      const symbol = String(t.symbol || (a.name || '').split('/')[0] || '?').trim().replace(/[^\x20-\x7e]/g, '').slice(0, 16) || '?';
      if (seen.has('$' + symbol.toUpperCase())) continue; // two tokens with one name would confuse players
      seen.add(mint); seen.add('$' + symbol.toUpperCase());
      out.push({ mint, symbol, name: String(t.name || symbol), image: t.image_url || '', units });
      if (out.length === n) break;
    }
    return out;
  }

  /** Current prices for `mints`: Map mint -> units (BigInt). Missing tokens are left out. */
  async function prices(mints) {
    const d = await cg('/simple/networks/solana/token_price/' + mints.join(','));
    const p = (((d || {}).data || {}).attributes || {}).token_prices || {};
    const out = new Map();
    for (const m of mints) if (p[m] != null) { const u = toUnits(p[m]); if (u > 0n) out.set(m, u); }
    return out;
  }


  /** Logo, name and most-traded pool for each mint: Map mint -> {image, name, pool}. One call. */
  async function tokenInfo(mints) {
    const d = await cg('/networks/solana/tokens/multi/' + mints.join(',') + '?include=top_pools');
    const out = new Map();
    for (const t of d.data || []) {
      const a = t.attributes || {}, pools = ((t.relationships || {}).top_pools || {}).data || [];
      const img = a.image_url && !/missing/.test(a.image_url) ? a.image_url : '';
      out.set(a.address, { image: img, name: a.name || '', pool: pools[0] ? pools[0].id.split('_').slice(1).join('_') : '' });
    }
    return out;
  }

  /** Minute closes (USD) for a pool over the last `minutes`, oldest first: [[unix seconds, usd], ...]. */
  async function history(pool, minutes = 15) {
    const d = await cg('/networks/solana/pools/' + pool + '/ohlcv/minute?aggregate=1&currency=usd&token=base&limit=' + minutes);
    const list = (((d || {}).data || {}).attributes || {}).ohlcv_list || [];
    return list.map((c) => [c[0], Number(c[4])]).filter((c) => c[1] > 0).sort((a, b) => a[0] - b[0]);
  }

  // ---------------------------------------------------------------- the board (matches programs/vegam)
  const L = { HEADER: 64, NROUNDS: 8, ROUND: 600, O_OWNERS: 440, B_KEEPER: 24, B_LAST_ID: 56, B_ROUNDS: 60, O_ID: 0, O_PHASE: 4, O_N: 5, O_BY_KEEPER: 6,
    O_OPEN: 8, O_LOCK: 12, O_END: 16, O_CLOSED: 20, O_OPENER: 24, O_CLOSER: 56, O_RUNNERS: 88, RUNNER: 64, O_PICKS: 408, O_RANK: 428,
    REC: 128, RECS: 79, R_NAME: 32, R_FLAGS: 67, R_JOINED: 68, R_POINTS: 72, R_PLAYED: 76, R_PODIUM: 80, R_FIRSTS: 84, R_STREAK: 88,
    R_BEST: 90, R_PEND: 92, R_PEND_RUNNER: 96, R_LAST: 100, R_LAST_RANK: 104, R_LAST_GAIN: 105, VOID_AFTER: 600, CHAMPION: 30 };
  const PHASES = ['empty', 'open', 'closed', 'void'];
  const u32 = (d, o) => d[o] | d[o + 1] << 8 | d[o + 2] << 16 | (d[o + 3] << 24 >>> 0);
  const u16 = (d, o) => d[o] | d[o + 1] << 8;
  const u64 = (d, o) => { let v = 0n; for (let i = 7; i >= 0; i--) v = v << 8n | BigInt(d[o + i]); return v; };
  const b58 = (W, bytes) => new W.PublicKey(bytes).toBase58();

  function readRound(W, d, id) {
    const s = L.HEADER + (id % L.NROUNDS) * L.ROUND, r = d.subarray(s, s + L.ROUND);
    if (u32(r, L.O_ID) !== id || r[L.O_PHASE] === 0) return null;
    const n = r[L.O_N], runners = [];
    for (let i = 0; i < n; i++) {
      const o = L.O_RUNNERS + i * L.RUNNER;
      const sym = Array.from(r.subarray(o + 32, o + 48)).filter((c) => c).map((c) => String.fromCharCode(c)).join('');
      const ow = r.subarray(L.O_OWNERS + i * 32, L.O_OWNERS + i * 32 + 32);
      runners.push({ mint: b58(W, r.subarray(o, o + 32)), symbol: sym, start: u64(r, o + 48), end: u64(r, o + 56), picks: u32(r, L.O_PICKS + i * 4), rank: r[L.O_RANK + i], owner: ow.some((x) => x) ? b58(W, ow) : null });
    }
    return { id, phase: PHASES[r[L.O_PHASE]] || 'empty', byKeeper: !!r[L.O_BY_KEEPER], open: u32(r, L.O_OPEN), lock: u32(r, L.O_LOCK), end: u32(r, L.O_END),
      closed: u32(r, L.O_CLOSED), opener: b58(W, r.subarray(L.O_OPENER, L.O_OPENER + 32)), closer: b58(W, r.subarray(L.O_CLOSER, L.O_CLOSER + 32)), runners };
  }
  function readBoard(W, data) {
    const d = data instanceof Uint8Array ? data : new Uint8Array(data);
    const lastId = u32(d, L.B_LAST_ID), keeper = d.subarray(L.B_KEEPER, L.B_KEEPER + 32);
    const rounds = [];
    for (let id = lastId; id > 0 && id > lastId - L.NROUNDS; id--) { const r = readRound(W, d, id); if (r) rounds.push(r); }
    return { lastId, total: u32(d, L.B_ROUNDS), keeper: keeper.some((x) => x) ? b58(W, keeper) : null, rounds, latest: rounds[0] || null };
  }
  /** The state of round `r` at unix second `now`: 'picking', 'racing', 'ending' (ended, not closed), 'closed', 'void'. */
  function stage(r, now) {
    if (!r) return 'none';
    if (r.phase === 'closed') return 'closed';
    if (r.phase === 'void' || (r.phase === 'open' && now >= r.end + L.VOID_AFTER)) return 'void';
    if (now < r.lock) return 'picking';
    if (now < r.end) return 'racing';
    return 'ending';
  }
  function readPlayers(W, groups) {
    const out = [];
    groups.forEach((data, g) => {
      if (!data) return;
      const d = data instanceof Uint8Array ? data : new Uint8Array(data);
      for (let r = 0; r < L.RECS; r++) {
        const o = L.HEADER + r * L.REC;
        if (!(d[o + L.R_FLAGS] & 1)) continue;
        const nl = d[o + L.R_NAME];
        out.push({ key: b58(W, d.subarray(o, o + 32)), name: new TextDecoder().decode(d.subarray(o + L.R_NAME + 1, o + L.R_NAME + 1 + nl)),
          champion: !!(d[o + L.R_FLAGS] & 2), joined: u32(d, o + L.R_JOINED), points: u32(d, o + L.R_POINTS), played: u32(d, o + L.R_PLAYED),
          podium: u32(d, o + L.R_PODIUM), firsts: u32(d, o + L.R_FIRSTS), streak: u16(d, o + L.R_STREAK), best: u16(d, o + L.R_BEST),
          pending: u32(d, o + L.R_PEND), pendingRunner: d[o + L.R_PEND_RUNNER], last: u32(d, o + L.R_LAST), lastRank: d[o + L.R_LAST_RANK], lastGain: d[o + L.R_LAST_GAIN], group: g, rec: r });
      }
    });
    return out;
  }

  // ---------------------------------------------------------------- instruction data
  const le32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0, true); return b; };
  const le16 = (v) => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return b; };
  const le64 = (v) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v), true); return b; };
  const cat = (...parts) => { const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
  function openData(W, id, pickSecs, raceSecs, runners) {
    const parts = [Uint8Array.of(3), le32(id), le16(pickSecs), le16(raceSecs), Uint8Array.of(runners.length)];
    for (const r of runners) {
      const sym = new Uint8Array(16); const s = new TextEncoder().encode(r.symbol.replace(/[^\x20-\x7e]/g, '').slice(0, 16)); sym.set(s.subarray(0, 16));
      parts.push(new W.PublicKey(r.mint).toBytes(), sym, le64(r.units));
    }
    return cat(...parts);
  }
  const closeData = (id, ends) => cat(Uint8Array.of(4), le32(id), ...ends.map(le64));
  function pickData(id, runner, name) { const n = new TextEncoder().encode(name); return cat(Uint8Array.of(5), le32(id), Uint8Array.of(runner, n.length), n); }

  /** The program's custom error, as a sentence. */
  const ERRORS = {
    1: 'Some accounts were missing.', 2: 'This needs your signature.', 22: 'Only the operator may do that.', 30: 'That name has no account yet. Create one first.',
    17: 'The game is full for now. Try again in a moment.', 33: 'Make a pick first.', 35: 'Nothing new to score yet.', 37: 'Too soon to save again.',
    40: 'A round is already running.', 41: 'That round is not open any more.', 42: 'Picks for this round have closed.',
    43: 'The race has not finished yet.', 44: 'You already picked in this round.', 45: 'A price was missing.', 46: 'Someone just took that token. Pick another.',
  };

  const api = { API, toUnits, toUsd, trendingRunners, prices, tokenInfo, history, readBoard, readRound, readPlayers, stage, openData, closeData, pickData, ERRORS, L };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.VegamCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
