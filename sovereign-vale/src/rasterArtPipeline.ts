import {ArchitectureSetId, EraIndex} from './constants';

/**
 * Sovereign Vale — High-Resolution Painted Raster Processing & Caching Pipeline
 *
 * Processes all 70+ high-resolution hand-painted PNG & animated spritesheet assets
 * into bounded LRU offscreen canvases with:
 *   1. Magenta/pink floor-grid, green chroma-fringe, cyan shadow-blob & faint floor-shadow cleanup
 *   2. Automatic tight non-transparent bounding-box cropping (`alpha > 20` + 2px padding) on EVERY
 *      static PNG so cavalry, elephants, infantry, siege, ships, trees & buildings scale to exact
 *      visible proportions (permanently eliminating "liliput" cavalry & off-center shadow padding!)
 *   3. Frame-0 visible content & foot-baseline calibration on animated spritesheets (`0.25x` strips)
 *      so animated foot soldiers calibrate 1-to-1 against tight-cropped static sprites
 *   4. Broadened pixel-level Teal/Cyan/Aqua -> Active Faction / Alt+G Diplomacy Color remapping
 *      preserving 100% of original brushwork & cloth shading
 *   5. Bold regional raster masonry & roof color grading for shared secondary buildings across
 *      Mediterranean, East Asian, South Asian, and Mesoamerican styles (skipped for the 16 bespoke
 *      dynasty-specific painted PNGs) + 4-Era luster & per-tier armor grading.
 *
 * Every `getImageData` call is strictly wrapped in `try / catch` and falls back gracefully
 * to drawing the raw `HTMLImageElement` directly if canvas readback is restricted.
 */

const MAX_BUILDING_CACHE = 220;
const MAX_STATIC_CACHE = 220;
const MAX_SHEET_CACHE = 148;
const MAX_RESOURCE_CACHE = 40;
const MAX_SILHOUETTE_CACHE = 64;

const DEFAULT_TEAL_HEX = '#14B8A6';

export type TierArmorTone =
  | 'none'
  | 'rustic'
  | 'iron'
  | 'bright_steel'
  | 'dark_steel'
  | 'silver_gold';

export interface RasterSpriteBank {
  buildings: Map<string, HTMLCanvasElement>;
  statics: Map<string, HTMLCanvasElement>;
  sheets: Map<string, HTMLCanvasElement>;
  resources: Map<string, HTMLCanvasElement>;
  silhouettes: Map<string, HTMLCanvasElement>;
  bakesThisFrame: number;
  bakeMsThisFrame: number;
  warmupMode: boolean;
}

export function createRasterSpriteBank(): RasterSpriteBank {
  return {
    buildings: new Map(),
    statics: new Map(),
    sheets: new Map(),
    resources: new Map(),
    silhouettes: new Map(),
    bakesThisFrame: 0,
    bakeMsThisFrame: 0,
    warmupMode: true,
  };
}

function canBakeRaster(bank: RasterSpriteBank, maxCount: number): boolean {
  const effectiveMax = bank.warmupMode ? maxCount * 4 : maxCount;
  const effectiveMs = bank.warmupMode ? 14.0 : 3.0;
  if (bank.bakesThisFrame >= effectiveMax) return false;
  if (bank.bakesThisFrame > 0 && bank.bakeMsThisFrame >= effectiveMs) return false;
  return true;
}

function lruGet<V>(map: Map<string, V>, key: string): V | undefined {
  const val = map.get(key);
  if (val !== undefined) {
    map.delete(key);
    map.set(key, val);
  }
  return val;
}

function lruSet<V>(map: Map<string, V>, key: string, val: V, maxSize: number): void {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  while (map.size > maxSize) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
    else break;
  }
}

