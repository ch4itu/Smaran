import type {FactionId, LegalMove, PawnState, Position3D} from './types';

/** Spacing in world units between adjacent 15x15 board tiles. */
export const TILE_SIZE = 0.84;

/** Converts a 15x15 board grid coordinate (col, row) to world [x, y, z] at tile top Y=0. */
export function gridToWorld(col: number, row: number, y = 0): Position3D {
  return [(col - 7) * TILE_SIZE, y, (row - 7) * TILE_SIZE];
}

/**
 * Standard 52-tile clockwise perimeter loop around the 15x15 Ludo cross.
 * Index 0 is Ruby's (Player, bottom-left) start square at (6, 13), travelling UP toward center.
 */
export const MAIN_TRACK_COORDS: readonly [number, number][] = [
  // Ruby arm (going up cols=6, rows 13 -> 9)
  [6, 13], // 0: Ruby Start (SAFE)
  [6, 12],
  [6, 11],
  [6, 10],
  [6, 9],
  // Left arm bottom row (going left cols 5 -> 0, row=8)
  [5, 8],
  [4, 8],
  [3, 8],
  [2, 8], // 8: Star Safe
  [1, 8],
  [0, 8],
  // Left edge turning up
  [0, 7], // 11: Emerald Home Gate
  [0, 6],
  // Left arm top row (going right cols 1 -> 5, row=6)
  [1, 6], // 13: Emerald Start (SAFE)
  [2, 6],
  [3, 6],
  [4, 6],
  [5, 6],
  // Top arm left column (going up col=6, rows 5 -> 0)
  [6, 5],
  [6, 4],
  [6, 3],
  [6, 2], // 21: Star Safe
  [6, 1],
  [6, 0],
  // Top edge turning right
  [7, 0], // 24: Sapphire Home Gate
  [8, 0],
  // Top arm right column (going down col=8, rows 1 -> 5)
  [8, 1], // 26: Sapphire Start (SAFE)
  [8, 2],
  [8, 3],
  [8, 4],
  [8, 5],
  // Right arm top row (going right cols 9 -> 14, row=6)
  [9, 6],
  [10, 6],
  [11, 6],
  [12, 6], // 34: Star Safe
  [13, 6],
  [14, 6],
  // Right edge turning down
  [14, 7], // 37: Amber Home Gate
  [14, 8],
  // Right arm bottom row (going left cols 13 -> 9, row=8)
  [13, 8], // 39: Amber Start (SAFE)
  [12, 8],
  [11, 8],
  [10, 8],
  [9, 8],
  // Bottom arm right column (going down col=8, rows 9 -> 14)
  [8, 9],
  [8, 10],
  [8, 11],
  [8, 12], // 47: Star Safe
  [8, 13],
  [8, 14],
  // Bottom edge turning left
  [7, 14], // 50: Ruby Home Gate
  [6, 14], // 51
];

/** Global start tile index on the 52-tile perimeter for each faction. */
export const FACTION_START_OFFSET: Record<FactionId, number> = {
  0: 0,
  1: 13,
  2: 26,
  3: 39,
};

/** All 8 safe track squares (4 colored starts + 4 brass star medallions). */
export const SAFE_TRACK_INDICES = new Set<number>([
  0, 8, 13, 21, 26, 34, 39, 47,
]);

/** The 4 non-start brass star safe squares. */
export const STAR_SAFE_INDICES = new Set<number>([8, 21, 34, 47]);

/** Colored home stretch coordinates (progress 51..55) for each faction. */
export const HOME_STRETCH_COORDS: Record<FactionId, readonly [number, number][]> = {
  0: [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
  ],
  1: [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
  ],
  2: [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
  ],
  3: [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
  ],
};

/** Exact grid centers (fractional col, row) for the 4 home yard pedestals of each faction. */
export const YARD_SLOTS: Record<FactionId, readonly [number, number][]> = {
  // Bottom-left 6x6 (cols 0..5, rows 9..14) -> center (2.5, 11.5)
  0: [
    [1.65, 10.65],
    [3.35, 10.65],
    [1.65, 12.35],
    [3.35, 12.35],
  ],
  // Top-left 6x6 (cols 0..5, rows 0..5) -> center (2.5, 2.5)
  1: [
    [1.65, 1.65],
    [3.35, 1.65],
    [1.65, 3.35],
    [3.35, 3.35],
  ],
  // Top-right 6x6 (cols 9..14, rows 0..5) -> center (11.5, 2.5)
  2: [
    [10.65, 1.65],
    [12.35, 1.65],
    [10.65, 3.35],
    [12.35, 3.35],
  ],
  // Bottom-right 6x6 (cols 9..14, rows 9..14) -> center (11.5, 11.5)
  3: [
    [10.65, 10.65],
    [12.35, 10.65],
    [10.65, 12.35],
    [12.35, 12.35],
  ],
};

