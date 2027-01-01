/**
 * The three floors of Naraka. narakaMap(floor, seed) makes a map, the same on every device. South is where people arrive, north is where it goes on.
 *   #  not to be walked on: pillar wall (floor 0), sword tree (floor 1), rock (floor 2)      .  ground      o  a brazier that can be lit
 *   S  stairs people come down by      X  the way on      b  sword leaves fall here when the wind comes      w  river      f  where the ferry goes      j  landing stage
 * souls and shades are places on the ground: [column, row].
 */
const WIDE = 19, HIGH = 25;
export const FLOORS = ["Tamisra", "Asipatravana", "Vaitarani"];
export function narakaMap(floor, seed) {
  let s = (Math.imul(seed + 1, 2654435761) ^ Math.imul(floor + 7, 40503)) >>> 0;
  const rnd = (n) => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
  const mix = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = rnd(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }, mid = (WIDE - 1) / 2, NEXT = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const g = Array.from({ length: HIGH }, () => Array(WIDE).fill("#")), at = (c, r) => g[r]?.[c] ?? "#", put = (c, r, t) => { if (c > 0 && r > 0 && c < WIDE - 1 && r < HIGH - 1) g[r][c] = t; }, room = (c, r, w, h, t = ".") => { for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) put(x, y, t); };
  if (floor === 0) { // halls and passages, with more than one way round
    const c0 = mid % 2 ? mid : mid - 1, stack = [[c0, HIGH - 2]]; g[HIGH - 2][c0] = ".";
    while (stack.length) { const [c, r] = stack.at(-1), d = mix([...NEXT]).find(([x, y]) => { const C = c + 2 * x, R = r + 2 * y; return C > 0 && R > 0 && C < WIDE - 1 && R < HIGH - 1 && g[R][C] === "#"; }); if (!d) { stack.pop(); continue; } put(c + d[0], r + d[1], "."); put(c + 2 * d[0], r + 2 * d[1], "."); stack.push([c + 2 * d[0], r + 2 * d[1]]); }
    for (let i = 0; i < 46; i++) { const c = 1 + rnd(WIDE - 2), r = 1 + rnd(HIGH - 2); if (at(c, r) === "#" && ((at(c - 1, r) !== "#" && at(c + 1, r) !== "#") || (at(c, r - 1) !== "#" && at(c, r + 1) !== "#"))) put(c, r, "."); }
    for (const [c, r] of [[2, 4], [12, 5], [3, 12], [11, 14]]) room(c + rnd(3), r + rnd(3), 4, 3);
  } else if (floor === 1) { // open ground with trees, and three belts where the leaves fall
    room(1, 1, WIDE - 2, HIGH - 2); for (let i = 0; i < 74; i++) put(1 + rnd(WIDE - 2), 1 + rnd(HIGH - 2), "#"); for (const r of [5, 11, 17]) for (let y = r; y < r + 2; y++) for (let c = 1; c < WIDE - 1; c++) if (rnd(9)) put(c, y, "b");
  } else { // a river with two islands, and a ferry
    room(1, 1, WIDE - 2, HIGH - 2); for (let r = 6; r < 19; r++) for (let c = 1; c < WIDE - 1; c++) put(c, r, "w"); for (let i = 0; i < 26; i++) { const r = rnd(2) ? 1 + rnd(5) : 19 + rnd(4); put(1 + rnd(WIDE - 2), r, "#"); } room(2, 10 + rnd(2), 4, 4); room(13, 9 + rnd(3), 4, 4);
  }
  room(mid - 2, HIGH - 4, 5, 3); room(mid - 1, 1, 3, 3);
  if (floor === 2) { for (let r = 6; r < 19; r++) put(mid, r, "f"); for (let c = 6; c < 13; c++) if (c !== mid) { put(c, 12, "f"); } put(mid, 19, "j"); put(mid, 5, "j"); put(5, 12, "j"); put(13, 12, "j"); room(mid - 1, 19, 3, 1, "."); put(mid, 19, "j"); }
  put(mid, HIGH - 2, "S"); put(mid, 1, "X");
  const key = (c, r) => r * WIDE + c, ground = (c, r) => ".bjSXf".includes(at(c, r)), reach = (c, r) => { const seen = new Map([[key(c, r), 0]]), q = [[c, r]]; for (let i = 0; i < q.length; i++) for (const [x, y] of NEXT) { const C = q[i][0] + x, R = q[i][1] + y; if (ground(C, R) && !seen.has(key(C, R))) { seen.set(key(C, R), seen.get(key(...q[i])) + 1); q.push([C, R]); } } return seen; };
  let far = reach(mid, HIGH - 2); for (let r = HIGH - 3; !far.has(key(mid, 1)) && r > 1; r--) { if (!ground(mid, r)) put(mid, r, "."); far = reach(mid, HIGH - 2); } // always a way through
  for (let r = 1; r < HIGH - 1; r++) for (let c = 1; c < WIDE - 1; c++) if (ground(c, r) && !far.has(key(c, r))) g[r][c] = "#";
  const open = (l, want, gap) => { const out = []; for (const p of l) if (out.length < want && out.every((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) >= gap)) out.push(p); return out; }, cells = mix([...Array(WIDE * HIGH).keys()].map((i) => [i % WIDE, Math.floor(i / WIDE)]).filter(([c, r]) => at(c, r) === "." && far.get(key(c, r)) > 7 && Math.abs(c - mid) + Math.abs(r - 1) > 3));
  const ends = [...cells].sort((a, b) => NEXT.filter(([x, y]) => ground(a[0] + x, a[1] + y)).length - NEXT.filter(([x, y]) => ground(b[0] + x, b[1] + y)).length), souls = open(ends, 4, 6), rest = cells.filter((p) => souls.every((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) > 2));
  for (const [i, [c, r]] of open(rest, 80, 1).entries()) { if (g.flat().filter((t) => t === "o").length >= 5) break; if (g.some((l, y) => l.some((t, x) => t === "o" && Math.abs(x - c) + Math.abs(y - r) < (i < 40 ? 6 : 2)))) continue; g[r][c] = "o"; const again = reach(mid, HIGH - 2); const cut = [...far.keys()].some((k) => k !== key(c, r) && !again.has(k)); if (cut) g[r][c] = "."; else far = again; }
  const shades = open(rest.filter(([c, r]) => at(c, r) === "." && far.get(key(c, r)) > 12), 3, 7);
  return { floor, rows: g.map((r) => r.join("")), souls, shades };
}
export { WIDE, HIGH };