function isImageReady(img: HTMLImageElement | null | undefined): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(
    clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean,
    16,
  );
  if (!Number.isFinite(n)) return [20, 184, 166];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s <= 0.0001) {
    const v = clampByte(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    clampByte(hueToRgb(p, q, h + 1 / 3) * 255),
    clampByte(hueToRgb(p, q, h) * 255),
    clampByte(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
}

/**
 * Returns the exact aspect ratio of a tight-cropped raster canvas (or fallback ratio while raw image streams).
 */
export function getRasterAspectRatio(
  raster: HTMLCanvasElement | HTMLImageElement | null | undefined,
  fallbackRatio: number,
): number {
  if (!raster) return fallbackRatio;
  if ('naturalWidth' in raster) {
    if (raster.naturalWidth > 0 && raster.naturalHeight > 0) {
      return raster.naturalWidth / raster.naturalHeight;
    }
    return fallbackRatio;
  }
  if (raster.width > 0 && raster.height > 0) {
    return raster.width / raster.height;
  }
  return fallbackRatio;
}

/**
 * Returns frame-0 calibrated visible content fraction & ground foot baseline for an animated spritesheet.
 */
export function getSpritesheetFrameMetrics(
  source: HTMLCanvasElement | HTMLImageElement | null | undefined,
): {visHeightFrac: number; footBottomFrac: number} {
  if (
    source &&
    typeof HTMLCanvasElement !== 'undefined' &&
    source instanceof HTMLCanvasElement
  ) {
    const vh = Number(source.dataset?.visHeightFrac);
    const fb = Number(source.dataset?.footBottomFrac);
    if (Number.isFinite(vh) && vh > 0.2 && Number.isFinite(fb) && fb > 0.3) {
      return {visHeightFrac: vh, footBottomFrac: fb};
    }
  }
  // Safe calibrated default for 512x512 animated strips while offscreen sheet bakes
  return {visHeightFrac: 0.72, footBottomFrac: 0.90};
}

interface PixelPassOptions {
  targetColorHex?: string;
  remapTeal?: boolean;
  preserveJadeRoof?: boolean;
  cleanGreenFringe?: boolean;
  cleanCyanShadow?: boolean;
  cleanFloorShadow?: boolean;
  archSet?: ArchitectureSetId;
  applyRegionalGrade?: boolean;
  era?: EraIndex;
  tierTone?: TierArmorTone;
  tintMode?: 'none' | 'boar' | 'emerald_bamboo' | 'dark_hull';
  cropToTightBounds?: boolean;
  cropAlphaThreshold?: number;
  calibrateSpritesheetFrameWidth?: number;
}

interface PixelPipelineResult {
  tightBounds?: {minX: number; minY: number; maxX: number; maxY: number};
  sheetMetrics?: {visHeightFrac: number; footBottomFrac: number};
}

function runPixelPipeline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: PixelPassOptions,
): PixelPipelineResult {
  const result: PixelPipelineResult = {};
  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const doRemap =
      Boolean(opts.remapTeal && opts.targetColorHex) &&
      opts.targetColorHex!.toUpperCase() !== DEFAULT_TEAL_HEX;
    let tH = 0;
    let tS = 0.72;
    let tL = 0.48;
    if (doRemap && opts.targetColorHex) {
      const [tr, tg, tb] = hexToRgb(opts.targetColorHex);
      [tH, tS, tL] = rgbToHsl(tr, tg, tb);
    }

    const archSet = opts.applyRegionalGrade ? opts.archSet : undefined;
    const era = opts.era;
    const tierTone = opts.tierTone ?? 'none';
    const cleanGreen = Boolean(opts.cleanGreenFringe);
    const cleanCyan = Boolean(opts.cleanCyanShadow);
    const cleanFloor = Boolean(opts.cleanFloorShadow);
    const preserveJade = Boolean(opts.preserveJadeRoof);
    const tintMode = opts.tintMode ?? 'none';

    const trackCrop = Boolean(opts.cropToTightBounds);
    const cropAlphaMin = opts.cropAlphaThreshold ?? 20;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    const calFrameW = opts.calibrateSpritesheetFrameWidth ?? 0;
    let f0MinY = h;
    let f0MaxY = -1;

    for (let y = 0; y < h; y++) {
      const rowOff = y * w * 4;
      const inLowerZone = y > h * 0.56;
      const inCyanCornerY = y > h * 0.46;

      for (let x = 0; x < w; x++) {
        const i = rowOff + x * 4;
        let a = d[i + 3];
        if (a < 8) {
          d[i + 3] = 0;
          continue;
        }

        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];

        // 1. Clean magenta/purple chroma-key outlines, pink floor grids & cast shadows
        const pinkness = Math.min(r, b) - g;
        if (pinkness > 11) {
          // Erase translucent pink cast shadows & pink floor grid lines completely
          if (a < 228 && pinkness > 15) {
            d[i + 3] = 0;
            continue;
          }
          // Erase opaque magenta/purple shadows (e.g., Mesoamerican cottage & Citadel shadows)
          if (pinkness > 26 && (r > 72 || b > 72) && g < Math.min(r, b) * 0.72) {
            d[i + 3] = 0;
            continue;
          }
          // Erase light lavender floor grid lines
          if (a < 196 && r > 170 && b > 165 && r + b - g * 2 > 18) {
            d[i + 3] = 0;
            continue;
          }
          // Despill subtle 1-2px magenta halo along sprite edges cleanly into neutral tone
          if (a < 248 || pinkness > 18) {
            const cap = Math.min(255, g + 8);
            const pull = Math.min(1, (pinkness - 11) / 22);
            r = Math.round(r * (1 - pull) + cap * pull);
            b = Math.round(b * (1 - pull) + cap * pull);
            if (a < 175 && pinkness > 20) {
              a = Math.max(0, Math.round(a * (1 - pull * 0.85)));
            }
          }
        }

        // 1b. Green chroma-fringe & pale-green cast shadow cleanup (Crossbowman, South Asian Barracks, Ore Nodes)
        if (cleanGreen) {
          const greenness = g - Math.max(r, b);
          if (greenness > 26 && r < 115 && b < 115) {
            if (a < 240 || greenness > 40) {
              d[i + 3] = 0;
              continue;
            }
            g = Math.max(r, b) + 8;
          } else if (a < 205 && greenness > 12) {
            // Erase faint pale-green translucent cast shadow cleanly
            if (a < 150 || (inLowerZone && greenness > 15)) {
              d[i + 3] = 0;
              continue;
            }
            g = Math.max(r, b) + 5;
            a = Math.round(a * 0.6);
          }
        }

        // 1c. Isolated outer-right cyan shadow-blob cleanup (Mesoamerican Keep & Mediterranean Barracks)
        if (cleanCyan) {
          const cyanExcess = Math.min(g, b) - r;
          if (inCyanCornerY && x > w * 0.82 && cyanExcess > 72 && r < 68 && b > 120) {
            d[i + 3] = 0;
            continue;
          }
          if (a < 190 && cyanExcess > 30) {
            d[i + 3] = 0;
            continue;
          }
        }

        // 1d. Faint translucent neutral-grey floor shadow cleanup on static unit PNGs
        const maxC0 = Math.max(r, g, b);
        const minC0 = Math.min(r, g, b);
        const sat0 = maxC0 > 0 ? (maxC0 - minC0) / maxC0 : 0;
        if (cleanFloor && inLowerZone && a < 78 && sat0 < 0.16) {
          d[i + 3] = 0;
          continue;
        }

        if (a < 8) {
          d[i + 3] = 0;
          continue;
        }

        // 2. Broadened Pixel-Level Teal/Cyan/Aqua Cloth, Barding, Shield, Sail & Banner -> Faction Color Remapping
        let clothWeight = 0;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

        if (doRemap) {
          const tealG = g - r;
          const tealB = b - r;
          const minGBExcess = Math.min(tealG, tealB);
          // Broadened hue classifier: catches dark, medium & bright teal/cyan/turquoise/aqua cloth
          // while strictly excluding skin/wood/horses (r > g), foliage (b <= r + 6), and silver steel (sat < 0.14).
          // On dedicated East Asian buildings, preserve jade-green tiled roofs (where g >> b) while recoloring bright teal banners/lanterns!
          const minBRatio = preserveJade ? 0.78 : 0.48;
          const minSatGate = preserveJade ? 0.24 : 0.14;
          const minExcessGate = preserveJade ? 14 : 7;

          if (
            minGBExcess >= minExcessGate &&
            tealB >= (preserveJade ? 14 : 8) &&
            sat >= minSatGate &&
            b >= g * minBRatio &&
            g >= b * 0.48 &&
            maxC >= 24
          ) {
            clothWeight =
              Math.min(1, (minGBExcess - (minExcessGate - 2)) / 18) *
              Math.min(1, (sat - (minSatGate - 0.02)) / 0.16);
            if (clothWeight > 0.02) {
              // Zero-allocation inline RGB -> S/L -> RGB remap (eliminates 200k+ temp arrays per sheet!)
              const rn = r * (1 / 255);
              const gn = g * (1 / 255);
              const bn = b * (1 / 255);
              const cMax = rn > gn ? (rn > bn ? rn : bn) : (gn > bn ? gn : bn);
              const cMin = rn < gn ? (rn < bn ? rn : bn) : (gn < bn ? gn : bn);
              const pL = (cMax + cMin) * 0.5;
              const diff = cMax - cMin;
              const pS = diff <= 0.0001 ? 0 : pL > 0.5 ? diff / (2 - cMax - cMin) : diff / (cMax + cMin);
              const outS = Math.max(0.30, Math.min(0.96, pS * 0.34 + tS * 0.72));
              // Preserve original hand-painted luminance & fold shadows while letting Amber/Gold stay bright
              const lumBias = (tL - 0.46) * 0.24;
              const outL = Math.max(0.06, Math.min(0.92, pL * (1 + lumBias)));
              let nr: number;
              let ng: number;
              let nb: number;
              if (outS <= 0.0001) {
                const v = clampByte(outL * 255);
                nr = v;
                ng = v;
                nb = v;
              } else {
                const q = outL < 0.5 ? outL * (1 + outS) : outL + outS - outL * outS;
                const p = 2 * outL - q;
                nr = clampByte(hueToRgb(p, q, tH + 1 / 3) * 255);
                ng = clampByte(hueToRgb(p, q, tH) * 255);
                nb = clampByte(hueToRgb(p, q, tH - 1 / 3) * 255);
              }
              const invW = 1 - clothWeight;
              r = Math.round(r * invW + nr * clothWeight);
              g = Math.round(g * invW + ng * clothWeight);
              b = Math.round(b * invW + nb * clothWeight);
            }
          }
        }

        // 3. Bold Regional Raster Masonry & Roof Grading (ONLY for shared secondary painted buildings!)
        if (archSet && clothWeight < 0.45) {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const isCoolRoof = b > r + 5 && b >= g - 4 && lum < 0.80 && sat > 0.06;
          const isStone = sat < 0.26 && !isCoolRoof;
          const isWarmWood = r > b + 16 && g > b + 3 && !isCoolRoof;

          if (archSet === 'mediterranean') {
            if (isStone) {
              // Rich sun-baked ochre sandstone masonry
              r = clampByte(r * 1.24 + 14);
              g = clampByte(g * 1.11 + 6);
              b = clampByte(b * 0.70);
            } else if (isCoolRoof) {
              // Unmistakable bright turquoise-teal roof glaze
              r = clampByte(r * 0.52);
              g = clampByte(g * 1.24 + 12);
              b = clampByte(b * 1.28 + 16);
            } else if (isWarmWood) {
              r = clampByte(r * 1.12 + 8);
              g = clampByte(g * 1.04 + 4);
              b = clampByte(b * 0.80);
            }
          } else if (archSet === 'east_asian') {
            if (isCoolRoof) {
              // Deep iconic emerald-jade ceramic pagoda tiles
              r = clampByte(r * 0.58);
              g = clampByte(g * 1.28 + 10);
              b = clampByte(b * 0.90);
            } else if (isWarmWood) {
              // Bold vermilion-red lacquered pillars & beams
              r = clampByte(r * 1.38 + 18);
              g = clampByte(g * 0.66);
              b = clampByte(b * 0.56);
            } else if (isStone && lum > 0.52) {
              // Crisp ivory plaster contrast
              r = clampByte(r * 1.08 + 8);
              g = clampByte(g * 1.06 + 6);
              b = clampByte(b * 1.00 + 2);
            }
          } else if (archSet === 'south_asian') {
            if (isStone) {
              if (lum > 0.64) {
                // Carved cream-white marble dome & highlight lift
                r = clampByte(r * 1.12 + 12);
                g = clampByte(g * 1.08 + 9);
                b = clampByte(b * 0.98 + 4);
              } else {
                // Bold deep terracotta-red sandstone walls
                r = clampByte(r * 1.38 + 16);
                g = clampByte(g * 0.78);
                b = clampByte(b * 0.64);
              }
            } else if (isCoolRoof) {
              // Warm carved terracotta-and-cream cupola roofs
              r = clampByte(r * 1.34 + 18);
              g = clampByte(g * 0.88 + 4);
              b = clampByte(b * 0.72);
            }
          } else if (archSet === 'mesoamerican') {
            if (isStone) {
              // Sun-bleached pale warm limestone
              r = clampByte(r * 1.20 + 18);
              g = clampByte(g * 1.17 + 15);
              b = clampByte(b * 0.98 + 4);
            } else if (isCoolRoof) {
              // Vivid turquoise-jade stone frieze & roof accent
              r = clampByte(r * 0.52);
              g = clampByte(g * 1.28 + 14);
              b = clampByte(b * 1.24 + 14);
            }
          }
        }

        // 3b. Subtle 4-Era Stonework Contrast & Luster Progression (ALL buildings, including bespoke regional ones)
        if (era !== undefined && clothWeight < 0.45) {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (era === 0) {
            // Settlement Era: slightly warmer weathered timber/earth tone
            r = clampByte((r - 128) * 0.93 + 128 + 4);
            g = clampByte((g - 128) * 0.93 + 128 + 1);
            b = clampByte((b - 128) * 0.91 + 128 - 5);
          } else if (era === 2) {
            // Bastion Era: crisp dressed masonry contrast
            r = clampByte((r - 128) * 1.06 + 128);
            g = clampByte((g - 128) * 1.06 + 128);
            b = clampByte((b - 128) * 1.06 + 128);
          } else if (era === 3) {
            // Sovereign Era: luminous masonry contrast & warm gilded highlight sheen
            const lift = lum > 0.56 ? 10 : 3;
            r = clampByte((r - 128) * 1.11 + 128 + lift);
            g = clampByte((g - 128) * 1.10 + 128 + lift - 1);
            b = clampByte((b - 128) * 1.07 + 128 + (lift >> 1));
          }
        }

        // 4. Per-Tier Armor Tone & Luster Grading (for tiers sharing a spritesheet or static PNG)
        if (tierTone !== 'none' && clothWeight < 0.35) {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const isMetal = sat < 0.25 && lum > 0.24;
          if (tierTone === 'rustic') {
            // Warm rustic early-tier leather/iron tint (Footman, Outrider, Mounted Archer, Swift Runner)
            if (isMetal) {
              r = clampByte(r * 0.96 + 4);
              g = clampByte(g * 0.92);
              b = clampByte(b * 0.84);
            }
          } else if (tierTone === 'bright_steel') {
            // Brightened polished steel plate (Broadsword, Glaive Guard, Heavy Dromedary, Armored Horse Archer)
            if (isMetal) {
              r = clampByte(r * 1.14 + 14);
              g = clampByte(g * 1.15 + 15);
              b = clampByte(b * 1.18 + 18);
            }
          } else if (tierTone === 'dark_steel') {
            // Heavy forged dark-gunmetal iron armor (Iron Charger, Ironclad Tusker)
            if (isMetal) {
              r = clampByte(r * 0.78);
              g = clampByte(g * 0.81 + 2);
              b = clampByte(b * 0.88 + 6);
            }
          } else if (tierTone === 'silver_gold') {
            // Gleaming Sovereign silver-gold luster (Crown Lancer, Vanguard Rider, Steelbow, Obsidian Warden, Royal Tusker)
            if (isMetal && lum > 0.42) {
              r = clampByte(r * 1.22 + 24);
              g = clampByte(g * 1.18 + 19);
              b = clampByte(b * 1.04 + 6);
            } else if (isMetal) {
              r = clampByte(r * 1.14 + 12);
              g = clampByte(g * 1.14 + 12);
              b = clampByte(b * 1.12 + 10);
            }
          }
        }

        // 5. Special Natural Variant Tints (Highland Boar russet fur / Emerald Bamboo / Dark Warship Hull)
        if (tintMode === 'boar') {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          r = clampByte(lum * 0.66 + r * 0.22 + 12);
          g = clampByte(lum * 0.38 + g * 0.14 + 4);
          b = clampByte(lum * 0.24 + b * 0.08);
        } else if (tintMode === 'emerald_bamboo') {
          r = clampByte(r * 0.84);
          g = clampByte(g * 1.12 + 4);
          b = clampByte(b * 0.88);
        } else if (tintMode === 'dark_hull' && clothWeight < 0.35) {
          r = clampByte(r * 0.82);
          g = clampByte(g * 0.82);
          b = clampByte(b * 0.85);
        }

        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
        d[i + 3] = a;

        // Track tight non-transparent bounding box on cleaned pixels!
        if (trackCrop && a > cropAlphaMin) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        // Track Frame-0 visible bounds on animated spritesheets!
        if (calFrameW > 0 && x < calFrameW && a > 24) {
          if (y < f0MinY) f0MinY = y;
          if (y > f0MaxY) f0MaxY = y;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (trackCrop && maxX >= minX && maxY >= minY) {
      result.tightBounds = {minX, minY, maxX, maxY};
    }
    if (calFrameW > 0 && f0MaxY > f0MinY) {
      const visHeightFrac = Math.max(0.28, Math.min(1.0, (f0MaxY - f0MinY + 1) / h));
      const footBottomFrac = Math.max(0.45, Math.min(1.0, (f0MaxY + 1) / h));
      result.sheetMetrics = {visHeightFrac, footBottomFrac};
    }
  } catch {
    // Gracefully keep unmodified drawn image if getImageData throws SecurityError
  }
  return result;
}

function createProcessedCanvas(
  img: HTMLImageElement,
  maxDim: number,
  opts: PixelPassOptions,
  forceScale?: number,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw <= 0 || nh <= 0) return null;

  const scale =
    forceScale !== undefined
      ? forceScale
      : Math.min(1, maxDim / Math.max(nw, nh));
  const cw = Math.max(1, Math.round(nw * scale));
  const ch = Math.max(1, Math.round(nh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  if (forceScale !== undefined) {
    canvas.dataset.spriteScale = String(forceScale);
  }
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, cw, ch);

  const pipeRes = runPixelPipeline(ctx, cw, ch, opts);

  // Attach Frame-0 calibration metrics for animated spritesheet strips
  if (pipeRes.sheetMetrics) {
    canvas.dataset.visHeightFrac = pipeRes.sheetMetrics.visHeightFrac.toFixed(4);
    canvas.dataset.footBottomFrac = pipeRes.sheetMetrics.footBottomFrac.toFixed(4);
  }

  // Automatic Tight Alpha Bounding-Box Cropping (+ 2px safety padding) on static PNGs!
  if (opts.cropToTightBounds && pipeRes.tightBounds) {
    const pad = 2;
    const bx0 = Math.max(0, pipeRes.tightBounds.minX - pad);
    const by0 = Math.max(0, pipeRes.tightBounds.minY - pad);
    const bx1 = Math.min(cw - 1, pipeRes.tightBounds.maxX + pad);
    const by1 = Math.min(ch - 1, pipeRes.tightBounds.maxY + pad);
    const cropW = bx1 - bx0 + 1;
    const cropH = by1 - by0 + 1;
    if (cropW >= 8 && cropH >= 8 && (cropW < cw || cropH < ch)) {
      const cropped = document.createElement('canvas');
      cropped.width = cropW;
      cropped.height = cropH;
      cropped.dataset.cropped = '1';
      const cctx = cropped.getContext('2d');
      if (cctx) {
        cctx.drawImage(canvas, bx0, by0, cropW, cropH, 0, 0, cropW, cropH);
        return cropped;
      }
    }
  }

  return canvas;
}

export interface BuildingRasterOptions {
  isDedicatedRegional?: boolean;
  cleanGreenFringe?: boolean;
  cleanCyanShadow?: boolean;
  preserveJadeRoof?: boolean;
}

/**
 * Returns a cached tight-cropped, chroma-cleaned, faction-recolored & regionally graded building canvas.
 * Falls back immediately to raw `HTMLImageElement` while staying within per-frame bake budget.
 */
export function getBuildingRasterSprite(
  bank: RasterSpriteBank,
  assetKey: string,
  rawImg: HTMLImageElement | null | undefined,
  archSet: ArchitectureSetId,
  era: EraIndex,
  displayColorHex: string,
  opts?: BuildingRasterOptions,
): HTMLCanvasElement | HTMLImageElement | null {
  if (!isImageReady(rawImg)) return null;
  const isDed = Boolean(opts?.isDedicatedRegional);
  const key = `${assetKey}__${archSet}__d${isDed ? 1 : 0}__e${era}__${displayColorHex}`;
  const cached = lruGet(bank.buildings, key);
  if (cached) return cached;

  if (!canBakeRaster(bank, 2)) return null;
  bank.bakesThisFrame++;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  const built = createProcessedCanvas(rawImg, 360, {
    targetColorHex: displayColorHex,
    remapTeal: true,
    preserveJadeRoof: opts?.preserveJadeRoof,
    cleanGreenFringe: opts?.cleanGreenFringe,
    cleanCyanShadow: opts?.cleanCyanShadow,
    archSet,
    applyRegionalGrade: !isDed && archSet !== 'western',
    era,
    cropToTightBounds: true,
    cropAlphaThreshold: 20,
  });
  if (typeof performance !== 'undefined') bank.bakeMsThisFrame += performance.now() - t0;
  if (!built) return rawImg;
  lruSet(bank.buildings, key, built, MAX_BUILDING_CACHE);
  return built;
}

export interface StaticUnitRasterOptions {
  tierTone?: TierArmorTone;
  tintMode?: 'none' | 'dark_hull';
  cleanGreenFringe?: boolean;
  cleanFloorShadow?: boolean;
}

/**
 * Returns a cached tight-cropped, chroma-cleaned & faction-recolored static unit/cavalry/ship/siege canvas.
 */
export function getFactionTintedStaticSprite(
  bank: RasterSpriteBank,
  assetKey: string,
  rawImg: HTMLImageElement | null | undefined,
  displayColorHex: string,
  opts?: StaticUnitRasterOptions,
): HTMLCanvasElement | HTMLImageElement | null {
  if (!isImageReady(rawImg)) return null;
  const tone = opts?.tierTone ?? 'none';
  const tint = opts?.tintMode ?? 'none';
  const key = `${assetKey}__${displayColorHex}__t${tone}__m${tint}`;
  const cached = lruGet(bank.statics, key);
  if (cached) return cached;

  if (!canBakeRaster(bank, 2)) return rawImg;
  bank.bakesThisFrame++;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  const built = createProcessedCanvas(rawImg, 256, {
    targetColorHex: displayColorHex,
    remapTeal: true,
    cleanGreenFringe: opts?.cleanGreenFringe,
    cleanFloorShadow: opts?.cleanFloorShadow ?? true,
    tierTone: tone,
    tintMode: tint,
    cropToTightBounds: true,
    cropAlphaThreshold: 24,
  });
  if (typeof performance !== 'undefined') bank.bakeMsThisFrame += performance.now() - t0;
  if (!built) return rawImg;
  lruSet(bank.statics, key, built, MAX_STATIC_CACHE);
  return built;
}

/**
 * Returns a cached 0.25x downscaled, chroma-cleaned, frame-0 calibrated & faction-recolored spritesheet strip.
 * Sets `canvas.dataset.spriteScale = '0.25'`, `visHeightFrac`, and `footBottomFrac` cleanly!
 */
export function getFactionTintedSpritesheet(
  bank: RasterSpriteBank,
  assetKey: string,
  rawImg: HTMLImageElement | null | undefined,
  displayColorHex: string,
  tierTone: TierArmorTone = 'none',
  tintMode: 'none' | 'boar' = 'none',
): HTMLCanvasElement | HTMLImageElement | null {
  if (!isImageReady(rawImg)) return null;
  const key = `${assetKey}__${displayColorHex}__t${tierTone}__m${tintMode}`;
  const cached = lruGet(bank.sheets, key);
  if (cached) return cached;

  if (!canBakeRaster(bank, 1)) return rawImg;
  bank.bakesThisFrame++;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  // Downscale 8192x512 -> 2048x128 (or keep pre-resized 2048x128 1:1), preserving spriteScale relative to 512px frame height
  const targetScale = Math.min(1, 2048 / Math.max(rawImg.naturalWidth, 1));
  const effSpriteScale = (rawImg.naturalHeight * targetScale) / 512;
  const built = createProcessedCanvas(
    rawImg,
    2048,
    {
      targetColorHex: displayColorHex,
      remapTeal: tintMode !== 'boar',
      tierTone,
      tintMode,
      calibrateSpritesheetFrameWidth: Math.max(16, Math.round(512 * effSpriteScale)),
    },
    targetScale,
  );
  if (typeof performance !== 'undefined') bank.bakeMsThisFrame += performance.now() - t0;
  if (!built) return rawImg;
  built.dataset.spriteScale = String(effSpriteScale);
  lruSet(bank.sheets, key, built, MAX_SHEET_CACHE);
  return built;
}

/**
 * Returns a cached tight-cropped, chroma-fringe cleaned painted tree or resource node canvas.
 */
export function getCleanResourceRaster(
  bank: RasterSpriteBank,
  assetKey: string,
  rawImg: HTMLImageElement | null | undefined,
  cleanGreenFringe = false,
  tintMode: 'none' | 'emerald_bamboo' = 'none',
): HTMLCanvasElement | HTMLImageElement | null {
  if (!isImageReady(rawImg)) return null;
  const key = `${assetKey}__g${cleanGreenFringe ? 1 : 0}__${tintMode}`;
  const cached = lruGet(bank.resources, key);
  if (cached) return cached;

  if (!canBakeRaster(bank, 2)) return null;
  bank.bakesThisFrame++;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  const built = createProcessedCanvas(rawImg, 240, {
    remapTeal: false,
    cleanGreenFringe,
    tintMode,
    cropToTightBounds: true,
    cropAlphaThreshold: 20,
  });
  if (typeof performance !== 'undefined') bank.bakeMsThisFrame += performance.now() - t0;
  if (!built) return rawImg;
  lruSet(bank.resources, key, built, MAX_RESOURCE_CACHE);
  return built;
}

/**
 * Returns a crisp flat-tinted raster silhouette canvas for behind-building X-ray unit visibility!
 */
export function getUnitSilhouetteStamp(
  bank: RasterSpriteBank,
  cacheKey: string,
  source: HTMLCanvasElement | HTMLImageElement | null | undefined,
  colorHex: string,
  sx?: number,
  sy?: number,
  sw?: number,
  sh?: number,
): HTMLCanvasElement | null {
  if (!source || typeof document === 'undefined') return null;
  const ready =
    'naturalWidth' in source
      ? source.complete && source.naturalWidth > 0
      : source.width > 0 && source.height > 0;
  if (!ready) return null;

  const fullKey = `${cacheKey}__${colorHex}`;
  const cached = lruGet(bank.silhouettes, fullKey);
  if (cached) return cached;
  if (!canBakeRaster(bank, 4)) return null;
  bank.bakesThisFrame++;

  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (sx !== undefined && sy !== undefined && sw !== undefined && sh !== undefined) {
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, 96, 96);
  } else {
    ctx.drawImage(source, 0, 0, 96, 96);
  }
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 96, 96);
  ctx.globalCompositeOperation = 'source-over';

  lruSet(bank.silhouettes, fullKey, canvas, MAX_SILHOUETTE_CACHE);
  return canvas;
}
