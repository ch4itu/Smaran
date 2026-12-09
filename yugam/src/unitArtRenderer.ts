import {EraIndex, TeamColorDef, THEME} from './constants';
import {UnitEntity, WildlifeEntity} from './gameTypes';

const TWO_PI = Math.PI * 2;
const IDLE_BREATH_FREQ = TWO_PI / 3.2;

export interface PainterlyHeraldicRamp {
  sunlit: string;
  mid: string;
  shadow: string;
  deep: string;
  bright: string;
  trim: string;
}

const STEEL = {
  deep: '#363D46',
  shadow: '#56606C',
  mid: '#8A94A0',
  light: '#CBD3DC',
  glint: '#F8FAFC',
} as const;

const GOLD = {
  deep: '#6E4E1B',
  mid: '#B68934',
  light: '#E6C15A',
  glint: '#FEF3C7',
} as const;

const WOOD = {
  deep: '#331E10',
  dark: '#52321C',
  mid: '#7B4E2B',
  light: '#A87447',
  pale: '#D2AD7D',
} as const;

const SKIN = {
  sun: '#D6A684',
  mid: '#B68564',
  shade: '#8A5E42',
} as const;

const HERALDIC_CACHE: Record<string, PainterlyHeraldicRamp> = {};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(
    clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean,
    16,
  );
  if (!Number.isFinite(n)) return [90, 140, 130];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbCss(r: number, g: number, b: number): string {
  return `rgb(${Math.max(0, Math.min(255, Math.round(r)))}, ${Math.max(0, Math.min(255, Math.round(g)))}, ${Math.max(0, Math.min(255, Math.round(b)))})`;
}

/**
 * Produces a rich, vibrant yet authentically painted medieval fabric ramp from any faction banner color
 * (Teal, Amber, Cobalt, Emerald, Crimson, Gold, Amethyst, and Alt+G Diplomacy Colors).
 * Keeps hue vivid and unmistakable at RTS zoom while giving realistic top-left sunlit & shaded cloth folds!
 */
export function getUnitHeraldicRamp(fCol: TeamColorDef): PainterlyHeraldicRamp {
  const key = `${fCol.id}_${fCol.primary}`;
  const cached = HERALDIC_CACHE[key];
  if (cached) return cached;
  const [r, g, b] = hexToRgb(fCol.primary);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  // Blend only 12% toward neutral linen so faction colors stay bold & unmistakable in melee
  const dr = r * 0.88 + lum * 0.08 + 130 * 0.04;
  const dg = g * 0.88 + lum * 0.08 + 122 * 0.04;
  const db = b * 0.88 + lum * 0.08 + 108 * 0.04;

  const ramp: PainterlyHeraldicRamp = {
    bright: rgbCss(dr * 1.24 + 34, dg * 1.24 + 32, db * 1.2 + 24),
    sunlit: rgbCss(dr * 1.12 + 18, dg * 1.12 + 16, db * 1.08 + 12),
    mid: rgbCss(dr * 0.94, dg * 0.94, db * 0.93),
    shadow: rgbCss(dr * 0.62 + 8, dg * 0.62 + 10, db * 0.65 + 12),
    deep: rgbCss(dr * 0.36 + 8, dg * 0.36 + 10, db * 0.4 + 12),
    trim: rgbCss(dr * 0.38 + 138, dg * 0.38 + 116, db * 0.32 + 64),
  };
  HERALDIC_CACHE[key] = ramp;
  return ramp;
}

function drawTaperedSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number,
  baseCol: string,
  hiCol?: string,
  shadeCol?: string,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) return;
  const nx = -dy / len;
  const ny = dx / len;
  const hw0 = w0 * 0.5;
  const hw1 = w1 * 0.5;

  ctx.fillStyle = baseCol;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * hw0, y0 + ny * hw0);
  ctx.lineTo(x1 + nx * hw1, y1 + ny * hw1);
  ctx.lineTo(x1 - nx * hw1, y1 - ny * hw1);
  ctx.lineTo(x0 - nx * hw0, y0 - ny * hw0);
  ctx.closePath();
  ctx.fill();

  if (hiCol) {
    ctx.strokeStyle = hiCol;
    ctx.lineWidth = Math.max(0.55, w1 * 0.32);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + nx * (hw0 * 0.52), y0 + ny * (hw0 * 0.52));
    ctx.lineTo(x1 + nx * (hw1 * 0.52), y1 + ny * (hw1 * 0.52));
    ctx.stroke();
  }
  if (shadeCol) {
    ctx.strokeStyle = shadeCol;
    ctx.lineWidth = 0.55;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 - nx * (hw0 * 0.85), y0 - ny * (hw0 * 0.85));
    ctx.lineTo(x1 - nx * (hw1 * 0.85), y1 - ny * (hw1 * 0.85));
    ctx.stroke();
  }
}

export function drawPainterlySpokedWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  ironBanded = false,
): void {
  const r = Math.max(1.5, radius);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Shaded interior wheel recess
  ctx.fillStyle = 'rgba(20, 14, 9, 0.58)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TWO_PI);
  ctx.fill();

  // Outer forged-iron tire & oak felloe rim
  ctx.strokeStyle = ironBanded ? STEEL.mid : STEEL.deep;
  ctx.lineWidth = ironBanded ? 2.1 : 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = WOOD.mid;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.5, r - 1.1), 0, TWO_PI);
  ctx.stroke();

  // 6 visibly rotating oak spokes
  ctx.strokeStyle = WOOD.light;
  ctx.lineWidth = 1.15;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    const dx = Math.cos(a) * Math.max(0.5, r - 1.2);
    const dy = Math.sin(a) * Math.max(0.5, r - 1.2);
    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    ctx.stroke();
  }

  // Brass or steel axle boss
  ctx.fillStyle = ironBanded ? GOLD.light : GOLD.mid;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.6, r * 0.28), 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// 1. REALISTIC 1/7-SCALE ARTICULATED PAINTERLY MEDIEVAL HUMANOID FOOT RENDERER
// ============================================================================

export function isArticulatedFootUnit(type: UnitEntity['type']): boolean {
  return (
    type === 'settler' ||
    type === 'swordsman' ||
    type === 'lancer' ||
    type === 'swiftRunner' ||
    type === 'bowman' ||
    type === 'warbow' ||
    type === 'javelineer' ||
    type === 'matchlockMarksman' ||
    type === 'hatchetWarden' ||
    type === 'oathswornRaider' ||
    type === 'obsidianWarden' ||
    type === 'powderSapper' ||
    type === 'lorekeeper' ||
    type === 'highSovereign'
  );
}

function drawFlowingCape(
  ctx: CanvasRenderingContext2D,
  ramp: PainterlyHeraldicRamp,
  topY: number,
  botY: number,
  backSpan: number,
  wave: number,
  isMoving: boolean,
  goldHem = false,
): void {
  const stretch = isMoving ? 3.2 : 0.6;
  const g = ctx.createLinearGradient(-backSpan - stretch, topY, -2, botY);
  g.addColorStop(0, ramp.sunlit);
  g.addColorStop(0.5, ramp.mid);
  g.addColorStop(1, ramp.deep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-2.6, topY);
  ctx.bezierCurveTo(
    -backSpan * 0.65 - stretch * 0.6,
    topY + (botY - topY) * 0.32 + wave * 0.4,
    -backSpan - stretch,
    botY - 3 + wave * 0.85,
    -backSpan * 0.88 - stretch,
    botY + wave,
  );
  ctx.quadraticCurveTo(-backSpan * 0.4, botY + 0.8 + wave * 0.4, -2.5, botY - 1.5);
  ctx.closePath();
  ctx.fill();

  // Sunlit top-left shoulder fold highlight
  ctx.strokeStyle = ramp.bright;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-2.8, topY + 0.4);
  ctx.quadraticCurveTo(
    -backSpan * 0.68 - stretch * 0.5,
    topY + (botY - topY) * 0.42 + wave * 0.4,
    -backSpan * 0.86 - stretch * 0.85,
    botY - 1 + wave * 0.85,
  );
  ctx.stroke();

  if (goldHem) {
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(-backSpan * 0.88 - stretch, botY + wave);
    ctx.quadraticCurveTo(-backSpan * 0.4, botY + 0.8 + wave * 0.4, -2.5, botY - 1.5);
    ctx.stroke();
  }
}

