import {
  ArchitectureSetId,
  BUILDING_DEFS,
  BuildingTypeId,
  EraIndex,
  TeamColorDef,
  THEME,
  TILE_H,
  TILE_W,
} from './constants';

export interface ArchStampEntry {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
}

export const MAX_ARCH_STAMPS = 240;
const TWO_PI = Math.PI * 2;

export function getBuildingVariant(buildingId: string, type: BuildingTypeId): number {
  if (type !== 'cottage') return 0;
  let num = 0;
  for (let i = 0; i < buildingId.length; i++) {
    const c = buildingId.charCodeAt(i);
    if (c >= 48 && c <= 57) {
      num = (num * 10 + (c - 48)) % 997;
    } else {
      num = (num * 31 + c) % 997;
    }
  }
  return Math.abs(num) % 3;
}

interface StyleEraPalette {
  wallSun: string;
  wallLit: string;
  wallMid: string;
  wallShade: string;
  wallDeep: string;
  wallTop: string;
  plinthLit: string;
  plinthShade: string;
  roofLit: string;
  roofShade: string;
  altRoofLit: string;
  altRoofShade: string;
  domeLit: string;
  domeShade: string;
  beam: string;
  mortar: string;
  trim: string;
  accentFrieze: string;
  yard: string;
  yardTile: string;
  yardRim: string;
}

const STYLE_PALETTES: Record<ArchitectureSetId, readonly StyleEraPalette[]> = {
  // 1. WESTERN EUROPEAN — Slate-blue & red-clay roofs, half-timber cream plaster, grey ashlar keeps
  western: [
    {
      wallSun: '#9E784F',
      wallLit: '#86623F',
      wallMid: '#6E4E30',
      wallShade: '#543A23',
      wallDeep: '#3A2616',
      wallTop: '#AA8459',
      plinthLit: '#6E553D',
      plinthShade: '#4B3928',
      roofLit: '#CFA958',
      roofShade: '#967636',
      altRoofLit: '#B99247',
      altRoofShade: '#84652D',
      domeLit: '#8C7A56',
      domeShade: '#5C4E35',
      beam: '#422814',
      mortar: 'rgba(46, 30, 16, 0.36)',
      trim: '#875B34',
      accentFrieze: '#9A6F3F',
      yard: 'rgba(122, 102, 72, 0.50)',
      yardTile: 'rgba(154, 132, 98, 0.25)',
      yardRim: '#6B4C2C',
    },
    {
      wallSun: '#F2EBD9',
      wallLit: '#E3D9C4',
      wallMid: '#CABFA7',
      wallShade: '#A99E86',
      wallDeep: '#7C725D',
      wallTop: '#EDE5D2',
      plinthLit: '#8C96A2',
      plinthShade: '#606A76',
      roofLit: '#B55B38',
      roofShade: '#7E3B22',
      altRoofLit: '#546E85',
      altRoofShade: '#394D5E',
      domeLit: '#6B7D8F',
      domeShade: '#465463',
      beam: '#452C19',
      mortar: 'rgba(66, 46, 28, 0.32)',
      trim: '#A67A44',
      accentFrieze: '#8E4930',
      yard: 'rgba(138, 124, 96, 0.46)',
      yardTile: 'rgba(176, 162, 132, 0.26)',
      yardRim: '#7D603B',
    },
    {
      wallSun: '#C6CFD9',
      wallLit: '#A5B1BE',
      wallMid: '#8B97A6',
      wallShade: '#6A7686',
      wallDeep: '#4C5766',
      wallTop: '#D4DCE4',
      plinthLit: '#8692A0',
      plinthShade: '#5B6776',
      roofLit: '#4C6884',
      roofShade: '#31465B',
      altRoofLit: '#A44432',
      altRoofShade: '#732B1F',
      domeLit: '#537391',
      domeShade: '#344A61',
      beam: '#3D4856',
      mortar: 'rgba(42, 52, 66, 0.36)',
      trim: '#CBD5E1',
      accentFrieze: '#4C6884',
      yard: 'rgba(126, 136, 148, 0.48)',
      yardTile: 'rgba(203, 213, 225, 0.24)',
      yardRim: '#64748B',
    },
    {
      wallSun: '#F2F4F7',
      wallLit: '#DCE1E7',
      wallMid: '#BFC7D1',
      wallShade: '#96A0AE',
      wallDeep: '#6D7785',
      wallTop: '#F4F6F9',
      plinthLit: '#BCC4CE',
      plinthShade: '#848E9B',
      roofLit: '#3D5B78',
      roofShade: '#263C52',
      altRoofLit: '#9B3A2E',
      altRoofShade: '#68241C',
      domeLit: '#4A738E',
      domeShade: '#2C495E',
      beam: '#576270',
      mortar: 'rgba(65, 78, 96, 0.28)',
      trim: '#D9B55A',
      accentFrieze: '#D9B55A',
      yard: 'rgba(196, 204, 214, 0.50)',
      yardTile: 'rgba(241, 245, 249, 0.28)',
      yardRim: '#C8A24A',
    },
  ],

  // 2. MEDITERRANEAN & SUNSTONE — Ochre sandstone, ivory stucco, turquoise/terracotta/gilded domes
  mediterranean: [
    {
      wallSun: '#D8BA88',
      wallLit: '#C1A170',
      wallMid: '#A58556',
      wallShade: '#846840',
      wallDeep: '#604B2C',
      wallTop: '#DFC597',
      plinthLit: '#9D8259',
      plinthShade: '#755E3D',
      roofLit: '#C79F5B',
      roofShade: '#94723B',
      altRoofLit: '#B57B45',
      altRoofShade: '#82552E',
      domeLit: '#C7955B',
      domeShade: '#8F6739',
      beam: '#6E4B28',
      mortar: 'rgba(84, 58, 30, 0.30)',
      trim: '#C89B54',
      accentFrieze: '#2E8D8A',
      yard: 'rgba(176, 150, 108, 0.50)',
      yardTile: 'rgba(220, 198, 156, 0.28)',
      yardRim: '#9C7B49',
    },
    {
      wallSun: '#F1E2C4',
      wallLit: '#DEC8A0',
      wallMid: '#C3AA7E',
      wallShade: '#9F865E',
      wallDeep: '#766140',
      wallTop: '#F5E9D1',
      plinthLit: '#BA9B6E',
      plinthShade: '#8C724D',
      roofLit: '#C2673E',
      roofShade: '#8D4527',
      altRoofLit: '#38969E',
      altRoofShade: '#23666E',
      domeLit: '#C56B42',
      domeShade: '#8A4426',
      beam: '#6E4826',
      mortar: 'rgba(98, 74, 46, 0.28)',
      trim: '#D4A857',
      accentFrieze: '#2B8E99',
      yard: 'rgba(196, 172, 130, 0.50)',
      yardTile: 'rgba(238, 220, 184, 0.28)',
      yardRim: '#AD8852',
    },
    {
      wallSun: '#F6E8CC',
      wallLit: '#E4CE9F',
      wallMid: '#C9AF7D',
      wallShade: '#A2885C',
      wallDeep: '#78633F',
      wallTop: '#FAF0DA',
      plinthLit: '#C9A872',
      plinthShade: '#967A4D',
      roofLit: '#C96A3E',
      roofShade: '#914625',
      altRoofLit: '#2DA0AD',
      altRoofShade: '#1B6E79',
      domeLit: '#34B0BC',
      domeShade: '#1B6D78',
      beam: '#7A542B',
      mortar: 'rgba(104, 80, 48, 0.28)',
      trim: '#E0B95C',
      accentFrieze: '#2694A2',
      yard: 'rgba(210, 186, 140, 0.52)',
      yardTile: 'rgba(248, 232, 198, 0.30)',
      yardRim: '#B99254',
    },
    {
      wallSun: '#FBF3E2',
      wallLit: '#EFE0BF',
      wallMid: '#D6C094',
      wallShade: '#AE976C',
      wallDeep: '#816E4A',
      wallTop: '#FFF8EB',
      plinthLit: '#DEC592',
      plinthShade: '#AA9062',
      roofLit: '#2FA9B8',
      roofShade: '#1B707D',
      altRoofLit: '#D9A944',
      altRoofShade: '#9E7524',
      domeLit: '#E6BE58',
      domeShade: '#A67E26',
      beam: '#8D6632',
      mortar: 'rgba(110, 86, 52, 0.24)',
      trim: '#E8C563',
      accentFrieze: '#2DA7B6',
      yard: 'rgba(226, 206, 168, 0.54)',
      yardTile: 'rgba(255, 246, 224, 0.32)',
      yardRim: '#D4AC4E',
    },
  ],

  // 3. EAST ASIAN — Sweeping concave upturned pagoda roofs, charcoal/jade tiles, vermilion pillars
  east_asian: [
    {
      wallSun: '#AD8D68',
      wallLit: '#947452',
      wallMid: '#785B3E',
      wallShade: '#5C442E',
      wallDeep: '#3E2D1D',
      wallTop: '#BA9B76',
      plinthLit: '#78726A',
      plinthShade: '#54504A',
      roofLit: '#8E7B5A',
      roofShade: '#60523B',
      altRoofLit: '#546460',
      altRoofShade: '#384441',
      domeLit: '#5B6E68',
      domeShade: '#3A4945',
      beam: '#8E2E22',
      mortar: 'rgba(54, 38, 24, 0.34)',
      trim: '#A83A2B',
      accentFrieze: '#A83A2B',
      yard: 'rgba(128, 118, 98, 0.48)',
      yardTile: 'rgba(168, 158, 136, 0.26)',
      yardRim: '#75664F',
    },
    {
      wallSun: '#F2EAE0',
      wallLit: '#E0D6C8',
      wallMid: '#C5B9A8',
      wallShade: '#A39787',
      wallDeep: '#786E61',
      wallTop: '#F5EFE6',
      plinthLit: '#858C92',
      plinthShade: '#5C6268',
      roofLit: '#4B5761',
      roofShade: '#303940',
      altRoofLit: '#3D6B5E',
      altRoofShade: '#26483F',
      domeLit: '#4B5761',
      domeShade: '#2F3840',
      beam: '#A83024',
      mortar: 'rgba(72, 60, 48, 0.30)',
      trim: '#BA3A2B',
      accentFrieze: '#BA3A2B',
      yard: 'rgba(140, 144, 146, 0.48)',
      yardTile: 'rgba(206, 210, 212, 0.25)',
      yardRim: '#6B7278',
    },
    {
      wallSun: '#F7F1E7',
      wallLit: '#E6DDD0',
      wallMid: '#CCC1B1',
      wallShade: '#A89D8D',
      wallDeep: '#7C7265',
      wallTop: '#FAF5EC',
      plinthLit: '#7A838D',
      plinthShade: '#525A63',
      roofLit: '#3A4A56',
      roofShade: '#232F38',
      altRoofLit: '#2E7462',
      altRoofShade: '#1C4D41',
      domeLit: '#327B68',
      domeShade: '#1D5043',
      beam: '#BD3324',
      mortar: 'rgba(64, 58, 52, 0.32)',
      trim: '#D1A84E',
      accentFrieze: '#C43828',
      yard: 'rgba(148, 154, 160, 0.50)',
      yardTile: 'rgba(218, 222, 226, 0.26)',
      yardRim: '#64707A',
    },
    {
      wallSun: '#FCF7EF',
      wallLit: '#EFE7DA',
      wallMid: '#D6CCBC',
      wallShade: '#B2A796',
      wallDeep: '#847B6D',
      wallTop: '#FFFBF5',
      plinthLit: '#9AA3AE',
      plinthShade: '#69727D',
      roofLit: '#2E7D6A',
      roofShade: '#1B5144',
      altRoofLit: '#364959',
      altRoofShade: '#212E3A',
      domeLit: '#368C77',
      domeShade: '#1E574A',
      beam: '#C93424',
      mortar: 'rgba(72, 68, 62, 0.26)',
      trim: '#E3BF5E',
      accentFrieze: '#D13B2A',
      yard: 'rgba(182, 188, 194, 0.52)',
      yardTile: 'rgba(238, 241, 244, 0.28)',
      yardRim: '#C9A44B',
    },
  ],

  // 4. SOUTH ASIAN — Carved red sandstone & cream marble, shikhara spires, domed corner chhatris, lotus finials
  south_asian: [
    {
      wallSun: '#CA8E69',
      wallLit: '#B27653',
      wallMid: '#945E3F',
      wallShade: '#75482F',
      wallDeep: '#52301E',
      wallTop: '#D69D79',
      plinthLit: '#9B6246',
      plinthShade: '#6E432E',
      roofLit: '#C89950',
      roofShade: '#916B32',
      altRoofLit: '#B35D3E',
      altRoofShade: '#7D3C26',
      domeLit: '#D49E6A',
      domeShade: '#996D45',
      beam: '#613821',
      mortar: 'rgba(78, 42, 24, 0.34)',
      trim: '#D49B4E',
      accentFrieze: '#C76542',
      yard: 'rgba(168, 126, 94, 0.50)',
      yardTile: 'rgba(218, 178, 146, 0.26)',
      yardRim: '#965F40',
    },
    {
      wallSun: '#E2A382',
      wallLit: '#CB8866',
      wallMid: '#AC6D4E',
      wallShade: '#885138',
      wallDeep: '#5E3624',
      wallTop: '#EAB395',
      plinthLit: '#B4684B',
      plinthShade: '#804630',
      roofLit: '#B95439',
      roofShade: '#833723',
      altRoofLit: '#E7DAC2',
      altRoofShade: '#B8A88D',
      domeLit: '#EFE3CC',
      domeShade: '#BAAC92',
      beam: '#6A3822',
      mortar: 'rgba(84, 44, 28, 0.32)',
      trim: '#DCA94F',
      accentFrieze: '#EFE3CC',
      yard: 'rgba(182, 134, 102, 0.50)',
      yardTile: 'rgba(232, 196, 168, 0.26)',
      yardRim: '#9C5C40',
    },
    {
      wallSun: '#D98163',
      wallLit: '#BE664B',
      wallMid: '#9E4F37',
      wallShade: '#7A3A26',
      wallDeep: '#532517',
      wallTop: '#E5967A',
      plinthLit: '#A65038',
      plinthShade: '#743423',
      roofLit: '#C96344',
      roofShade: '#8E412A',
      altRoofLit: '#EFE3CC',
      altRoofShade: '#BCB09A',
      domeLit: '#F5ECDA',
      domeShade: '#C4B79F',
      beam: '#6E3220',
      mortar: 'rgba(78, 34, 20, 0.34)',
      trim: '#E3B857',
      accentFrieze: '#F2E7D2',
      yard: 'rgba(184, 128, 102, 0.52)',
      yardTile: 'rgba(236, 204, 184, 0.28)',
      yardRim: '#A0523B',
    },
    {
      wallSun: '#FBF4E7',
      wallLit: '#EFE4D0',
      wallMid: '#D4C5AE',
      wallShade: '#AF9F87',
      wallDeep: '#81735F',
      wallTop: '#FFF9F0',
      plinthLit: '#C96B4E',
      plinthShade: '#8E4630',
      roofLit: '#C96142',
      roofShade: '#8E3E28',
      altRoofLit: '#F7EFE0',
      altRoofShade: '#C6BAA4',
      domeLit: '#FFF9EC',
      domeShade: '#CFC3AA',
      beam: '#8F462F',
      mortar: 'rgba(116, 68, 48, 0.26)',
      trim: '#E9C45E',
      accentFrieze: '#C96142',
      yard: 'rgba(216, 186, 162, 0.54)',
      yardTile: 'rgba(252, 240, 224, 0.30)',
      yardRim: '#D9AE4C',
    },
  ],

  // 5. MESOAMERICAN — Stepped pale-limestone pyramids, relief bands, flat lintels, turquoise & terracotta friezes
  mesoamerican: [
    {
      wallSun: '#DDD4BE',
      wallLit: '#C7BDA5',
      wallMid: '#ACA28A',
      wallShade: '#8B826D',
      wallDeep: '#645D4C',
      wallTop: '#E5DEC9',
      plinthLit: '#B3AA94',
      plinthShade: '#857D6A',
      roofLit: '#C9A258',
      roofShade: '#917138',
      altRoofLit: '#B87644',
      altRoofShade: '#84522C',
      domeLit: '#C7BDA5',
      domeShade: '#8B826D',
      beam: '#5E4227',
      mortar: 'rgba(78, 72, 58, 0.32)',
      trim: '#2A968E',
      accentFrieze: '#2A968E',
      yard: 'rgba(168, 160, 136, 0.50)',
      yardTile: 'rgba(218, 210, 186, 0.26)',
      yardRim: '#8C846E',
    },
    {
      wallSun: '#EAE2CE',
      wallLit: '#D6CCB6',
      wallMid: '#B9AF99',
      wallShade: '#958C78',
      wallDeep: '#6C6555',
      wallTop: '#F0E9D7',
      plinthLit: '#C3BA9F',
      plinthShade: '#918873',
      roofLit: '#B85A3A',
      roofShade: '#823C25',
      altRoofLit: '#2E9890',
      altRoofShade: '#1D6B65',
      domeLit: '#D6CCB6',
      domeShade: '#958C78',
      beam: '#6B4829',
      mortar: 'rgba(84, 78, 62, 0.32)',
      trim: '#2CA096',
      accentFrieze: '#C25E3B',
      yard: 'rgba(186, 178, 156, 0.50)',
      yardTile: 'rgba(232, 224, 202, 0.28)',
      yardRim: '#9C947C',
    },
    {
      wallSun: '#EFE8D6',
      wallLit: '#DBD3BE',
      wallMid: '#BEB59F',
      wallShade: '#99907C',
      wallDeep: '#6F6858',
      wallTop: '#F5EFE0',
      plinthLit: '#CCC4AE',
      plinthShade: '#98907C',
      roofLit: '#2E9B92',
      roofShade: '#1D6C66',
      altRoofLit: '#C45B3A',
      altRoofShade: '#8A3C24',
      domeLit: '#2E9B92',
      domeShade: '#1D6C66',
      beam: '#7A5430',
      mortar: 'rgba(82, 76, 62, 0.34)',
      trim: '#D8A24A',
      accentFrieze: '#2B9D94',
      yard: 'rgba(202, 194, 172, 0.52)',
      yardTile: 'rgba(242, 236, 218, 0.30)',
      yardRim: '#A49B82',
    },
    {
      wallSun: '#F8F2E4',
      wallLit: '#E8E0CD',
      wallMid: '#CCC3AE',
      wallShade: '#A69D88',
      wallDeep: '#7A7362',
      wallTop: '#FCF8EE',
      plinthLit: '#DCD4BF',
      plinthShade: '#A49B86',
      roofLit: '#2BA89F',
      roofShade: '#196F69',
      altRoofLit: '#CF623E',
      altRoofShade: '#924026',
      domeLit: '#32B3A9',
      domeShade: '#1C736C',
      beam: '#8F6332',
      mortar: 'rgba(86, 80, 64, 0.28)',
      trim: '#E6BE58',
      accentFrieze: '#2AA89F',
      yard: 'rgba(218, 212, 192, 0.54)',
      yardTile: 'rgba(250, 245, 230, 0.32)',
      yardRim: '#CFA64C',
    },
  ],
};

function getStylePalette(archSet: ArchitectureSetId, era: EraIndex): StyleEraPalette {
  const arr = STYLE_PALETTES[archSet] ?? STYLE_PALETTES.western;
  return arr[Math.max(0, Math.min(3, era))] ?? arr[0];
}

// ============================================================================
// PAINTERLY 3-TONE ISOMETRIC PRIMITIVES (ZERO THICK BLACK CARTOON OUTLINES!)
// ============================================================================

function drawFeatheredContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  rx: number,
  ry: number,
): void {
  const safeRx = Math.max(2, rx);
  const safeRy = Math.max(2, ry);
  ctx.save();
  ctx.translate(cx, baseY + 4);
  ctx.scale(safeRx, safeRy);
  const grad = ctx.createRadialGradient(0, 0, 0.12, 0, 0, 1);
  grad.addColorStop(0, 'rgba(12, 18, 12, 0.40)');
  grad.addColorStop(0.62, 'rgba(12, 18, 12, 0.22)');
  grad.addColorStop(1, 'rgba(12, 18, 12, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/** Paved courtyard base with flagstone courses & style-specific corner/border details */
function drawCourtyardApron(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  size: number,
  archSet: ArchitectureSetId,
  era: EraIndex,
  fCol?: TeamColorDef,
): void {
  const pal = getStylePalette(archSet, era);
  const rx = size * TILE_W * 0.47;
  const ry = size * TILE_H * 0.47;

  // Base courtyard diamond
  drawIsoDiamond(ctx, cx, baseY, rx, ry, pal.yard, pal.yardRim, era >= 2 ? 1.5 : 1.1);

  // Subtle paved flagstone/sandstone/limestone grid lines for Era 1+
  if (era >= 1) {
    ctx.save();
    ctx.strokeStyle = pal.yardTile;
    ctx.lineWidth = 0.9;
    const divs = Math.max(3, size * 2);
    for (let i = 1; i < divs; i++) {
      const f = i / divs;
      // NW -> SE courses
      ctx.beginPath();
      ctx.moveTo(cx - rx * (1 - f), baseY - ry * f);
      ctx.lineTo(cx + rx * f, baseY + ry * (1 - f));
      // NE -> SW courses
      ctx.moveTo(cx + rx * (1 - f), baseY - ry * f);
      ctx.lineTo(cx - rx * f, baseY + ry * (1 - f));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Regional courtyard edge furniture (balustrades, bollards, lanterns, corner stones)
  const frontPts: Array<[number, number]> = [
    [-rx * 0.9, 0],
    [0, ry * 0.9],
    [rx * 0.9, 0],
  ];
  if (era === 0) {
    ctx.fillStyle = '#5C3A21';
    for (const [ox, oy] of frontPts) {
      ctx.fillRect(cx + ox - 1.8, baseY + oy - 7, 3.6, 8);
    }
  } else if (archSet === 'east_asian' && era >= 2) {
    // Low grey stone curb + vermilion corner posts with hanging lanterns
    for (const [ox, oy] of frontPts) {
      ctx.fillStyle = pal.beam;
      ctx.fillRect(cx + ox - 2.2, baseY + oy - 11, 4.4, 11);
      ctx.fillStyle = fCol ? fCol.primary : '#EAB308';
      ctx.beginPath();
      ctx.arc(cx + ox, baseY + oy - 12, 2.6, 0, TWO_PI);
      ctx.fill();
    }
  } else if (archSet === 'mesoamerican' && era >= 2) {
    // Carved limestone corner plinths with turquoise inlay & glowing brazier embers
    for (const [ox, oy] of frontPts) {
      ctx.fillStyle = pal.plinthLit;
      ctx.fillRect(cx + ox - 3.6, baseY + oy - 8, 7.2, 8);
      ctx.fillStyle = pal.accentFrieze;
      ctx.fillRect(cx + ox - 3.6, baseY + oy - 5.5, 7.2, 2.0);
      if (era >= 3) {
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(cx + ox, baseY + oy - 9.2, 2.3, 0, TWO_PI);
        ctx.fill();
      }
    }
  } else if (archSet === 'south_asian' && era >= 2) {
    // Carved red-sandstone & cream-marble lotus bollards
    for (const [ox, oy] of frontPts) {
      ctx.fillStyle = pal.plinthLit;
      ctx.fillRect(cx + ox - 3.0, baseY + oy - 9, 6.0, 9);
      ctx.fillStyle = pal.domeLit;
      ctx.beginPath();
      ctx.arc(cx + ox, baseY + oy - 10, 2.8, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = pal.trim;
      ctx.beginPath();
      ctx.arc(cx + ox, baseY + oy - 13, 1.3, 0, TWO_PI);
      ctx.fill();
    }
  } else if (era === 1) {
    // Frontier split-rail timber fence along front courtyard rim
    ctx.strokeStyle = pal.beam;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.9, baseY - 3);
    ctx.lineTo(cx, baseY + ry * 0.9 - 3);
    ctx.lineTo(cx + rx * 0.9, baseY - 3);
    ctx.stroke();
    ctx.fillStyle = pal.beam;
    for (const [ox, oy] of [
      [-rx * 0.9, 0],
      [-rx * 0.45, ry * 0.45],
      [0, ry * 0.9],
      [rx * 0.45, ry * 0.45],
      [rx * 0.9, 0],
    ]) {
      ctx.fillRect(cx + ox - 1.6, baseY + oy - 7, 3.2, 7);
    }
  } else {
    // Carved stone balustrade bollards with Sovereign gold finials
    if (era >= 3) {
      drawIsoDiamond(ctx, cx, baseY, rx * 0.95, ry * 0.95, 'rgba(255, 250, 235, 0.10)', pal.trim, 1.3);
    }
    for (const [ox, oy] of frontPts) {
      ctx.fillStyle = pal.wallLit;
      ctx.fillRect(cx + ox - 3.0, baseY + oy - 10, 6.0, 10);
      ctx.fillStyle = era >= 3 ? pal.trim : pal.wallTop;
      ctx.beginPath();
      ctx.arc(cx + ox, baseY + oy - 11.2, 2.4, 0, TWO_PI);
      ctx.fill();
    }
  }
}

/**
 * Draws a richly lit 3-tone painterly isometric masonry/timber architectural block
 * tailored to `(archSet, era)` with staggered ashlar stone courses, timber framing,
 * mullioned glowing windows, tapered buttresses, carved friezes, and zero thick black outlines.
 */
function drawPainterlyBlock(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  rx: number,
  ry: number,
  h: number,
  archSet: ArchitectureSetId,
  era: EraIndex,
  opts?: {
    crenellated?: boolean;
    fCol?: TeamColorDef;
    archedColonnade?: boolean;
    windows?: boolean;
    buttresses?: boolean;
    customSun?: string;
    customLit?: string;
    customShade?: string;
    customTop?: string;
  },
): void {
  const pal = getStylePalette(archSet, era);
  const topY = baseY - h;

  // 3-Tone Directional Lighting Gradients (warm top-left sun -> weathered mid -> cool deep shadow)
  const leftGrad = ctx.createLinearGradient(cx - rx, topY, cx, baseY + ry);
  leftGrad.addColorStop(0, opts?.customSun ?? pal.wallSun);
  leftGrad.addColorStop(0.58, opts?.customLit ?? pal.wallLit);
  leftGrad.addColorStop(1, pal.wallMid);

  const rightGrad = ctx.createLinearGradient(cx, topY + ry, cx + rx, baseY);
  rightGrad.addColorStop(0, opts?.customShade ?? pal.wallShade);
  rightGrad.addColorStop(1, pal.wallDeep);

  // Left sunlit wall face
  ctx.beginPath();
  ctx.moveTo(cx - rx, topY);
  ctx.lineTo(cx, topY + ry);
  ctx.lineTo(cx, baseY + ry);
  ctx.lineTo(cx - rx, baseY);
  ctx.closePath();
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // Right cool-shaded wall face
  ctx.beginPath();
  ctx.moveTo(cx, topY + ry);
  ctx.lineTo(cx + rx, topY);
  ctx.lineTo(cx + rx, baseY);
  ctx.lineTo(cx, baseY + ry);
  ctx.closePath();
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Top sunlit roof terrace / parapet floor
  drawIsoDiamond(ctx, cx, topY, rx, ry, opts?.customTop ?? pal.wallTop);

  // Subtle ambient occlusion strip along bottom contact edge
  ctx.fillStyle = 'rgba(18, 16, 14, 0.16)';
  ctx.beginPath();
  ctx.moveTo(cx - rx, baseY - 3);
  ctx.lineTo(cx, baseY + ry - 3);
  ctx.lineTo(cx + rx, baseY - 3);
  ctx.lineTo(cx + rx, baseY);
  ctx.lineTo(cx, baseY + ry);
  ctx.lineTo(cx - rx, baseY);
  ctx.closePath();
  ctx.fill();

  // Crisp sunlit front vertical arris highlight (painterly form separation without black outlines!)
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.28)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx, topY + ry);
  ctx.lineTo(cx, baseY + ry);
  ctx.stroke();

  // --- SURFACE CRAFTSMANSHIP BY ERA & REGIONAL ARCH SET ---
  if (era === 0) {
    // Settlement Era: horizontal timber logs or sun-baked mudbrick courses + corner posts
    ctx.strokeStyle = pal.mortar;
    ctx.lineWidth = 1.0;
    const rows = Math.max(2, Math.floor(h / 7));
    for (let r = 1; r < rows; r++) {
      const y = baseY - (h * r) / rows;
      ctx.beginPath();
      ctx.moveTo(cx - rx, y);
      ctx.lineTo(cx, y + ry);
      ctx.lineTo(cx + rx, y);
      ctx.stroke();
    }
    ctx.strokeStyle = pal.beam;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - rx + 1, baseY);
    ctx.lineTo(cx - rx + 1, topY);
    ctx.moveTo(cx, baseY + ry);
    ctx.lineTo(cx, topY + ry);
    ctx.moveTo(cx + rx - 1, baseY);
    ctx.lineTo(cx + rx - 1, topY);
    ctx.stroke();
  } else if (era === 1 && archSet === 'western') {
    // Western Frontier: stone foundation skirting + half-timber oak crossbeams & diagonal mortise braces
    const skirtH = Math.min(9, h * 0.28);
    ctx.fillStyle = pal.plinthLit;
    ctx.beginPath();
    ctx.moveTo(cx - rx, baseY - skirtH);
    ctx.lineTo(cx, baseY + ry - skirtH);
    ctx.lineTo(cx, baseY + ry);
    ctx.lineTo(cx - rx, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.plinthShade;
    ctx.beginPath();
    ctx.moveTo(cx, baseY + ry - skirtH);
    ctx.lineTo(cx + rx, baseY - skirtH);
    ctx.lineTo(cx + rx, baseY);
    ctx.lineTo(cx, baseY + ry);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.beam;
    ctx.lineWidth = 1.75;
    const midY = baseY - skirtH - (h - skirtH) * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - rx, topY + 1);
    ctx.lineTo(cx, topY + ry + 1);
    ctx.lineTo(cx + rx, topY + 1);
    ctx.moveTo(cx - rx, midY);
    ctx.lineTo(cx, midY + ry);
    ctx.lineTo(cx + rx, midY);
    for (const frac of [0, 0.5, 1]) {
      const lx = cx - rx + frac * rx;
      const ly = frac * ry;
      ctx.moveTo(lx, baseY - skirtH + ly);
      ctx.lineTo(lx, topY + ly);
      if (frac > 0) {
        const rxp = cx + frac * rx;
        const ryp = (1 - frac) * ry;
        ctx.moveTo(rxp, baseY - skirtH + ryp);
        ctx.lineTo(rxp, topY + ryp);
      }
    }
    // Diagonal mortise braces
    ctx.moveTo(cx - rx + 1, baseY - skirtH);
    ctx.lineTo(cx - rx * 0.5, midY + ry * 0.5);
    ctx.moveTo(cx + rx - 1, baseY - skirtH);
    ctx.lineTo(cx + rx * 0.5, midY + ry * 0.5);
    ctx.stroke();
  } else {
    // Stone masonry courses with staggered ashlar joints & slight tonal variation
    const courseH = era >= 3 ? 8.5 : 7.5;
    const rows = Math.max(2, Math.floor(h / courseH));
    // Foundation plinth skirting
    const skirtH = Math.min(8, h * 0.22);
    ctx.fillStyle = pal.plinthLit;
    ctx.beginPath();
    ctx.moveTo(cx - rx, baseY - skirtH);
    ctx.lineTo(cx, baseY + ry - skirtH);
    ctx.lineTo(cx, baseY + ry);
    ctx.lineTo(cx - rx, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.plinthShade;
    ctx.beginPath();
    ctx.moveTo(cx, baseY + ry - skirtH);
    ctx.lineTo(cx + rx, baseY - skirtH);
    ctx.lineTo(cx + rx, baseY);
    ctx.lineTo(cx, baseY + ry);
    ctx.closePath();
    ctx.fill();

    // Horizontal courses + staggered vertical ashlar masonry seams
    ctx.strokeStyle = pal.mortar;
    ctx.lineWidth = 0.85;
    const cols = Math.max(2, Math.floor(rx / 12));
    for (let r = 1; r < rows; r++) {
      const y = baseY - (h * r) / rows;
      const prevY = baseY - (h * (r - 1)) / rows;
      ctx.beginPath();
      ctx.moveTo(cx - rx, y);
      ctx.lineTo(cx, y + ry);
      ctx.lineTo(cx + rx, y);
      ctx.stroke();

      // Subtle staggered vertical joints & warm sunlit block highlight
      const stag = (r % 2) * 0.5;
      for (let c = 0; c < cols; c++) {
        const f = (c + 0.35 + stag) / cols;
        if (f <= 0.08 || f >= 0.94) continue;
        // Left face joint
        const lx = cx - rx * (1 - f);
        const ly0 = prevY + ry * f;
        const ly1 = y + ry * f;
        ctx.beginPath();
        ctx.moveTo(lx, ly0);
        ctx.lineTo(lx, ly1);
        ctx.stroke();
        // Occasional sunlit ashlar block sheen on left face
        if ((r + c) % 3 === 0) {
          ctx.fillStyle = 'rgba(255, 250, 232, 0.08)';
          ctx.beginPath();
          ctx.moveTo(lx, ly1);
          ctx.lineTo(lx + rx / cols * 0.7, ly1 + (ry / cols) * 0.7);
          ctx.lineTo(lx + rx / cols * 0.7, ly0 + (ry / cols) * 0.7);
          ctx.lineTo(lx, ly0);
          ctx.closePath();
          ctx.fill();
        }
        // Right face joint
        const rrx = cx + rx * f;
        const rry0 = prevY + ry * (1 - f);
        const rry1 = y + ry * (1 - f);
        ctx.beginPath();
        ctx.moveTo(rrx, rry0);
        ctx.lineTo(rrx, rry1);
        ctx.stroke();
      }
    }

    // --- REGIONAL ARCHITECTURAL WALL DRESSING ---
    if (archSet === 'east_asian') {
      // Bold bright vermilion-red lacquered timber pillars, brackets & carved lattice panels
      ctx.strokeStyle = '#D92D20';
      ctx.lineWidth = rx >= 28 ? 3.5 : 2.6;
      const postFracs = rx >= 34 ? [0.02, 0.34, 0.67, 0.98] : [0.03, 0.5, 0.97];
      ctx.beginPath();
      // Upper vermilion tie-beam & bracket frieze
      ctx.moveTo(cx - rx, topY + 2.5);
      ctx.lineTo(cx, topY + ry + 2.5);
      ctx.lineTo(cx + rx, topY + 2.5);
      ctx.moveTo(cx - rx, topY + 7.0);
      ctx.lineTo(cx, topY + ry + 7.0);
      ctx.lineTo(cx + rx, topY + 7.0);
      for (const f of postFracs) {
        const lx = cx - rx * (1 - f);
        ctx.moveTo(lx, baseY - skirtH + ry * f);
        ctx.lineTo(lx, topY + ry * f);
        const rrx = cx + rx * f;
        ctx.moveTo(rrx, baseY - skirtH + ry * (1 - f));
        ctx.lineTo(rrx, topY + ry * (1 - f));
      }
      ctx.stroke();
    } else if (archSet === 'mediterranean') {
      // Rich turquoise & burnished-gold mosaic tile frieze band along upper cornice
      ctx.strokeStyle = '#1AA3B3';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(cx - rx, topY + 4.5);
      ctx.lineTo(cx, topY + ry + 4.5);
      ctx.lineTo(cx + rx, topY + 4.5);
      ctx.stroke();
      ctx.strokeStyle = '#E8C563';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - rx, topY + 1.8);
      ctx.lineTo(cx, topY + ry + 1.8);
      ctx.lineTo(cx + rx, topY + 1.8);
      ctx.stroke();
    } else if (archSet === 'south_asian') {
      // Bold ivory-marble & terracotta-red carved sandstone stringcourses + lotus frieze
      ctx.strokeStyle = pal.accentFrieze;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - rx, topY + 4.0);
      ctx.lineTo(cx, topY + ry + 4.0);
      ctx.lineTo(cx + rx, topY + 4.0);
      ctx.stroke();
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = era >= 3 ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - rx, topY + 7.5);
      ctx.lineTo(cx, topY + ry + 7.5);
      ctx.lineTo(cx + rx, topY + 7.5);
      ctx.stroke();
    } else if (archSet === 'mesoamerican') {
      // Bold turquoise, ochre & terracotta geometric step-fret relief frieze!
      const bandH = Math.min(9.5, h * 0.34);
      ctx.fillStyle = '#14B8A6';
      ctx.beginPath();
      ctx.moveTo(cx - rx, topY + 2);
      ctx.lineTo(cx, topY + ry + 2);
      ctx.lineTo(cx, topY + ry + 2 + bandH);
      ctx.lineTo(cx - rx, topY + 2 + bandH);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0F766E';
      ctx.beginPath();
      ctx.moveTo(cx, topY + ry + 2);
      ctx.lineTo(cx + rx, topY + 2);
      ctx.lineTo(cx + rx, topY + 2 + bandH);
      ctx.lineTo(cx, topY + ry + 2 + bandH);
      ctx.closePath();
      ctx.fill();
      // Terracotta & ochre carved step-fret notches along band
      ctx.fillStyle = era >= 3 ? '#F5C854' : '#D96438';
      const frets = Math.max(3, Math.floor(rx / 8));
      for (let i = 0; i < frets; i++) {
        const f = (i + 0.5) / frets;
        const lx = cx - rx * (1 - f);
        const ly = topY + 2 + ry * f + bandH * 0.25;
        ctx.fillRect(lx - 2.3, ly, 4.6, bandH * 0.52);
        const rrx = cx + rx * f;
        const rry = topY + 2 + ry * (1 - f) + bandH * 0.25;
        ctx.fillRect(rrx - 2.3, rry, 4.6, bandH * 0.52);
      }
    } else if (era >= 3) {
      // Western Sovereign antique-gold upper cornice band
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - rx, topY + 2.5);
      ctx.lineTo(cx, topY + ry + 2.5);
      ctx.lineTo(cx + rx, topY + 2.5);
      ctx.stroke();
    }

    // Tapered stone corner buttresses (Western Bastion/Sovereign or explicit opts.buttresses)
    if ((opts?.buttresses || (archSet === 'western' && era >= 2)) && rx >= 18 && h >= 18) {
      const bH = h * 0.78;
      // Left corner tapered buttress
      ctx.fillStyle = pal.plinthLit;
      ctx.beginPath();
      ctx.moveTo(cx - rx - 3.2, baseY);
      ctx.lineTo(cx - rx - 1.2, baseY - bH);
      ctx.lineTo(cx - rx + 2.5, baseY - bH + 1.5);
      ctx.lineTo(cx - rx + 2.5, baseY + 1.2);
      ctx.closePath();
      ctx.fill();
      // Right corner tapered buttress
      ctx.fillStyle = pal.plinthShade;
      ctx.beginPath();
      ctx.moveTo(cx + rx + 3.2, baseY);
      ctx.lineTo(cx + rx + 1.2, baseY - bH);
      ctx.lineTo(cx + rx - 2.5, baseY - bH + 1.5);
      ctx.lineTo(cx + rx - 2.5, baseY + 1.2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Arched Colonnades (tailored to architecture style!)
  if (opts?.archedColonnade && rx >= 24 && h >= 20) {
    const arches = rx >= 44 ? 3 : 2;
    for (let i = 0; i < arches; i++) {
      const f = (i + 0.5) / arches;
      for (const side of [-1, 1] as const) {
        const ax = side < 0 ? cx - rx * (1 - f) : cx + rx * f;
        const ay = (side < 0 ? baseY + ry * f : baseY + ry * (1 - f)) - 2;
        ctx.fillStyle = side < 0 ? '#26303D' : '#1A222D';
        ctx.beginPath();
        if (archSet === 'mesoamerican') {
          ctx.rect(ax - 3.6, ay - 11, 7.2, 11);
        } else if (archSet === 'mediterranean') {
          // Horseshoe arch
          ctx.arc(ax, ay - 7.5, 4.0, Math.PI * 0.85, Math.PI * 0.15);
          ctx.lineTo(ax + 3.2, ay);
          ctx.lineTo(ax - 3.2, ay);
        } else if (archSet === 'south_asian') {
          // Scalloped cusped arch
          ctx.moveTo(ax - 3.8, ay);
          ctx.lineTo(ax - 3.8, ay - 7);
          ctx.quadraticCurveTo(ax - 2, ay - 9.5, ax, ay - 12);
          ctx.quadraticCurveTo(ax + 2, ay - 9.5, ax + 3.8, ay - 7);
          ctx.lineTo(ax + 3.8, ay);
        } else {
          // Pointed / rounded medieval arch
          ctx.arc(ax, ay - 7.5, 3.6, Math.PI, 0);
          ctx.lineTo(ax + 3.6, ay);
          ctx.lineTo(ax - 3.6, ay);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Warm-amber glowing mullioned windows baked cleanly onto facades!
  if (opts?.windows && rx >= 16 && h >= 18) {
    const winCount = rx >= 38 ? 2 : 1;
    for (let i = 0; i < winCount; i++) {
      const f = (i + 0.5) / winCount;
      // Left lit face window
      const lx = cx - rx * (1 - f * 0.82 - 0.08);
      const ly = topY + h * 0.44 + ry * (f * 0.82 + 0.08);
      drawGlowingWindow(ctx, lx, ly, archSet, era, true);
      // Right shaded face window
      const rrx = cx + rx * (f * 0.82 + 0.08);
      const rry = topY + h * 0.44 + ry * (1 - f * 0.82 - 0.08);
      drawGlowingWindow(ctx, rrx, rry, archSet, era, false);
    }
  }

  // Crisp faction cloth drapery / trim frieze
  if (opts?.fCol && rx >= 18) {
    ctx.strokeStyle = opts.fCol.primary;
    ctx.lineWidth = era >= 2 ? 3.0 : 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.72, topY + ry * 0.28 + 5);
    ctx.lineTo(cx, topY + ry + 5);
    ctx.lineTo(cx + rx * 0.72, topY + ry * 0.28 + 5);
    ctx.stroke();
  }

  // Crenellated stone merlons around parapet (Western square, Mediterranean stepped, South Asian lotus-crest!)
  if (opts?.crenellated) {
    const steps = Math.max(3, Math.floor(rx / 10));
    const merlonH = era >= 3 ? 6.5 : 5.5;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const lx = cx - rx + f * rx;
      const ly = topY + f * ry;
      const rrx = cx + f * rx;
      const rry = topY + ry - f * ry;

      for (const [mx, my, col] of [
        [lx - 2.6, ly, pal.wallLit],
        [rrx - 2.4, rry, pal.wallShade],
      ] as Array<[number, number, string]>) {
        ctx.fillStyle = col;
        if (archSet === 'mediterranean' || archSet === 'south_asian') {
          // Stepped / pointed crenellations
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx, my - merlonH * 0.65);
          ctx.lineTo(mx + 2.6, my - merlonH - 1.5);
          ctx.lineTo(mx + 5.2, my - merlonH * 0.65);
          ctx.lineTo(mx + 5.2, my);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(mx, my - merlonH, 5.2, merlonH);
        }
        if (era >= 3) {
          ctx.fillStyle = pal.trim;
          ctx.fillRect(mx, my - merlonH, 5.2, 1.2);
        }
      }
    }
  }
}

/** Warm amber glowing mullioned medieval window (latticework for East Asian, pointed/cusped for others) */
function drawGlowingWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  archSet: ArchitectureSetId,
  era: EraIndex,
  litSide: boolean,
): void {
  ctx.save();
  // Recessed stone/wood sill shadow
  ctx.fillStyle = 'rgba(20, 18, 16, 0.55)';
  ctx.fillRect(x - 3.6, y - 4.4, 7.2, 8.8);
  // Warm interior candle-amber glow
  const g = ctx.createRadialGradient(x, y, 0.5, x, y, 4.5);
  g.addColorStop(0, '#FEF08A');
  g.addColorStop(0.65, litSide ? '#F59E0B' : '#D97706');
  g.addColorStop(1, '#78350F');
  ctx.fillStyle = g;
  ctx.fillRect(x - 2.6, y - 3.4, 5.2, 6.8);

  // Mullions / East Asian lattice bars
  ctx.strokeStyle = archSet === 'east_asian' ? '#6E221A' : era >= 2 ? '#334155' : '#4A2E16';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(x, y - 3.4);
  ctx.lineTo(x, y + 3.4);
  ctx.moveTo(x - 2.6, y);
  ctx.lineTo(x + 2.6, y);
  if (archSet === 'east_asian') {
    ctx.moveTo(x - 2.6, y - 1.7);
    ctx.lineTo(x + 2.6, y - 1.7);
    ctx.moveTo(x - 2.6, y + 1.7);
    ctx.lineTo(x + 2.6, y + 1.7);
  }
  ctx.stroke();
  ctx.restore();
}

/** Recessed dark arched doorway with regional arch profile & iron-studded oak doors */
function drawStyleDoorway(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  archSet: ArchitectureSetId,
  era: EraIndex,
): void {
  const pal = getStylePalette(archSet, era);
  ctx.save();

  // Outer carved stone or vermilion-lacquer portal frame
  if (era >= 1) {
    ctx.fillStyle =
      archSet === 'east_asian'
        ? pal.beam
        : archSet === 'south_asian'
          ? pal.accentFrieze
          : archSet === 'mesoamerican'
            ? pal.wallSun
            : pal.wallTop;
    ctx.beginPath();
    if (archSet === 'mesoamerican' || archSet === 'east_asian') {
      ctx.rect(x - w * 0.66, y - h - 2, w * 1.32, h + 2);
    } else if (archSet === 'south_asian') {
      ctx.moveTo(x - w * 0.68, y);
      ctx.lineTo(x - w * 0.68, y - h * 0.62);
      ctx.quadraticCurveTo(x - w * 0.35, y - h * 0.9, x, y - h - 3);
      ctx.quadraticCurveTo(x + w * 0.35, y - h * 0.9, x + w * 0.68, y - h * 0.62);
      ctx.lineTo(x + w * 0.68, y);
    } else {
      ctx.arc(x, y - h + w * 0.5, Math.max(0, w * 0.65), Math.PI, 0);
      ctx.lineTo(x + w * 0.65, y);
      ctx.lineTo(x - w * 0.65, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Recessed dark oak door panel
  ctx.fillStyle = era === 0 ? '#3A2312' : '#4A2C16';
  ctx.beginPath();
  if (archSet === 'mesoamerican' || era === 0) {
    ctx.rect(x - w * 0.46, y - h, w * 0.92, h);
  } else if (archSet === 'mediterranean') {
    ctx.arc(x, y - h + w * 0.45, Math.max(0, w * 0.50), Math.PI * 0.85, Math.PI * 0.15);
    ctx.lineTo(x + w * 0.42, y);
    ctx.lineTo(x - w * 0.42, y);
  } else if (archSet === 'south_asian') {
    ctx.moveTo(x - w * 0.48, y);
    ctx.lineTo(x - w * 0.48, y - h * 0.62);
    ctx.quadraticCurveTo(x - w * 0.24, y - h * 0.86, x, y - h);
    ctx.quadraticCurveTo(x + w * 0.24, y - h * 0.86, x + w * 0.48, y - h * 0.62);
    ctx.lineTo(x + w * 0.48, y);
  } else {
    ctx.arc(x, y - h + w * 0.48, Math.max(0, w * 0.48), Math.PI, 0);
    ctx.lineTo(x + w * 0.48, y);
    ctx.lineTo(x - w * 0.48, y);
  }
  ctx.closePath();
  ctx.fill();

  // Oak plank split + forged-iron hinge straps & studs
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.55)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x, y - h + 2);
  ctx.lineTo(x, y);
  ctx.stroke();

  ctx.strokeStyle = era >= 3 ? pal.trim : era >= 2 ? '#64748B' : '#2B180B';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y - h * 0.34);
  ctx.lineTo(x + w * 0.42, y - h * 0.34);
  ctx.moveTo(x - w * 0.42, y - h * 0.66);
  ctx.lineTo(x + w * 0.42, y - h * 0.66);
  ctx.stroke();

  // Tiny iron door studs
  if (era >= 2 && w >= 12) {
    ctx.fillStyle = era >= 3 ? '#E5C46D' : '#94A3B8';
    for (const sx of [-w * 0.26, w * 0.26]) {
      ctx.beginPath();
      ctx.arc(x + sx, y - h * 0.5, 0.9, 0, TWO_PI);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Bulbous painterly dome with 3-tone specular shading & lotus/gold finial */
function drawBulbousDome(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  radius: number,
  litCol: string,
  shadeCol: string,
  finialCol: string,
  bulbous = true,
): void {
  const r = Math.max(3, radius);
  const grad = ctx.createRadialGradient(
    cx - r * 0.35,
    baseY - r * 0.72,
    Math.max(1, r * 0.1),
    cx,
    baseY - r * 0.35,
    r * 1.35,
  );
  grad.addColorStop(0, '#FFFBEB');
  grad.addColorStop(0.28, litCol);
  grad.addColorStop(1, shadeCol);

  ctx.save();
  // Drum base ring
  ctx.fillStyle = shadeCol;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, r * 0.96, r * 0.42, 0, 0, TWO_PI);
  ctx.fill();

  // Bulbous / hemispherical dome silhouette
  ctx.fillStyle = grad;
  ctx.beginPath();
  if (bulbous) {
    ctx.moveTo(cx - r * 0.88, baseY);
    ctx.bezierCurveTo(cx - r * 1.15, baseY - r * 0.65, cx - r * 0.55, baseY - r * 1.18, cx, baseY - r * 1.32);
    ctx.bezierCurveTo(cx + r * 0.55, baseY - r * 1.18, cx + r * 1.15, baseY - r * 0.65, cx + r * 0.88, baseY);
  } else {
    ctx.arc(cx, baseY, r, Math.PI, 0);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle decorative ribs
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.22)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.35, baseY);
  ctx.quadraticCurveTo(cx - r * 0.45, baseY - r * 0.75, cx, baseY - (bulbous ? r * 1.28 : r));
  ctx.moveTo(cx + r * 0.35, baseY);
  ctx.quadraticCurveTo(cx + r * 0.45, baseY - r * 0.75, cx, baseY - (bulbous ? r * 1.28 : r));
  ctx.stroke();

  // Lotus collar & slender gilded spire finial
  const topY = baseY - (bulbous ? r * 1.32 : r);
  ctx.strokeStyle = finialCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, topY + 1);
  ctx.lineTo(cx, topY - Math.max(7, r * 0.58));
  ctx.stroke();
  ctx.fillStyle = finialCol;
  ctx.beginPath();
  ctx.arc(cx, topY - Math.max(4, r * 0.32), 2.1, 0, TWO_PI);
  ctx.arc(cx, topY - Math.max(7, r * 0.58), 1.6, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

/** South Asian corner domed Chhatri pavilion */
function drawChhatriPavilion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  pal: StyleEraPalette,
): void {
  const r = 8 * scale;
  const h = 11 * scale;
  ctx.save();
  // Carved red-sandstone octagonal base
  drawIsoDiamond(ctx, cx, baseY, r * 1.05, r * 0.52, pal.plinthLit);
  // Four slender carved pillars
  ctx.strokeStyle = pal.wallSun;
  ctx.lineWidth = Math.max(1.3, 1.8 * scale);
  for (const ox of [-r * 0.72, -r * 0.24, r * 0.24, r * 0.72]) {
    ctx.beginPath();
    ctx.moveTo(cx + ox, baseY);
    ctx.lineTo(cx + ox, baseY - h);
    ctx.stroke();
  }
  // Projecting chhajja stone eave
  drawIsoDiamond(ctx, cx, baseY - h, r * 1.25, r * 0.62, pal.wallLit, pal.trim, 0.8);
  // Bulbous cream-marble lotus dome
  drawBulbousDome(ctx, cx, baseY - h - 1, r * 0.86, pal.domeLit, pal.domeShade, pal.trim, true);
  ctx.restore();
}

/** South Asian sculpted stepped Shikhara / Gopuram spire */
function drawShikharaSpire(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  rx: number,
  ry: number,
  totalH: number,
  pal: StyleEraPalette,
  era: EraIndex,
): void {
  const tiers = era >= 3 ? 5 : 4;
  let curY = baseY;
  for (let i = 0; i < tiers; i++) {
    const f = 1 - (i / tiers) * 0.66;
    const tH = (totalH / tiers) * (1.15 - i * 0.1);
    const trx = rx * f;
    const tryy = ry * f;
    // Left sunlit carved stone face
    ctx.fillStyle = i % 2 === 0 ? pal.wallSun : pal.wallLit;
    ctx.beginPath();
    ctx.moveTo(cx - trx, curY - tH);
    ctx.lineTo(cx, curY - tH + tryy);
    ctx.lineTo(cx, curY + tryy);
    ctx.lineTo(cx - trx, curY);
    ctx.closePath();
    ctx.fill();
    // Right cool-shaded carved face
    ctx.fillStyle = i % 2 === 0 ? pal.wallShade : pal.wallDeep;
    ctx.beginPath();
    ctx.moveTo(cx, curY - tH + tryy);
    ctx.lineTo(cx + trx, curY - tH);
    ctx.lineTo(cx + trx, curY);
    ctx.lineTo(cx, curY + tryy);
    ctx.closePath();
    ctx.fill();
    // Carved horizontal cornice ledge
    ctx.strokeStyle = i % 2 === 0 ? pal.accentFrieze : pal.trim;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx - trx, curY - tH);
    ctx.lineTo(cx, curY - tH + tryy);
    ctx.lineTo(cx + trx, curY - tH);
    ctx.stroke();
    curY -= tH;
  }
  // Crown Amalaka ribbed disc & golden Kalasha finial
  drawBulbousDome(ctx, cx, curY + 1, Math.max(5, rx * 0.36), pal.domeLit, pal.domeShade, pal.trim, true);
}

/**
 * Draws an unmistakably regional isometric roof tailored to `(archSet, era)`:
 * - Western: steeply pitched shingle/slate hipped roof with tile rows & optional dormer
 * - Mediterranean: flat crenellated terrace with turquoise/terracotta/gilded dome OR low clay roof
 * - East Asian: sweeping concave upturned pagoda eaves with charcoal/jade tiles & hanging lanterns
 * - South Asian: stepped carved red-sandstone pavilion with lotus dome or shikhara spire
 * - Mesoamerican: flat overhanging limestone lintel cornice with turquoise/terracotta frieze & roof comb
 */
function drawStyleRoof(
  ctx: CanvasRenderingContext2D,
  cx: number,
  eaveY: number,
  rx: number,
  ry: number,
  peakH: number,
  archSet: ArchitectureSetId,
  era: EraIndex,
  opts?: {
    useAltRoof?: boolean;
    hasSpire?: boolean;
    hasDome?: boolean;
    hasDormer?: boolean;
    fCol?: TeamColorDef;
    flatTerrace?: boolean;
  },
): void {
  const pal = getStylePalette(archSet, era);
  const lit = opts?.useAltRoof ? pal.altRoofLit : pal.roofLit;
  const shade = opts?.useAltRoof ? pal.altRoofShade : pal.roofShade;
  const orx = rx * 1.13;
  const ory = ry * 1.13;

  // Soft eave cast shadow onto wall directly below
  ctx.fillStyle = 'rgba(18, 20, 26, 0.24)';
  ctx.beginPath();
  ctx.moveTo(cx - orx, eaveY + 2.5);
  ctx.lineTo(cx, eaveY + ory + 4.5);
  ctx.lineTo(cx + orx, eaveY + 2.5);
  ctx.lineTo(cx, eaveY + ory - 2);
  ctx.closePath();
  ctx.fill();

  // --- EAST ASIAN SWEEPING CONCAVE PAGODA ROOF WITH DRAMATIC UPTURNED EAVES ---
  if (archSet === 'east_asian') {
    const pY = eaveY - peakH * (era >= 2 ? 1.12 : era === 1 ? 0.96 : 0.78);
    const flareX = orx * (era >= 2 ? 1.34 : era === 1 ? 1.22 : 1.1);
    const flareUp = era >= 2 ? 11.5 : era === 1 ? 7.0 : 3.5;

    // Bright vermilion underside eave fascia visible beneath upturned corners
    if (era >= 1) {
      ctx.strokeStyle = '#C92C1E';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - flareX * 0.94, eaveY - flareUp + 2.5);
      ctx.quadraticCurveTo(cx - flareX * 0.45, eaveY + ory * 0.78, cx, eaveY + ory + 4.5);
      ctx.quadraticCurveTo(cx + flareX * 0.45, eaveY + ory * 0.78, cx + flareX * 0.94, eaveY - flareUp + 2.5);
      ctx.stroke();
    }

    // Left sunlit concave jade/charcoal tiled slope
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.moveTo(cx, pY);
    ctx.quadraticCurveTo(cx - flareX * 0.50, eaveY - peakH * 0.06, cx - flareX, eaveY - flareUp);
    ctx.quadraticCurveTo(cx - flareX * 0.44, eaveY + ory * 0.72, cx, eaveY + ory + 3);
    ctx.closePath();
    ctx.fill();

    // Right cool-shaded concave slope
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(cx, pY);
    ctx.quadraticCurveTo(cx + flareX * 0.50, eaveY - peakH * 0.06, cx + flareX, eaveY - flareUp);
    ctx.quadraticCurveTo(cx + flareX * 0.44, eaveY + ory * 0.72, cx, eaveY + ory + 3);
    ctx.closePath();
    ctx.fill();

    // Back upper concave silhouette
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.moveTo(cx, pY);
    ctx.lineTo(cx, eaveY - ory * 0.72);
    ctx.quadraticCurveTo(cx - flareX * 0.55, eaveY - ory * 0.35, cx - flareX, eaveY - flareUp);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(cx, pY);
    ctx.lineTo(cx + flareX, eaveY - flareUp);
    ctx.quadraticCurveTo(cx + flareX * 0.55, eaveY - ory * 0.35, cx, eaveY - ory * 0.72);
    ctx.closePath();
    ctx.fill();

    // Curved ceramic tile ribs sweeping down into upturned corner eaves
    ctx.strokeStyle = 'rgba(255, 250, 232, 0.24)';
    ctx.lineWidth = 0.95;
    for (let i = 1; i <= 5; i++) {
      const f = i / 6;
      ctx.beginPath();
      ctx.moveTo(cx, pY);
      ctx.quadraticCurveTo(cx - flareX * (1 - f) * 0.65, eaveY + ory * f * 0.2, cx - flareX * (1 - f), eaveY - flareUp * (1 - f) + ory * f);
      ctx.moveTo(cx, pY);
      ctx.quadraticCurveTo(cx + flareX * (1 - f) * 0.65, eaveY + ory * f * 0.2, cx + flareX * (1 - f), eaveY - flareUp * (1 - f) + ory * f);
      ctx.stroke();
    }

    // Ornate curved ridge bar & upturned gilded tips
    ctx.strokeStyle = era >= 3 ? '#F0CE68' : era >= 2 ? '#E2E8F0' : '#D97706';
    ctx.lineWidth = era >= 2 ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - flareX, eaveY - flareUp);
    ctx.quadraticCurveTo(cx - flareX * 0.48, eaveY - peakH * 0.08, cx, pY);
    ctx.quadraticCurveTo(cx + flareX * 0.48, eaveY - peakH * 0.08, cx + flareX, eaveY - flareUp);
    ctx.stroke();

    // Glowing hanging silk lanterns beneath upturned corner eaves (Frontier+)
    if (era >= 1 && rx >= 18) {
      const lanCol = opts?.fCol ? opts.fCol.primary : '#EF4444';
      for (const sx of [-flareX * 0.88, flareX * 0.88]) {
        ctx.strokeStyle = pal.trim;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(cx + sx, eaveY - flareUp + 2);
        ctx.lineTo(cx + sx, eaveY - flareUp + 8);
        ctx.stroke();
        ctx.fillStyle = lanCol;
        ctx.beginPath();
        ctx.ellipse(cx + sx, eaveY - flareUp + 10.5, 2.7, 3.4, 0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(cx + sx, eaveY - flareUp + 10.5, 1.3, 0, TWO_PI);
        ctx.fill();
      }
    }
    if (opts?.hasSpire && era >= 2) {
      ctx.strokeStyle = '#F0CE68';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(cx, pY);
      ctx.lineTo(cx, pY - 16);
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(cx, pY - 16, 2.8, 0, TWO_PI);
      ctx.fill();
    }
    return;
  }

  // --- MESOAMERICAN FLAT OVERHANGING STONE LINTEL CORNICE & CARVED ROOF COMB ---
  if (archSet === 'mesoamerican' && era >= 1) {
    // Bold overhanging flat pale-limestone lintel cap (ZERO European pitched roofs!)
    const capH = era >= 2 ? 9.0 : 6.5;
    drawPainterlyBlock(ctx, cx, eaveY + 1, orx * 1.02, ory * 1.02, capH, 'mesoamerican', era, {
      customSun: pal.wallTop,
      customLit: pal.wallSun,
      customShade: pal.wallMid,
      customTop: pal.wallTop,
    });
    // Vibrant recessed turquoise / terracotta frieze band along lintel fascia
    ctx.strokeStyle = opts?.useAltRoof ? '#CF623E' : '#14B8A6';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - orx, eaveY - capH * 0.42);
    ctx.lineTo(cx, eaveY + ory - capH * 0.42);
    ctx.lineTo(cx + orx, eaveY - capH * 0.42);
    ctx.stroke();

    // Sculpted carved pale-limestone roof comb (cresteria) unmistakable on every Mesoamerican building!
    if (rx >= 16) {
      const combW = rx * 0.64;
      const combH = Math.min(25, peakH * (era >= 2 ? 0.92 : 0.65));
      ctx.fillStyle = pal.wallSun;
      ctx.beginPath();
      ctx.moveTo(cx - combW, eaveY - capH);
      ctx.lineTo(cx - combW * 0.72, eaveY - capH - combH);
      ctx.lineTo(cx + combW * 0.72, eaveY - capH - combH);
      ctx.lineTo(cx + combW, eaveY - capH);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#14B8A6';
      ctx.fillRect(cx - combW * 0.64, eaveY - capH - combH * 0.72, combW * 1.28, 3.8);
      ctx.fillStyle = era >= 3 ? '#F5C854' : '#CF623E';
      ctx.beginPath();
      ctx.arc(cx, eaveY - capH - combH * 0.88, 3.6, 0, TWO_PI);
      ctx.fill();
      if (opts?.fCol) {
        ctx.fillStyle = opts.fCol.primary;
        ctx.fillRect(cx - combW * 0.46, eaveY - capH - combH * 0.36, combW * 0.92, 3.0);
      }
    }
    return;
  }

  // --- MEDITERRANEAN & SUNSTONE LARGE BULBOUS TURQUOISE & GILDED DOMES ---
  if (archSet === 'mediterranean' && era >= 1) {
    // Sunstone flat sandstone parapet terrace with stepped merlon corners
    drawIsoDiamond(ctx, cx, eaveY, orx * 0.98, ory * 0.98, pal.wallTop, pal.trim, 1.5);
    const domR = Math.max(9.5, rx * (era >= 3 ? 0.74 : era === 2 ? 0.68 : 0.56));
    const dLit =
      era === 1
        ? opts?.useAltRoof
          ? '#26B5C4'
          : '#D47244'
        : era === 2
          ? '#26C2D1'
          : opts?.useAltRoof
            ? '#26C2D1'
            : '#F0C752';
    const dShade =
      era === 1
        ? opts?.useAltRoof
          ? '#166F7A'
          : '#8E4322'
        : era === 2
          ? '#14717E'
          : opts?.useAltRoof
            ? '#14717E'
            : '#A67A1E';
    drawBulbousDome(ctx, cx, eaveY - 2, domR, dLit, dShade, pal.trim, true);
    if (era >= 2 && rx >= 30) {
      drawBulbousDome(ctx, cx - rx * 0.62, eaveY - 1, Math.max(6.5, domR * 0.44), '#26C2D1', '#14717E', pal.trim, true);
      drawBulbousDome(ctx, cx + rx * 0.62, eaveY - 1, Math.max(6.5, domR * 0.44), '#26C2D1', '#14717E', pal.trim, true);
    }
    return;
  }

  // --- SOUTH ASIAN STEPPED RED-SANDSTONE SHIKHARA SPIRES & WHITE-MARBLE CHHATRIS ---
  if (archSet === 'south_asian' && era >= 1) {
    // Projecting carved terracotta-red stone chhajja eave slab
    drawIsoDiamond(ctx, cx, eaveY + 1, orx * 1.0, ory * 1.0, pal.plinthLit, pal.trim, 1.4);
    if (era >= 2 && (opts?.hasSpire || !opts?.hasDome)) {
      drawShikharaSpire(ctx, cx, eaveY - 2, rx * 0.78, ry * 0.78, peakH * (era >= 3 ? 1.55 : 1.35), pal, era);
      if (rx >= 24) {
        drawChhatriPavilion(ctx, cx - rx * 0.72, eaveY - 1, era >= 3 ? 0.68 : 0.56, pal);
        drawChhatriPavilion(ctx, cx + rx * 0.72, eaveY - 1, era >= 3 ? 0.68 : 0.56, pal);
      }
    } else {
      // Sculpted cream-marble lotus dome atop carved sandstone drum
      drawIsoDiamond(ctx, cx, eaveY - 5, rx * 0.76, ry * 0.76, pal.wallSun, pal.accentFrieze, 1.1);
      drawBulbousDome(
        ctx,
        cx,
        eaveY - 6,
        Math.max(8.5, rx * (era >= 2 ? 0.68 : 0.55)),
        pal.domeLit,
        pal.domeShade,
        pal.trim,
        true,
      );
      if (rx >= 24) {
        drawChhatriPavilion(ctx, cx - rx * 0.72, eaveY - 2, 0.6, pal);
        drawChhatriPavilion(ctx, cx + rx * 0.72, eaveY - 2, 0.6, pal);
      }
    }
    return;
  }

  // --- WESTERN EUROPEAN (AND ERA 0/1 REGIONAL) STEEPLY PITCHED SHINGLE / THATCH ROOF ---
  if (opts?.hasDome && era >= 3) {
    drawIsoDiamond(ctx, cx, eaveY, orx * 0.92, ory * 0.92, pal.wallTop, pal.trim, 1.2);
    drawBulbousDome(ctx, cx, eaveY - 2, rx * 0.68, pal.domeLit, pal.domeShade, pal.trim, false);
    return;
  }

  const peakY = eaveY - peakH;
  // Left sunlit roof slope with warm top-to-eave gradient
  const lRoofGrad = ctx.createLinearGradient(cx, peakY, cx - orx, eaveY + ory);
  lRoofGrad.addColorStop(0, lit);
  lRoofGrad.addColorStop(1, shade);
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx - orx, eaveY);
  ctx.lineTo(cx, eaveY + ory);
  ctx.closePath();
  ctx.fillStyle = lRoofGrad;
  ctx.fill();

  // Right cool-shaded roof slope
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx, eaveY + ory);
  ctx.lineTo(cx + orx, eaveY);
  ctx.closePath();
  ctx.fillStyle = shade;
  ctx.fill();

  // Upper back slopes for solid hipped silhouette
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx, eaveY - ory * 0.85);
  ctx.lineTo(cx - orx, eaveY);
  ctx.closePath();
  ctx.fillStyle = lit;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx + orx, eaveY);
  ctx.lineTo(cx, eaveY - ory * 0.85);
  ctx.closePath();
  ctx.fillStyle = shade;
  ctx.fill();

  // Staggered roof tile rows or rustic straw thatch courses
  const rows = Math.max(3, Math.floor(peakH / 4.8));
  ctx.strokeStyle = era === 0 ? 'rgba(92, 66, 22, 0.42)' : 'rgba(24, 18, 16, 0.24)';
  ctx.lineWidth = 0.85;
  for (let i = 1; i < rows; i++) {
    const f = i / rows;
    ctx.beginPath();
    ctx.moveTo(cx - orx * f, peakY + (eaveY - peakY) * f);
    ctx.lineTo(cx, peakY + (eaveY + ory - peakY) * f);
    ctx.lineTo(cx + orx * f, peakY + (eaveY - peakY) * f);
    ctx.stroke();
  }

  // Sunlit vertical tile ribs (Era 2+) or organic tufted straw fringe (Era 0)
  if (era === 0) {
    ctx.strokeStyle = '#E2C06E';
    ctx.lineWidth = 1.25;
    for (let i = 0; i < 6; i++) {
      const f = (i + 0.5) / 6;
      const lx = cx - orx * (1 - f);
      const ly = eaveY + ory * f;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 1.5);
      ctx.lineTo(lx - 1.4, ly + 2.2);
      ctx.stroke();
    }
  } else if (era >= 2) {
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.16)';
    ctx.lineWidth = 0.85;
    for (let i = 1; i <= 3; i++) {
      const f = i / 4;
      ctx.beginPath();
      ctx.moveTo(cx, peakY);
      ctx.lineTo(cx - orx * (1 - f), eaveY + ory * f);
      ctx.moveTo(cx, peakY);
      ctx.lineTo(cx + orx * (1 - f), eaveY + ory * f);
      ctx.stroke();
    }
    ctx.strokeStyle = era >= 3 ? pal.trim : '#CBD5E1';
    ctx.lineWidth = era >= 3 ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - orx, eaveY);
    ctx.lineTo(cx, peakY);
    ctx.lineTo(cx + orx, eaveY);
    ctx.stroke();
  }

  // Optional Western gabled dormer window peeking out of front-left roof slope
  if (opts?.hasDormer && archSet === 'western' && era >= 1 && rx >= 20) {
    const dx = cx - orx * 0.36;
    const dy = peakY + (eaveY - peakY) * 0.62 + ory * 0.28;
    ctx.fillStyle = pal.wallLit;
    ctx.fillRect(dx - 4.5, dy - 6, 9, 7);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(dx - 6, dy - 6);
    ctx.lineTo(dx, dy - 11.5);
    ctx.lineTo(dx + 6, dy - 6);
    ctx.closePath();
    ctx.fill();
    drawGlowingWindow(ctx, dx, dy - 2.5, archSet, era, true);
  }

  // Sovereign / Bastion roof finial spire
  if (opts?.hasSpire && era >= 3) {
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(cx, peakY);
    ctx.lineTo(cx, peakY - 15);
    ctx.stroke();
    ctx.fillStyle = '#F3D27A';
    ctx.beginPath();
    ctx.arc(cx, peakY - 15, 2.5, 0, TWO_PI);
    ctx.fill();
  }

  if (opts?.fCol && era >= 1) {
    ctx.fillStyle = opts.fCol.primary;
    ctx.beginPath();
    ctx.arc(cx, peakY + 2.5, era >= 3 ? 3.0 : 2.2, 0, TWO_PI);
    ctx.fill();
  }
}

