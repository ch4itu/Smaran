import {Play, RotateCw, Volume2, VolumeX, Zap} from 'lucide-react';
import React from 'react';
import {OrnateFrame} from './BespokeChrome';
import {
  BOARD_SKIN_ORDER,
  BOARD_SKINS,
  type BoardSkinConfig,
  DICE_ANIM_LABELS,
  DICE_STYLE_ORDER,
  DICE_STYLES,
  type DiceStyleConfig,
  getDiceAnimForDiceStyle,
  MOVE_ANIM_LABELS,
  MUSIC_CATALOG,
  MUSIC_TRACK_ORDER,
  PIECE_STYLE_ORDER,
  PIECE_STYLES,
  THEME,
} from './constants';
import type {
  BoardSkinId,
  DiceStyleId,
  ForgeSignature,
  MusicTrackId,
  PieceStyleId,
} from './types';
import {gameAudio} from './utils/helper';

export type CustomizeTab = 'skins' | 'tokens' | 'dice' | 'music';

/** Renders a stylized pip shape in SVG matching the 3D canvas dice texture. */
function SvgPip({
  cx,
  cy,
  r,
  shape,
  fill,
  rim,
}: {
  cx: number;
  cy: number;
  r: number;
  shape: DiceStyleConfig['pipShape'];
  fill: string;
  rim: string;
  [key: string]: any;
}) {
  if (shape === 'diamond') {
    const d = r * 1.18;
    return (
      <polygon
        points={`${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`}
        fill={fill}
        stroke={rim}
        strokeWidth={0.6}
      />
    );
  }
  if (shape === 'star') {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r * 1.3 : r * 0.55;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      pts.push(`${(cx + Math.cos(a) * rad).toFixed(2)},${(cy + Math.sin(a) * rad).toFixed(2)}`);
    }
    return <polygon points={pts.join(' ')} fill={fill} stroke={rim} strokeWidth={0.45} />;
  }
  if (shape === 'petal') {
    return (
      <g>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          return (
            <circle
              key={i}
              cx={cx + Math.cos(a) * r * 0.52}
              cy={cy + Math.sin(a) * r * 0.52}
              r={Math.max(0.6, r * 0.54)}
              fill={fill}
            />
          );
        })}
        <circle cx={cx} cy={cy} r={Math.max(0.5, r * 0.3)} fill="#ffe599" />
      </g>
    );
  }
  if (shape === 'ring') {
    return (
      <g>
        <circle
          cx={cx}
          cy={cy}
          r={Math.max(0.8, r * 0.85)}
          fill="none"
          stroke={fill}
          strokeWidth={Math.max(0.8, r * 0.4)}
        />
        <circle cx={cx} cy={cy} r={Math.max(0.5, r * 0.32)} fill={rim} />
      </g>
    );
  }
  if (shape === 'square') {
    return (
      <rect
        x={cx - r * 0.92}
        y={cy - r * 0.92}
        width={r * 1.84}
        height={r * 1.84}
        rx={0.5}
        fill={fill}
        stroke={rim}
        strokeWidth={0.55}
      />
    );
  }
  if (shape === 'snowflake') {
    return (
      <g>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI;
          const dx = Math.cos(a) * r * 1.18;
          const dy = Math.sin(a) * r * 1.18;
          return (
            <line
              key={i}
              x1={cx - dx}
              y1={cy - dy}
              x2={cx + dx}
              y2={cy + dy}
              stroke={fill}
              strokeWidth={Math.max(0.7, r * 0.32)}
              strokeLinecap="round"
            />
          );
        })}
        <circle cx={cx} cy={cy} r={Math.max(0.5, r * 0.35)} fill="#ffffff" stroke={fill} strokeWidth={0.5} />
      </g>
    );
  }
  if (shape === 'gear') {
    return (
      <g>
        <circle cx={cx} cy={cy} r={Math.max(0.8, r * 0.95)} fill={fill} stroke={rim} strokeWidth={0.55} strokeDasharray="1.4 0.9" />
        <circle cx={cx} cy={cy} r={Math.max(0.5, r * 0.36)} fill={rim} />
      </g>
    );
  }
  return (
    <circle
      cx={cx}
      cy={cy}
      r={Math.max(0.8, r)}
      fill={fill}
      stroke={rim}
      strokeWidth={0.55}
    />
  );
}

/** Crisp SVG preview of a custom die face (or 3D mini cube in larger size). */
export function DiceFacePreviewSvg({
  value = 6,
  diceStyle,
  size = 16,
  showOneHighlight = false,
}: {
  value?: number;
  diceStyle: DiceStyleConfig;
  size?: number;
  showOneHighlight?: boolean;
}) {
  const pips: Record<number, [number, number][]> = {
    1: [[12, 12]],
    2: [
      [7, 7],
      [17, 17],
    ],
    3: [
      [7, 7],
      [12, 12],
      [17, 17],
    ],
    4: [
      [7, 7],
      [17, 7],
      [7, 17],
      [17, 17],
    ],
    5: [
      [7, 7],
      [17, 7],
      [12, 12],
      [7, 17],
      [17, 17],
    ],
    6: [
      [7.4, 6.4],
      [16.6, 6.4],
      [7.4, 12],
      [16.6, 12],
      [7.4, 17.6],
      [16.6, 17.6],
    ],
  };
  const dots = pips[value] ?? pips[6];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0 rounded-[5px] shadow-sm"
      style={{
        backgroundColor: diceStyle.bg,
        border: `1.8px solid ${diceStyle.border}`,
      }}>
      <rect
        x={2.3}
        y={2.3}
        width={19.4}
        height={19.4}
        rx={2}
        fill="none"
        stroke={diceStyle.innerFrame}
        strokeOpacity={0.68}
        strokeWidth={0.8}
      />
      {/* Corner detailing matching createDiceFaceTexture 1:1 */}
      {(diceStyle.cornerStyle === 'rivets' ||
        diceStyle.cornerStyle === 'dots') &&
        [
          [3.6, 3.6],
          [20.4, 3.6],
          [3.6, 20.4],
          [20.4, 20.4],
        ].map(([cx, cy], i) => (
          <circle
            key={`cd-${i}`}
            cx={cx}
            cy={cy}
            r={0.8}
            fill={diceStyle.innerFrame}
          />
        ))}
      {diceStyle.cornerStyle === 'circuit' &&
        [
          [2.8, 2.8],
          [19.2, 2.8],
          [2.8, 19.2],
          [19.2, 19.2],
        ].map(([x, y], i) => (
          <rect
            key={`cc-${i}`}
            x={x}
            y={y}
            width={2}
            height={2}
            fill="none"
            stroke={diceStyle.border}
            strokeWidth={0.6}
          />
        ))}
      {diceStyle.cornerStyle === 'stars' &&
        [
          [3.6, 3.6],
          [20.4, 3.6],
          [3.6, 20.4],
          [20.4, 20.4],
        ].map(([cx, cy], i) => (
          <polygon
            key={`cs-${i}`}
            points={`${cx},${cy - 1.2} ${cx + 0.45},${cy - 0.45} ${cx + 1.2},${cy} ${cx + 0.45},${cy + 0.45} ${cx},${cy + 1.2} ${cx - 0.45},${cy + 0.45} ${cx - 1.2},${cy} ${cx - 0.45},${cy - 0.45}`}
            fill={diceStyle.innerFrame}
          />
        ))}
      {dots.map(([cx, cy], idx) => (
        <SvgPip
          key={idx}
          cx={cx}
          cy={cy}
          r={value === 1 ? 3.2 : 2.05}
          shape={diceStyle.pipShape}
          fill={
            value === 1 || (showOneHighlight && idx === 0)
              ? diceStyle.onePipColor
              : diceStyle.pipColor
          }
          rim={diceStyle.innerFrame}
        />
      ))}
    </svg>
  );
}

