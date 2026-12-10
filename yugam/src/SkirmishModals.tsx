import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Globe,
  HelpCircle,
  Home,
  Lock,
  Play,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';
import {
  ARCH_SET_DEFS,
  ASSETS_MANIFEST,
  BANNER_COLOR_ORDER,
  computeMatchFormatInfo,
  createSlotsForPreset,
  ERA_DEFS,
  EraIndex,
  FORMAT_PRESETS,
  FormatPresetId,
  GAME_MODE_DEFS,
  GAME_MODE_ORDER,
  GAME_SPEED_LABELS,
  GAME_SPEED_OPTIONS,
  GameModeId,
  GameSpeedPreset,
  HealthBarMode,
  HOUSE_DEFS,
  HOUSE_ORDER,
  HouseId,
  LobbySlot,
  clampCustomMapDim,
  MAP_DEFS,
  MAP_ORDER,
  MAP_SIZE_MAX,
  MAP_SIZE_MIN,
  MAP_SIZE_PRESET_ORDER,
  MAP_SIZE_PRESETS,
  MAP_SIZE_STEP,
  MapSizePresetId,
  MapTypeId,
  MatchSettings,
  POP_CAP_OPTIONS,
  RevealMapMode,
  SlotDifficulty,
  STARTING_RESOURCES_DEFS,
  StartingEraOption,
  StartingResourcesPreset,
  TEAM_COLOR_DEFS,
  TEAM_OPTIONS,
  TeamColorId,
  TeamId,
  THEME,
  TIME_LIMIT_OPTIONS,
  TREATY_OPTIONS,
  VICTORY_DEFS,
  VictoryConditionId,
} from './constants';
import {FullscreenIcon, HouseCrest} from './HudConsole';
import {LobbyBrowserView} from './LobbyBrowser';
import {MapThumbnail} from './mapThumbnails';
import {SavedMatchSummary} from './matchStorage';
import {
  buildInviteUrl,
  MpChatEntry,
  MpConnectionStatus,
  MpPeerInfo,
  MpRole,
} from './multiplayer';
import {formatTime, MenuOverlay} from './utils/helper';

// ============================================================================
// AOE2-STYLE ROYAL HERALDIC EMBLEM & HOUSE SHOWCASE ARTWORK HELPER
// ============================================================================

function getHouseShowcaseAssets(house: HouseId): {
  citadel: string;
  keep: string;
  hero: string;
} {
  switch (house) {
    case 'aurelia':
      return {
        citadel: ASSETS_MANIFEST.building_citadel_mediterranean,
        keep: ASSETS_MANIFEST.building_keep_mediterranean,
        hero: ASSETS_MANIFEST.unique_imperial_cuirassier,
      };
    case 'windsteppe':
      return {
        citadel: ASSETS_MANIFEST.building_citadel_east_asian,
        keep: ASSETS_MANIFEST.building_keep_east_asian,
        hero: ASSETS_MANIFEST.unique_steppe_horsebow,
      };
    case 'surajgarh':
      return {
        citadel: ASSETS_MANIFEST.building_citadel_south_asian,
        keep: ASSETS_MANIFEST.building_keep_south_asian,
        hero: ASSETS_MANIFEST.unit_war_tusker,
      };
    case 'soltlan':
      return {
        citadel: ASSETS_MANIFEST.building_citadel_mesoamerican,
        keep: ASSETS_MANIFEST.building_keep_mesoamerican,
        hero: ASSETS_MANIFEST.unit_obsidian_warden,
      };
    case 'fjordmark':
      return {
        citadel: ASSETS_MANIFEST.building_citadel,
        keep: ASSETS_MANIFEST.building_timber_wharf,
        hero: ASSETS_MANIFEST.ship_war_caravel,
      };
    case 'ironcrest':
      return {
        citadel: ASSETS_MANIFEST.building_citadel,
        keep: ASSETS_MANIFEST.building_keep_hall,
        hero: ASSETS_MANIFEST.cavalry_heavy_lancer,
      };
    default:
      return {
        citadel: ASSETS_MANIFEST.building_citadel,
        keep: ASSETS_MANIFEST.building_keep_hall,
        hero: ASSETS_MANIFEST.unit_royal_guard,
      };
  }
}

// One-time offscreen cleaner for Home Screen & Almanac sprites:
// Strips magenta/purple chroma-key cast shadows, grey tiled floor bases & green fringe, then tight-crops!
const CLEANED_SHOWCASE_CACHE = new Map<string, string>();

function cleanShowcaseSpriteDataUrl(
  img: HTMLImageElement,
  stripFloorTile: boolean,
): string {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w <= 0 || h <= 0) return img.src;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', {willReadFrequently: true});
  if (!ctx) return img.src;
  ctx.drawImage(img, 0, 0);
  try {
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      const inBottomTile = stripFloorTile && y > h * 0.74;
      const inLower = y > h * 0.54;
      for (let x = 0; x < w; x++) {
        const i = row + x * 4;
        let a = d[i + 3];
        if (a < 10) {
          d[i + 3] = 0;
          continue;
        }
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];
        const pink = Math.min(r, b) - g;
        // Erase magenta/purple cast shadows & pink edges
        if (pink > 10) {
          if (
            (a < 235 && pink > 13) ||
            (pink > 22 && (r > 65 || b > 65) && g < Math.min(r, b) * 0.76) ||
            (a < 200 && r > 165 && b > 160 && r + b - g * 2 > 16)
          ) {
            d[i + 3] = 0;
            continue;
          }
          const cap = Math.min(255, g + 6);
          const pull = Math.min(1, (pink - 10) / 18);
          r = Math.round(r * (1 - pull) + cap * pull);
          b = Math.round(b * (1 - pull) + cap * pull);
          if (a < 185 && pink > 18) a = 0;
        }
        // Erase translucent pale floor shadows & unit pedestal tile-grids in bottom band
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
        if (inLower && a < 92 && sat < 0.18) {
          d[i + 3] = 0;
          continue;
        }
        if (inBottomTile && sat < 0.14 && maxC > 55 && maxC < 185) {
          // Erase neutral grey isometric pedestal tile under showcase knight/cavalry
          const distFromCenter = Math.abs(x - w * 0.5) / (w * 0.5);
          if (y > h * 0.84 || distFromCenter > 0.24) {
            d[i + 3] = 0;
            continue;
          }
        }
        // Clean stray cyan outer-corner shadow blobs
        const cyan = Math.min(g, b) - r;
        if (y > h * 0.46 && x > w * 0.80 && cyan > 68 && r < 72 && b > 115) {
          d[i + 3] = 0;
          continue;
        }
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
        d[i + 3] = a;
        if (a > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    ctx.putImageData(id, 0, 0);
    if (maxX > minX && maxY > minY) {
      const pad = 2;
      const x0 = Math.max(0, minX - pad);
      const y0 = Math.max(0, minY - pad);
      const cw = Math.min(w - x0, maxX - minX + 1 + pad * 2);
      const ch = Math.min(h - y0, maxY - minY + 1 + pad * 2);
      const out = document.createElement('canvas');
      out.width = cw;
      out.height = ch;
      const octx = out.getContext('2d');
      if (octx) {
        octx.drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
        return out.toDataURL('image/png');
      }
    }
    return c.toDataURL('image/png');
  } catch {
    return img.src;
  }
}

const CleanedShowcaseImg: React.FC<{
  src: string;
  alt?: string;
  className?: string;
  stripFloorTile?: boolean;
}> = ({src, alt = '', className = '', stripFloorTile = false}) => {
  const cacheKey = `${src}::${stripFloorTile ? 1 : 0}`;
  const [cleanSrc, setCleanSrc] = useState<string>(
    () => CLEANED_SHOWCASE_CACHE.get(cacheKey) ?? src,
  );
  useEffect(() => {
    const cached = CLEANED_SHOWCASE_CACHE.get(cacheKey);
    if (cached) {
      setCleanSrc(cached);
      return;
    }
    let alive = true;
    const im = new Image();
    im.onload = () => {
      if (!alive) return;
      const cleaned = cleanShowcaseSpriteDataUrl(im, stripFloorTile);
      CLEANED_SHOWCASE_CACHE.set(cacheKey, cleaned);
      setCleanSrc(cleaned);
    };
    im.src = src;
    return () => {
      alive = false;
    };
  }, [src, cacheKey, stripFloorTile]);

  return (
    <img
      src={cleanSrc}
      alt={alt}
      draggable={false}
      className={className}
    />
  );
};

const AoeRoyalEmblem: React.FC<{size?: number}> = ({size = 46}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className="shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]">
    {/* Crossed Medieval Longswords */}
    <path
      d="M11 53L48 16M48 16L54 10M43 13L51 21M16 56L8 48"
      stroke="#CBD5E1"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path
      d="M53 53L16 16M16 16L10 10M21 13L13 21M48 56L56 48"
      stroke="#E2E8F0"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    {/* Heraldic Bronze & Crimson Shield */}
    <path
      d="M32 10L50 17V33C50 44 41.5 52 32 56C22.5 52 14 44 14 33V17L32 10Z"
      fill="url(#aoeShieldGrad)"
      stroke="#FDE047"
      strokeWidth="2.4"
    />
    <path
      d="M32 14L46 19.5V32.5C46 41.2 39.4 47.8 32 51.2C24.6 47.8 18 41.2 18 32.5V19.5L32 14Z"
      stroke="#9A6B20"
      strokeWidth="1.2"
      fill="none"
    />
    {/* Golden Sovereign Crown */}
    <path
      d="M21 38L23.5 25L32 31L40.5 25L43 38H21Z"
      fill="#FACC15"
      stroke="#FEF08A"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <circle cx="23.5" cy="23.2" r="2" fill="#FEF08A" />
    <circle cx="32" cy="21.5" r="2.4" fill="#FEF08A" />
    <circle cx="40.5" cy="23.2" r="2" fill="#FEF08A" />
    <rect x="21" y="38" width="22" height="3.2" rx="1" fill="#CA8A04" />
    <defs>
      <linearGradient id="aoeShieldGrad" x1="32" y1="10" x2="32" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#7F1D1D" />
        <stop offset="0.55" stopColor="#450A0A" />
        <stop offset="1" stopColor="#1C1917" />
      </linearGradient>
    </defs>
  </svg>
);

// ============================================================================
// PRE-GAME MULTI-FACTION SKIRMISH LOBBY (2-6 SLOTS, REAL TEAMS & DYNAMIC CTA)
// ============================================================================

interface PreGameLobbyProps {
  settings: MatchSettings;
  onUpdateSettings: (patch: Partial<MatchSettings>) => void;
  onSelectGameModePreset: (mode: GameModeId) => void;
  savedMatch: SavedMatchSummary | null;
  onStartMatch: () => void;
  onResumeSavedMatch: () => void;
  onOpenHowToPlay: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  mpRole: MpRole;
  mpStatus: MpConnectionStatus;
  mpRoomCode: string;
  mpRoomTitle: string;
  mpIsPublic: boolean;
  mpPeers: MpPeerInfo[];
  mpLocalSlotIndex: number;
  mpChat: MpChatEntry[];
  mpError: string | null;
  mpPlayerName: string;
  mpJoinCode: string;
  lastRoom: {code: string; ts: number} | null;
  onMpPlayerNameChange: (name: string) => void;
  onMpJoinCodeChange: (code: string) => void;
  onMpHostRoom: (opts: {title: string; isPublic: boolean}) => void;
  onMpJoinRoom: (code?: string) => void;
  onMpLeaveRoom: () => void;
  onMpSetVisibility: (isPublic: boolean) => void;
  onMpRejoinLast: () => void;
  onMpSendChat: (text: string) => void;
  onMpClientSlotUpdate: (patch: {
    house?: HouseId;
    color?: TeamColorId;
    team?: TeamId;
    ready?: boolean;
  }) => void;
  netKind?: 'chain' | 'peer';
  onNetKindChange?: (k: 'chain' | 'peer') => void;
}