/** Alcove resting positions inside each faction's triangle of the central 3x3 crown sanctuary. */
export const SANCTUARY_SLOTS: Record<FactionId, readonly [number, number][]> = {
  // Bottom triangle (Ruby)
  0: [
    [6.58, 7.92],
    [7.42, 7.92],
    [6.78, 7.52],
    [7.22, 7.52],
  ],
  // Left triangle (Emerald)
  1: [
    [6.08, 6.58],
    [6.08, 7.42],
    [6.48, 6.78],
    [6.48, 7.22],
  ],
  // Top triangle (Sapphire)
  2: [
    [6.58, 6.08],
    [7.42, 6.08],
    [6.78, 6.48],
    [7.22, 6.48],
  ],
  // Right triangle (Amber)
  3: [
    [7.92, 6.58],
    [7.92, 7.42],
    [7.52, 6.78],
    [7.52, 7.22],
  ],
};

/** Maps a pawn's progress (0..50) to its global 52-tile index, or null if not on perimeter. */
export function getGlobalTrackIndex(
  faction: FactionId,
  progress: number,
): number | null {
  if (progress < 0 || progress > 50) return null;
  return (FACTION_START_OFFSET[faction] + progress) % 52;
}

/** Returns base world position [x, 0, z] for a pawn at a given progress value. */
export function getBaseWorldPos(
  faction: FactionId,
  pawnIndex: number,
  progress: number,
): Position3D {
  if (progress < 0) {
    const [c, r] = YARD_SLOTS[faction][pawnIndex];
    return gridToWorld(c, r, 0);
  }
  if (progress <= 50) {
    const g = (FACTION_START_OFFSET[faction] + progress) % 52;
    const [c, r] = MAIN_TRACK_COORDS[g];
    return gridToWorld(c, r, 0);
  }
  if (progress <= 55) {
    const [c, r] = HOME_STRETCH_COORDS[faction][progress - 51];
    return gridToWorld(c, r, 0);
  }
  const [c, r] = SANCTUARY_SLOTS[faction][pawnIndex];
  return gridToWorld(c, r, 0);
}

/**
 * Creates a fresh set of 16 pawns (4 per faction), all starting in their home yards.
 */
export function createInitialPawns(): PawnState[] {
  const pawns: PawnState[] = [];
  for (let f = 0; f < 4; f++) {
    const faction = f as FactionId;
    for (let i = 0; i < 4; i++) {
      pawns.push({
        id: `p-${faction}-${i}`,
        faction,
        index: i,
        progress: -1,
      });
    }
  }
  return pawns;
}

/**
 * Computes stacking micro-offsets & scale so multiple pawns on the same tile
 * remain neatly separated and individually clickable.
 */
export function computePawnLayoutMap(
  pawns: PawnState[],
): Record<string, {pos: Position3D; scale: number}> {
  const groups = new Map<string, PawnState[]>();
  for (const p of pawns) {
    let key: string;
    if (p.progress < 0) {
      key = `yard-${p.faction}-${p.index}`;
    } else if (p.progress <= 50) {
      const g = (FACTION_START_OFFSET[p.faction] + p.progress) % 52;
      key = `track-${g}`;
    } else if (p.progress <= 55) {
      key = `home-${p.faction}-${p.progress}`;
    } else {
      key = `sanc-${p.faction}-${p.index}`;
    }
    const list = groups.get(key);
    if (list) list.push(p);
    else groups.set(key, [p]);
  }

  const out: Record<string, {pos: Position3D; scale: number}> = {};
  for (const list of groups.values()) {
    const count = list.length;
    for (let idx = 0; idx < count; idx++) {
      const p = list[idx];
      const base = getBaseWorldPos(p.faction, p.index, p.progress);
      if (count === 1) {
        out[p.id] = {pos: base, scale: p.progress === 56 ? 0.82 : 1};
      } else {
        const radius = count === 2 ? 0.17 : 0.21;
        const angle = (idx / count) * Math.PI * 2 + Math.PI / 4;
        out[p.id] = {
          pos: [
            base[0] + Math.cos(angle) * radius,
            base[1],
            base[2] + Math.sin(angle) * radius,
          ],
          scale: count === 2 ? 0.84 : 0.76,
        };
      }
    }
  }
  return out;
}

