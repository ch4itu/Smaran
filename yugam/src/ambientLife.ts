import {gridToWorld} from './gameEngine';
import {WorldState} from './gameTypes';

interface GullSpec {
  cx: number;
  cy: number;
  orbitR: number;
  omega: number;
  phase: number;
  alt: number;
  flapFreq: number;
}

interface HawkSpec {
  idx: number;
  alt: number;
  phase: number;
}

interface AmbientWorldCache {
  mw: number;
  mh: number;
  gulls: GullSpec[];
  hawks: HawkSpec[];
}

const WORLD_CACHE = new WeakMap<WorldState, AmbientWorldCache>();
const COARSE_STRIDE = 4;

function buildAmbientCache(world: WorldState): AmbientWorldCache {
  const mw = world.mapWidth;
  const mh = world.mapHeight;
  const cw = Math.max(1, Math.floor(mw / COARSE_STRIDE));
  const ch = Math.max(1, Math.floor(mh / COARSE_STRIDE));
  const seen = new Uint8Array(cw * ch);

  const bodies: Array<{cx: number; cy: number; count: number; radiusTiles: number}> = [];
  const stackX: number[] = [];
  const stackY: number[] = [];

  for (let cy = 0; cy < ch; cy++) {
    for (let cx = 0; cx < cw; cx++) {
      const ci = cy * cw + cx;
      if (seen[ci]) continue;
      const wx = cx * COARSE_STRIDE + 1;
      const wy = cy * COARSE_STRIDE + 1;
      if (wx >= mw || wy >= mh || world.terrain[wy * mw + wx] < 3) {
        seen[ci] = 1;
        continue;
      }

      seen[ci] = 1;
      stackX.push(cx);
      stackY.push(cy);
      let sumX = 0;
      let sumY = 0;
      let count = 0;

      while (stackX.length > 0) {
        const px = stackX.pop()!;
        const py = stackY.pop()!;
        sumX += px;
        sumY += py;
        count++;

        for (let d = 0; d < 4; d++) {
          const nx = d === 0 ? px + 1 : d === 1 ? px - 1 : px;
          const ny = d === 2 ? py + 1 : d === 3 ? py - 1 : py;
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
          const ni = ny * cw + nx;
          if (seen[ni]) continue;
          seen[ni] = 1;
          const nwx = nx * COARSE_STRIDE + 1;
          const nwy = ny * COARSE_STRIDE + 1;
          if (nwx < mw && nwy < mh && world.terrain[nwy * mw + nwx] >= 3) {
            stackX.push(nx);
            stackY.push(ny);
          }
        }
      }

      if (count >= 6) {
        const radiusTiles = Math.max(4, Math.sqrt(count) * COARSE_STRIDE * 0.55);
        bodies.push({
          cx: (sumX / count) * COARSE_STRIDE + COARSE_STRIDE * 0.5,
          cy: (sumY / count) * COARSE_STRIDE + COARSE_STRIDE * 0.5,
          count,
          radiusTiles,
        });
      }
    }
  }

  // Keep up to 6 largest water bodies
  bodies.sort((a, b) => b.count - a.count);
  if (bodies.length > 6) bodies.length = 6;

  const gulls: GullSpec[] = [];
  for (let bIdx = 0; bIdx < bodies.length; bIdx++) {
    const body = bodies[bIdx];
    const gullCount = body.count >= 20 ? 3 : 2;
    for (let k = 0; k < gullCount; k++) {
      const seed = (bIdx * 13 + k * 7 + 3) % 17;
      const sign = (bIdx + k) % 2 === 0 ? 1 : -1;
      const orbitFrac = 0.55 + (seed % 5) * 0.1;
      gulls.push({
        cx: body.cx,
        cy: body.cy,
        orbitR: Math.max(2.5, Math.min(body.radiusTiles, 8) * orbitFrac),
        omega: sign * (0.25 + (seed % 4) * 0.045),
        phase: bIdx * 1.9 + k * 2.1,
        alt: 46 + ((bIdx * 5 + k * 7) % 15),
        flapFreq: 7.0 + (seed % 5) * 0.45,
      });
    }
  }

  const hawks: HawkSpec[] = [
    {idx: 0, alt: 88, phase: 0.4},
    {idx: 1, alt: 94, phase: 2.5},
    {idx: 2, alt: 100, phase: 4.3},
  ];

  return {mw, mh, gulls, hawks};
}

