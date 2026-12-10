// The won weapons in a solo match (the page's own copy of the game). Online, the Yantram program fires them
// (programs/yantram, fire_primary, the heavy shots, emp and orbital); the numbers here are the same.
//   scatter       7 pellets in a cone, 3.3° apart, gone after 0.55 s (about 35 m)
//   flamethrower  a short stream of fire that splashes 2 m, gone after 0.55 s (about 18 m)
//   tesla         a bolt at the locked foe, then arcs from foe to foe (the nearest not yet struck, within 14 m),
//                 up to 3 more, each keeping 70% of the damage
//   emp           28 m blast around the mech (shields take 85% more) that wipes out foes' shots inside it
//   cluster       a lobbed shell that bursts at the top of its arc into 7 bomblets
//   swarm         8 small homing missiles in a fan, climbing first
//   volt_orb      a slow orb that zaps up to 2 foes within 16 m every 0.2 s, then bursts
//   orbital       a beam on the locked foe (or 26 m ahead), then two aftershocks 0.38 s and 0.76 s later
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
  return {...lo, primary: std.includes(lo.primary) ? lo.primary : 'gatling', heavy: ['missiles', 'rockets', 'mortar'].includes(lo.heavy) ? lo.heavy : 'missiles',
    special: ['laser', 'mines', 'drone'].includes(lo.special) ? lo.special : 'laser'};
}

