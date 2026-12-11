import React from 'react';
import type {BoardSkinConfig} from './constants';
import type {FactionId} from './types';

/**
 * Custom engraved geometric sigil for each of the 4 Ludo factions:
 * 0 = Ruby Crown (Sovereign Diadem), 1 = Emerald Guard (Aegis Bastion),
 * 2 = Sapphire Fox (Astral Compass Blade), 3 = Amber Swift (Solar Wing).
 */
export function FactionSigil({
  faction,
  color = 'currentColor',
  size = 13,
}: {
  faction: FactionId;
  color?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0">
      {faction === 0 && (
        <path
          d="M3 18L5 8L9.5 12L12 5L14.5 12L19 8L21 18H3ZM5 20H19"
          fill={color}
          stroke={color}
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      )}
      {faction === 1 && (
        <path
          d="M12 3L19 6.5V12.5C19 16.8 15.8 20 12 21.5C8.2 20 5 16.8 5 12.5V6.5L12 3ZM12 7.5L8.5 12L12 16.5L15.5 12L12 7.5Z"
          fill={color}
          fillRule="evenodd"
        />
      )}
      {faction === 2 && (
        <path
          d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"
          fill={color}
        />
      )}
      {faction === 3 && (
        <path
          d="M12 3L14.2 8.2L19.8 6.8L16.5 11.6L21.5 14.5L15.8 15.5L16.2 21L12 17.2L7.8 21L8.2 15.5L2.5 14.5L7.5 11.6L4.2 6.8L9.8 8.2L12 3Z"
          fill={color}
        />
      )}
    </svg>
  );
}

/** Art-Deco Celestial Filigree SVG corner bracket ornament. */
function CornerFiligree({
  position,
  color,
}: {
  position: 'tl' | 'tr' | 'bl' | 'br';
  color: string;
}) {
  const posClass =
    position === 'tl'
      ? 'top-1 left-1'
      : position === 'tr'
        ? 'top-1 right-1 scale-x-[-1]'
        : position === 'bl'
          ? 'bottom-1 left-1 scale-y-[-1]'
          : 'bottom-1 right-1 scale-x-[-1] scale-y-[-1]';

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 28 28"
      fill="none"
      className={`absolute ${posClass} pointer-events-none opacity-85`}>
      <path
        d="M2 16V8L8 2H16"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="square"
      />
      <path
        d="M5 13V9L9 5H13"
        stroke={color}
        strokeWidth="1"
        strokeOpacity="0.65"
      />
      <polygon points="8,8 10.6,5.4 13.2,8 10.6,10.6" fill={color} />
      <circle cx="3.5" cy="19.5" r="1.3" fill={color} fillOpacity="0.7" />
      <circle cx="19.5" cy="3.5" r="1.3" fill={color} fillOpacity="0.7" />
    </svg>
  );
}

/**
 * One button and panel trim for every table look, so the menus never change colour
 * with the table (warm gold, like Carrom Pool's buttons).
 */
export const UI_CHROME = {metalTrimColor: '#e9a23b', metalTrimLight: '#ffd98a'} as const;

/**
 * Chamfered octagonal-cut Relic UI Frame that dynamically adapts its metallic
 * engraving borders, sheen, and backdrop tone to the active 3D tabletop skin.
 */