/** Computes all legal moves for `faction` given `diceValue`. */
export function getLegalMoves(
  pawns: PawnState[],
  faction: FactionId,
  diceValue: number,
): LegalMove[] {
  const moves: LegalMove[] = [];
  const factionPawns = pawns.filter((p) => p.faction === faction);

  for (const pawn of factionPawns) {
    if (pawn.progress === 56) continue;

    let toProgress = -1;
    let isDeploy = false;
    if (pawn.progress === -1) {
      if (diceValue !== 6) continue;
      toProgress = 0;
      isDeploy = true;
    } else {
      toProgress = pawn.progress + diceValue;
      if (toProgress > 56) continue;
    }

    const pathPoints: Position3D[] = [];
    if (isDeploy) {
      pathPoints.push(getBaseWorldPos(faction, pawn.index, 0));
    } else {
      for (let step = pawn.progress + 1; step <= toProgress; step++) {
        pathPoints.push(getBaseWorldPos(faction, pawn.index, step));
      }
    }

    const destinationPos = pathPoints[pathPoints.length - 1];
    const isFinish = toProgress === 56;
    const destGlobal = getGlobalTrackIndex(faction, toProgress);
    const isSafeLanding =
      isFinish ||
      toProgress > 50 ||
      (destGlobal !== null && SAFE_TRACK_INDICES.has(destGlobal));

    const capturedPawnIds: string[] = [];
    if (destGlobal !== null && !SAFE_TRACK_INDICES.has(destGlobal)) {
      for (const other of pawns) {
        if (other.faction === faction) continue;
        const otherGlobal = getGlobalTrackIndex(other.faction, other.progress);
        if (otherGlobal === destGlobal) {
          capturedPawnIds.push(other.id);
        }
      }
    }

    moves.push({
      pawnId: pawn.id,
      pawnIndex: pawn.index,
      fromProgress: pawn.progress,
      toProgress,
      isDeploy,
      isFinish,
      isSafeLanding,
      capturedPawnIds,
      pathPoints,
      destinationPos,
    });
  }

  return moves;
}

/** Evaluates how threatened a global track square is by rival pawns 1..6 tiles behind it. */
function computeSquareThreat(
  pawns: PawnState[],
  faction: FactionId,
  globalIdx: number,
): number {
  if (SAFE_TRACK_INDICES.has(globalIdx)) return 0;
  let threat = 0;
  for (const other of pawns) {
    if (other.faction === faction) continue;
    if (other.progress < 0 || other.progress > 50) continue;
    const otherGlobal = getGlobalTrackIndex(other.faction, other.progress);
    if (otherGlobal === null) continue;
    const dist = (globalIdx - otherGlobal + 52) % 52;
    if (dist >= 1 && dist <= 6 && other.progress + dist <= 50) {
      threat += 1;
    }
  }
  return threat;
}

/**
 * Heuristic AI move selection tailored to each rival's personality,
 * championship level sharpness, and optional Assist softening.
 */
export function chooseAiMove(
  pawns: PawnState[],
  faction: FactionId,
  moves: LegalMove[],
  aiSmartness: number,
  assistSoften: boolean,
): LegalMove {
  if (moves.length === 1) return moves[0];

  const effectiveSmartness = assistSoften
    ? Math.max(0.35, aiSmartness - 0.3)
    : aiSmartness;

  // Personality weights: 1=Emerald Guardian, 2=Sapphire Hunter, 3=Amber Sprinter
  const captureWeight = faction === 2 ? 150 : faction === 1 ? 95 : 115;
  const safeWeight = faction === 1 ? 65 : 38;
  const progressWeight = faction === 3 ? 2.1 : 1.25;
  const deployWeight = faction === 1 ? 70 : 62;

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    let score = 0;

    if (move.isFinish) score += 165;
    if (move.capturedPawnIds.length > 0) {
      score += captureWeight * move.capturedPawnIds.length;
      // Bonus for capturing human player on higher levels
      const hitsHuman = move.capturedPawnIds.some((id) => id.startsWith('p-0-'));
      if (hitsHuman && !assistSoften) score += 18;
    }
    if (move.isDeploy) score += deployWeight;
    if (move.toProgress > 50 && move.fromProgress <= 50) {
      // Entering protected home column
      score += 85;
    }

    const fromGlobal = getGlobalTrackIndex(faction, move.fromProgress);
    const toGlobal = getGlobalTrackIndex(faction, move.toProgress);

    // Threat analysis: escaping danger vs stepping into danger
    if (fromGlobal !== null) {
      const oldThreat = computeSquareThreat(pawns, faction, fromGlobal);
      score += oldThreat * 26;
      // Slight reluctance to leave a safe star if destination is exposed
      if (SAFE_TRACK_INDICES.has(fromGlobal) && !move.isSafeLanding) {
        score -= faction === 1 ? 30 : 12;
      }
    }

    if (toGlobal !== null) {
      if (SAFE_TRACK_INDICES.has(toGlobal)) {
        score += safeWeight;
      } else {
        const newThreat = computeSquareThreat(pawns, faction, toGlobal);
        score -= newThreat * (faction === 1 ? 36 : 22);
      }
    }

    // Advance lead pawns
    score += Math.max(0, move.toProgress) * progressWeight;

    // Noise inversely proportional to AI smartness
    const noise = (1 - effectiveSmartness) * 90 * (Math.random() - 0.5);
    const total = score + noise;

    if (total > bestScore) {
      bestScore = total;
      bestMove = move;
    }
  }

  return bestMove;
}