function drawBird(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  alt: number,
  headingRad: number,
  span: number,
  wingLift: number,
  alpha: number,
  isHawk: boolean,
) {
  ctx.save();
  ctx.globalAlpha = alpha * 0.16;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(wx, wy, span * 0.65, span * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();

  const bx = wx;
  const by = wy - alt;
  ctx.translate(bx, by);
  const facing = Math.cos(headingRad) * 0.22;
  ctx.rotate(facing);
  ctx.globalAlpha = alpha;

  const yMid = -wingLift * span * 0.35;
  const yTip = -wingLift * span * 0.55 + (isHawk ? 1.5 : 0.8);

  if (isHawk) {
    // Subtle dark fanned hawk tail
    ctx.fillStyle = '#2B1D11';
    ctx.beginPath();
    ctx.moveTo(0, 1.2);
    ctx.lineTo(-3.2, 6.2);
    ctx.lineTo(3.2, 6.2);
    ctx.closePath();
    ctx.fill();

    // Rich dark brown hawk wings
    ctx.strokeStyle = '#3B2A1A';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-span, yTip);
    ctx.quadraticCurveTo(-span * 0.48, yMid - 2.6, 0, 0);
    ctx.quadraticCurveTo(span * 0.48, yMid - 2.6, span, yTip);
    ctx.stroke();

    // Tiny pale chest/head highlight
    ctx.fillStyle = '#785A3C';
    ctx.beginPath();
    ctx.arc(0, -0.8, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sea gull body & inner white wings
    ctx.strokeStyle = '#F1EDE4';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-span * 0.72, yMid - 0.8);
    ctx.quadraticCurveTo(-span * 0.36, yMid - 2.2, 0, 0);
    ctx.quadraticCurveTo(span * 0.36, yMid - 2.2, span * 0.72, yMid - 0.8);
    ctx.stroke();

    // Slate-gray gull wingtips
    ctx.strokeStyle = '#8A8F94';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(-span, yTip);
    ctx.lineTo(-span * 0.7, yMid - 0.8);
    ctx.moveTo(span * 0.7, yMid - 0.8);
    ctx.lineTo(span, yTip);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Purely decorative ambient sky wildlife: circling gulls over water bodies and
 * high-altitude hawks gliding on wide Lissajous thermals. Zero simulation impact.
 */
export function drawAmbientLife(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  minWx: number,
  maxWx: number,
  minWy: number,
  maxWy: number,
): void {
  let cache = WORLD_CACHE.get(world);
  if (!cache || cache.mw !== world.mapWidth || cache.mh !== world.mapHeight) {
    cache = buildAmbientCache(world);
    WORLD_CACHE.set(world, cache);
  }

  const mw = world.mapWidth;
  const mh = world.mapHeight;
  const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;

  // 1. Gulls circling over lakes/oceans
  for (let i = 0; i < cache.gulls.length; i++) {
    const g = cache.gulls[i];
    const ang = t * g.omega + g.phase;
    const gx = g.cx + Math.cos(ang) * g.orbitR;
    const gy = g.cy + Math.sin(ang) * g.orbitR;
    const tx = Math.max(0, Math.min(mw - 1, Math.floor(gx)));
    const ty = Math.max(0, Math.min(mh - 1, Math.floor(gy)));
    const fog = world.fog[ty * mw + tx];
    if (fog === 0) continue;

    const {wx, wy} = gridToWorld(gx, gy, 0);
    if (wx < minWx - 40 || wx > maxWx + 40 || wy < minWy - 110 || wy > maxWy + 40) {
      continue;
    }
    const heading = ang + (g.omega >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    const wingLift = Math.sin(t * g.flapFreq + g.phase);
    drawBird(ctx, wx, wy, g.alt, heading, 7.2, wingLift, fog === 1 ? 0.55 : 0.92, false);
  }

  // 2. High-soaring hawks traversing the realm
  for (let i = 0; i < cache.hawks.length; i++) {
    const h = cache.hawks[i];
    const k = h.idx;
    const gx =
      mw * (0.5 + 0.4 * Math.sin(t * 0.013 * (k + 1) + k * 2.1)) +
      4 * Math.cos(t * 0.35 + k);
    const gy =
      mh * (0.5 + 0.4 * Math.sin(t * 0.017 * (k + 1) + k * 1.4)) +
      4 * Math.sin(t * 0.31 + k);

    const tx = Math.max(0, Math.min(mw - 1, Math.floor(gx)));
    const ty = Math.max(0, Math.min(mh - 1, Math.floor(gy)));
    const fog = world.fog[ty * mw + tx];
    if (fog === 0) continue;

    const {wx, wy} = gridToWorld(gx, gy, 0);
    if (wx < minWx - 50 || wx > maxWx + 50 || wy < minWy - 140 || wy > maxWy + 50) {
      continue;
    }

    const vgx =
      mw * 0.4 * 0.013 * (k + 1) * Math.cos(t * 0.013 * (k + 1) + k * 2.1) -
      4 * 0.35 * Math.sin(t * 0.35 + k);
    const vgy =
      mh * 0.4 * 0.017 * (k + 1) * Math.cos(t * 0.017 * (k + 1) + k * 1.4) +
      4 * 0.31 * Math.cos(t * 0.31 + k);
    const heading = Math.atan2(vgy + vgx, vgx - vgy);
    const soaringBeat = Math.sin(t * 0.6 + k) > 0.85 ? 0.95 : 0.12;
    const wingLift = Math.sin(t * 7.5 + h.phase) * soaringBeat;
    drawBird(ctx, wx, wy, h.alt, heading, 10.8, wingLift, fog === 1 ? 0.55 : 0.95, true);
  }
}