/** Regional Defensive Corner Turret (Western square crenellated, Mediterranean lantern minaret, East Asian pagoda turret, South Asian chhatri tower, Mesoamerican stepped stone bastion) */
function drawStyleTurret(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  r: number,
  h: number,
  archSet: ArchitectureSetId,
  era: EraIndex,
  fCol: TeamColorDef,
  hasCap = true,
): void {
  const pal = getStylePalette(archSet, era);
  if (archSet === 'mediterranean' && era >= 2) {
    // Slender cylindrical sunstone lantern spire / tower
    const grad = ctx.createLinearGradient(cx - r, baseY - h, cx + r, baseY);
    grad.addColorStop(0, pal.wallSun);
    grad.addColorStop(0.55, pal.wallLit);
    grad.addColorStop(1, pal.wallShade);
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r * 0.72, baseY - h, r * 1.44, h);
    // Turquoise mosaic neck collar & balcony
    ctx.fillStyle = pal.accentFrieze;
    ctx.fillRect(cx - r * 0.75, baseY - h + 8, r * 1.5, 3.2);
    drawIsoDiamond(ctx, cx, baseY - h, r * 0.95, r * 0.48, pal.wallTop, pal.trim, 1.1);
    if (hasCap) {
      drawBulbousDome(ctx, cx, baseY - h - 1, r * 0.78, pal.domeLit, pal.domeShade, pal.trim, true);
    }
    return;
  }

  drawPainterlyBlock(ctx, cx, baseY, r, r * 0.52, h, archSet, era, {
    crenellated: (archSet === 'western' && era >= 2) || !hasCap,
    fCol,
  });

  if (era >= 1) {
    ctx.fillStyle = '#141B26';
    ctx.fillRect(cx - r * 0.44, baseY - h * 0.62, 2.2, 7.5);
    ctx.fillRect(cx + r * 0.28, baseY - h * 0.62, 2.2, 7.5);
  }

  if (archSet === 'south_asian' && era >= 2) {
    drawChhatriPavilion(ctx, cx, baseY - h, Math.max(0.65, r / 14), pal);
  } else if (hasCap) {
    drawStyleRoof(ctx, cx, baseY - h, r * 1.04, r * 0.56, r * 1.38, archSet, era, {
      useAltRoof: era >= 3,
      hasSpire: era >= 3,
      fCol,
    });
  }
}