/** Miniature Ludo Board + Sanctum Atmosphere thumbnail matching each skin's 3D board & horizon 1:1. */
export function SkinBoardThumbnail({
  skin,
  size = 44,
}: {
  skin: BoardSkinConfig;
  size?: number;
}) {
  const [f0, f1, f2, f3] = skin.factionColors;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className="shrink-0 rounded-lg shadow-md">
      {/* Outer sanctum atmosphere backdrop + octagonal table ring */}
      <rect x={0} y={0} width={48} height={48} rx={7} fill={skin.bgColor} />
      <circle
        cx={24}
        cy={24}
        r={22}
        fill={skin.tableColor}
        stroke={skin.metalTrimColor}
        strokeWidth={1.4}
        strokeDasharray="3.5 1.8"
      />
      {/* Handcrafted board chassis + metallic bezel */}
      <rect
        x={5}
        y={5}
        width={38}
        height={38}
        rx={4}
        fill={skin.boardChassisColor}
        stroke={skin.metalTrimColor}
        strokeWidth={1.6}
      />
      {/* Recessed grout bed */}
      <rect x={7.5} y={7.5} width={33} height={33} rx={2} fill={skin.groutColor} />

      {/* 4 Home Yards */}
      <rect x={8.5} y={28} width={11.5} height={11.5} rx={1.2} fill={f0.primary} />
      <rect x={10.3} y={29.8} width={7.9} height={7.9} rx={0.8} fill={skin.yardInnerColor} />
      <circle cx={12.5} cy={32} r={1.15} fill={f0.primary} />
      <circle cx={16} cy={35.5} r={1.15} fill={f0.primary} />

      <rect x={8.5} y={8.5} width={11.5} height={11.5} rx={1.2} fill={f1.primary} />
      <rect x={10.3} y={10.3} width={7.9} height={7.9} rx={0.8} fill={skin.yardInnerColor} />
      <circle cx={12.5} cy={12.5} r={1.15} fill={f1.primary} />
      <circle cx={16} cy={16} r={1.15} fill={f1.primary} />

      <rect x={28} y={8.5} width={11.5} height={11.5} rx={1.2} fill={f2.primary} />
      <rect x={29.8} y={10.3} width={7.9} height={7.9} rx={0.8} fill={skin.yardInnerColor} />
      <circle cx={32} cy={12.5} r={1.15} fill={f2.primary} />
      <circle cx={35.5} cy={16} r={1.15} fill={f2.primary} />

      <rect x={28} y={28} width={11.5} height={11.5} rx={1.2} fill={f3.primary} />
      <rect x={29.8} y={29.8} width={7.9} height={7.9} rx={0.8} fill={skin.yardInnerColor} />
      <circle cx={32} cy={32} r={1.15} fill={f3.primary} />
      <circle cx={35.5} cy={35.5} r={1.15} fill={f3.primary} />

      {/* Track arms with distinct alternating tile tones + star safe square accents */}
      <rect x={20.8} y={8.5} width={6.4} height={11.5} fill={skin.tileLight} />
      <rect x={23} y={9.8} width={2} height={10.2} fill={f2.primary} />
      <rect x={21} y={11.2} width={1.8} height={1.8} fill={skin.starTileBg} />

      <rect x={20.8} y={28} width={6.4} height={11.5} fill={skin.tileLight} />
      <rect x={23} y={28} width={2} height={10.2} fill={f0.primary} />
      <rect x={25.2} y={35} width={1.8} height={1.8} fill={skin.starTileBg} />

      <rect x={8.5} y={20.8} width={11.5} height={6.4} fill={skin.tileAlt} />
      <rect x={9.8} y={23} width={10.2} height={2} fill={f1.primary} />
      <rect x={11.2} y={25.2} width={1.8} height={1.8} fill={skin.starTileBg} />

      <rect x={28} y={20.8} width={11.5} height={6.4} fill={skin.tileAlt} />
      <rect x={28} y={23} width={10.2} height={2} fill={f3.primary} />
      <rect x={35} y={21} width={1.8} height={1.8} fill={skin.starTileBg} />

      {/* Center sanctuary 4-triangle crown + glowing astrolabe heart */}
      <polygon points="24,24 20.5,27.5 27.5,27.5" fill={f0.primary} />
      <polygon points="24,24 20.5,20.5 20.5,27.5" fill={f1.primary} />
      <polygon points="24,24 20.5,20.5 27.5,20.5" fill={f2.primary} />
      <polygon points="24,24 27.5,20.5 27.5,27.5" fill={f3.primary} />
      <circle
        cx={24}
        cy={24}
        r={2.4}
        fill={skin.lanternGlow}
        stroke={skin.metalTrimLight}
        strokeWidth={0.8}
      />
    </svg>
  );
}

