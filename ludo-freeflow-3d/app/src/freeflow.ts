// Ludo Freeflow's rules, played against three bots on this device (the online match runs the same rules in the
// program on MagicBlock). No turns: every player has their own die and rolls whenever it is free.
//   A token walks 51 squares (0-50: from its start square round to its column entrance), then its colour's column
//   (51-55), then home (56). -1 is the base.
//   A 6 brings a token out and gives another roll; three 6s in a row forfeit the third. A capture also gives another
//   roll. Two tokens of one colour on a square block it for everyone else, except on stars and start squares.
//   Exact roll to finish. First to bring all four home wins.

export const LANE = 51, HOME = 56;
export const STARTS = [0, 13, 26, 39];
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export interface MoveResult { p: number; i: number; from: number; to: number; captured: [number, number][]; home: boolean; win: boolean }
export type EngineEvent =
  | {kind: 'roll'; p: number; d: number; moves: number[]}
  | {kind: 'move'; m: MoveResult}
  | {kind: 'forfeit'; p: number}
  | {kind: 'pass'; p: number; d: number};

export function fairDie(): number {
  const a = new Uint32Array(1), max = 4294967296 - (4294967296 % 6);
  do crypto.getRandomValues(a); while (a[0] >= max);
  return (a[0] % 6) + 1;
}

/** the tokens of seat p that can move d squares, on any board (the online board uses this too) */
export function legalOn(pieces: number[][], p: number, d: number): number[] {
  const block = (q: number, r: number) => pieces[q].filter(v => v >= 0 && v < LANE && (STARTS[q] + v) % 52 === r).length;
  const out: number[] = [];
  pieces[p].forEach((v, i) => {
    if (v === -1) { if (d === 6) out.push(i); return; }
    if (v >= HOME || v + d > HOME) return;
    for (let step = 1; step <= d; step++) {
      const n = v + step;
      if (n >= LANE) break;
      const r = (STARTS[p] + n) % 52;
      if (SAFE.has(r)) continue;
      for (let q = 0; q < 4; q++) if (q !== p && block(q, r) >= 2) return;
    }
    out.push(i);
  });
  return out;
}

export class Freeflow {
  pieces: number[][] = [];
  waiting: (number | null)[] = [];
  bonus: boolean[] = [];
  sixes: number[] = [];
  rolls: (number | null)[] = [];
  captures: number[] = [];
  over = false;
  winner: number | null = null;
  constructor(public listener: (e: EngineEvent) => void = () => {}) { this.reset(); }

  reset() {
    this.pieces = [0, 1, 2, 3].map(() => [-1, -1, -1, -1]);
    this.waiting = [null, null, null, null];
    this.bonus = [false, false, false, false];
    this.sixes = [0, 0, 0, 0];
    this.rolls = [null, null, null, null];
    this.captures = [0, 0, 0, 0];
    this.over = false; this.winner = null;
  }

  private blockCount(p: number, r: number) {
    return this.pieces[p].filter(v => v >= 0 && v < LANE && (STARTS[p] + v) % 52 === r).length;
  }

  legal(p: number, d: number): number[] { return legalOn(this.pieces, p, d); }

  /** roll seat p's die (the value can be given, as the 3D die and tests do) */
  roll(p: number, d = fairDie()): number | null {
    if (this.over || this.waiting[p] !== null) return null;
    this.rolls[p] = d;
    if (d === 6) {
      this.sixes[p]++;
      if (this.sixes[p] >= 3) { this.sixes[p] = 0; this.bonus[p] = false; this.listener({kind: 'forfeit', p}); return d; }
    } else this.sixes[p] = 0;
    this.bonus[p] = false;
    const moves = this.legal(p, d);
    if (!moves.length) { if (d === 6) this.bonus[p] = true; this.listener({kind: 'pass', p, d}); return d; }
    this.waiting[p] = d;
    this.listener({kind: 'roll', p, d, moves});
    return d;
  }

  /** a die whose value can no longer move (a block appeared): give it up and roll again */
  pass(p: number) { if (this.waiting[p] !== null && !this.legal(p, this.waiting[p]!).length) { this.waiting[p] = null; } }

  move(p: number, i: number): MoveResult | null {
    const d = this.waiting[p];
    if (d === null || !this.legal(p, d).includes(i)) return null;
    const from = this.pieces[p][i], to = from < 0 ? 0 : from + d;
    this.pieces[p][i] = to;
    this.waiting[p] = null;
    const captured: [number, number][] = [];
    if (to < LANE) {
      const r = (STARTS[p] + to) % 52;
      if (!SAFE.has(r)) for (let q = 0; q < 4; q++) if (q !== p && this.blockCount(q, r) < 2)
        for (let j = 0; j < 4; j++) { const v = this.pieces[q][j]; if (v >= 0 && v < LANE && (STARTS[q] + v) % 52 === r) { this.pieces[q][j] = -1; captured.push([q, j]); } }
    }
    this.captures[p] += captured.length;
    const win = this.pieces[p].every(v => v === HOME);
    if (win) { this.over = true; this.winner = p; }
    this.bonus[p] = !win && (d === 6 || captured.length > 0);
    const m: MoveResult = {p, i, from, to, captured, home: to === HOME, win};
    this.listener({kind: 'move', m});
    return m;
  }

  /** a bot's pick: finish a token, then capture, then bring one out, then the furthest along */
  botPick(p: number, d: number): number {
    const score = (i: number) => {
      const v = this.pieces[p][i], n = v < 0 ? 0 : v + d;
      let s = n === HOME ? 100 : 0;
      if (v < 0) s += 22;
      if (n < LANE) { const r = (STARTS[p] + n) % 52; if (!SAFE.has(r)) for (let q = 0; q < 4; q++) if (q !== p && this.blockCount(q, r) === 1) s += 45; }
      return s + n * 0.1;
    };
    return this.legal(p, d).sort((a, b) => score(b) - score(a))[0];
  }

  /** every bot whose die is free rolls, and moves at once if it can */
  botsStep(bots: number[]) {
    for (const p of bots) {
      if (this.over) return;
      const d = this.roll(p);
      if (d !== null && this.waiting[p] !== null) this.move(p, this.botPick(p, d));
    }
  }
}