// the other games in the Smaran collection (one username and password works in all of them)
const MORE_GAMES: Array<[string, string]> = [
  ['Magic Over', '../magic-over/index.html'],
  ['Ludo Freeflow', '../ludo-freeflow/index.html'],
  ['Ludo 3D', '../ludo-freeflow-3d/index.html'],
  ['Yantram', '../yantram/index.html'],
  ['EternalBliss', '../eternalbliss/index.html'],
  ['SmaranWorld', '../smaranworld/index.html'],
];

export const PreGameLobbyModal: React.FC<PreGameLobbyProps> = ({
  settings,
  onUpdateSettings,
  onSelectGameModePreset,
  savedMatch,
  onStartMatch,
  onResumeSavedMatch,
  onOpenHowToPlay,
  isFullscreen,
  onToggleFullscreen,
  mpRole,
  mpStatus,
  mpRoomCode,
  mpRoomTitle,
  mpIsPublic,
  mpPeers,
  mpLocalSlotIndex,
  mpChat,
  mpError,
  mpPlayerName,
  mpJoinCode,
  lastRoom,
  onMpPlayerNameChange,
  onMpJoinCodeChange,
  onMpHostRoom,
  onMpJoinRoom,
  onMpLeaveRoom,
  onMpSetVisibility,
  onMpRejoinLast,
  onMpSendChat,
  onMpClientSlotUpdate,
  netKind,
  onNetKindChange,
}) => {
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [copiedCodeNotice, setCopiedCodeNotice] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [menuView, setMenuView] = useState<
    'home' | 'skirmish' | 'multiplayer' | 'lobbyBrowser' | 'houses'
  >(() =>
    mpRole !== 'offline'
      ? 'multiplayer'
      : mpJoinCode.trim().length >= 4
        ? 'lobbyBrowser'
        : 'home',
  );
  const prevMpRoleRef = useRef<MpRole>(mpRole);
  useEffect(() => {
    if (mpRole !== 'offline') {
      setMenuView('multiplayer');
    } else if (prevMpRoleRef.current !== 'offline') {
      setMenuView((v) => (v === 'multiplayer' ? 'lobbyBrowser' : v));
    }
    prevMpRoleRef.current = mpRole;
  }, [mpRole]);
  const isMpClient = mpRole === 'client';
  const isMpHost = mpRole === 'host';
  const slots = settings.slots;
  const formatInfo = computeMatchFormatInfo(slots, settings.gameMode);
  const playerHouse: HouseId = slots[mpLocalSlotIndex]?.house ?? slots[0]?.house ?? 'veridia';
  const playerHouseDef = HOUSE_DEFS[playerHouse];
  const playerArchDef = ARCH_SET_DEFS[playerHouseDef.archSet];
  const showcaseArt = getHouseShowcaseAssets(playerHouse);

  const cycleHomeHouse = (delta: number) => {
    const idx = HOUSE_ORDER.indexOf(playerHouse);
    const nextHouse = HOUSE_ORDER[(idx + delta + HOUSE_ORDER.length) % HOUSE_ORDER.length];
    const targetSlotIdx = isMpClient ? mpLocalSlotIndex : 0;
    handleSlotHouseChange(targetSlotIdx, nextHouse);
  };

  const startEraNum: EraIndex =
    settings.startingEra === 'max_sovereign' ? 3 : settings.startingEra;

  const commitSlots = (nextSlots: LobbySlot[]) => {
    if (isMpClient) return;
    const normalized = nextSlots.map((s, idx) => ({
      ...s,
      id: idx,
      isHuman: idx === 0 ? true : Boolean(s.isHuman),
    }));
    onUpdateSettings({
      slots: normalized,
      playerColor: normalized[0]?.color ?? 'teal',
      aiColor: normalized[1]?.color ?? 'amber',
    });
  };

  const handleCopyInvite = () => {
    const link = buildInviteUrl(mpRoomCode);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      void navigator.clipboard.writeText(link).catch(() => {});
    }
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 2000);
  };

  const handleCopyCode = () => {
    if (mpRoomCode && navigator.clipboard && navigator.clipboard.writeText) {
      void navigator.clipboard.writeText(mpRoomCode).catch(() => {});
    }
    setCopiedCodeNotice(true);
    window.setTimeout(() => setCopiedCodeNotice(false), 2000);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatDraft.trim()) return;
    onMpSendChat(chatDraft);
    setChatDraft('');
  };

  const handleApplyFormatPreset = (preset: FormatPresetId) => {
    commitSlots(createSlotsForPreset(preset, slots));
  };

  const handleAddAiSlot = () => {
    if (slots.length >= 6) return;
    const usedColors = new Set(slots.map((s) => s.color));
    const nextColor: TeamColorId =
      BANNER_COLOR_ORDER.find((c) => !usedColors.has(c)) ??
      BANNER_COLOR_ORDER[slots.length % BANNER_COLOR_ORDER.length];
    const usedHouses = new Set(slots.map((s) => s.house));
    const nextHouse: HouseId =
      HOUSE_ORDER.find((h) => !usedHouses.has(h)) ??
      HOUSE_ORDER[slots.length % HOUSE_ORDER.length];
    const allFfa = slots.every((s) => s.team === 'FFA');
    const t1Count = slots.filter((s) => s.team === 1).length;
    const t2Count = slots.filter((s) => s.team === 2).length;
    const nextTeam: TeamId = allFfa ? 'FFA' : t1Count <= t2Count ? 1 : 2;
    const baseDiff: SlotDifficulty =
      slots.find((s) => !s.isHuman)?.difficulty ?? 'moderate';

    commitSlots([
      ...slots,
      {
        id: slots.length,
        isHuman: false,
        house: nextHouse,
        team: nextTeam,
        color: nextColor,
        difficulty: baseDiff,
      },
    ]);
  };

  const handleRemoveAiSlot = (idx: number) => {
    if (idx === 0 || slots.length <= 2) return;
    commitSlots(slots.filter((_, i) => i !== idx));
  };

  const handleSlotHouseChange = (idx: number, house: HouseId) => {
    if (isMpClient) {
      if (idx === mpLocalSlotIndex) onMpClientSlotUpdate({house});
      return;
    }
    commitSlots(slots.map((s, i) => (i === idx ? {...s, house} : s)));
  };

  const handleSlotTeamChange = (idx: number, team: TeamId) => {
    if (isMpClient) {
      if (idx === mpLocalSlotIndex) onMpClientSlotUpdate({team});
      return;
    }
    commitSlots(slots.map((s, i) => (i === idx ? {...s, team} : s)));
  };

  const handleSlotDifficultyChange = (idx: number, difficulty: SlotDifficulty) => {
    if (isMpClient) return;
    commitSlots(slots.map((s, i) => (i === idx ? {...s, difficulty} : s)));
  };

  // Automatically prevent duplicate banner colors by cleanly swapping with any slot currently holding targetColor!
  const handleSlotColorChange = (idx: number, targetColor: TeamColorId) => {
    if (isMpClient) {
      if (idx === mpLocalSlotIndex) onMpClientSlotUpdate({color: targetColor});
      return;
    }
    const currentSlot = slots[idx];
    if (!currentSlot || currentSlot.color === targetColor) return;
    const oldColor = currentSlot.color;
    const swapIdx = slots.findIndex((s, i) => i !== idx && s.color === targetColor);
    const next = slots.map((s, i) => {
      if (i === idx) return {...s, color: targetColor};
      if (i === swapIdx) return {...s, color: oldColor};
      return s;
    });
    commitSlots(next);
  };

  const handleStartingEraChange = (val: StartingEraOption) => {
    const num: EraIndex = val === 'max_sovereign' ? 3 : val;
    const nextEnd: EraIndex =
      settings.endingEraCap < num ? num : settings.endingEraCap;
    onUpdateSettings({startingEra: val, endingEraCap: nextEnd});
  };

  const handleEndingEraChange = (val: EraIndex) => {
    const clamped: EraIndex = val < startEraNum ? startEraNum : val;
    onUpdateSettings({endingEraCap: clamped});
  };

  const matchesPreset = (preset: FormatPresetId): boolean => {
    if (preset === '1v1') {
      return slots.length === 2 && slots[0].team === 1 && slots[1].team === 2;
    }
    if (preset === '2v2') {
      return (
        slots.length === 4 &&
        slots[0].team === 1 &&
        slots[1].team === 1 &&
        slots[2].team === 2 &&
        slots[3].team === 2
      );
    }
    if (preset === '3v3') {
      return (
        slots.length === 6 &&
        slots[0].team === 1 &&
        slots[1].team === 1 &&
        slots[2].team === 1 &&
        slots[3].team === 2 &&
        slots[4].team === 2 &&
        slots[5].team === 2
      );
    }
    if (preset === '4p_ffa') {
      return slots.length === 4 && slots.every((s) => s.team === 'FFA');
    }
    return slots.length === 6 && slots.every((s) => s.team === 'FFA');
  };

  // ============================================================================
  // VIEW 1: CLASSIC AGE OF EMPIRES II MAIN HALL (HOME SCREEN)
  // ============================================================================
  if (menuView === 'home') {
    const mapInfo = MAP_DEFS[settings.mapType];
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Yugam Main Menu"
        data-overlay-container=""
        data-playground-modal="true"
        style={{touchAction: 'pan-y'}}
        className="absolute inset-0 z-40 overflow-y-auto bg-gradient-to-b from-black/45 via-black/25 to-black/75">
        <div className="min-h-full w-full flex flex-col justify-between p-3 sm:p-5 lg:p-7 max-w-6xl mx-auto gap-4">
          {/* TOP BAR: Royal AoE2 Crest Plaque + Quick Utility Controls */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-1.5 rounded-xl bg-gradient-to-b from-[#2A1D13] to-[#140E0A] border-2 border-[#C89B49] shadow-[0_0_24px_rgba(200,155,73,0.28)]">
                <AoeRoyalEmblem size={46} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1
                    className="text-2xl sm:text-4xl lg:text-[42px] leading-none font-black tracking-[0.12em] bg-gradient-to-b from-[#FFF7D6] via-[#EAB308] to-[#A16207] bg-clip-text text-transparent drop-shadow-[0_3px_6px_rgba(0,0,0,0.9)]"
                    style={{fontFamily: THEME.fontDisplay}}>
                    YUGAM
                  </h1>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="h-[1px] w-6 sm:w-10 bg-gradient-to-r from-transparent to-[#C89B49]" />
                  <p
                    className="text-[10px] sm:text-xs font-bold tracking-[0.26em] uppercase text-[#E7CFA1]"
                    style={{fontFamily: THEME.fontDisplay}}>
                    The Age of Sovereigns
                  </p>
                  <span className="h-[1px] w-6 sm:w-10 bg-gradient-to-l from-transparent to-[#C89B49]" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenHowToPlay}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1C1510]/90 hover:bg-[#2C2118] border border-[#C89B49]/75 text-[#F6E7C8] text-xs font-bold flex items-center gap-1.5 shadow-lg transition-colors">
                <HelpCircle size={15} className="text-[#EAB308]" />
                <span className="hidden sm:inline">Manual</span>
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className={`min-w-[40px] min-h-[40px] px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 shadow-lg transition-colors active:scale-95 ${
                  isFullscreen
                    ? 'bg-[#C89B49] border-[#FEF08A] text-[#1A120A]'
                    : 'bg-[#1C1510]/90 hover:bg-[#2C2118] border-[#C89B49]/75 text-[#FDE68A]'
                }`}>
                <FullscreenIcon active={isFullscreen} size={15} />
                <span className="hidden sm:inline">
                  {isFullscreen ? 'Exit' : 'Fullscreen'}
                </span>
              </button>
            </div>
          </div>

          {/* CENTER STAGE: Classic AoE2 Left Heraldic Banner Stack + Right Illustrated Citadel Courtyard */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center my-auto">
            {/* LEFT COLUMN: Carved Mahogany & Hammered-Brass AoE2 Menu Plaques */}
            <div className="lg:col-span-5 flex flex-col gap-2.5">
              {/* 1. SINGLE PLAYER (SKIRMISH STAGING ROOM) */}
              <button
                type="button"
                onClick={() => setMenuView('skirmish')}
                className="group relative w-full text-left px-4 py-3.5 rounded-lg bg-gradient-to-r from-[#2A1D12]/95 via-[#1F160F]/95 to-[#16110D]/90 hover:from-[#3A2818] hover:via-[#2B1E13] hover:to-[#1E160F] border-2 border-[#C89B49] hover:border-[#FEF08A] shadow-[0_6px_20px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(254,240,138,0.28)] transition-all active:scale-[0.99] flex items-center gap-3.5">
                <span className="w-11 h-11 rounded-lg bg-gradient-to-b from-[#7F1D1D] to-[#450A0A] border border-[#FDE047]/80 flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform">
                  <Swords size={22} className="text-[#FEF08A]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className="text-base sm:text-lg font-black tracking-wider text-[#FFF7D6] group-hover:text-[#FDE047] transition-colors"
                    style={{fontFamily: THEME.fontDisplay}}>
                    SINGLE PLAYER
                  </div>
                  <div className="text-[11px] text-[#D4C3A1] truncate">
                    Skirmish Lobby · 2–6 Factions, 6 Maps &amp; 4 Modes
                  </div>
                </div>
                <ChevronRight
                  size={18}
                  className="text-[#C89B49] group-hover:text-[#FEF08A] group-hover:translate-x-0.5 transition-all shrink-0"
                />
              </button>

              {/* 2. MULTIPLAYER (WEBRTC P2P ONLINE LOBBY & ROOMS) */}
              <button
                type="button"
                onClick={() =>
                  setMenuView(mpRole === 'offline' ? 'lobbyBrowser' : 'multiplayer')
                }
                className="group relative w-full text-left px-4 py-3.5 rounded-lg bg-gradient-to-r from-[#282114]/95 via-[#201A11]/95 to-[#17130D]/92 hover:from-[#362C1B] hover:via-[#2B2216] hover:to-[#201A11] border-2 border-[#C89B49]/90 hover:border-[#F3DFAC] shadow-[0_6px_20px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(232,200,122,0.25)] transition-all active:scale-[0.99] flex items-center gap-3.5">
                <span className="w-11 h-11 rounded-lg bg-gradient-to-b from-[#7A541C] to-[#4E3410] border border-[#E6C272]/85 flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform">
                  <Globe size={22} className="text-[#FFF3D1]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-base sm:text-lg font-black tracking-wider text-[#FFF6DC] group-hover:text-[#F3DFAC] transition-colors"
                      style={{fontFamily: THEME.fontDisplay}}>
                      MULTIPLAYER
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-[#3B2A14] border border-[#C89B49]/80 text-[#E8C87A]">
                      Online Lobby
                    </span>
                  </div>
                  <div className="text-[11px] text-[#D4C3A6] truncate">
                    Browse open realms or raise your own banner
                  </div>
                </div>
                <ChevronRight
                  size={18}
                  className="text-[#E8C87A] group-hover:translate-x-0.5 transition-all shrink-0"
                />
              </button>

              {/* 3. QUICK SKIRMISH (INSTANT LAUNCH) */}
              <button
                type="button"
                onClick={onStartMatch}
                disabled={!formatInfo.isValid}
                data-testid="start-button"
                className="group relative w-full text-left px-4 py-3 rounded-lg bg-gradient-to-r from-[#241B11]/95 via-[#1C160F]/95 to-[#14120F]/90 hover:from-[#332517] hover:via-[#261D13] hover:to-[#1C1812] border border-[#C89B49]/85 hover:border-[#FDE047] shadow-[0_4px_16px_rgba(0,0,0,0.55)] transition-all active:scale-[0.99] flex items-center gap-3.5">
                <span className="w-10 h-10 rounded-lg bg-gradient-to-b from-[#CA8A04] to-[#854D0E] border border-[#FEF08A]/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Play size={20} className="text-[#1A120A] fill-slate-950 ml-0.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className="text-sm sm:text-base font-black tracking-wider text-[#FEF08A] group-hover:text-white transition-colors"
                    style={{fontFamily: THEME.fontDisplay}}>
                    QUICK BATTLE
                  </div>
                  <div className="text-[11px] text-[#C8B99B] truncate">
                    {formatInfo.playButtonLabel} · {mapInfo.name} ({settings.mapWidth}×{settings.mapHeight})
                  </div>
                </div>
                <ChevronRight
                  size={17}
                  className="text-[#C89B49] group-hover:text-[#FEF08A] group-hover:translate-x-0.5 transition-all shrink-0"
                />
              </button>

              {/* 4. RESUME SAVED MATCH (WHEN PRESENT) */}
              {savedMatch && (
                <button
                  type="button"
                  onClick={onResumeSavedMatch}
                  className="group w-full text-left px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#3A2810]/95 to-[#24190C]/95 hover:from-[#4C3515] hover:to-[#2F2110] border border-[#EAB308] shadow-md transition-all flex items-center gap-3">
                  <span className="w-9 h-9 rounded-lg bg-[#EAB308]/20 border border-[#FDE047]/80 flex items-center justify-center shrink-0">
                    <RotateCw size={17} className="text-[#FDE047]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-black tracking-wider text-[#FEF08A]"
                      style={{fontFamily: THEME.fontDisplay}}>
                      RESUME SAVED REALM
                    </div>
                    <div className="text-[10px] text-[#E5D3B3] truncate">
                      {savedMatch.formatLabel} · {MAP_DEFS[savedMatch.mapType].shortName} ({savedMatch.mapWidth}×{savedMatch.mapHeight}) · {formatTime(savedMatch.elapsedTime)}
                    </div>
                  </div>
                </button>
              )}

              {/* 5. SECONDARY ROW: GREAT HOUSES ALMANAC & FIELD MANUAL */}
              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setMenuView('houses')}
                  className="group px-3.5 py-2.5 rounded-lg bg-[#1A1511]/90 hover:bg-[#292018] border border-[#B48A3E]/70 hover:border-[#FDE047] text-left transition-all flex items-center gap-2.5 shadow-md">
                  <Crown size={18} className="text-[#EAB308] shrink-0" />
                  <div className="min-w-0">
                    <div
                      className="text-xs font-black tracking-wider text-[#F6E7C8] group-hover:text-[#FDE047]"
                      style={{fontFamily: THEME.fontDisplay}}>
                      GREAT HOUSES
                    </div>
                    <div className="text-[10px] text-[#A6947A] truncate">
                      7 Civilizations
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onOpenHowToPlay}
                  className="group px-3.5 py-2.5 rounded-lg bg-[#1A1511]/90 hover:bg-[#292018] border border-[#B48A3E]/70 hover:border-[#FDE047] text-left transition-all flex items-center gap-2.5 shadow-md">
                  <BookOpen size={18} className="text-[#E8C87A] shrink-0" />
                  <div className="min-w-0">
                    <div
                      className="text-xs font-black tracking-wider text-[#F6E7C8] group-hover:text-[#E8C87A]"
                      style={{fontFamily: THEME.fontDisplay}}>
                      FIELD MANUAL
                    </div>
                    <div className="text-[10px] text-[#A6947A] truncate">
                      Hotkeys &amp; Rules
                    </div>
                  </div>
                </button>
              </div>

              {/* 6. MORE GAMES: one account works in all of them */}
              <div className="pt-1 flex flex-col gap-1.5">
                <div className="text-[10px] uppercase tracking-widest text-[#C8B99B] font-black">More games</div>
                <div className="flex flex-wrap gap-1.5">
                  {MORE_GAMES.map(([name, href]) => (
                    <a
                      key={href}
                      href={href}
                      target="_blank"
                      rel="noopener"
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1A1511]/90 hover:bg-[#292018] border border-[#634F3A] hover:border-[#C89B49] text-xs font-bold text-[#F5E6C8] inline-flex items-center transition-colors">
                      {name}
                    </a>
                  ))}
                </div>
                <p className="text-[11px] text-[#A6947A]">
                  One account for all of them.{' '}
                  <a href="../index.html" target="_blank" rel="noopener" className="text-[#E8C87A] underline underline-offset-2">
                    See everything at Smaran
                  </a>
                </p>
              </div>
            </div>

            {/* RIGHT COLUMN: AoE2 Illustrated Castle Courtyard & Live Regional Civilization Showcase */}
            <div className="lg:col-span-7 flex flex-col">
              <div className="relative rounded-xl overflow-hidden border-2 border-[#C89B49] bg-gradient-to-b from-[#1D1610]/95 via-[#15120E]/95 to-[#120E0A]/95 shadow-[0_14px_40px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(254,240,138,0.28)]">
                {/* Decorative Corner Brass Rivets */}
                <span className="absolute top-2 left-2 w-2 h-2 rounded-full bg-[#EAB308]/80 border border-black/60 z-20" />
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#EAB308]/80 border border-black/60 z-20" />

                {/* Painted Citadel & Keep Courtyard Diorama */}
                <div className="relative h-52 sm:h-64 overflow-hidden bg-gradient-to-b from-[#231912] via-[#3A2616] to-[#1D160F] flex items-end justify-center px-4 pb-3">
                  {/* Golden sunset glow behind citadel */}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(ellipse at 50% 72%, rgba(234,179,8,0.34) 0%, rgba(180,83,9,0.16) 42%, rgba(15,23,42,0.75) 100%)',
                    }}
                  />
                  {/* Subtle highland ground plane */}
                  <div className="absolute bottom-0 inset-x-0 h-14 bg-gradient-to-t from-[#120E0A] via-[#1E2417]/80 to-transparent pointer-events-none" />

                  {/* Background Keep Hall (left flank) */}
                  <CleanedShowcaseImg
                    src={showcaseArt.keep}
                    className="relative z-10 h-28 sm:h-36 object-contain -mr-8 sm:-mr-10 mb-2 opacity-95 drop-shadow-[0_10px_14px_rgba(0,0,0,0.8)] select-none pointer-events-none"
                  />
                  {/* Centerpiece Regional Citadel */}
                  <CleanedShowcaseImg
                    src={showcaseArt.citadel}
                    alt={`${playerHouseDef.name} Citadel`}
                    className="relative z-10 h-44 sm:h-56 object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.9)] select-none pointer-events-none"
                  />
                  {/* Heroic Unique Unit (right foreground) */}
                  <CleanedShowcaseImg
                    src={showcaseArt.hero}
                    stripFloorTile
                    className="relative z-10 h-28 sm:h-36 object-contain -ml-7 sm:-ml-9 mb-1 drop-shadow-[0_10px_16px_rgba(0,0,0,0.88)] select-none pointer-events-none"
                  />

                  {/* Top-left Architecture Style Seal */}
                  <div
                    style={{
                      backgroundColor: playerArchDef.badgeBg,
                      borderColor: playerArchDef.badgeBorder,
                      color: playerArchDef.badgeText,
                    }}
                    className="absolute top-3 left-5 z-20 px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider backdrop-blur-sm shadow">
                    {playerArchDef.name} Architecture
                  </div>

                  {/* Top-right House Switcher Arrows */}
                  <div className="absolute top-2.5 right-5 z-20 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => cycleHomeHouse(-1)}
                      aria-label="Previous House"
                      className="w-8 h-8 rounded-lg bg-black/65 hover:bg-[#2A1D12] border border-[#C89B49]/80 text-[#FEF08A] flex items-center justify-center transition-colors">
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleHomeHouse(1)}
                      aria-label="Next House"
                      className="w-8 h-8 rounded-lg bg-black/65 hover:bg-[#2A1D12] border border-[#C89B49]/80 text-[#FEF08A] flex items-center justify-center transition-colors">
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>

                {/* Parchment-Trimmed House Chronicle Footer */}
                <div className="p-3.5 sm:p-4 border-t-2 border-[#C89B49]/70 bg-gradient-to-b from-[#1B1510] to-[#12100E] flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <HouseCrest house={playerHouse} size={32} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2
                            className="text-base sm:text-lg font-black tracking-wide text-[#FFF7D6]"
                            style={{fontFamily: THEME.fontDisplay}}>
                            {playerHouseDef.name}
                          </h2>
                          <span className="text-[11px] font-bold text-[#EAB308]">
                            · {playerHouseDef.archetype}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#E8C87A] font-semibold">
                          {playerHouseDef.uniqueUnitSummary}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[#E5D7BC]">
                    <div className="px-2.5 py-1.5 rounded bg-black/35 border border-[#C89B49]/30">
                      <span className="text-[#EAB308] font-bold">✦ </span>
                      {playerHouseDef.bonuses[0]}
                    </div>
                    <div className="px-2.5 py-1.5 rounded bg-black/35 border border-[#C89B49]/30">
                      <span className="text-[#EAB308] font-bold">✦ </span>
                      {playerHouseDef.bonuses[1]}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM CHRONICLE BAR (AoE2 Style) */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-[#14100D]/90 border border-[#B48A3E]/55 text-[11px] text-[#D4C3A1]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black text-[#EAB308] uppercase tracking-wider text-[10px]">
                Active Setup:
              </span>
              <span>
                <strong className="text-[#FFF7D6]">{formatInfo.formatLabel}</strong> ·{' '}
                {GAME_MODE_DEFS[settings.gameMode].name} · {mapInfo.name} ({settings.mapWidth}×{settings.mapHeight})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMenuView('skirmish')}
              className="text-[11px] font-black text-[#E8C87A] hover:text-[#FFF3D1] uppercase tracking-wider">
              Customize Match →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VIEW 2: GREAT HOUSES ALMANAC (7 CIVILIZATIONS & REGIONAL ARCHITECTURE)
  // ============================================================================
  if (menuView === 'houses') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Yugam Great Houses Almanac"
        data-overlay-container=""
        data-playground-modal="true"
        style={{touchAction: 'pan-y'}}
        className="absolute inset-0 z-40 overflow-y-auto bg-black/75">
        <div className="min-h-full flex flex-col items-center p-3 sm:p-5">
          <div
            style={{touchAction: 'pan-y'}}
            className="m-auto w-full max-w-5xl max-h-[calc(100dvh-20px)] overflow-y-auto flex flex-col bg-gradient-to-b from-[#1B1510] to-[#130F0B] border-2 border-[#C89B49] rounded-xl p-3.5 sm:p-5 gap-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#C89B49]/50">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMenuView('home')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#241B12] hover:bg-[#332619] border border-[#C89B49]/75 text-[#FEF08A] text-xs font-bold flex items-center gap-1.5">
                  <ArrowLeft size={14} />
                  Main Hall
                </button>
                <div>
                  <h2
                    className="text-lg sm:text-xl font-black tracking-wider text-[#FFF7D6]"
                    style={{fontFamily: THEME.fontDisplay}}>
                    GREAT HOUSES OF THE LAND
                  </h2>
                  <p className="text-[11px] text-[#C8B99B]">
                    7 Playable Civilizations across 5 Painted Regional Architectural Styles
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {HOUSE_ORDER.map((hid) => {
                const hd = HOUSE_DEFS[hid];
                const ad = ARCH_SET_DEFS[hd.archSet];
                const art = getHouseShowcaseAssets(hid);
                const selected = hid === playerHouse;
                return (
                  <div
                    key={hid}
                    className={`rounded-xl border-2 p-3 flex flex-col gap-2 transition-colors ${
                      selected
                        ? 'bg-[#221A11] border-[#FDE047] shadow-[0_0_18px_rgba(234,179,8,0.2)]'
                        : 'bg-[#201912]/92 border-[#B48A3E]/45 hover:border-[#C89B49]'
                    }`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <HouseCrest house={hid} size={28} />
                        <div className="min-w-0">
                          <div
                            className="text-sm font-black text-[#FFF7D6] truncate"
                            style={{fontFamily: THEME.fontDisplay}}>
                            {hd.name}
                          </div>
                          <div className="text-[10px] font-bold text-[#EAB308]">
                            {hd.archetype}
                          </div>
                        </div>
                      </div>
                      <span
                        style={{
                          backgroundColor: ad.badgeBg,
                          borderColor: ad.badgeBorder,
                          color: ad.badgeText,
                        }}
                        className="px-2 py-0.5 rounded border text-[9px] font-bold shrink-0">
                        {ad.shortName}
                      </span>
                    </div>

                    <div className="h-24 rounded-lg bg-gradient-to-b from-[#231912] via-[#2C1E13] to-[#14100C] border border-[#B48A3E]/30 flex items-end justify-center gap-1 px-2 pb-1 overflow-hidden">
                      <CleanedShowcaseImg src={art.keep} className="h-16 object-contain opacity-95" />
                      <CleanedShowcaseImg src={art.citadel} className="h-22 max-h-[88px] object-contain" />
                      <CleanedShowcaseImg src={art.hero} stripFloorTile className="h-16 object-contain" />
                    </div>

                    <div className="text-[11px] text-[#E8C87A] font-semibold">
                      {hd.uniqueUnitSummary}
                    </div>
                    <ul className="text-[11px] text-[#E5D7BC] space-y-0.5">
                      <li>• {hd.bonuses[0]}</li>
                      <li>• {hd.bonuses[1]}</li>
                    </ul>

                    <button
                      type="button"
                      onClick={() => {
                        handleSlotHouseChange(isMpClient ? mpLocalSlotIndex : 0, hid);
                        setMenuView('home');
                      }}
                      className={`mt-auto min-h-[34px] px-3 py-1 rounded-lg text-xs font-black transition-colors ${
                        selected
                          ? 'bg-[#EAB308] text-[#1A120A]'
                          : 'bg-[#241B12] hover:bg-[#36281A] border border-[#C89B49]/75 text-[#FEF08A]'
                      }`}>
                      {selected ? 'Selected as Your House' : `Pledge to ${hd.shortName}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VIEW 2B: PUBLIC MULTIPLAYER LOBBY BROWSER
  // ============================================================================
  if (menuView === 'lobbyBrowser') {
    return (
      <LobbyBrowserView
        mpStatus={mpStatus}
        mpPlayerName={mpPlayerName}
        mpJoinCode={mpJoinCode}
        mpError={mpError}
        lastRoom={lastRoom}
        highlightCode={mpJoinCode.trim().length >= 4 ? mpJoinCode.trim() : undefined}
        onBackHome={() => setMenuView('home')}
        onMpPlayerNameChange={onMpPlayerNameChange}
        onMpJoinCodeChange={onMpJoinCodeChange}
        onMpHostRoom={onMpHostRoom}
        onMpJoinRoom={onMpJoinRoom}
        onMpRejoinLast={onMpRejoinLast}
        netKind={netKind}
        onNetKindChange={onNetKindChange}
      />
    );
  }

  // ============================================================================
  // VIEW 3: AOE2 SKIRMISH & MULTIPLAYER STAGING ROOM
  // ============================================================================
  const guestHumanSlots = slots.filter((s, idx) => idx > 0 && s.isHuman);
  const readyGuestCount = guestHumanSlots.filter((s) => Boolean(s.isReady)).length;
  const allGuestsReady = guestHumanSlots.every((s) => Boolean(s.isReady));
  const hostWaitingForReady =
    isMpHost && guestHumanSlots.length > 0 && !allGuestsReady;
  const myReadyState = Boolean(slots[mpLocalSlotIndex]?.isReady);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Yugam Skirmish Setup"
      data-overlay-container=""
      data-playground-modal="true"
      style={{touchAction: 'pan-y'}}
      className="absolute inset-0 z-40 bg-black/70 overflow-y-auto">
      <div className="min-h-full flex flex-col items-center p-2 sm:p-4">
        <div
          style={{touchAction: 'pan-y'}}
          className="m-auto w-full max-w-5xl max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-gradient-to-b from-[#1A1511] via-[#19130E] to-[#130F0B] border-2 border-[#C89B49] rounded-xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-[0_14px_45px_rgba(0,0,0,0.82)]">
          {/* Header + Primary Dynamic Action Bar (always visible above scroll fold on 800x360!) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#C89B49]/55">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMenuView('home')}
                title="Back to Main Hall"
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#241B12] hover:bg-[#35271A] border border-[#C89B49]/75 text-[#FEF08A] text-xs font-bold flex items-center gap-1 shrink-0 transition-colors">
                <ArrowLeft size={14} />
                <span className="hidden sm:inline">Main Hall</span>
              </button>
              <div className="min-w-0">
                <h1
                  className="text-lg sm:text-2xl [@media(max-height:450px)]:text-base leading-tight font-black tracking-wider bg-gradient-to-b from-[#FFF7D6] to-[#EAB308] bg-clip-text text-transparent"
                  style={{fontFamily: THEME.fontDisplay}}>
                  {menuView === 'multiplayer' ? 'MULTIPLAYER STAGING ROOM' : 'SKIRMISH STAGING ROOM'}
                </h1>
                <p className="text-[10px] sm:text-xs text-[#C8B99B] line-clamp-1 [@media(max-height:450px)]:hidden">
                  {menuView === 'multiplayer'
                    ? netKind === 'peer'
                      ? 'Host or join a live WebRTC room, assign human & AI factions, and launch together.'
                      : 'Set up the match together, then launch. Nobody hosts it: every player\'s screen plays the same battle.'
                    : 'Configure 2–6 Highland factions, team alliances, battlefield maps & victory rules.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {isMpClient && (
                <button
                  type="button"
                  onClick={() => onMpClientSlotUpdate({ready: !myReadyState})}
                  className={`min-h-[44px] sm:min-h-[48px] px-4 py-2 rounded-lg font-black text-xs sm:text-sm tracking-wide transition-colors flex items-center justify-center gap-1.5 shadow-lg border ${
                    myReadyState
                      ? 'bg-[#222B18] hover:bg-[#2E3A20] border-[#84CC16] text-[#D9F99D]'
                      : 'bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border-[#E6C272] text-[#FFF6DC]'
                  }`}>
                  <Check size={16} />
                  {myReadyState ? '✔ Ready (Cancel)' : "I'm Ready"}
                </button>
              )}
              <button
                onClick={onStartMatch}
                disabled={!formatInfo.isValid || isMpClient || hostWaitingForReady}
                autoFocus
                data-testid="start-button"
                title={
                  isMpClient
                    ? 'Waiting for Host to start the match'
                    : hostWaitingForReady
                      ? `Waiting for all players to ready (${readyGuestCount}/${guestHumanSlots.length})`
                      : formatInfo.invalidReason ?? formatInfo.playButtonLabel
                }
                className={`min-h-[44px] sm:min-h-[48px] px-4 py-2 rounded-lg font-black text-xs sm:text-sm tracking-wide transition-colors flex items-center justify-center gap-1.5 shadow-lg ${
                  formatInfo.isValid && !isMpClient && !hostWaitingForReady
                    ? 'bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC]'
                    : 'bg-[#362B20] border border-[#634F3A] text-[#D4C3A6] cursor-not-allowed'
                }`}>
                <Play size={16} />
                {isMpClient
                  ? 'Waiting for Host...'
                  : hostWaitingForReady
                    ? `Waiting for Ready (${readyGuestCount}/${guestHumanSlots.length})`
                    : isMpHost
                      ? `Launch Online (${formatInfo.formatLabel})`
                      : formatInfo.playButtonLabel}
              </button>
              {savedMatch && (
                <button
                  onClick={onResumeSavedMatch}
                  className="min-h-[44px] sm:min-h-[48px] bg-[#B48A3E] hover:bg-[#CA9A45] text-[#1A120A] px-3 py-1.5 rounded-lg font-black text-xs flex flex-col items-start justify-center leading-tight shadow-md transition-colors">
                  <span className="flex items-center gap-1">
                    <RotateCw size={13} />
                    RESUME SAVED
                  </span>
                  <span className="text-[9px] font-semibold text-[#24190E]">
                    {savedMatch.formatLabel} · {MAP_DEFS[savedMatch.mapType].shortName} ({savedMatch.mapWidth}×{savedMatch.mapHeight}) ·{' '}
                    {formatTime(savedMatch.elapsedTime)}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenHowToPlay}
                className="min-h-[44px] sm:min-h-[48px] bg-[#2E2318] hover:bg-[#3F3122] border border-[#B48A3E]/70 text-[#F5E6C8] px-3 py-2 rounded-lg font-bold text-xs transition-colors flex items-center justify-center gap-1.5">
                <HelpCircle size={15} />
                <span className="max-[400px]:hidden">Manual</span>
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className={`min-w-[44px] min-h-[44px] sm:min-h-[48px] px-2.5 py-2 rounded-lg border font-bold text-xs transition-colors flex items-center justify-center gap-1.5 active:scale-95 ${
                  isFullscreen
                    ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                    : 'bg-[#2E2318] hover:bg-[#3F3122] border-[#B48A3E]/70 text-[#FDE68A]'
                }`}>
                <FullscreenIcon active={isFullscreen} size={16} />
                <span className="hidden sm:inline">
                  {isFullscreen ? 'Exit' : 'Full'}
                </span>
              </button>
            </div>
          </div>

          {!formatInfo.isValid && formatInfo.invalidReason && (
            <div className="w-full px-3 py-1.5 rounded-lg bg-amber-950/75 border border-amber-400/80 text-amber-200 text-xs font-bold text-center">
              {formatInfo.invalidReason}
            </div>
          )}

          {/* ONLINE MULTIPLAYER PANEL (shown in Multiplayer Staging view only) */}
          {menuView === 'multiplayer' && (
            <div className="w-full flex flex-col gap-2 bg-[#1B150F]/90 border border-[#B48A3E]/70 rounded-lg p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-[#E8C87A] font-black">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        mpStatus === 'hosting' || mpStatus === 'connected'
                          ? 'bg-[#84CC16] animate-pulse'
                          : mpStatus === 'connecting' || mpStatus === 'reconnecting'
                            ? 'bg-amber-400 animate-pulse'
                            : mpStatus === 'error'
                              ? 'bg-rose-500'
                              : 'bg-[#84735D]'
                      }`}
                    />
                    {netKind === 'peer' ? 'Online Multiplayer (P2P)' : __SV_PLAIN__ ? 'Online Room' : 'Blockchain Room (MagicBlock)'}
                  </span>
                  {mpRole !== 'offline' && mpRoomTitle && (
                    <span className="text-xs font-black text-[#F5E6C8]">
                      {mpRoomTitle}
                    </span>
                  )}
                  {mpRole !== 'offline' && mpRoomCode && (
                    <span className="px-2 py-0.5 rounded bg-[#241C14] border border-[#EAB308]/70 text-[#FDE047] font-mono text-xs font-black tracking-widest">
                      ROOM: {mpRoomCode}
                    </span>
                  )}
                  {mpRole !== 'offline' &&
                    (isMpHost ? (
                      <button
                        type="button"
                        onClick={() => onMpSetVisibility(!mpIsPublic)}
                        title="Toggle Public Lobby Listing"
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${
                          mpIsPublic
                            ? 'bg-[#222B18] hover:bg-[#2E3A20] border-[#65A30D]/70 text-[#D9F99D]'
                            : 'bg-[#2E2318] hover:bg-[#3A2B1D] border-[#B48A3E]/70 text-[#FDE68A]'
                        }`}>
                        {mpIsPublic ? <Globe size={11} /> : <Lock size={11} />}
                        {mpIsPublic ? 'Public Lobby' : 'Private'}
                      </button>
                    ) : (
                      <span className="px-2 py-0.5 rounded border border-[#634F3A] bg-[#241C14] text-[10px] font-bold text-[#EAE0CC] inline-flex items-center gap-1">
                        {mpIsPublic ? <Globe size={11} /> : <Lock size={11} />}
                        {mpIsPublic ? 'Public Lobby' : 'Private'}
                      </span>
                    ))}
                  {mpRole !== 'offline' && (
                    <span className="text-[10px] text-[#D4C3A6] font-semibold">
                      {mpPeers.length} Human{mpPeers.length === 1 ? '' : 's'} Connected
                    </span>
                  )}
                </div>

                {mpRole === 'offline' ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMenuView('lobbyBrowser')}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2E2318] hover:bg-[#3F3122] border border-[#C89B49] text-[#FDE68A] text-xs font-bold inline-flex items-center gap-1.5">
                      <Users size={13} />
                      Back to Lobby Browser
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onMpHostRoom({
                          title: `${mpPlayerName.trim() || 'Commander'}'s Realm`,
                          isPublic: true,
                        })
                      }
                      disabled={mpStatus === 'connecting'}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#3A2916] hover:bg-[#4C361D] border border-[#C89B49] text-[#F3DFAC] text-xs font-black transition-colors">
                      {mpStatus === 'connecting' ? 'Opening...' : 'Host Online Room'}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {mpRoomCode && (
                      <>
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#2E2318] hover:bg-[#3F3122] border border-[#C89B49]/80 text-[#FDE047] text-xs font-bold inline-flex items-center gap-1 transition-colors">
                          <Copy size={12} />
                          {copiedCodeNotice ? 'Code Copied!' : 'Copy Room Code'}
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyInvite}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#B48A3E] hover:bg-[#CA9A45] text-[#1A120A] text-xs font-black transition-colors">
                          {copiedNotice ? 'Copied!' : 'Copy Invite Link'}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={onMpLeaveRoom}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#2D1619] hover:bg-red-900/70 border border-red-600/70 text-red-200 text-xs font-bold transition-colors">
                      {isMpHost ? 'Close Room' : 'Leave Room'}
                    </button>
                  </div>
                )}
              </div>

              {mpError && (
                <div className="text-[11px] font-bold text-rose-300 bg-rose-950/60 border border-rose-500/50 rounded px-2.5 py-1">
                  {mpError}
                </div>
              )}

              {mpRole !== 'offline' && (
                <div className="flex flex-col gap-1.5 pt-1 border-t border-[#4D3D2D]/60">
                  <div className="max-h-20 overflow-y-auto flex flex-col gap-0.5 text-[11px] bg-[#130E0A] rounded px-2 py-1 border border-[#3A2E22]">
                    {mpChat.length === 0 ? (
                      <span className="text-[#84735D] italic">Lobby chat ready — say hello!</span>
                    ) : (
                      mpChat.slice(-6).map((c) => (
                        <div key={c.id} className="leading-snug">
                          <span className="font-bold" style={{color: c.color}}>
                            {c.sender}:
                          </span>{' '}
                          <span className="text-[#EAE0CC]">{c.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      placeholder="Type a message to the lobby..."
                      maxLength={180}
                      className="flex-1 min-h-[30px] rounded bg-[#241C14] border border-[#4D3D2D] text-[#F5E6C8] text-xs px-2 focus:outline-none focus:border-[#E6C272]"
                    />
                    <button
                      type="submit"
                      className="min-h-[30px] px-3 rounded bg-[#2E2318] hover:bg-[#3F3122] border border-[#B48A3E]/60 text-[#FDE68A] text-xs font-bold">
                      Send
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* MULTI-FACTION SLOTS TABLE (2 TO 6 SLOTS) + QUICK FORMAT PRESETS */}
          <div className="w-full flex flex-col gap-2 bg-[#1B150F]/80 border border-[#B48A3E]/50 rounded-lg p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                  Factions ({slots.length}/6)
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {FORMAT_PRESETS.map((preset) => {
                    const active = matchesPreset(preset.id);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyFormatPreset(preset.id)}
                        className={`min-h-[30px] px-2 py-0.5 rounded border text-[10px] font-bold transition-colors ${
                          active
                            ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#EAE0CC] hover:border-[#B48A3E]'
                        }`}>
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({lockTeams: !settings.lockTeams})}
                  className={`min-h-[30px] px-2 py-0.5 rounded border text-[10px] font-bold ${
                    settings.lockTeams
                      ? 'bg-[#352817] border-[#C89B49] text-[#F3DFAC]'
                      : 'bg-[#241C14] border-[#634F3A] text-[#D4C3A6]'
                  }`}>
                  Lock Teams: {settings.lockTeams ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={handleAddAiSlot}
                  disabled={slots.length >= 6}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[10px] sm:text-xs font-bold transition-colors ${
                    slots.length < 6
                      ? 'bg-[#3A2916] hover:bg-[#4C361D] border-[#C89B49] text-[#F3DFAC]'
                      : 'bg-[#261E16] border-[#4D3D2D] text-[#84735D] cursor-not-allowed'
                  }`}>
                  + Add AI Player
                </button>
              </div>
            </div>

            {/* Responsive Touch-Friendly Slots Rows */}
            <div className="flex flex-col gap-1.5">
              {slots.map((slot, idx) => {
                const colDef = TEAM_COLOR_DEFS[slot.color];
                const isMySlot = idx === mpLocalSlotIndex;
                const canEditThisSlot = !isMpClient || isMySlot;
                const slotLabel = slot.isHuman
                  ? slot.playerName || (idx === 0 ? 'You' : `Player ${idx + 1}`)
                  : `AI ${idx}`;
                return (
                  <div
                    key={idx}
                    className={`flex flex-wrap lg:flex-nowrap items-center gap-1.5 bg-[#241C14] border rounded-lg px-2 py-1.5 ${
                      isMySlot && mpRole !== 'offline' ? 'ring-1 ring-[#E6C272]' : ''
                    }`}
                    style={{borderColor: `${colDef.primary}70`}}>
                    {/* Slot Identity + Crest */}
                    <div className="flex items-center gap-1.5 min-w-[92px] shrink-0">
                      <span
                        className="w-2.5 h-6 rounded-full shrink-0"
                        style={{backgroundColor: colDef.primary}}
                      />
                      <HouseCrest house={slot.house} size={20} />
                      <span
                        className="text-xs font-black whitespace-nowrap truncate max-w-[95px]"
                        style={{color: slot.isHuman ? colDef.light : '#F5E6C8'}}
                        title={slotLabel}>
                        {slotLabel}
                      </span>
                    </div>

                    {/* House Selector with Regional Architecture Style Label */}
                    <div className="flex-1 min-w-[150px] flex items-center gap-1.5">
                      <select
                        aria-label={`Slot ${idx + 1} House`}
                        disabled={!canEditThisSlot}
                        value={slot.house}
                        onChange={(e) =>
                          handleSlotHouseChange(idx, e.target.value as HouseId)
                        }
                        className="flex-1 min-w-[116px] min-h-[34px] rounded bg-[#1B150F] border border-[#634F3A] disabled:opacity-60 text-[#F5E6C8] text-xs font-semibold px-2">
                        {HOUSE_ORDER.map((hid) => (
                          <option key={hid} value={hid}>
                            {HOUSE_DEFS[hid].name} ({ARCH_SET_DEFS[HOUSE_DEFS[hid].archSet].shortName})
                          </option>
                        ))}
                      </select>
                      {(() => {
                        const arch = ARCH_SET_DEFS[HOUSE_DEFS[slot.house].archSet];
                        return (
                          <span
                            title={`Architecture Style: ${arch.name}`}
                            style={{
                              backgroundColor: arch.badgeBg,
                              borderColor: arch.badgeBorder,
                              color: arch.badgeText,
                            }}
                            className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-bold whitespace-nowrap shrink-0">
                            {arch.shortName}
                          </span>
                        );
                      })()}
                    </div>

                    {/* Team Selector */}
                    <select
                      aria-label={`Slot ${idx + 1} Team`}
                      disabled={!canEditThisSlot}
                      value={String(slot.team)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        handleSlotTeamChange(
                          idx,
                          raw === 'FFA' ? 'FFA' : (Number(raw) as TeamId),
                        );
                      }}
                      className="min-w-[82px] min-h-[34px] rounded bg-[#1B150F] border border-[#B48A3E]/60 disabled:opacity-60 text-[#FDE68A] text-xs font-bold px-2">
                      {TEAM_OPTIONS.map((t) => (
                        <option key={String(t)} value={String(t)}>
                          {t === 'FFA' ? 'FFA' : `Team ${t}`}
                        </option>
                      ))}
                    </select>

                    {/* AI Difficulty (or Human Ready/Role badge) */}
                    {slot.isHuman ? (
                      mpRole === 'offline' ? (
                        <div className="min-w-[88px] min-h-[34px] rounded bg-[#1B150F]/70 border border-[#B48A3E]/55 text-[#E8C87A] text-[10px] font-bold px-2 flex items-center justify-center uppercase tracking-wider">
                          Commander
                        </div>
                      ) : idx === 0 ? (
                        <div className="min-w-[88px] min-h-[34px] rounded bg-[#1B150F]/70 border border-[#B48A3E]/55 text-[#E8C87A] text-[10px] font-bold px-2 flex items-center justify-center uppercase tracking-wider">
                          Host
                        </div>
                      ) : (
                        <div
                          className={`min-w-[92px] min-h-[34px] rounded border text-[10px] font-bold px-2 flex items-center justify-center uppercase tracking-wider ${
                            slot.isReady
                              ? 'bg-[#222B18] border-[#84CC16] text-[#D9F99D]'
                              : 'bg-[#241C14] border-[#84735D] text-[#EAE0CC]'
                          }`}>
                          {slot.isReady ? '✔ Ready' : 'Not Ready'}
                        </div>
                      )
                    ) : (
                      <select
                        aria-label={`Slot ${idx + 1} AI Difficulty`}
                        disabled={isMpClient}
                        value={slot.difficulty}
                        onChange={(e) =>
                          handleSlotDifficultyChange(
                            idx,
                            e.target.value as SlotDifficulty,
                          )
                        }
                        className="min-w-[88px] min-h-[34px] rounded bg-[#1B150F] border border-[#634F3A] disabled:opacity-60 text-[#EAE0CC] text-xs font-semibold px-2">
                        <option value="easy">Easy</option>
                        <option value="moderate">Moderate</option>
                        <option value="hard">Hard</option>
                      </select>
                    )}

                    {/* 6 Unique Banner Color Swatches (auto-swaps with any slot holding that color!) */}
                    <div className="flex items-center gap-1 bg-[#1B150F]/80 border border-[#4D3D2D] rounded px-1.5 py-1 shrink-0">
                      {BANNER_COLOR_ORDER.map((cid) => {
                        const c = TEAM_COLOR_DEFS[cid];
                        const active = slot.color === cid;
                        return (
                          <button
                            key={cid}
                            type="button"
                            disabled={!canEditThisSlot}
                            title={`${c.name} Banner (auto-swaps if in use)`}
                            onClick={() => handleSlotColorChange(idx, cid)}
                            className={`w-5 h-5 rounded-full border-2 transition-transform disabled:cursor-not-allowed ${
                              active
                                ? 'border-white scale-110 ring-1 ring-white/60'
                                : 'border-slate-900 opacity-65 hover:opacity-100'
                            }`}
                            style={{backgroundColor: c.primary}}
                          />
                        );
                      })}
                    </div>

                    {/* Remove Button (for AI slots when >2 total slots) */}
                    {!isMpClient && !slot.isHuman && slots.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => handleRemoveAiSlot(idx)}
                        title={`Remove AI ${idx}`}
                        className="min-w-[34px] min-h-[34px] px-2 rounded bg-[#2D1619] hover:bg-red-900/70 border border-red-700/70 text-red-200 text-[10px] font-bold flex items-center justify-center shrink-0">
                        Remove
                      </button>
                    ) : (
                      <div className="w-[54px] shrink-0 hidden lg:block" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Player House Bonus & Regional Architecture Summary Strip */}
            <div className="bg-[#241C14] border border-[#B48A3E]/40 rounded px-2.5 py-1.5 text-[10px] text-[#EAE0CC] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-bold text-[#E8C87A]">
                Your House — {HOUSE_DEFS[playerHouse].name}
              </span>
              {(() => {
                const arch = ARCH_SET_DEFS[HOUSE_DEFS[playerHouse].archSet];
                return (
                  <span
                    style={{
                      backgroundColor: arch.badgeBg,
                      borderColor: arch.badgeBorder,
                      color: arch.badgeText,
                    }}
                    className="px-1.5 py-0.5 rounded border text-[9px] font-bold whitespace-nowrap">
                    Architecture: {arch.name}
                  </span>
                );
              })()}
              <span>
                {HOUSE_DEFS[playerHouse].bonuses[0]} &amp; {HOUSE_DEFS[playerHouse].bonuses[1]}.{' '}
                <span className="text-amber-200 font-semibold">
                  {HOUSE_DEFS[playerHouse].uniqueUnitSummary}
                </span>
              </span>
            </div>
          </div>

          {/* TWO-COLUMN SKIRMISH CONFIGURATION GRID */}
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* LEFT COLUMN: GAME MODE, MAP & MAP SIZE */}
            <div className="flex flex-col gap-2.5 bg-[#1B150F]/70 border border-[#4D3D2D]/80 rounded-lg p-2.5">
              {/* Game Mode Presets */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Game Mode Preset
                  </span>
                  <span className="text-[#FDE68A] font-semibold">
                    {GAME_MODE_DEFS[settings.gameMode].name}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {GAME_MODE_ORDER.map((gmId) => {
                    const gm = GAME_MODE_DEFS[gmId];
                    const active = settings.gameMode === gmId;
                    return (
                      <button
                        key={gmId}
                        onClick={() => onSelectGameModePreset(gmId)}
                        className={`min-h-[38px] px-1.5 py-1 rounded-lg border text-center flex flex-col items-center justify-center transition-colors ${
                          active
                            ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A] font-black'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#EAE0CC] hover:border-[#B48A3E]'
                        }`}>
                        <span className="text-[10px] font-bold leading-tight truncate w-full">
                          {gm.shortName}
                        </span>
                        <span
                          className={`text-[8px] leading-none truncate w-full ${
                            active ? 'text-[#24190E] font-semibold' : 'text-[#A6947A]'
                          }`}>
                          {gm.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[10px] text-[#D4C3A6] bg-[#241C14] border border-[#4D3D2D]/70 rounded px-2 py-1">
                  {GAME_MODE_DEFS[settings.gameMode].description}
                </div>
              </div>

              {/* Battlefield Map */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Battlefield Map
                  </span>
                  <span className="text-[#E8C87A] font-semibold">
                    {MAP_DEFS[settings.mapType].name} · {MAP_DEFS[settings.mapType].tag}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {MAP_ORDER.map((mid) => {
                    const mDef = MAP_DEFS[mid];
                    const active = settings.mapType === mid;
                    return (
                      <button
                        key={mid}
                        onClick={() => onUpdateSettings({mapType: mid})}
                        className={`min-h-[54px] px-1.5 py-1 rounded-lg border text-center flex flex-col items-center justify-center gap-0.5 transition-colors ${
                          active
                            ? 'bg-[#B48A3E]/30 border-[#FDE68A] text-[#FEF3C7]'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                        }`}>
                        <MapThumbnail mapType={mid} width={54} />
                        <span className="text-[10px] font-bold leading-tight truncate w-full">
                          {mDef.shortName}
                        </span>
                        <span className="text-[8px] text-[#A6947A] leading-none truncate w-full">
                          {mDef.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[10px] text-[#D4C3A6] bg-[#241C14] border border-[#4D3D2D]/70 rounded p-2 flex items-center gap-2.5">
                  <MapThumbnail
                    mapType={settings.mapType}
                    width={164}
                    className="hidden sm:block"
                  />
                  <div className="min-w-0 flex-1 leading-snug">
                    {MAP_DEFS[settings.mapType].description}
                  </div>
                </div>
              </div>

              {/* Map Size Presets (80×80 to 320×320 + Custom 64–400, step 16) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] gap-1">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Map Size
                  </span>
                  <span className="text-[#E8C87A] font-bold truncate">
                    {MAP_SIZE_PRESETS[settings.mapSizePreset].name} • {settings.mapWidth}×{settings.mapHeight}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {MAP_SIZE_PRESET_ORDER.map((presetId: MapSizePresetId) => {
                    const def = MAP_SIZE_PRESETS[presetId];
                    const active = settings.mapSizePreset === presetId;
                    const tileSub =
                      presetId === 'custom'
                        ? `${settings.customMapWidth}×${settings.customMapHeight}`
                        : def.tag;
                    return (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() => {
                          if (presetId === 'custom') {
                            onUpdateSettings({
                              mapSizePreset: 'custom',
                              mapWidth: settings.customMapWidth,
                              mapHeight: settings.customMapHeight,
                            });
                          } else {
                            onUpdateSettings({
                              mapSizePreset: presetId,
                              mapWidth: def.width,
                              mapHeight: def.height,
                            });
                          }
                        }}
                        className={`min-h-[38px] px-1 py-1 rounded-lg border text-center flex flex-col items-center justify-center transition-colors ${
                          active
                            ? 'bg-[#8F261A]/25 border-[#C89B49] text-white'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                        }`}>
                        <span className="text-[10px] font-bold leading-tight truncate w-full">
                          {def.name}
                        </span>
                        <span className="text-[8px] text-[#D4C3A6] leading-none">
                          {tileSub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {settings.mapSizePreset === 'custom' && (
                  <div className="bg-[#241C14] border border-[#C89B49]/60 rounded-lg p-2 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-[#FDE68A]">
                        Custom Grid (64–400)
                      </span>
                      <span className="font-mono font-bold text-[#E8C87A]">
                        {settings.customMapWidth} × {settings.customMapHeight} ({(settings.customMapWidth * settings.customMapHeight).toLocaleString()} tiles)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="w-11 text-[#D4C3A6] font-semibold">Width</span>
                      <input
                        type="range"
                        aria-label="Custom Map Width"
                        min={MAP_SIZE_MIN}
                        max={MAP_SIZE_MAX}
                        step={MAP_SIZE_STEP}
                        value={settings.customMapWidth}
                        onChange={(e) => {
                          const w = clampCustomMapDim(Number(e.target.value));
                          onUpdateSettings({
                            mapSizePreset: 'custom',
                            customMapWidth: w,
                            mapWidth: w,
                            mapHeight: settings.customMapHeight,
                          });
                        }}
                        className="flex-1 accent-[#C89B49]"
                      />
                      <span className="w-8 text-right font-mono font-bold text-[#F5E6C8]">
                        {settings.customMapWidth}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="w-11 text-[#D4C3A6] font-semibold">Height</span>
                      <input
                        type="range"
                        aria-label="Custom Map Height"
                        min={MAP_SIZE_MIN}
                        max={MAP_SIZE_MAX}
                        step={MAP_SIZE_STEP}
                        value={settings.customMapHeight}
                        onChange={(e) => {
                          const h = clampCustomMapDim(Number(e.target.value));
                          onUpdateSettings({
                            mapSizePreset: 'custom',
                            customMapHeight: h,
                            mapWidth: settings.customMapWidth,
                            mapHeight: h,
                          });
                        }}
                        className="flex-1 accent-[#EAB308]"
                      />
                      <span className="w-8 text-right font-mono font-bold text-[#F5E6C8]">
                        {settings.customMapHeight}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: REVEAL, RESOURCES, ERAS, POP, SPEED, VICTORY, TREATY & MODIFIERS */}
            <div className="flex flex-col gap-2.5 bg-[#1B150F]/70 border border-[#4D3D2D]/80 rounded-lg p-2.5">
              {/* Reveal Map (3 modes) */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                  Reveal Map
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['normal', 'Normal', 'Shroud + Fog'],
                      ['explored', 'Explored', 'Terrain Visible'],
                      ['all_visible', 'All Visible', 'No Fog of War'],
                    ] as Array<[RevealMapMode, string, string]>
                  ).map(([mode, label, sub]) => {
                    const active = settings.revealMode === mode;
                    return (
                      <button
                        key={mode}
                        onClick={() => onUpdateSettings({revealMode: mode})}
                        className={`min-h-[38px] px-1.5 py-1 rounded-lg border text-center flex flex-col items-center justify-center ${
                          active
                            ? 'bg-[#8F261A]/25 border-[#C89B49] text-white'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                        }`}>
                        <span className="text-[10px] font-bold">{label}</span>
                        <span className="text-[8px] text-[#A6947A]">{sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Starting Resources */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Starting Resources
                  </span>
                  <span className="text-amber-200 font-semibold">
                    {STARTING_RESOURCES_DEFS[settings.startingResources].summary}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      'standard',
                      'medium',
                      'high',
                      'total_war',
                      'infinite',
                    ] as StartingResourcesPreset[]
                  ).map((preset) => {
                    const active = settings.startingResources === preset;
                    return (
                      <button
                        key={preset}
                        onClick={() =>
                          onUpdateSettings({startingResources: preset})
                        }
                        className={`min-h-[34px] px-1 rounded-lg border text-[9px] sm:text-[10px] font-bold truncate ${
                          active
                            ? 'bg-[#B48A3E] border-[#FDE68A] text-[#1A120A]'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                        }`}>
                        {STARTING_RESOURCES_DEFS[preset].name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Starting Era & Ending Era Cap */}
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                    Starting Era
                  </span>
                  <select
                    value={String(settings.startingEra)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      handleStartingEraChange(
                        raw === 'max_sovereign'
                          ? 'max_sovereign'
                          : (Number(raw) as EraIndex),
                      );
                    }}
                    className="min-h-[36px] rounded-lg bg-[#241C14] border border-[#634F3A] text-[#F5E6C8] text-xs font-semibold px-2">
                    <option value="0">Settlement Era (I)</option>
                    <option value="1">Frontier Era (II)</option>
                    <option value="2">Bastion Era (III)</option>
                    <option value="3">Sovereign Era (IV)</option>
                    <option value="max_sovereign">Max Sovereign (All Tech)</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                    Ending Era Cap
                  </span>
                  <select
                    value={String(settings.endingEraCap)}
                    onChange={(e) =>
                      handleEndingEraChange(Number(e.target.value) as EraIndex)
                    }
                    className="min-h-[36px] rounded-lg bg-[#241C14] border border-[#634F3A] text-[#F5E6C8] text-xs font-semibold px-2">
                    {([0, 1, 2, 3] as EraIndex[]).map((eraIdx) => (
                      <option
                        key={eraIdx}
                        value={String(eraIdx)}
                        disabled={eraIdx < startEraNum}>
                        {ERA_DEFS[eraIdx].name} ({ERA_DEFS[eraIdx].roman})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Population Limit & Game Speed */}
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                    Population Limit
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {POP_CAP_OPTIONS.map((cap) => (
                      <button
                        key={cap}
                        onClick={() => onUpdateSettings({popCap: cap})}
                        className={`min-h-[32px] rounded border text-[10px] font-bold ${
                          settings.popCap === cap
                            ? 'bg-[#8F261A] border-[#C89B49] text-[#1A120A]'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                        }`}>
                        {cap}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                    Game Speed
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {GAME_SPEED_OPTIONS.map((spd: GameSpeedPreset) => (
                      <button
                        key={spd}
                        onClick={() => onUpdateSettings({gameSpeed: spd})}
                        className={`min-h-[32px] px-1 rounded border text-[9px] sm:text-[10px] font-bold leading-tight ${
                          settings.gameSpeed === spd
                            ? 'bg-[#B48A3E] border-[#FDE68A] text-[#1A120A]'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                        }`}>
                        {GAME_SPEED_LABELS[spd]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Victory Conditions + Time Limit Sub-Selector */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                  Victory Condition
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      'conquest',
                      'standard',
                      'time_limit',
                      'crown_guard',
                    ] as VictoryConditionId[]
                  ).map((vc) => {
                    const active = settings.victoryCondition === vc;
                    return (
                      <button
                        key={vc}
                        onClick={() =>
                          onUpdateSettings({
                            victoryCondition: vc,
                            gameMode:
                              vc === 'crown_guard'
                                ? 'crown_guard'
                                : settings.gameMode === 'crown_guard'
                                  ? 'standard_skirmish'
                                  : settings.gameMode,
                          })
                        }
                        className={`min-h-[34px] px-1 rounded-lg border text-[9px] sm:text-[10px] font-bold truncate ${
                          active
                            ? 'bg-[#B48A3E] border-[#FDE68A] text-[#1A120A]'
                            : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                        }`}>
                        {VICTORY_DEFS[vc].shortName}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 bg-[#241C14] border border-[#4D3D2D]/80 rounded px-2 py-1 text-[10px] text-[#D4C3A6]">
                  <span className="flex-1 min-w-[140px]">
                    {VICTORY_DEFS[settings.victoryCondition].description}
                  </span>
                  {settings.victoryCondition === 'time_limit' && (
                    <div className="flex items-center gap-1 shrink-0">
                      {TIME_LIMIT_OPTIONS.map((mins) => (
                        <button
                          key={mins}
                          onClick={() =>
                            onUpdateSettings({timeLimitMinutes: mins})
                          }
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                            settings.timeLimitMinutes === mins
                              ? 'bg-[#8F261A] border-[#C89B49] text-[#1A120A]'
                              : 'bg-[#1B150F] border-[#634F3A] text-[#EAE0CC]'
                          }`}>
                          {mins}m
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Peace Treaty Length */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-widest text-[#B48A3E] font-bold">
                    Treaty Length
                  </span>
                  <span className="text-[#A6947A]">
                    {settings.treatyMinutes === 0
                      ? 'Open War from 0:00'
                      : `${settings.treatyMinutes}m peaceful boom`}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {TREATY_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      onClick={() => onUpdateSettings({treatyMinutes: mins})}
                      className={`min-h-[34px] rounded-lg border text-[10px] font-bold ${
                        settings.treatyMinutes === mins
                          ? 'bg-[#8F261A]/25 border-[#C89B49] text-[#E8C87A]'
                          : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                      }`}>
                      {mins === 0 ? 'None' : `${mins} min`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gameplay Modifiers Toggles */}
              <div className="flex flex-col gap-1 pt-1 border-t border-[#3A2E22]">
                <span className="text-[10px] uppercase tracking-widest text-[#B48A3E] font-bold">
                  Gameplay Modifiers
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() =>
                      onUpdateSettings({allTechs: !settings.allTechs})
                    }
                    className={`min-h-[40px] px-2 py-1 rounded-lg border text-left flex flex-col justify-center ${
                      settings.allTechs
                        ? 'bg-[#8F261A]/25 border-[#C89B49] text-white'
                        : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                    }`}>
                    <span className="text-[10px] font-bold">All Techs</span>
                    <span className="text-[8px] text-[#A6947A]">
                      {settings.allTechs ? 'ON · All Uniques' : 'OFF · House Only'}
                    </span>
                  </button>
                  <button
                    onClick={() =>
                      onUpdateSettings({turboMode: !settings.turboMode})
                    }
                    className={`min-h-[40px] px-2 py-1 rounded-lg border text-left flex flex-col justify-center ${
                      settings.turboMode
                        ? 'bg-[#B48A3E]/35 border-[#FDE68A] text-[#FEF08A]'
                        : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                    }`}>
                    <span className="text-[10px] font-bold">Turbo Mode</span>
                    <span className="text-[8px] text-[#A6947A]">
                      {settings.turboMode ? 'ON · 2.5× Speed' : 'OFF · Standard'}
                    </span>
                  </button>
                  <button
                    onClick={() =>
                      onUpdateSettings({allowCheats: !settings.allowCheats})
                    }
                    className={`min-h-[40px] px-2 py-1 rounded-lg border text-left flex flex-col justify-center ${
                      settings.allowCheats
                        ? 'bg-purple-600/30 border-purple-300 text-purple-100'
                        : 'bg-[#241C14] border-[#4D3D2D] text-[#D4C3A6] hover:border-[#B48A3E]'
                    }`}>
                    <span className="text-[10px] font-bold">Allow Cheats</span>
                    <span className="text-[8px] text-[#A6947A]">
                      {settings.allowCheats ? 'ON · Console' : 'OFF · Fair Play'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM LAUNCH BAR WITH DYNAMIC PLAY BUTTON LABEL */}
          <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-[#B48A3E]/50">
            <div className="text-[11px] text-[#D4C3A6] text-center sm:text-left">
              {formatInfo.isValid ? (
                <span>
                  Ready:{' '}
                  <span className="font-bold text-[#FDE68A]">
                    {formatInfo.modeLabel} ({formatInfo.formatLabel})
                  </span>{' '}
                  on{' '}
                  <span className="font-bold text-[#E8C87A]">
                    {MAP_DEFS[settings.mapType].name}
                  </span>{' '}
                  ({settings.mapWidth}×{settings.mapHeight})
                </span>
              ) : (
                <span className="font-bold text-amber-300">
                  {formatInfo.invalidReason}
                </span>
              )}
            </div>
            <button
              onClick={onStartMatch}
              disabled={!formatInfo.isValid}
              className={`w-full sm:w-auto min-h-[48px] px-6 py-2 rounded-lg font-black text-sm tracking-wide transition-colors flex items-center justify-center gap-2 shadow-lg ${
                formatInfo.isValid
                  ? 'bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC]'
                  : 'bg-[#362B20] text-[#A6947A] cursor-not-allowed'
              }`}>
              <Play size={17} />
              {formatInfo.playButtonLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// IN-GAME CHEAT CONSOLE (NON-BLOCKING OVERLAY WITH ONE-TAP MOBILE CHIPS)
// ============================================================================

const QUICK_CHEAT_COMMANDS: Array<{
  cmd: string;
  label: string;
  sub: string;
  toggleKey?: 'reveal' | 'fog' | 'swift';
}> = [
  {cmd: 'revealmap', label: 'revealmap', sub: 'Terrain', toggleKey: 'reveal'},
  {cmd: 'clearfog', label: 'clearfog', sub: 'No Fog', toggleKey: 'fog'},
  {cmd: 'swiftbuild', label: 'swiftbuild', sub: 'Instant', toggleKey: 'swift'},
  {cmd: 'feast', label: 'feast', sub: '+1k Food'},
  {cmd: 'timber', label: 'timber', sub: '+1k Wood'},
  {cmd: 'treasury', label: 'treasury', sub: '+1k Gold'},
  {cmd: 'quarry', label: 'quarry', sub: '+1k Stone'},
  {cmd: 'ironchariot', label: 'ironchariot', sub: 'Roadster'},
  {cmd: 'crowntriumph', label: 'crowntriumph', sub: 'Win Now'},
];

interface CheatConsoleProps {
  onExecute: (cmd: string) => {ok: boolean; message: string};
  onClose: () => void;
  revealActive: boolean;
  fogClearActive: boolean;
  swiftBuildActive: boolean;
}

export const CheatConsolePanel: React.FC<CheatConsoleProps> = ({
  onExecute,
  onClose,
  revealActive,
  fogClearActive,
  swiftBuildActive,
}) => {
  const [inputVal, setInputVal] = useState('');
  const [feedback, setFeedback] = useState<{ok: boolean; text: string} | null>(
    null,
  );

  const runCommand = (cmd: string) => {
    const res = onExecute(cmd);
    setFeedback({ok: res.ok, text: res.message});
    setInputVal('');
  };

  return (
    <div className="absolute top-12 left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-md bg-[#1B150F]/95 border-2 border-[#B48A3E] rounded-xl p-3 shadow-2xl text-[#F5E6C8] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles size={15} className="text-[#EAB308]" />
          <span
            className="text-xs font-black tracking-wider uppercase text-[#FDE68A]"
            style={{fontFamily: THEME.fontDisplay}}>
            Sovereign Command Console
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close Cheat Console"
          className="w-8 h-8 rounded bg-[#2E2318] hover:bg-[#362B20] border border-[#634F3A] flex items-center justify-center text-white">
          <X size={15} />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCommand(inputVal);
        }}
        className="flex items-center gap-1.5">
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder="Type command (e.g. ironchariot, feast)..."
          autoFocus
          className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1 rounded-lg bg-[#241C14] border border-[#B48A3E]/70 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#E6C272]"
        />
        <button
          type="submit"
          className="min-h-[38px] px-3 rounded-lg bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] font-black text-xs shrink-0">
          Run
        </button>
      </form>

      {/* One-Tap Mobile-Friendly Command Chips */}
      <div className="grid grid-cols-3 gap-1">
        {QUICK_CHEAT_COMMANDS.map((item) => {
          const isActive =
            (item.toggleKey === 'reveal' && revealActive) ||
            (item.toggleKey === 'fog' && fogClearActive) ||
            (item.toggleKey === 'swift' && swiftBuildActive);
          return (
            <button
              key={item.cmd}
              type="button"
              onClick={() => runCommand(item.cmd)}
              className={`min-h-[36px] px-1.5 py-1 rounded-lg border text-left flex flex-col justify-center transition-colors active:scale-95 ${
                isActive
                  ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                  : 'bg-[#241C14] hover:bg-[#2E2318] border-[#4D3D2D] text-[#F5E6C8]'
              }`}>
              <span className="text-[10px] font-bold leading-tight truncate">
                {item.label}
              </span>
              <span
                className={`text-[8px] leading-none truncate ${
                  isActive ? 'text-[#24190E] font-semibold' : 'text-[#A6947A]'
                }`}>
                {item.sub}
              </span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`text-[10px] px-2 py-1 rounded border ${
            feedback.ok
              ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-200'
              : 'bg-red-950/70 border-red-500/60 text-red-200'
          }`}>
          {feedback.text}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// IN-GAME PAUSE & OPTIONS MENU (QOL TOGGLES, AUDIO SLIDERS, SAVE/RESUME)
// ============================================================================

export type UiLayoutMode = 'auto' | 'mobile' | 'desktop';

interface PauseOptionsModalProps {
  onResume: () => void;
  mapType: MapTypeId;
  mapWidth: number;
  mapHeight: number;
  uiMode: UiLayoutMode;
  onChangeUiMode: (mode: UiLayoutMode) => void;
  healthBarMode: HealthBarMode;
  onChangeHealthBarMode: (mode: HealthBarMode) => void;
  autoReseedCroplands: boolean;
  onToggleAutoReseed: () => void;
  showTerrainGrid: boolean;
  onToggleTerrainGrid: () => void;
  edgePanEnabled: boolean;
  onToggleEdgePan: () => void;
  onTriggerAutoScout: () => void;
  allowCheats: boolean;
  fullMapRevealed: boolean;
  onToggleFullMapReveal: () => void;
  sfxVolume: number;
  onChangeSfxVolume: (v: number) => void;
  isSfxMuted: boolean;
  onToggleSfxMute: () => void;
  musicVolume: number;
  onChangeMusicVolume: (v: number) => void;
  isMusicMuted: boolean;
  onToggleMusicMute: () => void;
  assistOn: boolean;
  onToggleAssist: () => void;
  savedMatch: SavedMatchSummary | null;
  saveStatusMsg: string | null;
  onSaveMatch: () => void;
  onResumeSavedMatch: () => void;
  onTryAgain: () => void;
  onOpenHowToPlay: () => void;
  onQuitToMenu: () => void;
}

export const PauseOptionsModal: React.FC<PauseOptionsModalProps> = ({
  onResume,
  mapType,
  mapWidth,
  mapHeight,
  uiMode,
  onChangeUiMode,
  healthBarMode,
  onChangeHealthBarMode,
  autoReseedCroplands,
  onToggleAutoReseed,
  showTerrainGrid,
  onToggleTerrainGrid,
  edgePanEnabled,
  onToggleEdgePan,
  onTriggerAutoScout,
  allowCheats,
  fullMapRevealed,
  onToggleFullMapReveal,
  sfxVolume,
  onChangeSfxVolume,
  isSfxMuted,
  onToggleSfxMute,
  musicVolume,
  onChangeMusicVolume,
  isMusicMuted,
  onToggleMusicMute,
  assistOn,
  onToggleAssist,
  savedMatch,
  saveStatusMsg,
  onSaveMatch,
  onResumeSavedMatch,
  onTryAgain,
  onOpenHowToPlay,
  onQuitToMenu,
}) => {
  return (
    <MenuOverlay tone="neutral" zIndex={45}>
      <div
        style={{touchAction: 'pan-y'}}
        className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1A140E] border-2 border-[#B48A3E] rounded-xl p-4 [@media(max-height:450px)]:p-2.5 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
        <div className="w-full flex flex-col items-center gap-1">
          <div className="flex items-center gap-2">
            <Settings size={18} className="text-[#EAB308]" />
            <h2
              className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg font-bold tracking-wider text-[#F5E6C8]"
              style={{fontFamily: THEME.fontDisplay}}>
              OPTIONS &amp; PAUSE
            </h2>
          </div>
          <div className="px-2.5 py-0.5 rounded-full bg-[#241C14] border border-[#B48A3E]/70 text-[11px] font-bold text-[#E8C87A]">
            Map: <span className="text-[#FDE68A]">{MAP_DEFS[mapType].name}</span> • {mapWidth}×{mapHeight}
          </div>
        </div>

        {/* ONLY Resume is full-width */}
        <button
          autoFocus
          onClick={onResume}
          className="w-full min-h-[48px] px-4 py-2 rounded-lg font-black text-sm sm:text-base bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] transition-colors flex items-center justify-center gap-2">
          <Play size={18} />
          RESUME MATCH
        </button>

        {/* Health Bars & UI Mode 3-Way Selectors */}
        <div className="w-full bg-[#241C14] border border-[#4D3D2D] rounded-lg p-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="uppercase tracking-wider font-bold text-[#B48A3E]">
              Health Bars
            </span>
            <span className="text-[#D4C3A6] font-semibold">
              {healthBarMode === 'always'
                ? 'Always Show'
                : healthBarMode === 'selected'
                  ? 'Selected Only'
                  : 'Smart (Selected / Damaged)'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['damaged', 'Smart'],
                ['always', 'Always Show'],
                ['selected', 'Selected Only'],
              ] as Array<[HealthBarMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => onChangeHealthBarMode(m)}
                className={`min-h-[34px] rounded border text-[10px] font-bold ${
                  healthBarMode === m
                    ? 'bg-[#B48A3E] border-[#FDE68A] text-[#1A120A]'
                    : 'bg-[#1B150F] border-[#634F3A] text-[#D4C3A6] hover:border-[#B48A3E]'
                }`}>
                {label}
              </button>
            ))}
          </div>

          {/* UI Mode: Auto / Mobile / Desktop */}
          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-[#4D3D2D]/70">
            <span className="uppercase tracking-wider font-bold text-[#E8C87A]">
              UI Mode
            </span>
            <span className="text-[#D4C3A6] font-semibold">
              {uiMode === 'auto'
                ? 'Auto (Detect Input)'
                : uiMode === 'mobile'
                  ? 'Mobile Touch UI'
                  : 'Desktop Hotkeys UI'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['auto', 'Auto'],
                ['mobile', 'Mobile'],
                ['desktop', 'Desktop'],
              ] as Array<[UiLayoutMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => onChangeUiMode(mode)}
                className={`min-h-[34px] rounded border text-[10px] font-bold ${
                  uiMode === mode
                    ? 'bg-[#8F261A] border-[#C89B49] text-[#1A120A]'
                    : 'bg-[#1B150F] border-[#634F3A] text-[#D4C3A6] hover:border-[#C89B49]'
                }`}>
                {label}
              </button>
            ))}
          </div>

          {/* Quality-of-Life Toggles */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              onClick={onToggleAutoReseed}
              className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                autoReseedCroplands
                  ? 'bg-[#8F261A]/25 border-[#C89B49] text-[#E8C87A]'
                  : 'bg-[#1B150F] border-[#634F3A] text-[#D4C3A6]'
              }`}>
              Auto-Reseed Crops: {autoReseedCroplands ? 'On' : 'Off'}
            </button>
            <button
              onClick={onToggleTerrainGrid}
              className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                showTerrainGrid
                  ? 'bg-[#8F261A]/25 border-[#C89B49] text-[#E8C87A]'
                  : 'bg-[#1B150F] border-[#634F3A] text-[#D4C3A6]'
              }`}>
              Terrain Grid: {showTerrainGrid ? 'On' : 'Off'}
            </button>
            <button
              onClick={onToggleEdgePan}
              className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                edgePanEnabled
                  ? 'bg-[#B48A3E]/30 border-[#FDE68A] text-[#FEF08A]'
                  : 'bg-[#1B150F] border-[#634F3A] text-[#D4C3A6]'
              }`}>
              Edge Pan: {edgePanEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={onTriggerAutoScout}
              className="min-h-[36px] px-2 py-1 rounded-lg border bg-[#2E2318] hover:bg-[#3F3122] border-[#B48A3E]/70 text-[#FDE68A] text-[10px] font-bold flex items-center justify-center gap-1">
              <Zap size={12} />
              Auto-Scout Outriders
            </button>
            {allowCheats && (
              <button
                onClick={onToggleFullMapReveal}
                className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                  fullMapRevealed
                    ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                    : 'bg-[#2E2318] border-purple-400/70 text-purple-200'
                }`}>
                {fullMapRevealed ? 'Hide Full Map' : 'Reveal Full Map'}
              </button>
            )}
            <button
              onClick={onToggleAssist}
              className={`min-h-[36px] px-2 py-1 rounded-lg border text-[10px] font-bold ${
                !allowCheats ? 'col-span-2 ' : ''
              }${
                assistOn
                  ? 'bg-[#8F261A]/25 border-[#C89B49] text-[#E8C87A]'
                  : 'bg-[#2E2318] border-[#634F3A] text-[#F5E6C8]'
              }`}>
              Assist: {assistOn ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Independent SFX & Music Volume Sliders */}
        <div className="w-full bg-[#241C14] border border-[#4D3D2D] rounded-lg p-2 flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleSfxMute}
              className="min-w-[68px] min-h-[32px] px-2 rounded bg-[#1B150F] border border-[#634F3A] text-[10px] font-bold flex items-center justify-center gap-1 text-[#F5E6C8]">
              {isSfxMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              SFX
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(sfxVolume * 100)}
              onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
              className="flex-1 accent-[#C89B49]"
              aria-label="SFX Volume"
            />
            <span className="text-[10px] w-8 text-right text-[#D4C3A6] font-semibold">
              {isSfxMuted ? 'Off' : `${Math.round(sfxVolume * 100)}%`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleMusicMute}
              className="min-w-[68px] min-h-[32px] px-2 rounded bg-[#1B150F] border border-[#634F3A] text-[10px] font-bold flex items-center justify-center gap-1 text-[#F5E6C8]">
              {isMusicMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              Music
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(musicVolume * 100)}
              onChange={(e) =>
                onChangeMusicVolume(Number(e.target.value) / 100)
              }
              className="flex-1 accent-[#EAB308]"
              aria-label="Music Volume"
            />
            <span className="text-[10px] w-8 text-right text-[#D4C3A6] font-semibold">
              {isMusicMuted ? 'Off' : `${Math.round(musicVolume * 100)}%`}
            </span>
          </div>
        </div>

        {/* Save/Resume Confirmation Toast */}
        {saveStatusMsg && (
          <div className="w-full text-center text-[10px] font-bold text-[#E8C87A] bg-[#261D13] border border-[#C89B49]/70 rounded px-2 py-1">
            {saveStatusMsg}
          </div>
        )}

        {/* Secondary Match Actions in Compact 2-Column Grid */}
        <div className="w-full grid grid-cols-2 gap-1.5">
          <button
            onClick={onSaveMatch}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#2A2013] hover:bg-[#3A2C1B] border border-[#C89B49] text-[#F3DFAC] text-xs font-bold flex items-center justify-center gap-1.5">
            <Shield size={14} />
            Save Match
          </button>
          <button
            disabled={!savedMatch}
            onClick={onResumeSavedMatch}
            className={`min-h-[44px] px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 ${
              savedMatch
                ? 'bg-[#231D12] hover:bg-[#382E1C] border-[#B48A3E] text-[#FDE68A]'
                : 'bg-[#241C14] border-[#4D3D2D] text-[#84735D] cursor-not-allowed'
            }`}>
            <Clock size={14} />
            Resume Save
          </button>

          <button
            onClick={onTryAgain}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#231D12] hover:bg-[#382E1C] border border-[#B48A3E]/80 text-[#FDE68A] text-xs font-bold flex items-center justify-center gap-1.5">
            <RotateCw size={14} />
            Try Level Again
          </button>

          <button
            onClick={onOpenHowToPlay}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#2E2318] hover:bg-[#3F3122] border border-[#634F3A] text-[#F5E6C8] text-xs font-bold flex items-center justify-center gap-1.5">
            <HelpCircle size={14} />
            How to Play
          </button>

          <button
            onClick={onQuitToMenu}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#2D1619] hover:bg-red-900/60 border border-red-700/70 text-red-200 text-xs font-bold flex items-center justify-center gap-1.5">
            <Home size={14} />
            Quit to Menu
          </button>
        </div>
      </div>
    </MenuOverlay>
  );
};
