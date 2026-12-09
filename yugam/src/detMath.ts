// Deterministic maths for the match simulation.
//
// Math.sin, Math.cos, Math.atan2, Math.exp and Math.hypot are allowed to differ
// in the last bit between browsers (Chrome, Safari, Firefox). In a shared match
// every player's browser runs the same simulation, so one different bit slowly
// becomes a different battle. These versions use only + - * / and Math.sqrt,
// which give the same answer everywhere. They follow the fdlibm algorithms, so
// they are as accurate as the built-in ones for the angles the game uses.
//
// Simulation files shadow Math with DMath: `const Math = DMath;`.

const PIO2_1 = 1.57079632673412561417e00;
const PIO2_1T = 6.07710050650619224932e-11;
const PIO2_2 = 6.07710050630396597660e-11;
const PIO2_2T = 2.02226624879595063154e-21;
const INV_PIO2 = 6.36619772367581382433e-01;

const S1 = -1.66666666666666324348e-1;
const S2 = 8.33333333332248946124e-3;
const S3 = -1.98412698298579493134e-4;
const S4 = 2.75573137070700676789e-6;
const S5 = -2.50507602534068634195e-8;
const S6 = 1.58969099521155010221e-10;

const C1 = 4.16666666666666019037e-2;
const C2 = -1.38888888888741095749e-3;
const C3 = 2.48015872894767294178e-5;
const C4 = -2.75573143513906633035e-7;
const C5 = 2.08757232129817482790e-9;
const C6 = -1.13596475577881948265e-11;

function kSin(x: number, y: number): number {
  const z = x * x;
  const v = z * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  return x - (z * (0.5 * y - v * r) - y - v * S1);
}

function kCos(x: number, y: number): number {
  const z = x * x;
  const r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  const hz = 0.5 * z;
  const w = 1 - hz;
  return w + (((1 - w) - hz) + (z * r - x * y));
}

// Reduce x to y0 + y1 in [-pi/4, pi/4] and return the quadrant.
let red0 = 0;
let red1 = 0;
function reduce(x: number): number {
  if (x > -0.7853981633974483 && x < 0.7853981633974483) {
    red0 = x;
    red1 = 0;
    return 0;
  }
  const n = Math.floor(x * INV_PIO2 + 0.5);
  const r = x - n * PIO2_1;
  let w = n * PIO2_1T;
  let y0 = r - w;
  // Second step keeps full accuracy for the larger angles fdlibm also refines.
  const t = r;
  w = n * PIO2_2;
  const r2 = t - w;
  w = n * PIO2_2T - (t - r2 - w);
  y0 = r2 - w;
  red0 = y0;
  red1 = r2 - y0 - w;
  return n & 3;
}

function sin(x: number): number {
  if (x !== x || x === Infinity || x === -Infinity) return NaN;
  switch (reduce(x)) {
    case 0:
      return kSin(red0, red1);
    case 1:
      return kCos(red0, red1);
    case 2:
      return -kSin(red0, red1);
    default:
      return -kCos(red0, red1);
  }
}

function cos(x: number): number {
  if (x !== x || x === Infinity || x === -Infinity) return NaN;
  switch (reduce(x)) {
    case 0:
      return kCos(red0, red1);
    case 1:
      return -kSin(red0, red1);
    case 2:
      return -kCos(red0, red1);
    default:
      return kSin(red0, red1);
  }
}

const ATANHI = [4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.57079632679489655800e0];
const ATANLO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [
  3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1,
  -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2,
  6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2,
  -3.65315727442169155270e-2, 1.62858201153657823623e-2,
];

function atan(x: number): number {
  if (x !== x) return NaN;
  const neg = x < 0;
  let ax = neg ? -x : x;
  if (ax >= 4.4028204e15) return neg ? -1.5707963267948966 : 1.5707963267948966;
  let id = -1;
  if (ax < 0.4375) {
    if (ax < 1e-29) return x;
  } else if (ax < 1.1875) {
    if (ax < 0.6875) {
      id = 0;
      ax = (2 * ax - 1) / (2 + ax);
    } else {
      id = 1;
      ax = (ax - 1) / (ax + 1);
    }
  } else if (ax < 2.4375) {
    id = 2;
    ax = (ax - 1.5) / (1 + 1.5 * ax);
  } else {
    id = 3;
    ax = -1 / ax;
  }
  const z = ax * ax;
  const w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  let r: number;
  if (id < 0) r = ax - ax * (s1 + s2);
  else r = ATANHI[id] - (ax * (s1 + s2) - ATANLO[id] - ax);
  return neg ? -r : r;
}

const PI = 3.1415926535897931160e0;
const PI_LO = 1.2246467991473531772e-16;

function atan2(y: number, x: number): number {
  if (x !== x || y !== y) return NaN;
  if (x === 1) return atan(y);
  if (y === 0) {
    // Keep the sign rules of Math.atan2 for zeros.
    const xNeg = x < 0 || (x === 0 && 1 / x < 0);
    if (!xNeg) return y;
    return 1 / y < 0 ? -PI : PI;
  }
  if (x === 0) return y > 0 ? PI / 2 : -PI / 2;
  if (x === Infinity) {
    if (y === Infinity) return PI / 4;
    if (y === -Infinity) return -PI / 4;
    return y > 0 ? 0 : -0;
  }
  if (x === -Infinity) {
    if (y === Infinity) return (3 * PI) / 4;
    if (y === -Infinity) return (-3 * PI) / 4;
    return y > 0 ? PI : -PI;
  }
  if (y === Infinity) return PI / 2;
  if (y === -Infinity) return -PI / 2;
  const q = y / x;
  let z = atan(q < 0 ? -q : q);
  if (x > 0) return y < 0 ? -z : z;
  z = PI - (z - PI_LO);
  return y < 0 ? -z : z;
}

const LN2_HI = 6.93147180369123816490e-1;
const LN2_LO = 1.90821492927058770002e-10;
const INV_LN2 = 1.44269504088896338700e0;
const P1 = 1.66666666666666019037e-1;
const P2 = -2.77777777770155933842e-3;
const P3 = 6.61375632143793436117e-5;
const P4 = -1.65339022054652515390e-6;
const P5 = 4.13813679705723846039e-8;

function exp(x: number): number {
  if (x !== x) return NaN;
  if (x > 709.78) return Infinity;
  if (x < -745.13) return 0;
  if (x > -3.725290298461914e-9 && x < 3.725290298461914e-9) return 1 + x;
  const k = Math.floor(x * INV_LN2 + 0.5);
  const hi = x - k * LN2_HI;
  const lo = k * LN2_LO;
  const r = hi - lo;
  const t = r * r;
  const c = r - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  const y = 1 - (lo - (r * c) / (2 - c) - hi);
  // Scale by 2^k with exact multiplications.
  let scale = 1;
  let kk = k;
  const step = kk > 0 ? 2 : 0.5;
  if (kk < 0) kk = -kk;
  let p = step;
  while (kk > 0) {
    if (kk & 1) scale *= p;
    p *= p;
    kk >>= 1;
  }
  return y * scale;
}

function hypot(...v: number[]): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s);
}

export const DMath = {
  PI: Math.PI,
  E: Math.E,
  SQRT2: Math.SQRT2,
  abs: Math.abs,
  min: Math.min,
  max: Math.max,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  trunc: Math.trunc,
  sign: Math.sign,
  sqrt: Math.sqrt,
  imul: Math.imul,
  fround: Math.fround,
  // Looks-only randomness. The match itself uses simRandom(world).
  random: () => Math.random(),
  sin,
  cos,
  atan,
  atan2,
  exp,
  hypot,
};
