// The won weapons in a solo match (the page's own copy of the game). Online, the Yantram program fires them
// (programs/yantram, fire_primary and emp); the numbers here are the same.
//   scatter       7 pellets in a cone, 3.3° apart, gone after 0.55 s (about 35 m)
//   flamethrower  a short stream of fire that splashes 2 m, gone after 0.55 s (about 18 m)
//   tesla         a bolt at the locked foe, then arcs from foe to foe (the nearest not yet struck, within 14 m),
//                 up to 3 more, each keeping 70% of the damage
//   emp           28 m blast around the mech (shields take 85% more) that wipes out foes' shots inside it
// build.py calls these from the game's own trigger code and passes what they need.

const SCATTER_PELLETS = 7;
const SCATTER_STEP = (600 / 65536) * Math.PI * 2;
const SHORT_LIFE = 0.55;
const TESLA_JUMPS = 3;
const TESLA_REACH = 14;
const TESLA_KEEP = 0.7;
const EMP_RADIUS = 28;
const EMP_DAMAGE = 30;
const EMP_SHIELD = 1.85;

type Foe = {key: string; x: number; y: number; z: number};
export type FireCtx = {
  Wr: (s: any) => void;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  na: Foe | null;
  p: any;
  se: any[];
  G: any[];
  ge: any[];
};

// the same foes the game's lock-on looks at (its own target list, built the same way)
function foes(c: FireCtx): Foe[] {
  const out: Foe[] = [];
  if (c.p.rAlive) out.push({key: 'rival', x: c.p.rx, y: 2.2, z: c.p.rz});
  for (const b of c.se || []) if (b.alive) out.push({key: b.id, x: b.x, y: b.y + 2.2, z: b.z});
  for (const u of c.G || []) if (u.alive && u.faction !== 'blue') out.push({key: u.id, x: u.x, y: u.kind === 'tank' ? u.y + 1 : u.y + 0.4, z: u.z});
  for (const s of c.ge || []) if (s.faction !== 'blue' && s.faction !== 'neutral' && s.shield > 0) out.push({key: s.id, x: s.x, y: 2.2, z: s.z});
  return out;
}

const SPEC: Record<string, {damage: number; shield: number; speed: number; color: string; size: number}> = {
  scatter: {damage: 9, shield: 1.15, speed: 64, color: '#f2c14e', size: 0.24},
  flamethrower: {damage: 7, shield: 1.35, speed: 32, color: '#ff6a1a', size: 0.44},
  tesla: {damage: 25, shield: 1.85, speed: 120, color: '#7fe8ff', size: 0.26},
};

/** Fires one pull of a won primary. Returns false for the standard guns (the game fires those itself). */
export function fire(kind: string, c: FireCtx): boolean {
  const w = SPEC[kind];
  if (!w) return false;
  const shot = (x: number, y: number, z: number, dx: number, dy: number, dz: number, extra: any = {}) =>
    c.Wr({faction: 'blue', x, y, z, vx: dx * w.speed, vy: dy * w.speed, vz: dz * w.speed, damage: w.damage, shieldMult: w.shield, splash: 0, hitKind: 'light', color: w.color, size: w.size, ...extra});
  if (kind === 'scatter') {
    const yaw = Math.atan2(c.dx, c.dz);
    const flat = Math.hypot(c.dx, c.dz) || 1;
    for (let k = 0; k < SCATTER_PELLETS; k++) {
      const a = yaw + (k - (SCATTER_PELLETS - 1) / 2) * SCATTER_STEP;
      shot(c.x, c.y, c.z, Math.sin(a) * flat, c.dy, Math.cos(a) * flat, {life: SHORT_LIFE});
    }
    return true;
  }
  if (kind === 'flamethrower') {
    shot(c.x, c.y, c.z, c.dx, c.dy, c.dz, {life: SHORT_LIFE, splash: 2});
    return true;
  }
  // tesla
  shot(c.x, c.y, c.z, c.dx, c.dy, c.dz, {life: c.na ? 1.2 : 2.2});
  if (!c.na) return true;
  const all = foes(c);
  const struck = new Set([c.na.key]);
  let from: Foe = c.na;
  let damage = w.damage;
  for (let j = 0; j < TESLA_JUMPS; j++) {
    let best: Foe | null = null;
    let bd = TESLA_REACH;
    for (const f of all) {
      if (struck.has(f.key)) continue;
      const d = Math.hypot(f.x - from.x, f.z - from.z);
      if (d <= bd) {
        bd = d;
        best = f;
      }
    }
    if (!best) break;
    damage *= TESLA_KEEP;
    const dx = best.x - from.x, dy = best.y - from.y, dz = best.z - from.z;
    const l = Math.hypot(dx, dy, dz) || 1, lf = Math.hypot(dx, dz) || 1;
    // leave the struck foe so the arc does not hit it again
    shot(from.x + (dx / lf) * 3, from.y, from.z + (dz / lf) * 3, dx / l, dy / l, dz / l, {life: 0.6, damage});
    struck.add(best.key);
    from = best;
  }
  return true;
}

export type EmpCtx = {x: number; z: number; De: (...a: any[]) => void; ia: (...a: any[]) => void; Ze: any[]};
/** The EMP nova: the game's own blast damage around the mech, its shockwave, and foes' shots inside it wiped out. */
export function emp(c: EmpCtx) {
  c.De('blue', c.x, 1, c.z, EMP_RADIUS, EMP_DAMAGE, EMP_SHIELD);
  c.ia(c.x, 1, c.z, EMP_RADIUS, '#7fe8ff');
  for (const s of c.Ze || []) if (s.active && s.faction !== 'blue' && Math.hypot(s.x - c.x, s.z - c.z) <= EMP_RADIUS) s.active = false;
}

/** The computer's mechs keep to the standard weapons (they play with the standard numbers). */
export function forBot(lo: any) {
  if (!lo) return lo;
  const std = ['gatling', 'plasma', 'concussion'];
  return {...lo, primary: std.includes(lo.primary) ? lo.primary : 'gatling', special: ['laser', 'mines', 'drone'].includes(lo.special) ? lo.special : 'laser'};
}
