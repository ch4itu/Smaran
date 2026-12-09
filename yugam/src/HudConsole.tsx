import {
  Activity,
  Clock,
  Heart,
  Home,
  RotateCw,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import React, {useState} from 'react';
import {
  ARCH_SET_DEFS,
  BUILDING_DEFS,
  BuildingTypeId,
  computeMatchFormatInfo,
  CostBundle,
  ERA_DEFS,
  EraIndex,
  GAME_MODE_DEFS,
  GameModeId,
  getTeamBadgeLabel,
  HOUSE_DEFS,
  HouseId,
  MAP_DEFS,
  MapTypeId,
  TEAM_COLOR_DEFS,
  TeamColorId,
  TeamId,
  TECH_DEFS,
  TechId,
  THEME,
  UNIT_DEFS,
  UnitTypeId,
  VictoryConditionId,
} from './constants';
import {
  canAfford,
  canAdvanceEra,
  getBuildingTrainableUnits,
  getEffectiveBuildingCost,
  getEffectiveUnitCost,
  getEffectiveUnitStats,
  getFaction,
  getFactionCrownstoneCount,
  getFactionScore,
  getTeamKey,
  getTeamLabel,
  getTransportCapacity,
  isAllied,
  isCrownGuardActive,
  isInfiniteResources,
} from './gameEngine';
import {getDiplomacyRole} from './gameRenderer';
import {
  BuildingEntity,
  CommandTargetMode,
  FactionId,
  FormationType,
  MinimapFilterMode,
  NEUTRAL_FACTION,
  getLocalFactionId,
  ResourceType,
  UnitEntity,
  UnitStance,
  WorldState,
} from './gameTypes';
import {formatTime} from './utils/helper';

export const HouseCrest: React.FC<{house: HouseId; size?: number}> = ({
  house,
  size = 24,
}) => {
  const def = HOUSE_DEFS[house];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className="shrink-0"
      aria-hidden="true">
      <path
        d="M16 2 L28 6.5 L26 20 C25 25 20.5 28.5 16 30 C11.5 28.5 7 25 6 20 L4 6.5 Z"
        fill="#1A140E"
        stroke={def.accentColor}
        strokeWidth="2.2"
      />
      {def.crestKind === 'stagbow' && (
        <g stroke={def.accentColor} strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M12 8 C19 10 19 22 12 24" />
          <line x1="12" y1="8" x2="12" y2="24" stroke="#FDE68A" strokeWidth="1.2" />
          <line x1="9" y1="16" x2="22" y2="16" stroke="#F5E6C8" strokeWidth="1.8" />
          <polyline points="19,13 23,16 19,19" stroke="#F5E6C8" strokeWidth="1.8" />
        </g>
      )}
      {def.crestKind === 'ironaxe' && (
        <g stroke={def.accentColor} strokeWidth="1.8" fill={def.accentColor}>
          <line x1="11" y1="23" x2="21" y2="9" stroke="#F5E6C8" strokeWidth="2.2" />
          <path d="M17 9 C22 8 24 12 22 16 L17 13 Z" />
          <path d="M10 11 L15 15 L12 18 L8 14 Z" fill="#FDE68A" stroke="none" />
        </g>
      )}
      {def.crestKind === 'windhorse' && (
        <g stroke={def.accentColor} strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M9 12 Q16 7 23 12" />
          <path d="M8 17 Q16 12 24 17" stroke="#FDE68A" />
          <path d="M10 22 Q16 18 22 22" />
        </g>
      )}
      {def.crestKind === 'longship' && (
        <g stroke={def.accentColor} strokeWidth="1.8" fill="none" strokeLinecap="round">
          <path d="M8 20 Q16 25 24 20 L22 16 L10 16 Z" fill={`${def.accentColor}33`} />
          <line x1="16" y1="8" x2="16" y2="18" stroke="#F5E6C8" strokeWidth="1.8" />
          <path d="M11 10 L21 10 L20 15 L12 15 Z" fill="#FDE68A" stroke={def.accentColor} strokeWidth="1.2" />
          <path d="M23 17 Q26 12 23 9" stroke="#FDE68A" strokeWidth="1.8" />
        </g>
      )}
      {def.crestKind === 'bastion' && (
        <g stroke={def.accentColor} strokeWidth="1.8" fill="none">
          <polygon points="16,7 22,12 20,22 16,25 12,22 10,12" fill={`${def.accentColor}33`} />
          <line x1="16" y1="7" x2="16" y2="25" stroke="#FDE68A" strokeWidth="1.6" />
          <line x1="10.5" y1="14" x2="21.5" y2="14" stroke="#FDE68A" strokeWidth="1.6" />
        </g>
      )}
      {def.crestKind === 'sunlotus' && (
        <g stroke={def.accentColor} strokeWidth="1.6" fill="none" strokeLinejoin="round">
          <circle cx="16" cy="14" r="4.2" fill="#FDE68A" stroke={def.accentColor} />
          <path d="M16 7 L19 12 L24 14 L19 17 L16 23 L13 17 L8 14 L13 12 Z" fill={`${def.accentColor}44`} />
          <path d="M10 22 Q16 26 22 22" stroke="#FDE68A" strokeWidth="1.8" />
        </g>
      )}
      {def.crestKind === 'sunstep' && (
        <g stroke={def.accentColor} strokeWidth="1.6" fill="none" strokeLinejoin="round">
          <path d="M8 23 L8 19 L11 19 L11 15 L14 15 L14 11 L18 11 L18 15 L21 15 L21 19 L24 19 L24 23 Z" fill={`${def.accentColor}40`} />
          <circle cx="16" cy="8.5" r="2.2" fill="#FDE68A" stroke="none" />
          <line x1="12" y1="20.5" x2="20" y2="20.5" stroke="#FDE68A" strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
};

export const FullscreenIcon: React.FC<{active: boolean; size?: number}> = ({
  active,
  size = 15,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true">
    {active ? (
      <>
        <polyline points="7,3 7,7 3,7" />
        <polyline points="13,3 13,7 17,7" />
        <polyline points="7,17 7,13 3,13" />
        <polyline points="13,17 13,13 17,13" />
      </>
    ) : (
      <>
        <polyline points="3,7 3,3 7,3" />
        <polyline points="17,7 17,3 13,3" />
        <polyline points="3,13 3,17 7,17" />
        <polyline points="17,13 17,17 13,17" />
      </>
    )}
  </svg>
);

export interface DiplomacyRow {
  id: FactionId;
  isHuman: boolean;
  isLocalPlayer?: boolean;
  name: string;
  house: HouseId;
  team: TeamId;
  color: TeamColorId;
  score: number;
  eliminated: boolean;
  alliedWithPlayer: boolean;
  hasSovereign: boolean;
}

export interface HudSnapshot {
  wood: number;
  food: number;
  gold: number;
  stone: number;
  popCurrent: number;
  popCap: number;
  era: number;
  elapsedTime: number;
  idleSettlers: number;
  idleMilitary: number;
  militaryCount: number;
  playerTeamCrownstones: number;
  anyCrownstonesHeld: boolean;
  crownstoneHolderTeam: string | null;
  crownstoneHolderIsPlayerTeam: boolean;
  crownstoneCountdown: number;
  monumentHolderTeam: string | null;
  monumentHolderIsPlayerTeam: boolean;
  monumentCountdown: number;
  treatyRemaining: number;
  timeLimitRemaining: number;
  victoryCondition: VictoryConditionId;
  infiniteResources: boolean;
  allowCheats: boolean;
  playerColor: TeamColorId;
  mapType: MapTypeId;
  mapWidth: number;
  mapHeight: number;
  gameMode: GameModeId;
  hasKeepHall: boolean;
  keepRallyHornActive: boolean;
  hasPlayerSovereign: boolean;
  playerSpectating: boolean;
  spyRevealTimer: number;
  spyNetworkCooldown: number;
  formation: FormationType;
  minimapFilter: MinimapFilterMode;
  commandMode: CommandTargetMode;
  diplomacyColors: boolean;
  diplomacyRows: DiplomacyRow[];
  livingAlliesCount: number;
  teamMessages: Array<{
    id: string;
    senderLabel: string;
    color: string;
    text: string;
    alpha: number;
  }>;
  selectedUnits: UnitEntity[];
  selectedBuilding: BuildingEntity | null;
  selectedBuildings: BuildingEntity[];
  placementType: BuildingTypeId | null;
  alertBanner: {text: string; color: string} | null;
}

export const DiplomacyBadgePill: React.FC<{
  world: WorldState;
  faction: FactionId;
  compact?: boolean;
}> = ({world, faction, compact = false}) => {
  const role = getDiplomacyRole(world, faction);
  const label =
    role === 'you'
      ? 'YOU'
      : role === 'ally'
        ? 'ALLY'
        : role === 'enemy'
          ? 'ENEMY'
          : 'NEUTRAL';
  const cls =
    role === 'you'
      ? 'bg-[#8F261A]/30 border-[#C89B49] text-[#E8C87A]'
      : role === 'ally'
        ? 'bg-amber-400/25 border-yellow-300 text-yellow-200'
        : role === 'enemy'
          ? 'bg-red-600/35 border-red-400 text-red-200'
          : 'bg-[#362B20]/60 border-slate-500 text-[#EAE0CC]';
  return (
    <span
      className={`${
        compact ? 'px-1 py-0 text-[8px]' : 'px-1.5 py-0.5 text-[9px]'
      } rounded border font-black uppercase tracking-wider leading-none shrink-0 ${cls}`}>
      {label}
    </span>
  );
};

function getDiplomacyBarBg(world: WorldState, faction: FactionId): string {
  const role = getDiplomacyRole(world, faction);
  if (role === 'you') return '#10B981';
  if (role === 'ally') return 'linear-gradient(90deg, #38BDF8 0%, #FACC15 100%)';
  if (role === 'enemy') return '#EF4444';
  return '#EAB308';
}

export const TeamCommsFeed: React.FC<{
  messages: HudSnapshot['teamMessages'];
}> = ({messages}) => {
  if (messages.length === 0) return null;
  return (
    <div
      className="flex flex-col gap-1 pointer-events-none select-none max-w-[248px] sm:max-w-[330px]"
      style={{fontFamily: THEME.fontBody}}>
      {messages.slice(-3).map((m) => (
        <div
          key={m.id}
          style={{opacity: Math.max(0, Math.min(1, m.alpha))}}
          className="px-2.5 py-1 rounded-md bg-[#1B150F]/85 border border-[#B48A3E]/65 shadow-md text-[10px] sm:text-xs leading-snug backdrop-blur-[2px] transition-opacity duration-150">
          <span className="font-bold" style={{color: m.color}}>
            {m.senderLabel}:{' '}
          </span>
          <span className="text-[#F5E6C8]">{m.text}</span>
        </div>
      ))}
    </div>
  );
};

export const AlliesCommandDropdown: React.FC<{
  livingAlliesCount: number;
  onDefendBase: () => void;
  onJointAttack: () => void;
  onRequestTribute: (res: ResourceType) => void;
  onSendTribute: (res: ResourceType) => void;
  onStartTrade: () => void;
  onClose: () => void;
}> = ({
  livingAlliesCount,
  onDefendBase,
  onJointAttack,
  onRequestTribute,
  onSendTribute,
  onStartTrade,
  onClose,
}) => {
  const [tributeMode, setTributeMode] = useState<'request' | 'gift'>('request');

  return (
    <div
      className="w-[266px] sm:w-[296px] max-w-[calc(100vw-16px)] max-h-[calc(100dvh-160px)] overflow-y-auto touch-auto bg-[#1B150F]/95 border-2 border-[#C89B49] rounded-xl p-2.5 shadow-2xl text-[#F5E6C8] flex flex-col gap-2 pointer-events-auto"
      style={{fontFamily: THEME.fontBody}}>
      <div className="flex items-center justify-between border-b border-[#4D3D2D]/80 pb-1.5">
        <div className="flex items-center gap-1.5">
          <Shield size={14} className="text-[#E8C87A]" />
          <span
            className="text-xs font-bold tracking-wider uppercase text-[#EAB308]"
            style={{fontFamily: THEME.fontDisplay}}>
            Allied Commands ({livingAlliesCount})
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Allied Commands"
          className="w-7 h-7 rounded bg-[#2E2318] hover:bg-[#362B20] border border-[#634F3A] flex items-center justify-center text-[#EAE0CC]">
          <X size={14} />
        </button>
      </div>

      {/* 1. Defend My Base & 2. Joint Attack */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onDefendBase}
          className="min-h-[40px] px-2 py-1.5 rounded-lg bg-gradient-to-b from-[#332717] to-[#22190F] hover:from-[#44341E] border border-[#B48A3E]/85 text-[#E8C87A] text-[11px] font-bold flex flex-col items-center justify-center leading-tight active:scale-95 transition-transform">
          <span>Defend My Base</span>
          <span className="text-[9px] text-[#D4C3A6] font-normal">Rally Aid</span>
        </button>
        <button
          type="button"
          onClick={onJointAttack}
          className="min-h-[40px] px-2 py-1.5 rounded-lg bg-gradient-to-b from-[#3B2114] to-[#27150D] hover:from-[#4C2A19] border border-[#EA580C]/80 text-[#FDBA74] text-[11px] font-bold flex flex-col items-center justify-center leading-tight active:scale-95 transition-transform">
          <span>Joint Attack</span>
          <span className="text-[9px] text-[#D4C3A6] font-normal">Push Flare/Foe</span>
        </button>
      </div>

      {/* 3. Request / Send Tribute */}
      <div className="bg-[#241C14] border border-[#4D3D2D]/90 rounded-lg p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
            Tribute Exchange
          </span>
          <div className="flex rounded overflow-hidden border border-[#B48A3E]/70">
            <button
              type="button"
              onClick={() => setTributeMode('request')}
              className={`px-2 py-0.5 text-[9px] font-black transition-colors ${
                tributeMode === 'request'
                  ? 'bg-[#B48A3E] text-[#1A120A]'
                  : 'bg-[#1B150F] text-[#D4C3A6] hover:bg-[#261E16]'
              }`}>
              Request 200
            </button>
            <button
              type="button"
              onClick={() => setTributeMode('gift')}
              className={`px-2 py-0.5 text-[9px] font-black transition-colors ${
                tributeMode === 'gift'
                  ? 'bg-[#8F261A] text-[#FFF6DC]'
                  : 'bg-[#1B150F] text-[#D4C3A6] hover:bg-[#261E16]'
              }`}>
              Gift 100
            </button>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              {id: 'food', label: 'Food', color: 'text-rose-300 border-rose-500/50'},
              {id: 'wood', label: 'Wood', color: 'text-lime-300 border-lime-500/50'},
              {id: 'gold', label: 'Gold', color: 'text-yellow-300 border-yellow-500/50'},
              {id: 'stone', label: 'Stone', color: 'text-[#EAE0CC] border-slate-400/50'},
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() =>
                tributeMode === 'request'
                  ? onRequestTribute(r.id)
                  : onSendTribute(r.id)
              }
              className={`min-h-[34px] px-1 py-1 rounded bg-[#1B150F] hover:bg-[#2E2318] border ${r.color} text-[10px] font-bold active:scale-95 transition-transform`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Start Trade */}
      <button
        type="button"
        onClick={onStartTrade}
        className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-gradient-to-b from-[#332712] to-[#211A0C] hover:from-[#433317] border border-[#EAB308]/80 text-[#FEF08A] text-[11px] font-bold flex items-center justify-between active:scale-95 transition-transform">
        <span>Start Mutual Trade</span>
        <span className="text-[9px] text-amber-200/90 font-normal">
          Wagons &amp; Brigs (+30%G)
        </span>
      </button>
    </div>
  );
};

export const DiplomacyScoresWidget: React.FC<{
  rows: DiplomacyRow[];
  crownGuard: boolean;
}> = ({rows, crownGuard}) => {
  if (rows.length === 0) return null;
  const sorted = [...rows].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    return b.score - a.score;
  });

  return (
    <div
      className="w-[215px] sm:w-[244px] max-h-[210px] overflow-y-auto touch-auto bg-[#1B150F]/90 border border-[#B48A3E]/80 rounded-lg p-1.5 shadow-xl backdrop-blur-sm pointer-events-auto"
      style={{fontFamily: THEME.fontBody}}>
      <div className="flex items-center justify-between px-1 pb-1 mb-1 border-b border-[#4D3D2D]/80 text-[9px] uppercase tracking-wider font-bold text-[#EAB308]">
        <span>Diplomacy &amp; Scores</span>
        <span className="text-[#A6947A]">{rows.length} Realms</span>
      </div>
      <div className="flex flex-col gap-1">
        {sorted.map((r) => {
          const col = TEAM_COLOR_DEFS[r.color];
          const teamTag = getTeamBadgeLabel(r.team);
          return (
            <div
              key={r.id}
              className={`flex items-center justify-between gap-1 px-1.5 py-0.5 rounded border text-[10px] ${
                r.eliminated
                  ? 'bg-[#18130E]/60 border-[#3A2E22] opacity-55'
                  : r.isHuman
                    ? 'bg-[#241C14] border-[#C89B49]/60'
                    : r.alliedWithPlayer
                      ? 'bg-[#251D14]/95 border-[#C89B49]/65'
                      : 'bg-[#241C14]/85 border-[#4D3D2D]/70'
              }`}>
              <div className="flex items-center gap-1 min-w-0 flex-1">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                  style={{backgroundColor: col.primary}}
                />
                <span
                  className={`font-bold truncate ${
                    r.eliminated ? 'line-through text-[#A6947A]' : 'text-[#F5E6C8]'
                  }`}>
                  {r.isHuman && r.name && r.name !== 'You'
                    ? r.name
                    : HOUSE_DEFS[r.house].shortName}
                  {r.isLocalPlayer ? ' (You)' : ''}
                </span>
                {crownGuard && !r.eliminated && r.hasSovereign && (
                  <span title="High Sovereign Alive" className="text-[10px] shrink-0">
                    👑
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={`px-1 py-0.5 rounded text-[8px] font-black leading-none ${
                    r.team === 'FFA'
                      ? 'bg-[#362B20] text-[#EAE0CC]'
                      : r.alliedWithPlayer
                        ? 'bg-[#8F261A]/30 text-[#E8C87A]'
                        : 'bg-amber-900/50 text-amber-200'
                  }`}>
                  {teamTag}
                </span>
                <span className="font-mono font-bold text-[10px] text-[#FDE68A] w-9 text-right">
                  {r.score}
                </span>
                <span
                  title={r.eliminated ? 'Defeated' : 'Alive'}
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    r.eliminated ? 'bg-red-500' : 'bg-emerald-400'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

function formatCost(cost: CostBundle): string {
  const parts: string[] = [];
  if (cost.food) parts.push(`${cost.food}F`);
  if (cost.wood) parts.push(`${cost.wood}W`);
  if (cost.gold) parts.push(`${cost.gold}G`);
  if (cost.stone) parts.push(`${cost.stone}S`);
  return parts.join(' ');
}

interface CommandItem {
  id: string;
  label: string;
  sub?: string;
  eraLockLabel?: string;
  hotkey?: string;
  tooltip: string;
  disabled?: boolean;
  active?: boolean;
  accent?: 'teal' | 'brass' | 'danger' | 'neutral';
  onClick: () => void;
}

interface BottomConsoleProps {
  world: WorldState;
  snapshot: HudSnapshot;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement>;
  buildTab: 'civic' | 'military';
  setBuildTab: (t: 'civic' | 'military') => void;
  onStartPlacement: (type: BuildingTypeId) => void;
  onCancelPlacement: () => void;
  onTrainUnit: (buildings: BuildingEntity[], type: UnitTypeId) => void;
  onResearchTech: (b: BuildingEntity, techId: TechId) => void;
  onAdvanceEra: (b: BuildingEntity) => void;
  onRallyHorn: (b: BuildingEntity) => void;
  onActivateSpyNetwork: () => void;
  onUngarrison: (b: BuildingEntity) => void;
  onTrade: (res: 'wood' | 'food' | 'stone', mode: 'buy' | 'sell') => void;
  onSetStance: (stance: UnitStance) => void;
  onSetFormation: (formation: FormationType) => void;
  onSetCommandMode: (mode: CommandTargetMode) => void;
  onTriggerGarrison: () => void;
  onToggleGateLock: () => void;
  onSetMinimapFilter: (filter: MinimapFilterMode) => void;
  onToggleDiplomacyColors: () => void;
  onToggleFlareMode: () => void;
  onTogglePack: () => void;
  onToggleAutoScout: () => void;
  onDetonatePowderSkiff: () => void;
  onUngarrisonRam: (ram: UnitEntity) => void;
  onUnloadBarge: (barge: UnitEntity) => void;
  onScuttle: () => void;
  onSelectSingleUnit: (id: string) => void;
  onMinimapPointer: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  showTouchControls: boolean;
  isPortrait: boolean;
  touchDragMode: 'pan' | 'select';
  onToggleTouchDragMode: () => void;
  onJumpToKeep: () => void;
  onCycleIdleSettler: () => void;
  onSelectAllMilitary: () => void;
  onToggleKeepRallyHorn: () => void;
  onClearSelection: () => void;
  portraitMinimapExpanded: boolean;
  onTogglePortraitMinimap: () => void;
}

export const BottomConsole: React.FC<BottomConsoleProps> = ({
  world,
  snapshot,
  minimapCanvasRef,
  buildTab,
  setBuildTab,
  onStartPlacement,
  onCancelPlacement,
  onTrainUnit,
  onResearchTech,
  onAdvanceEra,
  onRallyHorn,
  onActivateSpyNetwork,
  onUngarrison,
  onTrade,
  onSetStance,
  onSetFormation,
  onSetCommandMode,
  onTriggerGarrison,
  onToggleGateLock,
  onSetMinimapFilter,
  onToggleDiplomacyColors,
  onToggleFlareMode,
  onTogglePack,
  onToggleAutoScout,
  onDetonatePowderSkiff,
  onUngarrisonRam,
  onUnloadBarge,
  onScuttle,
  onSelectSingleUnit,
  onMinimapPointer,
  showTouchControls,
  isPortrait,
  touchDragMode,
  onToggleTouchDragMode,
  onJumpToKeep,
  onCycleIdleSettler,
  onSelectAllMilitary,
  onToggleKeepRallyHorn,
  onClearSelection,
  portraitMinimapExpanded,
  onTogglePortraitMinimap,
}) => {
  const [hoverTip, setHoverTip] = useState<string | null>(null);
  const [wharfPage, setWharfPage] = useState<'vessels' | 'upgrades'>('vessels');
  const [forgePage, setForgePage] = useState<'weapons' | 'armor'>('weapons');
  const playerFaction = world.factions[getLocalFactionId(world)];
  const commands: CommandItem[] = [];

  const selUnits = snapshot.selectedUnits;
  const selBuildings = snapshot.selectedBuildings;
  const selBuilding = selBuildings[0] ?? snapshot.selectedBuilding;
  const hasSettler = selUnits.some((u) => u.type === 'settler');
  const hasFishingSkiff = selUnits.some((u) => u.type === 'fishingSkiff');
  const hasPowderExplosive = selUnits.some(
    (u) => u.type === 'powderSkiff' || u.type === 'powderSapper',
  );
  const hasCatapult = selUnits.some((u) => u.type === 'catapult');
  const hasOutrider = selUnits.some((u) => u.type === 'outrider');
  const firstRamWithUnits = selUnits.find(
    (u) => u.type === 'ironcladRam' && u.garrisonedUnitIds.length > 0,
  );
  const firstBargeWithUnits = selUnits.find(
    (u) => u.type === 'transportBarge' && u.garrisonedUnitIds.length > 0,
  );

  if (snapshot.placementType) {
    commands.push({
      id: 'cancel_place',
      label: 'Cancel Build',
      sub: showTouchControls ? 'Tap Cancel' : 'Esc / Tap',
      tooltip: 'Cancel current structure placement',
      accent: 'danger',
      onClick: onCancelPlacement,
    });
  } else if (hasSettler) {
    // Civic / Military build menu toggle (Hotkeys B / V)
    commands.push({
      id: 'tab_civic',
      label: showTouchControls ? 'Civic Bld' : 'Civic (B)',
      sub: buildTab === 'civic' ? 'Active' : 'Econ',
      active: buildTab === 'civic',
      accent: 'brass',
      tooltip: 'Economic, storage, and research structures (Hotkey: B). Hold Ctrl or Shift while placing to chain multiple buildings!',
      onClick: () => setBuildTab('civic'),
    });
    commands.push({
      id: 'tab_mil',
      label: showTouchControls ? 'Military Bld' : 'Military (V)',
      sub: buildTab === 'military' ? 'Active' : 'Defense',
      active: buildTab === 'military',
      accent: 'teal',
      tooltip: 'Military halls, towers & walls (Hotkey: V). Hold Ctrl or Shift to multi-build, or click-drag Fences/Walls in a line!',
      onClick: () => setBuildTab('military'),
    });

    const bldList = (Object.keys(BUILDING_DEFS) as BuildingTypeId[]).filter(
      (bt) => BUILDING_DEFS[bt].buildCategory === buildTab && (bt !== 'keepHall' || playerFaction.era >= 2),
    );
    for (const bt of bldList) {
      const def = BUILDING_DEFS[bt];
      const effCost = getEffectiveBuildingCost(world, getLocalFactionId(world), bt);
      const locked = playerFaction.era < def.era;
      const affordable = isInfiniteResources(world) || canAfford(playerFaction, effCost);
      commands.push({
        id: `build_${bt}`,
        label: def.shortName,
        sub: formatCost(effCost),
        eraLockLabel: locked ? ERA_DEFS[def.era].shortName : undefined,
        disabled: locked || !affordable,
        tooltip: `${def.name} (${formatCost(effCost)})${locked ? ` [Requires ${ERA_DEFS[def.era].name}]` : ''}: ${def.tooltip}`,
        accent: locked ? 'neutral' : 'teal',
        onClick: () => onStartPlacement(bt),
      });
    }
  } else if (selBuilding && selBuilding.faction === getLocalFactionId(world) && selBuilding.built) {
    const bDef = BUILDING_DEFS[selBuilding.type];
    const isWharf = selBuilding.type === 'timberWharf';
    const isForge = selBuilding.type === 'forgeworks';

    // Timber Wharf 2-page toggle (Vessels vs Upgrades) keeps the 3x5 grid super crisp
    if (isWharf) {
      commands.push({
        id: 'wharf_page_toggle',
        label: wharfPage === 'vessels' ? 'Upgrades →' : '← Vessels',
        sub: wharfPage === 'vessels' ? 'Tech & Tiers' : 'Train Fleet',
        active: wharfPage === 'upgrades',
        accent: 'brass',
        tooltip:
          wharfPage === 'vessels'
            ? 'Switch to Timber Wharf Naval Technologies & Ship Line Upgrades'
            : 'Return to Timber Wharf Vessel Training Deck',
        onClick: () =>
          setWharfPage((p) => (p === 'vessels' ? 'upgrades' : 'vessels')),
      });
    }

    // Armorer Forgeworks clean Weapons / Armor tab toggle across all 15 upgrades (3 tiers x 5 lines)
    if (isForge) {
      commands.push({
        id: 'forge_weapons_tab',
        label: 'Weapons',
        sub: 'Melee & Rng',
        active: forgePage === 'weapons',
        accent: 'brass',
        tooltip: 'View 3-tier Melee Attack & Ranged Attack/Range upgrades',
        onClick: () => setForgePage('weapons'),
      });
      commands.push({
        id: 'forge_armor_tab',
        label: 'Armor',
        sub: 'Inf/Cav/Rng',
        active: forgePage === 'armor',
        accent: 'teal',
        tooltip: 'View 3-tier Infantry, Cavalry & Ranged Armor upgrades',
        onClick: () => setForgePage('armor'),
      });
    }

    // Unit training buttons (House-specific Citadel Unique Unit + House/Joinery discounts)
    const trainList =
      isWharf && wharfPage === 'upgrades'
        ? []
        : getBuildingTrainableUnits(world, getLocalFactionId(world), selBuilding.type);
    if (trainList.length > 0) {
      for (const ut of trainList) {
        const uDef = UNIT_DEFS[ut];
        const stats = getEffectiveUnitStats(world, getLocalFactionId(world), ut);
        const effCost = getEffectiveUnitCost(world, getLocalFactionId(world), ut);
        const eraLocked = playerFaction.era < uDef.era;
        const techLocked = Boolean(uDef.requiresTech && !playerFaction.techs[uDef.requiresTech]);
        const locked = eraLocked || techLocked;
        const affordable = isInfiniteResources(world) || canAfford(playerFaction, effCost);
        const lockLabel =
          !eraLocked && techLocked && uDef.requiresTech
            ? `Req: ${TECH_DEFS[uDef.requiresTech].shortName}`
            : formatCost(effCost);
        commands.push({
          id: `train_${ut}`,
          label: stats.name,
          sub: lockLabel,
          eraLockLabel: eraLocked ? ERA_DEFS[uDef.era].shortName : undefined,
          disabled: locked || !affordable,
          tooltip: `${stats.name} (${formatCost(effCost)})${selBuildings.length > 1 ? ` · Queues evenly across ${selBuildings.length} buildings` : ''}${eraLocked ? ` [Requires ${ERA_DEFS[uDef.era].name}]` : ''}${techLocked && uDef.requiresTech ? ` [Requires ${TECH_DEFS[uDef.requiresTech].name} at Academy]` : ''}: ${uDef.counterHint}`,
          accent: 'teal',
          onClick: () =>
            onTrainUnit(
              selBuildings.length > 0 ? selBuildings : [selBuilding],
              ut,
            ),
        });
      }
    }

    // Highland Citadel Spy Network tech in Crown Guard mode (400G, repeatable after cooldown)
    if (selBuilding.type === 'citadel' && isCrownGuardActive(world)) {
      const activeSecs = Math.ceil(snapshot.spyRevealTimer);
      const cdSecs = Math.ceil(snapshot.spyNetworkCooldown);
      const canSpy = cdSecs <= 0 && playerFaction.resources.gold >= 400;
      commands.push({
        id: 'spy_network',
        label: 'Spy Network',
        sub:
          activeSecs > 0
            ? `Live ${activeSecs}s`
            : cdSecs > 0
              ? `CD ${cdSecs}s`
              : '400G',
        disabled: !canSpy,
        active: activeSecs > 0,
        accent: 'brass',
        tooltip:
          'Spy Network (400G, repeatable): Flashes a pulsing golden beacon on the rival High Sovereign on the minimap and clears Fog of War around them for 8 seconds!',
        onClick: onActivateSpyNetwork,
      });
    }

    // Fortress Gate Lock / Unlock toggle
    if (selBuilding.type === 'fortressGate') {
      const isLocked = Boolean(selBuilding.gateLocked);
      commands.push({
        id: 'gate_lock_toggle',
        label: isLocked ? 'Unlock Gate' : 'Lock Gate',
        sub: isLocked ? 'Locked' : 'Auto-Open',
        active: isLocked,
        accent: isLocked ? 'danger' : 'brass',
        tooltip: isLocked
          ? 'Unlock Fortress Gate so friendly and allied units may pass through automatically'
          : 'Lock Fortress Gate with an iron bar to block ALL passage (including allies) until unlocked',
        onClick: onToggleGateLock,
      });
    }

    // Keep Hall special actions: Era Advancement & Rally Horn
    if (selBuilding.type === 'keepHall') {
      const eraCheck = canAdvanceEra(world, getLocalFactionId(world));
      if (eraCheck.nextEra !== null) {
        const nextDef = ERA_DEFS[eraCheck.nextEra];
        commands.push({
          id: 'era_advance',
          label: `→ ${nextDef.shortName}`,
          sub: formatCost(nextDef.cost),
          disabled: !eraCheck.ok,
          accent: 'brass',
          tooltip: eraCheck.ok
            ? `Advance to ${nextDef.name} (${formatCost(nextDef.cost)})`
            : `${nextDef.name}: ${eraCheck.reason}`,
          onClick: () => onAdvanceEra(selBuilding),
        });
      }
      commands.push({
        id: 'rally_horn',
        label: selBuilding.rallyHornActive ? 'All Clear' : 'Rally Horn',
        sub: selBuilding.rallyHornActive ? 'Back to Work' : 'Recall All',
        active: selBuilding.rallyHornActive,
        accent: 'brass',
        tooltip: selBuilding.rallyHornActive
          ? 'Sound All Clear: Ungarrison all sheltered Settlers and return them straight to their previous work tasks'
          : 'Sound Rally Horn: Recall nearby Settlers (within 16 tiles) into Keep Hall to shelter & fire arrows (saves their tasks)',
        onClick: () => onRallyHorn(selBuilding),
      });
    }

    // Garrison release
    if (selBuilding.garrisonedUnitIds.length > 0) {
      commands.push({
        id: 'ungarrison',
        label: 'Ungarrison',
        sub: `${selBuilding.garrisonedUnitIds.length} Inside`,
        accent: 'teal',
        tooltip: 'Release all garrisoned units from this structure',
        onClick: () => onUngarrison(selBuilding),
      });
    }

    // Trade Post buy/sell
    if (selBuilding.type === 'tradePost') {
      const tp = world.tradePrices;
      for (const res of ['wood', 'food', 'stone'] as const) {
        const buyCost = Math.round(tp[res] * 1.2);
        const sellEarn = Math.max(20, Math.round(tp[res] * 0.78));
        commands.push({
          id: `buy_${res}`,
          label: `Buy ${res[0].toUpperCase()}${res.slice(1)}`,
          sub: `${buyCost}G → 100`,
          disabled: playerFaction.resources.gold < buyCost,
          accent: 'brass',
          tooltip: `Purchase 100 ${res} for ${buyCost} Gold`,
          onClick: () => onTrade(res, 'buy'),
        });
        commands.push({
          id: `sell_${res}`,
          label: `Sell ${res[0].toUpperCase()}${res.slice(1)}`,
          sub: `100 → ${sellEarn}G`,
          disabled: playerFaction.resources[res] < 100,
          accent: 'teal',
          tooltip: `Sell 100 ${res} for ${sellEarn} Gold`,
          onClick: () => onTrade(res, 'sell'),
        });
      }
    }

    // Research upgrades (tabbed for Forgeworks & Timber Wharf, inline for other structures)
    if (bDef.researches && (!isWharf || wharfPage === 'upgrades')) {
      for (const tid of bDef.researches) {
        if (isForge) {
          const isWeaponTech = tid.startsWith('meleeAtk') || tid.startsWith('rangedAtk');
          if (forgePage === 'weapons' && !isWeaponTech) continue;
          if (forgePage === 'armor' && isWeaponTech) continue;
        }
        const tDef = TECH_DEFS[tid];
        if (playerFaction.techs[tid] || playerFaction.researchingTechs[tid]) continue;
        if (tDef.requires && !playerFaction.techs[tDef.requires]) continue;
        const locked = playerFaction.era < tDef.era;
        const affordable = isInfiniteResources(world) || canAfford(playerFaction, tDef.cost);
        commands.push({
          id: `tech_${tid}`,
          label: tDef.shortName,
          sub: formatCost(tDef.cost),
          eraLockLabel: locked ? ERA_DEFS[tDef.era].shortName : undefined,
          disabled: locked || !affordable,
          accent: 'brass',
          tooltip: `${tDef.name} (${formatCost(tDef.cost)})${locked ? ` [Requires ${ERA_DEFS[tDef.era].name}]` : ''}: ${tDef.effect}`,
          onClick: () => onResearchTech(selBuilding, tid),
        });
      }
    }

    commands.push({
      id: 'scuttle_bld',
      label: 'Scuttle',
      sub: showTouchControls ? '' : 'Del',
      accent: 'danger',
      tooltip: 'Demolish this structure',
      onClick: onScuttle,
    });
  } else if (selUnits.length > 0 && selUnits[0].faction === getLocalFactionId(world)) {
    const curStance = selUnits[0].stance;
    // 4 Classic RTS Stances
    commands.push({
      id: 'stance_agg',
      label: 'Aggressive',
      sub: 'Pursue',
      active: curStance === 'aggressive',
      accent: 'teal',
      tooltip: 'Aggressive Stance: Pursue and engage hostile units within Line of Sight',
      onClick: () => onSetStance('aggressive'),
    });
    commands.push({
      id: 'stance_def',
      label: 'Defensive',
      sub: 'Guard',
      active: curStance === 'defensive',
      accent: 'teal',
      tooltip: 'Defensive Stance: Engage nearby foes, then return to guard position',
      onClick: () => onSetStance('defensive'),
    });
    commands.push({
      id: 'stance_hold',
      label: 'Hold Pos',
      sub: 'Stand',
      active: curStance === 'hold',
      accent: 'brass',
      tooltip: 'Hold Position: Never chase; attack only hostile targets within range',
      onClick: () => onSetStance('hold'),
    });
    commands.push({
      id: 'stance_no_attack',
      label: 'No Attack',
      sub: 'Passive',
      active: curStance === 'noAttack',
      accent: 'neutral',
      tooltip: 'No Attack Stance: Ignore nearby enemies unless explicitly ordered to attack',
      onClick: () => onSetStance('noAttack'),
    });

    // Tactical Orders: Attack-Move (A), Patrol (Z), Garrison (G)
    commands.push({
      id: 'cmd_atk_move',
      label: showTouchControls ? 'Atk-Move' : 'Atk-Move (A)',
      sub:
        snapshot.commandMode === 'attackMove'
          ? showTouchControls
            ? 'Tap Map'
            : 'Click Map'
          : 'Engage',
      active: snapshot.commandMode === 'attackMove',
      accent: 'danger',
      tooltip: showTouchControls
        ? 'Attack-Move: Tap destination to march and auto-engage enemies along the way'
        : 'Attack-Move (Hotkey: A): March to destination and auto-engage enemies along the way',
      onClick: () =>
        onSetCommandMode(snapshot.commandMode === 'attackMove' ? 'none' : 'attackMove'),
    });

    // 4 Classic RTS Unit Formations
    commands.push({
      id: 'form_line',
      label: 'Line',
      sub: 'Ranks',
      active: snapshot.formation === 'line',
      accent: 'teal',
      tooltip: 'Line Formation: Melee vanguard in front, ranged & support ranks behind',
      onClick: () => onSetFormation('line'),
    });
    commands.push({
      id: 'form_box',
      label: 'Box',
      sub: 'Protect',
      active: snapshot.formation === 'box',
      accent: 'brass',
      tooltip: 'Box Formation: Armored perimeter shielding ranged units, Lorekeepers & High Sovereign inside',
      onClick: () => onSetFormation('box'),
    });
    commands.push({
      id: 'form_staggered',
      label: 'Staggered',
      sub: 'Spread',
      active: snapshot.formation === 'staggered',
      accent: 'brass',
      tooltip: 'Staggered Formation: Spaced checkerboard reducing Stone Hurler & Bombard splash damage',
      onClick: () => onSetFormation('staggered'),
    });
    commands.push({
      id: 'form_flank',
      label: 'Flank',
      sub: 'Split',
      active: snapshot.formation === 'flank',
      accent: 'teal',
      tooltip: 'Flank Formation: Splits squad into left and right flanking wings around a central gap',
      onClick: () => onSetFormation('flank'),
    });

    commands.push({
      id: 'cmd_patrol',
      label: showTouchControls ? 'Patrol' : 'Patrol (Z)',
      sub:
        snapshot.commandMode === 'patrol'
          ? showTouchControls
            ? 'Tap Map'
            : 'Click Map'
          : 'Route',
      active: snapshot.commandMode === 'patrol',
      accent: 'teal',
      tooltip: showTouchControls
        ? 'Patrol: Tap destination to march back and forth engaging foes encountered'
        : 'Patrol (Hotkey: Z): Continuously march back and forth between start and target, engaging foes encountered',
      onClick: () =>
        onSetCommandMode(snapshot.commandMode === 'patrol' ? 'none' : 'patrol'),
    });

    if (selUnits.some((u) => UNIT_DEFS[u.type].domain === 'land' && UNIT_DEFS[u.type].category !== 'siege')) {
      commands.push({
        id: 'cmd_garrison',
        label: showTouchControls ? 'Garrison' : 'Garrison (G)',
        sub:
          snapshot.commandMode === 'garrison'
            ? showTouchControls
              ? 'Tap Bld'
              : 'Click Bld'
            : 'Shelter',
        active: snapshot.commandMode === 'garrison',
        accent: 'brass',
        tooltip: showTouchControls
          ? 'Garrison: Tap a Keep Hall, Citadel, Stone Spire, or Transport Barge to shelter units'
          : 'Garrison (Hotkey: G): Shelter units inside a Keep Hall, Citadel, Stone Spire, or Transport Barge',
        onClick: onTriggerGarrison,
      });
    }

    if (hasOutrider) {
      const scoutingNow = selUnits.some(
        (u) => u.type === 'outrider' && u.order.type === 'autoScout',
      );
      commands.push({
        id: 'auto_scout',
        label: scoutingNow ? 'Stop Scout' : 'Auto-Scout',
        sub: scoutingNow ? 'Roaming' : 'Explore Map',
        active: scoutingNow,
        accent: 'teal',
        tooltip:
          'Automatically roam unexplored and dimmed map regions while retreating from heavy danger',
        onClick: onToggleAutoScout,
      });
    }
    if (hasFishingSkiff) {
      const weirDef = BUILDING_DEFS.fishWeir;
      const canWeir = isInfiniteResources(world) || canAfford(playerFaction, weirDef.cost);
      commands.push({
        id: 'build_fish_weir',
        label: 'Fish Weir',
        sub: formatCost(weirDef.cost),
        disabled: !canWeir,
        accent: 'brass',
        tooltip: `${weirDef.name} (${formatCost(weirDef.cost)}): ${weirDef.tooltip}`,
        onClick: () => onStartPlacement('fishWeir'),
      });
    }
    if (hasPowderExplosive) {
      commands.push({
        id: 'detonate_powder',
        label: 'Detonate',
        sub: 'Powder Blast',
        accent: 'danger',
        tooltip: 'Immediately ignite powder kegs for massive demolition splash damage against nearby buildings & enemies',
        onClick: onDetonatePowderSkiff,
      });
    }
    if (hasCatapult) {
      const firstCat = selUnits.find((u) => u.type === 'catapult');
      commands.push({
        id: 'pack_toggle',
        label: firstCat?.packed ? 'Unpack' : 'Pack Up',
        sub: firstCat?.packed ? 'Deploy Siege' : 'Mobilize',
        accent: 'brass',
        tooltip: 'Unpack Counterweight Catapult to fire long-range boulders, or pack to move',
        onClick: onTogglePack,
      });
    }
    if (firstRamWithUnits) {
      commands.push({
        id: 'ungarrison_ram',
        label: 'Unload Ram',
        sub: `${firstRamWithUnits.garrisonedUnitIds.length} Infantry`,
        accent: 'teal',
        tooltip: 'Disembark infantry sheltered inside Ironclad Ram',
        onClick: () => onUngarrisonRam(firstRamWithUnits),
      });
    }
    if (firstBargeWithUnits) {
      const bargeCap = getTransportCapacity(world, getLocalFactionId(world));
      commands.push({
        id: 'unload_barge',
        label: 'Unload',
        sub: `${firstBargeWithUnits.garrisonedUnitIds.length}/${bargeCap} Cargo`,
        accent: 'brass',
        tooltip: 'Sail to nearest shore and disembark all land units aboard Transport Barge',
        onClick: () => onUnloadBarge(firstBargeWithUnits),
      });
    }
    if (selUnits.some((u) => u.type !== 'highSovereign')) {
      commands.push({
        id: 'scuttle_unit',
        label: 'Scuttle',
        sub: showTouchControls ? '' : 'Del',
        accent: 'danger',
        tooltip: 'Dismiss selected units',
        onClick: onScuttle,
      });
    }
  }

  const hasContextualSelection =
    snapshot.placementType !== null || selUnits.length > 0 || selBuilding !== null;

  const renderCommandBtn = (cmd: CommandItem, portraitTile = false) => {
    const bg = cmd.active
      ? 'bg-[#8F261A]/30 border-[#C89B49] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]'
      : cmd.accent === 'brass'
        ? 'bg-gradient-to-b from-[#322717] to-[#211A0F] border-[#B48A3E]/90 hover:from-[#40321C] text-[#FDE68A]'
        : cmd.accent === 'danger'
          ? 'bg-gradient-to-b from-[#3A1B1F] to-[#261215] border-red-700/80 hover:from-red-900/60 text-red-200'
          : 'bg-gradient-to-b from-[#2E2318] to-[#201810] border-[#634F3A]/90 hover:border-[#C89B49] hover:from-[#3D2E1F] text-[#F5E6C8]';
    const minHClass = portraitTile
      ? 'min-h-[44px] px-2 py-1'
      : showTouchControls
        ? 'min-h-[44px] px-1.5 py-1'
        : 'min-h-[34px] sm:min-h-[36px] px-1.5 py-0.5';
    return (
      <button
        key={cmd.id}
        type="button"
        disabled={cmd.disabled}
        onMouseEnter={() => setHoverTip(cmd.tooltip)}
        onMouseLeave={() => setHoverTip(null)}
        onClick={cmd.onClick}
        className={`${minHClass} relative rounded border text-left flex flex-col justify-between transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ${bg} ${
          cmd.eraLockLabel
            ? 'opacity-65 cursor-not-allowed'
            : cmd.disabled
              ? 'opacity-40 cursor-not-allowed'
              : 'cursor-pointer active:scale-95'
        }`}>
        <div className="flex items-start justify-between gap-0.5 w-full min-w-0">
          <span
            className={`${
              showTouchControls || portraitTile ? 'text-[10px] sm:text-[11px]' : 'text-[9px] sm:text-[10px]'
            } font-bold leading-tight truncate flex-1 min-w-0`}>
            {cmd.label}
          </span>
          {cmd.eraLockLabel && (
            <span className="px-1 py-[1px] rounded bg-[#2A1E0E]/95 border border-[#C89B49] text-[#FDE68A] text-[7px] sm:text-[8px] font-black uppercase tracking-tight leading-none shrink-0">
              {cmd.eraLockLabel}
            </span>
          )}
        </div>
        {cmd.sub && (
          <span className="text-[8px] sm:text-[9px] text-[#D4C3A6] leading-none truncate w-full">
            {cmd.sub}
          </span>
        )}
      </button>
    );
  };

  if (isPortrait) {
    return (
      <div
        className="w-full shrink-0 bg-gradient-to-b from-[#241B12] to-[#130E0A] border-t-2 border-[#C89B49] text-[#F5E6C8] select-none z-20 relative shadow-[inset_0_1px_0_rgba(253,230,138,0.28)]"
        style={{fontFamily: THEME.fontBody}}>
        {/* COLLAPSIBLE CORNER MINIMAP (tucked bottom-right directly above drawer / quick-action bar) */}
        <div
          className="absolute right-2 bottom-[calc(100%+6px)] z-20 pointer-events-auto"
          onPointerDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}>
          {portraitMinimapExpanded ? (
            <div className="bg-[#130E0A]/95 border-2 border-[#C89B49] rounded-xl p-1.5 shadow-2xl flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  {(
                    [
                      {id: 'normal', label: 'Norm'},
                      {id: 'combat', label: 'Cmbt'},
                      {id: 'econ', label: 'Econ'},
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSetMinimapFilter(f.id)}
                      className={`min-h-[30px] px-1.5 rounded border text-[9px] font-black uppercase ${
                        snapshot.minimapFilter === f.id
                          ? 'bg-[#C89B49] border-[#FEF08A] text-[#1A120A]'
                          : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6]'
                      }`}>
                      {f.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={onToggleDiplomacyColors}
                    aria-label="Toggle Diplomacy Colors"
                    title="Diplomacy Colors (You: Teal • Allies: Gold • Enemies: Red)"
                    className={`min-h-[30px] px-1.5 rounded border text-[9px] font-black uppercase flex items-center justify-center ${
                      snapshot.diplomacyColors
                        ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                        : 'bg-[#241C14] border-[#B48A3E]/70 text-[#FDE68A]'
                    }`}>
                    <Shield size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleFlareMode}
                    className={`min-h-[30px] px-1.5 rounded border text-[9px] font-black uppercase ${
                      snapshot.commandMode === 'flare'
                        ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC] animate-pulse'
                        : 'bg-[#2A1F10] border-[#EAB308]/80 text-[#FEF08A]'
                    }`}>
                    FLARE
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onTogglePortraitMinimap}
                  aria-label="Collapse Minimap"
                  title="Collapse Minimap"
                  className="min-w-[34px] min-h-[30px] rounded bg-[#2E2318] border border-[#B48A3E]/80 text-[#FDE68A] text-xs font-black flex items-center justify-center active:scale-95">
                  ▼
                </button>
              </div>
              <canvas
                ref={minimapCanvasRef}
                width={176}
                height={132}
                onPointerDown={(e) => {
                  if (e.currentTarget.isConnected) {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {}
                  }
                  onMinimapPointer(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons > 0 || e.pointerType === 'touch') onMinimapPointer(e);
                }}
                className="w-[172px] h-[128px] cursor-crosshair touch-none self-center rounded"
              />
            </div>
          ) : hasContextualSelection ? (
            <button
              type="button"
              onClick={onTogglePortraitMinimap}
              aria-label="Expand Minimap"
              className="min-h-[40px] px-2.5 py-1 rounded-lg bg-[#130E0A]/92 border border-[#C89B49] text-[#FDE68A] text-[10px] font-black shadow-xl flex items-center gap-1.5 active:scale-95">
              <span>Map</span>
              <span className="text-[#E8C87A]">▲</span>
            </button>
          ) : (
            <div className="bg-[#130E0A]/92 border border-[#C89B49]/90 rounded-lg p-0.5 shadow-xl flex flex-col items-end">
              <button
                type="button"
                onClick={onTogglePortraitMinimap}
                aria-label="Expand Minimap"
                className="w-full min-h-[26px] px-1.5 flex items-center justify-between gap-1 text-[9px] font-black uppercase text-[#FDE68A] border-b border-[#B48A3E]/40">
                <span>Map</span>
                <span className="text-[#E8C87A]">▲</span>
              </button>
              <canvas
                ref={minimapCanvasRef}
                width={112}
                height={84}
                onPointerDown={(e) => {
                  if (e.currentTarget.isConnected) {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {}
                  }
                  onMinimapPointer(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons > 0 || e.pointerType === 'touch') onMinimapPointer(e);
                }}
                className="w-[88px] h-[66px] cursor-crosshair touch-none rounded-b"
              />
            </div>
          )}
        </div>

        {/* SMART CONTEXTUAL SLIDE-UP COMMAND DRAWER (opens ONLY when unit/squad/building/placement is selected) */}
        {hasContextualSelection && (
          <div className="w-full bg-[#1A140E]/98 border-b border-[#B48A3E]/70 flex flex-col">
            {/* Compact Selection Summary Header + 1-Tap X Close Button */}
            <div className="flex items-center justify-between gap-2 px-2 py-1 bg-[#241C14] border-b border-[#4D3D2D]/80">
              <div className="flex-1 min-w-0">
                {snapshot.placementType ? (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FDE68A] truncate">
                    <span>Place: {BUILDING_DEFS[snapshot.placementType].name}</span>
                    <span className="text-[10px] text-[#D4C3A6] font-normal">
                      · Tap valid ground
                    </span>
                  </div>
                ) : selUnits.length === 1 ? (
                  <CompactPortraitUnitSummary world={world} unit={selUnits[0]} />
                ) : selUnits.length > 1 ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-[#F5E6C8] whitespace-nowrap">
                      Squad ({selUnits.length})
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#1B150F] border border-[#C89B49]/70 text-[9px] font-bold uppercase text-[#E8C87A]">
                      {selUnits[0].stance}
                    </span>
                  </div>
                ) : selBuildings.length > 1 ? (
                  <div className="flex items-center gap-2 text-xs font-bold text-[#F5E6C8] truncate">
                    <span>
                      {BUILDING_DEFS[selBuildings[0].type].name} &times;{selBuildings.length}
                    </span>
                    <span className="text-[10px] text-[#FDE68A]">
                      Q:{selBuildings.reduce((s, b) => s + b.queue.length, 0)}
                    </span>
                  </div>
                ) : selBuilding ? (
                  <CompactPortraitBuildingSummary world={world} building={selBuilding} />
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="Close Command Drawer"
                title="Dismiss Selection"
                className="shrink-0 min-w-[40px] min-h-[36px] rounded-lg bg-[#2E2318] hover:bg-[#362B20] border border-[#B48A3E]/70 text-[#F5E6C8] flex items-center justify-center active:scale-95">
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Contextual Command Grid */}
            {commands.length > 0 && (
              <div
                className="max-h-[112px] overflow-y-auto p-1.5"
                style={{touchAction: 'pan-y'}}>
                <div className="grid grid-cols-3 gap-1.5">
                  {commands.slice(0, 15).map((cmd) => renderCommandBtn(cmd, true))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SINGLE-ROW BOTTOM QUICK-ACTION BAR (5 thumb buttons, >=44px tap targets) */}
        <div className="w-full grid grid-cols-5 gap-1 px-1.5 py-1.5">
          <button
            type="button"
            onClick={onToggleTouchDragMode}
            className={`min-h-[44px] px-1 rounded-lg border font-black text-[10px] leading-tight flex flex-col items-center justify-center active:scale-95 transition-colors ${
              touchDragMode === 'select'
                ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                : 'bg-[#241C14] border-[#C89B49] text-[#FDE68A]'
            }`}>
            <span>{touchDragMode === 'select' ? 'Box' : 'Pan'}</span>
            <span
              className={`text-[8px] font-semibold ${
                touchDragMode === 'select' ? 'text-[#24190E]' : 'text-[#E8C87A]'
              }`}>
              {touchDragMode === 'select' ? 'Select' : 'Drag'}
            </span>
          </button>

          <button
            type="button"
            onClick={onJumpToKeep}
            disabled={!snapshot.hasKeepHall}
            className={`min-h-[44px] px-1 rounded-lg border font-bold text-[10px] leading-tight flex flex-col items-center justify-center active:scale-95 transition-colors ${
              snapshot.hasKeepHall
                ? 'bg-[#231D12] border-[#B48A3E]/85 text-[#FDE68A]'
                : 'bg-[#241C14] border-[#4D3D2D] text-[#84735D] opacity-50'
            }`}>
            <span>Keep</span>
            <span className="text-[8px] text-[#D4C3A6] font-normal">Hall</span>
          </button>

          <button
            type="button"
            onClick={onCycleIdleSettler}
            className={`min-h-[44px] px-1 rounded-lg border font-bold text-[10px] leading-tight flex flex-col items-center justify-center active:scale-95 transition-colors relative ${
              snapshot.idleSettlers > 0
                ? 'bg-amber-500/30 border-amber-400 text-amber-100 animate-pulse'
                : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6]'
            }`}>
            <span>Idle</span>
            <span className="text-[9px] font-black">{snapshot.idleSettlers}</span>
          </button>

          <button
            type="button"
            onClick={onSelectAllMilitary}
            className="min-h-[44px] px-1 rounded-lg border bg-[#8F261A]/20 border-[#C89B49]/80 text-[#E8C87A] font-bold text-[10px] leading-tight flex flex-col items-center justify-center active:scale-95 transition-colors">
            <span>Mil</span>
            <span className="text-[9px] font-black">{snapshot.militaryCount}</span>
          </button>

          <button
            type="button"
            onClick={onToggleKeepRallyHorn}
            disabled={!snapshot.hasKeepHall}
            className={`min-h-[44px] px-1 rounded-lg border font-bold text-[10px] leading-tight flex flex-col items-center justify-center active:scale-95 transition-colors ${
              !snapshot.hasKeepHall
                ? 'bg-[#241C14] border-[#4D3D2D] text-[#84735D] opacity-50'
                : snapshot.keepRallyHornActive
                  ? 'bg-[#EAB308] border-[#FEF08A] text-[#1A120A] animate-pulse'
                  : 'bg-[#2A2013] border-[#B48A3E]/80 text-[#FEF08A]'
            }`}>
            <span>{snapshot.keepRallyHornActive ? 'Clear' : 'Horn'}</span>
            <span
              className={`text-[8px] font-normal ${
                snapshot.keepRallyHornActive ? 'text-[#24190E]' : 'text-amber-200/80'
              }`}>
              {snapshot.keepRallyHornActive ? 'Work' : 'Rally'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full shrink-0 bg-gradient-to-b from-[#241B12] to-[#130E0A] border-t-2 border-[#C89B49] text-[#F5E6C8] select-none z-20 relative shadow-[inset_0_1px_0_rgba(253,230,138,0.28)]"
      style={{fontFamily: THEME.fontBody}}>
      {/* Hover Tooltip Strip */}
      {hoverTip && (
        <div className="absolute -top-7 left-2 right-2 pointer-events-none flex justify-start">
          <div className="bg-[#1B150F]/95 border border-[#C89B49] px-2.5 py-0.5 rounded text-[11px] text-[#F5E6C8] shadow-lg truncate max-w-full">
            {hoverTip}
          </div>
        </div>
      )}

      <div
        className={`grid grid-cols-[minmax(0,1.45fr)_minmax(0,1.1fr)_auto] gap-1.5 sm:gap-2 px-1.5 sm:px-2.5 py-1.5 ${
          showTouchControls
            ? 'h-[112px] sm:h-[140px] [@media(max-height:450px)]:h-[92px]'
            : 'h-[104px] sm:h-[138px] [@media(max-height:450px)]:h-[86px]'
        } items-stretch`}>
        {/* SECTION 1: Carved-Oak & Brass Command Icon Grid */}
        <div
          className="bg-[#1B140E] border border-[#B48A3E]/70 rounded p-1 overflow-y-auto shadow-[inset_0_2px_4px_rgba(0,0,0,0.55),inset_0_-1px_0_rgba(255,255,255,0.06)]"
          style={{touchAction: 'pan-y'}}>
          {commands.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[10px] sm:text-xs text-[#A6947A] text-center px-2">
              {showTouchControls
                ? 'Tap a Settler, Keep Hall, or Army Squad to issue commands.'
                : 'Select a Settler, Keep Hall, or Army Squad to issue commands.'}
            </div>
          ) : (
            <div className={`grid ${showTouchControls ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-5'} gap-1`}>
              {commands.slice(0, 15).map((cmd) => renderCommandBtn(cmd, false))}
            </div>
          )}
        </div>

        {/* SECTION 2: Carved-Oak Selection Inspector */}
        <div className="bg-[#1B140E] border border-[#B48A3E]/70 rounded p-1.5 overflow-hidden flex flex-col justify-between min-w-0 shadow-[inset_0_2px_4px_rgba(0,0,0,0.55),inset_0_-1px_0_rgba(255,255,255,0.06)]">
          {selUnits.length === 1 ? (
            <SingleUnitInspector world={world} unit={selUnits[0]} />
          ) : selUnits.length > 1 ? (
            <div className="flex flex-col h-full gap-1">
              <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold text-[#F5E6C8]">
                <span>Selected Squad ({selUnits.length})</span>
                <span className="text-[#E8C87A] uppercase text-[9px]">
                  {selUnits[0].stance}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 overflow-y-auto touch-auto">
                {selUnits.slice(0, 18).map((u) => {
                  const st = getEffectiveUnitStats(world, u.faction, u.type);
                  const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
                  return (
                    <button
                      key={u.id}
                      onClick={() => onSelectSingleUnit(u.id)}
                      className="px-1.5 py-0.5 rounded bg-[#2E2318] border border-[#C89B49]/70 hover:border-white text-[9px] flex flex-col items-start min-w-[54px]">
                      <span className="truncate max-w-[60px] font-semibold">
                        {st.name.split(' ')[0]}
                      </span>
                      <div className="w-full h-1 bg-[#18130E] rounded overflow-hidden mt-0.5">
                        <div
                          className="h-full bg-[#8F261A]"
                          style={{width: `${hpPct}%`}}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : selBuildings.length > 1 ? (
            <MultiBuildingInspector buildings={selBuildings} />
          ) : selBuilding ? (
            <BuildingInspector world={world} building={selBuilding} />
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center px-2 gap-0.5">
              <div className="flex items-center gap-1.5">
                <HouseCrest house={playerFaction.house} size={20} />
                <div
                  className="text-xs sm:text-sm font-bold tracking-wider text-[#EAB308] uppercase"
                  style={{fontFamily: THEME.fontDisplay}}>
                  {HOUSE_DEFS[playerFaction.house].name}
                </div>
              </div>
              <div className="text-[10px] text-[#A6947A] truncate max-w-full">
                {ARCH_SET_DEFS[HOUSE_DEFS[playerFaction.house].archSet].shortName} · {GAME_MODE_DEFS[snapshot.gameMode].shortName} · {ERA_DEFS[snapshot.era].shortName} · {MAP_DEFS[snapshot.mapType].shortName} • {snapshot.mapWidth}×{snapshot.mapHeight}
              </div>
            </div>
          )}
        </div>

        {/* SECTION 3: Bottom-Right Diamond Isometric Minimap + 3 View Filters + Shield Diplomacy Colors + [FLARE] */}
        <div className="bg-[#130E0A] border border-[#C89B49]/85 rounded p-0.5 flex items-stretch gap-1 shrink-0 shadow-[inset_0_2px_4px_rgba(0,0,0,0.65)]">
          <div className="flex flex-col justify-between gap-0.5 py-0.5">
            {(
              [
                {id: 'normal', label: 'Norm', tip: 'Normal Minimap: Full highland terrain, resources, structures & armies'},
                {id: 'combat', label: 'Cmbt', tip: 'Combat Minimap: Darkened terrain highlighting military squads, forts, Citadels & High Sovereigns'},
                {id: 'econ', label: 'Econ', tip: 'Economy Minimap: Darkened terrain highlighting Settlers, Gold/Stone/Fish/Wood, Trade & Crownstones'},
              ] as const
            ).map((f) => {
              const active = snapshot.minimapFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onMouseEnter={() => setHoverTip(f.tip)}
                  onMouseLeave={() => setHoverTip(null)}
                  onClick={() => onSetMinimapFilter(f.id)}
                  className={`flex-1 px-1 sm:px-1.5 rounded border text-[8px] sm:text-[9px] font-black uppercase tracking-tight transition-colors ${
                    active
                      ? 'bg-[#C89B49] border-[#FEF08A] text-[#1A120A]'
                      : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                  }`}>
                  {f.label}
                </button>
              );
            })}
            <div className="flex-1 flex items-stretch gap-0.5">
              <button
                type="button"
                aria-label="Toggle Diplomacy Colors"
                onMouseEnter={() =>
                  setHoverTip(
                    showTouchControls
                      ? 'Diplomacy Colors: Toggle Friend-or-Foe colors (You: Teal • Allies: Gold • Enemies: Red)'
                      : 'Diplomacy Colors (Alt+G): Toggle Standard Banner vs Friend-or-Foe (You: Teal • Allies: Gold • Enemies: Red)',
                  )
                }
                onMouseLeave={() => setHoverTip(null)}
                onClick={onToggleDiplomacyColors}
                className={`px-1 rounded border text-[8px] sm:text-[9px] font-black flex items-center justify-center transition-colors ${
                  snapshot.diplomacyColors
                    ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                    : 'bg-[#241C14] border-[#B48A3E]/70 text-[#FDE68A] hover:border-[#FEF08A]'
                }`}>
                <Shield size={11} />
              </button>
              <button
                type="button"
                onMouseEnter={() =>
                  setHoverTip(
                    showTouchControls
                      ? 'Map Flare: Tap then tap map or minimap to rally AI allies to that location'
                      : 'Map Flare (Hotkey: F or Alt+Click): Ping canvas or minimap to rally AI allies',
                  )
                }
                onMouseLeave={() => setHoverTip(null)}
                onClick={onToggleFlareMode}
                className={`flex-1 px-1 rounded border text-[8px] sm:text-[9px] font-black uppercase tracking-tight transition-colors ${
                  snapshot.commandMode === 'flare'
                    ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC] animate-pulse'
                    : 'bg-[#2A1F10] border-[#EAB308]/80 text-[#FEF08A] hover:bg-[#3B2C16]'
                }`}>
                FLARE
              </button>
            </div>
          </div>
          <canvas
            ref={minimapCanvasRef}
            width={156}
            height={116}
            onPointerDown={(e) => {
              if (e.currentTarget.isConnected) {
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {}
              }
              onMinimapPointer(e);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === 'touch') onMinimapPointer(e);
            }}
            className="w-[96px] h-[82px] sm:w-[150px] sm:h-[114px] [@media(max-height:450px)]:w-[86px] [@media(max-height:450px)]:h-[72px] cursor-crosshair touch-none self-center"
          />
        </div>
      </div>
    </div>
  );
};

const CompactPortraitUnitSummary: React.FC<{world: WorldState; unit: UnitEntity}> = ({
  world,
  unit,
}) => {
  const stats = getEffectiveUnitStats(world, unit.faction, unit.type);
  const hpPct = Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100));
  const isGatherer = unit.type === 'settler' || unit.type === 'fishingSkiff';
  const cap = unit.type === 'fishingSkiff' ? 15 : 10;
  const resType = unit.carryType ?? unit.lastGatherResourceType;
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <DiplomacyBadgePill world={world} faction={unit.faction} compact />
        <span
          className="text-xs font-bold truncate text-[#F5E6C8]"
          style={{fontFamily: THEME.fontDisplay}}>
          {stats.name}
        </span>
        <span className="text-[10px] text-[#D4C3A6] whitespace-nowrap">
          {Math.ceil(unit.hp)}/{unit.maxHp}
        </span>
        {!isGatherer && (
          <span className="text-[10px] text-amber-300 whitespace-nowrap">
            Atk {stats.attack}
          </span>
        )}
        {isGatherer && resType && unit.carryAmount > 0 && (
          <span className="text-[10px] font-bold text-[#FDE68A] whitespace-nowrap">
            {unit.carryAmount}/{cap} {resType[0].toUpperCase()}
          </span>
        )}
      </div>
      <div className="w-full h-1.5 bg-[#18130E] rounded overflow-hidden border border-[#4D3D2D]">
        <div
          className="h-full"
          style={{width: `${hpPct}%`, background: getDiplomacyBarBg(world, unit.faction)}}
        />
      </div>
    </div>
  );
};

const CompactPortraitBuildingSummary: React.FC<{
  world: WorldState;
  building: BuildingEntity;
}> = ({world, building}) => {
  const def = BUILDING_DEFS[building.type];
  const hpPct = Math.max(0, Math.min(100, (building.hp / building.maxHp) * 100));
  const activeQ = building.queue[0];
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <DiplomacyBadgePill world={world} faction={building.faction} compact />
        <span
          className="text-xs font-bold truncate text-[#F5E6C8]"
          style={{fontFamily: THEME.fontDisplay}}>
          {def.name}
        </span>
        {!building.built ? (
          <span className="text-[10px] font-bold text-amber-300 whitespace-nowrap">
            {Math.round(building.buildProgress * 100)}%
          </span>
        ) : activeQ ? (
          <span className="text-[10px] text-[#FDE68A] truncate">
            {activeQ.label}{' '}
            {Math.min(100, Math.round((activeQ.progress / activeQ.duration) * 100))}%
          </span>
        ) : (
          <span className="text-[10px] text-[#D4C3A6] whitespace-nowrap">
            {Math.ceil(building.hp)}/{building.maxHp}
          </span>
        )}
      </div>
      <div className="w-full h-1.5 bg-[#18130E] rounded overflow-hidden border border-[#4D3D2D]">
        <div
          className="h-full"
          style={{
            width: `${activeQ ? Math.min(100, (activeQ.progress / activeQ.duration) * 100) : hpPct}%`,
            background: activeQ ? '#EAB308' : getDiplomacyBarBg(world, building.faction),
          }}
        />
      </div>
    </div>
  );
};

const SingleUnitInspector: React.FC<{world: WorldState; unit: UnitEntity}> = ({
  world,
  unit,
}) => {
  const def = UNIT_DEFS[unit.type];
  const stats = getEffectiveUnitStats(world, unit.faction, unit.type);
  const hpPct = Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100));
  const f = getFaction(world, unit.faction);
  const houseName = f
    ? `${HOUSE_DEFS[f.house].shortName}${f.isHuman ? ' (You)' : ` · ${getTeamBadgeLabel(f.team)}`}`
    : 'Neutral';
  const fCol = f ? TEAM_COLOR_DEFS[f.color] : TEAM_COLOR_DEFS.gold;

  const cargoEntries: Array<[string, number]> = [];
  if (unit.type === 'transportBarge' && unit.garrisonedUnitIds.length > 0) {
    const cargoCounts: Record<string, number> = {};
    for (const pid of unit.garrisonedUnitIds) {
      const pu = world.units.find((x) => x.id === pid);
      if (pu) {
        const nm = getEffectiveUnitStats(world, pu.faction, pu.type).name.split(' ')[0];
        cargoCounts[nm] = (cargoCounts[nm] ?? 0) + 1;
      }
    }
    for (const nm of Object.keys(cargoCounts)) {
      cargoEntries.push([nm, cargoCounts[nm]]);
    }
  }

  return (
    <div className="flex flex-col justify-between h-full gap-1 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs sm:text-sm font-bold truncate" style={{fontFamily: THEME.fontDisplay}}>
          {stats.name}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <DiplomacyBadgePill world={world} faction={unit.faction} />
          <span
            className="text-[9px] px-1.5 py-0.5 rounded font-semibold shrink-0"
            style={{backgroundColor: `${fCol.primary}38`, color: fCol.light}}>
            {houseName}
          </span>
        </div>
      </div>
      <div className="w-full h-2 bg-[#18130E] rounded overflow-hidden border border-[#4D3D2D]">
        <div
          className="h-full"
          style={{width: `${hpPct}%`, background: getDiplomacyBarBg(world, unit.faction)}}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-xs text-[#EAE0CC]">
        <span className="flex items-center gap-0.5">
          <Heart size={11} className="text-rose-400" />
          {Math.ceil(unit.hp)}/{unit.maxHp}
        </span>
        <span className="flex items-center gap-0.5">
          <Zap size={11} className="text-amber-400" />
          Atk {stats.attack}
        </span>
        <span className="flex items-center gap-0.5">
          <Shield size={11} className="text-[#E8C87A]" />
          {stats.meleeArmor}/{stats.pierceArmor}
        </span>
        {stats.range > 1.5 && (
          <span className="text-emerald-300">Rng {stats.range.toFixed(1)}</span>
        )}
        {(unit.type === 'settler' || unit.type === 'fishingSkiff') && (() => {
          const isSkiff = unit.type === 'fishingSkiff';
          const cap = isSkiff ? 15 : 10;
          const resType = unit.carryType ?? unit.lastGatherResourceType;
          const resLabel = resType
            ? resType[0].toUpperCase() + resType.slice(1)
            : '';
          const resColor =
            resType === 'wood'
              ? '#A3E635'
              : resType === 'food'
                ? '#FB7185'
                : resType === 'gold'
                  ? '#FACC15'
                  : resType === 'stone'
                    ? '#E2E8F0'
                    : '#CBD5E1';
          const ord = unit.order.type;
          const taskLabel =
            ord === 'gatherNode'
              ? unit.lastGatherNodeKind === 'tree'
                ? 'Chopping'
                : unit.lastGatherNodeKind === 'gold'
                  ? 'Mining Gold'
                  : unit.lastGatherNodeKind === 'stone'
                    ? 'Mining Stone'
                    : unit.lastGatherNodeKind === 'shoreFish' ||
                        unit.lastGatherNodeKind === 'deepFish'
                      ? 'Fishing'
                      : 'Foraging'
              : ord === 'gatherWildlife'
                ? 'Hunting'
                : ord === 'gatherCropland'
                  ? 'Farming'
                  : ord === 'gatherFishWeir'
                    ? 'Fish Weir'
                    : ord === 'returnResource'
                      ? 'Delivering'
                      : ord === 'build'
                        ? 'Building'
                        : ord === 'repair'
                          ? 'Repairing'
                          : ord === 'garrisonBuilding'
                            ? 'Sheltering'
                            : ord === 'move'
                              ? 'Moving'
                              : 'Idle';
          const showCarry =
            unit.carryAmount > 0 ||
            ord === 'gatherNode' ||
            ord === 'gatherWildlife' ||
            ord === 'gatherCropland' ||
            ord === 'gatherFishWeir' ||
            ord === 'returnResource';
          return (
            <span className="flex items-center gap-1.5 font-semibold">
              {showCarry && resType && (
                <span
                  className="px-1.5 py-0.5 rounded bg-[#1B150F] border border-[#634F3A]/80 text-[10px] leading-none flex items-center gap-1"
                  style={{color: resColor}}>
                  <span
                    className="w-2 h-2 rounded-full inline-block shrink-0"
                    style={{backgroundColor: resColor}}
                  />
                  Carrying: {unit.carryAmount} / {cap} {resLabel}
                </span>
              )}
              <span className="px-1.5 py-0.5 rounded bg-[#2E2318] border border-[#B48A3E]/50 text-[9px] text-[#FDE68A] leading-none">
                {taskLabel}
              </span>
            </span>
          );
        })()}
        {unit.type === 'merchantBrig' && (
          <span className="text-yellow-300 font-semibold">
            {unit.tradeGoldCarry > 0 ? `Cargo: ${unit.tradeGoldCarry}G` : 'Sea Trade'}
          </span>
        )}
        {unit.type === 'merchantWagon' && (
          <span className="text-yellow-300 font-semibold">
            {unit.tradeGoldCarry > 0 ? `Cargo: ${unit.tradeGoldCarry}G` : 'Overland Trade'}
          </span>
        )}
        {unit.type === 'lorekeeper' && unit.carryingCrownstoneId && (
          <span className="text-yellow-300 font-bold">
            ★ Carrying Crownstone
          </span>
        )}
        {unit.type === 'oathswornRaider' && (
          <span className="text-emerald-300 font-semibold">
            Regen +3.5/s
          </span>
        )}
        {unit.type === 'transportBarge' && (
          <span className="text-[#E8C87A] font-semibold">
            Cargo: {unit.garrisonedUnitIds.length}/{getTransportCapacity(world, unit.faction)}
          </span>
        )}
      </div>
      {cargoEntries.length > 0 ? (
        <div className="flex flex-wrap gap-1 overflow-hidden">
          {cargoEntries.map(([nm, cnt]) => (
            <span
              key={nm}
              className="px-1 py-0.5 rounded bg-[#2E2318] border border-[#C89B49]/60 text-[9px] text-[#F5E6C8] whitespace-nowrap">
              {cnt}&times; {nm}
            </span>
          ))}
        </div>
      ) : (
        <div className="text-[9px] sm:text-[10px] text-[#A6947A] truncate hidden sm:block">
          {def.counterHint}
        </div>
      )}
    </div>
  );
};

const BuildingInspector: React.FC<{world: WorldState; building: BuildingEntity}> = ({
  world,
  building,
}) => {
  const def = BUILDING_DEFS[building.type];
  const hpPct = Math.max(0, Math.min(100, (building.hp / building.maxHp) * 100));
  const isNeutral = building.faction === NEUTRAL_FACTION;
  const f = getFaction(world, building.faction);
  const houseName = isNeutral || !f
    ? 'Neutral Beacon'
    : `${HOUSE_DEFS[f.house].shortName}${f.isHuman ? ' (You)' : ` · ${getTeamBadgeLabel(f.team)}`}`;
  const fCol = f ? TEAM_COLOR_DEFS[f.color] : TEAM_COLOR_DEFS.gold;
  const activeQueue = building.queue[0];

  return (
    <div className="flex flex-col justify-between h-full gap-1 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs sm:text-sm font-bold truncate" style={{fontFamily: THEME.fontDisplay}}>
          {def.name}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <DiplomacyBadgePill world={world} faction={building.faction} />
          <span
            className="text-[9px] px-1.5 py-0.5 rounded font-semibold shrink-0"
            style={
              isNeutral
                ? {backgroundColor: 'rgba(245,158,11,0.25)', color: '#FDE68A'}
                : {backgroundColor: `${fCol.primary}38`, color: fCol.light}
            }>
            {houseName}
          </span>
        </div>
      </div>
      <div className="w-full h-2 bg-[#18130E] rounded overflow-hidden border border-[#4D3D2D]">
        <div
          className="h-full"
          style={{
            width: `${hpPct}%`,
            background: getDiplomacyBarBg(world, building.faction),
          }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-2.5 text-[10px] sm:text-xs text-[#EAE0CC]">
        {!isNeutral && (
          <span>HP {Math.ceil(building.hp)}/{building.maxHp}</span>
        )}
        {!building.built && (
          <span className="text-amber-300">
            Constructing {Math.round(building.buildProgress * 100)}%
          </span>
        )}
        {(building.type === 'cropland' || building.type === 'fishWeir') && (
          <span className="text-yellow-300">Food Left: {building.foodLeft ?? 0}</span>
        )}
        {building.garrisonedUnitIds.length > 0 && (
          <span className="text-[#E8C87A]">
            Garrison: {building.garrisonedUnitIds.length}/{def.garrisonCap}
          </span>
        )}
        {building.type === 'lorehall' && (
          <span className="text-yellow-300 font-semibold">
            ★ Crownstones: {building.crownstoneIds.length} (+{building.crownstoneIds.length * 30} G/min)
          </span>
        )}
        {building.type === 'fortressGate' && building.built && (
          <span className={building.gateLocked ? 'text-amber-300 font-bold' : 'text-[#E8C87A] font-semibold'}>
            {building.gateLocked ? '🔒 Locked (All Blocked)' : '🔓 Unlocked (Allies Pass)'}
          </span>
        )}
      </div>
      {activeQueue ? (
        <div className="flex flex-col gap-0.5">
          <div className="flex justify-between text-[9px] sm:text-[10px] text-amber-200">
            <span className="truncate">
              {activeQueue.label} {building.queue.length > 1 ? `(+${building.queue.length - 1})` : ''}
            </span>
            <span>{Math.min(100, Math.round((activeQueue.progress / activeQueue.duration) * 100))}%</span>
          </div>
          <div className="w-full h-1.5 bg-[#18130E] rounded overflow-hidden">
            <div
              className="h-full bg-[#EAB308]"
              style={{
                width: `${Math.min(100, (activeQueue.progress / activeQueue.duration) * 100)}%`,
              }}
            />
          </div>
        </div>
      ) : (
        <div className="text-[9px] sm:text-[10px] text-[#A6947A] truncate hidden sm:block">
          {def.tooltip}
        </div>
      )}
    </div>
  );
};

const MultiBuildingInspector: React.FC<{buildings: BuildingEntity[]}> = ({
  buildings,
}) => {
  const primary = buildings[0];
  if (!primary) return null;
  const def = BUILDING_DEFS[primary.type];
  const totalQueued = buildings.reduce((sum, b) => sum + b.queue.length, 0);

  return (
    <div className="flex flex-col justify-between h-full gap-1 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <span
          className="text-xs sm:text-sm font-bold truncate text-[#F5E6C8]"
          style={{fontFamily: THEME.fontDisplay}}>
          {def.name} &times;{buildings.length}
        </span>
        <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-[#B48A3E]/30 text-[#FDE68A] shrink-0">
          Queued: {totalQueued}
        </span>
      </div>
      <div className="flex flex-wrap gap-1 overflow-y-auto touch-auto">
        {buildings.slice(0, 10).map((b, idx) => {
          const hpPct = Math.max(0, Math.min(100, (b.hp / b.maxHp) * 100));
          const q0 = b.queue[0];
          const qPct = q0 ? Math.min(100, Math.round((q0.progress / q0.duration) * 100)) : 0;
          return (
            <div
              key={b.id}
              className="px-1.5 py-0.5 rounded bg-[#2E2318] border border-[#C89B49]/70 text-[9px] flex flex-col gap-0.5 min-w-[64px] max-w-[88px]">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-[#E8C87A]">#{idx + 1}</span>
                <span className="text-amber-200 font-semibold">
                  {b.queue.length > 0 ? `Q${b.queue.length}` : 'Idle'}
                </span>
              </div>
              <div className="w-full h-1 bg-[#18130E] rounded overflow-hidden">
                <div className="h-full bg-[#8F261A]" style={{width: `${hpPct}%`}} />
              </div>
              {q0 && (
                <div className="w-full h-1 bg-[#18130E] rounded overflow-hidden">
                  <div className="h-full bg-[#EAB308]" style={{width: `${qPct}%`}} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="text-[9px] text-[#A6947A] truncate hidden sm:block">
        Unit orders automatically distribute across all {buildings.length} selected {def.shortName}s.
      </div>
    </div>
  );
};

// ============================================================================
// MULTI-FACTION (2-6) POST-GAME 5-TAB STATISTICS & MULTI-SERIES TIMELINE SCREEN
// ============================================================================

interface PostGameStatsProps {
  world: WorldState;
  victory: boolean;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const PostGameStatsCard: React.FC<PostGameStatsProps> = ({
  world,
  victory,
  onPlayAgain,
  onMainMenu,
}) => {
  const [tab, setTab] = useState<'military' | 'economy' | 'naval' | 'technology' | 'timeline'>(
    'military',
  );
  const [timelineMetric, setTimelineMetric] = useState<'scores' | 'armies' | 'economies'>(
    'scores',
  );

  const formatInfo = computeMatchFormatInfo(world.settings.slots, world.gameMode);
  const winningTeamKey = world.winningTeamKey;
  const winnerLabel = winningTeamKey
    ? getTeamLabel(world, winningTeamKey)
    : victory
      ? getTeamLabel(world, getTeamKey(world, getLocalFactionId(world)))
      : 'Opposing Realm';

  const factionRows = world.factions.map((f) => {
    const score = getFactionScore(world, f.id);
    const crowns = getFactionCrownstoneCount(world, f.id);
    const techCount = Object.values(f.techs).filter(Boolean).length;
    const sovAlive = world.units.some(
      (u) => u.faction === f.id && u.type === 'highSovereign' && !u.dying && u.hp > 0,
    );
    const teamKey = getTeamKey(world, f.id);
    const isWinner =
      winningTeamKey !== null
        ? teamKey === winningTeamKey
        : victory
          ? isAllied(world, f.id, getLocalFactionId(world))
          : !isAllied(world, f.id, getLocalFactionId(world)) && !f.eliminated;
    return {
      f,
      score,
      crowns,
      techCount,
      sovAlive,
      isWinner,
      col: TEAM_COLOR_DEFS[f.color],
      house: HOUSE_DEFS[f.house],
      teamBadge: getTeamBadgeLabel(f.team),
    };
  });

  const maxOf = (pick: (r: (typeof factionRows)[number]) => number) =>
    Math.max(1, ...factionRows.map(pick));

  // Multi-colored Timeline Graph for ALL 2..6 factions
  const samples = world.timeline.length > 0 ? world.timeline : [];
  const maxVal = Math.max(
    timelineMetric === 'armies' ? 8 : 100,
    ...samples.flatMap((s) => s[timelineMetric] ?? [0]),
  );
  const mapX = (idx: number) =>
    samples.length <= 1 ? 150 : 12 + (idx / (samples.length - 1)) * 276;
  const mapY = (val: number) => 94 - (Math.max(0, val) / maxVal) * 82;

  const buildSeriesForFaction = (fid: number) => {
    if (samples.length === 0) return '12,94 288,94';
    return samples
      .map((s, idx) => `${mapX(idx).toFixed(1)},${mapY(s[timelineMetric]?.[fid] ?? 0).toFixed(1)}`)
      .join(' ');
  };

  const formatEraTimes = (eras: Partial<Record<EraIndex, number>>) => {
    const parts: string[] = [];
    ([1, 2, 3] as EraIndex[]).forEach((e) => {
      if (eras[e] !== undefined) {
        parts.push(`${ERA_DEFS[e].roman}:${formatTime(eras[e]!)}`);
      }
    });
    return parts.length > 0 ? parts.join(' ') : 'I';
  };

  const headline =
    world.victoryReason === 'monument'
      ? victory
        ? 'MONUMENT VICTORY'
        : 'MONUMENT DEFEAT'
      : world.victoryReason === 'time_limit'
        ? victory
          ? 'SCORE VICTORY'
          : 'SCORE DEFEAT'
        : world.victoryReason === 'cheat'
          ? 'CROWN TRIUMPH'
          : world.victoryReason === 'sovereign'
            ? victory
              ? 'CROWN GUARD VICTORY'
              : 'CROWN GUARD DEFEAT'
            : world.victoryReason === 'crownstones'
              ? victory
                ? 'CROWNSTONE VICTORY'
                : 'CROWNSTONE DEFEAT'
              : victory
                ? 'TEAM VICTORY'
                : 'DEFEAT';

  const subtitle =
    world.victoryReason === 'resignation' && !victory
      ? `You resigned on ${MAP_DEFS[world.mapType].name} • ${world.mapWidth}×${world.mapHeight}.`
      : `${winnerLabel} prevailed in ${formatInfo.modeLabel} (${formatInfo.formatLabel}) on ${MAP_DEFS[world.mapType].name} • ${world.mapWidth}×${world.mapHeight}!`;

  return (
    <div
      className="w-full max-w-2xl max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1A140E] border-2 border-[#B48A3E] rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-[#F5E6C8]"
      style={{fontFamily: THEME.fontBody, touchAction: 'pan-y'}}>
      <div className="flex flex-col items-center text-center gap-0.5">
        <div className="flex items-center gap-2">
          {victory ? (
            <Trophy className="text-[#EAB308]" size={24} />
          ) : (
            <Shield className="text-[#FB923C]" size={24} />
          )}
          <h1
            className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg font-bold tracking-wide text-[#F5E6C8]"
            style={{fontFamily: THEME.fontDisplay}}>
            {headline}
          </h1>
        </div>
        <p className="text-[11px] sm:text-xs text-[#D4C3A6]">
          {subtitle} · {formatTime(world.elapsedTime)}
        </p>
      </div>

      {/* Rematch & Return to Setup Buttons positioned above stats tabs */}
      <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 sm:grid-cols-2 gap-2">
        <button
          autoFocus
          data-testid="start-button"
          onClick={onPlayAgain}
          className="min-h-[48px] px-4 py-2 rounded-lg font-black text-sm sm:text-base bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] transition-colors flex items-center justify-center gap-2 shadow-lg">
          <RotateCw size={18} />
          REMATCH
        </button>
        <button
          onClick={onMainMenu}
          className="min-h-[48px] px-4 py-2 rounded-lg font-bold text-sm sm:text-base bg-[#2E2318] hover:bg-[#3F3122] border border-[#B48A3E]/80 text-[#F5E6C8] transition-colors flex items-center justify-center gap-2">
          <Home size={18} />
          RETURN TO SETUP
        </button>
      </div>

      {/* Compact Multi-Faction Score Strip (2 to 6 Factions) */}
      <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {factionRows.map((r) => (
          <div
            key={r.f.id}
            className="rounded-lg px-2 py-1.5 flex items-center justify-between gap-1.5 border"
            style={{
              backgroundColor: r.isWinner ? `${r.col.dark}55` : '#241C14',
              borderColor: r.isWinner ? '#FDE047' : `${r.col.primary}88`,
            }}>
            <div className="flex items-center gap-1.5 min-w-0">
              <HouseCrest house={r.f.house} size={18} />
              <div className="min-w-0">
                <div className="text-[10px] font-bold truncate" style={{color: r.col.light}}>
                  {r.house.shortName} {r.f.isHuman ? '(You)' : `(${r.f.name})`}
                </div>
                <div className="flex items-center gap-1 text-[8px] text-[#D4C3A6]">
                  <span className="px-1 rounded bg-[#261E16] font-bold text-[#FDE68A]">
                    {r.teamBadge}
                  </span>
                  <span>
                    {r.isWinner ? '★ Victor' : r.f.eliminated ? 'Defeated' : 'Survived'}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-black text-[#EAB308]">{r.score.total}</div>
              <div className="text-[7px] uppercase text-[#A6947A]">Score</div>
            </div>
          </div>
        ))}
      </div>

      {/* 5 Crisp Statistics Tabs */}
      <div className="w-full grid grid-cols-5 gap-1 bg-[#130E0A] p-1 rounded-lg border border-[#4D3D2D]">
        {(['military', 'economy', 'naval', 'technology', 'timeline'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`py-1.5 rounded text-[9px] sm:text-[10px] font-bold uppercase tracking-wider transition-colors truncate ${
              tab === t
                ? 'bg-[#B48A3E] text-[#1A120A]'
                : 'text-[#D4C3A6] hover:bg-[#261E16]'
            }`}>
            {t === 'technology' ? 'Tech' : t}
          </button>
        ))}
      </div>

      {/* Tab Body (Scrollable Comparison Tables for ALL 2..6 Factions) */}
      <div className="w-full bg-[#241C14] border border-[#4D3D2D] rounded-lg p-2.5 text-xs overflow-x-auto touch-auto">
        {tab === 'military' && (
          <table className="w-full text-left border-collapse text-[10px] sm:text-[11px] min-w-[420px]">
            <thead>
              <tr className="text-[9px] uppercase text-[#A6947A] border-b border-[#4D3D2D]">
                <th className="py-1 pr-2">Faction</th>
                <th className="py-1 px-1.5 text-right">Killed</th>
                <th className="py-1 px-1.5 text-right">Lost</th>
                <th className="py-1 px-1.5 text-right">Razed</th>
                <th className="py-1 px-1.5 text-right">Peak Army</th>
                <th className="py-1 px-1.5 text-right">Trained</th>
                {isCrownGuardActive(world) && <th className="py-1 pl-1.5 text-right">Sovereign</th>}
              </tr>
            </thead>
            <tbody>
              {factionRows.map((r) => {
                const maxK = maxOf((x) => x.f.unitsKilled);
                const maxR = maxOf((x) => x.f.buildingsRazed);
                const maxP = maxOf((x) => x.f.peakArmySize);
                return (
                  <tr
                    key={r.f.id}
                    className={`border-b border-[#3A2E22]/80 last:border-b-0 ${
                      r.isWinner ? 'bg-[#B48A3E]/10' : ''
                    }`}>
                    <td className="py-1.5 pr-2 font-bold whitespace-nowrap">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5"
                        style={{backgroundColor: r.col.primary}}
                      />
                      <span style={{color: r.col.light}}>
                        {r.house.shortName}
                        {r.f.isHuman ? ' (You)' : ''}
                      </span>
                      <span className="ml-1 px-1 rounded bg-[#261E16] text-[8px] text-[#FDE68A]">
                        {r.teamBadge}
                      </span>
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.unitsKilled === maxK ? 'text-[#E8C87A]' : ''}`}>
                      {r.f.unitsKilled}
                    </td>
                    <td className="py-1.5 px-1.5 text-right text-[#D4C3A6]">{r.f.unitsLost}</td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.buildingsRazed === maxR ? 'text-[#E8C87A]' : ''}`}>
                      {r.f.buildingsRazed}
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.peakArmySize === maxP ? 'text-[#E8C87A]' : ''}`}>
                      {r.f.peakArmySize}
                    </td>
                    <td className="py-1.5 px-1.5 text-right text-[#EAE0CC]">{r.f.unitsTrained}</td>
                    {isCrownGuardActive(world) && (
                      <td className={`py-1.5 pl-1.5 text-right font-bold ${r.sovAlive ? 'text-yellow-300' : 'text-red-400'}`}>
                        {r.sovAlive ? '👑 Alive' : 'Fallen'}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === 'economy' && (
          <table className="w-full text-left border-collapse text-[10px] sm:text-[11px] min-w-[440px]">
            <thead>
              <tr className="text-[9px] uppercase text-[#A6947A] border-b border-[#4D3D2D]">
                <th className="py-1 pr-2">Faction</th>
                <th className="py-1 px-1.5 text-right">Food</th>
                <th className="py-1 px-1.5 text-right">Wood</th>
                <th className="py-1 px-1.5 text-right">Gold</th>
                <th className="py-1 px-1.5 text-right">Stone</th>
                <th className="py-1 px-1.5 text-right">Trade G</th>
                <th className="py-1 pl-1.5 text-right">Crowns</th>
              </tr>
            </thead>
            <tbody>
              {factionRows.map((r) => {
                const maxF = maxOf((x) => x.f.totalGathered.food);
                const maxW = maxOf((x) => x.f.totalGathered.wood);
                const maxG = maxOf((x) => x.f.totalGathered.gold);
                const maxS = maxOf((x) => x.f.totalGathered.stone);
                const maxT = maxOf((x) => x.f.tradeGoldEarned);
                return (
                  <tr
                    key={r.f.id}
                    className={`border-b border-[#3A2E22]/80 last:border-b-0 ${
                      r.isWinner ? 'bg-[#B48A3E]/10' : ''
                    }`}>
                    <td className="py-1.5 pr-2 font-bold whitespace-nowrap">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5"
                        style={{backgroundColor: r.col.primary}}
                      />
                      <span style={{color: r.col.light}}>
                        {r.house.shortName}
                        {r.f.isHuman ? ' (You)' : ''}
                      </span>
                      <span className="ml-1 px-1 rounded bg-[#261E16] text-[8px] text-[#FDE68A]">
                        {r.teamBadge}
                      </span>
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.totalGathered.food === maxF ? 'text-[#E8C87A]' : ''}`}>
                      {r.f.totalGathered.food}
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.totalGathered.wood === maxW ? 'text-[#E8C87A]' : ''}`}>
                      {r.f.totalGathered.wood}
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.totalGathered.gold === maxG ? 'text-[#FDE047]' : ''}`}>
                      {r.f.totalGathered.gold}
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.totalGathered.stone === maxS ? 'text-[#E8C87A]' : ''}`}>
                      {r.f.totalGathered.stone}
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.tradeGoldEarned === maxT && r.f.tradeGoldEarned > 0 ? 'text-[#FDE047]' : 'text-[#D4C3A6]'}`}>
                      {r.f.tradeGoldEarned}
                    </td>
                    <td className="py-1.5 pl-1.5 text-right font-bold text-yellow-300">
                      {r.crowns}/5
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === 'naval' && (
          <table className="w-full text-left border-collapse text-[10px] sm:text-[11px] min-w-[420px]">
            <thead>
              <tr className="text-[9px] uppercase text-[#A6947A] border-b border-[#4D3D2D]">
                <th className="py-1 pr-2">Faction</th>
                <th className="py-1 px-1.5 text-right">Ships</th>
                <th className="py-1 px-1.5 text-right">Sunk</th>
                <th className="py-1 px-1.5 text-right">Fish</th>
                <th className="py-1 px-1.5 text-right">Ferried</th>
                <th className="py-1 pl-1.5 text-right">Landings</th>
              </tr>
            </thead>
            <tbody>
              {factionRows.map((r) => {
                const maxSh = maxOf((x) => x.f.shipsBuilt);
                const maxSk = maxOf((x) => x.f.shipsSunk);
                return (
                  <tr
                    key={r.f.id}
                    className={`border-b border-[#3A2E22]/80 last:border-b-0 ${
                      r.isWinner ? 'bg-[#B48A3E]/10' : ''
                    }`}>
                    <td className="py-1.5 pr-2 font-bold whitespace-nowrap">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5"
                        style={{backgroundColor: r.col.primary}}
                      />
                      <span style={{color: r.col.light}}>
                        {r.house.shortName}
                        {r.f.isHuman ? ' (You)' : ''}
                      </span>
                      <span className="ml-1 px-1 rounded bg-[#261E16] text-[8px] text-[#FDE68A]">
                        {r.teamBadge}
                      </span>
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.shipsBuilt === maxSh && r.f.shipsBuilt > 0 ? 'text-[#E8C87A]' : ''}`}>
                      {r.f.shipsBuilt}
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.f.shipsSunk === maxSk && r.f.shipsSunk > 0 ? 'text-[#E8C87A]' : ''}`}>
                      {r.f.shipsSunk}
                    </td>
                    <td className="py-1.5 px-1.5 text-right text-[#EAE0CC]">{r.f.fishHarvested}</td>
                    <td className="py-1.5 px-1.5 text-right text-[#EAE0CC]">{r.f.troopsFerried}</td>
                    <td className="py-1.5 pl-1.5 text-right text-[#EAE0CC]">{r.f.amphibiousLandings}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === 'technology' && (
          <table className="w-full text-left border-collapse text-[10px] sm:text-[11px] min-w-[420px]">
            <thead>
              <tr className="text-[9px] uppercase text-[#A6947A] border-b border-[#4D3D2D]">
                <th className="py-1 pr-2">Faction</th>
                <th className="py-1 px-1.5 text-right">Era</th>
                <th className="py-1 px-1.5 text-right">Techs</th>
                <th className="py-1 px-1.5 text-right">Tech Score</th>
                <th className="py-1 pl-2 text-right">Era Timestamps</th>
              </tr>
            </thead>
            <tbody>
              {factionRows.map((r) => {
                const maxTech = maxOf((x) => x.techCount);
                return (
                  <tr
                    key={r.f.id}
                    className={`border-b border-[#3A2E22]/80 last:border-b-0 ${
                      r.isWinner ? 'bg-[#B48A3E]/10' : ''
                    }`}>
                    <td className="py-1.5 pr-2 font-bold whitespace-nowrap">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5"
                        style={{backgroundColor: r.col.primary}}
                      />
                      <span style={{color: r.col.light}}>
                        {r.house.shortName}
                        {r.f.isHuman ? ' (You)' : ''}
                      </span>
                      <span className="ml-1 px-1 rounded bg-[#261E16] text-[8px] text-[#FDE68A]">
                        {r.teamBadge}
                      </span>
                    </td>
                    <td className="py-1.5 px-1.5 text-right font-semibold text-amber-200 whitespace-nowrap">
                      {ERA_DEFS[r.f.era].shortName} ({ERA_DEFS[r.f.era].roman})
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-bold ${r.techCount === maxTech ? 'text-[#E8C87A]' : ''}`}>
                      {r.techCount}
                    </td>
                    <td className="py-1.5 px-1.5 text-right font-bold text-[#FDE68A]">
                      {r.score.technology}
                    </td>
                    <td className="py-1.5 pl-2 text-right text-[9px] text-[#D4C3A6] whitespace-nowrap">
                      {formatEraTimes(r.f.erasReachedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === 'timeline' && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
              <div className="flex items-center gap-1">
                <Activity size={12} className="text-[#E8C87A]" />
                {(['scores', 'armies', 'economies'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTimelineMetric(m)}
                    className={`px-2 py-0.5 rounded border text-[9px] font-bold uppercase ${
                      timelineMetric === m
                        ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                        : 'bg-[#1B150F] border-[#4D3D2D] text-[#D4C3A6]'
                    }`}>
                    {m === 'scores' ? 'Score' : m === 'armies' ? 'Army' : 'Economy'}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {factionRows.map((r) => (
                  <span key={r.f.id} className="font-bold whitespace-nowrap" style={{color: r.col.light}}>
                    ● {r.house.shortName} ({r.teamBadge})
                  </span>
                ))}
              </div>
            </div>
            <svg viewBox="0 0 300 108" className="w-full h-32 bg-[#130E0A] rounded border border-[#3A2E22]">
              <line x1="12" y1="26" x2="288" y2="26" stroke="#4D3D2D" strokeDasharray="3 3" />
              <line x1="12" y1="60" x2="288" y2="60" stroke="#4D3D2D" strokeDasharray="3 3" />
              <line x1="12" y1="94" x2="288" y2="94" stroke="#334155" />

              {factionRows.map((r) => (
                <polyline
                  key={r.f.id}
                  fill="none"
                  stroke={r.col.primary}
                  strokeWidth={r.f.isHuman ? '2.8' : '2.0'}
                  strokeOpacity={r.f.isHuman ? '1' : '0.88'}
                  points={buildSeriesForFaction(r.f.id)}
                />
              ))}
            </svg>
            <div className="flex justify-between text-[10px] text-[#A6947A]">
              <span className="flex items-center gap-1">
                <Clock size={11} /> 0:00
              </span>
              <span className="flex items-center gap-1">
                <Sparkles size={11} className="text-amber-300" />
                {formatInfo.formatLabel} · {world.factions.length} Realms
              </span>
              <span>{formatTime(world.elapsedTime)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