/** Distinct 1:1 SVG silhouette preview accurately matching every single one of the 26 3D sculpts in PieceModels.tsx. */
export function TokenPreviewSvg({
  styleId,
  skin,
  size = 42,
}: {
  styleId: PieceStyleId;
  skin: BoardSkinConfig;
  size?: number;
}) {
  const f = skin.factionColors[0];
  const trim = skin.metalTrimColor;
  const trimL = skin.metalTrimLight;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      className="shrink-0">
      {/* Subtle circular backdrop glow */}
      <circle cx={22} cy={22} r={20} fill={skin.boardChassisColor} stroke={trim} strokeOpacity={0.5} strokeWidth={1.2} />
      <ellipse cx={22} cy={36.5} rx={10.5} ry={2.6} fill="#000000" fillOpacity={0.35} />

      {/* 1. Sovereign Armillary (crown): double-chalice + twin gimbal rings + floating jewel */}
      {styleId === 'crown' && (
        <g>
          <rect x={12} y={32.5} width={20} height={3.5} rx={1} fill={trim} />
          <polygon points="15,32.5 29,32.5 25,22 19,22" fill={f.primary} />
          <polygon points="19,22 25,22 28.5,16.5 15.5,16.5" fill={f.light} />
          <ellipse cx={22} cy={12} rx={8.5} ry={3.2} transform="rotate(-18 22 12)" fill="none" stroke={trimL} strokeWidth={1.6} />
          <ellipse cx={22} cy={12} rx={6} ry={2.4} transform="rotate(24 22 12)" fill="none" stroke={trim} strokeWidth={1.3} />
          <polygon points="22,7.5 25.2,11.5 22,15.5 18.8,11.5" fill={f.light} stroke={trimL} strokeWidth={0.8} />
        </g>
      )}

      {/* 2. Bastion Spire (castle): flying buttress fins + cantilevered turret + floating keystone */}
      {styleId === 'castle' && (
        <g>
          <rect x={11.5} y={32.5} width={21} height={3.5} rx={1} fill={trim} />
          <polygon points="12,32.5 16.5,20 17,32.5" fill={trimL} />
          <polygon points="32,32.5 27.5,20 27,32.5" fill={trimL} />
          <polygon points="16,32.5 28,32.5 26.5,18.5 17.5,18.5" fill={f.primary} />
          <polygon points="17.5,18.5 26.5,18.5 29,14 15,14" fill={f.light} />
          <polygon points="22,6 26,10.2 22,14.2 18,10.2" fill={trimL} stroke={f.light} strokeWidth={0.9} />
        </g>
      )}

      {/* 3. Chromatic Singularity (crystal): lower cradle + twin intersecting rings + large split octahedron */}
      {styleId === 'crystal' && (
        <g>
          <rect x={12.5} y={32.5} width={19} height={3.5} rx={1} fill={trim} />
          <polygon points="18,32.5 26,32.5 28,24 16,24" fill={f.primary} />
          <ellipse cx={22} cy={20.5} rx={11.5} ry={3.4} transform="rotate(-22 22 20.5)" fill="none" stroke={trimL} strokeWidth={1.7} />
          <ellipse cx={22} cy={20.5} rx={8.5} ry={2.8} transform="rotate(25 22 20.5)" fill="none" stroke={f.light} strokeWidth={1.4} />
          <polygon points="22,5.5 27.5,11.5 22,17.5 16.5,11.5" fill={f.light} stroke={trimL} strokeWidth={0.9} />
        </g>
      )}

      {/* 4. Solaris Pharos (beacon): striped lighthouse + balcony + wide rotating glowing bar + cap */}
      {styleId === 'beacon' && (
        <g>
          <rect x={12} y={32.5} width={20} height={3.5} rx={1} fill={trim} />
          <polygon points="14.5,32.5 29.5,32.5 28,25.5 16,25.5" fill={f.primary} />
          <polygon points="16,25.5 28,25.5 26.8,20.5 17.2,20.5" fill="#fff8eb" />
          <polygon points="17.2,20.5 26.8,20.5 25.8,16 18.2,16" fill={f.primary} />
          <rect x={15} y={14.5} width={14} height={2} fill={trimL} />
          <rect x={11.5} y={11} width={21} height={3.2} rx={1.2} fill="#fff7cc" stroke={f.light} strokeWidth={0.8} />
          <polygon points="16.5,11 27.5,11 22,5.5" fill={f.light} />
        </g>
      )}

      {/* 5. Origami Torii (pagoda): twin vertical columns + hanging lantern + wide lintel + roof + top halo */}
      {styleId === 'pagoda' && (
        <g>
          <rect x={12} y={32.5} width={20} height={3.5} rx={1} fill={trim} />
          <rect x={15.5} y={17.5} width={3.2} height={15} fill={f.primary} />
          <rect x={25.3} y={17.5} width={3.2} height={15} fill={f.primary} />
          <polygon points="22,20.5 25,24 22,27.5 19,24" fill="#fff6e0" stroke={f.light} strokeWidth={0.9} />
          <rect x={10} y={15.5} width={24} height={3} rx={0.8} fill={f.light} />
          <polygon points="14.5,15.5 29.5,15.5 22,10.5" fill={trimL} />
          <ellipse cx={22} cy={8.5} rx={6.5} ry={2.2} fill="none" stroke={trimL} strokeWidth={1.4} />
        </g>
      )}

      {/* 6. Valkyrie Seraph (mech): tapered fuselage + swept diagonal wings + diamond head + halo */}
      {styleId === 'mech' && (
        <g>
          <rect x={12.5} y={32.5} width={19} height={3.5} rx={1} fill="#1d2542" />
          <polygon points="17.5,32.5 26.5,32.5 28,19.5 16,19.5" fill={f.primary} />
          <polygon points="7.5,13.5 17.5,19 16,23.5 8.5,19" fill={trimL} stroke={f.light} strokeWidth={0.7} />
          <polygon points="36.5,13.5 26.5,19 28,23.5 35.5,19" fill={trimL} stroke={f.light} strokeWidth={0.7} />
          <polygon points="22,11.5 27,16.5 22,21.5 17,16.5" fill={f.light} />
          <ellipse cx={22} cy={8.5} rx={7} ry={2.4} fill="none" stroke="#ffffff" strokeWidth={1.6} />
        </g>
      )}

      {/* 7. Helios Sundial (pyramid): split base frustum + rotating equatorial ring + floating gold capstone */}
      {styleId === 'pyramid' && (
        <g>
          <rect x={10.5} y={31} width={23} height={4.8} rx={1} fill={trim} />
          <polygon points="13,31 31,31 27.5,23.5 16.5,23.5" fill={f.primary} />
          <ellipse cx={22} cy={19} rx={11} ry={3.2} transform="rotate(-14 22 19)" fill="none" stroke={trimL} strokeWidth={1.8} />
          <polygon points="15.5,16 28.5,16 22,6.5" fill="#fff3b0" stroke="#ffbe2e" strokeWidth={1} />
        </g>
      )}

      {/* 8. Aurora Prism (glacier): central glacier spire + flanking ice blades + floating diamond */}
      {styleId === 'glacier' && (
        <g>
          <rect x={12.5} y={32.5} width={19} height={3.5} rx={1} fill={trimL} />
          <polygon points="11.5,32.5 16,18 20,32.5" fill={f.light} />
          <polygon points="32.5,32.5 28,18 24,32.5" fill={f.light} />
          <polygon points="16,32.5 22,11.5 28,32.5" fill={f.primary} />
          <polygon points="22,5.5 25.5,9.5 22,13.5 18.5,9.5" fill="#ffffff" stroke={f.light} strokeWidth={0.8} />
        </g>
      )}

      {/* 9. Quetzal Relic (totem): monolith + feathered wings + glowing diamond eyes + rotating ring crown */}
      {styleId === 'totem' && (
        <g>
          <rect x={12} y={32.5} width={20} height={3.5} rx={1} fill={trim} />
          <polygon points="9.5,19 16,17 16,28 10.5,26.5" fill={f.light} />
          <polygon points="34.5,19 28,17 28,28 33.5,26.5" fill={f.light} />
          <rect x={15.5} y={14.5} width={13} height={18} rx={1.2} fill={f.primary} />
          <polygon points="19.3,18.5 21,20.3 19.3,22 17.6,20.3" fill="#ffe36e" />
          <polygon points="24.7,18.5 26.4,20.3 24.7,22 23,20.3" fill="#ffe36e" />
          <ellipse cx={22} cy={10} rx={8.5} ry={3} transform="rotate(-12 22 10)" fill="none" stroke={trimL} strokeWidth={2} />
        </g>
      )}

      {/* 10. Patisserie Spire (cupcake): fluted cup + ribbed macaron + cream band + dome + spun-sugar halo + faceted berry */}
      {styleId === 'cupcake' && (
        <g>
          <polygon points="15.5,35.5 28.5,35.5 30.5,26 13.5,26" fill={trim} />
          <rect x={13} y={21.5} width={18} height={4.8} rx={2} fill={f.primary} />
          <rect x={14} y={19.3} width={16} height={2.4} rx={1} fill="#fff8f0" />
          <ellipse cx={22} cy={17} rx={7} ry={4.2} fill={f.light} />
          <ellipse cx={22} cy={15} rx={11} ry={2.8} transform="rotate(-15 22 15)" fill="none" stroke="#ffe499" strokeWidth={1.6} />
          <polygon points="22,6.5 25.2,10 22,13.5 18.8,10" fill="#ff2e63" />
        </g>
      )}

      {/* 11. Chronos Orrery (automaton): boiler body + twin interlocking horizontal & vertical gears + floating pendulum crystal */}
      {styleId === 'automaton' && (
        <g>
          <rect x={11.5} y={32.5} width={21} height={3.5} rx={1} fill={trim} />
          <polygon points="15.5,32.5 28.5,32.5 27,20 17,20" fill={f.primary} />
          <ellipse cx={22} cy={22.5} rx={11} ry={3} transform="rotate(-14 22 22.5)" fill="none" stroke={trimL} strokeWidth={2} />
          <ellipse cx={22} cy={15} rx={8.2} ry={3.2} transform="rotate(24 22 15)" fill="none" stroke={trim} strokeWidth={1.8} />
          <polygon points="22,6.5 25.5,10.5 22,14.5 18.5,10.5" fill="#fff3c4" stroke="#ffae33" strokeWidth={0.9} />
        </g>
      )}

      {/* 12. Aether Slipstream (rocket): pad + glowing lower ion drive torus + swept needle + fins + floating star */}
      {styleId === 'rocket' && (
        <g>
          <rect x={13} y={33} width={18} height={3} rx={1} fill={trim} />
          <polygon points="11.5,31.5 16.5,22.5 16.5,31.5" fill={f.light} />
          <polygon points="32.5,31.5 27.5,22.5 27.5,31.5" fill={f.light} />
          <polygon points="16.5,31.5 27.5,31.5 25.5,15.5 18.5,15.5" fill={f.primary} />
          <ellipse cx={22} cy={28} rx={10.5} ry={2.8} fill="none" stroke={trimL} strokeWidth={1.8} />
          <polygon points="18.5,15.5 25.5,15.5 22,8.5" fill={f.light} />
          <polygon points="22,4 24.2,6.5 22,9 19.8,6.5" fill="#ffffff" />
        </g>
      )}

      {styleId === 'lander' && (
        <g>
          <line x1={15} y1={27} x2={11} y2={35} stroke="#f0c75e" strokeWidth={2.2} strokeLinecap="round" />
          <line x1={29} y1={27} x2={33} y2={35} stroke="#f0c75e" strokeWidth={2.2} strokeLinecap="round" />
          <rect x={13.5} y={23} width={17} height={6} rx={1} fill="#e5b84b" />
          <polygon points="15.5,23 28.5,23 26.5,13 17.5,13" fill={f.primary} />
          <rect x={19} y={15.5} width={6} height={3.5} rx={0.8} fill="#7dd3fc" />
          <ellipse cx={22} cy={9.5} rx={5} ry={2} fill="none" stroke={trimL} strokeWidth={1.5} />
          <circle cx={22} cy={7.5} r={1.8} fill="#ffffff" />
        </g>
      )}

      {styleId === 'satellite' && (
        <g>
          <rect x={13} y={32.5} width={18} height={3} rx={1} fill={trim} />
          <rect x={20.5} y={24} width={3} height={9} fill={trimL} />
          <rect x={7} y={16.5} width={10} height={7} rx={1} fill="#1d4ed8" stroke="#7dd3fc" strokeWidth={1} />
          <rect x={27} y={16.5} width={10} height={7} rx={1} fill="#1d4ed8" stroke="#7dd3fc" strokeWidth={1} />
          <rect x={17} y={14} width={10} height={12} rx={1.5} fill={f.primary} />
          <ellipse cx={22} cy={10} rx={6.5} ry={2.2} fill="none" stroke={trimL} strokeWidth={1.4} />
          <circle cx={22} cy={8.5} r={2} fill="#38bdf8" />
        </g>
      )}

      {styleId === 'rover' && (
        <g>
          <circle cx={14.5} cy={32.5} r={3.2} fill={trim} />
          <circle cx={29.5} cy={32.5} r={3.2} fill={trim} />
          <rect x={12} y={24.5} width={20} height={7.5} rx={1.5} fill={f.primary} />
          <rect x={14} y={22} width={16} height={2.5} fill={trimL} />
          <rect x={20.5} y={14.5} width={3} height={8} fill={trimL} />
          <rect x={16.5} y={9.5} width={11} height={6} rx={1.5} fill={f.light} />
          <circle cx={22} cy={12.5} r={2.2} fill="#38bdf8" />
        </g>
      )}

      {styleId === 'quasar' && (
        <g>
          <rect x={13} y={33} width={18} height={3} rx={1} fill={trim} />
          <polygon points="18,33 26,33 22,22" fill={f.light} />
          <polygon points="18,8 26,8 22,19" fill={trimL} />
          <ellipse cx={22} cy={21} rx={12.5} ry={3.8} transform="rotate(-16 22 21)" fill="none" stroke={trimL} strokeWidth={2} />
          <circle cx={22} cy={21} r={4.8} fill="#0a0614" stroke={f.light} strokeWidth={1.4} />
        </g>
      )}

      {styleId === 'spiral' && (
        <g>
          <rect x={13} y={33} width={18} height={3} rx={1} fill={trim} />
          <polygon points="16.5,33 27.5,33 24.5,23 19.5,23" fill={f.primary} />
          <ellipse cx={22} cy={18.5} rx={12} ry={4.2} transform="rotate(-14 22 18.5)" fill="none" stroke={f.light} strokeWidth={2.2} />
          <ellipse cx={22} cy={18.5} rx={7.8} ry={2.8} transform="rotate(14 22 18.5)" fill="none" stroke="#facc15" strokeWidth={1.6} />
          <polygon points="22,10 25.5,14.5 22,19 18.5,14.5" fill="#fef08a" />
        </g>
      )}

      {styleId === 'portal' && (
        <g>
          <rect x={12} y={33} width={20} height={3} rx={1} fill={trim} />
          <rect x={12.5} y={14.5} width={3.6} height={18.5} rx={1} fill={f.primary} />
          <rect x={27.9} y={14.5} width={3.6} height={18.5} rx={1} fill={f.primary} />
          <circle cx={22} cy={21.5} r={8.2} fill="none" stroke={trim} strokeWidth={2.2} />
          <circle cx={22} cy={21.5} r={4.6} fill="none" stroke={trimL} strokeWidth={1.6} />
          <polygon points="22,6.5 25.2,10.2 22,14 18.8,10.2" fill="#ffffff" stroke={trim} strokeWidth={0.8} />
        </g>
      )}

      {styleId === 'voltbolt' && (
        <g>
          <rect x={12} y={33} width={20} height={3} rx={1} fill={trim} />
          <polygon points="15,33 29,33 22,17" fill={f.primary} />
          <polygon points="8.5,18 19,21 17.5,24 9.5,21.5" fill="#fde047" />
          <polygon points="35.5,18 25,21 26.5,24 34.5,21.5" fill="#fde047" />
          <ellipse cx={22} cy={18.5} rx={10.5} ry={3.2} transform="rotate(-14 22 18.5)" fill="none" stroke="#22d3ee" strokeWidth={1.8} />
          <polygon points="22,6 26,10.5 22,15 18,10.5" fill="#fef08a" stroke="#fde047" strokeWidth={0.9} />
        </g>
      )}

      {styleId === 'cursor' && (
        <g>
          <rect x={12} y={32.5} width={20} height={3.5} rx={1.8} fill={trim} />
          <polygon points="15,32.5 29,32.5 26.5,20 17.5,20" fill={f.primary} />
          <polygon points="22,7 30,21 22,18.5 14,21" fill="#ffffff" stroke={trimL} strokeWidth={1.1} />
        </g>
      )}

      {styleId === 'glassorb' && (
        <g>
          <rect x={12} y={32.5} width={20} height={3.5} rx={1} fill={trim} />
          <rect x={15} y={18.5} width={14} height={14} rx={2} fill={f.primary} stroke={trimL} strokeWidth={1.1} />
          <ellipse cx={22} cy={17} rx={10.5} ry={3} fill="none" stroke={trim} strokeWidth={1.6} />
          <rect x={18} y={8.5} width={8} height={8} rx={1.2} fill={f.light} />
        </g>
      )}

      {styleId === 'monolith' && (
        <g>
          <rect x={11.5} y={32} width={21} height={4} rx={1} fill="#18181b" />
          <rect x={13.5} y={17.5} width={17} height={15} rx={2} fill={f.primary} />
          <rect x={15.5} y={13} width={13} height={5} rx={1.2} fill="#fafafa" />
          <rect x={19} y={9.5} width={6} height={3.5} rx={0.8} fill={trim} />
        </g>
      )}

      {styleId === 'quartz' && (
        <g>
          <rect x={12} y={32.5} width={20} height={3.5} rx={1.8} fill="#e2e8f0" />
          <rect x={16.5} y={14} width={11} height={19} rx={5.5} fill={f.primary} />
          <ellipse cx={22} cy={17} rx={10} ry={3} fill="none" stroke="#ffffff" strokeWidth={1.5} />
          <circle cx={22} cy={15} r={4.5} fill={f.light} />
        </g>
      )}

      {styleId === 'magma' && (
        <g>
          <rect x={11.5} y={32} width={21} height={4} rx={1} fill="#1f1412" />
          <polygon points="13,32 31,32 27,17 22,12 17,17" fill={f.primary} />
          <polygon points="18,22 26,22 22,14" fill="#fb923c" />
          <polygon points="22,6 26,10.5 22,14.5 18,10.5" fill="#fde047" />
        </g>
      )}

      {styleId === 'trident' && (
        <g>
          <rect x={12.5} y={32.5} width={19} height={3.5} rx={1.5} fill={trim} />
          <rect x={19.5} y={20} width={5} height={13} fill={f.primary} />
          <rect x={13} y={18.5} width={18} height={3} rx={1} fill={trimL} />
          <polygon points="13.5,19 16.5,19 15,9.5" fill={f.light} />
          <polygon points="27.5,19 30.5,19 29,9.5" fill={f.light} />
          <polygon points="20,19 24,19 22,6.5" fill={trimL} />
          <circle cx={22} cy={15.5} r={3.2} fill="#a5f3fc" />
        </g>
      )}

      {styleId === 'lantern' && (
        <g>
          <rect x={13} y={32.5} width={18} height={3.5} rx={1.5} fill={trim} />
          <polygon points="16.5,32.5 27.5,32.5 26,24 18,24" fill={f.primary} />
          <polygon points="22,15 28,20.5 22,25.5 16,20.5" fill="#fde68a" />
          <polygon points="12.5,16 31.5,16 22,8.5" fill={f.light} />
          <line x1={22} y1={5.5} x2={22} y2={9} stroke={trim} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

interface StyleStudioDrawerProps {
  activeTab: CustomizeTab;
  setActiveTab: (tab: CustomizeTab) => void;
  skinId: BoardSkinId;
  pieceStyle: PieceStyleId;
  diceStyleId: DiceStyleId;
  resolvedSkin: BoardSkinConfig;
  previewPieceStyle: PieceStyleId;
  previewDiceStyleId: DiceStyleId;
  forgeSignature: ForgeSignature | null;
  musicTrackId: MusicTrackId;
  musicMuted: boolean;
  onSelectSkin: (id: BoardSkinId) => void;
  onSelectPiece: (id: PieceStyleId) => void;
  onSelectDice: (id: DiceStyleId) => void;
  onSelectMusic: (id: MusicTrackId) => void;
  onForgeUnique: () => void;
  onClearForge: () => void;
  onToggleMusicMute: () => void;
  onHoverSkin: (id: BoardSkinId | null) => void;
  onHoverPiece: (id: PieceStyleId | null) => void;
  onHoverDice: (id: DiceStyleId | null) => void;
  onTestDiceSpin: () => void;
  onTestSfxCue: (cue: 'diceRoll' | 'hop' | 'capture' | 'finish') => void;
  onClose: () => void;
}

/**
 * Live-Preview Split Style Studio:
 * - Docks cleanly to the right on landscape & bottom on portrait so the live 3D board,
 *   3D spinning token showcase, and 3D close-up die remain clearly visible at all times!
 * - Renders bespoke visual previews on every single card across all 12 Skins, 12 Tokens,
 *   12 Dice, and 12 Commercial-Use Royalty-Free Music Tracks + Live SFX Audition buttons.
 */
export function StyleStudioDrawer({
  activeTab,
  setActiveTab,
  skinId,
  pieceStyle,
  diceStyleId,
  resolvedSkin,
  previewPieceStyle,
  previewDiceStyleId,
  forgeSignature,
  musicTrackId,
  musicMuted,
  onSelectSkin,
  onSelectPiece,
  onSelectDice,
  onSelectMusic,
  onForgeUnique,
  onClearForge,
  onToggleMusicMute,
  onHoverSkin,
  onHoverPiece,
  onHoverDice,
  onTestDiceSpin,
  onTestSfxCue,
  onClose,
}: StyleStudioDrawerProps) {
  const activeSkin = resolvedSkin;
  const activeDice = DICE_STYLES[previewDiceStyleId];
  const activeMusic = MUSIC_CATALOG[musicTrackId];

  const clearHovers = () => {
    onHoverSkin(null);
    onHoverPiece(null);
    onHoverDice(null);
  };

  return (
    <div
      data-playground-modal="true"
      role="dialog"
      aria-label="Table look"
      className="fixed inset-0 z-[55] pointer-events-none flex flex-col justify-end md:flex-row md:justify-end">
      {/* Chamfered Live 3D Showcase Badge floating in the clear preview viewport */}
      <div className="pointer-events-none flex-1 flex items-start justify-center p-2.5 sm:p-4">
        <div
          className="px-4 py-1 text-[10px] sm:text-xs font-bold shadow-lg backdrop-blur-sm flex items-center gap-2 text-amber-100"
          style={{
            clipPath:
              'polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%)',
            backgroundColor: 'rgba(18, 9, 6, 0.88)',
            border: `1px solid ${activeSkin.metalTrimColor}`,
          }}>
          <span
            className="w-2 h-2 rotate-45 animate-pulse shrink-0"
            style={{backgroundColor: activeSkin.metalTrimLight}}
          />
          <span>
            Live 3D Preview:{' '}
            <strong style={{color: activeSkin.metalTrimLight}}>
              {activeTab === 'skins'
                ? `${activeSkin.name} · ${MOVE_ANIM_LABELS[activeSkin.moveAnim]} · ${DICE_ANIM_LABELS[activeSkin.diceAnim]}`
                : activeTab === 'tokens'
                  ? PIECE_STYLES[previewPieceStyle].name
                  : activeTab === 'dice'
                    ? `${activeDice.name} · ${DICE_ANIM_LABELS[getDiceAnimForDiceStyle(activeDice.id, activeSkin.diceAnim)]}`
                    : `${activeMusic.name} (${activeSkin.sfxProfile} SFX)`}
            </strong>
          </span>
        </div>
      </div>

      {/* Docked Chamfered Filigree Relic Forge Studio */}
      <OrnateFrame
        skin={activeSkin}
        className="pointer-events-auto w-full md:w-[416px] lg:w-[446px] max-h-[54dvh] md:max-h-[calc(100dvh-16px)] md:h-[calc(100dvh-16px)] md:m-2">
        <div className="flex flex-col h-full p-3.5 sm:p-4 gap-2.5">
          {/* Header with One-Tap Procedural Forge Unique Button */}
          <div className="flex items-center justify-between gap-2 shrink-0 pt-1">
            <div className="min-w-0">
              <h2
                className="text-base sm:text-lg font-black tracking-wider leading-tight truncate"
                style={{
                  fontFamily: THEME.fontDisplay,
                  color: activeSkin.metalTrimLight,
                }}>
                RELIC ATELIER
              </h2>
              <div className="text-[10px] text-amber-200/75 truncate">
                {forgeSignature
                  ? `Your mix: ${forgeSignature.code}`
                  : 'Hover or tap any relic to preview live in 3D'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onForgeUnique}
                title="Procedurally synthesize a one-of-a-kind palette, board engraving & loadout"
                className="px-2.5 py-1.5 text-[10px] font-black tracking-wider uppercase text-amber-100 hover:text-white flex items-center gap-1 transition-transform active:scale-95"
                style={{
                  clipPath:
                    'polygon(6px 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 6px 100%, 0 50%)',
                  background: `linear-gradient(135deg, ${activeSkin.factionColors[0].primary}, ${activeSkin.metalTrimColor})`,
                }}>
                <Zap size={11} />
                <span>Surprise me</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearHovers();
                  gameAudio.playCrispClick();
                  onClose();
                }}
                className="px-3 py-1.5 text-[#1b0c06] font-extrabold text-xs tracking-wide transition-transform active:scale-95"
                style={{
                  clipPath:
                    'polygon(6px 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 6px 100%, 0 50%)',
                  background: `linear-gradient(180deg, ${activeSkin.metalTrimLight}, ${activeSkin.metalTrimColor})`,
                }}>
                Done
              </button>
            </div>
          </div>

          {forgeSignature && (
            <div className="flex items-center justify-between px-2.5 py-1 bg-black/40 border border-amber-400/35 text-[10px] text-amber-200 shrink-0">
              <span>
                One-of-a-Kind Seed:{' '}
                <strong style={{color: activeSkin.metalTrimLight}}>
                  {forgeSignature.code}
                </strong>
              </span>
              <button
                type="button"
                onClick={onClearForge}
                className="underline text-amber-300 hover:text-white font-bold">
                Reset
              </button>
            </div>
          )}

          {/* 4 Beveled Category Tabs */}
          <div className="grid grid-cols-4 gap-1 bg-black/50 p-1 border border-amber-500/30 shrink-0">
            {(
              [
                ['skins', 'Tables'],
                ['tokens', 'Tokens'],
                ['dice', 'Dice'],
                ['music', 'Audio'],
              ] as const
            ).map(([tabKey, label]) => {
              const active = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    clearHovers();
                    gameAudio.playCrispClick();
                    setActiveTab(tabKey);
                  }}
                  className="py-1.5 px-1 text-[10px] sm:text-[11px] font-extrabold tracking-wide transition-colors"
                  style={
                    active
                      ? {
                          clipPath:
                            'polygon(5px 0, calc(100% - 5px) 0, 100% 50%, calc(100% - 5px) 100%, 5px 100%, 0 50%)',
                          background: `linear-gradient(180deg, ${activeSkin.metalTrimLight}, ${activeSkin.metalTrimColor})`,
                          color: '#1b0c06',
                        }
                      : {color: 'rgba(253, 230, 138, 0.8)'}
                  }>
                  {label}
                </button>
              );
            })}
          </div>

          {/* Scrollable Preview Grid */}
          <div
            className="flex-1 min-h-0 overflow-y-auto pr-0.5"
            onMouseLeave={clearHovers}>
          {/* === 1. 26 BOARD SKINS WITH MINI LUDO BOARD PREVIEWS & MOTION/DICE TAGS === */}
          {activeTab === 'skins' && (
            <div className="grid grid-cols-3 gap-2">
              {BOARD_SKIN_ORDER.map((id) => {
                const s = BOARD_SKINS[id];
                const selected = id === skinId;
                const fxTag =
                  s.moveAnim === 'teleport'
                    ? 'WARP'
                    : s.moveAnim === 'speedster'
                      ? 'SWISH'
                      : s.diceAnim === 'slam'
                        ? 'SLAM'
                        : s.diceAnim === 'orbital'
                          ? 'ORBIT'
                          : s.diceAnim === 'lowgrav'
                            ? 'LOW-G'
                            : s.diceAnim === 'snappy'
                              ? 'SNAP'
                              : s.diceAnim === 'float'
                                ? 'FLOAT'
                                : 'CLASSIC';
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => onHoverSkin(id)}
                    onFocus={() => onHoverSkin(id)}
                    onClick={() => onSelectSkin(id)}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                      selected
                        ? 'bg-amber-500/25 border-amber-300 text-amber-100 ring-1 ring-amber-300/60'
                        : 'bg-[#28140c] border-amber-500/25 text-amber-200/85 hover:border-amber-400/75 hover:bg-[#361b10]'
                    }`}>
                    <SkinBoardThumbnail skin={s} size={44} />
                    <div className="text-[10px] font-extrabold leading-tight text-center truncate w-full">
                      {s.name}
                    </div>
                    <div
                      className="text-[8px] font-black tracking-widest uppercase px-1.5 py-px rounded"
                      style={{
                        backgroundColor: `${s.metalTrimColor}2a`,
                        color: s.metalTrimLight,
                      }}>
                      {fxTag}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* === 2. 12 SCULPTED 3D TOKENS WITH SILHOUETTE PREVIEWS + LIVE 3D TURNTABLE === */}
          {activeTab === 'tokens' && (
            <div className="grid grid-cols-3 gap-2">
              {PIECE_STYLE_ORDER.map((pid) => {
                const pm = PIECE_STYLES[pid];
                const selected = pid === pieceStyle;
                return (
                  <button
                    key={pid}
                    type="button"
                    onMouseEnter={() => onHoverPiece(pid)}
                    onFocus={() => onHoverPiece(pid)}
                    onClick={() => onSelectPiece(pid)}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                      selected
                        ? 'bg-amber-500/25 border-amber-300 text-amber-100 ring-1 ring-amber-300/60'
                        : 'bg-[#28140c] border-amber-500/25 text-amber-200/85 hover:border-amber-400/75 hover:bg-[#361b10]'
                    }`}>
                    <TokenPreviewSvg styleId={pid} skin={activeSkin} size={44} />
                    <div className="text-[10px] font-extrabold leading-tight text-center truncate w-full">
                      {pm.name}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* === 3. 12 CUSTOM 3D DICE WITH DUAL-FACE PIP PREVIEWS + TEST ROLL === */}
          {activeTab === 'dice' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#2a150d] border border-amber-400/35">
                <div className="flex items-center gap-2 min-w-0">
                  <DiceFacePreviewSvg value={1} diceStyle={activeDice} size={24} />
                  <DiceFacePreviewSvg value={6} diceStyle={activeDice} size={24} />
                  <span className="text-xs font-bold text-amber-200 truncate">
                    {activeDice.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onTestDiceSpin}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#221007] font-extrabold text-[11px] flex items-center gap-1">
                  <RotateCw size={12} />
                  <span>Test Roll</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {DICE_STYLE_ORDER.map((did) => {
                  const ds = DICE_STYLES[did];
                  const selected = did === diceStyleId;
                  return (
                    <button
                      key={did}
                      type="button"
                      onMouseEnter={() => onHoverDice(did)}
                      onFocus={() => onHoverDice(did)}
                      onClick={() => onSelectDice(did)}
                      className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                        selected
                          ? 'bg-amber-500/25 border-amber-300 text-amber-100 ring-1 ring-amber-300/60'
                          : 'bg-[#28140c] border-amber-500/25 text-amber-200/85 hover:border-amber-400/75 hover:bg-[#361b10]'
                      }`}>
                      <div className="flex items-center gap-1">
                        <DiceFacePreviewSvg value={1} diceStyle={ds} size={22} />
                        <DiceFacePreviewSvg value={6} diceStyle={ds} size={22} />
                      </div>
                      <div className="text-[10px] font-extrabold leading-tight text-center truncate w-full">
                        {ds.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* === 4. 12 FREE COMMERCIAL MUSIC TRACKS + LIVE SFX AUDITION BAR === */}
          {activeTab === 'music' && (
            <div className="flex flex-col gap-2">
              {/* Live Sound Effects Audition Strip for the current Theme */}
              <div className="p-2 rounded-xl bg-[#2a150d] border border-amber-400/35 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Test {activeSkin.name} SFX
                  </span>
                  <button
                    type="button"
                    onClick={onToggleMusicMute}
                    className="px-2 py-0.5 rounded-md bg-[#3c1e12] border border-amber-400/40 text-[10px] font-bold text-amber-100 flex items-center gap-1">
                    {musicMuted ? <VolumeX size={11} /> : <Volume2 size={11} />}
                    <span>{musicMuted ? 'Unmute Track' : 'Mute Track'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ['diceRoll', 'Dice'],
                      ['hop', 'Hop'],
                      ['capture', 'Capture'],
                      ['finish', 'Crown'],
                    ] as const
                  ).map(([cue, label]) => (
                    <button
                      key={cue}
                      type="button"
                      onClick={() => onTestSfxCue(cue)}
                      className="py-1.5 px-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-100 text-[10px] font-bold flex items-center justify-center gap-1">
                      <Zap size={10} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 12 Royalty-Free Music Cards with Animated Playing Indicator */}
              <div className="grid grid-cols-2 gap-1.5">
                {MUSIC_TRACK_ORDER.map((mid) => {
                  const mt = MUSIC_CATALOG[mid];
                  const selected = mid === musicTrackId;
                  return (
                    <button
                      key={mid}
                      type="button"
                      onClick={() => onSelectMusic(mid)}
                      className={`px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-all ${
                        selected
                          ? 'bg-amber-500/25 border-amber-300 text-amber-100 ring-1 ring-amber-300/60'
                          : 'bg-[#28140c] border-amber-500/25 text-amber-200/85 hover:border-amber-400/75 hover:bg-[#361b10]'
                      }`}>
                      <span
                        className="w-7 h-7 rounded-lg border border-white/75 shrink-0 flex items-center justify-center"
                        style={{
                          background: `linear-gradient(135deg, ${mt.swatchA}, ${mt.swatchB})`,
                        }}>
                        {selected && !musicMuted ? (
                          <span className="flex items-end gap-[2px] h-3">
                            <span className="w-[2.5px] h-2 bg-white rounded-full animate-pulse" />
                            <span className="w-[2.5px] h-3 bg-white rounded-full animate-bounce" />
                            <span className="w-[2.5px] h-1.5 bg-white rounded-full animate-pulse" />
                          </span>
                        ) : (
                          <Play size={11} className="text-white" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold truncate">
                          {mt.name}
                        </div>
                        <div className="text-[9px] text-amber-200/75 truncate">
                          {mt.vibe}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          </div>
        </div>
      </OrnateFrame>
    </div>
  );
}
