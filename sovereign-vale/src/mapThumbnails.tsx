import React, {useId} from 'react';
import {MapTypeId, TERRAIN_DEFS} from './constants';

const GRASS = TERRAIN_DEFS.grass.minimapColor;
const RIDGE = '#6E8C54';
const FOREST = TERRAIN_DEFS.forest.minimapColor;
const SAND = TERRAIN_DEFS.sand.minimapColor;
const SHALLOWS = TERRAIN_DEFS.shallows.minimapColor;
const COASTAL = TERRAIN_DEFS.coastal_water.minimapColor;
const DEEP = TERRAIN_DEFS.deep_water.minimapColor;
const GOLD = '#EAB308';
const STONE = '#A8A29E';
const FISH = '#E6EEF0';

export const MapThumbnail: React.FC<{
  mapType: MapTypeId;
  width?: number;
  className?: string;
}> = ({mapType, width = 120, className = ''}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `sv-map-clip-${uid}`;
  const height = Math.round(width * 0.5);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 120 60"
      role="img"
      aria-label={`${mapType} minimap preview`}
      className={`shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)] ${className}`}>
      <defs>
        <clipPath id={clipId}>
          <polygon points="60,0 120,30 60,60 0,30" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect width="120" height="60" fill="#14110E" />
        <g transform="matrix(0.6,0.3,-0.6,0.3,60,0)">
          {mapType === 'highland_steppe' && (
            <>
              <rect width="100" height="100" fill={GRASS} />
              <ellipse cx="50" cy="50" rx="28" ry="15" transform="rotate(-45 50 50)" fill={RIDGE} />
              <circle cx="15" cy="18" r="11" fill={FOREST} />
              <circle cx="30" cy="12" r="8" fill={FOREST} />
              <circle cx="85" cy="82" r="11" fill={FOREST} />
              <circle cx="70" cy="88" r="8" fill={FOREST} />
              <circle cx="52" cy="15" r="7" fill={FOREST} />
              <circle cx="48" cy="85" r="7" fill={FOREST} />
              <circle cx="46" cy="48" r="3" fill={GOLD} />
              <circle cx="54" cy="52" r="2.6" fill={GOLD} />
              <circle cx="38" cy="58" r="2.5" fill={STONE} />
              <circle cx="62" cy="42" r="2.5" fill={STONE} />
            </>
          )}

          {mapType === 'deepwood_pass' && (
            <>
              <rect width="100" height="100" fill={FOREST} />
              <line x1="18" y1="82" x2="82" y2="18" stroke={GRASS} strokeWidth="9" strokeLinecap="round" />
              <path d="M18 82 Q24 26 82 18" fill="none" stroke={GRASS} strokeWidth="8.5" strokeLinecap="round" />
              <path d="M18 82 Q76 74 82 18" fill="none" stroke={GRASS} strokeWidth="8.5" strokeLinecap="round" />
              <circle cx="20" cy="80" r="16" fill={GRASS} />
              <circle cx="80" cy="20" r="16" fill={GRASS} />
              <circle cx="50" cy="50" r="12" fill={GRASS} />
              <circle cx="48" cy="49" r="3" fill={GOLD} />
              <circle cx="53" cy="52" r="2.8" fill={GOLD} />
              <circle cx="30" cy="30" r="2.4" fill={STONE} />
              <circle cx="70" cy="70" r="2.4" fill={STONE} />
            </>
          )}

          {mapType === 'walled_courtyard' && (
            <>
              <rect width="100" height="100" fill={GRASS} />
              <circle cx="10" cy="10" r="11" fill={FOREST} />
              <circle cx="90" cy="90" r="11" fill={FOREST} />
              <circle cx="50" cy="50" r="18" fill={RIDGE} />
              <rect
                x="7"
                y="67"
                width="26"
                height="26"
                rx="2"
                fill="none"
                stroke={STONE}
                strokeWidth="3"
              />
              <rect
                x="67"
                y="7"
                width="26"
                height="26"
                rx="2"
                fill="none"
                stroke={STONE}
                strokeWidth="3"
              />
              <circle cx="46" cy="48" r="3" fill={GOLD} />
              <circle cx="54" cy="52" r="3" fill={GOLD} />
              <circle cx="52" cy="44" r="2.6" fill={STONE} />
              <circle cx="48" cy="56" r="2.6" fill={STONE} />
            </>
          )}

          {mapType === 'inland_sound' && (
            <>
              <rect width="100" height="100" fill={GRASS} />
              <ellipse cx="52" cy="54" rx="28" ry="24" transform="rotate(-25 52 54)" fill={SAND} />
              <ellipse cx="52" cy="54" rx="24" ry="20" transform="rotate(-25 52 54)" fill={COASTAL} />
              <ellipse cx="52" cy="54" rx="14" ry="11" transform="rotate(-25 52 54)" fill={DEEP} />
              <circle cx="14" cy="24" r="9" fill={FOREST} />
              <circle cx="86" cy="76" r="9" fill={FOREST} />
              <circle cx="46" cy="51" r="1.8" fill={FISH} />
              <circle cx="58" cy="56" r="1.8" fill={FISH} />
              <circle cx="50" cy="60" r="1.6" fill={FISH} />
              <circle cx="38" cy="36" r="2.6" fill={GOLD} />
              <circle cx="72" cy="68" r="2.5" fill={STONE} />
            </>
          )}

          {mapType === 'twin_fords' && (
            <>
              <rect width="100" height="100" fill={GRASS} />
              <line x1="-8" y1="-8" x2="108" y2="108" stroke={SAND} strokeWidth="20" />
              <line x1="-8" y1="-8" x2="108" y2="108" stroke={COASTAL} strokeWidth="14" />
              <line x1="15" y1="31" x2="31" y2="15" stroke={SHALLOWS} strokeWidth="7" />
              <line x1="42" y1="58" x2="58" y2="42" stroke={SHALLOWS} strokeWidth="8" />
              <line x1="69" y1="85" x2="85" y2="69" stroke={SHALLOWS} strokeWidth="7" />
              <circle cx="50" cy="50" r="6" fill={SAND} />
              <circle cx="50" cy="50" r="4.2" fill={GRASS} />
              <circle cx="50" cy="50" r="2.2" fill={GOLD} />
              <circle cx="14" cy="52" r="8" fill={FOREST} />
              <circle cx="86" cy="48" r="8" fill={FOREST} />
            </>
          )}

          {mapType === 'archipelago_isles' && (
            <>
              <rect width="100" height="100" fill={DEEP} />
              <circle cx="20" cy="80" r="20" fill={COASTAL} />
              <circle cx="80" cy="20" r="20" fill={COASTAL} />
              <circle cx="50" cy="50" r="14" fill={COASTAL} />
              <circle cx="22" cy="24" r="13" fill={COASTAL} />
              <circle cx="78" cy="76" r="13" fill={COASTAL} />

              <circle cx="20" cy="80" r="15" fill={SAND} />
              <circle cx="20" cy="80" r="12" fill={GRASS} />
              <circle cx="80" cy="20" r="15" fill={SAND} />
              <circle cx="80" cy="20" r="12" fill={GRASS} />

              <circle cx="50" cy="50" r="9.5" fill={SAND} />
              <circle cx="50" cy="50" r="7" fill={GRASS} />
              <circle cx="22" cy="24" r="8.5" fill={SAND} />
              <circle cx="22" cy="24" r="6.2" fill={GRASS} />
              <circle cx="78" cy="76" r="8.5" fill={SAND} />
              <circle cx="78" cy="76" r="6.2" fill={GRASS} />

              <circle cx="50" cy="50" r="2.6" fill={GOLD} />
              <circle cx="22" cy="24" r="2.2" fill={GOLD} />
              <circle cx="78" cy="76" r="2.2" fill={STONE} />
              <circle cx="64" cy="44" r="1.8" fill={FISH} />
              <circle cx="36" cy="58" r="1.8" fill={FISH} />
            </>
          )}

          {/* Starting Keep markers */}
          <rect x="14" y="78" width="7" height="7" rx="1" fill="#F5E6C8" stroke="#1A1511" strokeWidth="1.2" />
          <rect x="79" y="15" width="7" height="7" rx="1" fill="#F5E6C8" stroke="#1A1511" strokeWidth="1.2" />
        </g>
      </g>

      <polygon
        points="60,0.9 118.6,30 60,59.1 1.4,30"
        fill="none"
        stroke="#C89B49"
        strokeWidth="1.5"
      />
    </svg>
  );
};