// ============================================================================
// GROUNDED MEDIEVAL LIFE PROPS (BARRELS, HAY, PALMS, AWNINGS, TROUGHS, BOATS)
// ============================================================================

function drawBarrelAndCrateCluster(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  // Iron-hooped oak barrel
  ctx.fillStyle = '#7C4B24';
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 4.2, 5.2, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#9A6334';
  ctx.beginPath();
  ctx.ellipse(x, y - 8.2, 3.4, 1.6, 0, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(x - 3.8, y - 6.2);
  ctx.lineTo(x + 3.8, y - 6.2);
  ctx.moveTo(x - 3.8, y - 2.2);
  ctx.lineTo(x + 3.8, y - 2.2);
  ctx.stroke();

  // Small wooden supply crate beside barrel
  ctx.fillStyle = '#A06E3C';
  ctx.fillRect(x + 5, y - 7, 7, 6.5);
  ctx.fillStyle = '#784E27';
  ctx.fillRect(x + 9, y - 7, 3, 6.5);
  ctx.strokeStyle = '#4B2E14';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x + 5, y - 7, 7, 6.5);
  ctx.restore();
}

function drawGoldenHayBales(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  for (const [ox, oy] of [[-4, 0], [3, 1.5], [0, -4.5]]) {
    ctx.fillStyle = '#D9B14E';
    ctx.beginPath();
    ctx.ellipse(x + ox, y + oy, 5.5, 3.2, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#F3D27A';
    ctx.beginPath();
    ctx.ellipse(x + ox - 1.2, y + oy - 0.8, 3.2, 1.6, 0, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#8C6226';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x + ox - 1.5, y + oy - 2.6);
    ctx.lineTo(x + ox - 1.5, y + oy + 2.6);
    ctx.moveTo(x + ox + 1.5, y + oy - 2.6);
    ctx.lineTo(x + ox + 1.5, y + oy + 2.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawClothAwning(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fCol: TeamColorDef,
  trimCol: string,
): void {
  ctx.save();
  const stripes = 6;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? fCol.primary : '#FEF3C7';
    ctx.fillRect(x - w * 0.5 + i * sw, y - h, sw + 0.4, h);
  }
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(x - w * 0.5, y - h, w, h);
  // Subtle awning timber poles
  ctx.strokeStyle = '#5C3A21';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.46, y);
  ctx.lineTo(x - w * 0.46, y + 6);
  ctx.moveTo(x + w * 0.46, y);
  ctx.lineTo(x + w * 0.46, y + 6);
  ctx.stroke();
  ctx.restore();
}

function drawCourtyardPalm(ctx: CanvasRenderingContext2D, x: number, y: number, sc = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  // Curved ringed palm trunk
  ctx.strokeStyle = '#7C5A38';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(2.5, -10, 4, -20);
  ctx.stroke();
  // Lush Mediterranean fronds
  const fronds: Array<[number, number, number]> = [
    [-11, -22, -14],
    [-6, -26, -8],
    [10, -25, 14],
    [14, -20, 16],
    [2, -16, 4],
  ];
  for (const [fx, fy, tipX] of fronds) {
    ctx.strokeStyle = fx < 0 ? '#4D7C3E' : '#3A632E';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(4, -20);
    ctx.quadraticCurveTo(4 + fx * 0.6, fy - 2, 4 + tipX, fy + 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMooredRowboat(ctx: CanvasRenderingContext2D, x: number, y: number, fCol: TeamColorDef): void {
  ctx.save();
  ctx.translate(x, y);
  // Soft water ripple ring
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(0, 2, 13, 5.5, 0, 0, TWO_PI);
  ctx.stroke();
  // Planked timber skiff hull
  ctx.fillStyle = '#7C4B24';
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.quadraticCurveTo(0, 6, 11, -1);
  ctx.lineTo(8, -5);
  ctx.lineTo(-9, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#A67242';
  ctx.fillRect(-5, -3.5, 9, 2.2);
  ctx.fillStyle = fCol.primary;
  ctx.fillRect(-8, -2, 15, 1.6);
  ctx.restore();
}

/** Mesoamerican stepped limestone pyramid base with grand central stairway */
function drawSteppedPyramidBase(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  rx: number,
  ry: number,
  tiers: number,
  tierH: number,
  era: EraIndex,
  fCol: TeamColorDef,
): number {
  let curY = baseY;
  for (let i = 0; i < tiers; i++) {
    const shrink = 1 - i * (0.56 / Math.max(1, tiers));
    const trx = rx * shrink;
    const tryy = ry * shrink;
    drawPainterlyBlock(ctx, cx, curY, trx, tryy, tierH, 'mesoamerican', era, {
      fCol: i === 0 ? fCol : undefined,
    });
    curY -= tierH;
  }
  // Central monumental stone staircase climbing up the front face
  const pal = getStylePalette('mesoamerican', era);
  const totalH = tiers * tierH;
  const stairW = Math.max(9, rx * 0.24);
  const botY = baseY + ry * 0.92;
  const topY = curY + ry * (1 - (tiers - 1) * (0.56 / Math.max(1, tiers))) * 0.55;
  ctx.fillStyle = pal.wallSun;
  ctx.beginPath();
  ctx.moveTo(cx - stairW * 0.55, topY);
  ctx.lineTo(cx + stairW * 0.55, topY);
  ctx.lineTo(cx + stairW * 0.85, botY);
  ctx.lineTo(cx - stairW * 0.85, botY);
  ctx.closePath();
  ctx.fill();
  // Carved stair step lines & side balustrades (alfardas)
  ctx.strokeStyle = pal.mortar;
  ctx.lineWidth = 0.85;
  const steps = Math.max(5, Math.floor(totalH / 5));
  for (let s = 1; s < steps; s++) {
    const f = s / steps;
    const sy = topY + (botY - topY) * f;
    const sw = stairW * (0.55 + f * 0.30);
    ctx.beginPath();
    ctx.moveTo(cx - sw, sy);
    ctx.lineTo(cx + sw, sy);
    ctx.stroke();
  }
  ctx.strokeStyle = pal.wallTop;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(cx - stairW * 0.55, topY);
  ctx.lineTo(cx - stairW * 0.85, botY);
  ctx.moveTo(cx + stairW * 0.55, topY);
  ctx.lineTo(cx + stairW * 0.85, botY);
  ctx.stroke();
  return curY;
}

// ============================================================================
// MAIN BUILDING ARCHITECTURE RENDERER (ALL 5 STYLES × 4 ERAS × 3 COTTAGE VARIANTS)
// ============================================================================

function renderBuildingArchitecture(
  ctx: CanvasRenderingContext2D,
  type: BuildingTypeId,
  archSet: ArchitectureSetId,
  era: EraIndex,
  fCol: TeamColorDef,
  variant: number,
  cx: number,
  baseY: number,
): void {
  const def = BUILDING_DEFS[type];
  const size = def.size;
  const pal = getStylePalette(archSet, era);

  // Soft feathered radial ambient-occlusion contact shadow grounding the structure
  drawFeatheredContactShadow(ctx, cx, baseY, size * TILE_W * 0.49, size * TILE_H * 0.49);

  // ==========================================================================
  // 1. KEEP HALL (4×4) — Grand Multi-Wing Civic Courtyard Complex
  // ==========================================================================
  if (type === 'keepHall') {
    drawCourtyardApron(ctx, cx, baseY, 4, archSet, era, fCol);

    if (era === 0) {
      // Era 0 Settlement: Rustic timber & straw-thatch hall ALREADY carrying unmistakable cultural hints!
      if (archSet === 'mesoamerican') {
        const platY = drawSteppedPyramidBase(ctx, cx, baseY - 2, 54, 28, 1, 11, 0, fCol);
        drawPainterlyBlock(ctx, cx, platY + 2, 34, 18, 22, archSet, 0, {fCol, windows: true});
        drawStyleRoof(ctx, cx, platY - 20, 38, 20, 22, 'western', 0, {fCol});
        drawStyleDoorway(ctx, cx, platY + 12, 14, 17, archSet, 0);
      } else if (archSet === 'mediterranean') {
        drawPainterlyBlock(ctx, cx - 14, baseY - 10, 42, 22, 26, archSet, 0, {fCol, windows: true});
        drawBulbousDome(ctx, cx - 14, baseY - 36, 18, '#C99658', '#8F6434', '#C89B54', true);
        drawPainterlyBlock(ctx, cx + 32, baseY - 2, 24, 13, 19, archSet, 0);
        drawClothAwning(ctx, cx + 22, baseY + 12, 26, 8, fCol, pal.trim);
        drawCourtyardPalm(ctx, cx - 54, baseY + 8, 0.88);
        drawStyleDoorway(ctx, cx - 8, baseY + 8, 15, 19, archSet, 0);
      } else if (archSet === 'south_asian') {
        drawPainterlyBlock(ctx, cx - 12, baseY - 10, 42, 22, 26, archSet, 0, {fCol, windows: true});
        drawStyleRoof(ctx, cx - 12, baseY - 36, 44, 24, 25, 'western', 0, {fCol});
        drawBulbousDome(ctx, cx + 32, baseY - 22, 13, '#D49E6A', '#966A40', '#D49B4E', true);
        drawPainterlyBlock(ctx, cx + 32, baseY - 2, 22, 12, 20, archSet, 0);
        drawStyleDoorway(ctx, cx - 6, baseY + 8, 15, 19, archSet, 0);
      } else {
        drawPainterlyBlock(ctx, cx - 18, baseY - 12, 42, 22, 28, archSet, 0, {fCol, windows: true});
        drawStyleRoof(ctx, cx - 18, baseY - 40, 44, 24, 26, archSet, 0, {fCol});
        drawPainterlyBlock(ctx, cx + 34, baseY - 4, 25, 13, 20, archSet, 0);
        drawStyleRoof(ctx, cx + 34, baseY - 24, 27, 15, 17, archSet, 0, {useAltRoof: true});
        drawStyleDoorway(ctx, cx - 10, baseY + 6, 15, 19, archSet, 0);
      }
      drawBarrelAndCrateCluster(ctx, cx + 18, baseY + 22);
      return;
    }

    if (archSet === 'mesoamerican') {
      // Stepped pale-limestone civic plaza pavilion with central grand stairs & summit sanctuary
      const topY = drawSteppedPyramidBase(ctx, cx, baseY - 4, 62, 32, era >= 3 ? 3 : 2, era >= 3 ? 16 : 15, era, fCol);
      drawPainterlyBlock(ctx, cx, topY + 2, 36, 19, era >= 3 ? 28 : 22, archSet, era, {
        fCol,
        windows: true,
        archedColonnade: era >= 3,
      });
      drawStyleRoof(ctx, cx, topY - (era >= 3 ? 26 : 20), 38, 20, 22, archSet, era, {
        hasSpire: true,
        fCol,
      });
      // Flanking terrace annex wings
      drawPainterlyBlock(ctx, cx - 44, baseY + 4, 18, 10, 22, archSet, era, {fCol});
      drawStyleRoof(ctx, cx - 44, baseY - 18, 19, 11, 14, archSet, era, {useAltRoof: true});
      drawPainterlyBlock(ctx, cx + 44, baseY + 4, 18, 10, 22, archSet, era, {fCol});
      drawStyleRoof(ctx, cx + 44, baseY - 18, 19, 11, 14, archSet, era, {useAltRoof: true});
      drawStyleDoorway(ctx, cx, topY + 12, 16, 18, archSet, era);
      return;
    }

    if (archSet === 'east_asian') {
      // Sweeping upturned-eave tiered civic courtyard hall + vermilion colonnade + curved gate
      drawPainterlyBlock(ctx, cx, baseY - 8, 56, 29, era >= 3 ? 36 : 30, archSet, era, {
        fCol,
        windows: true,
        archedColonnade: era >= 2,
      });
      drawStyleRoof(ctx, cx, baseY - (era >= 3 ? 44 : 38), 58, 30, 24, archSet, era, {fCol});
      // Second sweeping pagoda tier
      drawPainterlyBlock(ctx, cx, baseY - (era >= 3 ? 52 : 44), 34, 18, era >= 3 ? 26 : 20, archSet, era, {
        fCol,
        windows: true,
      });
      drawStyleRoof(ctx, cx, baseY - (era >= 3 ? 78 : 64), 38, 20, 24, archSet, era, {
        useAltRoof: era >= 2,
        hasSpire: true,
        fCol,
      });
      // Flanking courtyard pavilion wings
      drawPainterlyBlock(ctx, cx - 46, baseY + 2, 18, 10, 22, archSet, era);
      drawStyleRoof(ctx, cx - 46, baseY - 20, 20, 11, 16, archSet, era, {fCol});
      drawPainterlyBlock(ctx, cx + 46, baseY + 2, 18, 10, 22, archSet, era);
      drawStyleRoof(ctx, cx + 46, baseY - 20, 20, 11, 16, archSet, era, {fCol});
      drawStyleDoorway(ctx, cx, baseY + 20, 20, 24, archSet, era);
      return;
    }

    if (archSet === 'south_asian') {
      // Red-sandstone & cream-marble Chhatri civic court with sculpted central Shikhara & cusped arches
      drawPainterlyBlock(ctx, cx, baseY - 8, 58, 30, era >= 3 ? 38 : 32, archSet, era, {
        crenellated: true,
        archedColonnade: true,
        fCol,
        windows: true,
      });
      // Central raised palace hall with Shikhara / Lotus dome crown
      drawPainterlyBlock(ctx, cx, baseY - (era >= 3 ? 46 : 40), 36, 19, 24, archSet, era, {
        archedColonnade: true,
        fCol,
      });
      drawStyleRoof(ctx, cx, baseY - (era >= 3 ? 70 : 64), 38, 20, 28, archSet, era, {
        hasSpire: era >= 2,
        hasDome: era === 1,
        fCol,
      });
      // Twin domed corner Chhatri towers
      drawStyleTurret(ctx, cx - 48, baseY - 2, 16, era >= 3 ? 52 : 44, archSet, era, fCol, true);
      drawStyleTurret(ctx, cx + 48, baseY - 2, 16, era >= 3 ? 52 : 44, archSet, era, fCol, true);
      drawStyleDoorway(ctx, cx, baseY + 21, 20, 24, archSet, era);
      drawBarrelAndCrateCluster(ctx, cx - 28, baseY + 24);
      return;
    }

    if (archSet === 'mediterranean') {
      // Sunstone domed palace court with turquoise/gilded dome, slender lantern spires & courtyard palm
      drawPainterlyBlock(ctx, cx, baseY - 8, 56, 29, era >= 3 ? 38 : 32, archSet, era, {
        crenellated: era >= 2,
        archedColonnade: true,
        fCol,
        windows: true,
      });
      drawPainterlyBlock(ctx, cx, baseY - (era >= 3 ? 46 : 40), 36, 19, 22, archSet, era, {fCol});
      drawStyleRoof(ctx, cx, baseY - (era >= 3 ? 68 : 62), 36, 19, 24, archSet, era, {
        hasDome: true,
        fCol,
      });
      drawStyleTurret(ctx, cx - 48, baseY - 2, 14, era >= 3 ? 56 : 46, archSet, era, fCol, true);
      drawStyleTurret(ctx, cx + 48, baseY - 2, 14, era >= 3 ? 56 : 46, archSet, era, fCol, true);
      drawStyleDoorway(ctx, cx, baseY + 20, 20, 24, archSet, era);
      drawClothAwning(ctx, cx - 26, baseY + 18, 24, 8, fCol, pal.trim);
      drawCourtyardPalm(ctx, cx + 42, baseY + 16, 0.9);
      return;
    }

    // Western European Keep Hall (Era 1 -> Era 2 -> Era 3)
    if (era === 1) {
      drawPainterlyBlock(ctx, cx - 10, baseY - 12, 48, 25, 34, archSet, 1, {fCol, windows: true});
      drawStyleRoof(ctx, cx - 10, baseY - 46, 50, 27, 28, archSet, 1, {fCol, hasDormer: true});
      drawPainterlyBlock(ctx, cx + 36, baseY - 2, 26, 14, 24, archSet, 1, {windows: true});
      drawStyleRoof(ctx, cx + 36, baseY - 26, 28, 16, 20, archSet, 1, {useAltRoof: true});
      drawStyleTurret(ctx, cx - 44, baseY - 6, 16, 42, archSet, 1, fCol, true);
      drawStyleDoorway(ctx, cx - 2, baseY + 12, 16, 20, archSet, 1);
      drawBarrelAndCrateCluster(ctx, cx + 22, baseY + 20);
    } else {
      drawPainterlyBlock(ctx, cx, baseY - 6, era >= 3 ? 62 : 56, era >= 3 ? 32 : 29, era >= 3 ? 42 : 36, archSet, era, {
        crenellated: true,
        archedColonnade: era >= 3,
        buttresses: true,
        fCol,
        windows: true,
      });
      drawPainterlyBlock(ctx, cx, baseY - (era >= 3 ? 48 : 42), 40, 21, era >= 3 ? 28 : 24, archSet, era, {
        crenellated: era >= 3,
        archedColonnade: era >= 3,
        fCol,
        windows: true,
      });
      drawStyleRoof(ctx, cx, baseY - (era >= 3 ? 76 : 66), 42, 22, 30, archSet, era, {
        hasDome: era >= 3,
        hasDormer: era === 2,
        hasSpire: era >= 3,
        fCol,
      });
      drawStyleTurret(ctx, cx - 50, baseY - 2, 16, era >= 3 ? 62 : 52, archSet, era, fCol, true);
      drawStyleTurret(ctx, cx + 50, baseY - 2, 16, era >= 3 ? 62 : 52, archSet, era, fCol, true);
      drawStyleDoorway(ctx, cx, baseY + 22, 21, 25, archSet, era);
    }
    return;
  }

  // ==========================================================================
  // 2. HIGHLAND CITADEL (4×4) — Towering Unmistakable Regional Fortress!
  // ==========================================================================
  if (type === 'citadel') {
    const cEra = Math.max(2, era) as EraIndex;
    drawCourtyardApron(ctx, cx, baseY, 4, archSet, cEra, fCol);

    if (archSet === 'mesoamerican') {
      // Monumental 4-Tier Stepped Pale-Limestone Pyramid Fortress with Twin Summit Sanctuaries!
      const summitY = drawSteppedPyramidBase(ctx, cx, baseY - 2, 72, 37, cEra >= 3 ? 4 : 3, cEra >= 3 ? 18 : 20, cEra, fCol);
      // Twin carved summit sanctuaries flanking central sacrificial altar/brazier
      drawPainterlyBlock(ctx, cx - 16, summitY + 2, 16, 9, 22, archSet, cEra, {fCol});
      drawStyleRoof(ctx, cx - 16, summitY - 20, 17, 10, 18, archSet, cEra, {hasSpire: true, fCol});
      drawPainterlyBlock(ctx, cx + 16, summitY + 2, 16, 9, 22, archSet, cEra, {fCol});
      drawStyleRoof(ctx, cx + 16, summitY - 20, 17, 10, 18, archSet, cEra, {hasSpire: true, useAltRoof: true, fCol});
      drawStyleDoorway(ctx, cx - 16, summitY + 6, 8, 12, archSet, cEra);
      drawStyleDoorway(ctx, cx + 16, summitY + 6, 8, 12, archSet, cEra);
      return;
    }

    if (archSet === 'east_asian') {
      // Towering Multi-Tiered Stone-Base Pagoda Citadel (Tenshu silhouette)!
      // Flared cyclopean stone fortress base plinth
      drawPainterlyBlock(ctx, cx, baseY - 2, 68, 35, 34, archSet, cEra, {
        customSun: pal.plinthLit,
        customLit: pal.plinthLit,
        customShade: pal.plinthShade,
        fCol,
      });
      // Tier 1 main fortress hall + sweeping upturned jade/charcoal eave
      drawPainterlyBlock(ctx, cx, baseY - 36, 54, 28, 24, archSet, cEra, {fCol, windows: true});
      drawStyleRoof(ctx, cx, baseY - 60, 58, 30, 22, archSet, cEra, {fCol});
      // Tier 2 pagoda keep + sweeping upturned eave
      drawPainterlyBlock(ctx, cx, baseY - 68, 38, 20, 22, archSet, cEra, {fCol, windows: true});
      drawStyleRoof(ctx, cx, baseY - 90, 42, 22, 20, archSet, cEra, {useAltRoof: true, fCol});
      // Tier 3 soaring summit tenshu watch hall + golden ridge crest
      drawPainterlyBlock(ctx, cx, baseY - 96, 24, 13, 18, archSet, cEra, {fCol, windows: true});
      drawStyleRoof(ctx, cx, baseY - 114, 28, 15, 22, archSet, cEra, {hasSpire: true, fCol});
      drawStyleDoorway(ctx, cx, baseY + 26, 20, 24, archSet, cEra);
      return;
    }

    if (archSet === 'south_asian') {
      // Grand Red-Sandstone Palace Fortress with Chhatri Corner Domes & Sculpted Grand Gate!
      drawPainterlyBlock(ctx, cx, baseY - 4, 68, 35, cEra >= 3 ? 46 : 40, archSet, cEra, {
        crenellated: true,
        archedColonnade: true,
        fCol,
        windows: true,
      });
      // Grand stepped Shikhara / Gopuram central citadel keep
      drawPainterlyBlock(ctx, cx, baseY - 44, 40, 21, 28, archSet, cEra, {
        archedColonnade: true,
        fCol,
      });
      drawShikharaSpire(ctx, cx, baseY - 72, 34, 18, cEra >= 3 ? 52 : 42, pal, cEra);
      // 4 Commanding Corner Chhatri Fortress Towers
      drawStyleTurret(ctx, cx - 58, baseY - 4, 16, cEra >= 3 ? 62 : 52, archSet, cEra, fCol, true);
      drawStyleTurret(ctx, cx + 58, baseY - 4, 16, cEra >= 3 ? 62 : 52, archSet, cEra, fCol, true);
      drawStyleTurret(ctx, cx, baseY - 38, 15, cEra >= 3 ? 66 : 56, archSet, cEra, fCol, true);
      drawStyleDoorway(ctx, cx, baseY + 28, 22, 28, archSet, cEra);
      return;
    }

    if (archSet === 'mediterranean') {
      // Multi-Domed Sunstone Sandstone Citadel with High Crenellated Walls & Slender Lantern Spires!
      drawPainterlyBlock(ctx, cx, baseY - 4, 68, 35, cEra >= 3 ? 46 : 40, archSet, cEra, {
        crenellated: true,
        archedColonnade: true,
        fCol,
        windows: true,
      });
      // Central domed palace inner keep
      drawPainterlyBlock(ctx, cx, baseY - 44, 42, 22, 30, archSet, cEra, {
        crenellated: true,
        fCol,
        windows: true,
      });
      drawBulbousDome(ctx, cx, baseY - 74, 28, pal.domeLit, pal.domeShade, pal.trim, true);
      // Flanking terracotta / turquoise secondary domes
      drawBulbousDome(ctx, cx - 32, baseY - 52, 13, pal.roofLit, pal.roofShade, pal.trim, true);
      drawBulbousDome(ctx, cx + 32, baseY - 52, 13, pal.roofLit, pal.roofShade, pal.trim, true);
      // Tall corner lantern spires
      drawStyleTurret(ctx, cx - 58, baseY - 4, 14, cEra >= 3 ? 72 : 62, archSet, cEra, fCol, true);
      drawStyleTurret(ctx, cx + 58, baseY - 4, 14, cEra >= 3 ? 72 : 62, archSet, cEra, fCol, true);
      drawStyleDoorway(ctx, cx, baseY + 28, 22, 28, archSet, cEra);
      return;
    }

    // Western European Square Curtain-Wall Fortress with 4 Corner Crenellated Towers & Central Keep!
    drawPainterlyBlock(ctx, cx, baseY - 4, 68, 35, cEra >= 3 ? 48 : 42, archSet, cEra, {
      crenellated: true,
      archedColonnade: cEra >= 3,
      buttresses: true,
      fCol,
      windows: true,
    });
    drawPainterlyBlock(ctx, cx, baseY - 44, 42, 22, cEra >= 3 ? 42 : 34, archSet, cEra, {
      crenellated: true,
      buttresses: true,
      fCol,
      windows: true,
    });
    drawStyleRoof(ctx, cx, baseY - (cEra >= 3 ? 86 : 78), 44, 23, 30, archSet, cEra, {
      useAltRoof: cEra >= 3,
      hasSpire: cEra >= 3,
      hasDormer: true,
      fCol,
    });
    drawStyleTurret(ctx, cx - 58, baseY - 4, 17, cEra >= 3 ? 68 : 56, archSet, cEra, fCol, true);
    drawStyleTurret(ctx, cx + 58, baseY - 4, 17, cEra >= 3 ? 68 : 56, archSet, cEra, fCol, true);
    drawStyleTurret(ctx, cx, baseY - 36, 16, cEra >= 3 ? 72 : 60, archSet, cEra, fCol, true);
    drawStyleDoorway(ctx, cx, baseY + 28, 22, 28, archSet, cEra);
    ctx.fillStyle = '#0F172A';
    for (const ox of [-36, -18, 18, 36]) {
      ctx.fillRect(cx + ox - 1.5, baseY - 26, 3, 11);
    }
    return;
  }

  // ==========================================================================
  // 3. HIGHLAND COTTAGE (2×2) — 3 DISTINCT DETERMINISTIC VARIATIONS PER ARCH SET!
  // ==========================================================================
  if (type === 'cottage') {
    drawCourtyardApron(ctx, cx, baseY, 2, archSet, era, fCol);
    const v = ((variant % 3) + 3) % 3;
    const baseH = era === 0 ? 18 : era === 1 ? 23 : era === 2 ? 27 : 32;

    if (v === 0) {
      // Variant 0: Classic manor cottage with side barrel/crate cluster & dormer/chimney
      const w = era >= 2 ? 31 : 28;
      drawPainterlyBlock(ctx, cx, baseY - 2, w, w * 0.52, baseH, archSet, era, {
        archedColonnade: era >= 3,
        fCol: era >= 2 ? fCol : undefined,
        windows: true,
      });
      drawStyleRoof(ctx, cx, baseY - 2 - baseH, w * 1.04, w * 0.54, era >= 3 ? 23 : 19, archSet, era, {
        useAltRoof: era === 3,
        hasDormer: true,
        hasSpire: era >= 3,
        fCol,
      });
      drawStyleDoorway(ctx, cx + 10, baseY + 8, 9, 13, archSet, era);
      drawBarrelAndCrateCluster(ctx, cx - 22, baseY + 12);
      if (era >= 2 && archSet === 'western') {
        drawPainterlyBlock(ctx, cx - 14, baseY - 12 - baseH, 5.5, 3, 13, archSet, era);
      }
    } else if (v === 1) {
      // Variant 1: L-shaped dual-wing cottage with colorful porch cloth awning & garden prop
      drawPainterlyBlock(ctx, cx - 7, baseY - 6, 26, 14, baseH + 3, archSet, era, {
        fCol: era >= 1 ? fCol : undefined,
        windows: true,
      });
      drawStyleRoof(ctx, cx - 7, baseY - 9 - baseH, 28, 15, 20, archSet, era, {
        useAltRoof: true,
        hasSpire: era >= 3,
        fCol,
      });
      // Lower cozy side annex
      drawPainterlyBlock(ctx, cx + 16, baseY + 1, 17, 9, baseH * 0.68, archSet, era, {windows: true});
      drawStyleRoof(ctx, cx + 16, baseY + 1 - baseH * 0.68, 19, 10, 14, archSet, era, {fCol});
      drawStyleDoorway(ctx, cx - 12, baseY + 6, 9, 13, archSet, era);
      drawClothAwning(ctx, cx + 16, baseY + 6, 18, 6.5, fCol, pal.trim);
      if (archSet === 'mediterranean') drawCourtyardPalm(ctx, cx - 26, baseY + 6, 0.68);
    } else {
      // Variant 2: Tall narrow townhouse / two-story courtyard dwelling with hay bales & balcony
      drawPainterlyBlock(ctx, cx + 4, baseY - 3, 25, 13, baseH + 8, archSet, era, {
        archedColonnade: era >= 2,
        fCol,
        windows: true,
      });
      drawStyleRoof(ctx, cx + 4, baseY - 11 - baseH, 27, 14, 22, archSet, era, {
        hasDome: archSet === 'mediterranean' && era >= 2,
        hasDormer: true,
        hasSpire: era >= 3,
        fCol,
      });
      drawStyleDoorway(ctx, cx + 12, baseY + 6, 9, 13, archSet, era);
      drawGoldenHayBales(ctx, cx - 18, baseY + 10);
      if (archSet === 'western' && era >= 1) {
        drawPainterlyBlock(ctx, cx + 16, baseY - 14 - baseH, 5, 2.8, 12, archSet, era);
      }
    }
    return;
  }

  // ==========================================================================
  // 4. HIGHLAND GRANARY (2×2) — Tall Conical/Tiered Tower Mill (Sails Live on Top!)
  // ==========================================================================
  if (type === 'granary') {
    drawCourtyardApron(ctx, cx, baseY, 2, archSet, era, fCol);
    const baseR = 24;
    const h = era === 0 ? 34 : era === 1 ? 40 : era === 2 ? 46 : 52;
    drawPainterlyBlock(ctx, cx, baseY - 2, baseR, baseR * 0.52, h * 0.54, archSet, era, {
      fCol,
      windows: true,
    });
    drawPainterlyBlock(ctx, cx, baseY - 2 - h * 0.52, baseR * 0.78, baseR * 0.42, h * 0.48, archSet, era, {
      crenellated: era >= 3 && archSet === 'western',
    });
    drawStyleRoof(ctx, cx, baseY - 2 - h, baseR * 0.88, baseR * 0.46, 20, archSet, era, {
      useAltRoof: era === 2,
      hasSpire: era >= 3,
      fCol,
    });
    drawStyleDoorway(ctx, cx + 10, baseY + 8, 9, 13, archSet, era);
    // Plump stacked grain sacks & golden hay bales beside granary door
    ctx.fillStyle = '#C9A86C';
    ctx.beginPath();
    ctx.ellipse(cx - 15, baseY + 9, 6.2, 4.0, 0, 0, TWO_PI);
    ctx.ellipse(cx - 8, baseY + 12, 5.5, 3.6, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#E6CA8E';
    ctx.beginPath();
    ctx.ellipse(cx - 15, baseY + 7.8, 3.8, 1.8, 0, 0, TWO_PI);
    ctx.fill();
    drawGoldenHayBales(ctx, cx + 22, baseY + 10);
    return;
  }

  // ==========================================================================
  // 5. TIMBER SAWMILL (2×2) — Cut Log Piles, Sawbuck & Style-Matched Shed
  // ==========================================================================
  if (type === 'sawmill') {
    drawCourtyardApron(ctx, cx, baseY, 2, archSet, era, fCol);
    const h = era === 0 ? 20 : era === 1 ? 24 : era === 2 ? 28 : 32;
    drawPainterlyBlock(ctx, cx - 4, baseY - 4, 29, 15, h, archSet, era, {fCol, windows: true});
    drawStyleRoof(ctx, cx - 4, baseY - 4 - h, 31, 17, 18, archSet, era, {
      useAltRoof: era >= 2,
      hasSpire: era >= 3,
      fCol,
    });
    drawStyleDoorway(ctx, cx - 12, baseY + 6, 11, 14, archSet, era);
    // Stacked cut timber logs with pale sawn end-grain
    const sx = cx + 22;
    const sy = baseY + 5;
    for (const [lx, ly] of [[-7, 0], [0, 0], [7, 0], [-3.5, -4.2], [3.5, -4.2], [0, -8.4]]) {
      ctx.fillStyle = '#7C4D27';
      ctx.fillRect(sx + lx - 10, sy + ly - 2.3, 12, 4.6);
      ctx.fillStyle = '#DFC08E';
      ctx.beginPath();
      ctx.ellipse(sx + lx + 2, sy + ly, 2.2, 2.3, 0, 0, TWO_PI);
      ctx.fill();
    }
    // A-frame sawbuck & steel crosscut saw
    const fx = cx - 24;
    const fy = baseY + 6;
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(fx - 8, fy + 2);
    ctx.lineTo(fx, fy - 14);
    ctx.lineTo(fx + 8, fy + 2);
    ctx.stroke();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy - 6);
    ctx.lineTo(fx + 7, fy - 8);
    ctx.stroke();
    return;
  }

  // ==========================================================================
  // 6. STONE ORE DEPOT (2×2) — Minehead Frame, Chute & Ore Cart with Gold/Stone
  // ==========================================================================
  if (type === 'oreDepot') {
    drawCourtyardApron(ctx, cx, baseY, 2, archSet, era, fCol);
    const h = era === 0 ? 22 : era === 1 ? 26 : era === 2 ? 30 : 34;
    drawPainterlyBlock(ctx, cx + 2, baseY - 4, 28, 15, h, archSet, era, {
      crenellated: era >= 2 && archSet === 'western',
      fCol,
    });
    drawStyleRoof(ctx, cx + 2, baseY - 4 - h, 30, 16, 18, archSet, era, {
      useAltRoof: true,
      hasSpire: era >= 3,
      fCol,
    });
    drawStyleDoorway(ctx, cx + 10, baseY + 5, 10, 14, archSet, era);
    // Minehead hoist gantry + stone chute
    const gx = cx - 24;
    const gy = baseY + 5;
    ctx.strokeStyle = era >= 2 ? '#64748B' : '#5C3A21';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(gx - 8, gy + 2);
    ctx.lineTo(gx - 3, gy - 23);
    ctx.lineTo(gx + 8, gy + 2);
    ctx.moveTo(gx - 10, gy - 21);
    ctx.lineTo(gx + 6, gy - 21);
    ctx.stroke();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(gx - 2, gy - 16, 3.6, 0, TWO_PI);
    ctx.stroke();
    // Wheeled ore cart brimming with limestone & glinting gold ore
    const ox = cx + 22;
    const oy = baseY + 8;
    ctx.fillStyle = '#6B4423';
    ctx.beginPath();
    ctx.moveTo(ox - 11, oy - 10);
    ctx.lineTo(ox + 11, oy - 10);
    ctx.lineTo(ox + 8, oy - 2);
    ctx.lineTo(ox - 8, oy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(ox - 3, oy - 11, 4.2, 0, TWO_PI);
    ctx.arc(ox + 4, oy - 10.5, 3.8, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(ox, oy - 13, 3.0, 0, TWO_PI);
    ctx.arc(ox + 5, oy - 12, 2.0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(ox - 5, oy, 3.2, 0, TWO_PI);
    ctx.arc(ox + 5, oy, 3.2, 0, TWO_PI);
    ctx.fill();
    return;
  }

  // ==========================================================================
  // 7. TIMBER WHARF (2×2) — Planked Pier, Pilings, Architecture Boathouse, Crane & Moored Rowboat
  // ==========================================================================
  if (type === 'timberWharf') {
    const deckLit = era >= 3 ? pal.wallLit : era >= 2 ? pal.plinthLit : '#8C5E35';
    const deckShade = era >= 3 ? pal.wallShade : era >= 2 ? pal.plinthShade : '#5E3D21';
    // Oak harbor pilings driven into coastal water
    ctx.fillStyle = '#3B2311';
    for (const [px, py] of [[-38, 4], [-18, 14], [4, 22], [24, 14], [38, 4]]) {
      ctx.fillRect(cx + px - 2.6, baseY + py - 4, 5.2, 15);
    }
    drawPainterlyBlock(ctx, cx, baseY + 2, 48, 24, 8, archSet, era, {
      customSun: deckLit,
      customLit: deckLit,
      customShade: deckShade,
      customTop: era >= 2 ? pal.wallTop : '#A87648',
    });
    // Architecture-matched boathouse on rear half of pier
    const bh = era >= 2 ? 26 : 20;
    drawPainterlyBlock(ctx, cx - 10, baseY - 8, 26, 14, bh, archSet, era, {fCol, windows: true});
    drawStyleRoof(ctx, cx - 10, baseY - 8 - bh, 28, 16, 18, archSet, era, {
      useAltRoof: era >= 2,
      hasSpire: era >= 3,
      fCol,
    });
    // Cargo hoist crane & stacked crates
    ctx.strokeStyle = era >= 3 ? pal.trim : '#5C3A21';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 16, baseY - 2);
    ctx.lineTo(cx + 16, baseY - 36);
    ctx.lineTo(cx + 42, baseY - 26);
    ctx.stroke();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + 40, baseY - 26);
    ctx.lineTo(cx + 40, baseY - 8);
    ctx.stroke();
    drawBarrelAndCrateCluster(ctx, cx + 4, baseY + 6);
    drawMooredRowboat(ctx, cx + 32, baseY + 14, fCol);
    return;
  }

  // ==========================================================================
  // 8. GARRISON HALL (3×3) — Weapon Racks, Training Dummy/Shields & Distinct 5-Style Form
  // ==========================================================================
  if (type === 'garrisonHall') {
    drawCourtyardApron(ctx, cx, baseY, 3, archSet, era, fCol);
    const h = era === 0 ? 23 : era === 1 ? 30 : era === 2 ? 38 : 48;
    if (archSet === 'mesoamerican' && era >= 1) {
      const platY = drawSteppedPyramidBase(ctx, cx, baseY - 2, 48, 25, era >= 3 ? 2 : 1, 13, era, fCol);
      drawPainterlyBlock(ctx, cx, platY + 2, 34, 18, h - 8, archSet, era, {fCol, windows: true});
      drawStyleRoof(ctx, cx, platY + 2 - (h - 8), 36, 19, 22, archSet, era, {hasSpire: true, fCol});
    } else {
      drawPainterlyBlock(ctx, cx, baseY - 6, 44, 23, h, archSet, era, {
        crenellated: era >= 2 && archSet !== 'east_asian',
        archedColonnade: era >= 2,
        buttresses: archSet === 'western' && era >= 2,
        fCol,
        windows: true,
      });
      drawStyleRoof(ctx, cx, baseY - 6 - h, 44, 23, era >= 3 ? 28 : 24, archSet, era, {
        hasSpire: era >= 2,
        hasDormer: era >= 1,
        fCol,
      });
      if (archSet === 'east_asian' && era >= 2) {
        drawPainterlyBlock(ctx, cx, baseY - 14 - h, 24, 13, 16, archSet, era, {fCol});
        drawStyleRoof(ctx, cx, baseY - 30 - h, 27, 14, 18, archSet, era, {useAltRoof: true, hasSpire: era >= 3, fCol});
      }
      if (era >= 2) {
        drawStyleTurret(ctx, cx - 36, baseY - 2, 13, h + 14, archSet, era, fCol, true);
        if (era >= 3) {
          drawStyleTurret(ctx, cx + 36, baseY - 2, 13, h + 14, archSet, era, fCol, true);
        }
      }
    }
    drawStyleDoorway(ctx, cx + 10, baseY + 12, 15, 19, archSet, era);
    // Courtyard weapon rack & training dummy with faction shield
    const rx = cx - 30;
    const ry = baseY + 11;
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(rx - 12, ry);
    ctx.lineTo(rx - 12, ry - 14);
    ctx.lineTo(rx + 12, ry - 14);
    ctx.lineTo(rx + 12, ry);
    ctx.stroke();
    ctx.strokeStyle = era >= 3 ? '#FDE047' : '#E2E8F0';
    ctx.lineWidth = 1.6;
    for (const ox of [-7, -2, 3, 8]) {
      ctx.beginPath();
      ctx.moveTo(rx + ox, ry - 1);
      ctx.lineTo(rx + ox, ry - 21);
      ctx.stroke();
    }
    // Practice shield post on right side of courtyard
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx + 30, baseY + 14);
    ctx.lineTo(cx + 30, baseY - 2);
    ctx.stroke();
    ctx.fillStyle = fCol.primary;
    ctx.beginPath();
    ctx.arc(cx + 30, baseY + 3, 5.2, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.0;
    ctx.stroke();
    return;
  }

  // ==========================================================================
  // 9. FLETCHER YARD (3×3) — Covered Firing Gallery & Painted Concentric Bullseye Targets
  // ==========================================================================
  if (type === 'fletcherYard') {
    drawCourtyardApron(ctx, cx, baseY, 3, archSet, era, fCol);
    const h = era <= 1 ? 26 : era === 2 ? 34 : 44;
    if (archSet === 'mesoamerican' && era >= 1) {
      const platY = drawSteppedPyramidBase(ctx, cx - 4, baseY - 4, 46, 24, 1, 12, era, fCol);
      drawPainterlyBlock(ctx, cx - 4, platY + 2, 32, 17, h - 8, archSet, era, {fCol, windows: true});
      drawStyleRoof(ctx, cx - 4, platY + 2 - (h - 8), 34, 18, 20, archSet, era, {useAltRoof: true, hasSpire: true, fCol});
    } else {
      drawPainterlyBlock(ctx, cx - 4, baseY - 10, 42, 22, h, archSet, era, {
        crenellated: era >= 2 && archSet === 'western',
        archedColonnade: era >= 2,
        fCol,
        windows: true,
      });
      drawStyleRoof(ctx, cx - 4, baseY - 10 - h, 44, 23, era >= 3 ? 26 : 22, archSet, era, {
        useAltRoof: era >= 2,
        hasSpire: era >= 3,
        fCol,
      });
      if (archSet === 'mediterranean') drawCourtyardPalm(ctx, cx - 40, baseY + 4, 0.72);
    }
    drawStyleDoorway(ctx, cx - 12, baseY + 8, 12, 16, archSet, era);
    // Covered range awning beside gallery
    drawClothAwning(ctx, cx + 16, baseY + 4, 24, 7, fCol, pal.trim);
    // Twin crisp concentric painted bullseye straw archery targets!
    for (const tg of [{x: cx - 28, y: baseY + 15}, {x: cx + 28, y: baseY + 13}]) {
      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(tg.x - 6, tg.y + 4);
      ctx.lineTo(tg.x, tg.y - 16);
      ctx.lineTo(tg.x + 6, tg.y + 4);
      ctx.stroke();
      ctx.fillStyle = '#E7D5A5';
      ctx.beginPath();
      ctx.ellipse(tg.x, tg.y - 9, 8.2, 9.4, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(tg.x, tg.y - 9, 6.4, 7.4, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.ellipse(tg.x, tg.y - 9, 4.3, 5.0, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(tg.x, tg.y - 9, 2.0, 2.4, 0, 0, TWO_PI);
      ctx.fill();
    }
    return;
  }

  // ==========================================================================
  // 10. CAVALRY PADDOCK (3×3) — Sloped Regional Barn, Fenced Corral, Water Trough & Hay Bales
  // ==========================================================================
  if (type === 'paddock') {
    drawCourtyardApron(ctx, cx, baseY, 3, archSet, era, fCol);
    const h = era <= 1 ? 26 : era === 2 ? 34 : 44;
    if (archSet === 'mesoamerican' && era >= 1) {
      const platY = drawSteppedPyramidBase(ctx, cx - 8, baseY - 6, 44, 23, 1, 11, era, fCol);
      drawPainterlyBlock(ctx, cx - 8, platY + 2, 32, 17, h - 8, archSet, era, {fCol, windows: true});
      drawStyleRoof(ctx, cx - 8, platY + 2 - (h - 8), 34, 18, 20, archSet, era, {hasSpire: true, fCol});
    } else {
      drawPainterlyBlock(ctx, cx - 8, baseY - 12, 40, 21, h, archSet, era, {
        archedColonnade: era >= 2,
        fCol,
        windows: true,
      });
      drawStyleRoof(ctx, cx - 8, baseY - 12 - h, 42, 22, era >= 3 ? 28 : 24, archSet, era, {
        hasSpire: era >= 3,
        hasDormer: true,
        fCol,
      });
      if (archSet === 'mediterranean') drawCourtyardPalm(ctx, cx + 38, baseY + 2, 0.72);
    }
    drawStyleDoorway(ctx, cx + 6, baseY + 5, 16, 18, archSet, era);
    // Wooden horse water trough filled with clear blue water + golden hay bales
    ctx.fillStyle = '#6B4423';
    ctx.fillRect(cx - 26, baseY + 8, 16, 6);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(cx - 24.5, baseY + 9, 13, 2.6);
    drawGoldenHayBales(ctx, cx + 26, baseY + 10);

    // Split-rail fenced horse corral along the front corner
    const pLeft = {x: cx - 44, y: baseY + 8};
    const pMid = {x: cx, y: baseY + 30};
    const pRight = {x: cx + 44, y: baseY + 8};
    ctx.strokeStyle = era >= 3 ? '#B48A3E' : '#7C4D27';
    ctx.lineWidth = 2.1;
    for (const yOff of [-4, -10]) {
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y + yOff);
      ctx.lineTo(pMid.x, pMid.y + yOff);
      ctx.lineTo(pRight.x, pRight.y + yOff);
      ctx.stroke();
    }
    ctx.strokeStyle = era >= 2 ? '#64748B' : '#4A2C14';
    ctx.lineWidth = 2.6;
    for (let i = 0; i <= 4; i++) {
      const f = i / 4;
      const lx = pLeft.x + (pMid.x - pLeft.x) * f;
      const ly = pLeft.y + (pMid.y - pLeft.y) * f;
      const rxp = pMid.x + (pRight.x - pMid.x) * f;
      const ryp = pMid.y + (pRight.y - pMid.y) * f;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 1);
      ctx.lineTo(lx, ly - 13);
      ctx.moveTo(rxp, ryp + 1);
      ctx.lineTo(rxp, ryp - 13);
      ctx.stroke();
    }
    return;
  }

  // ==========================================================================
  // 11. ARMORER FORGEWORKS (3×3) — Heavy Chimney, Furnace Hearth, Iron Anvil & Quench Barrel
  // ==========================================================================
  if (type === 'forgeworks') {
    drawCourtyardApron(ctx, cx, baseY, 3, archSet, era, fCol);
    const h = era <= 1 ? 28 : era === 2 ? 34 : 38;
    drawPainterlyBlock(ctx, cx - 6, baseY - 6, 40, 21, h, archSet, era, {
      crenellated: era >= 2 && archSet === 'western',
      fCol,
    });
    drawStyleRoof(ctx, cx - 6, baseY - 6 - h, 42, 22, 20, archSet, era, {
      useAltRoof: true,
      hasSpire: era >= 3,
      fCol,
    });
    // Heavy stone chimney stack (live rising smoke drawn on top!)
    drawPainterlyBlock(ctx, cx + 22, baseY - 12, 11, 6, h + 26, archSet, Math.max(2, era) as EraIndex, {
      crenellated: era >= 3,
    });
    // Dark arched furnace hearth opening (live glowing embers drawn on top!)
    drawStyleDoorway(ctx, cx - 10, baseY + 12, 16, 17, archSet, era);
    // Heavy forged iron anvil + water quench barrel
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(cx + 8, baseY + 18);
    ctx.lineTo(cx + 22, baseY + 18);
    ctx.lineTo(cx + 25, baseY + 14);
    ctx.lineTo(cx + 6, baseY + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(cx + 7, baseY + 13.5, 16, 1.8);
    drawBarrelAndCrateCluster(ctx, cx - 34, baseY + 14);
    return;
  }

  // ==========================================================================
  // 12. HIGHLAND TRADE POST (3×3) — Vibrant Striped Merchant Stalls, Crates & Guild Facade
  // ==========================================================================
  if (type === 'tradePost') {
    drawCourtyardApron(ctx, cx, baseY, 3, archSet, era, fCol);
    const h = era <= 1 ? 28 : era === 2 ? 36 : 46;
    if (archSet === 'mesoamerican' && era >= 1) {
      const platY = drawSteppedPyramidBase(ctx, cx, baseY - 4, 46, 24, 1, 12, era, fCol);
      drawPainterlyBlock(ctx, cx, platY + 2, 34, 18, h - 8, archSet, era, {archedColonnade: true, fCol, windows: true});
      drawStyleRoof(ctx, cx, platY + 2 - (h - 8), 36, 19, 20, archSet, era, {hasSpire: true, fCol});
    } else {
      drawPainterlyBlock(ctx, cx, baseY - 10, 44, 23, h, archSet, era, {
        archedColonnade: era >= 2,
        fCol,
        windows: true,
      });
      drawStyleRoof(ctx, cx, baseY - 10 - h, 46, 24, era >= 3 ? 28 : 24, archSet, era, {
        hasDome: archSet === 'mediterranean' || (archSet === 'south_asian' && era >= 1) || era >= 3,
        hasSpire: era >= 3,
        fCol,
      });
      if (archSet === 'east_asian' && era >= 2) {
        drawPainterlyBlock(ctx, cx, baseY - 18 - h, 24, 13, 14, archSet, era, {fCol});
        drawStyleRoof(ctx, cx, baseY - 32 - h, 26, 14, 16, archSet, era, {useAltRoof: true, hasSpire: era >= 3, fCol});
      }
    }
    drawStyleDoorway(ctx, cx, baseY + 12, 14, 18, archSet, era);
    // Vibrant multi-colored striped merchant awnings + trade barrels & crates
    drawClothAwning(ctx, cx - 26, baseY + 12, 30, 9, fCol, pal.trim);
    drawClothAwning(ctx, cx + 26, baseY + 12, 30, 9, {
      ...fCol,
      primary: archSet === 'east_asian' ? '#C93424' : '#D97706',
    }, pal.trim);
    drawBarrelAndCrateCluster(ctx, cx - 10, baseY + 24);
    if (archSet === 'mediterranean') drawCourtyardPalm(ctx, cx + 44, baseY + 10, 0.78);
    return;
  }

  // ==========================================================================
  // 13. ARTIFICER YARD (3×3) — Timber Gantry Hoist Crane, Siege Carriage & Workshop Bay
  // ==========================================================================
  if (type === 'artificerYard') {
    drawCourtyardApron(ctx, cx, baseY, 3, archSet, era, fCol);
    const h = era >= 3 ? 38 : 32;
    drawPainterlyBlock(ctx, cx - 2, baseY - 8, 44, 23, h, archSet, era, {
      crenellated: archSet === 'western',
      fCol,
      windows: true,
    });
    drawStyleRoof(ctx, cx - 2, baseY - 8 - h, 44, 23, 20, archSet, era, {
      useAltRoof: true,
      hasSpire: era >= 3,
      fCol,
    });
    // Wide siege assembly bay doors
    drawStyleDoorway(ctx, cx + 10, baseY + 11, 20, 22, archSet, era);
    // Heavy timber gantry hoist crane + spare spoked siege wheel & carriage beams
    ctx.strokeStyle = '#6B4423';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - 34, baseY + 11);
    ctx.lineTo(cx - 34, baseY - 24);
    ctx.lineTo(cx - 14, baseY - 17);
    ctx.moveTo(cx - 34, baseY - 12);
    ctx.lineTo(cx - 22, baseY - 20);
    ctx.stroke();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - 16, baseY - 17);
    ctx.lineTo(cx - 16, baseY - 2);
    ctx.stroke();
    ctx.strokeStyle = '#855834';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(cx - 27, baseY + 13, 7.5, 0, TWO_PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 34, baseY + 13);
    ctx.lineTo(cx - 20, baseY + 13);
    ctx.moveTo(cx - 27, baseY + 6);
    ctx.lineTo(cx - 27, baseY + 20);
    ctx.stroke();
    return;
  }

  // ==========================================================================
  // 14. CITADEL LOREHALL (3×3) — Secular Architectural Landmark Per Dynasty!
  // ==========================================================================
  if (type === 'lorehall') {
    drawCourtyardApron(ctx, cx, baseY, 3, archSet, era, fCol);

    if (archSet === 'mesoamerican') {
      // Stepped pale-limestone astronomical observatory terrace with turquoise frieze & crest
      const topY = drawSteppedPyramidBase(ctx, cx, baseY - 2, 48, 25, 2, 14, era, fCol);
      drawPainterlyBlock(ctx, cx, topY + 2, 26, 14, 22, archSet, era, {fCol, windows: true});
      drawStyleRoof(ctx, cx, topY - 20, 28, 15, 22, archSet, era, {hasSpire: true, fCol});
      drawStyleDoorway(ctx, cx, topY + 10, 12, 16, archSet, era);
      return;
    }

    if (archSet === 'south_asian') {
      // Carved red-sandstone Shikhara scholars' sanctuary with lotus chhatris
      drawPainterlyBlock(ctx, cx, baseY - 6, 44, 23, era >= 3 ? 34 : 30, archSet, era, {
        archedColonnade: true,
        fCol,
      });
      drawShikharaSpire(ctx, cx, baseY - (era >= 3 ? 40 : 36), 30, 16, era >= 3 ? 52 : 44, pal, era);
      drawChhatriPavilion(ctx, cx - 32, baseY - 12, 0.72, pal);
      drawChhatriPavilion(ctx, cx + 32, baseY - 12, 0.72, pal);
      drawStyleDoorway(ctx, cx, baseY + 14, 15, 20, archSet, era);
      return;
    }

    if (archSet === 'east_asian') {
      // Tiered jade-roof pagoda scholars' hall with vermilion colonnade
      drawPainterlyBlock(ctx, cx, baseY - 6, 42, 22, 26, archSet, era, {
        archedColonnade: true,
        fCol,
        windows: true,
      });
      drawStyleRoof(ctx, cx, baseY - 32, 46, 24, 18, archSet, era, {useAltRoof: true, fCol});
      drawPainterlyBlock(ctx, cx, baseY - 40, 28, 15, 20, archSet, era, {fCol, windows: true});
      drawStyleRoof(ctx, cx, baseY - 60, 32, 17, 18, archSet, era, {useAltRoof: true, fCol});
      drawPainterlyBlock(ctx, cx, baseY - 66, 16, 9, 14, archSet, era, {fCol});
      drawStyleRoof(ctx, cx, baseY - 80, 20, 11, 18, archSet, era, {useAltRoof: true, hasSpire: true, fCol});
      drawStyleDoorway(ctx, cx, baseY + 14, 15, 20, archSet, era);
      return;
    }

    if (archSet === 'mediterranean') {
      // Turquoise-domed sunstone scholars' hall with flanking slender lantern spires
      drawPainterlyBlock(ctx, cx, baseY - 6, 44, 23, era >= 3 ? 38 : 34, archSet, era, {
        archedColonnade: true,
        fCol,
        windows: true,
      });
      drawBulbousDome(ctx, cx, baseY - (era >= 3 ? 44 : 40), 25, pal.domeLit, pal.domeShade, pal.trim, true);
      drawStyleTurret(ctx, cx - 34, baseY - 4, 9, era >= 3 ? 58 : 50, archSet, era, fCol, true);
      drawStyleTurret(ctx, cx + 34, baseY - 4, 9, era >= 3 ? 58 : 50, archSet, era, fCol, true);
      drawStyleDoorway(ctx, cx, baseY + 14, 15, 20, archSet, era);
      return;
    }

    // Western European: Arched stone bell-lantern hall with tall sanctuary spire
    const h = era >= 3 ? 40 : 34;
    drawPainterlyBlock(ctx, cx, baseY - 6, 42, 22, h, archSet, era, {
      archedColonnade: true,
      buttresses: true,
      fCol,
      windows: true,
    });
    drawStyleRoof(ctx, cx, baseY - 6 - h, 44, 23, 26, archSet, era, {
      useAltRoof: true,
      hasSpire: era >= 3,
      fCol,
    });
    drawPainterlyBlock(ctx, cx, baseY - 14 - h, 14, 8, 22, archSet, era, {crenellated: era >= 3});
    drawStyleRoof(ctx, cx, baseY - 36 - h, 16, 9, 20, archSet, era, {
      useAltRoof: true,
      hasSpire: true,
      fCol,
    });
    drawStyleDoorway(ctx, cx, baseY + 14, 15, 20, archSet, era);
    return;
  }

  // ==========================================================================
  // 15. HIGHLAND ACADEMY (3×3) — Regional Scholars' Hall & Observatory Turret
  // ==========================================================================
  if (type === 'academy') {
    drawCourtyardApron(ctx, cx, baseY, 3, archSet, era, fCol);
    const h = era >= 3 ? 46 : 36;
    if (archSet === 'mesoamerican') {
      const platY = drawSteppedPyramidBase(ctx, cx, baseY - 2, 50, 26, era >= 3 ? 3 : 2, 13, era, fCol);
      drawPainterlyBlock(ctx, cx, platY + 2, 30, 16, 24, archSet, era, {archedColonnade: true, fCol, windows: true});
      drawStyleRoof(ctx, cx, platY - 22, 32, 17, 24, archSet, era, {hasSpire: true, fCol});
      drawStyleDoorway(ctx, cx, platY + 10, 14, 18, archSet, era);
      return;
    }
    drawPainterlyBlock(ctx, cx, baseY - 6, 46, 24, h, archSet, era, {
      crenellated: era >= 2 && archSet === 'western',
      archedColonnade: true,
      fCol,
      windows: true,
    });
    drawStyleRoof(ctx, cx, baseY - 6 - h, 46, 24, era >= 3 ? 28 : 24, archSet, era, {
      useAltRoof: true,
      hasDome: archSet === 'mediterranean' || era >= 3,
      hasSpire: era >= 2,
      fCol,
    });
    drawStyleTurret(ctx, cx - 36, baseY - 4, 13, h + 16, archSet, era, fCol, true);
    if (era >= 3) {
      drawStyleTurret(ctx, cx + 36, baseY - 4, 13, h + 16, archSet, era, fCol, true);
    }
    drawStyleDoorway(ctx, cx + 12, baseY + 12, 16, 20, archSet, era);
    return;
  }

  // ==========================================================================
  // 16. STONE SPIRE (1×1) — Defensive Regional Tower (Frontier -> Bastion -> Sovereign)
  // ==========================================================================
  if (type === 'stoneSpire') {
    const tEra = Math.max(1, era) as EraIndex;
    drawCourtyardApron(ctx, cx, baseY, 1, archSet, tEra, fCol);
    const h = tEra === 1 ? 58 : tEra === 2 ? 72 : 86;
    const r = tEra >= 3 ? 19 : 17;

    if (archSet === 'mediterranean' && tEra >= 2) {
      drawStyleTurret(ctx, cx, baseY, r * 1.05, h, archSet, tEra, fCol, true);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx - 5, baseY - h * 0.58, 2.5, 9);
      ctx.fillRect(cx + 3, baseY - h * 0.58, 2.5, 9);
      return;
    }

    drawPainterlyBlock(ctx, cx, baseY, r, r * 0.54, h, archSet, tEra, {
      crenellated: archSet === 'western' || archSet === 'south_asian',
      fCol,
    });
    if (tEra >= 2 && archSet !== 'mesoamerican') {
      drawPainterlyBlock(ctx, cx, baseY - h + 10, r + 4, (r + 4) * 0.54, 14, archSet, tEra, {
        crenellated: archSet === 'western',
        fCol,
      });
    }
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(cx - 8, baseY - h * 0.62, 2.8, 10);
    ctx.fillRect(cx + 5, baseY - h * 0.62, 2.8, 10);
    ctx.fillRect(cx - 1.5, baseY - h * 0.34, 3, 9);

    if (tEra >= 2) {
      drawStyleRoof(ctx, cx, baseY - h - 4, r + 3, (r + 3) * 0.52, tEra >= 3 ? 28 : 20, archSet, tEra, {
        useAltRoof: true,
        hasSpire: tEra >= 3,
        fCol,
      });
    }
    return;
  }

  // ==========================================================================
  // 17. GRAND MONUMENT (4×4) — Monumental Dynasty-Themed Sovereign-Era Landmark!
  // ==========================================================================
  if (type === 'grandMonument') {
    drawCourtyardApron(ctx, cx, baseY, 4, archSet, 3, fCol);

    if (archSet === 'mesoamerican') {
      // Colossal 5-tier Grand Step Pyramid of the Sun with gilded turquoise summit temple
      const sumY = drawSteppedPyramidBase(ctx, cx, baseY - 2, 76, 39, 5, 17, 3, fCol);
      drawPainterlyBlock(ctx, cx, sumY + 2, 26, 14, 26, archSet, 3, {fCol, windows: true});
      drawStyleRoof(ctx, cx, sumY - 24, 28, 15, 26, archSet, 3, {hasSpire: true, fCol});
      drawStyleDoorway(ctx, cx, sumY + 10, 12, 16, archSet, 3);
      return;
    }

    if (archSet === 'south_asian') {
      // Gleaming White-Marble & Carved Red-Sandstone Grand Lotus Mausoleum-Palace!
      drawPainterlyBlock(ctx, cx, baseY - 4, 70, 36, 22, archSet, 3, {
        customSun: '#E28666',
        customLit: '#C96B4E',
        customShade: '#8E4630',
        fCol,
      });
      drawPainterlyBlock(ctx, cx, baseY - 26, 52, 27, 42, archSet, 3, {
        archedColonnade: true,
        fCol,
      });
      // Grand central soaring ivory-marble bulbous dome with tall golden lotus spire
      drawBulbousDome(ctx, cx, baseY - 68, 34, '#FFFDF7', '#CEC2A8', '#E9C45E', true);
      // Four slender corner marble minarets & chhatri domes
      drawChhatriPavilion(ctx, cx - 38, baseY - 66, 0.92, pal);
      drawChhatriPavilion(ctx, cx + 38, baseY - 66, 0.92, pal);
      drawStyleTurret(ctx, cx - 60, baseY - 14, 11, 72, archSet, 3, fCol, true);
      drawStyleTurret(ctx, cx + 60, baseY - 14, 11, 72, archSet, 3, fCol, true);
      drawStyleDoorway(ctx, cx, baseY - 2, 22, 30, archSet, 3);
      return;
    }

    if (archSet === 'east_asian') {
      // Soaring 5-Tier Imperial Jade & Gold Grand Pagoda!
      drawPainterlyBlock(ctx, cx, baseY - 2, 66, 34, 24, archSet, 3, {
        customSun: pal.plinthLit,
        customLit: pal.plinthLit,
        customShade: pal.plinthShade,
        fCol,
      });
      let curY = baseY - 26;
      const tiers = [
        {r: 50, h: 20},
        {r: 40, h: 18},
        {r: 31, h: 16},
        {r: 23, h: 15},
        {r: 15, h: 14},
      ];
      tiers.forEach((tr, idx) => {
        drawPainterlyBlock(ctx, cx, curY, tr.r, tr.r * 0.52, tr.h, archSet, 3, {
          fCol: idx === 0 ? fCol : undefined,
          windows: true,
        });
        drawStyleRoof(ctx, cx, curY - tr.h, tr.r + 4, (tr.r + 4) * 0.52, 16, archSet, 3, {
          useAltRoof: idx % 2 === 1,
          hasSpire: idx === tiers.length - 1,
          fCol,
        });
        curY -= tr.h + 4;
      });
      drawStyleDoorway(ctx, cx, baseY + 20, 18, 22, archSet, 3);
      return;
    }

    if (archSet === 'mediterranean') {
      // Sunstone Imperial Gilded Dome & Quad-Spire Grand Pavilion!
      drawPainterlyBlock(ctx, cx, baseY - 4, 66, 34, 38, archSet, 3, {
        crenellated: true,
        archedColonnade: true,
        fCol,
        windows: true,
      });
      drawPainterlyBlock(ctx, cx, baseY - 42, 44, 23, 28, archSet, 3, {
        archedColonnade: true,
        fCol,
      });
      drawBulbousDome(ctx, cx, baseY - 70, 34, '#F4D26A', '#A87D22', '#FEF08A', true);
      drawBulbousDome(ctx, cx - 34, baseY - 44, 15, '#34B0BC', '#1B6D78', '#E8C563', true);
      drawBulbousDome(ctx, cx + 34, baseY - 44, 15, '#34B0BC', '#1B6D78', '#E8C563', true);
      drawStyleTurret(ctx, cx - 58, baseY - 4, 12, 82, archSet, 3, fCol, true);
      drawStyleTurret(ctx, cx + 58, baseY - 4, 12, 82, archSet, 3, fCol, true);
      drawStyleDoorway(ctx, cx, baseY + 26, 22, 28, archSet, 3);
      return;
    }

    // Western European: Soaring Sovereign Pale-Ashlar Grand Spire Sovereign Palace!
    drawPainterlyBlock(ctx, cx, baseY - 4, 64, 33, 42, archSet, 3, {
      crenellated: true,
      archedColonnade: true,
      buttresses: true,
      fCol,
      windows: true,
    });
    drawPainterlyBlock(ctx, cx, baseY - 46, 38, 20, 34, archSet, 3, {
      archedColonnade: true,
      buttresses: true,
      fCol,
      windows: true,
    });
    drawStyleRoof(ctx, cx, baseY - 80, 40, 21, 56, archSet, 3, {
      hasSpire: true,
      fCol,
    });
    drawStyleTurret(ctx, cx - 50, baseY - 4, 15, 76, archSet, 3, fCol, true);
    drawStyleTurret(ctx, cx + 50, baseY - 4, 15, 76, archSet, 3, fCol, true);
    drawStyleDoorway(ctx, cx, baseY + 24, 22, 28, archSet, 3);
    return;
  }

  // Static walls & lookout post when stamped
  drawEraWallOrGateOrLookout(ctx, type, era, fCol, cx, baseY, 0, 0, false, archSet);
}

// ============================================================================
// BOUNDED LRU OFFSCREEN PAINTERLY BUILDING SPRITE BAKERY (MAX 240 ENTRIES)
// ============================================================================

/**
 * Offscreen Painterly Building Sprite Baker keyed by
 * `(buildingType, archSet, era, factionColor.id, variant)`.
 * Cached cleanly in a bounded 240-entry LRU `Map` so baking takes < 2ms
 * and per-frame blitting is a single `drawImage` call at locked 60 FPS!
 */
export function getBuildingSprite(
  buildingType: BuildingTypeId,
  archSet: ArchitectureSetId,
  era: EraIndex,
  factionColor: TeamColorDef,
  variant: number,
  cache: Map<string, ArchStampEntry>,
): ArchStampEntry | null {
  if (typeof document === 'undefined') return null;
  const v = buildingType === 'cottage' ? ((variant % 3) + 3) % 3 : 0;
  const key = `${buildingType}__${archSet}__e${era}__${factionColor.id}__v${v}`;
  const existing = cache.get(key);
  if (existing) {
    // Refresh LRU recency
    cache.delete(key);
    cache.set(key, existing);
    return existing;
  }

  const def = BUILDING_DEFS[buildingType];
  const sz = def.size;
  const logicalW =
    buildingType === 'citadel' || buildingType === 'keepHall' || buildingType === 'grandMonument'
      ? 320
      : sz >= 3
        ? 236
        : sz === 2
          ? 172
          : 120;
  const logicalH =
    buildingType === 'grandMonument'
      ? 330
      : buildingType === 'citadel' || buildingType === 'keepHall'
        ? 268
        : buildingType === 'stoneSpire'
          ? 182
          : sz >= 3
            ? 200
            : sz === 2
              ? 156
              : 140;

  const anchorX = Math.round(logicalW * 0.5);
  const anchorY = Math.round(logicalH - (sz >= 4 ? 76 : sz === 3 ? 58 : sz === 2 ? 44 : 30));

  const scale = 1.25;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(logicalW * scale));
  canvas.height = Math.max(1, Math.round(logicalH * scale));
  const octx = canvas.getContext('2d');
  if (!octx) return null;

  octx.save();
  octx.scale(scale, scale);
  renderBuildingArchitecture(octx, buildingType, archSet, era, factionColor, v, anchorX, anchorY);
  octx.restore();

  const entry: ArchStampEntry = {
    canvas,
    width: logicalW,
    height: logicalH,
    anchorX,
    anchorY,
  };
  cache.set(key, entry);
  while (cache.size > MAX_ARCH_STAMPS) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
    else break;
  }
  return entry;
}

/** Backwards-compatible helper wrapper */
export function getOrBakeBuildingArchStamp(
  type: BuildingTypeId,
  era: EraIndex,
  fCol: TeamColorDef,
  cache: Map<string, ArchStampEntry>,
  archSet: ArchitectureSetId = 'western',
  variant = 0,
): ArchStampEntry | null {
  return getBuildingSprite(type, archSet, era, fCol, variant, cache);
}

// ============================================================================
// STYLE-MATCHED 4-ERA WALLS, LOCKABLE ANIMATED GATES & LOOKOUT POSTS
// ============================================================================

export function drawEraWallOrGateOrLookout(
  ctx: CanvasRenderingContext2D,
  type: BuildingTypeId,
  era: EraIndex,
  fCol: TeamColorDef,
  wx: number,
  wy: number,
  elapsedTime: number,
  gateOpen = 0,
  gateLocked = false,
  archSet: ArchitectureSetId = 'western',
): void {
  const bannerColor = fCol.primary;
  const pal = getStylePalette(archSet, era);
  ctx.save();

  // Soft contact shadow
  const shR = type === 'fortressGate' ? 46 : 26;
  drawFeatheredContactShadow(ctx, wx, wy + 1, shR, shR * 0.44);

  if (type === 'timberFence') {
    const stakes = [-18, -11, -4, 3, 10, 17];
    const logLit = archSet === 'east_asian' ? '#8C4E32' : '#855834';
    const logShade = archSet === 'east_asian' ? '#6B3622' : '#6E4627';
    for (let i = 0; i < stakes.length; i++) {
      const px = wx + stakes[i];
      const h = (era >= 1 ? 32 : 29) + (i % 2) * 3;
      const yOff = Math.abs(stakes[i]) * 0.22;
      ctx.fillStyle = i % 2 === 0 ? logLit : logShade;
      ctx.fillRect(px - 3.4, wy - h + yOff, 6.8, h);
      ctx.fillStyle = 'rgba(255, 224, 180, 0.16)';
      ctx.fillRect(px - 2.6, wy - h + yOff + 2, 2, h - 4);
      ctx.fillStyle = '#B88958';
      ctx.beginPath();
      ctx.moveTo(px - 3.4, wy - h + yOff);
      ctx.lineTo(px, wy - h - 7 + yOff);
      ctx.lineTo(px + 3.4, wy - h + yOff);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = archSet === 'east_asian' ? pal.beam : '#5C3A21';
    ctx.fillRect(wx - 22, wy - 20, 44, 4.5);
    ctx.fillRect(wx - 22, wy - 9, 44, 4);
    ctx.fillStyle = era >= 1 ? '#94A3B8' : '#C2A378';
    for (const lx of [-14, 0, 14]) {
      ctx.fillRect(wx + lx - 1.5, wy - 21, 3, 6.5);
    }
    ctx.fillStyle = bannerColor;
    ctx.fillRect(wx - 3.5, wy - 25, 7, 3.2);
  } else if (type === 'fortressWall') {
    const wEra = Math.max(1, era) as EraIndex;
    const wPal = getStylePalette(archSet, wEra);
    const h = wEra === 1 ? 26 : wEra === 2 ? 36 : 44;
    const rx = wEra >= 3 ? 30 : 28;
    const ry = 14;

    drawPainterlyBlock(ctx, wx, wy - 2, rx, ry, h, archSet, wEra, {
      crenellated: wEra >= 2 && archSet !== 'east_asian' && archSet !== 'mesoamerican',
      buttresses: archSet === 'western' && wEra >= 3,
    });

    // East Asian curved charcoal/jade ceramic tile cap running atop Fortress Wall!
    if (archSet === 'east_asian') {
      drawStyleRoof(ctx, wx, wy - 2 - h, rx * 0.96, ry * 0.96, 11, archSet, wEra);
    }
    // Mesoamerican turquoise frieze already painted by drawPainterlyBlock + crisp cap band
    if (archSet === 'mesoamerican') {
      ctx.fillStyle = wPal.wallTop;
      ctx.fillRect(wx - 16, wy - h - 2, 32, 3.2);
    }
    if (wEra >= 3) {
      ctx.fillStyle = wPal.trim;
      ctx.fillRect(wx - 11, wy - h * 0.56 + 4.5, 22, 1.8);
    }
    ctx.fillStyle = bannerColor;
    ctx.fillRect(wx - 10, wy - h * 0.56, 20, 4.5);
  } else if (type === 'fortressGate') {
    const gEra = Math.max(1, era) as EraIndex;
    const gPal = getStylePalette(archSet, gEra);
    const towerH = gEra === 1 ? 56 : gEra === 2 ? 74 : 86;

    for (const side of [-1, 1]) {
      const tx = wx + side * 32;
      const tGrad = ctx.createLinearGradient(tx - 15, wy - towerH, tx + 15, wy);
      tGrad.addColorStop(0, side < 0 ? gPal.wallSun : gPal.wallLit);
      tGrad.addColorStop(1, side < 0 ? gPal.wallLit : gPal.wallShade);
      ctx.fillStyle = tGrad;
      ctx.fillRect(tx - 15, wy - towerH, 30, towerH);

      // Stone masonry courses
      ctx.strokeStyle = gPal.mortar;
      ctx.lineWidth = 0.9;
      for (let cy = wy - towerH + 12; cy < wy - 6; cy += 12) {
        ctx.beginPath();
        ctx.moveTo(tx - 15, cy);
        ctx.lineTo(tx + 15, cy);
        ctx.stroke();
      }
      // Regional upper trim / frieze
      if (archSet === 'mesoamerican' || archSet === 'mediterranean') {
        ctx.fillStyle = gPal.accentFrieze;
        ctx.fillRect(tx - 15, wy - towerH + 6, 30, 5);
      } else if (archSet === 'east_asian') {
        ctx.fillStyle = gPal.beam;
        ctx.fillRect(tx - 15, wy - towerH + 4, 30, 3.5);
      } else if (archSet === 'south_asian') {
        ctx.fillStyle = gPal.accentFrieze;
        ctx.fillRect(tx - 15, wy - towerH + 5, 30, 3.2);
      }

      // Regional tower crown (crenellations, pagoda roof, chhatri dome, sunstone dome, limestone cap)
      if (archSet === 'east_asian') {
        drawStyleRoof(ctx, tx, wy - towerH, 17, 9, 14, archSet, gEra);
      } else if (archSet === 'south_asian' && gEra >= 2) {
        drawChhatriPavilion(ctx, tx, wy - towerH, 0.72, gPal);
      } else if (archSet === 'mediterranean' && gEra >= 2) {
        drawBulbousDome(ctx, tx, wy - towerH, 11, gPal.domeLit, gPal.domeShade, gPal.trim, true);
      } else if (gEra >= 2 && archSet !== 'mesoamerican') {
        ctx.fillStyle = gPal.wallTop;
        for (const mx of [-12, -2, 8]) {
          ctx.fillRect(tx + mx, wy - towerH - 8, 7, 9);
          if (gEra >= 3) {
            ctx.fillStyle = gPal.trim;
            ctx.fillRect(tx + mx, wy - towerH - 8, 7, 1.8);
            ctx.fillStyle = gPal.wallTop;
          }
        }
      } else {
        ctx.fillStyle = archSet === 'mesoamerican' ? gPal.wallTop : '#6B4423';
        ctx.fillRect(tx - 16, wy - towerH - 4, 32, 5);
      }

      if (gEra >= 3) {
        ctx.fillStyle = gPal.trim;
        ctx.fillRect(tx - 15, wy - towerH + 2, 30, 2);
      }
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(tx - 2, wy - towerH + 18, 4, 14);
    }

    // Central gatehouse bridge lintel
    const lintelTop = wy - towerH + 6;
    ctx.fillStyle = gPal.wallLit;
    ctx.fillRect(wx - 24, lintelTop, 48, 28);
    if (archSet === 'east_asian') {
      drawStyleRoof(ctx, wx, lintelTop, 28, 12, 16, archSet, gEra);
    } else if (gEra >= 2 && archSet !== 'mesoamerican') {
      ctx.fillStyle = gPal.wallTop;
      for (const mx of [-18, -6, 6, 15]) {
        ctx.fillRect(wx + mx, lintelTop - 7, 7, 8);
      }
    }
    if (archSet === 'mesoamerican' || archSet === 'mediterranean') {
      ctx.fillStyle = gPal.accentFrieze;
      ctx.fillRect(wx - 24, lintelTop + 1, 48, 4);
    } else if (gEra >= 3) {
      ctx.fillStyle = gPal.trim;
      ctx.fillRect(wx - 24, lintelTop + 1, 48, 2.2);
    }

    // Arched stone passageway
    ctx.fillStyle = gateOpen > 0.25 ? '#26332B' : '#141B26';
    ctx.beginPath();
    if (archSet === 'mesoamerican') {
      ctx.rect(wx - 19, wy - 40, 38, 42);
    } else {
      ctx.arc(wx, wy - 24, 19, Math.PI, 0);
      ctx.lineTo(wx + 19, wy + 2);
      ctx.lineTo(wx - 19, wy + 2);
    }
    ctx.closePath();
    ctx.fill();

    // Animated heavy oak-and-iron double gate doors swinging smoothly open & closed
    const clampedOpen = gateLocked ? 0 : Math.max(0, Math.min(1, gateOpen));
    const leafW = 18.5 * (1 - clampedOpen * 0.78);
    ctx.fillStyle = archSet === 'east_asian' ? '#7A251B' : '#5C3A21';
    ctx.fillRect(wx - 18.5, wy - 36, leafW, 38);
    ctx.fillRect(wx + 18.5 - leafW, wy - 36, leafW, 38);
    ctx.fillStyle = gEra >= 3 ? gPal.trim : '#475569';
    for (const bandY of [wy - 28, wy - 14, wy - 4]) {
      ctx.fillRect(wx - 18.5, bandY, leafW, 2.6);
      ctx.fillRect(wx + 18.5 - leafW, bandY, leafW, 2.6);
    }

    // Sliding forged-iron portcullis teeth lifting smoothly as gate opens
    const portDrop = (1 - clampedOpen) * (gEra >= 2 ? 20 : 14);
    ctx.strokeStyle = gEra >= 3 ? '#CBD5E1' : '#64748B';
    ctx.lineWidth = gEra >= 2 ? 2.0 : 1.5;
    for (let bx = -13; bx <= 13; bx += 6.5) {
      ctx.beginPath();
      ctx.moveTo(wx + bx, wy - 41);
      ctx.lineTo(wx + bx, wy - 30 + portDrop);
      ctx.stroke();
    }

    // Regional arch framing rim
    ctx.strokeStyle = gEra >= 3 ? gPal.trim : gPal.wallTop;
    ctx.lineWidth = 2.4;
    if (archSet === 'mesoamerican') {
      ctx.strokeRect(wx - 19.5, wy - 40, 39, 42);
    } else {
      ctx.beginPath();
      ctx.arc(wx, wy - 24, 19.5, Math.PI, 0);
      ctx.stroke();
    }

    // Iron locking cross-bar & glowing padlock icon whenever Fortress Gate is LOCKED
    if (gateLocked) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.3;
      ctx.fillRect(wx - 19, wy - 20, 38, 5);
      ctx.strokeRect(wx - 19, wy - 20, 38, 5);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, wy - 24, 4.5, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(wx - 6, wy - 24, 12, 10);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(wx, wy - 19, 1.8, 0, TWO_PI);
      ctx.fill();
    }

    // Heraldic banner draped over gatehouse center
    ctx.fillStyle = bannerColor;
    ctx.fillRect(wx - 15, lintelTop + 8, 30, 9);
    ctx.strokeStyle = THEME.brassBright;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(wx - 15, lintelTop + 8, 30, 9);
  } else if (type === 'lookoutPost') {
    const h = era === 0 ? 52 : era === 1 ? 60 : era === 2 ? 68 : 76;
    if (era <= 1) {
      ctx.strokeStyle = archSet === 'east_asian' ? pal.beam : '#4A311B';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(wx - 11, wy + 3);
      ctx.lineTo(wx - 6.5, wy - h + 8);
      ctx.moveTo(wx + 11, wy + 3);
      ctx.lineTo(wx + 6.5, wy - h + 8);
      ctx.stroke();
      ctx.strokeStyle = '#6B4423';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(wx - 10, wy - 6);
      ctx.lineTo(wx + 8, wy - 28);
      ctx.moveTo(wx + 10, wy - 6);
      ctx.lineTo(wx - 8, wy - 28);
      ctx.stroke();
      ctx.fillStyle = pal.wallLit;
      ctx.fillRect(wx - 14, wy - h, 28, 12);
      ctx.fillStyle = bannerColor;
      ctx.fillRect(wx - 14, wy - h + 7, 28, 3.2);
    } else {
      drawPainterlyBlock(ctx, wx, wy + 2, 13, 7, h, archSet, era, {
        crenellated: archSet === 'western',
        fCol,
      });
    }
    const glow = 0.72 + 0.28 * Math.sin(elapsedTime * 5 + wx);
    ctx.fillStyle = `rgba(251, 191, 36, ${(0.25 * glow).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(wx, wy - h - 5, 12, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(wx, wy - h - 5, 4, 0, TWO_PI);
    ctx.fill();
    drawStyleRoof(ctx, wx, wy - h - 8, 17, 8.5, 16, archSet, era, {
      useAltRoof: era >= 2,
      hasSpire: era >= 3,
    });
    const wave = Math.sin(elapsedTime * 4.2 + wx) * 2;
    ctx.strokeStyle = era >= 2 ? THEME.brassBright : '#CBD5E1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx, wy - h - 24);
    ctx.lineTo(wx, wy - h - 36);
    ctx.stroke();
    ctx.fillStyle = bannerColor;
    ctx.beginPath();
    ctx.moveTo(wx, wy - h - 36);
    ctx.lineTo(wx + 14, wy - h - 32 + wave);
    ctx.lineTo(wx, wy - h - 28);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Graceful cascading golden architectural shimmer sweeping upward across a building
 * during its 1.6s Era advancement morph!
 */
export function drawEraGoldenShimmer(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  drawW: number,
  drawH: number,
  topEdgeY: number,
  timer: number,
  tx: number,
  ty: number,
): void {
  const totalDur = 1.6;
  const rawProgress = Math.max(0, Math.min(1, (totalDur - timer) / totalDur));
  const stagger = ((tx * 3 + ty * 5) % 7) * 0.035;
  const p = Math.max(0, Math.min(1, (rawProgress - stagger) / Math.max(0.25, 1 - stagger)));
  if (p <= 0 || p >= 1) return;

  const env = Math.sin(p * Math.PI);
  const sweepY = wy + 10 - p * (drawH + 24);
  const bandH = Math.max(18, drawH * 0.28);

  ctx.save();
  ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 * env).toFixed(2)})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(
    wx,
    wy + 4,
    Math.max(0, drawW * (0.34 + p * 0.16)),
    Math.max(0, drawW * (0.17 + p * 0.08)),
    0,
    0,
    TWO_PI,
  );
  ctx.stroke();

  const grad = ctx.createLinearGradient(wx, sweepY - bandH, wx, sweepY + bandH);
  grad.addColorStop(0, 'rgba(254, 249, 195, 0)');
  grad.addColorStop(0.5, `rgba(253, 224, 71, ${(0.42 * env).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(
    wx,
    Math.max(topEdgeY, Math.min(wy + 8, sweepY)),
    Math.max(0, drawW * 0.42),
    Math.max(0, bandH * 0.65),
    0,
    0,
    TWO_PI,
  );
  ctx.fill();

  ctx.fillStyle = `rgba(254, 249, 195, ${(0.88 * env).toFixed(2)})`;
  for (let i = 0; i < 6; i++) {
    const frac = (i / 5 - 0.5) * 2;
    const sx = wx + frac * drawW * 0.34;
    const sy = sweepY + Math.sin(i * 2.4 + p * 8) * 10;
    const sz = 2.6 + (i % 2) * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - sz);
    ctx.lineTo(sx + sz * 0.7, sy);
    ctx.lineTo(sx, sy + sz);
    ctx.lineTo(sx - sz * 0.7, sy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
