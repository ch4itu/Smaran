import {
  ELEVATION_STEP_PX,
  MapTypeId,
  TERRAIN_CODE,
  TILE_H,
  TILE_W,
} from './constants';
import {WorldState} from './gameTypes';

/**
 * Sovereign Vale — Offscreen Painterly Environment Bakery
 *
 * Pre-bakes deterministic painterly isometric terrain tiles (6 variants per biome),
 * feathered organic biome edge-blending stamps, pre-baked stepped rocky cliff faces,
 * shoreline rocks & reeds, multi-variant biome trees (Oak/Elm, Pine/Spruce,
 * Date Palms, Bamboo), mossy cut stumps, 3-stage depleting resource outcrops
 * (Gold Seams, Stone Quarries, Berry Thickets), 3x3 plowed Cropland loam/stubble
 * beds, and gilded Crownstone plinth coffers ONCE offscreen for locked 60 FPS.
 */

export type GroundSurfaceKey =
  | 'grass_low'
  | 'grass_mid'
  | 'grass_high'
  | 'dirt_path'
  | 'sand'
  | 'forest'
  | 'shallows'
  | 'coastal_water'
  | 'deep_water';

export type EdgeSide = 'topR' | 'botR' | 'botL' | 'topL';
export type EdgeBlendKey =
  | 'grass'
  | 'sand'
  | 'forest'
  | 'dirt'
  | 'shallows'
  | 'coastal'
  | 'deep';
export type TreeBiomeKind = 'oak' | 'pine' | 'palm' | 'bamboo';

export interface BakedSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
}

export interface CliffStampBank {
  sw: {
    granite: [BakedSprite[], BakedSprite[]]; // [elevDiff 1, elevDiff 2][variant]
    sandstone: [BakedSprite[], BakedSprite[]];
  };
  se: {
    granite: [BakedSprite[], BakedSprite[]];
    sandstone: [BakedSprite[], BakedSprite[]];
  };
}

export interface EnvironmentAtlas {
  groundTiles: Record<GroundSurfaceKey, HTMLCanvasElement[]>;
  tilePadX: number;
  tilePadY: number;
  edgeBlends: Record<EdgeBlendKey, Record<EdgeSide, HTMLCanvasElement[]>>;
  cliffStamps: CliffStampBank;
  shoreDecor: HTMLCanvasElement[];
  canopyShadow: HTMLCanvasElement;
  stumps: BakedSprite[];
  trees: Record<TreeBiomeKind, BakedSprite[]>;
  goldNodes: BakedSprite[][]; // [stage 0..2][variant 0..1]
  stoneNodes: BakedSprite[][]; // [stage 0..2][variant 0..1]
  berryNodes: BakedSprite[][]; // [stage 0..2][variant 0..1]
  croplandLoam3x3: BakedSprite;
  croplandStubble3x3: BakedSprite;
  crownstonePlinth: BakedSprite;
}

const TWO_PI = Math.PI * 2;
const TILE_PAD_X = 4;
const TILE_PAD_Y = 4;
const TILE_CANVAS_W = TILE_W + TILE_PAD_X * 2;
const TILE_CANVAS_H = TILE_H + TILE_PAD_Y * 2;
const HW = TILE_W * 0.5;
const HH = TILE_H * 0.5;

let cachedAtlas: EnvironmentAtlas | null = null;

function makeRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function deterministicTileHash(x: number, y: number, seed: number): number {
  let h =
    Math.imul(x | 0, 374761393) ^
    Math.imul(y | 0, 668265263) ^
    Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function getResourceDepletionStage(amount: number, maxAmount: number): 0 | 1 | 2 {
  const frac = maxAmount > 0 ? amount / maxAmount : 0;
  if (frac >= 0.66) return 0; // Full
  if (frac >= 0.33) return 1; // Half-Mined
  return 2; // Nearly Empty
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')];
}

function traceDiamondPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  expand = 1.65,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - HH - expand * 0.56);
  ctx.lineTo(cx + HW + expand, cy);
  ctx.lineTo(cx, cy + HH + expand * 0.56);
  ctx.lineTo(cx - HW - expand, cy);
  ctx.closePath();
}

// ============================================================================
// 1. PAINTERLY GROUND TILE VARIANTS (6 ORGANIC BRUSHWORK VARIANTS PER BIOME)
// ============================================================================

interface GroundSpec {
  baseColors: [string, string, string];
  mottleWarm: string;
  mottleCool: string;
  tuftColor?: string;
  tuftHighlight?: string;
  accentKind?:
    | 'meadow'
    | 'highland'
    | 'dirt'
    | 'sand'
    | 'forest'
    | 'shallows'
    | 'coastal'
    | 'deep';
}

const GROUND_SPECS: Record<GroundSurfaceKey, GroundSpec> = {
  grass_low: {
    baseColors: ['#5B7A4A', '#62804D', '#688551'],
    mottleWarm: 'rgba(146, 166, 98, 0.22)',
    mottleCool: 'rgba(52, 78, 41, 0.17)',
    tuftColor: 'rgba(46, 72, 36, 0.44)',
    tuftHighlight: 'rgba(154, 178, 102, 0.36)',
    accentKind: 'meadow',
  },
  grass_mid: {
    baseColors: ['#698751', '#708E55', '#769259'],
    mottleWarm: 'rgba(164, 182, 108, 0.24)',
    mottleCool: 'rgba(62, 90, 46, 0.16)',
    tuftColor: 'rgba(54, 82, 39, 0.42)',
    tuftHighlight: 'rgba(174, 194, 114, 0.36)',
    accentKind: 'meadow',
  },
  grass_high: {
    baseColors: ['#7A955B', '#829B60', '#89A165'],
    mottleWarm: 'rgba(186, 196, 120, 0.25)',
    mottleCool: 'rgba(74, 98, 52, 0.16)',
    tuftColor: 'rgba(64, 88, 44, 0.38)',
    tuftHighlight: 'rgba(198, 206, 128, 0.36)',
    accentKind: 'highland',
  },
  dirt_path: {
    baseColors: ['#857454', '#7C6C4D', '#8C7B5B'],
    mottleWarm: 'rgba(172, 151, 109, 0.24)',
    mottleCool: 'rgba(82, 66, 42, 0.20)',
    tuftColor: 'rgba(88, 112, 58, 0.38)',
    accentKind: 'dirt',
  },
  sand: {
    baseColors: ['#C5AE7B', '#BEA672', '#CCB684'],
    mottleWarm: 'rgba(236, 218, 172, 0.26)',
    mottleCool: 'rgba(144, 118, 74, 0.20)',
    accentKind: 'sand',
  },
  forest: {
    baseColors: ['#3D5833', '#435F38', '#37502D'],
    mottleWarm: 'rgba(122, 96, 56, 0.22)',
    mottleCool: 'rgba(20, 38, 18, 0.26)',
    tuftColor: 'rgba(28, 50, 22, 0.50)',
    accentKind: 'forest',
  },
  shallows: {
    baseColors: ['#4AA7A0', '#53B2AA', '#439E97'],
    mottleWarm: 'rgba(226, 212, 168, 0.26)',
    mottleCool: 'rgba(26, 116, 120, 0.22)',
    accentKind: 'shallows',
  },
  coastal_water: {
    baseColors: ['#216B8E', '#267599', '#1C6082'],
    mottleWarm: 'rgba(120, 202, 228, 0.17)',
    mottleCool: 'rgba(13, 59, 91, 0.24)',
    accentKind: 'coastal',
  },
  deep_water: {
    baseColors: ['#133C64', '#16436E', '#103458'],
    mottleWarm: 'rgba(56, 122, 172, 0.16)',
    mottleCool: 'rgba(8, 26, 52, 0.25)',
    accentKind: 'deep',
  },
};