export function OrnateFrame({
  skin,
  accentOverride,
  bgOverride,
  className = '',
  children,
}: {
  skin: BoardSkinConfig;
  accentOverride?: string;
  bgOverride?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const trim = accentOverride ?? skin.metalTrimColor;
  const trimL = skin.metalTrimLight;
  const bg = bgOverride ?? '#24110a';

  return (
    <div
      className={`relative p-[2px] shadow-[0_24px_65px_rgba(0,0,0,0.88)] ${className}`}
      style={{
        clipPath:
          'polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px), 0 16px)',
        background: `${trim}b3`,
      }}>
      <div
        className="relative w-full h-full flex flex-col overflow-y-auto max-h-[calc(100dvh-20px)]"
        style={{
          clipPath:
            'polygon(15px 0, calc(100% - 15px) 0, 100% 15px, 100% calc(100% - 15px), calc(100% - 15px) 100%, 15px 100%, 0 calc(100% - 15px), 0 15px)',
          background: `${bg}f7`,
        }}>
        {/* Engraved corner brackets */}
        <CornerFiligree position="tl" color={trimL} />
        <CornerFiligree position="tr" color={trimL} />
        <CornerFiligree position="bl" color={trimL} />
        <CornerFiligree position="br" color={trimL} />

        {/* Subtle horizontal celestial hairline accent at top */}
        <div
          className="absolute top-2 inset-x-10 h-px pointer-events-none opacity-25"
          style={{
            background: `linear-gradient(90deg, transparent, ${trimL}, transparent)`,
          }}
        />
        {children}
      </div>
    </div>
  );
}

/**
 * Chamfered metallic Relic Button — replaces plain rounded buttons with
 * crisp beveled jewel-and-brass geometry that responds to the active theme.
 */
export function RelicButton({
  skin,
  variant = 'secondary',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  skin: BoardSkinConfig;
  variant?: 'primary' | 'secondary' | 'active';
}) {
  const isPrimary = variant === 'primary';
  const isActive = variant === 'active';
  const trim = skin.metalTrimColor;
  const trimL = skin.metalTrimLight;

  return (
    <button
      {...rest}
      className={`relative group transition-transform active:scale-[0.97] ${className}`}
      style={{
        clipPath:
          'polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%)',
        background: isPrimary
          ? 'linear-gradient(180deg, #fff1bd 0%, #b65d07 100%)'
          : isActive
            ? 'linear-gradient(180deg, #fff1bd 0%, #e9a23b 100%)'
            : 'linear-gradient(180deg, #ffd98a 0%, #b8691c 100%)',
        padding: '2px',
      }}>
      <span
        className={`w-full h-full min-h-[44px] px-4 py-2 flex items-center justify-center text-center leading-tight gap-2 font-extrabold tracking-wide transition-colors ${
          isPrimary
            ? 'text-[#3a1800]'
            : 'text-amber-50 group-hover:text-white'
        }`}
        style={{
          clipPath:
            'polygon(9px 0, calc(100% - 9px) 0, 100% 50%, calc(100% - 9px) 100%, 9px 100%, 0 50%)',
          background: isPrimary
            ? 'linear-gradient(180deg, #ffe58a 0%, #ffc233 44%, #f7980f 56%, #e57c06 100%)'
            : isActive
              ? 'linear-gradient(180deg, #c06a2c 0%, #9a4c1c 48%, #7a3812 52%, #5e290c 100%)'
              : 'linear-gradient(180deg, #8f4a22 0%, #723718 48%, #5c2a10 52%, #47200b 100%)',
          textShadow: isPrimary ? '0 1px 0 rgba(255, 240, 190, 0.6)' : '0 1px 1px rgba(0, 0, 0, 0.55)',
        }}>
        {children}
      </span>
    </button>
  );
}

/**
 * Kinetic Celestial Astrolabe ROLL DICE Trigger:
 * Features rotating concentric engraved brass rings, radial degree ticks,
 * and a pulsing jewel core for a truly bespoke tabletop feel.
 */
export function AstrolabeRollButton({
  skin,
  onClick,
  label = 'ROLL',
  sub = 'TAP OR SPACE',
}: {
  skin: BoardSkinConfig;
  onClick: () => void;
  label?: string;
  sub?: string;
}) {
  const trim = skin.metalTrimColor;
  const trimL = skin.metalTrimLight;
  const accent = skin.factionColors[0].primary;

  return (
    <button
      id="roll"
      aria-label={label === 'ROLL' ? 'Roll the dice' : label}
      type="button"
      onClick={onClick}
      className="relative group min-w-[196px] min-h-[54px] px-7 py-2.5 flex items-center justify-center gap-3 active:scale-95 transition-transform touch-none"
      style={{
        clipPath:
          'polygon(18px 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 18px 100%, 0 50%)',
        background: 'linear-gradient(180deg, #fff1bd 0%, #b65d07 100%)',
        boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
        padding: '2px',
      }}>
      <span
        className="w-full h-full px-5 py-2 flex items-center justify-center gap-2.5 relative overflow-hidden"
        style={{
          clipPath:
            'polygon(17px 0, calc(100% - 17px) 0, 100% 50%, calc(100% - 17px) 100%, 17px 100%, 0 50%)',
          background: 'linear-gradient(180deg, #ffe58a 0%, #ffc233 44%, #f7980f 56%, #e57c06 100%)',
        }}>
        {/* Spinning Mini Astrolabe Emblem */}
        <svg
          width="24"
          height="24"
          viewBox="0 0 28 28"
          className="shrink-0 animate-[spin_9s_linear_infinite]">
          <circle
            cx="14"
            cy="14"
            r="11.5"
            fill="none"
            stroke="#221007"
            strokeWidth="1.6"
            strokeDasharray="3 2.2"
          />
          <polygon
            points="14,3 17,11 25,14 17,17 14,25 11,17 3,14 11,11"
            fill="#221007"
          />
          <circle cx="14" cy="14" r="3.4" fill={accent} stroke={trimL} strokeWidth="1.2" />
        </svg>

        <span className="flex flex-col items-start leading-none">
          <span
            className="text-sm font-black tracking-[0.14em] text-[#1a0b05]"
            style={{fontFamily: "'Cinzel', Georgia, serif"}}>
            {label}
          </span>
          <span className="text-[8.5px] font-extrabold uppercase tracking-[0.2em] text-[#3a1d0b]/85 mt-0.5">
            {sub}
          </span>
        </span>
      </span>
    </button>
  );
}