function drawFootShield(
  ctx: CanvasRenderingContext2D,
  style:
    | 'buckler'
    | 'wicker'
    | 'round_banded'
    | 'kite'
    | 'pavise'
    | 'feathered'
    | 'nordic',
  cx: number,
  cy: number,
  ramp: PainterlyHeraldicRamp,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  if (style === 'buckler') {
    // Small worn oak buckler with forged iron boss
    ctx.fillStyle = WOOD.mid;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = WOOD.light;
    ctx.beginPath();
    ctx.arc(-1.0, -1.0, 2.2, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = WOOD.deep;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, TWO_PI);
    ctx.stroke();
    ctx.fillStyle = STEEL.mid;
    ctx.beginPath();
    ctx.arc(0, 0, 1.35, 0, TWO_PI);
    ctx.fill();
  } else if (style === 'wicker') {
    // Light woven straw-and-reed wicker buckler
    ctx.fillStyle = '#C7A366';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.6, 5.2, 0.08, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#7D5B2E';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-3.2, -1.5);
    ctx.lineTo(3.2, -1.5);
    ctx.moveTo(-3.4, 1.5);
    ctx.lineTo(3.4, 1.5);
    ctx.moveTo(-1.4, -3.8);
    ctx.lineTo(-1.4, 3.8);
    ctx.moveTo(1.4, -3.8);
    ctx.lineTo(1.4, 3.8);
    ctx.stroke();
    ctx.fillStyle = ramp.mid;
    ctx.beginPath();
    ctx.arc(0, 0, 1.5, 0, TWO_PI);
    ctx.fill();
  } else if (style === 'round_banded' || style === 'nordic') {
    const r = style === 'nordic' ? 6.2 : 5.5;
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, ramp.sunlit);
    g.addColorStop(0.55, ramp.mid);
    g.addColorStop(1, ramp.shadow);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.fill();
    if (style === 'nordic') {
      // Bold ivory quartered war-band on Oathsworn shield
      ctx.fillStyle = '#E8DFCA';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r - 0.8, -Math.PI * 0.5, 0);
      ctx.closePath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r - 0.8, Math.PI * 0.5, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = style === 'nordic' ? GOLD.mid : STEEL.light;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.stroke();
    ctx.fillStyle = style === 'nordic' ? GOLD.light : STEEL.glint;
    ctx.beginPath();
    ctx.arc(0, 0, 1.85, 0, TWO_PI);
    ctx.fill();
  } else if (style === 'feathered') {
    // Mesoamerican feathered chimalli round shield
    ctx.fillStyle = ramp.sunlit;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.8, 5.6, 0.08, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#2DD4BF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.8, 5.6, 0.08, 0, TWO_PI);
    ctx.stroke();
    // Hanging colored feather fringe along lower rim
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = i % 2 === 0 ? '#2DD4BF' : GOLD.light;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(i * 1.6, 4.8);
      ctx.lineTo(i * 2.0, 8.2);
      ctx.stroke();
    }
  } else {
    // Heraldic Kite Shield or Huge Reinforced Pavise Shield
    const sw = style === 'pavise' ? 6.0 : 4.8;
    const topH = style === 'pavise' ? 7.8 : 6.0;
    const botH = style === 'pavise' ? 9.8 : 8.2;
    // Sunlit left half
    ctx.fillStyle = ramp.sunlit;
    ctx.beginPath();
    ctx.moveTo(-sw, -topH);
    ctx.lineTo(0, -topH);
    ctx.lineTo(0, botH);
    ctx.lineTo(-sw * 0.84, botH * 0.45);
    ctx.closePath();
    ctx.fill();
    // Shaded right half
    ctx.fillStyle = ramp.shadow;
    ctx.beginPath();
    ctx.moveTo(0, -topH);
    ctx.lineTo(sw, -topH);
    ctx.lineTo(sw * 0.84, botH * 0.45);
    ctx.lineTo(0, botH);
    ctx.closePath();
    ctx.fill();
    // Bold pale chevron/cross heraldic charge
    ctx.fillStyle = style === 'pavise' ? GOLD.light : '#F1ECE0';
    ctx.fillRect(-1.15, -topH + 1.2, 2.3, topH + botH - 3.2);
    ctx.fillRect(-sw * 0.72, -1.2, sw * 1.44, 2.1);
    ctx.strokeStyle = style === 'pavise' ? GOLD.light : STEEL.light;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-sw, -topH);
    ctx.lineTo(sw, -topH);
    ctx.lineTo(sw * 0.84, botH * 0.45);
    ctx.lineTo(0, botH);
    ctx.lineTo(-sw * 0.84, botH * 0.45);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawArticulatedFootUnit(
  ctx: CanvasRenderingContext2D,
  u: UnitEntity,
  wx: number,
  wy: number,
  fCol: TeamColorDef,
  tier: number,
  ownerEra: EraIndex,
  elapsedTime: number,
  isMoving: boolean,
  isIdle: boolean,
  isAttacking: boolean,
  isWorking: boolean,
  fireElapsed: number,
  windupCycle: number,
): void {
  const ramp = getUnitHeraldicRamp(fCol);
  const dir = u.facingRight ? 1 : -1;
  const phase = u.stridePhase;
  const t = elapsedTime;

  // Grounded scale ratios per class (Settler 0.85x, Ranged 0.95x, Infantry 1.0x, High Sovereign 1.15x)
  const unitScale =
    u.type === 'settler'
      ? 0.87
      : u.type === 'highSovereign'
        ? 1.16
        : u.type === 'oathswornRaider' || u.type === 'hatchetWarden' || u.type === 'obsidianWarden'
          ? 1.04
          : u.type === 'bowman' || u.type === 'javelineer' || u.type === 'powderSapper'
            ? 0.96
            : u.type === 'warbow' || u.type === 'matchlockMarksman' || u.type === 'lorekeeper'
              ? 1.0
              : 1.02;

  // Strictly state-driven kinematics:
  // IDLE: completely planted feet, slow 3.2s subtle 1.5% breathing
  // MOVE: smooth distance-driven alternating stride
  // WORK / ATTACK: planted stance with authentic torso & arm articulation
  // DIE: smooth collapse onto turf
  const breathY = isIdle ? 1.007 + Math.sin(t * IDLE_BREATH_FREQ + u.idlePhase) * 0.007 : 1.0;
  const hopY = isMoving ? -Math.abs(Math.sin(phase)) * 1.65 : 0;
  const strideA = isMoving ? Math.sin(phase) * 4.8 : 0;
  const strideB = isMoving ? -strideA : 0;
  const liftA = isMoving ? -Math.max(0, Math.cos(phase)) * 2.1 : 0;
  const liftB = isMoving ? -Math.max(0, -Math.cos(phase)) * 2.1 : 0;

  const isMeleeSwing =
    isAttacking &&
    (u.type === 'swordsman' ||
      u.type === 'lancer' ||
      u.type === 'swiftRunner' ||
      u.type === 'oathswornRaider' ||
      u.type === 'obsidianWarden' ||
      u.type === 'hatchetWarden');
  const swingArc = isMeleeSwing && fireElapsed < 0.42 ? Math.sin((fireElapsed / 0.42) * Math.PI) : 0;
  const workSwing = u.type === 'settler' && (isWorking || isAttacking) ? Math.sin(u.workPhase) : 0;
  const wave = Math.sin(t * 5.2 + u.idlePhase) * 1.8;

  const isHeavyArmor =
    (u.type === 'swordsman' && tier >= 2) ||
    (u.type === 'lancer' && tier >= 2) ||
    (u.type === 'bowman' && tier >= 2);
  const isRoyalPlate = u.type === 'swordsman' && tier >= 3;
  const isRobed = u.type === 'lorekeeper' || u.type === 'highSovereign';
  const isHunched = u.type === 'powderSapper';

  let torsoRot = isMoving ? 0.055 : 0;
  if (isHunched) torsoRot += 0.2;
  if (isMeleeSwing) torsoRot += swingArc * 0.14;
  if (u.type === 'settler' && (isWorking || isAttacking)) torsoRot += workSwing * 0.12;
  if (u.type === 'matchlockMarksman' && isAttacking && fireElapsed < 0.24) {
    torsoRot -= (1 - fireElapsed / 0.24) * 0.12;
  }

  ctx.save();
  if (u.dying) {
    const fall = 1 - Math.max(0, Math.min(1, u.deathTimer / 0.65));
    ctx.globalAlpha = Math.max(0, u.deathTimer / 0.65);
    ctx.translate(wx, wy + fall * 2);
    ctx.scale(dir * unitScale, unitScale);
    ctx.rotate(-fall * 1.38);
  } else {
    ctx.translate(wx, wy + hopY);
    ctx.scale(dir * unitScale, unitScale * breathY);
  }

  // --------------------------------------------------------------------------
  // 1. BACK CAPE / CLOAK / QUIVER (drawn behind legs & torso)
  // --------------------------------------------------------------------------
  if (isRoyalPlate) {
    drawFlowingCape(ctx, ramp, -25.5, -3.5, 11.5, wave, isMoving, true);
  } else if (u.type === 'highSovereign') {
    drawFlowingCape(ctx, ramp, -27.5, -1.5, 13.5, wave, isMoving, true);
  } else if (u.type === 'warbow' || (u.type === 'bowman' && tier >= 2)) {
    drawFlowingCape(ctx, ramp, -24.5, -5.5, 9.5, wave, isMoving, u.type === 'warbow');
  } else if (u.type === 'swiftRunner') {
    drawFlowingCape(ctx, ramp, -24.0, -7.5, 8.8, wave, isMoving, tier >= 1);
  } else if (u.type === 'obsidianWarden') {
    // Jaguar-spotted war-cape!
    drawFlowingCape(
      ctx,
      {sunlit: '#D99B43', mid: '#B97A28', shadow: '#845218', deep: '#4E2F0E', bright: '#F3C572', trim: GOLD.light},
      -25.0,
      -5.0,
      10.5,
      wave,
      isMoving,
      false,
    );
    ctx.fillStyle = '#2B1B0E';
    for (const [jx, jy] of [[-7, -18], [-9.5, -13], [-6.5, -10], [-8.5, -7]]) {
      ctx.beginPath();
      ctx.arc(jx, jy, 1.05, 0, TWO_PI);
      ctx.fill();
    }
  } else if (u.type === 'oathswornRaider') {
    // Flowing grey highland wolf-pelt mantle!
    drawFlowingCape(
      ctx,
      {sunlit: '#B8BFC8', mid: '#868F9A', shadow: '#5B636E', deep: '#3A4048', bright: '#DFE5EC', trim: '#94A3B8'},
      -25.5,
      -6.5,
      10.2,
      wave,
      isMoving,
      false,
    );
  }

  // Leather back quiver with fletched arrows for Bowman & Highland Warbow
  if ((u.type === 'bowman' && tier === 0) || u.type === 'warbow') {
    ctx.save();
    ctx.translate(-5.2, -21.5);
    ctx.rotate(-0.34);
    ctx.fillStyle = WOOD.dark;
    ctx.fillRect(-1.8, -3, 3.6, 10.5);
    ctx.strokeStyle = ramp.bright;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-0.8, -3);
    ctx.lineTo(-2.0, -7.2);
    ctx.moveTo(0.4, -3);
    ctx.lineTo(0.2, -7.6);
    ctx.moveTo(1.4, -3);
    ctx.lineTo(2.3, -6.8);
    ctx.stroke();
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 2. LOWER BODY: ROBED SKIRT OR ARTICULATED TWO-TONE LEGS & BOOTS
  // --------------------------------------------------------------------------
  if (isRobed) {
    const hemSwing = isMoving ? Math.sin(phase) * 2.2 : 0;
    const robeGrad = ctx.createLinearGradient(-6, -15, 6, 0);
    robeGrad.addColorStop(0, ramp.sunlit);
    robeGrad.addColorStop(0.55, ramp.mid);
    robeGrad.addColorStop(1, ramp.deep);
    ctx.fillStyle = robeGrad;
    ctx.beginPath();
    ctx.moveTo(-4.8, -14.5);
    ctx.lineTo(4.8, -14.5);
    ctx.lineTo(6.6 + hemSwing * 0.4, -0.5);
    ctx.lineTo(-6.6 + hemSwing * 0.4, -0.5);
    ctx.closePath();
    ctx.fill();
    // Gold woven hem band & central stole panel
    ctx.fillStyle = GOLD.light;
    ctx.fillRect(-6.2 + hemSwing * 0.35, -2.5, 12.4, 1.5);
    ctx.fillStyle = u.type === 'highSovereign' ? '#F8F2E4' : ramp.bright;
    ctx.fillRect(-1.6, -14.5, 3.2, 12.2);
  } else {
    const legColFar = isHeavyArmor
      ? STEEL.shadow
      : u.type === 'swiftRunner' || u.type === 'obsidianWarden'
        ? SKIN.shade
        : '#3A322C';
    const legColNear = isHeavyArmor
      ? STEEL.mid
      : u.type === 'swiftRunner' || u.type === 'obsidianWarden'
        ? SKIN.mid
        : '#54483E';
    const legHi = isHeavyArmor
      ? STEEL.light
      : u.type === 'swiftRunner' || u.type === 'obsidianWarden'
        ? SKIN.sun
        : '#746558';

    // Far leg (behind)
    drawTaperedSegment(ctx, -1.8, -12.5, -2.5 + strideB, -1.0 + liftB, 3.3, 2.0, legColFar);
    ctx.fillStyle = isHeavyArmor ? STEEL.deep : '#2A1D14';
    ctx.beginPath();
    ctx.ellipse(-1.8 + strideB, -0.4 + liftB, 2.4, 1.2, 0, 0, TWO_PI);
    ctx.fill();

    // Near leg (in front)
    drawTaperedSegment(ctx, 1.8, -12.5, 2.2 + strideA, -1.0 + liftA, 3.4, 2.1, legColNear, legHi);
    ctx.fillStyle = isHeavyArmor ? STEEL.shadow : '#3B281B';
    ctx.beginPath();
    ctx.ellipse(3.0 + strideA, -0.4 + liftA, 2.5, 1.25, 0, 0, TWO_PI);
    ctx.fill();

    // Gold shin greaves on Obsidian Warden & Talon Runner
    if (u.type === 'obsidianWarden' || (u.type === 'swiftRunner' && tier >= 1)) {
      ctx.fillStyle = GOLD.light;
      ctx.fillRect(0.9 + strideA, -5.8 + liftA, 2.5, 3.2);
    }
  }

  // --------------------------------------------------------------------------
  // 3. UPPER TORSO, ARMOR, SURCOAT, PAULDRONS & HEAD/HELMET
  // --------------------------------------------------------------------------
  ctx.save();
  ctx.translate(0, -12.5);
  if (torsoRot !== 0) ctx.rotate(torsoRot);

  const shoulderW =
    isRoyalPlate || u.type === 'oathswornRaider' || u.type === 'highSovereign'
      ? 6.2
      : u.type === 'settler'
        ? 4.4
        : 5.4;
  const torsoH = u.type === 'highSovereign' ? 14.5 : 13.0;

  // Base torso trapezoid shaped with directional top-left lighting
  const tGrad = ctx.createLinearGradient(-shoulderW, -torsoH, shoulderW, 0);
  if (u.type === 'settler') {
    if (ownerEra === 0) {
      tGrad.addColorStop(0, '#B59B74');
      tGrad.addColorStop(0.6, '#8E7553');
      tGrad.addColorStop(1, '#645038');
    } else if (ownerEra === 1) {
      tGrad.addColorStop(0, '#D4C5A8');
      tGrad.addColorStop(0.6, '#A8987B');
      tGrad.addColorStop(1, '#796C56');
    } else {
      tGrad.addColorStop(0, '#EAE2D2');
      tGrad.addColorStop(0.55, '#C4B9A3');
      tGrad.addColorStop(1, '#8D826E');
    }
  } else if (isRoyalPlate) {
    tGrad.addColorStop(0, STEEL.glint);
    tGrad.addColorStop(0.45, STEEL.light);
    tGrad.addColorStop(1, STEEL.mid);
  } else if (isHeavyArmor) {
    tGrad.addColorStop(0, STEEL.light);
    tGrad.addColorStop(0.55, STEEL.mid);
    tGrad.addColorStop(1, STEEL.shadow);
  } else if (u.type === 'swordsman' && tier === 0) {
    // Footman: rough cream-flax linen tunic
    tGrad.addColorStop(0, '#D3C2A3');
    tGrad.addColorStop(0.6, '#A99677');
    tGrad.addColorStop(1, '#78674E');
  } else if (u.type === 'swordsman' && tier === 1) {
    // Swordsman: dark steel chainmail hauberk
    tGrad.addColorStop(0, '#8A94A0');
    tGrad.addColorStop(0.55, '#59626E');
    tGrad.addColorStop(1, '#39404A');
  } else if (u.type === 'lancer' && tier === 1) {
    // Glaive Guard: forged iron cuirass
    tGrad.addColorStop(0, '#9DA7B3');
    tGrad.addColorStop(0.55, '#687380');
    tGrad.addColorStop(1, '#414954');
  } else if (u.type === 'bowman' && tier === 1) {
    // Marksman: dark studded mail & leather vest
    tGrad.addColorStop(0, '#786B5E');
    tGrad.addColorStop(0.55, '#544B42');
    tGrad.addColorStop(1, '#36302B');
  } else if (u.type === 'obsidianWarden') {
    tGrad.addColorStop(0, '#EFE6D2');
    tGrad.addColorStop(0.6, '#C8BA9F');
    tGrad.addColorStop(1, '#8E806A');
  } else {
    tGrad.addColorStop(0, ramp.sunlit);
    tGrad.addColorStop(0.55, ramp.mid);
    tGrad.addColorStop(1, ramp.shadow);
  }

  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.moveTo(-shoulderW, -torsoH);
  ctx.lineTo(shoulderW, -torsoH);
  ctx.lineTo(shoulderW * 0.74, 0.5);
  ctx.lineTo(-shoulderW * 0.74, 0.5);
  ctx.closePath();
  ctx.fill();

  // Vivid true faction tabard / sash / surcoat overlay so ALL factions read instantly!
  if (u.type === 'settler') {
    // Faction sash & tunic trim (grows cleaner across Eras 0..3)
    ctx.fillStyle = ramp.mid;
    ctx.fillRect(-shoulderW * 0.78, -4.5, shoulderW * 1.56, 3.2);
    if (ownerEra >= 2) {
      ctx.fillStyle = ramp.sunlit;
      ctx.fillRect(-shoulderW * 0.9, -torsoH, shoulderW * 1.8, 3.2);
    }
    ctx.fillStyle = ownerEra >= 3 ? GOLD.light : WOOD.dark;
    ctx.fillRect(-shoulderW * 0.74, -2.0, shoulderW * 1.48, 1.3);
  } else if (u.type === 'swordsman') {
    if (tier === 0) {
      // Footman: diagonal faction sash across linen tunic
      ctx.strokeStyle = ramp.mid;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4.4, -torsoH + 1);
      ctx.lineTo(3.6, -1.5);
      ctx.stroke();
    } else if (tier === 1) {
      // Swordsman: faction surcoat over chainmail
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-3.6, -torsoH + 2, 7.2, torsoH - 1);
      ctx.fillStyle = ramp.sunlit;
      ctx.fillRect(-3.6, -torsoH + 2, 3.2, torsoH - 1);
    } else if (tier === 2) {
      // Broadsword: specular breastplate glint + faction waist skirt & shoulder strap
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-3.4, -torsoH + 1.5, 4.2, 1.4);
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-4.6, -3.5, 9.2, 5.2);
      ctx.fillStyle = ramp.sunlit;
      ctx.fillRect(-4.6, -3.5, 4.0, 5.2);
    } else {
      // Royal Guard: sculpted steel pauldrons + gilded faction surcoat over full silver plate!
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-3.8, -torsoH + 2.8, 7.6, torsoH + 2.5);
      ctx.fillStyle = ramp.sunlit;
      ctx.fillRect(-3.8, -torsoH + 2.8, 3.4, torsoH + 2.5);
      ctx.fillStyle = GOLD.light;
      ctx.fillRect(-4.6, -3.6, 9.2, 1.5);
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.ellipse(-5.8, -torsoH + 1.5, 3.1, 2.2, -0.25, 0, TWO_PI);
      ctx.ellipse(5.8, -torsoH + 1.5, 3.1, 2.2, 0.25, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-3.5, -torsoH + 0.8, 4.5, 1.2);
    }
  } else if (u.type === 'lancer') {
    // Faction tabard & belt (plus steel pauldrons on Polearm Master!)
    ctx.fillStyle = ramp.mid;
    ctx.fillRect(-3.4, -torsoH + (tier >= 1 ? 4.5 : 1.0), 6.8, torsoH - (tier >= 1 ? 2.5 : -0.5));
    ctx.fillStyle = ramp.sunlit;
    ctx.fillRect(-3.4, -torsoH + (tier >= 1 ? 4.5 : 1.0), 2.8, torsoH - (tier >= 1 ? 2.5 : -0.5));
    if (tier >= 2) {
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.ellipse(-5.4, -torsoH + 1.4, 2.8, 2.0, -0.2, 0, TWO_PI);
      ctx.ellipse(5.4, -torsoH + 1.4, 2.8, 2.0, 0.2, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-3.0, -torsoH + 1.2, 3.8, 1.1);
    }
  } else if (u.type === 'bowman') {
    if (tier === 0) {
      // Hooded tunic belt & faction trim
      ctx.fillStyle = WOOD.dark;
      ctx.fillRect(-4.4, -3.2, 8.8, 1.5);
    } else if (tier === 1) {
      // Marksman: faction sleeves + steel studs on mail vest
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-5.4, -torsoH + 1, 2.0, 6.0);
      ctx.fillRect(3.4, -torsoH + 1, 2.0, 6.0);
      ctx.fillStyle = STEEL.light;
      for (const [sx, sy] of [[-2, -9], [1.5, -9], [-2, -5.5], [1.5, -5.5]]) {
        ctx.fillRect(sx, sy, 1.1, 1.1);
      }
    } else {
      // Steelbow: gleaming breastplate highlight + faction skirt
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-3.2, -torsoH + 1.4, 3.8, 1.3);
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-4.4, -3.4, 8.8, 4.4);
    }
  } else if (u.type === 'matchlockMarksman') {
    // Diagonal leather powder-flask bandolier across faction doublet!
    ctx.strokeStyle = WOOD.deep;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-4.6, -torsoH + 0.5);
    ctx.lineTo(4.0, -1.2);
    ctx.stroke();
    ctx.fillStyle = GOLD.light;
    for (const [px, py] of [[-2.4, -9.8], [-0.4, -7.2], [1.6, -4.6]]) {
      ctx.fillRect(px, py, 1.5, 2.2);
    }
  } else if (u.type === 'obsidianWarden') {
    // Vivid faction waist cloth + turquoise & gold ceremonial pectoral
    ctx.fillStyle = ramp.mid;
    ctx.fillRect(-4.4, -7.5, 8.8, 6.2);
    ctx.fillStyle = '#26A69A';
    ctx.fillRect(-5.0, -torsoH + 0.5, 10.0, 3.4);
    ctx.fillStyle = GOLD.light;
    ctx.fillRect(-3.8, -torsoH + 2.2, 7.6, 1.4);
  } else if (u.type === 'swiftRunner' && tier >= 1) {
    // Talon Runner: gilded turquoise war chestplate
    ctx.fillStyle = GOLD.mid;
    ctx.fillRect(-4.6, -torsoH + 1, 9.2, 6.2);
    ctx.fillStyle = '#2DD4BF';
    ctx.fillRect(-3.4, -torsoH + 2.4, 6.8, 2.5);
  } else if (u.type === 'hatchetWarden') {
    // Fur-trimmed Nordic mail collar + spare belt hatchet
    ctx.fillStyle = '#B8A890';
    ctx.beginPath();
    ctx.ellipse(0, -torsoH + 1.2, 5.8, 2.2, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = WOOD.dark;
    ctx.fillRect(-4.6, -3.4, 9.2, 1.6);
    // Belt hatchet head peeking on hip
    ctx.fillStyle = STEEL.light;
    ctx.fillRect(-4.8, -4.8, 3.2, 3.4);
  } else if (u.type === 'oathswornRaider') {
    // Shaggy wolf-fur shoulder mantle collar
    ctx.fillStyle = '#AEB6C0';
    ctx.beginPath();
    ctx.ellipse(0, -torsoH + 1.2, 6.6, 2.8, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#6C7580';
    ctx.beginPath();
    ctx.ellipse(1.5, -torsoH + 2.0, 4.8, 1.6, 0, 0, TWO_PI);
    ctx.fill();
  } else if (u.type === 'highSovereign') {
    // Ivory ermine fur royal mantle with black ermine flecks & gold chest chain
    ctx.fillStyle = '#F7F3E8';
    ctx.beginPath();
    ctx.ellipse(0, -torsoH + 1.8, 6.8, 3.2, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    for (const ox of [-4, -1.5, 1.5, 4]) {
      ctx.fillRect(ox, -torsoH + 1.2, 0.9, 1.5);
    }
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -torsoH + 4.5, 3.6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // Leather or brass belt for armored/soldier units
  if (u.type !== 'settler' && !isRobed) {
    ctx.fillStyle = isRoyalPlate || u.type === 'obsidianWarden' ? GOLD.mid : WOOD.deep;
    ctx.fillRect(-shoulderW * 0.76, -2.8, shoulderW * 1.52, 1.4);
  }

  // --------------------------------------------------------------------------
  // 4. REALISTIC 1/7-SCALE HEAD & TIER/CLASS-DISTINCT HEADGEAR (ZERO BIG CARTOON HEADS!)
  // --------------------------------------------------------------------------
  const headY = -torsoH - 3.3;
  // Subtle shaded face/neck
  ctx.fillStyle = SKIN.mid;
  ctx.beginPath();
  ctx.ellipse(0.3, headY + 0.5, 2.3, 2.4, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = SKIN.sun;
  ctx.beginPath();
  ctx.arc(-0.4, headY + 0.1, 1.3, 0, TWO_PI);
  ctx.fill();

  if (u.type === 'settler') {
    // Simple hair or cloth peasant cap
    ctx.fillStyle = ownerEra >= 2 ? ramp.shadow : '#61462E';
    ctx.beginPath();
    ctx.arc(0, headY - 0.5, 2.6, Math.PI * 0.92, Math.PI * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (u.type === 'swordsman') {
    if (tier === 0) {
      // Footman: simple brown leather cap
      ctx.fillStyle = '#6B472B';
      ctx.beginPath();
      ctx.arc(0, headY - 0.4, 2.7, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    } else if (tier === 1) {
      // Swordsman: brushed-steel kettle helm with sloped brim
      ctx.fillStyle = STEEL.mid;
      ctx.beginPath();
      ctx.arc(0, headY - 0.6, 2.8, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.light;
      ctx.fillRect(-4.4, headY - 1.1, 8.8, 1.35);
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-1.4, headY - 2.8, 1.8, 0.7);
    } else if (tier === 2) {
      // Broadsword: visored steel bascinet
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.moveTo(-2.8, headY + 2.0);
      ctx.lineTo(-3.0, headY - 1.4);
      ctx.quadraticCurveTo(0, headY - 4.6, 2.6, headY - 2.0);
      ctx.lineTo(4.2, headY - 0.2);
      ctx.lineTo(2.6, headY + 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#141921';
      ctx.fillRect(0.6, headY - 0.8, 3.0, 0.8);
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-1.4, headY - 3.0, 2.0, 0.75);
    } else {
      // Royal Guard: gleaming silver great helm with gold crown band & sweeping faction plume!
      ctx.fillStyle = STEEL.glint;
      ctx.beginPath();
      ctx.moveTo(-3.0, headY + 2.2);
      ctx.lineTo(-3.1, headY - 3.2);
      ctx.lineTo(2.9, headY - 3.2);
      ctx.lineTo(3.5, headY + 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = GOLD.light;
      ctx.fillRect(-3.0, headY - 3.2, 6.0, 1.0);
      ctx.fillStyle = '#141921';
      ctx.fillRect(0.4, headY - 0.9, 2.9, 0.85);
      // Tall sweeping faction plume
      ctx.strokeStyle = ramp.sunlit;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-0.4, headY - 3.4);
      ctx.bezierCurveTo(-3.6, headY - 8.2, -8.5, headY - 6.8 + wave * 0.4, -10.8, headY - 2.2 + wave * 0.5);
      ctx.stroke();
      ctx.strokeStyle = ramp.bright;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  } else if (u.type === 'lancer') {
    if (tier === 0) {
      ctx.fillStyle = ramp.shadow;
      ctx.beginPath();
      ctx.arc(0, headY - 0.5, 2.6, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    } else if (tier === 1) {
      // Glaive Guard: steel kettle helm
      ctx.fillStyle = STEEL.mid;
      ctx.beginPath();
      ctx.arc(0, headY - 0.6, 2.8, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.light;
      ctx.fillRect(-4.3, headY - 1.1, 8.6, 1.3);
    } else {
      // Polearm Master: swept crested steel morion helm!
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.moveTo(-4.8, headY - 0.3);
      ctx.quadraticCurveTo(0, headY - 5.2, 4.8, headY - 0.3);
      ctx.quadraticCurveTo(0, headY + 1.0, -4.8, headY - 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-0.8, headY - 5.4, 1.6, 2.8);
    }
  } else if (u.type === 'bowman' || u.type === 'warbow') {
    if (u.type === 'bowman' && tier === 1) {
      // Marksman: steel skullcap helm
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.arc(0, headY - 0.6, 2.8, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.glint;
      ctx.fillRect(-1.2, headY - 2.6, 1.6, 0.7);
    } else if (u.type === 'bowman' && tier >= 2) {
      // Steelbow: ridged visored steel sallet helm with gold trim
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.moveTo(-4.2, headY + 0.8);
      ctx.lineTo(-2.6, headY - 3.0);
      ctx.quadraticCurveTo(0.4, headY - 4.8, 3.4, headY - 1.8);
      ctx.lineTo(3.8, headY + 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#141921';
      ctx.fillRect(0.6, headY - 0.8, 2.8, 0.75);
      ctx.fillStyle = GOLD.light;
      ctx.fillRect(-1.8, headY - 3.2, 3.6, 0.75);
    } else {
      // Bowman / Warbow: pointed medieval ranger hood in faction color!
      ctx.fillStyle = ramp.mid;
      ctx.beginPath();
      ctx.moveTo(-4.6, headY + 1.2);
      ctx.quadraticCurveTo(-2.4, headY - 4.4, 2.4, headY - 1.6);
      ctx.lineTo(2.4, headY + 0.6);
      ctx.lineTo(-3.2, headY + 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = ramp.sunlit;
      ctx.fillRect(-2.6, headY - 2.6, 3.2, 1.0);
    }
  } else if (u.type === 'javelineer') {
    if (tier === 0) {
      // Headband / woven leather cap
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-2.6, headY - 1.8, 5.2, 1.3);
    } else {
      // Shield Javelineer: brushed-steel kettle helm
      ctx.fillStyle = STEEL.mid;
      ctx.beginPath();
      ctx.arc(0, headY - 0.6, 2.8, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.light;
      ctx.fillRect(-4.4, headY - 1.1, 8.8, 1.35);
    }
  } else if (u.type === 'matchlockMarksman') {
    // Classic Renaissance brushed-steel morion helm with high comb!
    ctx.fillStyle = STEEL.mid;
    ctx.beginPath();
    ctx.moveTo(-5.0, headY - 0.2);
    ctx.quadraticCurveTo(0, headY - 5.4, 5.0, headY - 0.2);
    ctx.quadraticCurveTo(0, headY + 1.1, -5.0, headY - 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = STEEL.glint;
    ctx.fillRect(-0.8, headY - 5.8, 1.6, 3.0);
  } else if (u.type === 'swiftRunner' || u.type === 'obsidianWarden') {
    // Mesoamerican feathered war crest (bigger & gold-turquoise on Talon Runner & Obsidian Warden)
    const bigCrest = u.type === 'obsidianWarden' || tier >= 1;
    ctx.fillStyle = bigCrest ? GOLD.light : ramp.mid;
    ctx.beginPath();
    ctx.arc(0, headY - 0.6, 2.8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    const plumes = bigCrest
      ? [
          {col: '#2DD4BF', dx: -8.2, dy: headY - 7.5},
          {col: ramp.bright, dx: -5.4, dy: headY - 9.8},
          {col: GOLD.light, dx: -1.8, dy: headY - 10.6},
          {col: '#26A69A', dx: -9.8, dy: headY - 4.8},
        ]
      : [
          {col: ramp.bright, dx: -5.6, dy: headY - 6.8},
          {col: GOLD.light, dx: -2.4, dy: headY - 7.8},
        ];
    ctx.lineCap = 'round';
    for (const pl of plumes) {
      ctx.strokeStyle = pl.col;
      ctx.lineWidth = bigCrest ? 1.8 : 1.5;
      ctx.beginPath();
      ctx.moveTo(-0.4, headY - 2.4);
      ctx.quadraticCurveTo(pl.dx * 0.55, pl.dy - 1.0, pl.dx, pl.dy + wave * 0.25);
      ctx.stroke();
    }
  } else if (u.type === 'hatchetWarden' || u.type === 'oathswornRaider') {
    // Broad banded Nordic steel spangenhelm / spectacle helm
    ctx.fillStyle = STEEL.mid;
    ctx.beginPath();
    ctx.arc(0, headY - 0.5, 3.1, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = GOLD.mid;
    ctx.fillRect(-3.2, headY - 1.2, 6.4, 1.0);
    ctx.fillStyle = STEEL.light;
    ctx.fillRect(-0.5, headY - 3.6, 1.0, 4.2);
  } else if (u.type === 'powderSapper' || u.type === 'lorekeeper') {
    // Deep scholar / demolitionist hood in faction color
    ctx.fillStyle = ramp.shadow;
    ctx.beginPath();
    ctx.moveTo(-4.2, headY + 1.8);
    ctx.quadraticCurveTo(-0.4, headY - 5.2, 3.0, headY - 0.6);
    ctx.lineTo(2.4, headY + 1.8);
    ctx.closePath();
    ctx.fill();
    if (u.type === 'lorekeeper') {
      ctx.strokeStyle = GOLD.light;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(2.5, headY - 1.0);
      ctx.lineTo(2.3, headY + 1.8);
      ctx.stroke();
    }
  } else if (u.type === 'highSovereign') {
    // Burnished gold multi-point royal crown!
    ctx.fillStyle = GOLD.light;
    ctx.beginPath();
    ctx.moveTo(-3.2, headY - 1.0);
    ctx.lineTo(-3.6, headY - 4.4);
    ctx.lineTo(-1.4, headY - 2.6);
    ctx.lineTo(0, headY - 5.4);
    ctx.lineTo(1.4, headY - 2.6);
    ctx.lineTo(3.6, headY - 4.4);
    ctx.lineTo(3.2, headY - 1.0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ramp.bright;
    ctx.beginPath();
    ctx.arc(0, headY - 2.2, 0.9, 0, TWO_PI);
    ctx.fill();
  }

  // --------------------------------------------------------------------------
  // 5. OFF-HAND SHIELD (positioned clearly on rear/side arm)
  // --------------------------------------------------------------------------
  if (u.type === 'swordsman') {
    if (tier === 0) drawFootShield(ctx, 'buckler', -5.4, -5.8, ramp);
    else if (tier === 1) drawFootShield(ctx, 'round_banded', -5.8, -5.6, ramp);
    else if (tier === 2) drawFootShield(ctx, 'kite', -5.8, -5.0, ramp);
  } else if (u.type === 'javelineer') {
    drawFootShield(ctx, tier >= 1 ? 'pavise' : 'wicker', -5.6, -5.2, ramp);
  } else if (u.type === 'swiftRunner' || u.type === 'obsidianWarden') {
    drawFootShield(ctx, 'feathered', -5.6, -5.8, ramp);
  } else if (u.type === 'oathswornRaider') {
    drawFootShield(ctx, 'nordic', -6.2, -5.4, ramp);
  }

  // --------------------------------------------------------------------------
  // 6. WEAPON / TOOL ARM & ICONIC SILHOUETTE EQUIPMENT
  // --------------------------------------------------------------------------
  const armCol = isHeavyArmor ? STEEL.mid : ramp.mid;
  const armHi = isHeavyArmor ? STEEL.light : ramp.sunlit;

  if (u.type === 'settler') {
    const ord = u.order.type;
    const activeWork = isWorking || isAttacking;
    const isBuild = ord === 'build' || ord === 'repair';
    const isChop = ord === 'gatherNode' && u.lastGatherNodeKind === 'tree';
    const isMine =
      ord === 'gatherNode' &&
      (u.lastGatherNodeKind === 'gold' || u.lastGatherNodeKind === 'stone');
    const isHarvest =
      ord === 'gatherCropland' ||
      ord === 'gatherWildlife' ||
      (ord === 'gatherNode' &&
        (u.lastGatherNodeKind === 'berry' || u.lastGatherNodeKind === 'shoreFish'));

    const bladeCol = ownerEra === 0 ? '#6E7680' : ownerEra === 1 ? '#A6B0BC' : '#F1F5F9';
    const haftCol = ownerEra >= 2 ? WOOD.light : WOOD.dark;
    const swing = activeWork
      ? workSwing > 0
        ? Math.pow(workSwing, 0.65)
        : -Math.pow(-workSwing, 1.15)
      : 0;

    drawTaperedSegment(ctx, 3.2, -9.8, 5.8, -6.5 + swing * 2.5, 2.2, 1.5, armCol, armHi);
    if (activeWork || isBuild || isChop || isMine || isHarvest) {
      ctx.save();
      ctx.translate(5.8, -6.5 + swing * 2.0);
      if (isBuild) {
        ctx.rotate(activeWork ? -1.05 + swing * 1.45 : 0.4);
        ctx.strokeStyle = haftCol;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(0, -11.5);
        ctx.stroke();
        ctx.fillStyle = ownerEra >= 2 ? bladeCol : WOOD.light;
        ctx.fillRect(-4.6, -15, 9.2, 4.6);
      } else if (isChop) {
        ctx.rotate(activeWork ? -0.45 + swing * 1.25 : 0.45);
        ctx.strokeStyle = haftCol;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(-1, 1);
        ctx.lineTo(11, -5.5);
        ctx.stroke();
        ctx.fillStyle = bladeCol;
        ctx.beginPath();
        ctx.moveTo(7.5, -5.5);
        ctx.lineTo(12, -10.5);
        ctx.quadraticCurveTo(15.5, -5.5, 13, 0);
        ctx.lineTo(7.5, -2.5);
        ctx.closePath();
        ctx.fill();
      } else if (isMine) {
        ctx.rotate(activeWork ? -1.1 + swing * 1.5 : 0.45);
        ctx.strokeStyle = haftCol;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(0, -12);
        ctx.stroke();
        ctx.strokeStyle = bladeCol;
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(-7, -9.5);
        ctx.quadraticCurveTo(0, -15, 7.5, -9.5);
        ctx.stroke();
      } else if (isHarvest) {
        ctx.rotate(activeWork ? 0.15 + swing * 0.95 : 0.5);
        ctx.strokeStyle = haftCol;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, 1);
        ctx.lineTo(5, -2.5);
        ctx.stroke();
        ctx.strokeStyle = bladeCol;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(8.5, -5, 5.2, Math.PI * 0.85, Math.PI * 2.05);
        ctx.stroke();
      } else if (activeWork) {
        ctx.rotate(-0.85 + swing * 1.35);
        ctx.strokeStyle = haftCol;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(0, -10);
        ctx.stroke();
        ctx.fillStyle = bladeCol;
        ctx.fillRect(0, -11, 5.5, 4.2);
      }
      ctx.restore();
    }
  } else if (u.type === 'swordsman') {
    const handX = 5.4 + swingArc * 2.2;
    const handY = -7.0 - swingArc * 1.8;
    drawTaperedSegment(ctx, 3.6, -10.5, handX, handY, 2.3, 1.6, armCol, armHi);
    ctx.save();
    ctx.translate(handX, handY);
    if (tier === 0) {
      // Footman: rough knotted oak club
      ctx.rotate(isAttacking ? -1.4 + swingArc * 2.2 : -0.45);
      ctx.fillStyle = WOOD.mid;
      ctx.beginPath();
      ctx.moveTo(-1, -1.0);
      ctx.lineTo(10.5, -2.6);
      ctx.lineTo(12.4, 0);
      ctx.lineTo(10.5, 2.6);
      ctx.lineTo(-1, 1.0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = WOOD.light;
      ctx.fillRect(2, -1.4, 7.5, 0.9);
    } else if (tier === 1) {
      // Swordsman: short forged iron sword
      ctx.rotate(isAttacking ? -1.45 + swingArc * 2.35 : -0.42);
      ctx.fillStyle = WOOD.dark;
      ctx.fillRect(-3.0, -0.8, 3.4, 1.6);
      ctx.strokeStyle = STEEL.mid;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0.8, -3.0);
      ctx.lineTo(0.8, 3.0);
      ctx.stroke();
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.moveTo(1.2, -1.3);
      ctx.lineTo(11.8, -0.7);
      ctx.lineTo(14.2, 0);
      ctx.lineTo(11.8, 0.7);
      ctx.lineTo(1.2, 1.3);
      ctx.closePath();
      ctx.fill();
    } else if (tier === 2) {
      // Broadsword: long gleaming tapered steel broadsword
      ctx.rotate(isAttacking ? -1.55 + swingArc * 2.45 : -0.45);
      ctx.fillStyle = WOOD.dark;
      ctx.fillRect(-3.5, -0.85, 3.8, 1.7);
      ctx.strokeStyle = STEEL.light;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0.8, -3.6);
      ctx.lineTo(0.8, 3.6);
      ctx.stroke();
      ctx.fillStyle = STEEL.glint;
      ctx.beginPath();
      ctx.moveTo(1.4, -1.55);
      ctx.lineTo(15.5, -0.8);
      ctx.lineTo(18.6, 0);
      ctx.lineTo(15.5, 0.8);
      ctx.lineTo(1.4, 1.55);
      ctx.closePath();
      ctx.fill();
    } else {
      // Royal Guard: massive two-handed steel greatsword with antique-gold crossguard!
      ctx.rotate(isAttacking ? -1.75 + swingArc * 2.75 : -0.78);
      ctx.fillStyle = WOOD.deep;
      ctx.fillRect(-6.2, -1.0, 6.8, 2.0);
      ctx.strokeStyle = GOLD.light;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(1.0, -5.4);
      ctx.lineTo(1.0, 5.4);
      ctx.stroke();
      ctx.fillStyle = STEEL.glint;
      ctx.beginPath();
      ctx.moveTo(1.6, -2.0);
      ctx.lineTo(22.5, -1.1);
      ctx.lineTo(26.5, 0);
      ctx.lineTo(22.5, 1.1);
      ctx.lineTo(1.6, 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.mid;
      ctx.fillRect(2.0, 0.1, 20.0, 0.9);
    }
    if (swingArc > 0.45) {
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(3, 0, tier >= 3 ? 21 : 14, -0.7, 0.35);
      ctx.stroke();
    }
    ctx.restore();
  } else if (u.type === 'lancer') {
    // Tall iconic anti-cavalry polearm rising ~1.55x above body!
    const thrust = isAttacking ? swingArc * 7.5 : 0;
    const baseX = 2.5 + thrust * 0.4;
    const baseY = -2.0;
    const tipX = 11.5 + thrust;
    const tipY = tier >= 2 ? -42 : tier === 1 ? -39 : -35;

    drawTaperedSegment(ctx, 3.2, -10.0, 5.5 + thrust * 0.35, -7.2, 2.2, 1.5, armCol, armHi);
    ctx.strokeStyle = tier >= 1 ? WOOD.dark : WOOD.mid;
    ctx.lineWidth = tier >= 1 ? 2.3 : 1.95;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX - 3.5, baseY + 5);
    ctx.lineTo(tipX, tipY + 6.5);
    ctx.stroke();

    // Forged spearhead / elongated pike / towering axe-blade halberd
    ctx.fillStyle = tier >= 2 ? STEEL.glint : STEEL.light;
    ctx.beginPath();
    ctx.moveTo(tipX + 1.5, tipY - (tier >= 1 ? 5.5 : 2.5));
    ctx.lineTo(tipX + (tier >= 1 ? 4.4 : 3.4), tipY + 7.2);
    ctx.lineTo(tipX - 2.0, tipY + 7.2);
    ctx.closePath();
    ctx.fill();

    if (tier >= 2) {
      // Heavy steel halberd axe blade + rear spike
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.moveTo(tipX + 0.5, tipY + 4.5);
      ctx.quadraticCurveTo(tipX + 10.5, tipY + 6.5, tipX + 7.5, tipY + 16.0);
      ctx.lineTo(tipX - 0.5, tipY + 12.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = STEEL.mid;
      ctx.beginPath();
      ctx.moveTo(tipX - 1.0, tipY + 6.8);
      ctx.lineTo(tipX - 6.8, tipY + 9.2);
      ctx.lineTo(tipX - 1.0, tipY + 11.0);
      ctx.closePath();
      ctx.fill();
    } else if (tier === 1) {
      // Narrow steel glaive edge
      ctx.fillStyle = STEEL.mid;
      ctx.beginPath();
      ctx.moveTo(tipX + 1.0, tipY + 4.0);
      ctx.lineTo(tipX + 5.8, tipY + 8.5);
      ctx.lineTo(tipX + 1.0, tipY + 11.5);
      ctx.closePath();
      ctx.fill();
    }

    // Fluttering faction pennant tassel (large gilded pennant on Polearm Master!)
    if (tier >= 1) {
      ctx.fillStyle = ramp.sunlit;
      ctx.strokeStyle = tier >= 2 ? GOLD.light : ramp.deep;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(tipX - 1.5, tipY + 11.0);
      ctx.lineTo(tipX - (tier >= 2 ? 14 : 8.5), tipY + 14.5 + wave);
      ctx.lineTo(tipX - 2.2, tipY + (tier >= 2 ? 19.0 : 15.8));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (u.type === 'bowman' || u.type === 'warbow') {
    const isCrossbow = u.type === 'bowman' && tier >= 1;
    const isArbalest = u.type === 'bowman' && tier >= 2;
    const isWarbow = u.type === 'warbow';
    const pull = isAttacking
      ? windupCycle < 0.78
        ? windupCycle / 0.78
        : Math.max(0, 1 - (windupCycle - 0.78) * 6)
      : 0.1;

    drawTaperedSegment(ctx, 3.0, -9.8, 8.2, -9.2, 2.0, 1.4, armCol, armHi);
    ctx.save();
    ctx.translate(7.6, -9.4);

    if (isCrossbow) {
      // Unmistakable horizontal wooden-and-steel crossbow -> heavy steel-prodded arbalest!
      const stockLen = isArbalest ? 13.5 : 10.5;
      ctx.strokeStyle = isArbalest ? WOOD.deep : WOOD.mid;
      ctx.lineWidth = isArbalest ? 3.2 : 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 1);
      ctx.lineTo(stockLen, -1);
      ctx.stroke();
      if (isArbalest) {
        ctx.strokeStyle = GOLD.light;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(stockLen + 1.8, -1, 2.2, 0, TWO_PI);
        ctx.stroke();
      }
      const prodSpan = isArbalest ? 9.8 : 7.6;
      ctx.strokeStyle = isArbalest ? STEEL.glint : STEEL.light;
      ctx.lineWidth = isArbalest ? 2.6 : 2.1;
      ctx.beginPath();
      ctx.moveTo(stockLen - 2, -prodSpan);
      ctx.quadraticCurveTo(stockLen + 2.6, -1, stockLen - 2, prodSpan - 1.5);
      ctx.stroke();
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(stockLen - 2, -prodSpan);
      ctx.lineTo(stockLen - 3 - pull * 7, -1);
      ctx.lineTo(stockLen - 2, prodSpan - 1.5);
      ctx.stroke();
      if (!isAttacking || windupCycle < 0.82) {
        ctx.strokeStyle = STEEL.glint;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(stockLen - 3 - pull * 7, -1);
        ctx.lineTo(stockLen + 6.5 - pull * 3, -1);
        ctx.stroke();
      }
    } else {
      // Tall curved wooden self-bow / extra-tall yew Highland Warbow!
      const span = isWarbow ? 16.5 : 12.2;
      ctx.strokeStyle = isWarbow ? '#A46A28' : WOOD.light;
      ctx.lineWidth = isWarbow ? 2.6 : 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(1.5, -span);
      ctx.quadraticCurveTo((isWarbow ? 11.2 : 9.6) - pull * 1.6, 0, 1.5, span);
      ctx.stroke();
      const nockX = 1.5 - pull * 7.8;
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(1.5, -span);
      ctx.lineTo(nockX, 0);
      ctx.lineTo(1.5, span);
      ctx.stroke();
      if (!isAttacking || windupCycle < 0.84) {
        ctx.strokeStyle = '#F5DDA2';
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(nockX, 0);
        ctx.lineTo(nockX + 14.5, 0);
        ctx.stroke();
        ctx.fillStyle = STEEL.glint;
        ctx.beginPath();
        ctx.moveTo(nockX + 16.8, 0);
        ctx.lineTo(nockX + 13.5, -1.8);
        ctx.lineTo(nockX + 13.5, 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ramp.bright;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(nockX, 0);
        ctx.lineTo(nockX - 2.4, -1.9);
        ctx.moveTo(nockX, 0);
        ctx.lineTo(nockX - 2.4, 1.9);
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (u.type === 'javelineer') {
    const wind = isAttacking ? (windupCycle < 0.74 ? windupCycle / 0.74 : 1) : 0;
    const released = isAttacking && windupCycle >= 0.76;
    drawTaperedSegment(ctx, 3.0, -10.0, 5.2, -13.5 + wind * 2.5, 2.1, 1.4, armCol, armHi);
    if (!released) {
      ctx.save();
      ctx.translate(4.8, -14.2 + wind * 2.0);
      ctx.rotate(isAttacking ? -0.45 + wind * 0.65 : -0.28);
      ctx.strokeStyle = WOOD.light;
      ctx.lineWidth = tier >= 1 ? 2.1 : 1.85;
      ctx.beginPath();
      ctx.moveTo(-10.5, 0);
      ctx.lineTo(13.5, 0);
      ctx.stroke();
      ctx.fillStyle = tier >= 1 ? STEEL.glint : STEEL.light;
      ctx.beginPath();
      ctx.moveTo(18.0, 0);
      ctx.lineTo(12.2, -2.0);
      ctx.lineTo(12.2, 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (u.type === 'matchlockMarksman') {
    // Long TWO-HANDED dark-walnut wooden-stocked iron arquebus / handgonne (ZERO pistols!)
    const kick = isAttacking && fireElapsed < 0.24 ? -(1 - fireElapsed / 0.24) * 3.0 : 0;
    drawTaperedSegment(ctx, 3.2, -9.8, 7.6 + kick, -8.5, 2.1, 1.4, armCol, armHi);
    ctx.save();
    ctx.translate(1.5 + kick, -8.8);
    ctx.rotate(isAttacking ? -0.06 : -0.18);
    // Dark walnut full shoulder stock & forend
    ctx.fillStyle = '#57331A';
    ctx.beginPath();
    ctx.moveTo(-6.5, 2.2);
    ctx.lineTo(-1.0, -0.5);
    ctx.lineTo(11.5, -0.8);
    ctx.lineTo(11.5, 1.4);
    ctx.lineTo(-1.2, 1.8);
    ctx.lineTo(-6.5, 4.4);
    ctx.closePath();
    ctx.fill();
    // Long forged-iron arquebus barrel + brass barrel bands
    ctx.fillStyle = STEEL.shadow;
    ctx.fillRect(-0.5, -2.3, 21.5, 2.1);
    ctx.fillStyle = STEEL.light;
    ctx.fillRect(0.0, -2.2, 20.5, 0.8);
    ctx.fillStyle = GOLD.light;
    ctx.fillRect(6.5, -2.4, 1.2, 3.2);
    ctx.fillRect(14.5, -2.4, 1.2, 2.5);
    // Glowing slow-match cord ember
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(2.5, -2.8, 1.2, 0, TWO_PI);
    ctx.fill();

    // Billowing white blackpowder smoke plume & ember flash on shot!
    if (isAttacking && fireElapsed < 0.3) {
      const p = fireElapsed / 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.90)';
      ctx.beginPath();
      ctx.arc(24 + p * 10, -2 - p * 5, 5.2 + p * 6.5, 0, TWO_PI);
      ctx.arc(21 + p * 6, -4 - p * 3, 3.6 + p * 4.5, 0, TWO_PI);
      ctx.fill();
      if (p < 0.45) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(21.5, -1.2, 4.5 * (1 - p * 2), 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(21.5, -1.2, 2.1 * (1 - p * 2), 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  } else if (u.type === 'hatchetWarden') {
    // Heavy crescent iron throwing hatchet held aloft
    const handX = 4.6 + swingArc * 2.5;
    const handY = -12.8 + swingArc * 4.5;
    drawTaperedSegment(ctx, 3.4, -10.2, handX, handY, 2.3, 1.6, armCol, armHi);
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(isAttacking ? -1.4 + swingArc * 2.4 : -0.55);
    ctx.strokeStyle = WOOD.mid;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.lineTo(0, -10.5);
    ctx.stroke();
    ctx.fillStyle = STEEL.light;
    ctx.beginPath();
    ctx.moveTo(0, -10.0);
    ctx.lineTo(6.8, -13.0);
    ctx.quadraticCurveTo(9.0, -8.5, 6.4, -4.5);
    ctx.lineTo(0, -6.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = STEEL.glint;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(6.6, -12.6);
    ctx.quadraticCurveTo(8.6, -8.5, 6.2, -4.8);
    ctx.stroke();
    ctx.restore();
  } else if (u.type === 'oathswornRaider') {
    // Broad gleaming Nordic greatsword
    const handX = 5.4 + swingArc * 2.4;
    const handY = -7.5 - swingArc * 2.0;
    drawTaperedSegment(ctx, 3.6, -10.5, handX, handY, 2.4, 1.6, armCol, armHi);
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(isAttacking ? -1.6 + swingArc * 2.55 : -0.55);
    ctx.fillStyle = WOOD.dark;
    ctx.fillRect(-3.6, -0.9, 4.0, 1.8);
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0.8, -4.0);
    ctx.lineTo(0.8, 4.0);
    ctx.stroke();
    ctx.fillStyle = STEEL.glint;
    ctx.beginPath();
    ctx.moveTo(1.4, -1.8);
    ctx.lineTo(16.8, -1.0);
    ctx.lineTo(20.0, 0);
    ctx.lineTo(16.8, 1.0);
    ctx.lineTo(1.4, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (u.type === 'swiftRunner' || u.type === 'obsidianWarden') {
    // Obsidian-edged hardwood warclub / jagged obsidian greatsword!
    const isBig = u.type === 'obsidianWarden';
    const handX = 5.2 + swingArc * 2.4;
    const handY = -8.0 - swingArc * 1.5;
    drawTaperedSegment(ctx, 3.4, -10.2, handX, handY, 2.2, 1.5, SKIN.mid, SKIN.sun);
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(isAttacking ? -1.5 + swingArc * 2.5 : -0.58);
    const len = isBig ? 19.5 : 13.5;
    ctx.fillStyle = WOOD.dark;
    ctx.fillRect(-1.4, -len, isBig ? 3.8 : 2.8, len + 2);
    ctx.fillStyle = WOOD.light;
    ctx.fillRect(-1.0, -len + 0.5, 1.2, len);
    // Gleaming volcanic obsidian teeth along both edges
    const teeth = isBig ? [-17.5, -14.0, -10.5, -7.0, -3.5] : [-12.0, -8.8, -5.6];
    ctx.fillStyle = '#1E293B';
    for (const ty of teeth) {
      ctx.fillRect(-3.2, ty, 2.1, 2.0);
      ctx.fillRect(isBig ? 2.0 : 1.2, ty, 2.1, 2.0);
    }
    ctx.fillStyle = '#94A3B8';
    for (const ty of teeth) {
      ctx.fillRect(-3.0, ty + 0.4, 0.8, 0.9);
      ctx.fillRect(isBig ? 3.1 : 2.3, ty + 0.4, 0.8, 0.9);
    }
    ctx.restore();
  } else if (u.type === 'powderSapper') {
    // Strapped smoking crimson-and-iron blackpowder keg with sizzling spark fuse!
    const spark = Math.sin(t * 24 + u.idlePhase) > 0;
    const kegX = 6.2;
    const kegY = -6.2;
    const kg = ctx.createLinearGradient(kegX - 5, kegY - 7, kegX + 6, kegY + 7);
    kg.addColorStop(0, '#DC2626');
    kg.addColorStop(0.55, '#991B1B');
    kg.addColorStop(1, '#581212');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.ellipse(kegX, kegY, 5.8, 7.6, 0.14, 0, TWO_PI);
    ctx.fill();
    // Forged iron barrel hoops
    ctx.strokeStyle = STEEL.light;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(kegX - 5.2, kegY - 3.4);
    ctx.lineTo(kegX + 5.2, kegY - 2.6);
    ctx.moveTo(kegX - 5.2, kegY + 2.8);
    ctx.lineTo(kegX + 5.2, kegY + 3.6);
    ctx.stroke();
    // Rope fuse & bright sizzling spark
    ctx.strokeStyle = '#D6B483';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(kegX + 1.5, kegY - 7.5);
    ctx.quadraticCurveTo(kegX + 4.5, kegY - 12.0, kegX + 2.5, kegY - 14.5);
    ctx.stroke();
    ctx.fillStyle = spark ? '#FEF9C3' : '#F97316';
    ctx.beginPath();
    ctx.arc(kegX + 2.5, kegY - 14.8, spark ? 3.8 : 2.3, 0, TWO_PI);
    ctx.fill();
    drawTaperedSegment(ctx, 2.5, -9.2, kegX - 1.5, kegY + 1.5, 2.0, 1.5, armCol, armHi);
  } else if (u.type === 'lorekeeper') {
    // Tall gleaming golden lantern staff with pulsing warm lantern halo!
    const stX = 7.4;
    const stTopY = -24.5;
    drawTaperedSegment(ctx, 3.0, -9.8, stX, -8.5, 2.1, 1.5, armCol, armHi);
    ctx.strokeStyle = GOLD.mid;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(stX, 11.5);
    ctx.lineTo(stX, stTopY);
    ctx.stroke();
    // Curved lantern crook
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(stX + 2.5, stTopY + 1.5, 2.6, Math.PI, 0);
    ctx.stroke();
    const pulse = 0.72 + 0.28 * Math.sin(t * 4.5 + u.idlePhase);
    ctx.fillStyle = `rgba(254, 240, 138, ${(0.36 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(stX + 4.8, stTopY + 4.2, 6.8, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(stX + 4.8, stTopY + 4.2, 2.7, 0, TWO_PI);
    ctx.fill();
  } else if (u.type === 'highSovereign') {
    // Upright gilded sovereign scepter held proudly!
    drawTaperedSegment(ctx, 3.6, -10.5, 7.6, -8.8, 2.3, 1.6, armCol, armHi);
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(7.8, 2.5);
    ctx.lineTo(8.8, -19.5);
    ctx.stroke();
    ctx.fillStyle = GOLD.glint;
    ctx.beginPath();
    ctx.arc(8.9, -20.8, 2.9, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = ramp.bright;
    ctx.beginPath();
    ctx.arc(8.9, -20.8, 1.3, 0, TWO_PI);
    ctx.fill();
  }

  ctx.restore(); // end torso
  ctx.restore(); // end unit
}

// ============================================================================
// 2. REALISTIC PAINTERLY TIER-SPECIFIC SIEGE ENGINE RENDERER
// ============================================================================

export function isPainterlySiegeUnit(type: UnitEntity['type']): boolean {
  return (
    type === 'ironcladRam' ||
    type === 'stoneHurler' ||
    type === 'boltThrower' ||
    type === 'fieldBombard' ||
    type === 'catapult'
  );
}

export function drawPainterlySiegeEngine(
  ctx: CanvasRenderingContext2D,
  u: UnitEntity,
  wx: number,
  wy: number,
  fCol: TeamColorDef,
  tier: number,
  elapsedTime: number,
  isMoving: boolean,
  isAttacking: boolean,
  fireElapsed: number,
  windupCycle: number,
): void {
  const ramp = getUnitHeraldicRamp(fCol);
  const dir = u.facingRight ? 1 : -1;
  const wheelAngle = u.stridePhase; // Strictly 0 when IDLE!
  const isUnpackedCat = u.type === 'catapult' && !u.packed;
  const rumbleY = isMoving && !isUnpackedCat ? Math.sin(u.stridePhase * 2.0) * 0.7 : 0;
  const wave = Math.sin(elapsedTime * 5.2 + u.idlePhase) * 2.2;

  let offsetX = 0;
  let tilt = isMoving && !isUnpackedCat ? Math.sin(u.stridePhase) * 0.015 : 0;
  if (isAttacking) {
    if (u.type === 'fieldBombard') {
      if (fireElapsed < 0.16) {
        const kick = fireElapsed / 0.16;
        offsetX = -7.0 * kick;
        tilt = -0.05 * kick;
      } else if (fireElapsed < 0.65) {
        const rec = 1 - (fireElapsed - 0.16) / 0.49;
        offsetX = -7.0 * rec * rec;
        tilt = -0.05 * rec * rec;
      }
    } else if (u.type === 'ironcladRam' && fireElapsed < 0.22) {
      offsetX = Math.sin((fireElapsed / 0.22) * Math.PI) * 2.4;
    } else if (u.type === 'stoneHurler' && fireElapsed < 0.22) {
      tilt = Math.sin((fireElapsed / 0.22) * Math.PI) * 0.055;
    }
  }

  ctx.save();
  if (u.dying) ctx.globalAlpha = Math.max(0, u.deathTimer / 0.85);
  ctx.translate(wx + offsetX * dir, wy + rumbleY);
  ctx.scale(dir, 1);
  if (tilt !== 0) ctx.rotate(tilt);

  if (u.type === 'ironcladRam') {
    // Heavy wheeled oak battering-ram pent-house with iron-ribbed roof, bolted faction shields & lunging bronze ram!
    let beamExt = 0;
    if (isAttacking) {
      if (fireElapsed < 0.2) beamExt = (1 - fireElapsed / 0.2) * 12.0;
      else if (windupCycle > 0.55) beamExt = -((windupCycle - 0.55) / 0.45) * 6.5;
    }

    // Far wheels
    drawPainterlySpokedWheel(ctx, -14, -7, 6.5, wheelAngle, true);
    drawPainterlySpokedWheel(ctx, 13, -7, 6.5, wheelAngle, true);

    // Suspended oak battering beam + cast-bronze ram head protruding from front!
    ctx.save();
    ctx.translate(16 + beamExt, -15);
    ctx.fillStyle = WOOD.mid;
    ctx.fillRect(-16, -3.6, 24, 7.2);
    ctx.fillStyle = WOOD.light;
    ctx.fillRect(-16, -3.6, 24, 2.2);
    // Sculpted gilded bronze ram head cap
    const ramG = ctx.createLinearGradient(7, -5, 17, 5);
    ramG.addColorStop(0, GOLD.glint);
    ramG.addColorStop(0.5, GOLD.mid);
    ramG.addColorStop(1, GOLD.deep);
    ctx.fillStyle = ramG;
    ctx.beginPath();
    ctx.moveTo(7, -5.0);
    ctx.lineTo(16, -3.4);
    ctx.lineTo(17.5, 0);
    ctx.lineTo(16, 3.4);
    ctx.lineTo(7, 5.0);
    ctx.closePath();
    ctx.fill();
    if (isAttacking && fireElapsed < 0.16) {
      ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - fireElapsed / 0.16).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(17, 0, 5 + fireElapsed * 42, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
    ctx.restore();

    // Heavy timber side chassis
    const bodyG = ctx.createLinearGradient(-22, -26, 20, -6);
    bodyG.addColorStop(0, WOOD.mid);
    bodyG.addColorStop(1, WOOD.deep);
    ctx.fillStyle = bodyG;
    ctx.fillRect(-22, -20, 42, 13);

    // Pitched iron-sheathed pent-house protective roof
    const roofG = ctx.createLinearGradient(-24, -36, 22, -18);
    roofG.addColorStop(0, STEEL.light);
    roofG.addColorStop(0.5, STEEL.mid);
    roofG.addColorStop(1, STEEL.deep);
    ctx.fillStyle = roofG;
    ctx.beginPath();
    ctx.moveTo(-25, -19);
    ctx.lineTo(-16, -35);
    ctx.lineTo(18, -35);
    ctx.lineTo(24, -19);
    ctx.closePath();
    ctx.fill();

    // Heavy riveted iron roof ribs & central ridge cap
    ctx.strokeStyle = STEEL.deep;
    ctx.lineWidth = 1.6;
    for (const rx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(rx - 2, -35);
      ctx.lineTo(rx + 2, -19);
      ctx.stroke();
    }
    ctx.fillStyle = ramp.sunlit;
    ctx.fillRect(-16, -35, 34, 3.6);

    // Three bolted faction shields along the timber side flank
    for (const sx of [-11, 0, 11]) {
      ctx.fillStyle = ramp.mid;
      ctx.beginPath();
      ctx.arc(sx, -13, 4.2, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = STEEL.light;
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // Near wheels
    drawPainterlySpokedWheel(ctx, -16, -6, 7.0, wheelAngle, true);
    drawPainterlySpokedWheel(ctx, 11, -6, 7.0, wheelAngle, true);
  } else if (u.type === 'stoneHurler') {
    // Tier 0: Stone Hurler (oak frame) -> Tier 1: Iron Hurler (iron-plated frame & arm) -> Tier 2: Great Hurler (armored gilded chassis, shield prow & blazing boulder!)
    const sc = tier === 2 ? 1.12 : tier === 1 ? 1.05 : 0.98;
    ctx.scale(sc, sc);

    // Far wheels
    drawPainterlySpokedWheel(ctx, -15, -7, 6.6, wheelAngle, tier >= 1);
    drawPainterlySpokedWheel(ctx, 14, -7, 6.6, wheelAngle, tier >= 1);

    // Animated throwing arm whipping forward on boulder launch, winching back smoothly!
    let armAngle = -0.82;
    if (isAttacking) {
      if (fireElapsed < 0.18) {
        armAngle = -0.88 + (fireElapsed / 0.18) * 1.72;
      } else {
        const tReset = Math.min(1, (fireElapsed - 0.18) / 0.65);
        armAngle = 0.84 - tReset * 1.72;
      }
    }
    ctx.save();
    ctx.translate(-3, -15);
    ctx.rotate(armAngle);
    ctx.strokeStyle = tier >= 1 ? STEEL.mid : WOOD.mid;
    ctx.lineWidth = tier >= 2 ? 4.2 : 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -29);
    ctx.stroke();
    // Boulder cup
    ctx.fillStyle = tier >= 2 ? GOLD.mid : tier === 1 ? STEEL.light : WOOD.light;
    ctx.beginPath();
    ctx.arc(0, -30, tier >= 2 ? 5.8 : 4.8, 0, TWO_PI);
    ctx.fill();
    // Loaded boulder visible while cocked
    if (!isAttacking || fireElapsed > 0.42) {
      ctx.fillStyle = tier >= 2 ? '#F97316' : '#94A3B8';
      ctx.beginPath();
      ctx.arc(0, -31.5, tier >= 2 ? 4.6 : 3.5, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = tier >= 2 ? '#FEF08A' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(-1.2, -32.6, 1.8, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // Heavy siege timber frame & padded crossbar stanchions
    const frameG = ctx.createLinearGradient(-22, -20, 22, -7);
    frameG.addColorStop(0, tier >= 2 ? '#47311E' : WOOD.light);
    frameG.addColorStop(1, WOOD.deep);
    ctx.fillStyle = frameG;
    ctx.fillRect(-21, -16, 42, 9.5);
    // Upright A-frame stop stanchions
    ctx.strokeStyle = tier >= 1 ? STEEL.mid : WOOD.dark;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(5, -15);
    ctx.lineTo(9, -31);
    ctx.lineTo(17, -15);
    ctx.stroke();
    ctx.fillStyle = tier >= 2 ? GOLD.light : ramp.sunlit;
    ctx.fillRect(5, -32, 8.5, 3.2);

    // Tier 1 & 2 iron-plated chassis armor + Tier 2 front armored prow shield
    if (tier >= 1) {
      ctx.fillStyle = tier >= 2 ? STEEL.light : STEEL.mid;
      ctx.fillRect(-19, -15.5, 38, 4.0);
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-16, -11.5, 32, 3.6);
    } else {
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-14, -14, 24, 3.2);
    }
    if (tier >= 2) {
      // Heavy sloped front shield prow with gold trim on Great Hurler
      ctx.fillStyle = STEEL.shadow;
      ctx.beginPath();
      ctx.moveTo(18, -24);
      ctx.lineTo(25, -18);
      ctx.lineTo(23, -6);
      ctx.lineTo(17, -8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = GOLD.light;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Tall fluttering faction pennant on rear frame
    ctx.strokeStyle = tier >= 2 ? GOLD.light : WOOD.light;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-19, -15);
    ctx.lineTo(-19, -36 - tier * 3);
    ctx.stroke();
    ctx.fillStyle = ramp.sunlit;
    ctx.beginPath();
    ctx.moveTo(-19, -36 - tier * 3);
    ctx.lineTo(-32 - tier * 2, -32 - tier * 3 + wave);
    ctx.lineTo(-19, -28 - tier * 3);
    ctx.closePath();
    ctx.fill();

    // Near spoked wheels
    drawPainterlySpokedWheel(ctx, -16, -6, 7.2, wheelAngle, tier >= 1);
    drawPainterlySpokedWheel(ctx, 13, -6, 7.2, wheelAngle, tier >= 1);
  } else if (u.type === 'boltThrower') {
    // Tier 0: Bolt Thrower (oak torsion ballista) -> Tier 1: Heavy Bolt Thrower (armored heraldic mantlet shield & twin steel coils!)
    const isHeavy = tier >= 1;
    drawPainterlySpokedWheel(ctx, -12, -6.5, 5.8, wheelAngle, isHeavy);
    drawPainterlySpokedWheel(ctx, 11, -6.5, 5.8, wheelAngle, isHeavy);

    // Timber carriage stock & elevated slider rail
    ctx.fillStyle = isHeavy ? '#4A2F1B' : WOOD.mid;
    ctx.fillRect(-18, -14, 35, 6.5);
    ctx.fillStyle = isHeavy ? STEEL.mid : WOOD.light;
    ctx.fillRect(-14, -22, 34, 4.5);
    ctx.fillStyle = ramp.mid;
    ctx.fillRect(-14, -13, 28, 3.0);

    // Torsion frame & sweeping prod bow arms
    ctx.strokeStyle = isHeavy ? STEEL.light : WOOD.dark;
    ctx.lineWidth = isHeavy ? 3.2 : 2.5;
    ctx.beginPath();
    ctx.moveTo(14, -29);
    ctx.quadraticCurveTo(20, -20, 14, -11);
    ctx.stroke();
    if (isHeavy) {
      // Twin gleaming steel torsion drums + sloped heraldic iron front mantlet shield!
      ctx.fillStyle = GOLD.light;
      ctx.fillRect(12, -26, 4.2, 12);
      ctx.fillStyle = ramp.sunlit;
      ctx.beginPath();
      ctx.moveTo(18, -28);
      ctx.lineTo(24, -23);
      ctx.lineTo(23, -8);
      ctx.lineTo(17, -10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = GOLD.light;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Cranking bowstring & heavy iron bolt on rail
    const pull = isAttacking
      ? fireElapsed < 0.16
        ? 0
        : Math.min(1, (fireElapsed - 0.16) / 0.65)
      : 0.72;
    const nockX = 12 - pull * 13;
    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(14, -29);
    ctx.lineTo(nockX, -20);
    ctx.lineTo(14, -11);
    ctx.stroke();
    if (!isAttacking || fireElapsed > 0.2) {
      ctx.strokeStyle = isHeavy ? GOLD.glint : STEEL.glint;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(nockX, -20);
      ctx.lineTo(nockX + 19, -20);
      ctx.stroke();
      ctx.fillStyle = STEEL.glint;
      ctx.beginPath();
      ctx.moveTo(nockX + 22, -20);
      ctx.lineTo(nockX + 17.5, -22.2);
      ctx.lineTo(nockX + 17.5, -17.8);
      ctx.closePath();
      ctx.fill();
    }

    drawPainterlySpokedWheel(ctx, -13, -5.5, 6.2, wheelAngle, isHeavy);
    drawPainterlySpokedWheel(ctx, 10, -5.5, 6.2, wheelAngle, isHeavy);
  } else if (u.type === 'fieldBombard') {
    // Heavy cast-bronze medieval bombard cannon on iron-banded oak artillery carriage!
    const recoilWheel = offsetX * 0.14;
    drawPainterlySpokedWheel(ctx, -6, -8.5, 8.2, wheelAngle + recoilWheel, true);

    // Heavy oak artillery trail & iron cheek brackets
    ctx.fillStyle = WOOD.dark;
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.lineTo(-19, -14);
    ctx.lineTo(14, -18);
    ctx.lineTo(15, -9);
    ctx.lineTo(-18, -3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ramp.mid;
    ctx.fillRect(-16, -11, 22, 3.6);

    // Stacked iron cannonballs nestled near trail
    ctx.fillStyle = '#1E293B';
    for (const [bx, by] of [[-21, -2.5], [-17, -2.5], [-19, -5.5]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, TWO_PI);
      ctx.fill();
    }

    // Thick tapered cast-bronze bombard cannon barrel with raised reinforcing bands!
    ctx.save();
    ctx.translate(-2, -19);
    ctx.rotate(-0.14);
    const bGrad = ctx.createLinearGradient(0, -6, 0, 6);
    bGrad.addColorStop(0, GOLD.glint);
    bGrad.addColorStop(0.28, '#C2913E');
    bGrad.addColorStop(0.7, '#7B5724');
    bGrad.addColorStop(1, '#422C10');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(-12, -5.2);
    ctx.lineTo(24, -4.4);
    ctx.lineTo(26, -5.4);
    ctx.lineTo(27.5, -5.0);
    ctx.lineTo(27.5, 5.0);
    ctx.lineTo(26, 5.4);
    ctx.lineTo(24, 4.4);
    ctx.lineTo(-12, 5.2);
    ctx.closePath();
    ctx.fill();
    // Cascabel knob & raised bronze reinforcing rings
    ctx.fillStyle = GOLD.mid;
    ctx.beginPath();
    ctx.arc(-14, 0, 2.8, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = GOLD.light;
    for (const rx of [-5, 4, 14, 23]) {
      ctx.fillRect(rx, -5.3, 2.0, 10.6);
    }

    // Billowing blackpowder blast & white smoke plume on shot!
    if (isAttacking && fireElapsed < 0.36) {
      const p = fireElapsed / 0.36;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.90)';
      ctx.beginPath();
      ctx.arc(32 + p * 16, -p * 7, 7 + p * 11, 0, TWO_PI);
      ctx.arc(28 + p * 10, -4 - p * 4, 5 + p * 8, 0, TWO_PI);
      ctx.fill();
      if (p < 0.4) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(28.5, 0, 7.2 * (1 - p * 2), 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(28.5, 0, 3.6 * (1 - p * 2), 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // Near artillery wheel + waving rear artillery banner
    drawPainterlySpokedWheel(ctx, 5, -7.5, 8.6, wheelAngle + recoilWheel, true);
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.lineTo(-18, -32);
    ctx.stroke();
    ctx.fillStyle = ramp.sunlit;
    ctx.beginPath();
    ctx.moveTo(-18, -32);
    ctx.lineTo(-31, -28 + wave);
    ctx.lineTo(-18, -24);
    ctx.closePath();
    ctx.fill();
  } else if (u.type === 'catapult') {
    if (!isUnpackedCat) {
      // PACKED Counterweight Catapult: long folded oak transport wagon on 4 visibly rotating spoked wheels
      drawPainterlySpokedWheel(ctx, -16, -7, 6.8, wheelAngle, true);
      drawPainterlySpokedWheel(ctx, 15, -7, 6.8, wheelAngle, true);

      ctx.fillStyle = WOOD.mid;
      ctx.fillRect(-25, -16, 50, 8.5);
      ctx.fillStyle = WOOD.light;
      ctx.fillRect(-25, -16, 50, 2.5);
      // Folded timber beams & lashed sling arm
      ctx.fillStyle = WOOD.dark;
      ctx.fillRect(-28, -22, 54, 5.2);
      ctx.fillStyle = STEEL.mid;
      ctx.fillRect(-10, -24, 18, 9.0);
      ctx.fillStyle = ramp.sunlit;
      ctx.fillRect(-18, -14, 36, 4.0);
      drawPainterlySpokedWheel(ctx, -18, -6, 7.4, wheelAngle, true);
      drawPainterlySpokedWheel(ctx, 13, -6, 7.4, wheelAngle, true);
    } else {
      // UNPACKED Counterweight Catapult: towering A-frame medieval siege engine with dropping counterweight box!
      // Heavy anchored timber sill platform
      ctx.fillStyle = WOOD.dark;
      ctx.fillRect(-28, -8, 56, 7.5);
      ctx.fillStyle = WOOD.light;
      ctx.fillRect(-28, -8, 56, 2.2);
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(-22, -6.5, 44, 3.6);

      // Rear A-frame truss
      ctx.strokeStyle = WOOD.deep;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-16, -7);
      ctx.lineTo(-2, -46);
      ctx.lineTo(14, -7);
      ctx.stroke();

      // Long swinging timber sling arm & heavy hinged counterweight box
      let beamAngle = -1.05;
      if (isAttacking) {
        if (fireElapsed < 0.2) {
          beamAngle = -1.05 + (fireElapsed / 0.2) * 1.92;
        } else {
          const tReset = Math.min(1, (fireElapsed - 0.2) / 0.65);
          beamAngle = 0.87 - tReset * 1.92;
        }
      }
      ctx.save();
      ctx.translate(0, -44);
      ctx.save();
      ctx.rotate(beamAngle);
      ctx.strokeStyle = WOOD.light;
      ctx.lineWidth = 4.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -36);
      ctx.stroke();
      // Sling pouch & boulder at tip when cocked
      if (!isAttacking || fireElapsed > 0.52) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(0, -37.5, 4.4, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(-1.2, -38.5, 1.8, 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();

      // Heavy iron-banded stone-filled counterweight box hanging vertically from short end!
      const cwX = -Math.sin(beamAngle) * 14;
      const cwY = Math.cos(beamAngle) * 14;
      ctx.fillStyle = WOOD.mid;
      ctx.fillRect(cwX - 7.5, cwY, 15, 12.5);
      ctx.fillStyle = STEEL.mid;
      ctx.fillRect(cwX - 7.5, cwY + 2, 15, 2.2);
      ctx.fillRect(cwX - 7.5, cwY + 9, 15, 2.2);
      ctx.fillStyle = ramp.sunlit;
      ctx.fillRect(cwX - 5.5, cwY + 4.5, 11, 4.0);
      ctx.restore();

      // Front A-frame oak truss with cross braces & iron axle hub
      ctx.strokeStyle = WOOD.mid;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-18, -5);
      ctx.lineTo(0, -45);
      ctx.lineTo(18, -5);
      ctx.moveTo(-10, -24);
      ctx.lineTo(10, -24);
      ctx.stroke();
      ctx.fillStyle = STEEL.light;
      ctx.beginPath();
      ctx.arc(0, -44, 3.4, 0, TWO_PI);
      ctx.fill();

      // Tall fluttering faction standard atop truss
      ctx.strokeStyle = GOLD.light;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-22, -7);
      ctx.lineTo(-22, -36);
      ctx.stroke();
      ctx.fillStyle = ramp.sunlit;
      ctx.beginPath();
      ctx.moveTo(-22, -36);
      ctx.lineTo(-37, -31 + wave);
      ctx.lineTo(-22, -26);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

// ============================================================================
// 3. REALISTIC PAINTERLY TIER-SPECIFIC NAVAL VESSEL RENDERER
// ============================================================================

export function drawPainterlyNavalVessel(
  ctx: CanvasRenderingContext2D,
  u: UnitEntity,
  wx: number,
  wy: number,
  fCol: TeamColorDef,
  tier: number,
  elapsedTime: number,
  isMoving: boolean,
  isAttacking: boolean,
  fireElapsed: number,
): void {
  const ramp = getUnitHeraldicRamp(fCol);
  const dir = u.facingRight ? 1 : -1;
  const shipMoving = isMoving && u.measuredSpeed > 0.08;
  const bobY = shipMoving
    ? Math.sin(elapsedTime * 3.1 + u.idlePhase) * 1.9
    : Math.sin(elapsedTime * 1.85 + u.idlePhase) * 1.0;

  // Trailing white V-wake ONLY while sailing
  if (shipMoving) {
    const bx = -Math.cos(u.visualAngle);
    const by = -Math.sin(u.visualAngle);
    const px = -by;
    const py = bx;
    const wakeLen = u.type === 'bombardCaravel' || u.type === 'transportBarge' ? 32 : 24;
    const wakeSpread = u.type === 'bombardCaravel' || u.type === 'transportBarge' ? 13 : 9.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wx + bx * 6, wy + 2 + by * 3);
    ctx.lineTo(wx + bx * wakeLen + px * wakeSpread, wy + 2 + by * wakeLen * 0.75 + py * wakeSpread * 0.6);
    ctx.moveTo(wx + bx * 6, wy + 2 + by * 3);
    ctx.lineTo(wx + bx * wakeLen - px * wakeSpread, wy + 2 + by * wakeLen * 0.75 - py * wakeSpread * 0.6);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  if (u.dying) {
    ctx.globalAlpha = Math.max(0, u.deathTimer / 0.55);
    ctx.translate(wx, wy + (1 - u.deathTimer / 0.55) * 14);
    ctx.rotate(0.28 * (1 - u.deathTimer / 0.55));
  } else {
    ctx.translate(wx, wy + bobY);
    const rockPitch = shipMoving
      ? u.bankAngle + Math.sin(elapsedTime * 2.5 + u.idlePhase) * 0.03
      : Math.sin(elapsedTime * 1.5 + u.idlePhase) * 0.014;
    ctx.rotate(rockPitch);
  }
  ctx.scale(dir, 1);

  const drawHull = (len: number, hullH: number, topCol: string, botCol: string) => {
    const hg = ctx.createLinearGradient(-len, -hullH, len, 4);
    hg.addColorStop(0, topCol);
    hg.addColorStop(0.55, botCol);
    hg.addColorStop(1, '#2D1A0C');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-len, -2);
    ctx.quadraticCurveTo(0, 6, len + 5, -4);
    ctx.lineTo(len + 1, -hullH);
    ctx.lineTo(-len + 1, -hullH);
    ctx.closePath();
    ctx.fill();
    // Sunlit oak gunwale trim
    ctx.strokeStyle = WOOD.light;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-len + 1, -hullH);
    ctx.lineTo(len + 1, -hullH);
    ctx.stroke();
    // Crisp faction waterline stripe
    ctx.fillStyle = ramp.sunlit;
    ctx.fillRect(-len + 2, -hullH + 2.8, len * 2 - 2, Math.min(4.2, hullH * 0.28));
  };

  const drawSail = (
    mx: number,
    botY: number,
    topY: number,
    sailW: number,
    gilded = false,
  ) => {
    ctx.strokeStyle = WOOD.deep;
    ctx.lineWidth = gilded ? 2.4 : 2.0;
    ctx.beginPath();
    ctx.moveTo(mx, botY + 4);
    ctx.lineTo(mx, topY);
    ctx.stroke();

    const sg = ctx.createLinearGradient(mx - sailW, topY, mx + sailW, botY);
    sg.addColorStop(0, '#FFFDF6');
    sg.addColorStop(0.6, '#EFE2C5');
    sg.addColorStop(1, '#CBB894');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(mx - sailW + 1, topY + 4);
    ctx.quadraticCurveTo(mx + 3, topY + 6.5, mx + sailW + 1, topY + 4);
    ctx.lineTo(mx + sailW + 2, botY - 2);
    ctx.quadraticCurveTo(mx + 3, botY + 1, mx - sailW + 1, botY - 3);
    ctx.closePath();
    ctx.fill();

    // Bold horizontal faction cloth band across sail
    ctx.fillStyle = ramp.mid;
    ctx.fillRect(mx - sailW + 1.5, (topY + botY) * 0.5 - 2.5, sailW * 2, gilded ? 5.2 : 4.2);
    if (gilded) {
      ctx.fillStyle = GOLD.light;
      ctx.fillRect(mx - sailW + 1.5, (topY + botY) * 0.5 - 3.8, sailW * 2, 1.3);
      ctx.fillRect(mx - sailW + 1.5, (topY + botY) * 0.5 + 2.7, sailW * 2, 1.3);
    }
    // Topmast pennant
    ctx.fillStyle = gilded ? GOLD.light : ramp.sunlit;
    ctx.beginPath();
    ctx.moveTo(mx, topY);
    ctx.lineTo(mx + (gilded ? 12 : 9), topY + 2.8);
    ctx.lineTo(mx, topY + 5.5);
    ctx.closePath();
    ctx.fill();
  };

  if (u.type === 'fishingSkiff') {
    drawHull(15, 9, WOOD.light, WOOD.mid);
    ctx.strokeStyle = WOOD.deep;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-1, -8);
    ctx.lineTo(-1, -34);
    ctx.stroke();
    ctx.fillStyle = '#FAF2DC';
    ctx.beginPath();
    ctx.moveTo(-1, -33);
    ctx.lineTo(14, -13);
    ctx.lineTo(-1, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ramp.mid;
    ctx.fillRect(-1, -21, 8.5, 3.0);
    // Trailing woven fishing net
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(-18, -1);
    ctx.lineTo(-10, -1);
    ctx.stroke();
  } else if (u.type === 'merchantBrig') {
    drawHull(20, 12, '#87542D', '#593418');
    // Deck gold chests & cargo crates
    ctx.fillStyle = GOLD.light;
    ctx.fillRect(-11, -15.5, 7, 4.2);
    ctx.fillRect(3, -15.5, 6.5, 4.2);
    drawSail(-7, -14, -37, 7, false);
    drawSail(7, -14, -34, 6.5, false);
  } else if (u.type === 'transportBarge') {
    drawHull(22, 12, '#84522B', '#553217');
    // Broad planked deck + front landing boarding ramp
    ctx.fillStyle = WOOD.pale;
    ctx.fillRect(-16, -13.5, 33, 4.0);
    ctx.fillStyle = GOLD.mid;
    ctx.fillRect(18, -14.5, 7.5, 6.5);
    drawSail(-2, -16, -44, 12, false);
  } else if (u.type === 'warCutter') {
    // Tier 0 War Cutter -> Tier 1 Battle Cutter (raised deck towers + 2 masts) -> Tier 2 Royal Caravel (3 masts + gilded deck towers + cannon ports!)
    const len = tier === 2 ? 29 : tier === 1 ? 24 : 19;
    const hullH = tier === 2 ? 16 : tier === 1 ? 13 : 10;
    drawHull(len, hullH, tier === 2 ? '#6E4222' : '#8A562F', '#4A2912');

    if (tier === 0) {
      const oarSweep = shipMoving ? Math.sin(u.stridePhase) * 3.5 : 0;
      const oarLift = shipMoving ? Math.max(0, Math.cos(u.stridePhase)) * -1.8 : -1.5;
      ctx.strokeStyle = WOOD.pale;
      ctx.lineWidth = 1.25;
      for (let ox = -11; ox <= 11; ox += 5.5) {
        ctx.beginPath();
        ctx.moveTo(ox, -6);
        ctx.lineTo(ox - 3.5 + oarSweep, 2.5 + oarLift);
        ctx.stroke();
      }
    }
    // Bowsprit
    ctx.strokeStyle = WOOD.deep;
    ctx.lineWidth = tier >= 2 ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.moveTo(len, -hullH + 1);
    ctx.lineTo(len + (tier === 2 ? 12 : 8), -hullH - (tier === 2 ? 9 : 6));
    ctx.stroke();

    if (tier >= 1) {
      const sternH = tier === 2 ? 12 : 8;
      const prowH = tier === 2 ? 8 : 5;
      ctx.fillStyle = tier === 2 ? '#593318' : '#704423';
      ctx.fillRect(-len, -hullH - sternH, tier === 2 ? 16 : 12, sternH + 1);
      ctx.fillRect(len - (tier === 2 ? 11 : 8), -hullH - prowH, tier === 2 ? 12 : 9, prowH + 1);
      ctx.strokeStyle = tier === 2 ? GOLD.light : GOLD.mid;
      ctx.lineWidth = tier === 2 ? 1.4 : 1.0;
      ctx.strokeRect(-len, -hullH - sternH, tier === 2 ? 16 : 12, sternH + 1);
      ctx.strokeRect(len - (tier === 2 ? 11 : 8), -hullH - prowH, tier === 2 ? 12 : 9, prowH + 1);
    }

    if (tier === 2) {
      for (let px = -14; px <= 14; px += 7) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(px - 2.2, -hullH + 7.5, 4.4, 3.6);
        ctx.fillStyle = GOLD.light;
        ctx.fillRect(px - 1.2, -hullH + 8.3, 3.6, 1.8);
      }
      drawSail(-13, -hullH - 6, -48, 8, true);
      drawSail(0, -hullH - 4, -58, 10, true);
      drawSail(13, -hullH - 5, -45, 7.5, true);
    } else if (tier === 1) {
      drawSail(-7, -hullH - 4, -44, 8, false);
      drawSail(8, -hullH - 3, -49, 8.5, false);
    } else {
      drawSail(0, -hullH - 3, -41, 8.5, false);
    }
  } else if (u.type === 'flameBarge') {
    // Tier 0 Flame Barge -> Tier 1 Brimstone Barge (ironclad roof + wider bronze siphon) -> Tier 2 Swift Flame Barge (gilded ram hull + twin speed lateen sails!)
    const glow = 0.72 + 0.28 * Math.sin(elapsedTime * 12);
    const len = tier === 2 ? 26 : tier === 1 ? 24 : 21;
    drawHull(len, 13, tier >= 1 ? '#586472' : '#73808E', '#333C46');

    // Armored turtleback deckhouse
    ctx.fillStyle = tier === 2 ? '#475569' : WOOD.dark;
    ctx.beginPath();
    ctx.moveTo(-len * 0.72, -13);
    ctx.lineTo(-len * 0.44, -24 - tier * 1.5);
    ctx.lineTo(len * 0.48, -24 - tier * 1.5);
    ctx.lineTo(len * 0.72, -13);
    ctx.closePath();
    ctx.fill();
    if (tier >= 1) {
      ctx.fillStyle = tier === 2 ? GOLD.light : STEEL.light;
      ctx.fillRect(-len * 0.46, -24 - tier * 1.5, len * 0.94, 2.4);
    }

    // Cast-bronze Greek-fire siphon nozzle + blazing pilot flame!
    ctx.fillStyle = tier >= 1 ? GOLD.light : '#C26B22';
    ctx.fillRect(len * 0.4, -21, 14 + tier * 2, 5 + tier * 0.6);
    ctx.fillStyle = `rgba(251, 146, 60, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(len * 0.4 + 15 + tier * 2, -18.5, 4.8 + tier * 1.4, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(len * 0.4 + 15 + tier * 2, -18.5, 2.3 + tier * 0.5, 0, TWO_PI);
    ctx.fill();

    // Lateen sail (twin speed sails on Swift Flame Barge!)
    const masts = tier === 2 ? [-11, 2] : [-9];
    for (const mx of masts) {
      ctx.strokeStyle = WOOD.deep;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(mx, -23);
      ctx.lineTo(mx, -41 - tier * 2);
      ctx.stroke();
      ctx.fillStyle = tier === 2 ? '#FEF3C7' : '#F5E6C8';
      ctx.beginPath();
      ctx.moveTo(mx, -40 - tier * 2);
      ctx.lineTo(mx + 12, -26);
      ctx.lineTo(mx, -25);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(mx, -32, 6, 3.0);
    }
  } else if (u.type === 'powderSkiff') {
    // Tier 0 Powder Skiff (2 kegs) -> Tier 1 Blast Ketch (3 kegs + crimson warning sail) -> Tier 2 Grand Blast Ketch (5 brass kegs + twin sails!)
    const fuseFlash = Math.sin(elapsedTime * 22 + u.idlePhase) > 0;
    const len = tier === 2 ? 23 : tier === 1 ? 20 : 17;
    drawHull(len, 10 + tier, '#844A24', '#4B2812');

    const kegCount = tier === 2 ? 5 : tier === 1 ? 3 : 2;
    const startX = -((kegCount - 1) * 5.2) * 0.5 - 3;
    for (let k = 0; k < kegCount; k++) {
      const kx = startX + k * 5.2;
      const ky = k % 2 === 1 && tier === 2 ? -22 : -18;
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(kx, ky, 5.2, 7.6);
      ctx.fillStyle = tier >= 1 ? GOLD.light : STEEL.light;
      ctx.fillRect(kx, ky + 1.5, 5.2, 1.1);
      ctx.fillRect(kx, ky + 5.0, 5.2, 1.1);
    }

    const sailXs = tier === 2 ? [-5, 8] : [5];
    for (const sx of sailXs) {
      ctx.strokeStyle = WOOD.deep;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, -10);
      ctx.lineTo(sx, -31 - tier * 3);
      ctx.stroke();
      ctx.fillStyle = tier >= 1 ? '#FCA5A5' : '#FEE2E2';
      ctx.beginPath();
      ctx.moveTo(sx, -30 - tier * 3);
      ctx.lineTo(sx + 11, -14);
      ctx.lineTo(sx, -13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = ramp.mid;
      ctx.fillRect(sx, -21, 6, 2.8);
    }

    ctx.fillStyle = fuseFlash ? '#FEF9C3' : '#F97316';
    ctx.beginPath();
    ctx.arc(-len * 0.55, -21 - tier, fuseFlash ? 4.6 : 3.0, 0, TWO_PI);
    ctx.fill();
  } else if (u.type === 'bombardCaravel') {
    // Tier 0 Bombard Caravel (2 masts + single bronze prow bombard) -> Tier 1 Grand Bombard Caravel (3 gilded masts + twin heavy bronze bombards + towering stern deckhouse!)
    const isGrand = tier >= 1;
    const recoil = isAttacking && fireElapsed < 0.25 ? -(1 - fireElapsed / 0.25) * 4.5 : 0;
    const len = isGrand ? 31 : 27;
    drawHull(len, 16 + (isGrand ? 2 : 0), '#5B361B', '#331D0D');

    // Towering raised stern deck tower
    ctx.fillStyle = '#734522';
    ctx.fillRect(-len + 2, -26 - (isGrand ? 4 : 0), isGrand ? 19 : 16, isGrand ? 14 : 10);
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-len + 2, -26 - (isGrand ? 4 : 0), isGrand ? 19 : 16, isGrand ? 14 : 10);

    // Side broadside gun ports
    for (const gxOff of isGrand ? [-12, -4, 4, 12] : [-8, 0, 8]) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(gxOff - 2, -13, 4.2, 3.4);
      ctx.fillStyle = GOLD.light;
      ctx.fillRect(gxOff - 1, -12.2, 3.2, 1.6);
    }

    // Cast-bronze prow bombard cannon(s)
    ctx.save();
    ctx.translate(14 + recoil, -18);
    ctx.rotate(-0.2);
    ctx.fillStyle = GOLD.mid;
    ctx.fillRect(-4, -3.5, 19, 6.8);
    ctx.fillStyle = GOLD.glint;
    ctx.fillRect(-3, -3.0, 17, 1.8);
    if (isGrand) {
      ctx.fillStyle = GOLD.mid;
      ctx.fillRect(-2, -9.2, 17, 4.8);
      ctx.fillStyle = GOLD.glint;
      ctx.fillRect(-1, -8.8, 15, 1.4);
    }
    ctx.restore();

    if (isGrand) {
      drawSail(-14, -22, -56, 8.5, true);
      drawSail(0, -18, -62, 10, true);
      drawSail(13, -18, -50, 7.5, true);
    } else {
      drawSail(-11, -20, -54, 8.5, true);
      drawSail(5, -18, -50, 8.5, false);
    }
  } else if (u.type === 'dragonship') {
    // House Fjordmark unique longship with sculpted gilded dragon figurehead, oars & round gunwale shields!
    drawHull(27, 12, '#7B4724', '#4A2811');

    // Carved gilded dragon prow & curling tail stern
    ctx.strokeStyle = GOLD.light;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(24, -11);
    ctx.quadraticCurveTo(32, -23, 26, -30);
    ctx.lineTo(33, -27);
    ctx.moveTo(-24, -11);
    ctx.quadraticCurveTo(-31, -21, -25, -27);
    ctx.stroke();

    const oarSweep = shipMoving ? Math.sin(u.stridePhase) * 3.8 : 0;
    const oarLift = shipMoving ? Math.max(0, Math.cos(u.stridePhase)) * -2.2 : -2.0;
    ctx.strokeStyle = WOOD.pale;
    ctx.lineWidth = 1.3;
    for (let ox = -14; ox <= 14; ox += 7) {
      ctx.beginPath();
      ctx.moveTo(ox, -7);
      ctx.lineTo(ox - 4 + oarSweep, 2.5 + oarLift);
      ctx.stroke();
    }

    // Painted round shields lining gunwale
    for (let s = -16; s <= 16; s += 6.4) {
      ctx.fillStyle = Math.abs(Math.round(s)) % 2 === 0 ? ramp.sunlit : GOLD.light;
      ctx.beginPath();
      ctx.arc(s, -11, 2.7, 0, TWO_PI);
      ctx.fill();
    }

    // Vertically striped Norse square sail
    ctx.strokeStyle = WOOD.deep;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, -48);
    ctx.stroke();
    ctx.fillStyle = '#F7EFE0';
    ctx.beginPath();
    ctx.moveTo(-12, -43);
    ctx.quadraticCurveTo(2, -40, 13, -43);
    ctx.lineTo(11, -18);
    ctx.quadraticCurveTo(1, -15, -12, -19);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ramp.mid;
    ctx.fillRect(-9.5, -42, 4.2, 23);
    ctx.fillRect(0, -41, 4.2, 23);
    ctx.fillRect(7.5, -42, 3.6, 23);
    ctx.fillStyle = GOLD.light;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(13, -45);
    ctx.lineTo(0, -42);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// 4. REALISTIC PAINTERLY ARTICULATED WILDLIFE (HIGHLAND RAM, WILD STAG & HIGHLAND BOAR)
// ============================================================================

export function drawPainterlyWildlife(
  ctx: CanvasRenderingContext2D,
  w: WildlifeEntity,
  wx: number,
  wy: number,
  elapsedTime: number,
): void {
  const isMoving = w.alive && w.fsmState === 'MOVE';
  const dir = w.facingRight ? 1 : -1;
  const phase = w.stridePhase;
  const isStag = w.kind === 'stag';
  const isBoar = w.kind === 'wild_boar';
  const isCharging = isBoar && (w.aggroTimer ?? 0) > 0 && isMoving;
  const liftY = isMoving
    ? -Math.max(0, Math.sin(phase + 0.5)) * (isStag ? 2.4 : isCharging ? 1.6 : 1.0)
    : 0;
  const breathY =
    w.alive && !isMoving
      ? 1.007 + Math.sin(elapsedTime * IDLE_BREATH_FREQ + w.idlePhase) * 0.007
      : 1.0;

  // Soft feathered dark-olive contact shadow anchored strictly to ground plane
  const srx = Math.max(1, (isStag ? 14.5 : isBoar ? 13.5 : 11.5) * (1 + liftY * 0.025));
  const sry = Math.max(1, srx * 0.45);
  ctx.save();
  ctx.translate(wx, wy + 1.6);
  ctx.scale(srx, sry);
  const wSh = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
  wSh.addColorStop(0, 'rgba(20, 28, 14, 0.48)');
  wSh.addColorStop(0.55, 'rgba(20, 28, 14, 0.25)');
  wSh.addColorStop(1, 'rgba(20, 28, 14, 0)');
  ctx.fillStyle = wSh;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  ctx.save();
  if (!w.alive) {
    ctx.globalAlpha = 0.72;
    ctx.translate(wx, wy);
    ctx.scale(dir, 0.55);
  } else {
    ctx.translate(wx, wy + liftY);
    ctx.scale(dir, breathY);
    if (isMoving) {
      ctx.rotate(
        Math.sin(phase) * (isStag ? 0.055 : isCharging ? 0.06 : 0.03) +
          (isCharging ? 0.06 : 0),
      );
    }
  }

  const legA = isMoving ? Math.sin(phase) * (isStag ? 5.2 : isBoar ? 3.8 : 3.2) : 0;
  const legB = isMoving ? -legA : 0;

  if (isBoar) {
    // HIGHLAND BOAR: Stocky tusked russet-brown huntable with coarse dorsal bristles & curved pale-ivory tusks!
    // Far sturdy trotting legs
    drawTaperedSegment(ctx, -6.5, -7.8, -7.2 + legB, -0.4, 2.7, 1.5, '#2E1A0F');
    drawTaperedSegment(ctx, 6.0, -7.8, 6.6 + legA, -0.4, 2.8, 1.5, '#2E1A0F');

    // Short curled dark boar tail
    ctx.strokeStyle = '#3B2214';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11.2, -10.8);
    ctx.quadraticCurveTo(-14.2, -12.6, -13.0, -9.2);
    ctx.stroke();

    // Heavy arched muscular russet-brown torso (sunlit shoulder -> shaded belly)
    const boarG = ctx.createLinearGradient(-8, -19, 8, -6);
    boarG.addColorStop(0, '#8A5230');
    boarG.addColorStop(0.45, '#66381F');
    boarG.addColorStop(0.85, '#462413');
    boarG.addColorStop(1, '#2D170B');
    ctx.fillStyle = boarG;
    ctx.beginPath();
    ctx.moveTo(8.5, -16.2); // broad muscular shoulder hump
    ctx.bezierCurveTo(2.5, -18.2, -6.5, -16.8, -11.2, -13.5); // sloped back to haunch
    ctx.bezierCurveTo(-13.2, -10.8, -11.5, -6.8, -7.0, -6.4); // hindquarters
    ctx.bezierCurveTo(-1.0, -5.8, 5.2, -6.2, 9.6, -7.8); // heavy barrel chest
    ctx.bezierCurveTo(12.2, -9.5, 11.8, -14.5, 8.5, -16.2);
    ctx.closePath();
    ctx.fill();

    // Coarse dark-umber bristled dorsal ridge running along spine
    ctx.fillStyle = '#301A0E';
    ctx.beginPath();
    ctx.moveTo(-8.5, -15.2);
    ctx.lineTo(-5.5, -17.0);
    ctx.lineTo(-2.5, -16.8);
    ctx.lineTo(0.8, -18.6);
    ctx.lineTo(4.2, -17.8);
    ctx.lineTo(7.2, -17.4);
    ctx.lineTo(8.0, -15.5);
    ctx.lineTo(-8.0, -14.0);
    ctx.closePath();
    ctx.fill();

    // Warm sunlit shoulder highlight & coarse flank fur strokes
    ctx.fillStyle = 'rgba(164, 108, 66, 0.34)';
    ctx.beginPath();
    ctx.ellipse(3.5, -13.4, 5.2, 2.8, 0.25, 0, TWO_PI);
    ctx.fill();

    // Low muscular snouted boar head, pointed ears & gleaming curved pale-ivory tusks!
    const rootDip =
      w.alive && !isMoving
        ? Math.max(0, Math.sin(elapsedTime * 0.9 + w.idlePhase)) * 1.8
        : isCharging
          ? 1.5
          : 0;
    ctx.save();
    ctx.translate(9.6, -12.0 + rootDip);
    const headG = ctx.createLinearGradient(-2, -4, 8, 4);
    headG.addColorStop(0, '#7B4729');
    headG.addColorStop(0.6, '#57301A');
    headG.addColorStop(1, '#391E10');
    ctx.fillStyle = headG;
    ctx.beginPath();
    ctx.moveTo(-2.2, -4.0);
    ctx.lineTo(4.2, -2.5);
    ctx.lineTo(7.8, 0.2); // broad coarse snout
    ctx.lineTo(7.4, 2.8);
    ctx.lineTo(2.4, 3.6);
    ctx.lineTo(-2.5, 2.5);
    ctx.closePath();
    ctx.fill();

    // Snout pad
    ctx.fillStyle = '#4B2B1B';
    ctx.beginPath();
    ctx.ellipse(7.5, 1.5, 1.2, 1.5, 0.1, 0, TWO_PI);
    ctx.fill();

    // Pointed dark-tipped ears
    ctx.fillStyle = '#4A2816';
    ctx.beginPath();
    ctx.moveTo(-0.8, -3.5);
    ctx.lineTo(-2.4, -6.8);
    ctx.lineTo(1.2, -3.8);
    ctx.closePath();
    ctx.fill();

    // Gleaming curved pale-ivory boar tusks!
    ctx.strokeStyle = '#EFE6CE';
    ctx.lineWidth = 1.75;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4.6, 2.6);
    ctx.quadraticCurveTo(8.4, 3.0, 9.6, -1.2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(5.2, 2.2);
    ctx.quadraticCurveTo(8.2, 2.4, 9.3, -1.0);
    ctx.stroke();
    ctx.restore();

    // Near sturdy trotting legs & dark cloven hooves
    drawTaperedSegment(ctx, -5.0, -7.2, -5.6 + legA, 0, 2.8, 1.6, '#522E1A', '#7C492B');
    drawTaperedSegment(ctx, 7.2, -7.2, 7.8 + legB, 0, 2.9, 1.6, '#522E1A', '#7C492B');
  } else if (!isStag) {
    // HIGHLAND RAM: Fluffy layered painterly ivory-cream wool fleece + curved amber-ochre spiral horns!
    // Far dark slender legs
    drawTaperedSegment(ctx, -5.5, -8.5, -6.2 + legB, -0.5, 2.2, 1.3, '#3B342E');
    drawTaperedSegment(ctx, 5.2, -8.5, 5.6 + legA, -0.5, 2.2, 1.3, '#3B342E');

    // Fluffy woolly fleece body (multi-lobe warm ivory-cream with cool-taupe underside shadow)
    const woolG = ctx.createRadialGradient(-3, -15, 2, 0, -11, 13);
    woolG.addColorStop(0, '#FFFDF7');
    woolG.addColorStop(0.55, '#E8DFCC');
    woolG.addColorStop(1, '#B4A78E');
    ctx.fillStyle = woolG;
    ctx.beginPath();
    ctx.ellipse(0, -11.5, 10.2, 6.8, 0, 0, TWO_PI);
    ctx.ellipse(-6.5, -11.5, 5.0, 4.6, 0, 0, TWO_PI);
    ctx.ellipse(5.5, -12.0, 5.4, 5.0, 0, 0, TWO_PI);
    ctx.ellipse(0, -15.2, 6.8, 3.8, 0, 0, TWO_PI);
    ctx.fill();

    // Woolly tail puff
    ctx.fillStyle = '#DDD2BC';
    ctx.beginPath();
    ctx.ellipse(-10.8, -11.5, 2.4, 1.8, -0.2, 0, TWO_PI);
    ctx.fill();

    // Dark expressive Highland face & muzzle (nods gently down in calm grazing IDLE)
    const graze =
      w.alive && !isMoving
        ? Math.max(0, Math.sin(elapsedTime * 0.7 + w.idlePhase)) * 2.4
        : 0;
    ctx.save();
    ctx.translate(9.6, -13.2 + graze);
    ctx.fillStyle = '#4B4138';
    ctx.beginPath();
    ctx.ellipse(1.6, 1.0, 4.2, 3.0, 0.22, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#6B5E52';
    ctx.beginPath();
    ctx.ellipse(0.8, 0.2, 2.2, 1.4, 0.1, 0, TWO_PI);
    ctx.fill();
    // Curved amber-ochre spiral ram horn!
    ctx.strokeStyle = '#C99642';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-0.2, -0.5, 3.6, -Math.PI * 0.85, Math.PI * 0.65);
    ctx.stroke();
    ctx.strokeStyle = '#F3D27A';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(-0.3, -0.7, 3.3, -Math.PI * 0.75, 0.2);
    ctx.stroke();
    ctx.restore();

    // Near slender legs
    drawTaperedSegment(ctx, -4.2, -8.0, -4.6 + legA, 0, 2.3, 1.4, '#564B41', '#7A6B5C');
    drawTaperedSegment(ctx, 6.2, -8.0, 6.5 + legB, 0, 2.3, 1.4, '#564B41', '#7A6B5C');
  } else {
    // WILD STAG: Slender warm-russet coat, pale belly, graceful arched neck & branching dark antlers!
    // Far slender bounding legs
    drawTaperedSegment(ctx, -8.2, -13.5, -9.2 + legB, -0.5, 2.6, 1.15, '#59331C');
    drawTaperedSegment(ctx, 7.6, -13.5, 8.8 + legA, -0.5, 2.4, 1.1, '#59331C');

    // White highland stag tail tuft
    ctx.fillStyle = '#F5EFE2';
    ctx.beginPath();
    ctx.ellipse(-12.2, -16.5, 2.4, 1.5, -0.45, 0, TWO_PI);
    ctx.fill();

    // Contoured slender warm-russet stag torso
    const stagG = ctx.createLinearGradient(-8, -21, 8, -11);
    stagG.addColorStop(0, '#B96E3C');
    stagG.addColorStop(0.55, '#8F4D26');
    stagG.addColorStop(1, '#613218');
    ctx.fillStyle = stagG;
    ctx.beginPath();
    ctx.moveTo(6.5, -20.5);
    ctx.bezierCurveTo(1.5, -19.2, -5.5, -19.5, -10.5, -18.5);
    ctx.bezierCurveTo(-13.2, -17.5, -12.5, -13.5, -8.5, -12.5);
    ctx.bezierCurveTo(-2.0, -11.5, 4.5, -11.8, 9.2, -13.0);
    ctx.bezierCurveTo(12.2, -14.2, 11.4, -19.5, 6.5, -20.5);
    ctx.closePath();
    ctx.fill();

    // Soft pale cream underbelly
    ctx.fillStyle = '#DFC9A4';
    ctx.beginPath();
    ctx.ellipse(-1.0, -12.8, 7.2, 1.8, 0, 0, TWO_PI);
    ctx.fill();

    // Graceful arched stag neck, sculpted head & proud branching dark antlers!
    const neckPitch = isMoving ? 0.14 : 0;
    ctx.save();
    ctx.translate(8.4, -18.5);
    ctx.rotate(neckPitch);
    drawTaperedSegment(ctx, 0, 2.5, 4.8, -8.5, 4.6, 2.8, '#8F4D26', '#BA703E');
    // Sculpted narrow stag head
    ctx.fillStyle = '#8A4A24';
    ctx.beginPath();
    ctx.moveTo(3.4, -9.8);
    ctx.lineTo(10.2, -7.8);
    ctx.lineTo(9.6, -6.2);
    ctx.lineTo(4.0, -6.4);
    ctx.closePath();
    ctx.fill();
    // Pointed ear
    ctx.fillStyle = '#6E381A';
    ctx.beginPath();
    ctx.moveTo(3.2, -9.6);
    ctx.lineTo(1.8, -12.8);
    ctx.lineTo(4.6, -10.0);
    ctx.closePath();
    ctx.fill();
    // Branching dark royal antlers!
    ctx.strokeStyle = '#3B281B';
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4.6, -9.8);
    ctx.quadraticCurveTo(3.2, -15.5, 0.2, -19.5);
    ctx.moveTo(3.6, -13.8);
    ctx.lineTo(6.8, -16.8);
    ctx.moveTo(2.4, -16.6);
    ctx.lineTo(4.8, -20.2);
    ctx.moveTo(5.6, -9.6);
    ctx.quadraticCurveTo(7.4, -14.8, 9.6, -18.2);
    ctx.moveTo(7.2, -13.6);
    ctx.lineTo(10.5, -14.8);
    ctx.stroke();
    ctx.restore();

    // Near slender bounding legs
    drawTaperedSegment(ctx, -6.8, -13.0, -7.6 + legA, 0, 2.7, 1.2, '#8A4A24', '#BA703E');
    drawTaperedSegment(ctx, 8.8, -13.0, 9.8 + legB, 0, 2.5, 1.15, '#8A4A24', '#BA703E');
  }

  ctx.restore();
  void THEME;
}