function bakeGroundTileVariant(surface: GroundSurfaceKey, variantIdx: number): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(TILE_CANVAS_W, TILE_CANVAS_H);
  if (!ctx) return canvas;

  const spec = GROUND_SPECS[surface];
  const rng = makeRng(
    surface.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 23) + variantIdx * 1009,
  );
  const cx = TILE_CANVAS_W * 0.5;
  const cy = TILE_CANVAS_H * 0.5;

  ctx.save();
  traceDiamondPath(ctx, cx, cy, 1.65);
  ctx.clip();

  // Gentle top-left sunlit directional base wash (muted earthy luminance so heraldic units pop!)
  const baseCol = spec.baseColors[variantIdx % spec.baseColors.length];
  const grad = ctx.createLinearGradient(cx - HW, cy - HH, cx + HW, cy + HH);
  grad.addColorStop(0, baseCol);
  grad.addColorStop(0.55, spec.baseColors[(variantIdx + 1) % spec.baseColors.length]);
  grad.addColorStop(1, spec.baseColors[(variantIdx + 2) % spec.baseColors.length]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TILE_CANVAS_W, TILE_CANVAS_H);

  // Layered organic painterly brushwork & mottled dappled sunlight (NEVER noisy static)
  for (let i = 0; i < 6; i++) {
    const ox = (rng() - 0.5) * TILE_W * 0.66;
    const oy = (rng() - 0.5) * TILE_H * 0.58;
    const rx = 8.5 + rng() * 12;
    const ry = 3.8 + rng() * 5.2;
    ctx.fillStyle = i % 2 === 0 ? spec.mottleWarm : spec.mottleCool;
    ctx.beginPath();
    ctx.ellipse(cx + ox, cy + oy, rx, ry, (rng() - 0.5) * 0.45, 0, TWO_PI);
    ctx.fill();
  }

  if (spec.accentKind === 'meadow' || spec.accentKind === 'highland') {
    // Soft organic meadow loam earth patch on alternating variants
    if (variantIdx % 2 === 1) {
      ctx.fillStyle = 'rgba(128, 108, 70, 0.15)';
      ctx.beginPath();
      ctx.ellipse(cx + (rng() - 0.5) * 18, cy + (rng() - 0.5) * 8, 9.5, 4.0, 0.14, 0, TWO_PI);
      ctx.fill();
    }
    // Delicate clover clusters on variants 0 & 3
    if (variantIdx === 0 || variantIdx === 3) {
      const clx = cx + (rng() - 0.5) * 20;
      const cly = cy + (rng() - 0.5) * 8;
      ctx.fillStyle = 'rgba(72, 108, 52, 0.48)';
      for (const [dx, dy] of [[0, 0], [2.4, 0.8], [-2.0, 1.3], [1.1, -1.6]]) {
        ctx.beginPath();
        ctx.arc(clx + dx, cly + dy, 1.45, 0, TWO_PI);
        ctx.fill();
      }
    }
    // Delicate grass blade tufts (shaded stem + warm sunlit tip)
    if (spec.tuftColor) {
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      const tufts = 2 + (variantIdx % 2);
      for (let t = 0; t < tufts; t++) {
        const tx = cx + (rng() - 0.5) * 30;
        const ty = cy + (rng() - 0.5) * 12;
        ctx.strokeStyle = spec.tuftColor;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - 1.9, ty - 3.7);
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + 0.8, ty - 4.4);
        ctx.moveTo(tx + 1.8, ty + 0.4);
        ctx.lineTo(tx + 3.5, ty - 2.9);
        ctx.stroke();
        if (spec.tuftHighlight) {
          ctx.strokeStyle = spec.tuftHighlight;
          ctx.beginPath();
          ctx.moveTo(tx - 1.0, ty - 2.2);
          ctx.lineTo(tx - 1.8, ty - 3.8);
          ctx.moveTo(tx + 0.4, ty - 2.4);
          ctx.lineTo(tx + 0.8, ty - 4.4);
          ctx.stroke();
        }
      }
    }
    // Sparse muted highland wildflowers (buttercup yellow / ivory daisy flecks)
    if (variantIdx === 1 || variantIdx === 4) {
      const fx = cx + (rng() - 0.5) * 22;
      const fy = cy + (rng() - 0.5) * 9;
      ctx.fillStyle =
        variantIdx === 1 ? 'rgba(248, 234, 158, 0.78)' : 'rgba(244, 246, 248, 0.72)';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.2, 0, TWO_PI);
      ctx.arc(fx + 3.4, fy + 1.3, 0.95, 0, TWO_PI);
      ctx.arc(fx - 2.5, fy + 1.9, 0.9, 0, TWO_PI);
      ctx.fill();
    } else if (spec.accentKind === 'highland' && (variantIdx === 2 || variantIdx === 5)) {
      // Sun-bleached highland pebbles
      ctx.fillStyle = 'rgba(138, 134, 120, 0.50)';
      ctx.beginPath();
      ctx.ellipse(cx + (rng() - 0.5) * 20, cy + (rng() - 0.5) * 8, 2.3, 1.25, 0.2, 0, TWO_PI);
      ctx.ellipse(cx + (rng() - 0.5) * 18 + 3, cy + (rng() - 0.5) * 8 + 1.5, 1.5, 0.85, -0.1, 0, TWO_PI);
      ctx.fill();
    }
  } else if (spec.accentKind === 'dirt') {
    // Packed medieval village earth: worn curved cart scuffs, gravel pebbles & subtle grassy edge wisps
    ctx.strokeStyle = 'rgba(98, 80, 52, 0.26)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 14 + rng() * 6, cy - 3 + rng() * 5);
    ctx.quadraticCurveTo(cx, cy + (rng() - 0.5) * 4, cx + 13 - rng() * 4, cy + 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(186, 166, 126, 0.20)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 2);
    ctx.quadraticCurveTo(cx + 2, cy - 1, cx + 12, cy - 2);
    ctx.stroke();

    for (let p = 0; p < 4; p++) {
      ctx.fillStyle = p % 2 === 0 ? 'rgba(96, 84, 66, 0.46)' : 'rgba(156, 142, 114, 0.42)';
      ctx.beginPath();
      ctx.ellipse(
        cx + (rng() - 0.5) * 28,
        cy + (rng() - 0.5) * 12,
        1.1 + rng() * 1.0,
        0.7 + rng() * 0.55,
        rng() * 0.5,
        0,
        TWO_PI,
      );
      ctx.fill();
    }
    if (variantIdx % 2 === 0 && spec.tuftColor) {
      ctx.strokeStyle = spec.tuftColor;
      ctx.lineWidth = 1.0;
      const gx = cx + (rng() - 0.5) * 24;
      const gy = cy + (rng() - 0.5) * 10;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 1.5, gy - 3.0);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 1.5, gy - 2.7);
      ctx.stroke();
    }
  } else if (spec.accentKind === 'sand') {
    // Wind-swept ochre sand ripples (sunlit crest + warm shadow trough)
    for (let r = 0; r < 2; r++) {
      const rx = cx - 12 + rng() * 8;
      const ry = cy - 4 + r * 6 + (rng() - 0.5) * 2;
      ctx.strokeStyle = 'rgba(148, 122, 76, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rx, ry + 1.1);
      ctx.quadraticCurveTo(rx + 6, ry - 0.4, rx + 14, ry + 1.7);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(246, 234, 198, 0.34)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + 6, ry - 1.6, rx + 14, ry + 0.6);
      ctx.stroke();
    }
    // Sun-baked cracked clay patches on variants 2 & 5
    if (variantIdx === 2 || variantIdx === 5) {
      const px = cx + (rng() - 0.5) * 14;
      const py = cy + (rng() - 0.5) * 6;
      ctx.fillStyle = 'rgba(146, 116, 74, 0.22)';
      ctx.beginPath();
      ctx.ellipse(px, py, 8.2, 3.4, -0.1, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(112, 86, 52, 0.36)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(px - 4.5, py - 0.5);
      ctx.lineTo(px - 0.5, py + 0.6);
      ctx.lineTo(px + 4.2, py - 1.0);
      ctx.moveTo(px - 0.5, py + 0.6);
      ctx.lineTo(px + 1.2, py + 2.4);
      ctx.stroke();
      // Tiny shoreline pebbles
      ctx.fillStyle = 'rgba(116, 102, 80, 0.48)';
      ctx.beginPath();
      ctx.arc(px + 8, py + 1.5, 1.35, 0, TWO_PI);
      ctx.arc(px - 7, py + 2.0, 1.0, 0, TWO_PI);
      ctx.fill();
    }
    // Sparse dry coastal scrub tuft on variants 1 & 3
    if (variantIdx === 1 || variantIdx === 3) {
      const sx = cx + (rng() - 0.5) * 20;
      const sy = cy + (rng() - 0.5) * 7;
      ctx.strokeStyle = 'rgba(104, 116, 64, 0.56)';
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 2.4, sy - 3.2);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 0.5, sy - 3.8);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 2.6, sy - 2.7);
      ctx.stroke();
    }
  } else if (spec.accentKind === 'forest') {
    // Rich dappled dark-pine moss, warm-umber fallen leaf litter & delicate woodland ferns
    ctx.fillStyle = 'rgba(16, 32, 14, 0.26)';
    ctx.beginPath();
    ctx.ellipse(cx + (rng() - 0.5) * 12, cy + (rng() - 0.5) * 5, 14, 6.6, 0, 0, TWO_PI);
    ctx.fill();
    for (let lf = 0; lf < 5; lf++) {
      ctx.fillStyle =
        lf % 2 === 0 ? 'rgba(142, 100, 52, 0.36)' : 'rgba(110, 76, 38, 0.34)';
      ctx.beginPath();
      ctx.ellipse(
        cx + (rng() - 0.5) * 28,
        cy + (rng() - 0.5) * 12,
        2.2 + rng() * 1.5,
        1.0 + rng() * 0.65,
        rng() * Math.PI,
        0,
        TWO_PI,
      );
      ctx.fill();
    }
    if (variantIdx === 1 || variantIdx === 4) {
      const fx = cx + (rng() - 0.5) * 18;
      const fy = cy + (rng() - 0.5) * 7;
      ctx.strokeStyle = 'rgba(84, 124, 58, 0.48)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx - 3, fy - 2.5, fx - 5.2, fy - 1.2);
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx + 3, fy - 2.8, fx + 5.2, fy - 1.5);
      ctx.stroke();
    }
  } else if (spec.accentKind === 'shallows') {
    // Translucent sandy riverbed shoals & delicate sunlit caustic veins
    ctx.fillStyle = 'rgba(236, 224, 180, 0.30)';
    ctx.beginPath();
    ctx.ellipse(cx + (rng() - 0.5) * 14, cy + (rng() - 0.5) * 5, 11, 4.5, 0.1, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 248, 250, 0.30)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy + 1.2);
    ctx.quadraticCurveTo(cx, cy - 2.0, cx + 11, cy + 1.2);
    ctx.stroke();
  } else if (spec.accentKind === 'coastal' || spec.accentKind === 'deep') {
    // Soft painted open-water swell sweeps
    ctx.strokeStyle =
      spec.accentKind === 'deep'
        ? 'rgba(92, 162, 216, 0.17)'
        : 'rgba(170, 228, 248, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 13 + rng() * 6, cy + (rng() - 0.5) * 6);
    ctx.quadraticCurveTo(cx, cy - 2.2, cx + 12 - rng() * 4, cy + (rng() - 0.5) * 5);
    ctx.stroke();
  }

  // Subtle per-pixel painterly brushwork grain & organic multi-octave mottling
  // so ground tiles look richly hand-painted rather than flat vector diamonds!
  try {
    const imgData = ctx.getImageData(0, 0, TILE_CANVAS_W, TILE_CANVAS_H);
    const d = imgData.data;
    const isWater =
      spec.accentKind === 'shallows' ||
      spec.accentKind === 'coastal' ||
      spec.accentKind === 'deep';
    const grainAmp = isWater ? 7 : spec.accentKind === 'sand' ? 11 : 13;
    const seedBase =
      surface.split('').reduce((acc, ch) => acc * 37 + ch.charCodeAt(0), 17) +
      variantIdx * 7919;

    for (let y = 0; y < TILE_CANVAS_H; y++) {
      for (let x = 0; x < TILE_CANVAS_W; x++) {
        const idx = (y * TILE_CANVAS_W + x) * 4;
        if (d[idx + 3] < 20) continue;
        // Two-octave deterministic organic painterly brush grain (horizontal brush bias on water, mottled canvas weave on land)
        const nCoarse =
          Math.sin(x * (isWater ? 0.16 : 0.28) + y * 0.22 + variantIdx * 1.7) *
          Math.cos(x * 0.19 - y * (isWater ? 0.34 : 0.26) + variantIdx * 0.9);
        let h =
          Math.imul(x + variantIdx * 31, 374761393) ^
          Math.imul(y + variantIdx * 17, 668265263) ^
          seedBase;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        const nFine = (((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5) * 2;
        const delta = Math.round((nCoarse * 0.62 + nFine * 0.38) * grainAmp);
        const warmShift = !isWater && nCoarse > 0 ? 2 : 0;

        d[idx] = Math.max(0, Math.min(255, d[idx] + delta + warmShift));
        d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + delta));
        d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + Math.round(delta * 0.82) - warmShift));
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Gracefully skip pixel grain if canvas context restricts ImageData
  }

  ctx.restore();
  return canvas;
}

// ============================================================================
// 2. FEATHERED ORGANIC BIOME EDGE-BLENDING STAMPS (2 VARIANTS PER SIDE)
// ============================================================================

const EDGE_BLEND_RGBA: Record<EdgeBlendKey, [number, number, number]> = {
  grass: [98, 128, 76],
  sand: [197, 174, 123],
  forest: [58, 86, 48],
  dirt: [131, 115, 83],
  shallows: [74, 167, 160],
  coastal: [34, 108, 142],
  deep: [19, 60, 100],
};

