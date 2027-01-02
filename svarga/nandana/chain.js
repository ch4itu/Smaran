// The garden and the parties as they stand on MagicBlock's rollup (programs/nandana), for view.js and below.js. Reading needs nothing; whoever does
// something signs it with their Smaran key. Q is what svarga-smaran.js lends: { W, conn, send, sure, me, nameOf, verify, now, signIn }.
import { AWAY, BEDS, PLOTS, STEP, WET } from "./crops.js";
import { FLOORS } from "./maps.js"; import { ALL } from "./rules.js";
const GARDEN = 255, MORE = Array.from({ length: 14 }, (_, i) => 240 + i), WORDS = 254, PARTIES = 8, QUIET = 30, LAG = 160, SAY = { 40: "Take a plot first", 41: "You have a plot already", 42: "Somebody has this plot", 43: "It is full at the moment", 44: "It has water enough", 45: "There is nothing of that in your basket", 46: "Not enough coins for a seed", 47: "You have brought it today. Come back tomorrow", 48: "Not everything is in your basket yet", 49: "Nothing is ripe yet", 50: "Every bed is full", 60: "Somebody else took that table. Try again", 61: "That party has gone down already", 62: "You are not in this party any more", 63: "That party has gone down already" };
const text = new TextDecoder(), bytes = new TextEncoder(), view = (d) => new DataView(d.buffer, d.byteOffset, d.byteLength), said = (d, o) => { let n = 0; while (n < 32 && d[o + n]) n++; return text.decode(d.subarray(o, o + n)); };
export function quarter(Q, program) {
  const { W, conn } = Q, P = new W.PublicKey(program), at = (i) => W.PublicKey.findProgramAddressSync([bytes.encode("quarter"), Uint8Array.of(i)], P)[0], A = { garden: at(GARDEN), words: at(WORDS), party: Array.from({ length: PARTIES }, (_, i) => at(i)) }, key = (d, o) => new W.PublicKey(d.slice(o, o + 32)).toBase58();
  const name = (k, claim) => { if (claim) Q.verify(claim, k); return Q.nameOf(k) || "Visitor"; }, who = () => Q.me() || (() => { throw new Error("Sign in first: the button at the top left."); })(), raw = (a) => (a ? (a.data instanceof Uint8Array ? a.data : new Uint8Array(a.data)) : null);
  async function tell(account, data, more = []) { try { return await Q.sure(who(), account, data, more, 0, P); } catch (e) { throw new Error(SAY[e.code] || (e.code ? "That is not possible now" : e.message === "no answer" ? "MagicBlock did not answer. Try again." : e.message)); } }
  const head = (tag, idx, ...rest) => Uint8Array.from([tag, idx, ...rest]), u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255], own = () => bytes.encode(who().name);
  // ---------------------------------------------------------------- the garden
  function garden(onChange) {
    let G = null, N = null, heard = 0, saving = 0, here = GARDEN, off = null, mine = "", looked = 0;
    /** A bed as it is now: what grew with water, and what grew since the gardener took over. Minutes. */
    const bed = (v, o, seen, now) => { const k = v.getUint8(o); if (!k) return null; const t = v.getUint32(o + 4, true), had = v.getUint32(o + 8, true), water = v.getUint32(o + 12, true), e = Math.max(0, now - t), help = Math.max(0, now - Math.max(t + water, seen + AWAY * 60)); return { k: k - 1, a: Math.floor((had + Math.min(e, water) + (e ? help : 0)) / 60), w: e && help ? WET : Math.ceil(Math.max(0, water - e) / 60) }; };
    function state() {
      if (!G || !N) return null; const now = Math.floor(Q.now()), v = view(G), w = view(N), rows = 64 + PLOTS * 148, farmers = {}, list = [], step = (t) => Math.floor((t * 1000) / STEP);
      for (let r = 0; r < 80; r++) { const o = rows + r * 88, seen = v.getUint32(o + 36, true); if (!seen) { list.push(null); continue; } const k = key(G, o), p = G[o + 32]; farmers[k] = { name: name(k, said(G, o + 56)), plot: p ? p - 1 : null, lamps: v.getUint16(o + 34, true), seen, coins: v.getUint32(o + 40, true), day: v.getUint16(o + 44, true) - 1, basket: [0, 1, 2, 3, 4].map((c) => v.getUint16(o + 46 + 2 * c, true)) }; list.push(k); }
      const plots = Array.from({ length: PLOTS }, (_, i) => { const o = 64 + i * 148, k = G[o] && list[G[o] - 1]; return k ? { who: k, beds: Array.from({ length: BEDS }, (_, b) => bed(v, o + 4 + b * 16, farmers[k].seen, now)) } : null; });
      const ring = (n, size, f) => { const l = []; for (let i = Math.max(0, n - size); i < n; i++) l.push(f(i % size)); return l; };
      const words = ring(w.getUint32(8, true), 20, (i) => { const o = 16 + i * 152; return { n: step(w.getUint32(o + 32, true)), name: name(key(N, o), said(N, o + 120)), text: text.decode(N.subarray(o + 37, o + 37 + Math.min(80, N[o + 36]))) }; }), diary = ring(w.getUint32(12, true), 24, (i) => { const o = 3056 + i * 104, other = key(N, o + 32), what = ["", "took", "helped", "lamp"][N[o + 68]]; return { n: step(w.getUint32(o + 64, true)), name: name(key(N, o), said(N, o + 72)), what, more: what === "helped" ? farmers[other]?.name || "Somebody" : String(N[o + 69]) }; }).filter((d) => d.what);
      return { n: step(now), t0: 0, g: { n: step(now), plots, farmers, words, diary, tender: null } };
    }
    let kept = null, keptAt = 0; const fresh = () => { kept = null; onChange(); }, take = (a, b) => { if (a && a.length === 10212) G = a; if (b && b.length === 5552) N = b; if (G && N) heard = Date.now(); fresh(); };
    // There can be more than one garden, all alike. I see the one with my plot, else one with a plot for me.
    const spot = (d) => { for (let i = 0; i < PLOTS; i++) if (!d[64 + i * 148]) return true; return false; }, has = (d, me) => { for (let r = 0; r < 80; r++) { const o = 64 + PLOTS * 148 + r * 88; if (d[o + 32] && key(d, o) === me) return true; } return false; };
    function follow() { if (off !== null) conn.removeAccountChangeListener(off).catch(() => {}); off = null; const a = A.garden; try { off = conn.onAccountChange(a, (x) => { if (A.garden === a) take(raw(x), null); }, "confirmed"); } catch { /* reading goes on */ } }
    async function look() {
      const me = Q.me()?.publicKey || ""; looked = Date.now(); const ids = [GARDEN, ...MORE], l = (await conn.getMultipleAccountsInfo(ids.map(at))).map(raw).map((d, i) => [ids[i], d]).filter(([, d]) => d?.length === 10212); mine = me;
      const to = (me && l.find(([, d]) => has(d, me))) || l.find(([i, d]) => i === here && spot(d)) || l.find(([, d]) => spot(d)) || l.find(([i]) => i === here); if (to && to[0] !== here) { here = to[0]; A.garden = at(here); follow(); } if (to) take(to[1], null);
    }
    const read = async () => {
      try {
        const me = Q.me()?.publicKey || ""; if (me !== mine || !looked || (G && Date.now() - looked > 60000 && !spot(G) && !has(G, me))) await look();
        const a = A.garden, [x, y] = await conn.getMultipleAccountsInfo([a, A.words]); if (a === A.garden) take(raw(x), raw(y));
      } catch { /* the next time */ }
    };
    read(); setInterval(() => { if (!document.hidden) read(); }, 12000); follow(); try { conn.onAccountChange(A.words, (a) => take(null, raw(a)), "confirmed"); } catch { /* reading goes on */ }
    /** Once a day somebody's page asks the garden to save itself to Solana. It pays from its own reserve. */
    const MAGIC = new W.PublicKey("Magic11111111111111111111111111111111111111"), CONTEXT = new W.PublicKey("MagicContext1111111111111111111111111111111"), VAULT = W.PublicKey.findProgramAddressSync([bytes.encode("magic-fee-vault"), new W.PublicKey(Q.validator).toBytes()], new W.PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"))[0];
    setInterval(() => { if (!G || !Q.me() || Date.now() - saving < 600000) return; const s = view(G).getUint16(10, true); if (!(s & 0x8000) || (s & 0x7fff) === (Math.floor(Q.now() / 86400) & 0x7fff)) return; saving = Date.now(); Q.sure(who(), A.garden, head(2, here), [MAGIC, { pubkey: CONTEXT, isWritable: true }, { pubkey: VAULT, isWritable: true }], 0, P).catch((e) => console.debug("garden save", e.code || e.message)); }, 15000);
    const DO = { take: [10, "plot"], water: [11, "plot"], sow: [12, "crop"], harvest: [13], sell: [14, "crop"], bring: [15] };
    return {
      get state() { if (!kept || Date.now() - keptAt > 5000) { kept = state(); keptAt = Date.now(); } return kept; }, get gone() { return Date.now() - heard > 60000; },
      async do(a) {
        if ((Q.me()?.publicKey || "") !== mine) await look(); // just signed in: perhaps my plot is in another garden
        if (a.do === "word") { let t = a.text; while (bytes.encode(t).length > 80) t = [...t].slice(0, -1).join(""); const n = own(); await tell(A.words, head(16, WORDS, n.length, ...n, ...bytes.encode(t))); } else { const [tag, arg] = DO[a.do]; await tell(A.garden, head(tag, here, arg ? a[arg] : 0, ...own()), [{ pubkey: A.words, isWritable: true }]); } await read();
      },
    };
  }
  // ---------------------------------------------------------------- parties: the same few things that below.js knows from a table
  async function parties({ onChange }) {
    const seen = new Map(); let all = [], mine = null, trouble = "", hush = 0, off = null, said1 = 0, asked = new Map(), putAt = 0, putting = 0, last = "", tracks = [], lead = Infinity, ms = 10; const S = {};
    function parse(d, idx) {
      if (!d || d.length !== 640 || !d[9]) return null; const v = view(d), n = d[10], now = Q.now(), seats = Array.from({ length: n }, (_, i) => { const k = key(d, 80 + 32 * i); return { key: k, name: name(k, said(d, 464 + 32 * i)), gone: !!d[41 + i], quiet: now - v.getUint32(52 + 4 * i, true) }; }), cut = (o, l, f) => Array.from({ length: l }, (_, i) => f(d[o + i]));
      return { idx, phase: d[9], match: v.getUint32(12, true), due: v.getUint32(16, true), seats, again: cut(45, n, Boolean), g: { seed: v.getUint32(20, true), floor: Math.min(d[24], FLOORS.length - 1), saved: Math.min(d[25], ALL), wicks: d[26], gone: seats.map((s) => s.gone), done: [null, "light", "dark"][d[27]], lit: cut(28, 5, Boolean), souls: cut(33, 4, (x) => (x === 255 ? -1 : x === 254 ? -2 : x)), through: cut(37, n, Boolean) } };
    }
    const seat = (p) => p?.seats.findIndex((s) => s.key === Q.me()?.publicKey && !s.gone) ?? -1, once = (k, every, f) => { const t = Date.now(); if (t - (asked.get(k) || 0) < every) return; asked.set(k, t); Promise.resolve(f()).catch((e) => console.debug("party", e.message)); };
    /** Where the others are, a little late, between two places they really sent. The rollup's own slots say when that was. */
    function track(d) { const v = view(d); for (let i = 0; i < d[10]; i++) { const o = 208 + 64 * i, slot = Number(v.getBigUint64(o, true)); if (!slot) { tracks[i] = []; continue; } const l = (tracks[i] ||= []); if (l.at(-1)?.slot === slot) continue; const t = slot * ms, here = Date.now() - t; lead = here < lead || here - lead > 1500 ? here : lead + 0.02; const f = (k) => v.getFloat32(o + 8 + 4 * k, true); l.push({ slot, t, v: { x: f(0), z: f(1), y: f(2), l: f(3), sx: f(4), sz: f(5), m: d[o + 32], f: String(d[o + 33]), h: d[o + 34] ? String(d[o + 34] - 1) : "", a: String(d[o + 35]) } }); if (l.length > 12) l.shift(); } }
    function show(i) { const l = tracks[i]; if (!l?.length) return null; const t = Date.now() - lead - LAG; let k = l.length - 1; while (k > 0 && l[k].t > t) k--; const a = l[k], b = l[k + 1]; if (!b || a.v.f !== b.v.f) return a.v; const f = Math.max(0, Math.min(1, (t - a.t) / Math.min(400, b.t - a.t))), m = (p) => a.v[p] + (b.v[p] - a.v[p]) * f; if (Math.hypot(b.v.x - a.v.x, b.v.z - a.v.z) > 3) return f < 0.5 ? a.v : b.v; return { ...b.v, x: m("x"), z: m("z"), sx: a.v.h === b.v.h ? m("sx") : b.v.sx, sz: a.v.h === b.v.h ? m("sz") : b.v.sz, y: a.v.y + Math.atan2(Math.sin(b.v.y - a.v.y), Math.cos(b.v.y - a.v.y)) * f }; }
    function took(d, idx) { const p = parse(d, idx); all[idx] = p; if (mine !== idx) return; if (!p || seat(p) < 0) { if (Date.now() - hush > 4000) sit(null); return; } track(d); }
    function sit(idx) { if (mine === idx) return; if (off !== null) { conn.removeAccountChangeListener(off).catch(() => {}); off = null; } mine = idx; tracks = []; lead = Infinity; last = ""; if (idx !== null) { hush = Date.now(); try { off = conn.onAccountChange(A.party[idx], (a) => { took(raw(a), idx); say(); }, "processed"); } catch { /* reading goes on */ } } }
    function say() {
      const p = mine === null ? null : all[mine], me = seat(p); S.me = { identity: Q.me()?.publicKey || "" }; S.trouble = trouble; S.tables = all.filter((q) => q?.phase === 1 && q.idx !== mine).map((q) => ({ ...q, here: q.seats.filter((s) => s.quiet < QUIET) })).filter((q) => q.here.length && q.here.length < 4).map((q) => ({ code: String(q.idx + 1), by: q.match, names: q.here.map((s) => s.name) }));
      S.waiting = p?.phase === 1 && me >= 0 ? { code: String(p.idx + 1), names: p.seats.map((s) => s.name), starting: p.due && Q.now() >= p.due } : null; const alone = p && p.seats.every((s, i) => i === me || s.gone); S.view = p && p.phase >= 2 && me >= 0 ? { names: p.seats.map((s) => s.name), me, match: p.match, g: p.g, again: p.again, end: alone ? { left: true } : null } : null; onChange({ ...S });
    }
    const read = async () => { const one = mine !== null && all[mine]?.phase >= 2, l = one ? [mine] : [...Array(PARTIES).keys()], r = await conn.getMultipleAccountsInfo(l.map((i) => A.party[i]), "processed").catch(() => null); if (!r) return; r.forEach((a, k) => took(raw(a), l[k])); if (mine === null) { const i = all.findIndex((p) => p && seat(p) >= 0 && p.seats[seat(p)].quiet < QUIET && p.phase === 1); if (i >= 0 && Date.now() - said1 > 5000) sit(i); } say(); };
    const raise = (tag, p, ...d) => tell(A.party[p.idx], head(tag, p.idx, ...u32(p.match), ...d));
    await read(); setInterval(() => {
      if (mine === null && document.getElementById("narakaPanel")?.hidden !== false) return; once("read", mine !== null && all[mine]?.phase >= 2 ? 900 : 1800, read); const p = mine === null ? null : all[mine], me = seat(p); if (!p || me < 0) return;
      if (p.phase !== 2 || Date.now() - putAt > 6000) once("here", 8000, () => raise(23, p)); if (p.phase === 1 && p.due && (Q.now() > p.due + 0.5 + me * 1.5 || p.seats.length === 4)) once("start", 2500, () => raise(22, p)); if (p.phase === 2) p.seats.forEach((s, i) => { if (i !== me && !s.gone && s.quiet > QUIET + 2 + me) once("gone" + i, 5000, () => raise(26, p, i)); });
    }, 300);
    const now = () => (mine === null ? null : all[mine]), done = async (f) => { trouble = ""; try { await f(); await read(); } catch (e) { trouble = e.message; say(); throw e; } }, KIND = { light: 0, free: 1, caught: 2, through: 3, on: 4 };
    return {
      enter() {}, show, leave: () => done(async () => { const p = now(); said1 = Date.now(); sit(null); if (p) { all[p.idx] = null; await raise(25, p); } }), again: () => done(() => raise(27, now())), act: (a) => { const p = now(); return p ? raise(24, p, a.floor, KIND[a.type], a.i ?? 0) : Promise.reject(new Error("Nobody is here")); },
      open: () => done(async () => { who(); await read(); const i = [...Array(PARTIES).keys()].find((k) => !all[k] || (all[k].phase === 1 ? all[k].seats.every((s) => s.quiet >= QUIET) : all[k].seats.every((s) => s.gone || s.quiet >= 2 * QUIET))); if (i === undefined) throw new Error("All eight ways down are taken. Try again in a few minutes."); sit(i); try { await tell(A.party[i], head(20, i, ...own())); } catch (e) { sit(null); throw e; } }),
      join: (code) => done(async () => { const i = Number(String(code).trim()) - 1, p = all[i]; if (!p || p.phase !== 1) throw new Error("No party waits under that number"); sit(i); try { await tell(A.party[i], head(21, i, ...u32(p.match), ...own())); } catch (e) { sit(null); throw e; } }),
      put(v) { const t = Date.now(), p = now(); if (!p || p.phase !== 2 || putting > 5 || t - putAt < 100) return; const d = new Uint8Array(28), w = view(d); [v.x, v.z, v.y, v.l, v.sx, v.sz].forEach((x, i) => w.setFloat32(4 * i, x, true)); d[24] = v.m; d[25] = Number(v.f); d[26] = v.h === "" ? 0 : Number(v.h) + 1; d[27] = Number(v.a) & 255; const s = d.join(); if (s === last && t - putAt < 3000) return; last = s; putAt = t; putting++; Q.send(who(), A.party[p.idx], head(23, p.idx, ...u32(p.match), ...d), [], 0, P).catch(() => {}).finally(() => putting--); },
      get table() { const p = now(), me = seat(p); return p && me >= 0 ? { me, state: { match: p.match, g: p.g } } : null; }, get seen() { return seen; },
    };
  }
  return { garden, parties, get identity() { return Q.me()?.publicKey || ""; } };
}
