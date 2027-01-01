/**
 * One person's trip: walking, the lamp, the shades, the souls behind them. No picture in here, so that it can be tested without one.
 * `link` is how it reaches the others: { me, g(), act(a), put(v), show(i) }. Alone, the rules run on this page: solo().
 * Shades walk their rounds by the clock, the same for everybody. When one hunts somebody, that person's own page leads it and says where it is, so
 * nobody is caught by a shade that stood somewhere else on their own screen.
 */
import { narakaMap } from "./maps.js"; import { NEED, isOpen, trip } from "./rules.js";
export const TILE = 1.6, SPEED = 3.1, FULL = 100, BURN = 100 / 170, GUST = { every: 10000, warn: 6200, fall: 7600 };
const WALK = ".bjSX", STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]], X = (c) => (c - 9) * TILE, Z = (r) => (r - 12) * TILE, col = (x) => Math.round(x / TILE + 9), row = (z) => Math.round(z / TILE + 12), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** A floor: its map, and everything in it that only follows the clock. */
export class Floor {
  constructor(n, seed) {
    const m = narakaMap(n, (seed + n * 7919) >>> 0); Object.assign(this, { n, rows: m.rows, souls: m.souls.map(([c, r]) => ({ x: X(c), z: Z(r) })), fires: [], belts: false }); m.rows.forEach((l, r) => [...l].forEach((t, c) => { if (t === "o") this.fires.push({ x: X(c), z: Z(r) }); if (t === "S") this.start = { x: X(c), z: Z(r - 1) }; if (t === "X") this.gate = { x: X(c), z: Z(r) }; }));
    this.rounds = m.shades.slice(0, [1, 2, 2][n]).map(([c, r], i) => this.#round(c, r, i));
  }
  at(x, z) { return this.rows[row(z)]?.[col(x)] ?? "#"; }
  /** The way from one place to another over ground, as places. */
  way(from, to, reach = 400) { const a = row(from.z) * 19 + col(from.x), b = row(to.z) * 19 + col(to.x), back = new Map([[a, -1]]), q = [a]; for (let i = 0; i < q.length && i < reach; i++) { if (q[i] === b) { const l = []; for (let k = b; k !== -1; k = back.get(k)) l.unshift({ x: X(k % 19), z: Z(Math.floor(k / 19)) }); return l; } const c = q[i] % 19, r = Math.floor(q[i] / 19); for (const [x, y] of STEPS) { const k = (r + y) * 19 + c + x; if (!back.has(k) && WALK.includes(this.rows[r + y]?.[c + x] ?? "#")) { back.set(k, q[i]); q.push(k); } } } return null; }
  #round(c, r, i) { // there and back along four ways, always the same for this map
    let here = { x: X(c), z: Z(r) }; const l = [here]; for (let k = 0; k < 4; k++) { const near = []; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (Math.abs(x) + Math.abs(y) > 4 && this.rows[r + y]?.[c + x] === ".") near.push([c + x, r + y]); if (!near.length) break; const [C, R] = near[(i * 31 + k * 17 + c * 7 + r * 3) % near.length], w = this.way(here, { x: X(C), z: Z(R) }, 200); if (!w || w.length > 18) continue; l.push(...w.slice(1)); here = l.at(-1); }
    const path = [...l, ...l.slice(1, -1).reverse()], sum = [0]; for (let k = 0; k < path.length; k++) sum.push(sum[k] + dist(path[k], path[(k + 1) % path.length])); return { path, sum };
  }
  shade(i, ms) { const { path, sum } = this.rounds[i], all = sum.at(-1); if (!all) return { ...path[0], yaw: ms / 3000 }; const d = ((ms / 1000) * 0.95 + i * 5) % all; let k = 0; while (sum[k + 1] <= d) k++; const a = path[k], b = path[(k + 1) % path.length], f = (d - sum[k]) / (sum[k + 1] - sum[k] || 1); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; }
  gust(ms) { if (this.n !== 1) return 0; const t = ms % GUST.every; return t < GUST.warn ? 0 : t < GUST.fall ? (0.5 * (t - GUST.warn)) / (GUST.fall - GUST.warn) : 0.5 + (0.5 * (t - GUST.fall)) / (GUST.every - GUST.fall); }
  ferry(ms) { // south bank, west island, east island, north bank, and back. It waits at each
    if (this.n !== 2) return null; const S = { x: 0, z: Z(18) }, C = { x: 0, z: Z(12) }, W = { x: X(6), z: Z(12) }, E = { x: X(12), z: Z(12) }, N = { x: 0, z: Z(6) }, l = [[S, 3500], [C, 0], [W, 3000], [E, 3000], [C, 0], [N, 3500], [C, 0]], legs = l.map(([p], i) => (dist(p, l[(i + 1) % l.length][0]) / 2.6) * 1000), all = l.reduce((s, [, w], i) => s + w + legs[i], 0); let t = ms % all;
    for (let i = 0; i < l.length; i++) { const [p, w] = l[i], q = l[(i + 1) % l.length][0]; if (t < w) return { x: p.x, z: p.z, still: true }; t -= w; if (t < legs[i]) { const f = t / legs[i]; return { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, still: false }; } t -= legs[i]; } return { ...S, still: true };
  }
  sees(a, b) { const n = Math.ceil(dist(a, b) / 0.4); for (let i = 1; i < n; i++) if ("#".includes(this.at(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n))) return false; return true; }
}
/** Alone: the same rules, on this page only. from: a trip that others have left. */
export function solo(seed, from = null, me = 0) {
  let g = from ? structuredClone(from) : trip.setup(1); if (!from) trip.act(g, 0, { type: "begin", seed });
  return { me, alone: true, g: () => g, act(a) { const c = structuredClone(g); trip.act(c, me, a); g = c; }, put() {}, show: () => null };
}
export class Trip {
  constructor(link, { now = Date.now, saved = null } = {}) { Object.assign(this, { link, now, floor: null, oil: FULL, covered: false, hunt: null, safe: 0, asked: {}, trail: [], trails: new Map(), news: "", newsAt: -1e9, cut: -1, saved }); }
  get g() { return this.link.g(); }
  say(t) { this.news = t; this.newsAt = this.now(); }
  /** What counts. The others have to hear of it, so it is asked again only after a while. */
  ask(key, a) { const t = this.now(); if (t - (this.asked[key] ?? -1e9) < 1500) return; this.asked[key] = t; try { Promise.resolve(this.link.act({ floor: this.g.floor, ...a })).catch(() => {}); } catch { /* it was settled meanwhile */ } }
  #enter(g) { this.floor = new Floor(g.floor, g.seed); this.home = { ...this.floor.start }; this.me = { ...this.home, yaw: Math.PI, moving: false }; this.me.x += [0, 0.7, -0.7, 0][this.link.me] ?? 0; this.hunt = null; this.safe = this.now() + 4000; this.trail = []; this.trails.clear(); this.asked = {}; this.first = null; this.cut = -1; if (this.saved?.seed === g.seed && this.saved.floor === g.floor) { Object.assign(this.me, { x: this.saved.x, z: this.saved.z }); this.oil = this.saved.oil; } else this.oil = Math.max(this.oil, 70); this.saved = null; }
  keep() { return this.floor && { seed: this.g.seed, floor: this.floor.n, x: this.me.x, z: this.me.z, oil: this.oil }; }
  get light() { return this.oil <= 0 ? 0 : this.covered ? 0.12 : 0.25 + (0.75 * this.oil) / FULL; }
  /** May somebody stand here now? For whoever moves the traveller themselves. */
  free(x, z) { return this.#ok(x, z, this.floor.ferry(this.now())); }
  #ok(x, z, ferry) { return [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => WALK.includes(this.floor.at(x + a, z + b)) || (ferry && Math.abs(x + a - ferry.x) < 1.05 && Math.abs(z + b - ferry.z) < 1.05)); }
  /** dt in seconds, where: { x, z } each -1 to 1, or { at: { x, z, yaw, moving } } when somebody else has done the walking. Returns what is to be drawn. */
  step(dt, where = { x: 0, z: 0 }) {
    const g = this.g, now = this.now(); if (!g || g.seed === null) return null; if (!this.floor || this.floor.n !== g.floor || this.seed !== g.seed) { this.seed = g.seed; this.#enter(g); }
    const F = this.floor, me = this.me, L = this.link, over = !!g.done, away = g.through[L.me] || over, ferry = F.ferry(now), others = g.gone.flatMap((x, i) => (i === L.me || x ? [] : [{ i, v: L.show(i) }])).filter((o) => o.v && o.v.f === String(F.n) && !g.through[o.i]);
    if (where.at) { if (!away) Object.assign(me, where.at); where = { x: 0, z: 0, moving: where.at.moving }; }
    if (ferry && this.ferry && "wf".includes(F.at(me.x, me.z)) && Math.hypot(me.x - this.ferry.x, me.z - this.ferry.z) < 1.5) { const edge = (v) => (ferry.still ? v : Math.max(-0.72, Math.min(0.72, v))); me.x = ferry.x + edge(me.x - this.ferry.x); me.z = ferry.z + edge(me.z - this.ferry.z); } this.ferry = ferry; // it carries me along
    if (!away && !this.#ok(me.x, me.z, ferry) && !WALK.includes(F.at(me.x, me.z))) Object.assign(me, this.home); // a page that was asleep while the ferry went
    const len = Math.hypot(where.x, where.z), k = (Math.min(1, len) / (len || 1)) * SPEED * dt; me.moving = !away && (where.moving || len > 0.1);
    if (!away && len > 0.1) { me.yaw = Math.atan2(where.x, where.z); const n = Math.max(1, Math.ceil(SPEED * dt / 0.15)); for (let i = 0; i < n; i++) { if (this.#ok(me.x + (where.x * k) / n, me.z, ferry)) me.x += (where.x * k) / n; if (this.#ok(me.x, me.z + (where.z * k) / n, ferry)) me.z += (where.z * k) / n; } }
    const warm = F.fires.some((f, i) => g.lit[i] && dist(f, me) < 2.3); if (!away) { if (warm) { this.oil = Math.min(FULL, this.oil + 45 * dt); if (now - (this.warmAt ?? 0) > 500) { this.warmAt = now; this.home = { x: me.x, z: me.z }; } } else this.oil = Math.max(0, this.oil - BURN * (this.covered ? 0.4 : 1) * dt); }
    // ---- braziers, souls, the gate
    if (!away) { F.fires.forEach((f, i) => { if (!g.lit[i] && this.oil > 0 && dist(f, me) < 1.75) { this.ask("light" + i, { type: "light", i }); } }); F.souls.forEach((s, i) => { if (g.souls[i] === -1 && dist(s, me) < 1) this.ask("free" + i, { type: "free", i }); }); if (F.at(me.x, me.z) === "X" || dist(F.gate, me) < 0.9) { if (isOpen(g)) this.ask("through", { type: "through" }); else if (now - this.newsAt > 2500) this.say(`The way is closed. Light ${NEED[F.n] - g.lit.filter(Boolean).length} more.`); } }
    // ---- leaves that fall
    const gust = F.gust(now), round = Math.floor(now / GUST.every); if (gust > 0.5 && !away && F.at(me.x, me.z) === "b" && this.cut !== round && now > this.safe) { this.cut = round; this.oil = Math.max(0, this.oil - 35); this.say("The leaves cut your light."); }
    // ---- shades
    const led = new Map(others.flatMap((o) => (o.v.h ? [[+o.v.h, { x: o.v.sx, z: o.v.sz, seat: o.i }]] : []))), shades = F.rounds.map((_, i) => { const p = F.shade(i, now); return led.has(i) ? { ...p, ...led.get(i), hunting: true } : { ...p, hunting: false }; });
    if (away) this.hunt = null; if (this.hunt && led.has(this.hunt.i) && led.get(this.hunt.i).seat < L.me) this.hunt = null;
    if (!this.hunt && !away && now > this.safe && !warm) shades.forEach((s, i) => { const d = dist(s, me); if (!this.hunt && !s.hunting && d < (this.light < 0.2 ? 1.3 : 1.9 + 2.1 * this.light) && F.sees(s, me)) { this.hunt = { i, x: s.x, z: s.z, yaw: s.yaw, seen: now, back: false, at: 0, way: null }; this.say("A shade has seen your light."); } });
    const h = this.hunt; if (h) {
      const d = dist(h, me); if (!h.back) { if (F.sees(h, me) && d < (this.light < 0.2 ? 1.6 : 7)) h.seen = now; if (now - h.seen > 1700 || warm || now < this.safe) { h.back = true; h.at = 0; } } const goal = h.back ? F.shade(h.i, now) : me;
      if (now - h.at > 250) { h.at = now; h.way = F.way(h, goal); } let to = goal; if (h.way && h.way.length > 2) { to = h.way[1]; if (dist(h, h.way[0]) > 0.5 && dist(h.way[0], h.way[1]) < dist(h, h.way[1])) to = h.way[0]; } else if (!h.way) { if (h.back || ferry) { this.hunt = null; } }
      if (this.hunt) { const v = h.back ? 2.2 : 2.35 + 0.12 * F.n, l = dist(h, to), m = Math.min(l, v * dt); if (l > 0.01) { h.yaw = Math.atan2(to.x - h.x, to.z - h.z); h.x += ((to.x - h.x) / l) * m; h.z += ((to.z - h.z) / l) * m; } shades[h.i] = { x: h.x, z: h.z, yaw: h.yaw, hunting: !h.back }; if (h.back && dist(h, goal) < 0.45) this.hunt = null; }
    }
    if (!away && now > this.safe && !warm && shades.some((s) => dist(s, me) < 0.72)) { this.safe = now + 4500; this.hunt = null; this.asked.caught = -1e9; this.ask("caught", { type: "caught" }); this.say("A shade took your light."); this.taken = now; Object.assign(me, this.home); this.trail = []; this.oil = Math.max(45, Math.min(this.oil, 60)); }
    // ---- who walks behind whom
    const line = (t, p) => { if (!t.length || Math.hypot(t[0].x - p.x, t[0].z - p.z) > 3) t.length = 0; if (!t.length || Math.hypot(t[0].x - p.x, t[0].z - p.z) > 0.12) t.unshift({ x: p.x, z: p.z }); if (t.length > 60) t.length = 60; return t; }, mine = line(this.trail, me), of = new Map([[L.me, mine]]); for (const o of others) { if (!this.trails.has(o.i)) this.trails.set(o.i, []); of.set(o.i, line(this.trails.get(o.i), o.v)); }
    const behind = {}, souls = F.souls.map((s, i) => { const who = g.souls[i]; if (who === -2) return { x: F.gate.x + (i - 1.5) * 0.45, z: F.gate.z + 0.35, free: true, home: true }; if (who === -1) return { ...s, free: false, home: false }; const t = of.get(who); behind[who] = (behind[who] ?? 0) + 1; const p = t?.[Math.min(t.length - 1, behind[who] * 6)]; return p ? { x: p.x, z: p.z, free: true, home: false } : { ...F.gate, free: true, home: false }; });
    if (!g.through.some(Boolean)) this.first = null; else this.first ??= now;
    L.put({ x: me.x, z: me.z, y: me.yaw, l: this.light, a: this.avatar ?? "", m: me.moving ? 1 : 0, f: String(F.n), h: this.hunt ? String(this.hunt.i) : "", sx: this.hunt?.x ?? 0, sz: this.hunt?.z ?? 0 });
    const people = others.map((o) => ({ x: o.v.x, z: o.v.z, yaw: o.v.y, lamp: o.v.l, moving: o.v.m > 0.5, me: false, seat: o.i, avatar: o.v.a })); if (!g.through[L.me]) people.unshift({ x: me.x, z: me.z, yaw: me.yaw, lamp: this.light, moving: me.moving, me: true });
    return { floor: F, me, open: isOpen(g), lit: g.lit, souls, shades, gust, ferry, people, warm, waiting: g.through[L.me] && !over, late: this.first !== null && now - this.first > 45000, blink: now < this.safe && this.taken && now - this.taken < 4500 };
  }
  /** Those who are through do not wait for ever. */
  goOn() { this.ask("on", { type: "on" }); }
}