function bakeFeatheredEdgeStamp(
  blendKey: EdgeBlendKey,
  side: EdgeSide,
  variant: number,
): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(TILE_CANVAS_W, TILE_CANVAS_H);
  if (!ctx) return canvas;

  const [r, g, b] = EDGE_BLEND_RGBA[blendKey];
  const cx = TILE_CANVAS_W * 0.5;
  const cy = TILE_CANVAS_H * 0.5;

  let ax = cx;
  let ay = cy - HH;
  let bx = cx + HW;
  let by = cy;
  if (side === 'botR') {
    ax = cx + HW;
    ay = cy;
    bx = cx;
    by = cy + HH;
  } else if (side === 'botL') {
    ax = cx;
    ay = cy + HH;
    bx = cx - HW;
    by = cy;
  } else if (side === 'topL') {
    ax = cx - HW;
    ay = cy;
    bx = cx;
    by = cy - HH;
  }

  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const inX = cx - mx;
  const inY = cy - my;
  const phaseOff = variant === 1 ? 1.85 : 0.45;

  ctx.save();
  traceDiamondPath(ctx, cx, cy, 1.35);
  ctx.clip();

  // Wide soft linear gradient fading smoothly from shared edge deep into tile
  const grad = ctx.createLinearGradient(mx, my, mx + inX * 1.02, my + inY * 1.02);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.80)`);
  grad.addColorStop(0.42, `rgba(${r}, ${g}, ${b}, 0.40)`);
  grad.addColorStop(0.78, `rgba(${r}, ${g}, ${b}, 0.12)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

  // Organic scalloped inner transition brush silhouette (zero straight diamond cut lines)
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  const steps = 8;
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const ex = ax + (bx - ax) * u;
    const ey = ay + (by - ay) * u;
    const wave =
      0.56 +
      Math.sin(u * Math.PI * 3.0 + phaseOff) * 0.17 +
      Math.sin(u * Math.PI) * 0.24;
    ctx.lineTo(ex + inX * wave, ey + inY * wave);
  }
  ctx.closePath();
  ctx.fill();

  // Layered painterly brush dabs along the seam to dissolve any corner pinch
  for (let k = 0; k < 5; k++) {
    const u = 0.12 + k * 0.19;
    const lx = ax + (bx - ax) * u + inX * (0.12 + ((k + variant) % 2) * 0.13);
    const ly = ay + (by - ay) * u + inY * (0.12 + ((k + variant) % 2) * 0.13);
    const rad = 5.8 + ((k + variant) % 3) * 2.1;
    const rg = ctx.createRadialGradient(lx, ly, 0.6, lx, ly, rad);
    rg.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.46)`);
    rg.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, 0.18)`);
    rg.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(lx, ly, rad, rad * 0.54, 0, 0, TWO_PI);
    ctx.fill();
  }

  ctx.restore();
  return canvas;
}

function bakeShorelineDecor(variantIdx: number): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(52, 38);
  if (!ctx) return canvas;
  const cx = 26;
  const cy = 24;

  if (variantIdx === 0) {
    // Mossy shoreline granite boulders + water-worn pebble cluster
    ctx.fillStyle = 'rgba(18, 30, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 12, 5.0, 0, 0, TWO_PI);
    ctx.fill();
    const rg = ctx.createLinearGradient(cx - 9, cy - 7, cx + 8, cy + 3);
    rg.addColorStop(0, '#A6AEA7');
    rg.addColorStop(0.55, '#76807E');
    rg.addColorStop(1, '#4A5456');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 1.5);
    ctx.lineTo(cx - 6.5, cy - 5.5);
    ctx.lineTo(cx + 1, cy - 7.5);
    ctx.lineTo(cx + 7.5, cy - 2);
    ctx.lineTo(cx + 6.5, cy + 2.5);
    ctx.closePath();
    ctx.fill();
    // Moss cap on top-left
    ctx.fillStyle = '#5F8448';
    ctx.beginPath();
    ctx.ellipse(cx - 2, cy - 4.8, 4.5, 2.1, -0.2, 0, TWO_PI);
    ctx.fill();
    // Companion pebbles
    ctx.fillStyle = '#878E86';
    ctx.beginPath();
    ctx.ellipse(cx + 8.5, cy + 1.8, 3.4, 1.8, 0.2, 0, TWO_PI);
    ctx.ellipse(cx - 9.5, cy + 2.5, 2.2, 1.2, -0.1, 0, TWO_PI);
    ctx.fill();
  } else if (variantIdx === 1) {
    // Lush green shoreline reeds & cattails
    ctx.fillStyle = 'rgba(18, 36, 22, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 10, 4.0, 0, 0, TWO_PI);
    ctx.fill();
    const blades = [
      [-7, -12, '#4A743A'],
      [-3.5, -16.5, '#628F4A'],
      [0, -14, '#3D6431'],
      [3.2, -17.5, '#6E9950'],
      [6.5, -11, '#4E793E'],
      [-1.5, -10.5, '#598444'],
    ] as const;
    ctx.lineCap = 'round';
    for (const [dx, dy, col] of blades) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + dx * 0.42, cy + 1);
      ctx.quadraticCurveTo(cx + dx * 0.78, cy + dy * 0.56, cx + dx, cy + dy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6D4A2A';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(cx - 3.0, cy - 12.2);
    ctx.lineTo(cx - 3.5, cy - 15.5);
    ctx.moveTo(cx + 2.8, cy - 13.0);
    ctx.lineTo(cx + 3.2, cy - 16.4);
    ctx.stroke();
  } else if (variantIdx === 2) {
    // Pebbly sandy beach cluster with delicate coastal reeds
    ctx.fillStyle = 'rgba(130, 114, 84, 0.50)';
    for (const [ox, oy, rx, ry] of [
      [-8, 0.5, 3.2, 1.6],
      [-2.5, 2.2, 2.3, 1.2],
      [4.5, -0.8, 3.5, 1.8],
      [9, 2.2, 1.9, 1.0],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, rx, ry, 0.15, 0, TWO_PI);
      ctx.fill();
    }
    ctx.strokeStyle = '#568042';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 3, cy);
    ctx.lineTo(cx - 5.5, cy - 9.2);
    ctx.moveTo(cx - 1, cy);
    ctx.lineTo(cx + 1.2, cy - 10.5);
    ctx.moveTo(cx + 1, cy + 0.5);
    ctx.lineTo(cx + 4.2, cy - 7.5);
    ctx.stroke();
  } else {
    // Twin mossy shoreline cobbles nestled inside shoreline sedge grass
    ctx.fillStyle = 'rgba(18, 30, 22, 0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 11.5, 4.6, 0, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#4E793E';
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';
    for (const [dx, dy] of [[-8, -10], [-5, -13], [5, -12], [8, -9]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 0.5, cy + 1);
      ctx.quadraticCurveTo(cx + dx * 0.8, cy + dy * 0.6, cx + dx, cy + dy);
      ctx.stroke();
    }
    ctx.fillStyle = '#89918C';
    ctx.beginPath();
    ctx.ellipse(cx - 3, cy, 5.2, 3.2, -0.1, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#626B6A';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + 1, 4.2, 2.5, 0.15, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#5B8444';
    ctx.beginPath();
    ctx.ellipse(cx - 4, cy - 1.4, 2.8, 1.3, -0.2, 0, TWO_PI);
    ctx.fill();
  }
  return canvas;
}

function bakeCanopyShadowStamp(): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(76, 42);
  if (!ctx) return canvas;
  const cx = 38;
  const cy = 21;
  const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
  rg.addColorStop(0, 'rgba(12, 26, 12, 0.48)');
  rg.addColorStop(0.55, 'rgba(16, 32, 15, 0.28)');
  rg.addColorStop(1, 'rgba(16, 32, 15, 0)');
  ctx.fillStyle = rg;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.52);
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  // Warm-umber fallen leaf litter flecks inside dappled shade
  ctx.fillStyle = 'rgba(128, 88, 44, 0.32)';
  for (const [ox, oy, rx, ry] of [
    [-12, -3, 3.4, 1.4],
    [9, 3, 3.0, 1.3],
    [-4, 5.5, 2.5, 1.15],
    [13, -2, 2.8, 1.2],
    [-1, -5, 2.4, 1.0],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx + ox, cy + oy, rx, ry, 0.22, 0, TWO_PI);
    ctx.fill();
  }
  return canvas;
}

// ============================================================================
// 3. PRE-BAKED STEPPED ROCKY CLIFFS (LAYERED GRANITE / SANDSTONE STRATA)
// ============================================================================

