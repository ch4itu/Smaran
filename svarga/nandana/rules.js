/**
 * A trip into Naraka, as rules: one to four people with lamps, three floors, four trapped souls on each. Nobody fights and nobody
 * wins against the others. What is signed: which brazier burns, whom a soul follows, when a shade took somebody's light, who went on.
 * Where people stand is not signed. So somebody with a changed page can lie about their own steps; they cheat only their own party.
 */
import { FLOORS } from "./maps.js";
const oops = (m) => { throw new Error(m); };
export const NEED = [4, 3, 3], SOULS = 4, FIRES = 5, ALL = FLOORS.length * SOULS;
const fresh = (g) => { g.lit = Array(FIRES).fill(false); g.souls = Array(SOULS).fill(-1); g.through = g.gone.map(() => false); }; // a soul: -1 trapped, -2 safe, or the seat it follows
const next = (g) => { g.floor++; if (g.floor === FLOORS.length) { g.floor--; g.done = "light"; } else fresh(g); };
const ready = (g) => g.through.some(Boolean) && g.through.every((t, i) => t || g.gone[i]);
export const isOpen = (g) => g.lit.filter(Boolean).length >= NEED[g.floor];
export const trip = {
  name: "naraka", version: "1", seats: [2, 4], live: true, wait: 20000, turns: ["y"],
  setup(n) { const g = { seed: null, floor: 0, saved: 0, wicks: 3 + n, gone: Array(n).fill(false), done: null }; fresh(g); return g; },
  act(g, seat, a) {
    if (g.done || g.gone[seat]) oops("The trip is over");
    if (a.type === "begin") { if (g.seed !== null) oops("It has begun"); if (!Number.isSafeInteger(a.seed) || a.seed < 0 || a.seed >= 2 ** 31) oops("No such place"); g.seed = a.seed; return; }
    if (g.seed === null || a.floor !== g.floor) oops("That floor is behind you");
    const i = (n) => (Number.isSafeInteger(a.i) && a.i >= 0 && a.i < n ? a.i : oops("There is nothing"));
    if (a.type === "on") { if (!g.through.some(Boolean)) oops("Somebody has to go first"); next(g); return; }
    if (g.through[seat]) oops("You have gone on already");
    if (a.type === "light") { if (g.lit[i(FIRES)]) oops("It burns already"); g.lit[a.i] = true; }
    else if (a.type === "free") { if (g.souls[i(SOULS)] !== -1) oops("It is not trapped any more"); g.souls[a.i] = seat; }
    else if (a.type === "caught") { g.wicks--; g.souls = g.souls.map((s) => (s === seat ? -1 : s)); if (g.wicks <= 0) g.done = "dark"; }
    else if (a.type === "through") { if (!isOpen(g)) oops("The way is still closed"); g.through[seat] = true; g.souls = g.souls.map((s) => (s === seat ? (g.saved++, -2) : s)); if (ready(g)) next(g); }
    else oops("What?");
  },
  leave(g, seat) { g.gone[seat] = true; g.souls = g.souls.map((s) => (s === seat ? -1 : s)); if (!g.done && ready(g)) next(g); },
  result: (g) => (g.done === "light" ? { win: g.gone.flatMap((x, i) => (x ? [] : [i])) } : g.done ? { draw: true } : null),
};