// ---------------------------------------------------------------- the won heavy weapons and the orbital strike
export type HeavyCtx = {Wr: (s: any) => void; p: any; na: any};
const fwdOf = (yaw: number) => [-Math.sin(yaw), -Math.cos(yaw)];
/** Fires one pull of a won heavy weapon. Returns false for the standard ones (the game fires those itself). */
export function heavy(kind: string, c: HeavyCtx): boolean {
  const p = c.p, yaw = p.pTorsoYaw, [fx, fz] = fwdOf(yaw), y = p.py + (p.pMode === 'hover' ? 1.4 : 2.6);
  const x = p.px + fx * 1.8, z = p.pz + fz * 1.8;
  if (kind === 'cluster') {
    c.Wr({faction: 'blue', x, y, z, vx: fx * 32, vy: 14.5, vz: fz * 32, damage: 32, shieldMult: 1.3, splash: 4.8, life: 2.8, arc: true, hitKind: 'heavy', color: '#fb7185', size: 0.62, yt: 'cluster'});
    return true;
  }
  if (kind === 'swarm') {
    for (let m = 0; m < 8; m++) {
      const a = yaw + ((2 * m - 7) / 7) * 0.62, side = m % 2 === 0 ? -1.6 : 1.6;
      c.Wr({faction: 'blue', x: p.px - Math.sin(a) * 1.4 + Math.cos(yaw) * side, y: p.py + (p.pMode === 'hover' ? 1.7 : 3.1), z: p.pz - Math.cos(a) * 1.4 - Math.sin(yaw) * side,
        vx: -Math.sin(a) * 36, vy: 11.5 + (m % 3) * 3.5, vz: -Math.cos(a) * 36, damage: 16, shieldMult: 1.25, splash: 3.2, life: 3.4, homing: true, hitKind: 'heavy', color: '#38bdf8', size: 0.3});
    }
    return true;
  }
  if (kind === 'volt_orb') {
    let dx = fx, dy = 0, dz = fz;
    if (c.na) { const ax = c.na.x - x, ay = c.na.y - y, az = c.na.z - z, l = Math.hypot(ax, ay, az) || 1; dx = ax / l; dy = ay / l; dz = az / l; }
    c.Wr({faction: 'blue', x, y, z, vx: dx * 22, vy: dy * 22, vz: dz * 22, damage: 48, shieldMult: 1.75, splash: 6.2, life: 4.2, hitKind: 'heavy', color: '#67e8f9', size: 1.05, yt: 'volt'});
    return true;
  }
  return false;
}
export type TickCtx = {Wr: (s: any) => void; De: (...a: any[]) => void; Ri: (...a: any[]) => void; p: any; G: any[]};
/** Each frame for a shot of ours: the cluster shell bursts at the top of its arc (true: the shell is gone), the orb zaps. */
export function tick(E: any, N: number, c: TickCtx): boolean {
  if (E.yt === 'cluster' && E.vy < -1.5 && E.y > 4) {
    E.active = false;
    c.Ri(E.x, E.y, E.z, 1.6, '#fb7185');
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2, out = 10 + (k % 3) * 1.5;
      c.Wr({faction: E.faction, x: E.x, y: E.y, z: E.z, vx: E.vx * 0.4 + Math.cos(a) * out, vy: 2.5 + (k % 2) * 1.5, vz: E.vz * 0.4 + Math.sin(a) * out,
        damage: 28, shieldMult: 1.25, splash: 4.8, life: 2, arc: true, hitKind: 'heavy', color: k % 2 ? '#facc15' : '#ff922b', size: 0.4});
    }
    return true;
  }
  if (E.yt === 'volt') {
    E.ytT -= N;
    if (E.ytT <= 0) {
      E.ytT = 0.2;
      const near: {x: number; y: number; z: number; d: number}[] = [];
      if (E.faction === 'blue' && c.p.rAlive) near.push({x: c.p.rx, y: 2.2, z: c.p.rz, d: Math.hypot(c.p.rx - E.x, c.p.rz - E.z)});
      for (const u of c.G || []) if (u.alive && u.faction !== E.faction) near.push({x: u.x, y: u.kind === 'tank' ? u.y + 1 : u.y + 0.4, z: u.z, d: Math.hypot(u.x - E.x, u.z - E.z)});
      near.filter((f) => f.d < 16).sort((a, b) => a.d - b.d).slice(0, 2).forEach((f) => {
        c.De(E.faction, f.x, f.y, f.z, 2.4, 14, 1.75, {hitKind: 'laser'});
        c.Ri(f.x, f.y, f.z, 0.7, '#38f8ff');
      });
    }
  }
  return false;
}
/** When a shot of ours runs out of time: the orb bursts, an orbital aftershock goes off. */
export function expire(E: any, c: {De: (...a: any[]) => void; Ri: (...a: any[]) => void}) {
  if (E.yt === 'volt') {
    c.De(E.faction, E.x, Math.max(0.8, E.y), E.z, E.splash, E.damage, E.shieldMult, {hitKind: 'heavy'});
    c.Ri(E.x, Math.max(0.8, E.y), E.z, 2.2, '#38f8ff');
  } else if (E.yt === 'blast') {
    c.De(E.faction, E.x, 2, E.z, 12.5, 58, 1.4, {hitKind: 'heavy'});
    c.Ri(E.x, 2, E.z, 2.8, '#e879f9');
  }
}
export type OrbitalCtx = {x: number; z: number; yaw: number; na: any; Wr: (s: any) => void; De: (...a: any[]) => void; ia: (...a: any[]) => void; Ri: (...a: any[]) => void};
/** The orbital strike: a beam on the locked foe (or 26 m ahead), then two aftershocks (still shots high above, see expire). */
export function orbital(c: OrbitalCtx) {
  const [fx, fz] = fwdOf(c.yaw);
  const sx = c.na ? c.na.x : c.x + fx * 26, sz = c.na ? c.na.z : c.z + fz * 26;
  c.De('blue', sx, 2.2, sz, 13.5, 95, 1.8, {hitKind: 'heavy'});
  c.ia(sx, 0.35, sz, 18, '#e879f9');
  c.Ri(sx, 2.5, sz, 3, '#e879f9');
  for (const [t, ox, oz] of [[0.38, 2, -1.5], [0.76, -1.5, 2]])
    c.Wr({faction: 'blue', x: sx + ox, y: 80, z: sz + oz, vx: 0, vy: 0, vz: 0, damage: 0, life: t, color: '#e879f9', size: 0.01, yt: 'blast'});
}