export function drawSteppedRockyCliff(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  side: 'sw' | 'se',
  elevDiff: number,
  hashVal: number,
  isSand: boolean,
): void {
  const drop = elevDiff * ELEVATION_STEP_PX;
  if (drop <= 0) return;

  ctx.save();
  if (side === 'sw') {
    // Cast soft feathered dark cliff-base shadow onto lower ground below SW face
    ctx.fillStyle = 'rgba(14, 22, 12, 0.30)';
    ctx.beginPath();
    ctx.moveTo(px - HW, py + drop);
    ctx.lineTo(px, py + HH + drop);
    ctx.lineTo(px - 2.5, py + HH + drop + 6.5);
    ctx.lineTo(px - HW - 3.0, py + drop + 5.8);
    ctx.closePath();
    ctx.fill();

    // Top-left sunlit weathered granite/sandstone stepped cliff face
    const grad = ctx.createLinearGradient(px - HW, py, px, py + HH + drop);
    if (isSand) {
      grad.addColorStop(0, '#C4A570');
      grad.addColorStop(0.5, '#A28454');
      grad.addColorStop(1, '#7B623C');
    } else {
      grad.addColorStop(0, '#968E7A');
      grad.addColorStop(0.45, '#787161');
      grad.addColorStop(1, '#585347');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(px - HW, py);
    ctx.lineTo(px, py + HH);
    ctx.lineTo(px, py + HH + drop);
    ctx.lineTo(px - HW, py + drop);
    ctx.closePath();
    ctx.fill();

    // Sculpted projecting angular rock strata ledges
    const strataCount = Math.max(2, elevDiff + 1);
    for (let s = 1; s <= strataCount; s++) {
      const f = s / (strataCount + 0.3);
      const yOff = drop * f;
      const jag = (hashVal - 0.5) * 2.6;
      // Sunlit ledge top edge
      ctx.strokeStyle = isSand
        ? 'rgba(244, 226, 182, 0.44)'
        : 'rgba(226, 218, 194, 0.38)';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(px - HW + 1.5, py + yOff + 0.2);
      ctx.lineTo(px - HW * 0.52, py + HH * 0.48 + yOff + jag);
      ctx.lineTo(px - 1, py + HH + yOff - 0.3);
      ctx.stroke();
      // Deep shadowed crevice directly underneath ledge
      ctx.strokeStyle = 'rgba(34, 30, 24, 0.48)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(px - HW + 1.5, py + yOff + 1.6);
      ctx.lineTo(px - HW * 0.52, py + HH * 0.48 + yOff + jag + 1.5);
      ctx.lineTo(px - 1, py + HH + yOff + 1.2);
      ctx.stroke();
    }

    // Angular vertical rock fracture cracks & shaded rock facets
    ctx.strokeStyle = 'rgba(34, 30, 24, 0.46)';
    ctx.lineWidth = 1.15;
    const f1 = 0.25 + hashVal * 0.16;
    const f2 = 0.64 + hashVal * 0.14;
    for (const u of [f1, f2]) {
      const fx = px - HW + HW * u;
      const fy = py + HH * u;
      ctx.beginPath();
      ctx.moveTo(fx, fy + 2.0);
      ctx.lineTo(fx + (u > 0.5 ? -1.5 : 1.3), fy + drop * 0.54);
      ctx.lineTo(fx - 0.5, fy + drop - 0.8);
      ctx.stroke();
    }

    // Subtle sunlit moss pocket nestled in granite ledge
    if (!isSand) {
      ctx.fillStyle = 'rgba(92, 128, 62, 0.55)';
      ctx.beginPath();
      ctx.ellipse(px - HW * 0.45, py + HH * 0.55 + drop * 0.45, 3.6, 1.5, 0.4, 0, TWO_PI);
      ctx.fill();
    }

    // Thick overhanging mossy/grassy turf lip along upper cliff crest
    ctx.fillStyle = isSand ? '#CFB886' : '#7D9B5A';
    ctx.beginPath();
    ctx.moveTo(px - HW, py - 0.6);
    ctx.lineTo(px, py + HH - 0.6);
    ctx.lineTo(px - 0.8, py + HH + 3.6);
    ctx.lineTo(px - HW * 0.34, py + HH * 0.66 + 4.8);
    ctx.lineTo(px - HW * 0.68, py + HH * 0.32 + 3.9);
    ctx.lineTo(px - HW, py + 3.1);
    ctx.closePath();
    ctx.fill();
    // Subtle shaded grass underside directly under lip
    ctx.strokeStyle = isSand ? 'rgba(138, 112, 68, 0.45)' : 'rgba(38, 56, 26, 0.48)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px - HW, py + 3.3);
    ctx.lineTo(px - HW * 0.68, py + HH * 0.32 + 4.1);
    ctx.lineTo(px - HW * 0.34, py + HH * 0.66 + 5.0);
    ctx.lineTo(px - 0.8, py + HH + 3.8);
    ctx.stroke();
  } else {
    // Strong cast cliff-base shadow projecting right-downward onto lower ground
    ctx.fillStyle = 'rgba(10, 16, 10, 0.40)';
    ctx.beginPath();
    ctx.moveTo(px, py + HH + drop);
    ctx.lineTo(px + HW, py + drop);
    ctx.lineTo(px + HW + 6.5, py + drop + 5.2);
    ctx.lineTo(px + 4.5, py + HH + drop + 7.2);
    ctx.closePath();
    ctx.fill();

    // Cool-umber shadowed SE stepped cliff face (strong 3D high-ground readability!)
    const grad = ctx.createLinearGradient(px, py + HH, px + HW, py + drop);
    if (isSand) {
      grad.addColorStop(0, '#8E734B');
      grad.addColorStop(0.55, '#6F5838');
      grad.addColorStop(1, '#503E26');
    } else {
      grad.addColorStop(0, '#625F53');
      grad.addColorStop(0.5, '#4A4941');
      grad.addColorStop(1, '#32332E');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(px, py + HH);
    ctx.lineTo(px + HW, py);
    ctx.lineTo(px + HW, py + drop);
    ctx.lineTo(px, py + HH + drop);
    ctx.closePath();
    ctx.fill();

    // Shaded stepped horizontal rock ledges & dark crevice cracks
    const strataCount = Math.max(2, elevDiff + 1);
    for (let s = 1; s <= strataCount; s++) {
      const f = s / (strataCount + 0.3);
      const yOff = drop * f;
      const jag = (0.5 - hashVal) * 2.6;
      ctx.strokeStyle = isSand
        ? 'rgba(190, 162, 114, 0.28)'
        : 'rgba(156, 154, 142, 0.28)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(px + 1, py + HH + yOff - 0.3);
      ctx.lineTo(px + HW * 0.5, py + HH * 0.5 + yOff + jag);
      ctx.lineTo(px + HW - 1.5, py + yOff + 0.3);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(14, 18, 14, 0.54)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(px + 1, py + HH + yOff + 1.2);
      ctx.lineTo(px + HW * 0.5, py + HH * 0.5 + yOff + jag + 1.5);
      ctx.lineTo(px + HW - 1.5, py + yOff + 1.7);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(14, 18, 14, 0.56)';
    ctx.lineWidth = 1.15;
    const f1 = 0.24 + hashVal * 0.16;
    const f2 = 0.62 + hashVal * 0.14;
    for (const u of [f1, f2]) {
      const fx = px + HW * u;
      const fy = py + HH * (1 - u);
      ctx.beginPath();
      ctx.moveTo(fx, fy + 2.0);
      ctx.lineTo(fx + 1.2, fy + drop * 0.58);
      ctx.lineTo(fx - 0.6, fy + drop - 0.8);
      ctx.stroke();
    }

    // Overhanging shaded mossy turf lip
    ctx.fillStyle = isSand ? '#A89060' : '#4E6939';
    ctx.beginPath();
    ctx.moveTo(px, py + HH - 0.6);
    ctx.lineTo(px + HW, py - 0.6);
    ctx.lineTo(px + HW, py + 2.9);
    ctx.lineTo(px + HW * 0.64, py + HH * 0.36 + 4.4);
    ctx.lineTo(px + HW * 0.3, py + HH * 0.7 + 3.8);
    ctx.lineTo(px, py + HH + 3.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function bakeSteppedCliffStamp(
  side: 'sw' | 'se',
  elevDiff: 1 | 2,
  isSand: boolean,
  variant: number,
): BakedSprite {
  const drop = elevDiff * ELEVATION_STEP_PX;
  const w = HW + 16;
  const h = HH + drop + 18;
  const [canvas, ctx] = createCanvas(w, h);
  const anchorX = side === 'sw' ? HW + 6 : 6;
  const anchorY = 6;
  if (ctx) {
    drawSteppedRockyCliff(
      ctx,
      anchorX,
      anchorY,
      side,
      elevDiff,
      variant === 0 ? 0.28 : 0.76,
      isSand,
    );
  }
  return {canvas, width: w, height: h, anchorX, anchorY};
}

export function drawBakedSteppedCliff(
  ctx: CanvasRenderingContext2D,
  atlas: EnvironmentAtlas,
  px: number,
  py: number,
  side: 'sw' | 'se',
  elevDiff: number,
  hashVal: number,
  isSand: boolean,
): void {
  const clampedDiff = elevDiff >= 2 ? 1 : 0;
  const list = isSand
    ? atlas.cliffStamps[side].sandstone[clampedDiff]
    : atlas.cliffStamps[side].granite[clampedDiff];
  const sp = list[hashVal > 0.5 ? 1 : 0];
  ctx.drawImage(sp.canvas, px - sp.anchorX, py - sp.anchorY, sp.width, sp.height);
}

// ============================================================================
// 4. MULTI-VARIANT PAINTERLY BIOME TREES & MOSSY CUT STUMPS
// ============================================================================

function drawFoliagePuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  colLight: string,
  colMid: string,
  colDark: string,
): void {
  const g = ctx.createRadialGradient(
    x - rx * 0.34,
    y - ry * 0.36,
    rx * 0.08,
    x,
    y,
    Math.max(rx, ry) * 1.12,
  );
  g.addColorStop(0, colLight);
  g.addColorStop(0.55, colMid);
  g.addColorStop(1, colDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TWO_PI);
  ctx.fill();
}

function bakeOakTree(variant: number): BakedSprite {
  const w = 100;
  const h = 112;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 14;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  const rng = makeRng(1001 + variant * 73);
  const lean = (variant % 2 === 0 ? 1 : -1) * (2.6 + variant * 0.85);
  const crownScale = 0.94 + (variant % 3) * 0.07;

  // Soft root ground shadow
  ctx.fillStyle = 'rgba(14, 26, 12, 0.32)';
  ctx.beginPath();
  ctx.ellipse(ax + 3, ay + 2, 25 * crownScale, 11 * crownScale, 0, 0, TWO_PI);
  ctx.fill();

  // Crooked gnarled bark trunk with flaring roots & bough forks
  const trunkG = ctx.createLinearGradient(ax - 8, ay - 32, ax + 8, ay);
  trunkG.addColorStop(0, '#84603F');
  trunkG.addColorStop(0.5, '#5B4029');
  trunkG.addColorStop(1, '#392617');
  ctx.fillStyle = trunkG;
  ctx.beginPath();
  ctx.moveTo(ax - 10.5, ay + 2.5);
  ctx.quadraticCurveTo(ax - 5.8, ay - 6.5, ax - 4.6 + lean * 0.32, ay - 31);
  ctx.lineTo(ax - 12.5 + lean * 0.65, ay - 47);
  ctx.lineTo(ax - 6.8 + lean * 0.65, ay - 48);
  ctx.lineTo(ax + lean * 0.5, ay - 37);
  ctx.lineTo(ax + 8.5 + lean * 0.72, ay - 47);
  ctx.lineTo(ax + 13 + lean * 0.72, ay - 44.5);
  ctx.lineTo(ax + 5.2 + lean * 0.32, ay - 30);
  ctx.quadraticCurveTo(ax + 6.4, ay - 6.5, ax + 11.2, ay + 2.2);
  ctx.quadraticCurveTo(ax, ay + 4.8, ax - 10.5, ay + 2.5);
  ctx.closePath();
  ctx.fill();

  // Textured bark ridges & mossy root collar
  ctx.strokeStyle = 'rgba(170, 138, 96, 0.46)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(ax - 4.2, ay - 2.5);
  ctx.quadraticCurveTo(ax - 3.2, ay - 16, ax - 3.2 + lean * 0.3, ay - 29);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(38, 24, 14, 0.52)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(ax + 1.6, ay - 1.5);
  ctx.quadraticCurveTo(ax + 1.8, ay - 14, ax + 2.2 + lean * 0.25, ay - 27);
  ctx.stroke();
  ctx.fillStyle = '#567F40';
  ctx.beginPath();
  ctx.ellipse(ax - 5.2, ay + 1.2, 3.4, 1.5, -0.25, 0, TWO_PI);
  ctx.fill();

  // 4 distinct broadleaf silhouettes & botanical palettes:
  // v0: Broad gnarled emerald Oak; v1: Tall graceful highland Elm; v2: Deep shaded woodland Oak; v3: Warm golden-olive Birch/Oak
  const palettes = [
    {hi: '#8AB058', mid: '#4E793A', lo: '#264422', deep: '#192F17', top: '#ACC970'},
    {hi: '#97BD5F', mid: '#588740', lo: '#2D5026', deep: '#1C3518', top: '#C0D97C'},
    {hi: '#70984B', mid: '#3A6230', lo: '#1D391D', deep: '#122613', top: '#8FB762'},
    {hi: '#C7AE54', mid: '#8F7A33', lo: '#564920', deep: '#362E14', top: '#E8D276'},
  ];
  const pal = palettes[variant % palettes.length];
  const isTallElm = variant % 4 === 1;
  const xSpread = isTallElm ? 0.8 : variant % 4 === 3 ? 0.94 : 1.08;
  const yStretch = isTallElm ? 1.18 : 0.98;

  const cy = ay - (isTallElm ? 59 : 52) * crownScale;
  const cx = ax + lean;

  // Back/underside deep shadowed foliage clusters
  const underClusters = [
    [-18, 12, 17, 13],
    [17, 11, 18, 13],
    [0, 14, 21, 13],
    [-23, 1, 15, 12],
    [22, 2, 16, 12],
  ];
  for (const [ox, oy, rx, ry] of underClusters) {
    drawFoliagePuff(
      ctx,
      cx + ox * crownScale * xSpread,
      cy + oy * crownScale * yStretch,
      rx * crownScale * xSpread,
      ry * crownScale * yStretch,
      pal.mid,
      pal.lo,
      pal.deep,
    );
  }

  // Mid-canopy full bough clusters (7 organic overlapping clusters)
  const midClusters = [
    [-15, -4, 17, 14],
    [14, -3, 17, 14],
    [0, -16, 19, 15],
    [-3, 3, 18, 13],
    [17, -12, 13.5, 11],
    [-17, -13, 14.5, 11.5],
    [7, 4, 14, 11],
  ];
  for (const [ox, oy, rx, ry] of midClusters) {
    drawFoliagePuff(
      ctx,
      cx + ox * crownScale * xSpread + (rng() - 0.5) * 3,
      cy + oy * crownScale * yStretch + (rng() - 0.5) * 2.5,
      rx * crownScale * xSpread,
      ry * crownScale * yStretch,
      pal.hi,
      pal.mid,
      pal.lo,
    );
  }

  // Sunlit top-left leaf highlight clusters + crisp painterly leaf-dab brushwork
  const hiClusters = [
    [-14, -17, 11.5, 8.5],
    [-2, -25, 12.5, 8.8],
    [-20, -6, 9.8, 7.5],
    [6, -16, 9.2, 7.0],
    [-8, -8, 10.2, 7.6],
  ];
  for (const [ox, oy, rx, ry] of hiClusters) {
    const px = cx + ox * crownScale * xSpread;
    const py = cy + oy * crownScale * yStretch;
    drawFoliagePuff(
      ctx,
      px,
      py,
      rx * crownScale * xSpread,
      ry * crownScale * yStretch,
      pal.top,
      pal.hi,
      pal.mid,
    );
  }

  // Delicate clustered painterly leaf dabs on sunlit upper-left crown
  ctx.fillStyle = pal.top;
  for (let d = 0; d < 14; d++) {
    const dx = (-24 + rng() * 34) * crownScale * xSpread;
    const dy = (-28 + rng() * 24) * crownScale * yStretch;
    ctx.beginPath();
    ctx.ellipse(cx + dx, cy + dy, 2.8 + rng() * 1.6, 1.6 + rng() * 0.9, rng() * 0.8, 0, TWO_PI);
    ctx.fill();
  }

  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

function bakePineTree(variant: number): BakedSprite {
  const w = 82;
  const h = 118;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 12;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  const tall = 0.94 + (variant % 3) * 0.07;
  const lean = (variant % 2 === 0 ? -1 : 1) * 1.6;

  // Soft ground shadow
  ctx.fillStyle = 'rgba(12, 24, 12, 0.34)';
  ctx.beginPath();
  ctx.ellipse(ax + 3, ay + 2, 20, 8.8, 0, 0, TWO_PI);
  ctx.fill();

  // Warm umber conifer trunk & root flare
  const tg = ctx.createLinearGradient(ax - 5, ay - 26, ax + 5, ay);
  tg.addColorStop(0, '#724E30');
  tg.addColorStop(0.55, '#4F341F');
  tg.addColorStop(1, '#311F12');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(ax - 7.0, ay + 1.8);
  ctx.lineTo(ax - 3.4, ay - 28);
  ctx.lineTo(ax + 3.4, ay - 28);
  ctx.lineTo(ax + 7.0, ay + 1.8);
  ctx.closePath();
  ctx.fill();

  const tones = [
    {hi: '#64924F', tip: '#82AE64', mid: '#325A34', lo: '#1A3620'},
    {hi: '#5A854B', tip: '#76A05E', mid: '#2B5030', lo: '#16301D'},
    {hi: '#6C9652', tip: '#8AB568', mid: '#386237', lo: '#1E3C24'},
    {hi: '#527C46', tip: '#6E985A', mid: '#26492D', lo: '#142B1A'},
  ];
  const pal = tones[variant % tones.length];

  // 6 Serrated tiered spruce/pine boughs from base up to sharp sunlit evergreen leader
  const tiers = 6;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const ty = ay - 18 - f * 70 * tall;
    const halfW = (25.5 - f * 17.5) * (0.95 + (variant % 2) * 0.08);
    const tierH = (22 - f * 7.5) * tall;
    const cx = ax + lean * f;

    // Serrated jagged bough skirt (dark deep-emerald shadowed underside)
    const drawSerratedTier = (
      col: string,
      widthMult: number,
      yDrop: number,
      leftBias = 0,
    ) => {
      const hw = halfW * widthMult;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx + leftBias, ty - tierH);
      // Right serrated edge
      ctx.lineTo(cx + hw * 0.56 + leftBias, ty - tierH * 0.36);
      ctx.lineTo(cx + hw * 0.42 + leftBias, ty - tierH * 0.28);
      ctx.lineTo(cx + hw + leftBias, ty + yDrop);
      // Bottom scalloped drooping pine-bough needles
      ctx.lineTo(cx + hw * 0.62 + leftBias, ty + yDrop + 3.6);
      ctx.lineTo(cx + hw * 0.35 + leftBias, ty + yDrop + 1.4);
      ctx.lineTo(cx + leftBias, ty + yDrop + 4.8);
      ctx.lineTo(cx - hw * 0.35 + leftBias, ty + yDrop + 1.4);
      ctx.lineTo(cx - hw * 0.62 + leftBias, ty + yDrop + 3.6);
      ctx.lineTo(cx - hw + leftBias, ty + yDrop);
      // Left serrated edge
      ctx.lineTo(cx - hw * 0.42 + leftBias, ty - tierH * 0.28);
      ctx.lineTo(cx - hw * 0.56 + leftBias, ty - tierH * 0.36);
      ctx.closePath();
      ctx.fill();
    };

    drawSerratedTier(pal.lo, 1.0, 2.5, 0);
    drawSerratedTier(pal.mid, 0.92, 0.4, -0.5);

    // Sunlit top-left evergreen needle highlight boughs
    ctx.fillStyle = pal.hi;
    ctx.beginPath();
    ctx.moveTo(cx, ty - tierH);
    ctx.lineTo(cx + halfW * 0.14, ty - tierH * 0.25);
    ctx.lineTo(cx + halfW * 0.16, ty + 1.6);
    ctx.lineTo(cx - halfW * 0.22, ty + 3.2);
    ctx.lineTo(cx - halfW * 0.52, ty + 1.2);
    ctx.lineTo(cx - halfW * 0.9, ty + 0.2);
    ctx.lineTo(cx - halfW * 0.48, ty - tierH * 0.35);
    ctx.closePath();
    ctx.fill();

    // Crisp sunlit top-left needle tip dabs
    ctx.strokeStyle = pal.tip;
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.82, ty - 0.3);
    ctx.lineTo(cx - halfW * 0.46, ty - tierH * 0.34);
    ctx.moveTo(cx - halfW * 0.26, ty + 1.8);
    ctx.lineTo(cx - halfW * 0.05, ty - tierH * 0.62);
    ctx.stroke();
  }

  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

function bakePalmTree(variant: number): BakedSprite {
  const w = 100;
  const h = 114;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 12;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  const curveSign = variant === 1 ? -1 : 1;
  const bend = curveSign * (13 + variant * 3.2);
  const crownX = ax + bend;
  const crownY = ay - (66 + (variant % 2) * 7);

  // Soft sand contact shadow
  ctx.fillStyle = 'rgba(42, 34, 20, 0.28)';
  ctx.beginPath();
  ctx.ellipse(ax + curveSign * 8, ay + 2, 19, 7.8, 0, 0, TWO_PI);
  ctx.fill();

  // Curved ringed golden-brown palm trunk (tapered segments with warm sunlit left bark rings)
  const segs = 13;
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    const bezX = (u: number) => ax + bend * u * u + curveSign * Math.sin(u * Math.PI) * 4.4;
    const bezY = (u: number) => ay - (ay - crownY) * u;
    const x0 = bezX(u0);
    const y0 = bezY(u0);
    const x1 = bezX(u1);
    const y1 = bezY(u1);
    const halfW = 5.6 - u0 * 2.7;
    ctx.strokeStyle = i % 2 === 0 ? '#92704A' : '#745636';
    ctx.lineWidth = halfW * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(196, 164, 112, 0.48)';
    ctx.lineWidth = Math.max(1.2, halfW * 0.72);
    ctx.beginPath();
    ctx.moveTo(x0 - halfW * 0.45, y0);
    ctx.lineTo(x1 - halfW * 0.45, y1);
    ctx.stroke();
  }

  // Fibrous palm crown collar & hanging warm-amber date clusters
  ctx.fillStyle = '#6B4A2A';
  ctx.beginPath();
  ctx.ellipse(crownX, crownY + 2, 5.5, 3.6, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#D4822A';
  for (const [ox, oy] of [[-4.5, 5.5], [3.5, 6.2], [0, 8.5], [-2.5, 8.2]]) {
    ctx.beginPath();
    ctx.arc(crownX + ox, crownY + oy, 2.6, 0, TWO_PI);
    ctx.fill();
  }

  // Sweeping arched feathered date-palm fronds (shaded rear -> sunlit top fronds)
  const fronds = [
    {ang: -2.65, len: 30, droop: 15, col: '#345D2D', hi: '#568542'},
    {ang: -0.45, len: 31, droop: 16, col: '#2E5428', hi: '#4C793B'},
    {ang: 0.28, len: 28, droop: 19, col: '#2B4E26', hi: '#467036'},
    {ang: 2.82, len: 29, droop: 18, col: '#3C6732', hi: '#67954B'},
    {ang: -2.08, len: 27, droop: 8.5, col: '#50803E', hi: '#84AE56'},
    {ang: -1.08, len: 26, droop: 7.5, col: '#477638', hi: '#749E4E'},
    {ang: -1.56, len: 24, droop: 4.5, col: '#5F9046', hi: '#98BE66'},
  ];
  for (const fr of fronds) {
    const ex = crownX + Math.cos(fr.ang) * fr.len;
    const ey = crownY + Math.sin(fr.ang) * fr.len * 0.64 + fr.droop;
    const mx = crownX + Math.cos(fr.ang) * fr.len * 0.54;
    const my = crownY + Math.sin(fr.ang) * fr.len * 0.44 - 5.5;

    ctx.fillStyle = fr.col;
    ctx.beginPath();
    ctx.moveTo(crownX, crownY);
    ctx.quadraticCurveTo(mx, my - 5.2, ex, ey);
    ctx.quadraticCurveTo(mx, my + 5.0, crownX, crownY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = fr.hi;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(crownX, crownY);
    ctx.quadraticCurveTo(mx, my - 1.5, ex, ey);
    ctx.stroke();

    // Dense feathered palm leaflets fanning off arching frond spine
    ctx.strokeStyle = fr.hi;
    ctx.lineWidth = 1.05;
    for (let k = 1; k <= 7; k++) {
      const u = k / 8;
      const sx = (1 - u) * (1 - u) * crownX + 2 * (1 - u) * u * mx + u * u * ex;
      const sy = (1 - u) * (1 - u) * crownY + 2 * (1 - u) * u * my + u * u * ey;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(fr.ang) * 2.2, sy + 6.0);
      ctx.stroke();
    }
  }

  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

function bakeBambooCluster(variant: number): BakedSprite {
  const w = 86;
  const h = 108;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 12;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  // Soft mossy ground shadow
  ctx.fillStyle = 'rgba(14, 30, 16, 0.30)';
  ctx.beginPath();
  ctx.ellipse(ax, ay + 2, 19, 7.8, 0, 0, TWO_PI);
  ctx.fill();

  // 6 graceful segmented emerald bamboo culms with golden nodes & slender pointed bamboo leaves
  const stalks = [
    {ox: -11, topX: -18 - variant, topY: 22, col: '#3B6F3C', hi: '#7CB25E'},
    {ox: -5, topX: -8 + variant, topY: 11, col: '#4B8446', hi: '#90C46B'},
    {ox: 0, topX: -1, topY: 8, col: '#548E4C', hi: '#9ED076'},
    {ox: 4, topX: 6 - variant, topY: 15, col: '#336336', hi: '#6CA155'},
    {ox: 9, topX: 16 + variant, topY: 23, col: '#427941', hi: '#82B660'},
    {ox: -2, topX: 10, topY: 28, col: '#3A6B3A', hi: '#74AA5A'},
  ];

  for (const st of stalks) {
    const sx = ax + st.ox;
    const ex = ax + st.topX;
    const ey = st.topY;
    ctx.strokeStyle = st.col;
    ctx.lineWidth = 3.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, ay);
    ctx.quadraticCurveTo((sx + ex) * 0.5, (ay + ey) * 0.5 - 4, ex, ey);
    ctx.stroke();

    // Sunlit culm highlight
    ctx.strokeStyle = st.hi;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(sx - 0.8, ay - 2);
    ctx.quadraticCurveTo((sx + ex) * 0.5 - 0.8, (ay + ey) * 0.5 - 4, ex - 0.6, ey + 2);
    ctx.stroke();

    // Pale bamboo node rings
    ctx.strokeStyle = '#E2EBA8';
    ctx.lineWidth = 1.05;
    for (let seg = 1; seg <= 4; seg++) {
      const f = seg / 5;
      const nx = sx + (ex - sx) * f;
      const ny = ay + (ey - ay) * f;
      ctx.beginPath();
      ctx.moveTo(nx - 2.1, ny);
      ctx.lineTo(nx + 2.1, ny);
      ctx.stroke();
    }

    // Lush layered foliage tuft + pointed lanceolate bamboo leaves radiating gracefully
    const leafAnchors = [
      [ex, ey + 5],
      [ex + (st.ox < 0 ? -6 : 6), ey + 16],
      [(sx + ex) * 0.5 + (st.ox < 0 ? -5 : 5), (ay + ey) * 0.5 - 6],
    ];
    for (const [lx, ly] of leafAnchors) {
      drawFoliagePuff(ctx, lx, ly, 9.5, 5.5, '#99CC6F', '#4C8545', '#244E2A');
      // Crisp slender pointed bamboo leaf blades
      for (let b = 0; b < 4; b++) {
        const ang = -2.6 + b * 0.78 + (st.ox < 0 ? -0.3 : 0.25);
        const len = 8.5 + (b % 2) * 3.0;
        const bx = lx + Math.cos(ang) * len;
        const by = ly + Math.sin(ang) * len * 0.65 + 2.2;
        ctx.strokeStyle = b % 2 === 0 ? '#A8D87B' : '#3F763C';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo((lx + bx) * 0.5, (ly + by) * 0.5 - 2.2, bx, by);
        ctx.stroke();
      }
    }
  }

  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

function bakeMossyStump(variant: number): BakedSprite {
  const w = 46;
  const h = 34;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 9;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  // Soft ground shadow
  ctx.fillStyle = 'rgba(18, 28, 14, 0.32)';
  ctx.beginPath();
  ctx.ellipse(ax + 1.5, ay + 2, 12.5, 5.4, 0, 0, TWO_PI);
  ctx.fill();

  // Flaring dark-bark roots & stump body
  const bg = ctx.createLinearGradient(ax - 9, ay - 7, ax + 9, ay + 3);
  bg.addColorStop(0, '#7C5839');
  bg.addColorStop(0.55, '#5B3E27');
  bg.addColorStop(1, '#372415');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(ax - 10.5, ay + 2.5);
  ctx.quadraticCurveTo(ax - 6.8, ay - 1, ax - 6.2, ay - 7.2);
  ctx.lineTo(ax + 6.2, ay - 7.2);
  ctx.quadraticCurveTo(ax + 6.8, ay - 1, ax + 10.8, ay + 2.2);
  ctx.quadraticCurveTo(ax + 3, ay + 4.8, ax - 1.5, ay + 3.6);
  ctx.quadraticCurveTo(ax - 6.2, ay + 5.0, ax - 10.5, ay + 2.5);
  ctx.closePath();
  ctx.fill();

  // Freshly cut pale heartwood top + bark rim + growth rings + radial heartwood check crack
  ctx.fillStyle = '#6B492D';
  ctx.beginPath();
  ctx.ellipse(ax, ay - 7.2, 6.6, 3.3, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#DCC08E';
  ctx.beginPath();
  ctx.ellipse(ax, ay - 7.2, 5.8, 2.8, 0, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = '#9E7848';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.ellipse(ax, ay - 7.2, 3.8, 1.8, 0, 0, TWO_PI);
  ctx.stroke();
  ctx.fillStyle = '#A88250';
  ctx.beginPath();
  ctx.ellipse(ax, ay - 7.2, 1.5, 0.72, 0, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 48, 26, 0.65)';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(ax, ay - 7.2);
  ctx.lineTo(ax + 4.4, ay - 6.2);
  ctx.stroke();

  // Emerald moss creeping up the damp shaded base of the stump
  ctx.fillStyle = '#5D8843';
  ctx.beginPath();
  ctx.ellipse(ax - 4.6 + variant * 1.4, ay - 1.4, 3.6, 2.3, -0.3, 0, TWO_PI);
  ctx.ellipse(ax + 4.4, ay + 0.5, 2.7, 1.6, 0.2, 0, TWO_PI);
  ctx.fill();

  // Scattered freshly chopped pale woodchips
  ctx.fillStyle = '#D4B27A';
  ctx.fillRect(ax - 11.5, ay + 2.5, 3.3, 1.4);
  ctx.fillRect(ax + 7.8, ay + 1.5, 2.9, 1.3);
  ctx.fillRect(ax - 3.2, ay + 4.4, 2.6, 1.2);

  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

// ============================================================================
// 5. 3-STAGE DEPLETION PAINTERLY RESOURCE NODES, 3x3 CROPLAND & CROWNSTONE
// ============================================================================

function drawRockFacet(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
}

function bakeGoldSeam(stage: 0 | 1 | 2, variant: number): BakedSprite {
  const w = 80;
  const h = 60;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 12;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  const mirror = variant % 2 === 1 ? -1 : 1;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.scale(mirror, 1);

  const shadowScale = stage === 0 ? 1.0 : stage === 1 ? 0.78 : 0.56;
  ctx.fillStyle = 'rgba(18, 24, 16, 0.36)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 29 * shadowScale, 13 * shadowScale, 0, 0, TWO_PI);
  ctx.fill();

  const drawOutcrop = (ox: number, oy: number, s: number) => {
    // Sunlit top-left dark granite facet
    drawRockFacet(
      ctx,
      [
        [ox - 16 * s, oy + 2 * s],
        [ox - 11 * s, oy - 13 * s],
        [ox - 1 * s, oy - 21 * s],
        [ox + 3 * s, oy - 7 * s],
        [ox - 4 * s, oy + 5 * s],
      ],
      '#5C5B58',
    );
    // Mid-lit crown facet
    drawRockFacet(
      ctx,
      [
        [ox - 1 * s, oy - 21 * s],
        [ox + 9 * s, oy - 14 * s],
        [ox + 3 * s, oy - 7 * s],
      ],
      '#78746C',
    );
    // Shaded right granite facet
    drawRockFacet(
      ctx,
      [
        [ox + 9 * s, oy - 14 * s],
        [ox + 16 * s, oy + 1 * s],
        [ox + 6 * s, oy + 5 * s],
        [ox - 4 * s, oy + 5 * s],
        [ox + 3 * s, oy - 7 * s],
      ],
      '#393B3E',
    );

    // Rich gleaming warm-ochre & amber metallic gold veins laced through dark granite
    drawRockFacet(
      ctx,
      [
        [ox - 8.5 * s, oy - 8 * s],
        [ox - 1 * s, oy - 17.5 * s],
        [ox + 4.5 * s, oy - 12 * s],
        [ox - 2 * s, oy - 3.8 * s],
      ],
      '#EAB308',
    );
    drawRockFacet(
      ctx,
      [
        [ox + 4 * s, oy - 10 * s],
        [ox + 11.5 * s, oy - 4 * s],
        [ox + 7.2 * s, oy + 1.2 * s],
        [ox + 1 * s, oy - 3 * s],
      ],
      '#CA8A04',
    );
    // Crisp top-left white-gold specular glint
    drawRockFacet(
      ctx,
      [
        [ox - 5.2 * s, oy - 10.2 * s],
        [ox - 1 * s, oy - 16.5 * s],
        [ox + 1.6 * s, oy - 13 * s],
        [ox - 2 * s, oy - 7.8 * s],
      ],
      '#FEF9C3',
    );
  };

  if (stage === 0) {
    drawOutcrop(-16, -3, 0.84);
    drawOutcrop(16, -2, 0.86);
    drawOutcrop(-3, -6, 0.94);
    drawOutcrop(2, 3, 1.16);
  } else if (stage === 1) {
    drawOutcrop(-10, 2, 0.6);
    drawOutcrop(7, 3, 0.78);
  } else {
    drawOutcrop(1, 5, 0.44);
  }

  // Scattered loose golden ore chunks around base
  const nuggets =
    stage === 0
      ? [
          [-22, 5, 3.3],
          [19, 6, 3.5],
          [-6, 8, 2.8],
          [9, 7, 2.6],
        ]
      : stage === 1
        ? [
            [-16, 6, 2.8],
            [14, 6, 2.6],
            [2, 8, 2.2],
          ]
        : [
            [-10, 6, 2.2],
            [8, 5, 2.0],
          ];
  for (const [nx, ny, nr] of nuggets) {
    ctx.fillStyle = '#4B4B49';
    ctx.beginPath();
    ctx.ellipse(nx, ny, nr * 1.2, nr * 0.7, 0.2, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.ellipse(nx - 0.5, ny - 0.6, nr * 0.75, nr * 0.45, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(nx - 0.9, ny - 0.9, nr * 0.28, 0, TWO_PI);
    ctx.fill();
  }

  ctx.restore();
  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

function bakeStoneQuarry(stage: 0 | 1 | 2, variant: number): BakedSprite {
  const w = 80;
  const h = 56;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 12;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  const mirror = variant % 2 === 1 ? -1 : 1;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.scale(mirror, 1);

  const shadowScale = stage === 0 ? 1.0 : stage === 1 ? 0.78 : 0.58;
  // Pale limestone quarry dust halo + grounded shadow
  ctx.fillStyle = 'rgba(212, 216, 210, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 31 * shadowScale, 13.5 * shadowScale, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 26, 22, 0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 25 * shadowScale, 10.5 * shadowScale, 0, 0, TWO_PI);
  ctx.fill();

  const drawLimestoneSlab = (ox: number, oy: number, sw: number, sh: number) => {
    drawRockFacet(
      ctx,
      [
        [ox, oy - sh - sw * 0.36],
        [ox + sw * 0.75, oy - sh],
        [ox, oy - sh + sw * 0.36],
        [ox - sw * 0.75, oy - sh],
      ],
      '#E0E6EA',
    );
    drawRockFacet(
      ctx,
      [
        [ox - sw * 0.75, oy - sh],
        [ox, oy - sh + sw * 0.36],
        [ox, oy + sw * 0.36],
        [ox - sw * 0.75, oy],
      ],
      '#A6B0B8',
    );
    drawRockFacet(
      ctx,
      [
        [ox, oy - sh + sw * 0.36],
        [ox + sw * 0.75, oy - sh],
        [ox + sw * 0.75, oy],
        [ox, oy + sw * 0.36],
      ],
      '#6A7681',
    );
    // Crisp top-left chiseled bevel highlight + subtle quarry chisel seam
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.62)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(ox - sw * 0.7, oy - sh);
    ctx.lineTo(ox, oy - sh - sw * 0.34);
    ctx.lineTo(ox + sw * 0.65, oy - sh);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.32)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(ox - sw * 0.65, oy - sh * 0.45);
    ctx.lineTo(ox, oy - sh * 0.45 + sw * 0.32);
    ctx.lineTo(ox + sw * 0.65, oy - sh * 0.45);
    ctx.stroke();
  };

  if (stage === 0) {
    drawLimestoneSlab(-15, 0, 17, 15);
    drawLimestoneSlab(15, 1, 16, 13);
    drawLimestoneSlab(0, -1, 21, 23);
    drawLimestoneSlab(-4, -17, 12, 9);
  } else if (stage === 1) {
    drawLimestoneSlab(-9, 2, 14, 9);
    drawLimestoneSlab(9, 3, 15, 11);
  } else {
    drawLimestoneSlab(-2, 4, 11, 4.5);
    drawLimestoneSlab(9, 5, 6.5, 3.0);
  }

  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(-17 * shadowScale, 5, 4, 2.2);
  ctx.fillRect(14 * shadowScale, 4, 3.6, 2.0);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(4, 7, 3.2, 1.8);

  ctx.restore();
  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

function bakeBerryThicket(stage: 0 | 1 | 2, variant: number): BakedSprite {
  const w = 70;
  const h = 52;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 10;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  const rng = makeRng(4001 + stage * 131 + variant * 47);
  const scale = stage === 0 ? 1.0 : stage === 1 ? 0.86 : 0.72;

  ctx.fillStyle = 'rgba(14, 28, 14, 0.32)';
  ctx.beginPath();
  ctx.ellipse(ax + 1, ay + 2, 23.5 * scale, 10.2 * scale, 0, 0, TWO_PI);
  ctx.fill();

  // Woody bramble stems visible especially when thinned at Stage 2
  ctx.strokeStyle = '#5B3F24';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(ax - 7 * scale, ay + 1);
  ctx.lineTo(ax - 13 * scale, ay - 11.5 * scale);
  ctx.moveTo(ax, ay + 1);
  ctx.lineTo(ax + 2 * scale, ay - 14.5 * scale);
  ctx.moveTo(ax + 6 * scale, ay + 1);
  ctx.lineTo(ax + 13.5 * scale, ay - 10.5 * scale);
  ctx.stroke();

  const puffs =
    stage === 0
      ? [
          [-13, -6, 12.5, 9],
          [13, -6, 12.5, 9],
          [0, -4, 15.5, 10],
          [-7, -14, 11.5, 8.5],
          [8, -13, 11.5, 8.5],
          [0, -18, 11.5, 8],
        ]
      : stage === 1
        ? [
            [-11, -6, 10.5, 8],
            [11, -5, 10.5, 8],
            [0, -12, 12, 8.5],
            [-4, -5, 11, 8],
          ]
        : [
            [-8, -5, 8.5, 6.5],
            [8, -5, 8.5, 6.5],
            [0, -10, 9.2, 6.8],
          ];

  for (const [ox, oy, rx, ry] of puffs) {
    drawFoliagePuff(
      ctx,
      ax + ox * scale,
      ay + oy * scale,
      rx * scale,
      ry * scale,
      '#5E8E43',
      '#355E2B',
      '#1A361A',
    );
  }

  // Abundant bright ruby-crimson berries at Stage 0 -> half-picked at Stage 1 -> sparse twigs at Stage 2
  const berryCount = stage === 0 ? 25 : stage === 1 ? 9 : 2;
  for (let b = 0; b < berryCount; b++) {
    const ang = (b / Math.max(1, berryCount)) * TWO_PI + rng() * 0.4;
    const rad = (4 + rng() * 14.5) * scale;
    const bx = ax + Math.cos(ang) * rad;
    const by = ay - 10 * scale + Math.sin(ang) * rad * 0.55;
    ctx.fillStyle = '#BE123C';
    ctx.beginPath();
    ctx.arc(bx, by, 2.25, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#FDA4AF';
    ctx.beginPath();
    ctx.arc(bx - 0.6, by - 0.6, 0.95, 0, TWO_PI);
    ctx.fill();
  }

  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

/**
 * Pre-bakes a lush 3x3 isometric plowed Cropland soil plot (or harvested pale stubble plot)
 * with feathered earthen apron, 11 rich tilled loam furrow rows, corner wooden fence posts,
 * and weathered timber boundary rails ONCE into offscreen canvases for locked 60 FPS!
 */
function bakeCroplandBase3x3(isStubble: boolean): BakedSprite {
  const halfSpanX = 3 * HW; // 96
  const halfSpanY = 3 * HH; // 48
  const padX = 14;
  const padTop = 18;
  const padBot = 14;
  const w = halfSpanX * 2 + padX * 2;
  const h = halfSpanY * 2 + padTop + padBot;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = padTop + halfSpanY;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  const pTop = {wx: ax, wy: ay - halfSpanY};
  const pRight = {wx: ax + halfSpanX, wy: ay};
  const pBot = {wx: ax, wy: ay + halfSpanY};
  const pLeft = {wx: ax - halfSpanX, wy: ay};

  // Soft feathered earthen apron so the 3x3 plot blends organically into surrounding highland grass
  ctx.fillStyle = 'rgba(92, 74, 46, 0.34)';
  ctx.beginPath();
  ctx.moveTo(pTop.wx, pTop.wy - 3.5);
  ctx.lineTo(pRight.wx + 5.5, pRight.wy);
  ctx.lineTo(pBot.wx, pBot.wy + 3.5);
  ctx.lineTo(pLeft.wx - 5.5, pLeft.wy);
  ctx.closePath();
  ctx.fill();

  // Rich dark tilled loam soil base (or drier sun-bleached harvested earth when stubble)
  const soilGrad = ctx.createLinearGradient(pTop.wx, pTop.wy, pBot.wx, pBot.wy);
  if (isStubble) {
    soilGrad.addColorStop(0, '#8E7954');
    soilGrad.addColorStop(0.55, '#7A6644');
    soilGrad.addColorStop(1, '#665436');
  } else {
    soilGrad.addColorStop(0, '#5E4226');
    soilGrad.addColorStop(0.5, '#4A311B');
    soilGrad.addColorStop(1, '#382312');
  }
  ctx.beginPath();
  ctx.moveTo(pTop.wx, pTop.wy);
  ctx.lineTo(pRight.wx, pRight.wy);
  ctx.lineTo(pBot.wx, pBot.wy);
  ctx.lineTo(pLeft.wx, pLeft.wy);
  ctx.closePath();
  ctx.fillStyle = soilGrad;
  ctx.fill();

  // Subtle organic soil mottling clipped to the 3x3 diamond
  ctx.save();
  ctx.clip();
  const rng = makeRng(isStubble ? 9012 : 7041);
  for (let m = 0; m < 10; m++) {
    ctx.fillStyle =
      m % 2 === 0
        ? isStubble
          ? 'rgba(176, 156, 112, 0.16)'
          : 'rgba(118, 84, 50, 0.16)'
        : 'rgba(26, 15, 7, 0.18)';
    ctx.beginPath();
    ctx.ellipse(
      ax + (rng() - 0.5) * halfSpanX * 1.3,
      ay + (rng() - 0.5) * halfSpanY * 1.2,
      14 + rng() * 14,
      5.5 + rng() * 6,
      0.1,
      0,
      TWO_PI,
    );
    ctx.fill();
  }

  // 11 rich plowed medieval soil furrows across the 3x3 plot
  const rows = 11;
  for (let i = 1; i <= rows; i++) {
    const f = i / (rows + 1);
    const sx = pTop.wx + (pLeft.wx - pTop.wx) * f;
    const sy = pTop.wy + (pLeft.wy - pTop.wy) * f;
    const ex = pRight.wx + (pBot.wx - pRight.wx) * f;
    const ey = pRight.wy + (pBot.wy - pRight.wy) * f;

    // Deep shaded furrow trough
    ctx.strokeStyle = isStubble
      ? 'rgba(84, 68, 42, 0.44)'
      : 'rgba(28, 16, 7, 0.66)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 1.5);
    ctx.lineTo(ex, ey + 1.5);
    ctx.stroke();

    // Sunlit warm topsoil crest
    ctx.strokeStyle = isStubble
      ? 'rgba(164, 144, 102, 0.44)'
      : 'rgba(124, 90, 56, 0.50)';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 0.8);
    ctx.lineTo(ex, ey - 0.8);
    ctx.stroke();

    if (isStubble) {
      // Dry pale harvested wheat stubble tufts baked straight in
      ctx.strokeStyle = 'rgba(212, 192, 136, 0.76)';
      ctx.lineWidth = 1.15;
      for (let k = 1; k <= 8; k++) {
        const u = k / 9;
        const tx = sx + (ex - sx) * u;
        const ty = sy + (ey - sy) * u;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + (k % 2 === 0 ? 1.5 : -1.5), ty - 2.6);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // Weathered timber perimeter rails & wooden fence posts along all 4 corners + mid-edges
  ctx.strokeStyle = 'rgba(122, 84, 48, 0.85)';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(pTop.wx, pTop.wy - 4.2);
  ctx.lineTo(pRight.wx, pRight.wy - 4.2);
  ctx.lineTo(pBot.wx, pBot.wy - 4.2);
  ctx.lineTo(pLeft.wx, pLeft.wy - 4.2);
  ctx.closePath();
  ctx.stroke();

  const posts = [
    pTop,
    pRight,
    pBot,
    pLeft,
    {wx: (pTop.wx + pRight.wx) * 0.5, wy: (pTop.wy + pRight.wy) * 0.5},
    {wx: (pRight.wx + pBot.wx) * 0.5, wy: (pRight.wy + pBot.wy) * 0.5},
    {wx: (pBot.wx + pLeft.wx) * 0.5, wy: (pBot.wy + pLeft.wy) * 0.5},
    {wx: (pLeft.wx + pTop.wx) * 0.5, wy: (pLeft.wy + pTop.wy) * 0.5},
  ];
  for (let pi = 0; pi < posts.length; pi++) {
    const pt = posts[pi];
    const isCorner = pi < 4;
    const pw = isCorner ? 3.8 : 2.8;
    const ph = isCorner ? 10.0 : 8.0;
    ctx.fillStyle = 'rgba(20, 14, 8, 0.30)';
    ctx.beginPath();
    ctx.ellipse(pt.wx + 1.5, pt.wy + 1.0, pw, pw * 0.45, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#6B4423';
    ctx.fillRect(pt.wx - pw * 0.5, pt.wy - ph + 1, pw, ph);
    ctx.fillStyle = '#9E6E40';
    ctx.fillRect(pt.wx - pw * 0.5, pt.wy - ph + 1, pw * 0.42, ph);
  }

  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

function bakeCrownstonePlinth(): BakedSprite {
  const w = 54;
  const h = 56;
  const [canvas, ctx] = createCanvas(w, h);
  const ax = w * 0.5;
  const ay = h - 12;
  if (!ctx) return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};

  // Soft olive-charcoal contact shadow
  ctx.fillStyle = 'rgba(18, 24, 16, 0.38)';
  ctx.beginPath();
  ctx.ellipse(ax + 1, ay + 2, 16.5, 7.8, 0, 0, TWO_PI);
  ctx.fill();

  // Mossy carved stone plinth base (stepped chiseled pedestal, zero thick black outlines)
  drawRockFacet(
    ctx,
    [
      [ax, ay - 9.5],
      [ax + 14.5, ay - 2],
      [ax, ay + 5.5],
      [ax - 14.5, ay - 2],
    ],
    '#AAB2B8',
  );
  drawRockFacet(
    ctx,
    [
      [ax - 14.5, ay - 2],
      [ax, ay + 5.5],
      [ax, ay + 9.2],
      [ax - 14.5, ay + 1.8],
    ],
    '#7F8890',
  );
  drawRockFacet(
    ctx,
    [
      [ax, ay + 5.5],
      [ax + 14.5, ay - 2],
      [ax + 14.5, ay + 1.8],
      [ax, ay + 9.2],
    ],
    '#525B64',
  );
  // Subtle moss creeping over carved stone plinth corners
  ctx.fillStyle = '#567E40';
  ctx.beginPath();
  ctx.ellipse(ax - 8.5, ay + 1.2, 4.0, 1.9, 0.3, 0, TWO_PI);
  ctx.ellipse(ax + 9.2, ay - 1.0, 3.0, 1.5, -0.2, 0, TWO_PI);
  ctx.fill();

  // Miniature gilded-brass & carved-stone reliquary coffer resting atop plinth
  const cy = ay - 8;
  drawRockFacet(
    ctx,
    [
      [ax - 8.5, cy - 9.5],
      [ax, cy - 5],
      [ax, cy + 4.5],
      [ax - 8.5, cy],
    ],
    '#DDA83A',
  );
  drawRockFacet(
    ctx,
    [
      [ax, cy - 5],
      [ax + 8.5, cy - 9.5],
      [ax + 8.5, cy],
      [ax, cy + 4.5],
    ],
    '#9B6E1B',
  );
  // Gabled gilded reliquary roof
  drawRockFacet(
    ctx,
    [
      [ax, cy - 17],
      [ax - 9.0, cy - 9.5],
      [ax, cy - 5],
    ],
    '#FDE047',
  );
  drawRockFacet(
    ctx,
    [
      [ax, cy - 17],
      [ax + 9.0, cy - 9.5],
      [ax, cy - 5],
    ],
    '#CA8A04',
  );
  // Carved recessed bronze arch & warm specular finial crest
  ctx.fillStyle = '#FEF9C3';
  ctx.beginPath();
  ctx.arc(ax, cy - 18, 2.4, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(ax - 5.6, cy - 6.2, 3.4, 6.2);
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(ax - 4.0, cy - 3.2, 1.3, 0, TWO_PI);
  ctx.fill();

  return {canvas, width: w, height: h, anchorX: ax, anchorY: ay};
}

// ============================================================================
// 6. ATLAS SINGLETON INITIALIZER & DETERMINISTIC BIOME TREE RESOLVER
// ============================================================================

export function getEnvironmentAtlas(): EnvironmentAtlas | null {
  if (typeof document === 'undefined') return null;
  if (cachedAtlas) return cachedAtlas;

  const surfaces: GroundSurfaceKey[] = [
    'grass_low',
    'grass_mid',
    'grass_high',
    'dirt_path',
    'sand',
    'forest',
    'shallows',
    'coastal_water',
    'deep_water',
  ];
  const groundTiles = {} as Record<GroundSurfaceKey, HTMLCanvasElement[]>;
  for (const s of surfaces) {
    groundTiles[s] = [0, 1, 2, 3, 4, 5].map((v) => bakeGroundTileVariant(s, v));
  }

  const blendKeys: EdgeBlendKey[] = [
    'grass',
    'sand',
    'forest',
    'dirt',
    'shallows',
    'coastal',
    'deep',
  ];
  const sides: EdgeSide[] = ['topR', 'botR', 'botL', 'topL'];
  const edgeBlends = {} as Record<EdgeBlendKey, Record<EdgeSide, HTMLCanvasElement[]>>;
  for (const bk of blendKeys) {
    edgeBlends[bk] = {} as Record<EdgeSide, HTMLCanvasElement[]>;
    for (const side of sides) {
      edgeBlends[bk][side] = [0, 1].map((v) => bakeFeatheredEdgeStamp(bk, side, v));
    }
  }

  const cliffStamps: CliffStampBank = {
    sw: {
      granite: [
        [0, 1].map((v) => bakeSteppedCliffStamp('sw', 1, false, v)),
        [0, 1].map((v) => bakeSteppedCliffStamp('sw', 2, false, v)),
      ],
      sandstone: [
        [0, 1].map((v) => bakeSteppedCliffStamp('sw', 1, true, v)),
        [0, 1].map((v) => bakeSteppedCliffStamp('sw', 2, true, v)),
      ],
    },
    se: {
      granite: [
        [0, 1].map((v) => bakeSteppedCliffStamp('se', 1, false, v)),
        [0, 1].map((v) => bakeSteppedCliffStamp('se', 2, false, v)),
      ],
      sandstone: [
        [0, 1].map((v) => bakeSteppedCliffStamp('se', 1, true, v)),
        [0, 1].map((v) => bakeSteppedCliffStamp('se', 2, true, v)),
      ],
    },
  };

  cachedAtlas = {
    groundTiles,
    tilePadX: TILE_PAD_X,
    tilePadY: TILE_PAD_Y,
    edgeBlends,
    cliffStamps,
    shoreDecor: [0, 1, 2, 3].map((v) => bakeShorelineDecor(v)),
    canopyShadow: bakeCanopyShadowStamp(),
    stumps: [0, 1, 2].map((v) => bakeMossyStump(v)),
    trees: {
      oak: [0, 1, 2, 3].map((v) => bakeOakTree(v)),
      pine: [0, 1, 2, 3].map((v) => bakePineTree(v)),
      palm: [0, 1, 2].map((v) => bakePalmTree(v)),
      bamboo: [0, 1, 2].map((v) => bakeBambooCluster(v)),
    },
    goldNodes: ([0, 1, 2] as const).map((st) => [0, 1].map((v) => bakeGoldSeam(st, v))),
    stoneNodes: ([0, 1, 2] as const).map((st) => [0, 1].map((v) => bakeStoneQuarry(st, v))),
    berryNodes: ([0, 1, 2] as const).map((st) => [0, 1].map((v) => bakeBerryThicket(st, v))),
    croplandLoam3x3: bakeCroplandBase3x3(false),
    croplandStubble3x3: bakeCroplandBase3x3(true),
    crownstonePlinth: bakeCrownstonePlinth(),
  };

  return cachedAtlas;
}

/**
 * Deterministically chooses a biome-authentic tree species & silhouette for any tree tile:
 * - Date Palms along sandy coasts & islands (`inland_sound`, `archipelago_isles` near sand/water)
 * - Bamboo clusters near House Windsteppe bases or lush clearings
 * - Tall Pine & Spruce evergreens on Northern/Highland maps (`deepwood_pass`, `twin_fords`) or high hills
 * - Broad gnarled Oak & Elm canopies across Temperate maps (`highland_steppe`, `walled_courtyard`)
 */
export function resolveTreeBiomeAndVariant(
  world: WorldState,
  gx: number,
  gy: number,
  variant: number,
): {biome: TreeBiomeKind; index: number} {
  const tx = Math.max(0, Math.min(world.mapWidth - 1, Math.floor(gx)));
  const ty = Math.max(0, Math.min(world.mapHeight - 1, Math.floor(gy)));
  const w = world.mapWidth;
  const h = world.mapHeight;
  const hv = deterministicTileHash(tx, ty, world.mapSeed || 42);

  // 1. Coastal / Island Date Palms near sandy beaches or water
  const isWaterMap: boolean =
    world.mapType === 'archipelago_isles' || world.mapType === 'inland_sound';
  let nearCoast = false;
  const checkRad = isWaterMap ? 3 : 2;
  for (let oy = -checkRad; oy <= checkRad && !nearCoast; oy++) {
    const ny = ty + oy;
    if (ny < 0 || ny >= h) continue;
    for (let ox = -checkRad; ox <= checkRad; ox++) {
      const nx = tx + ox;
      if (nx < 0 || nx >= w) continue;
      const tc = world.terrain[ny * w + nx];
      if (tc === TERRAIN_CODE.sand || tc >= TERRAIN_CODE.shallows) {
        nearCoast = true;
        break;
      }
    }
  }
  if (nearCoast && (isWaterMap ? hv < 0.72 : hv < 0.42)) {
    return {biome: 'palm', index: Math.abs(variant + tx + ty) % 3};
  }

  // 2. East Asian / Lush Bamboo clusters around House Windsteppe bases or lush clearings
  for (let i = 0; i < world.factions.length; i++) {
    const f = world.factions[i];
    if (f.house === 'windsteppe') {
      const dist = Math.hypot(gx - f.baseGx, gy - f.baseGy);
      if (dist < 18 && hv < 0.58) {
        return {biome: 'bamboo', index: Math.abs(variant + tx * 3 + ty) % 3};
      }
    }
  }
  if ((world.mapType === 'highland_steppe' || world.mapType === 'inland_sound') && hv > 0.91) {
    return {biome: 'bamboo', index: Math.abs(variant + tx + ty * 2) % 3};
  }

  // 3. Northern / Highland Pine & Spruce (`deepwood_pass`, `twin_fords`, or elevated hills)
  const elev = world.elevation[ty * w + tx] ?? 0;
  const mapType: MapTypeId = world.mapType;
  if (mapType === 'deepwood_pass' || mapType === 'twin_fords') {
    if (hv < 0.82) {
      return {biome: 'pine', index: Math.abs(variant + tx + ty * 3) % 4};
    }
    return {biome: 'oak', index: Math.abs(variant + tx * 2 + ty) % 4};
  }
  if (elev >= 1 && hv < 0.65) {
    return {biome: 'pine', index: Math.abs(variant + tx + ty) % 4};
  }

  // 4. Temperate Broadleaf Oak & Elm mixed naturally with dark-emerald Pines & occasional Bamboo pockets
  if (hv > 0.72) {
    return {biome: 'pine', index: Math.abs(variant + tx + ty) % 4};
  }
  if (hv > 0.64 && elev === 0) {
    return {biome: 'bamboo', index: Math.abs(variant + tx + ty * 2) % 3};
  }
  return {biome: 'oak', index: Math.abs(variant + tx * 3 + ty) % 4};
}
