// tslint:disable
/* eslint-disable */
import {
  Clock,
  Pause,
  Play,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ASSETS_MANIFEST,
  BGM_URL,
  BUILDING_DEFS,
  BuildingTypeId,
  DEFAULT_MATCH_SETTINGS,
  ERA_DEFS,
  GAME_SPEED_OPTIONS,
  GameModeId,
  GameSpeedPreset,
  getConfig,
  getDynamicMinZoom,
  HealthBarMode,
  HOUSE_DEFS,
  MAP_DEFS,
  MapTypeId,
  MatchSettings,
  PopCapOption,
  TEAM_COLOR_DEFS,
  TechId,
  THEME,
  UNIT_DEFS,
  UnitTypeId,
} from './constants';
import {
  activateSpyNetwork,
  addBanner,
  canAfford,
  canPlaceBuilding,
  computeWallLineTiles,
  createWorld,
  detonateSelectedPowderSkiffs,
  dropMapFlare,
  executeCheatCommand,
  getEffectiveBuildingCost,
  getEffectiveUnitStats,
  getFaction,
  getFactionScore,
  getMissingResourceMessage,
  getSovereignLocation,
  getTeamCrownstoneCount,
  getTeamKey,
  gridToScreen,
  gridToWorld,
  isAllied,
  isCrownGuardActive,
  isHostile,
  isInfiniteResources,
  isTileVisibleToPlayer,
  issueAllyDefendBase,
  issueAllyJointAttack,
  issueAllyStartTrade,
  issueAttackMoveCommand,
  issueGarrisonCommand,
  issuePatrolCommand,
  issueSmartCommand,
  placeWallLineOrder,
  queueEraAdvance,
  queueTech,
  queueUnitDistributed,
  rebuildWorldRuntime,
  requestAllyTribute,
  resignPlayerMatch,
  screenToGrid,
  scuttleSelected,
  selectAllMilitary,
  selectPlayerSovereign,
  sendAllyTribute,
  setCommandMode,
  setMinimapFilter,
  setSelectedBuildings,
  setUnitsFormation,
  setUnitsStance,
  spawnCommandMarker,
  startBuildOrder,
  toggleAutoScout,
  toggleCatapultPack,
  toggleDiplomacyColors,
  toggleFortressGateLock,
  toggleFullMapReveal,
  tradeResource,
  triggerRallyHorn,
  ungarrisonBuilding,
  ungarrisonRam,
  unloadTransportNow,
  updateWorld,
  worldToGrid,
} from './gameEngine';
import {
  advanceSpriteAnimations,
  createSpriteRendererPack,
  getBuildingDrawMetrics,
  getFactionArchSet,
  renderMinimap,
  renderWorld,
  resolveUnitVisualSpec,
  SpriteRendererPack,
} from './gameRenderer';
import {
  BuildingEntity,
  CommandTargetMode,
  FormationType,
  MinimapFilterMode,
  NEUTRAL_FACTION,
  PLAYER_FACTION,
  getLocalFactionId,
  ResourceType,
  UnitEntity,
  UnitStance,
  WorldState,
} from './gameTypes';
import {
  AlliesCommandDropdown,
  BottomConsole,
  DiplomacyBadgePill,
  DiplomacyRow,
  DiplomacyScoresWidget,
  FullscreenIcon,
  HudSnapshot,
  PostGameStatsCard,
  TeamCommsFeed,
} from './HudConsole';
import {
  getSavedMatchSummary,
  loadMatchFromStorage,
  SavedMatchSummary,
  saveMatchToStorage,
} from './matchStorage';
import {
  applyWorldSyncSnapshot,
  decodeUint8Rle,
  executeMultiplayerCommand,
  getLastRoom,
  getRoomCodeFromUrl,
  interpolateClientWorld,
  MpChatEntry,
  MpCommand,
  MpConnectionStatus,
  MpPeerInfo,
  MpRole,
  MultiplayerManager,
} from './multiplayer';
import {
  CheatConsolePanel,
  PauseOptionsModal,
  PreGameLobbyModal,
  UiLayoutMode,
} from './SkirmishModals';
import {ChainManager} from './chain/chainManager';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  createFixedStepper,
  formatTime,
  gameAudio,
  GameState,
  MenuOverlay,
  prepareCanvas,
  useAssets,
  useInput,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

// Track coarse/touch input mode without synthetic KeyboardEvent dispatch
const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

function useTouchMode(): boolean {
  const [showTouch, setShowTouch] = useState(isCoarsePointer);
  useEffect(() => {
    let deferredTouch: boolean | null = null;
    let flushTimer = 0;
    const clearDeferred = () => {
      deferredTouch = null;
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flushTimer = 0;
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      const inModal = (e.target as Element | null)?.closest?.(
        '[data-playground-modal="true"], [data-overlay-container], dialog, [role="dialog"]',
      );
      if (inModal) {
        if (flushTimer) {
          window.clearTimeout(flushTimer);
          flushTimer = 0;
        }
        deferredTouch = isTouch;
        return;
      }
      clearDeferred();
      setShowTouch(isTouch);
    };
    const flushNow = () => {
      if (deferredTouch === null) return;
      const next = deferredTouch;
      clearDeferred();
      setShowTouch(next);
    };
    const scheduleFallbackFlush = () => {
      if (deferredTouch === null) return;
      if (flushTimer) window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(flushNow, 120);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      if (
        e.key === 'Unidentified' ||
        e.key.startsWith('AudioVolume') ||
        e.key.startsWith('Media')
      ) {
        return;
      }
      clearDeferred();
      setShowTouch(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('click', flushNow, false);
    window.addEventListener('pointerup', scheduleFallbackFlush, true);
    window.addEventListener('pointercancel', scheduleFallbackFlush, true);
    window.addEventListener('blur', flushNow);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      clearDeferred();
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('click', flushNow, false);
      window.removeEventListener('pointerup', scheduleFallbackFlush, true);
      window.removeEventListener('pointercancel', scheduleFallbackFlush, true);
      window.removeEventListener('blur', flushNow);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);
  return showTouch;
}

function makeEmptyHudSnapshot(
  mapType: MapTypeId = 'highland_steppe',
  popCap: PopCapOption = 200,
  gameMode: GameModeId = 'standard_skirmish',
  mapWidth = DEFAULT_MATCH_SETTINGS.mapWidth,
  mapHeight = DEFAULT_MATCH_SETTINGS.mapHeight,
): HudSnapshot {
  return {
    wood: getConfig('startingWood'),
    food: getConfig('startingFood'),
    gold: getConfig('startingGold'),
    stone: getConfig('startingStone'),
    popCurrent: 0,
    popCap,
    era: 0,
    elapsedTime: 0,
    idleSettlers: 0,
    idleMilitary: 0,
    militaryCount: 0,
    playerTeamCrownstones: 0,
    anyCrownstonesHeld: false,
    crownstoneHolderTeam: null,
    crownstoneHolderIsPlayerTeam: false,
    crownstoneCountdown: 200,
    monumentHolderTeam: null,
    monumentHolderIsPlayerTeam: false,
    monumentCountdown: 200,
    treatyRemaining: 0,
    timeLimitRemaining: 0,
    victoryCondition: 'standard',
    infiniteResources: false,
    allowCheats: false,
    playerColor: 'teal',
    mapType,
    mapWidth,
    mapHeight,
    gameMode,
    hasKeepHall: false,
    keepRallyHornActive: false,
    hasPlayerSovereign: false,
    playerSpectating: false,
    spyRevealTimer: 0,
    spyNetworkCooldown: 0,
    formation: 'line',
    minimapFilter: 'normal',
    commandMode: 'none',
    diplomacyColors: false,
    diplomacyRows: [],
    livingAlliesCount: 0,
    teamMessages: [],
    selectedUnits: [],
    selectedBuilding: null,
    selectedBuildings: [],
    placementType: null,
    alertBanner: null,
  };
}

function makeHudSnapshot(w: WorldState): HudSnapshot {
  const localFid = getLocalFactionId(w);
  const pf = w.factions[localFid];
  const pTeamKey = getTeamKey(w, localFid);
  const selUnitSet = w.selectedUnitIds.length > 0 ? new Set(w.selectedUnitIds) : null;
  let idleSettlers = 0;
  let militaryCount = 0;
  let idleMilitary = 0;
  const selectedUnits: UnitEntity[] = [];
  for (let i = 0; i < w.units.length; i++) {
    const u = w.units[i];
    if (u.dying) continue;
    if (selUnitSet && selUnitSet.has(u.id)) {
      selectedUnits.push(u);
    }
    if (u.faction !== localFid || u.garrisonedInId) continue;
    if (u.type === 'settler') {
      if (u.order.type === 'idle') idleSettlers++;
    } else if (
      u.type !== 'highSovereign' &&
      !UNIT_DEFS[u.type].isNavalCivilian &&
      !UNIT_DEFS[u.type].isLandCivilian
    ) {
      militaryCount++;
      if (u.order.type === 'idle') idleMilitary++;
    }
  }
  const bldIds =
    w.selectedBuildingIds.length > 0
      ? w.selectedBuildingIds
      : w.selectedBuildingId
        ? [w.selectedBuildingId]
        : [];
  const selBldSet = bldIds.length > 0 ? new Set(bldIds) : null;
  const selectedBuildings: BuildingEntity[] = [];
  if (selBldSet) {
    for (let i = 0; i < w.buildings.length; i++) {
      const b = w.buildings[i];
      if (selBldSet.has(b.id)) selectedBuildings.push(b);
    }
  }
  const selectedBuilding = selectedBuildings[0] ?? null;

  const diplomacyRows: DiplomacyRow[] = w.factions.map((f) => ({
    id: f.id,
    isHuman: f.isHuman,
    isLocalPlayer: f.id === localFid,
    name: f.name,
    house: f.house,
    team: f.team,
    color: f.color,
    score: getFactionScore(w, f.id).total,
    eliminated: f.eliminated,
    alliedWithPlayer: isAllied(w, f.id, getLocalFactionId(w)),
    hasSovereign: Boolean(getSovereignLocation(w, f.id)),
  }));

  const anyCrownstonesHeld = w.buildings.some(
    (b) => b.type === 'lorehall' && b.built && b.crownstoneIds.length > 0,
  );
  const playerKeep = w.buildings.find(
    (b) => b.faction === getLocalFactionId(w) && b.type === 'keepHall' && b.built,
  );

  return {
    wood: Math.floor(pf.resources.wood),
    food: Math.floor(pf.resources.food),
    gold: Math.floor(pf.resources.gold),
    stone: Math.floor(pf.resources.stone),
    popCurrent: pf.popCurrent,
    popCap: pf.popCap,
    era: pf.era,
    elapsedTime: w.elapsedTime,
    idleSettlers,
    idleMilitary,
    militaryCount,
    playerTeamCrownstones: getTeamCrownstoneCount(w, pTeamKey),
    anyCrownstonesHeld,
    crownstoneHolderTeam: w.crownstoneHolderTeam,
    crownstoneHolderIsPlayerTeam: w.crownstoneHolderTeam === pTeamKey,
    crownstoneCountdown: w.crownstoneCountdown,
    monumentHolderTeam: w.monumentHolderTeam,
    monumentHolderIsPlayerTeam: w.monumentHolderTeam === pTeamKey,
    monumentCountdown: w.monumentCountdown,
    treatyRemaining: w.treatyRemaining,
    timeLimitRemaining: w.timeLimitRemaining,
    victoryCondition: w.settings.victoryCondition,
    infiniteResources: isInfiniteResources(w),
    allowCheats: w.settings.allowCheats,
    playerColor: pf.color,
    mapType: w.mapType,
    mapWidth: w.mapWidth,
    mapHeight: w.mapHeight,
    gameMode: w.gameMode,
    hasKeepHall: Boolean(playerKeep),
    keepRallyHornActive: Boolean(playerKeep?.rallyHornActive),
    hasPlayerSovereign: Boolean(getSovereignLocation(w, getLocalFactionId(w))),
    playerSpectating: w.playerSpectating,
    spyRevealTimer: w.spyRevealTimer,
    spyNetworkCooldown: w.spyNetworkCooldown,
    formation: w.formation,
    minimapFilter: w.minimapFilter,
    commandMode: w.commandMode,
    diplomacyColors: Boolean(w.diplomacyColors),
    diplomacyRows,
    livingAlliesCount: w.factions.filter(
      (f) => !f.isHuman && !f.eliminated && isAllied(w, f.id, getLocalFactionId(w)),
    ).length,
    teamMessages: (w.teamMessages ?? []).slice(-3).map((m) => ({
      id: m.id,
      senderLabel: m.senderLabel,
      color: m.color,
      text: m.text,
      alpha: m.timer > m.maxTimer - 1.5 ? Math.max(0, (m.maxTimer - m.timer) / 1.5) : 1,
    })),
    selectedUnits,
    selectedBuilding,
    selectedBuildings,
    placementType: w.placement?.buildingType ?? null,
    alertBanner: w.lastAlertBanner
      ? {text: w.lastAlertBanner.text, color: w.lastAlertBanner.color}
      : null,
  };
}

function readLiveViewport(): {w: number; h: number} {
  if (typeof window === 'undefined') return {w: 1280, h: 720};
  const vv = window.visualViewport;
  const w = Math.round(vv?.width ?? window.innerWidth);
  const h = Math.round(vv?.height ?? window.innerHeight);
  return {w: Math.max(1, w), h: Math.max(1, h)};
}

function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const d = document as Document & {
    webkitFullscreenElement?: Element | null;
    msFullscreenElement?: Element | null;
  };
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? d.msFullscreenElement ?? null;
}

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const spritePackRef = useRef<SpriteRendererPack | null>(null);
  if (!spritePackRef.current) {
    spritePackRef.current = createSpriteRendererPack();
  }

  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;

  if (!stepperRef.current) {
    stepperRef.current = createFixedStepper(
      getConfig('stepMs'),
      getConfig('maxSubSteps'),
    );
  }

  // --- PLAYGROUND SDK & ASSETS ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);
  const assetsRef = useRef<Record<string, HTMLImageElement | null>>(assets);
  assetsRef.current = assets;
  const isMobile = useIsMobile();
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;
  const showTouchControls = useTouchMode();
  const showTouchControlsRef = useRef(showTouchControls);
  showTouchControlsRef.current = showTouchControls;
  const [uiMode, setUiMode] = useState<UiLayoutMode>('auto');
  const effectiveMobileUi =
    uiMode === 'mobile' ? true : uiMode === 'desktop' ? false : showTouchControls;
  const effectiveMobileUiRef = useRef(effectiveMobileUi);
  effectiveMobileUiRef.current = effectiveMobileUi;

  // --- DUAL-ORIENTATION VIEWPORT, DYNAMIC CANVAS & FULLSCREEN / THEATER MODE ---
  const [viewportSize, setViewportSize] = useState<{w: number; h: number}>(readLiveViewport);
  const isPortrait = viewportSize.h > viewportSize.w;
  const isCompactLandscape =
    !isPortrait && (effectiveMobileUi || viewportSize.h <= 520 || viewportSize.w < 1120);
  const isPortraitRef = useRef(isPortrait);
  const prevPortraitRef = useRef(isPortrait);
  isPortraitRef.current = isPortrait;

  const canvasSizeRef = useRef<{w: number; h: number}>({
    w: Math.max(320, viewportSize.w),
    h: Math.max(240, viewportSize.h - 140),
  });

  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(() =>
    Boolean(getNativeFullscreenElement()),
  );
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const isFullscreenActive = isNativeFullscreen || isTheaterMode;
  const [iosTipVisible, setIosTipVisible] = useState(false);
  const iosTipTimerRef = useRef<number>(0);
  const [portraitMinimapExpanded, setPortraitMinimapExpanded] = useState(false);

  const showIosFullscreenTip = useCallback(() => {
    setIosTipVisible(true);
    if (iosTipTimerRef.current) window.clearTimeout(iosTipTimerRef.current);
    iosTipTimerRef.current = window.setTimeout(() => {
      setIosTipVisible(false);
      iosTipTimerRef.current = 0;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (iosTipTimerRef.current) window.clearTimeout(iosTipTimerRef.current);
    };
  }, []);

  // Hard Browser Gesture Lock on html & body (while modal scroll containers keep touch-action: pan-y)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = {
      touchAction: html.style.touchAction,
      overscrollBehavior: html.style.overscrollBehavior,
      userSelect: html.style.userSelect,
    };
    const prevBody = {
      touchAction: body.style.touchAction,
      overscrollBehavior: body.style.overscrollBehavior,
      userSelect: body.style.userSelect,
      overflow: body.style.overflow,
    };
    html.style.touchAction = 'none';
    html.style.overscrollBehavior = 'none';
    html.style.userSelect = 'none';
    (html.style as CSSStyleDeclaration & {webkitUserSelect?: string; webkitTouchCallout?: string}).webkitUserSelect = 'none';
    (html.style as CSSStyleDeclaration & {webkitUserSelect?: string; webkitTouchCallout?: string}).webkitTouchCallout = 'none';
    body.style.touchAction = 'none';
    body.style.overscrollBehavior = 'none';
    body.style.userSelect = 'none';
    body.style.overflow = 'hidden';
    (body.style as CSSStyleDeclaration & {webkitUserSelect?: string; webkitTouchCallout?: string}).webkitUserSelect = 'none';
    (body.style as CSSStyleDeclaration & {webkitUserSelect?: string; webkitTouchCallout?: string}).webkitTouchCallout = 'none';
    return () => {
      html.style.touchAction = prevHtml.touchAction;
      html.style.overscrollBehavior = prevHtml.overscrollBehavior;
      html.style.userSelect = prevHtml.userSelect;
      body.style.touchAction = prevBody.touchAction;
      body.style.overscrollBehavior = prevBody.overscrollBehavior;
      body.style.userSelect = prevBody.userSelect;
      body.style.overflow = prevBody.overflow;
    };
  }, []);

  // Non-blocking Google Fonts injection (Cinzel + Inter) after first mount
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const id = 'sovereign-vale-google-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;900&family=Inter:wght@400;600;700&display=swap';
    document.head.appendChild(link);
  }, []);

  // --- WORLD SIMULATION REF (LAZILY INITIALIZED ON MATCH START) ---
  const [matchSettings, setMatchSettings] = useState<MatchSettings>(
    DEFAULT_MATCH_SETTINGS,
  );
  const matchSettingsRef = useRef<MatchSettings>(matchSettings);
  matchSettingsRef.current = matchSettings;

  const [showDiplomacyWidget, setShowDiplomacyWidget] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerHeight >= 520,
  );

  // Do NOT call createWorld() synchronously during render — defer until match start!
  const worldRef = useRef<WorldState | null>(null);
  const [hasStartedMatch, setHasStartedMatch] = useState(false);
  const [savedMatch, setSavedMatch] = useState<SavedMatchSummary | null>(() =>
    getSavedMatchSummary(),
  );
  const [saveStatusMsg, setSaveStatusMsg] = useState<string | null>(null);

  // --- UI, QOL & OVERLAY STATE ---
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const isGameMenuOpenRef = useRef(isGameMenuOpen);
  isGameMenuOpenRef.current = isGameMenuOpen;

  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const isHowToPlayOpenRef = useRef(isHowToPlayOpen);
  isHowToPlayOpenRef.current = isHowToPlayOpen;

  const [isCheatConsoleOpen, setIsCheatConsoleOpen] = useState(false);
  const isCheatConsoleOpenRef = useRef(isCheatConsoleOpen);
  isCheatConsoleOpenRef.current = isCheatConsoleOpen;

  // --- WEBRTC P2P MULTIPLAYER STATE ---
  const [mpRole, setMpRole] = useState<MpRole>('offline');
  const mpRoleRef = useRef<MpRole>(mpRole);
  mpRoleRef.current = mpRole;
  const [mpStatus, setMpStatus] = useState<MpConnectionStatus>('idle');
  const [mpRoomCode, setMpRoomCode] = useState('');
  const [mpRoomTitle, setMpRoomTitle] = useState('');
  const [mpIsPublic, setMpIsPublic] = useState(true);
  const [mpReconnectAttempt, setMpReconnectAttempt] = useState(0);
  const [lastRoom, setLastRoomState] = useState<{code: string; ts: number} | null>(
    () => getLastRoom(),
  );
  const [mpPeers, setMpPeers] = useState<MpPeerInfo[]>([]);
  const [mpLocalSlotIndex, setMpLocalSlotIndex] = useState(0);
  const [mpChat, setMpChat] = useState<MpChatEntry[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpPlayerName, setMpPlayerName] = useState<string>(() => {
    try {
      return window.localStorage?.getItem('sv_player_name') || 'Commander';
    } catch {
      return 'Commander';
    }
  });
  const [mpJoinCode, setMpJoinCode] = useState<string>(
    () => getRoomCodeFromUrl() ?? '',
  );
  const [isMpChatOpen, setIsMpChatOpen] = useState(false);
  const isMpChatOpenRef = useRef(isMpChatOpen);
  isMpChatOpenRef.current = isMpChatOpen;
  const [mpChatDraft, setMpChatDraft] = useState('');
  // The active online manager: MagicBlock rooms (ChainManager, a shared match nobody hosts) or, in the full copy,
  // the game's own browser-to-browser rooms (MultiplayerManager, PeerJS). Both answer the same lobby calls.
  const mpManagerRef = useRef<MultiplayerManager | ChainManager | null>(null);
  const chainMgrRef = useRef<ChainManager | null>(null);
  const peerMgrRef = useRef<MultiplayerManager | null>(null);
  const [netKind, setNetKind] = useState<'chain' | 'peer'>('chain');
  const lockstepRef = useRef(true);
  // in a MagicBlock room every page runs the same match: no local pause, no speed change, every order goes out
  const lockstepActive = () => lockstepRef.current && mpRoleRef.current !== 'offline';
  const switchNetKind = useCallback((kind: 'chain' | 'peer') => {
    const next = kind === 'peer' ? peerMgrRef.current : chainMgrRef.current;
    if (!next || mpManagerRef.current === next) return;
    mpManagerRef.current?.leave(true);
    mpManagerRef.current = next;
    lockstepRef.current = kind === 'chain';
    setNetKind(kind);
  }, []);
  const mpSyncAccumRef = useRef(0);
  const mpSyncTickRef = useRef(0);
  const mpLastResCountRef = useRef(-1);
  const lastMinimapRenderRef = useRef(0);
  const mainCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const mainCanvasElRef = useRef<HTMLCanvasElement | null>(null);

  const sendOrRunCmd = useCallback(
    (
      cmd: MpCommand,
      localFn: () => void,
      marker?: {gx: number; gy: number; kind: 'move' | 'attack' | 'gather'},
    ) => {
      if (mpRoleRef.current === 'client' || lockstepActive()) {
        mpManagerRef.current?.sendCommand(cmd);
        const w = worldRef.current;
        if (w && marker) {
          spawnCommandMarker(w, marker.gx, marker.gy, marker.kind);
        }
        gameAudio.playCrispClick();
      } else {
        localFn();
      }
    },
    [],
  );

  const [isAlliesMenuOpen, setIsAlliesMenuOpen] = useState(false);

  const [healthBarMode, setHealthBarMode] = useState<HealthBarMode>('damaged');
  const healthBarModeRef = useRef<HealthBarMode>(healthBarMode);
  healthBarModeRef.current = healthBarMode;

  const [autoReseedCroplands, setAutoReseedCroplands] = useState(true);
  const autoReseedRef = useRef(autoReseedCroplands);
  autoReseedRef.current = autoReseedCroplands;

  const [showTerrainGrid, setShowTerrainGrid] = useState(false);
  const showTerrainGridRef = useRef(showTerrainGrid);
  showTerrainGridRef.current = showTerrainGrid;

  // Mouse Edge-of-Screen Panning is strictly OFF by default (toggleable in Pause / Options menu)
  const [edgePanEnabled, setEdgePanEnabled] = useState(false);
  const edgePanEnabledRef = useRef(edgePanEnabled);
  edgePanEnabledRef.current = edgePanEnabled;

  // Live simulation Pause toggle (|| / F3) keeping camera & inspection responsive
  const [isSimPaused, setIsSimPaused] = useState(false);
  const isSimPausedRef = useRef(isSimPaused);
  isSimPausedRef.current = isSimPaused;

  const [musicVolume, setMusicVolume] = useState<number>(
    getConfig('defaultMusicVolume') as number,
  );
  const [sfxVolume, setSfxVolume] = useState<number>(
    getConfig('defaultSfxVolume') as number,
  );
  const sfxVolumeRef = useRef<number>(sfxVolume);
  sfxVolumeRef.current = sfxVolume;
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const isSfxMutedRef = useRef<boolean>(isSfxMuted);
  isSfxMutedRef.current = isSfxMuted;
  const [assistOn, setAssistOn] = useState(false);
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  const [speedMult, setSpeedMult] = useState<GameSpeedPreset>(
    DEFAULT_MATCH_SETTINGS.gameSpeed,
  );
  const speedMultRef = useRef<number>(speedMult);
  speedMultRef.current = speedMult;

  const handleUpdateSettings = useCallback((patch: Partial<MatchSettings>) => {
    setMatchSettings((prev) => {
      const next = {...prev, ...patch};
      if (patch.gameSpeed !== undefined) {
        setSpeedMult(patch.gameSpeed);
      }
      if (mpRoleRef.current === 'host') {
        mpManagerRef.current?.broadcastLobbyState(next);
      }
      return next;
    });
  }, []);

  const handleSelectGameModePreset = useCallback((mode: GameModeId) => {
    setMatchSettings((prev) => {
      let next: MatchSettings;
      if (mode === 'total_war') {
        next = {
          ...prev,
          gameMode: 'total_war',
          victoryCondition: 'conquest',
          startingResources: 'total_war',
          startingEra: 'max_sovereign',
          endingEraCap: 3,
          popCap: 200,
          turboMode: true,
        };
      } else if (mode === 'crown_guard') {
        next = {
          ...prev,
          gameMode: 'crown_guard',
          victoryCondition: 'crown_guard',
          startingResources: 'medium',
          startingEra: 0,
          endingEraCap: 3,
          turboMode: false,
        };
      } else {
        next = {
          ...prev,
          gameMode: 'standard_skirmish',
          victoryCondition: 'standard',
          startingResources: 'standard',
          startingEra: 0,
          endingEraCap: 3,
          turboMode: false,
        };
      }
      if (mpRoleRef.current === 'host') {
        mpManagerRef.current?.broadcastLobbyState(next);
      }
      return next;
    });
  }, []);

  // Initialize WebRTC P2P Multiplayer Manager once
  useEffect(() => {
    const callbacks = {
      onStatusChange: (role, status, roomCode, peers, localSlotIdx, err) => {
        setMpRole(role);
        setMpStatus(status);
        setMpRoomCode(roomCode);
        setMpPeers(peers);
        setMpLocalSlotIndex(localSlotIdx);
        setMpError(err);
        const cur = mpManagerRef.current;
        if (cur) {
          setMpRoomTitle(cur.roomTitle);
          setMpIsPublic(cur.isPublic);
          setMpReconnectAttempt(cur.reconnectAttempt);
        }
        if (status === 'idle' || status === 'connected') {
          setLastRoomState(getLastRoom());
        }
      },
      onLobbySettingsReceived: (nextSettings) => {
        setMatchSettings(nextSettings);
        setSpeedMult(nextSettings.gameSpeed);
        const cur = mpManagerRef.current;
        if (cur) {
          setMpRoomTitle(cur.roomTitle);
          setMpIsPublic(cur.isPublic);
        }
      },
      onChatReceived: (entries) => {
        setMpChat(entries);
      },
      onRemoteCommand: (factionId, cmd) => {
        const w = worldRef.current;
        if (w && gameStateRef.current.status === 'PLAYING') {
          executeMultiplayerCommand(w, factionId, cmd);
          peerMgrRef.current?.broadcastWorldSnapshot(
            w,
            speedMultRef.current as GameSpeedPreset,
            isSimPausedRef.current,
            false,
          );
        }
      },
      onClientMatchStart: (
        settings,
        seed,
        localFactionId,
        terrainRle,
        elevationRle,
        snap,
      ) => {
        const clientWorld = createWorld(settings, localFactionId, seed);
        const totalCells = clientWorld.mapWidth * clientWorld.mapHeight;
        clientWorld.terrain = decodeUint8Rle(terrainRle, totalCells);
        clientWorld.elevation = decodeUint8Rle(elevationRle, totalCells);
        clientWorld.healthBarMode = healthBarModeRef.current;
        clientWorld.autoReseedCroplands = autoReseedRef.current;
        clientWorld.showTerrainGrid = showTerrainGridRef.current;
        if (isPortraitRef.current) {
          clientWorld.camera.zoom = 0.72;
        }
        applyWorldSyncSnapshot(clientWorld, snap);
        const myFaction = clientWorld.factions[localFactionId];
        if (myFaction) {
          const keep =
            clientWorld.buildings.find(
              (b) => b.faction === localFactionId && b.type === 'keepHall',
            ) ?? null;
          const cx = keep ? keep.tx + keep.size * 0.5 : myFaction.baseGx;
          const cy = keep ? keep.ty + keep.size * 0.5 : myFaction.baseGy;
          const pt = gridToWorld(cx, cy, 0);
          clientWorld.camera.x = pt.wx;
          clientWorld.camera.y = pt.wy;
        }
        rebuildWorldRuntime(clientWorld);
        worldRef.current = clientWorld;
        selectionBoxRef.current = null;
        dragStateRef.current = null;
        pinchRef.current = null;
        setMatchSettings(settings);
        setSpeedMult(snap.spd);
        setHasStartedMatch(true);
        setIsGameMenuOpen(false);
        setIsHowToPlayOpen(false);
        setIsCheatConsoleOpen(false);
        setIsAlliesMenuOpen(false);
        setIsSimPaused(snap.paused);
        setPortraitMinimapExpanded(false);
        setBuildTab('civic');
        setHudSnap(makeHudSnapshot(clientWorld));
        setGameState({
          status: 'PLAYING',
          level: (myFaction?.era ?? 0) + 1,
          score: 0,
        });
        gameAudio.setVolume(sfxVolumeRef.current);
        gameAudio.setMuted(isSfxMutedRef.current);
        gameAudio.playConfirmSelect();
      },
      onClientSnapshot: (snap) => {
        const w = worldRef.current;
        if (!w || gameStateRef.current.status !== 'PLAYING') return;
        applyWorldSyncSnapshot(w, snap);
        if (snap.spd !== speedMultRef.current) {
          setSpeedMult(snap.spd);
        }
        if (snap.paused !== isSimPausedRef.current) {
          setIsSimPaused(snap.paused);
        }
      },
      onHostSettingsMutate: (mutator) => {
        setMatchSettings((prev) => mutator(prev));
      },
      onHostClientRejoined: (peerId) => {
        const w = worldRef.current;
        if (w && gameStateRef.current.status === 'PLAYING') {
          peerMgrRef.current?.sendMatchStartTo(
            peerId,
            w,
            matchSettingsRef.current,
            speedMultRef.current as GameSpeedPreset,
            isSimPausedRef.current,
          );
        }
      },
      onDisconnected: (reason) => {
        setMpError(reason);
        setLastRoomState(getLastRoom());
        if (gameStateRef.current.status === 'PLAYING') {
          setIsGameMenuOpen(false);
          setGameState((prev) => ({...prev, status: 'START'}));
        }
      },
      // a MagicBlock room's match starts on every page at once: each builds the same world from the room's settings
      // and seed, and plays it turn by turn with everyone's orders
      onLockstepStart: ({settings, seed, localSeat}) => {
        const w = createWorld(settings, localSeat, seed);
        w.lockstep = true;
        w.healthBarMode = healthBarModeRef.current;
        w.autoReseedCroplands = autoReseedRef.current;
        w.showTerrainGrid = showTerrainGridRef.current;
        if (isPortraitRef.current) {
          w.camera.zoom = 0.72;
        }
        const mine = w.factions[localSeat];
        if (mine) {
          const keep = w.buildings.find((b) => b.faction === localSeat && b.type === 'keepHall') ?? null;
          const pt = gridToWorld(keep ? keep.tx + keep.size * 0.5 : mine.baseGx, keep ? keep.ty + keep.size * 0.5 : mine.baseGy, 0);
          w.camera.x = pt.wx;
          w.camera.y = pt.wy;
        }
        worldRef.current = w;
        chainMgrRef.current?.attachWorld(w, settings.gameSpeed);
        selectionBoxRef.current = null;
        dragStateRef.current = null;
        pinchRef.current = null;
        setMatchSettings(settings);
        setSpeedMult(settings.gameSpeed);
        setHasStartedMatch(true);
        setIsGameMenuOpen(false);
        setIsHowToPlayOpen(false);
        setIsCheatConsoleOpen(false);
        setIsAlliesMenuOpen(false);
        setIsSimPaused(false);
        setPortraitMinimapExpanded(false);
        setBuildTab('civic');
        setHudSnap(makeHudSnapshot(w));
        setGameState({status: 'PLAYING', level: (mine?.era ?? 0) + 1, score: 0});
        gameAudio.setVolume(sfxVolumeRef.current);
        gameAudio.setMuted(isSfxMutedRef.current);
        gameAudio.playConfirmSelect();
        addBanner(w, 'The match begins. Every player sees the same battle.', '#E8C87A');
      },
      onLockstepNotice: (text: string, color?: string) => {
        const w = worldRef.current;
        if (w && gameStateRef.current.status === 'PLAYING') addBanner(w, text, color ?? '#FDE047');
        else setMpError(text);
      },
    };
    const chain = new ChainManager(callbacks);
    chainMgrRef.current = chain;
    mpManagerRef.current = chain;
    lockstepRef.current = true;
    const mgr = __SV_PLAIN__ ? null : new MultiplayerManager(callbacks);
    peerMgrRef.current = mgr;
    (window as unknown as {__svMp?: unknown}).__svMp = chain;
    // for the browser tests (tests/vale-browser.js): the match as this page plays it
    (window as unknown as {__svWorld?: () => unknown}).__svWorld = () => worldRef.current;
    const onPageHide = () => {
      chain.leave(true);
      mgr?.leave(mgr.role === 'host');
    };
    window.addEventListener('pagehide', onPageHide);
    // Host background-tab keepalive: keeps multiplayer simulation & WebRTC sync alive even if Host briefly alt-tabs
    const bgInterval = window.setInterval(() => {
      // a hidden tab gets no animation frames: a shared match keeps playing from this timer
      if (lockstepActive() && gameStateRef.current.status === 'PLAYING' && document.hidden) {
        chain.frame(0.1);
        chain.pulse();
        return;
      }
      if (
        !lockstepRef.current &&
        mpRoleRef.current === 'host' &&
        gameStateRef.current.status === 'PLAYING' &&
        document.hidden &&
        !isSimPausedRef.current
      ) {
        const w = worldRef.current;
        if (w && w.outcome === 'playing') {
          updateWorld(w, 0.05, assistOnRef.current, speedMultRef.current);
          updateWorld(w, 0.05, assistOnRef.current, speedMultRef.current);
          peerMgrRef.current?.broadcastWorldSnapshot(
            w,
            speedMultRef.current as GameSpeedPreset,
            false,
            false,
          );
        }
      }
    }, 100);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.clearInterval(bgInterval);
      delete (window as unknown as {__svMp?: unknown}).__svMp;
      chain.leave(true);
      mgr?.leave(mgr.role === 'host');
    };
  }, []);

  const [touchDragMode, setTouchDragMode] = useState<'pan' | 'select'>('pan');
  const touchDragModeRef = useRef<'pan' | 'select'>(touchDragMode);
  touchDragModeRef.current = touchDragMode;

  // Mobile Multi-Build toggle pill (shown while placing buildings on touchscreen/Mobile UI)
  const [mobileMultiBuild, setMobileMultiBuild] = useState(false);
  const mobileMultiBuildRef = useRef(mobileMultiBuild);
  mobileMultiBuildRef.current = mobileMultiBuild;

  // Non-blocking canvas hover tooltip displaying YOU / ALLY / ENEMY badge + House + HP
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    name: string;
    faction: number;
    hp: number;
    maxHp: number;
  } | null>(null);
  const lastHoverSampleRef = useRef(0);

  const [buildTab, setBuildTab] = useState<'civic' | 'military'>('civic');
  const [hudSnap, setHudSnap] = useState<HudSnapshot>(() =>
    makeEmptyHudSnapshot('highland_steppe', 200),
  );

  // Selection box & pointer gesture refs
  const selectionBoxRef = useRef<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const activePointersRef = useRef<Map<number, {x: number; y: number; type: string}>>(
    new Map(),
  );
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    worldAnchorX: number;
    worldAnchorY: number;
  } | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    button: number;
    pointerType: string;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    mode: 'box' | 'pan' | 'wallLine';
  } | null>(null);
  const lastTapRef = useRef<{time: number; x: number; y: number}>({
    time: 0,
    x: 0,
    y: 0,
  });
  const idleCycleIndexRef = useRef(0);
  const idleMilCycleIndexRef = useRef(0);
  const lastGroupTapRef = useRef<{num: number; time: number}>({num: 0, time: 0});
  const edgePanRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const spaceHeldRef = useRef(false);
  const spaceDraggedRef = useRef(false);
  const hudSyncTimerRef = useRef(0);
  const lastCancelRef = useRef(false);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(4, Math.max(1, initialLevel));
  const startScore = initialScore;
  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  useEffect(() => {
    if (gameState.status === 'PLAYING') {
      gameAudio.startAmbience();
    } else {
      gameAudio.stopAmbience();
    }
  }, [gameState.status]);

  useEffect(() => {
    return () => {
      gameAudio.stopAmbience();
    };
  }, []);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
      gameAudio.playVictoryFanfare();
    } else if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  const inputRef = useInput(canvasRef, true, {
    width: canvasWidth,
    height: canvasHeight,
  });

  // --- CENTRALIZED RESET / RUN START ---
  const startRun = useCallback(
    (level: number, score: number) => {
      if (lockstepActive()) {
        // a MagicBlock room: the host asks the room to start; every page (the host's too) then builds the match
        if (mpRoleRef.current === 'host') void chainMgrRef.current?.startMatch(matchSettingsRef.current);
        return;
      }
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;
      const cfg = matchSettingsRef.current;
      const freshWorld = createWorld(cfg, 0);
      freshWorld.healthBarMode = healthBarModeRef.current;
      freshWorld.autoReseedCroplands = autoReseedRef.current;
      freshWorld.showTerrainGrid = showTerrainGridRef.current;
      // Slightly zoom out by default in Portrait so Keep Hall + nearby woodlines/resources stay clearly framed
      if (isPortraitRef.current) {
        freshWorld.camera.zoom = 0.72;
      }
      worldRef.current = freshWorld;
      mpSyncAccumRef.current = 0;
      mpSyncTickRef.current = 0;
      mpLastResCountRef.current = freshWorld.resources.length;
      if (mpRoleRef.current === 'host') {
        peerMgrRef.current?.broadcastMatchStart(
          freshWorld,
          cfg,
          cfg.gameSpeed,
          false,
        );
      }
      selectionBoxRef.current = null;
      dragStateRef.current = null;
      pinchRef.current = null;
      setSpeedMult(cfg.gameSpeed);
      setHasStartedMatch(true);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsCheatConsoleOpen(false);
      setIsAlliesMenuOpen(false);
      setIsSimPaused(false);
      setPortraitMinimapExpanded(false);
      edgePanRef.current = {x: 0, y: 0};
      spaceHeldRef.current = false;
      spaceDraggedRef.current = false;
      setSaveStatusMsg(null);
      setBuildTab('civic');
      setHudSnap(makeHudSnapshot(freshWorld));
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: 1,
        score: 0,
      }));
      gameAudio.setVolume(sfxVolumeRef.current);
      gameAudio.setMuted(isSfxMutedRef.current);
      gameAudio.playConfirmSelect();
      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is present
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  const handleSaveMatch = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    const res = saveMatchToStorage(w);
    if (res.ok && res.summary) {
      setSavedMatch(res.summary);
      const timeStr = new Date(res.summary.savedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setSaveStatusMsg(`Match saved locally at ${timeStr}!`);
      addBanner(w, `Match saved at ${timeStr}!`, '#E8C87A');
      gameAudio.playConfirmSelect();
    } else {
      setSaveStatusMsg(res.error ?? 'Could not save match.');
      gameAudio.playErrorBuzz();
    }
  }, []);

  const handleResumeSavedMatch = useCallback(() => {
    const restored = loadMatchFromStorage();
    if (!restored) {
      setSaveStatusMsg('Saved match data could not be loaded.');
      gameAudio.playErrorBuzz();
      return;
    }
    worldRef.current = restored;
    setMatchSettings(restored.settings);
    setSpeedMult(restored.settings.gameSpeed);
    setHealthBarMode(restored.healthBarMode);
    setAutoReseedCroplands(restored.autoReseedCroplands);
    setShowTerrainGrid(restored.showTerrainGrid);
    selectionBoxRef.current = null;
    dragStateRef.current = null;
    setHasStartedMatch(true);
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setIsCheatConsoleOpen(false);
    setIsAlliesMenuOpen(false);
    setIsSimPaused(false);
    edgePanRef.current = {x: 0, y: 0};
    spaceHeldRef.current = false;
    spaceDraggedRef.current = false;
    setSaveStatusMsg(null);
    setHudSnap(makeHudSnapshot(restored));
    setGameState((prev) => ({
      ...prev,
      status: 'PLAYING',
      level: restored.factions[getLocalFactionId(restored)].era + 1,
      score: getFactionScore(restored, getLocalFactionId(restored)).total,
    }));
    gameAudio.setVolume(sfxVolume);
    gameAudio.setMuted(isSfxMuted);
    gameAudio.playConfirmSelect();
    if (sdk) {
      sdk.startGame();
    }
  }, [sdk, sfxVolume, isSfxMuted]);

  // --- DYNAMIC ISOMETRIC PLAYABLE MAP CAMERA CLAMP & ZOOM RANGE (64×64 TO 400×400 & NON-SQUARE) ---
  const clampCamera = useCallback((w: WorldState) => {
    const minZoom = getDynamicMinZoom(w.mapWidth, w.mapHeight);
    const rawZoom = Number.isFinite(w.camera.zoom) ? w.camera.zoom : 1;
    w.camera.zoom = Math.max(
      minZoom,
      Math.min(getConfig('cameraZoomMax'), rawZoom),
    );
    if (!Number.isFinite(w.camera.x) || !Number.isFinite(w.camera.y)) {
      const center = gridToWorld(w.mapWidth * 0.5, w.mapHeight * 0.5, 0);
      w.camera.x = center.wx;
      w.camera.y = center.wy;
    }
    const g = worldToGrid(w.camera.x, w.camera.y);
    const pad = 0.5;
    const cgx = Math.max(pad, Math.min(w.mapWidth - pad, g.gx));
    const cgy = Math.max(pad, Math.min(w.mapHeight - pad, g.gy));
    if (cgx !== g.gx || cgy !== g.gy) {
      const clamped = gridToWorld(cgx, cgy, 0);
      w.camera.x = clamped.wx;
      w.camera.y = clamped.wy;
    }
  }, []);

  // Measure battlefield container & keep live canvas dimensions + camera bounds synced across resize, orientationchange, visualViewport & fullscreen
  const syncCanvasDimensions = useCallback(() => {
    const nextVp = readLiveViewport();
    setViewportSize((prev) =>
      prev.w === nextVp.w && prev.h === nextVp.h ? prev : nextVp,
    );
    const el = canvasContainerRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width >= 32 && rect.height >= 32) {
        canvasSizeRef.current = {
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        };
      }
    }
    const w = worldRef.current;
    if (w) {
      const nowPortrait = nextVp.h > nextVp.w;
      if (nowPortrait !== prevPortraitRef.current) {
        prevPortraitRef.current = nowPortrait;
        const minZoom = getDynamicMinZoom(w.mapWidth, w.mapHeight);
        if (nowPortrait) {
          w.camera.zoom = Math.max(
            minZoom,
            Math.min(0.76, w.camera.zoom * 0.76),
          );
          setShowDiplomacyWidget(false);
        } else if (w.camera.zoom < 0.85) {
          w.camera.zoom = Math.min(getConfig('cameraZoomMax'), 1.0);
        }
      }
      clampCamera(w);
    }
  }, [clampCamera]);

  useEffect(() => {
    syncCanvasDimensions();
    const rafSync = () => {
      window.requestAnimationFrame(syncCanvasDimensions);
    };
    window.addEventListener('resize', syncCanvasDimensions);
    window.addEventListener('orientationchange', rafSync);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncCanvasDimensions);
    vv?.addEventListener('scroll', syncCanvasDimensions);

    const onFullscreenChange = () => {
      const fsActive = Boolean(getNativeFullscreenElement());
      setIsNativeFullscreen(fsActive);
      if (fsActive) setIsTheaterMode(false);
      syncCanvasDimensions();
      window.requestAnimationFrame(syncCanvasDimensions);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    document.addEventListener('msfullscreenchange', onFullscreenChange);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvasContainerRef.current) {
      ro = new ResizeObserver(() => syncCanvasDimensions());
      ro.observe(canvasContainerRef.current);
    }
    return () => {
      window.removeEventListener('resize', syncCanvasDimensions);
      window.removeEventListener('orientationchange', rafSync);
      vv?.removeEventListener('resize', syncCanvasDimensions);
      vv?.removeEventListener('scroll', syncCanvasDimensions);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
      document.removeEventListener('msfullscreenchange', onFullscreenChange);
      ro?.disconnect();
    };
  }, [syncCanvasDimensions]);

  useEffect(() => {
    window.requestAnimationFrame(syncCanvasDimensions);
  }, [isTheaterMode, isPortrait, gameState.status, syncCanvasDimensions]);

  // Synchronous Fullscreen toggle (Android/Desktop native API + iOS/iframe Max-Viewport Theater Mode fallback)
  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    gameAudio.playCrispClick();
    const nativeEl = getNativeFullscreenElement();
    if (nativeEl) {
      const doc = document as Document & {
        webkitExitFullscreen?: () => Promise<void> | void;
        msExitFullscreen?: () => Promise<void> | void;
      };
      const exitFn =
        doc.exitFullscreen || doc.webkitExitFullscreen || doc.msExitFullscreen;
      if (exitFn) {
        try {
          const p = exitFn.call(doc);
          if (p && typeof (p as Promise<void>).catch === 'function') {
            (p as Promise<void>).catch(() => setIsTheaterMode(false));
          }
        } catch {
          setIsTheaterMode(false);
        }
      }
      setIsTheaterMode(false);
      return;
    }

    if (isTheaterMode) {
      setIsTheaterMode(false);
      setIosTipVisible(false);
      return;
    }

    const target = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };
    const reqFn =
      target.requestFullscreen ||
      target.webkitRequestFullscreen ||
      target.msRequestFullscreen;

    const enterTheaterFallback = () => {
      setIsTheaterMode(true);
      showIosFullscreenTip();
    };

    if (!reqFn) {
      enterTheaterFallback();
      return;
    }

    try {
      const maybePromise = reqFn.call(target);
      if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
        (maybePromise as Promise<void>).catch(() => {
          enterTheaterFallback();
        });
      }
    } catch {
      enterTheaterFallback();
    }
  }, [isTheaterMode, showIosFullscreenTip]);

  // Immediately halt all edge panning & camera drift on pointer leave, blur, visibility change, or HUD hover
  const clearEdgePan = useCallback((stopVelocity = false) => {
    edgePanRef.current = {x: 0, y: 0};
    if (stopVelocity && worldRef.current) {
      worldRef.current.camera.vx = 0;
      worldRef.current.camera.vy = 0;
    }
  }, []);

  useEffect(() => {
    const onGlobalPointerMove = (e: PointerEvent) => {
      if (e.target !== canvasRef.current) {
        edgePanRef.current = {x: 0, y: 0};
      }
    };
    const onWindowBlur = () => {
      edgePanRef.current = {x: 0, y: 0};
      spaceHeldRef.current = false;
      spaceDraggedRef.current = false;
      dragStateRef.current = null;
      selectionBoxRef.current = null;
      if (worldRef.current) {
        worldRef.current.camera.vx = 0;
        worldRef.current.camera.vy = 0;
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) onWindowBlur();
    };
    window.addEventListener('pointermove', onGlobalPointerMove, true);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pointermove', onGlobalPointerMove, true);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const jumpCameraToGrid = useCallback(
    (gx: number, gy: number) => {
      const w = worldRef.current;
      if (!w) return;
      const pt = gridToWorld(gx, gy, 0);
      w.camera.x = pt.wx;
      w.camera.y = pt.wy;
      clampCamera(w);
    },
    [clampCamera],
  );

  const cycleIdleSettler = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    const idles = w.units.filter(
      (u) =>
        u.faction === getLocalFactionId(w) &&
        u.type === 'settler' &&
        !u.dying &&
        !u.garrisonedInId &&
        u.order.type === 'idle',
    );
    if (idles.length === 0) return;
    const pick = idles[idleCycleIndexRef.current % idles.length];
    idleCycleIndexRef.current++;
    w.selectedUnitIds = [pick.id];
    setSelectedBuildings(w, []);
    setCommandMode(w, 'none');
    jumpCameraToGrid(pick.gx, pick.gy);
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  }, [jumpCameraToGrid]);

  const cycleIdleMilitary = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    const idles = w.units.filter(
      (u) =>
        u.faction === getLocalFactionId(w) &&
        !u.dying &&
        !u.garrisonedInId &&
        u.type !== 'settler' &&
        u.type !== 'highSovereign' &&
        !UNIT_DEFS[u.type].isNavalCivilian &&
        !UNIT_DEFS[u.type].isLandCivilian &&
        u.order.type === 'idle',
    );
    if (idles.length === 0) {
      gameAudio.playErrorBuzz();
      return;
    }
    const pick = idles[idleMilCycleIndexRef.current % idles.length];
    idleMilCycleIndexRef.current++;
    w.selectedUnitIds = [pick.id];
    setSelectedBuildings(w, []);
    setCommandMode(w, 'none');
    jumpCameraToGrid(pick.gx, pick.gy);
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  }, [jumpCameraToGrid]);

  const centerOnSelection = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    if (w.selectedUnitIds.length > 0) {
      const alive = w.selectedUnitIds
        .map((id) => w.units.find((u) => u.id === id && !u.dying && !u.garrisonedInId))
        .filter((u): u is UnitEntity => Boolean(u));
      if (alive.length > 0) {
        let sx = 0;
        let sy = 0;
        for (const u of alive) {
          sx += u.gx;
          sy += u.gy;
        }
        jumpCameraToGrid(sx / alive.length, sy / alive.length);
        gameAudio.playCrispClick();
        return;
      }
    }
    if (w.selectedBuildingIds.length > 0) {
      const blds = w.selectedBuildingIds
        .map((id) => w.buildings.find((b) => b.id === id))
        .filter((b): b is BuildingEntity => Boolean(b));
      if (blds.length > 0) {
        let sx = 0;
        let sy = 0;
        for (const b of blds) {
          sx += b.tx + b.size * 0.5;
          sy += b.ty + b.size * 0.5;
        }
        jumpCameraToGrid(sx / blds.length, sy / blds.length);
        gameAudio.playCrispClick();
      }
    }
  }, [jumpCameraToGrid]);

  const jumpToKeepHall = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    const keep = w.buildings.find(
      (b) => b.faction === getLocalFactionId(w) && b.type === 'keepHall',
    );
    if (!keep) return;
    setSelectedBuildings(w, [keep.id]);
    w.selectedUnitIds = [];
    jumpCameraToGrid(keep.tx + keep.size * 0.5, keep.ty + keep.size * 0.5);
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  }, [jumpCameraToGrid]);

  const handleToggleKeepRallyHorn = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    const keep = w.buildings.find(
      (b) => b.faction === getLocalFactionId(w) && b.type === 'keepHall' && b.built,
    );
    if (!keep) {
      gameAudio.playErrorBuzz();
      return;
    }
    sendOrRunCmd({kind: 'rallyHorn', buildingId: keep.id}, () => {
      triggerRallyHorn(w, keep);
    });
    setHudSnap(makeHudSnapshot(w));
  }, [sendOrRunCmd]);

  const handleSelectSovereign = useCallback(() => {
    const w = worldRef.current;
    if (!w || !isCrownGuardActive(w)) return;
    const loc = selectPlayerSovereign(w);
    if (!loc) {
      gameAudio.playErrorBuzz();
      return;
    }
    jumpCameraToGrid(loc.gx, loc.gy);
    gameAudio.playConfirmSelect();
    setHudSnap(makeHudSnapshot(w));
  }, [jumpCameraToGrid]);

  const handleSelectAllMilitary = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    const mil = selectAllMilitary(w);
    if (mil.length === 0) {
      gameAudio.playErrorBuzz();
      addBanner(w, 'No active military units to select.', '#F59E0B');
      setHudSnap(makeHudSnapshot(w));
      return;
    }
    let avgX = 0;
    let avgY = 0;
    for (const u of mil) {
      avgX += u.gx;
      avgY += u.gy;
    }
    jumpCameraToGrid(avgX / mil.length, avgY / mil.length);
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  }, [jumpCameraToGrid]);

  const handleZoomStep = useCallback(
    (delta: number) => {
      const w = worldRef.current;
      if (!w) return;
      w.camera.zoom *= delta > 0 ? 1.18 : 0.85;
      clampCamera(w);
      gameAudio.playCrispClick();
    },
    [clampCamera],
  );

  // --- FULL CLASSIC RTS HOTKEYS (H, ., ,, Space, B, V, G, Z, A, K, Delete, F3/P, Ctrl+1-9 / Double-Tap 1-9, Enter, Esc) ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current.status !== 'PLAYING') return;
      const activeEl = document.activeElement as HTMLElement | null;
      const typingInInput = Boolean(
        activeEl?.isContentEditable ||
          activeEl?.closest?.('input, textarea, select'),
      );

      if (e.key === 'Escape') {
        e.preventDefault();
        const curWorld = worldRef.current;
        if (isMpChatOpenRef.current) {
          setIsMpChatOpen(false);
          return;
        }
        if (isCheatConsoleOpenRef.current) {
          setIsCheatConsoleOpen(false);
          return;
        }
        if (curWorld?.placement) {
          curWorld.placement = null;
          setHudSnap(makeHudSnapshot(curWorld));
          return;
        }
        if (curWorld && curWorld.commandMode !== 'none') {
          setCommandMode(curWorld, 'none');
          setHudSnap(makeHudSnapshot(curWorld));
          return;
        }
        if (isHowToPlayOpenRef.current) {
          setIsHowToPlayOpen(false);
          return;
        }
        setSaveStatusMsg(null);
        setIsGameMenuOpen((prev) => !prev);
        return;
      }

      if (typingInInput) return;

      const k = e.key.toLowerCase();
      if (
        e.key === 'F3' &&
        !isHowToPlayOpenRef.current &&
        !isCheatConsoleOpenRef.current &&
        !isGameMenuOpenRef.current
      ) {
        e.preventDefault();
        if (mpRoleRef.current !== 'client') {
          if (!lockstepActive()) setIsSimPaused((prev) => !prev);
          gameAudio.playCrispClick();
        }
        return;
      }
      if (
        k === 'p' &&
        !isHowToPlayOpenRef.current &&
        !isCheatConsoleOpenRef.current
      ) {
        e.preventDefault();
        edgePanRef.current = {x: 0, y: 0};
        setSaveStatusMsg(null);
        setIsGameMenuOpen((prev) => !prev);
        return;
      }

      if (isGameMenuOpenRef.current || isHowToPlayOpenRef.current) return;
      const w = worldRef.current;
      if (!w) return;

      if (e.key === 'Enter' && w.settings.allowCheats && !isCheatConsoleOpenRef.current) {
        e.preventDefault();
        setIsCheatConsoleOpen(true);
        return;
      }
      if (e.key === 'Enter' && mpRoleRef.current !== 'offline' && !isMpChatOpenRef.current) {
        e.preventDefault();
        setIsMpChatOpen(true);
        return;
      }
      if (isCheatConsoleOpenRef.current || isMpChatOpenRef.current) return;

      const hasPlayerUnitsSelected = w.selectedUnitIds.some((id) =>
        w.units.some((u) => u.id === id && u.faction === getLocalFactionId(w) && !u.dying),
      );
      const hasSettlerSelected = w.selectedUnitIds.some((id) =>
        w.units.some((u) => u.id === id && u.faction === getLocalFactionId(w) && u.type === 'settler' && !u.dying),
      );
      const hasMilitarySelected = w.selectedUnitIds.some((id) =>
        w.units.some(
          (u) =>
            u.id === id &&
            u.faction === getLocalFactionId(w) &&
            !u.dying &&
            u.type !== 'settler' &&
            u.type !== 'highSovereign',
        ),
      );

      if (k === 'h') {
        e.preventDefault();
        jumpToKeepHall();
      } else if (k === 'k' && isCrownGuardActive(w)) {
        e.preventDefault();
        handleSelectSovereign();
      } else if (e.key === '.') {
        e.preventDefault();
        cycleIdleSettler();
      } else if (e.key === ',') {
        e.preventDefault();
        cycleIdleMilitary();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (!spaceHeldRef.current) {
          spaceHeldRef.current = true;
          spaceDraggedRef.current = false;
        }
      } else if (k === 'b' && hasSettlerSelected) {
        e.preventDefault();
        setCommandMode(w, 'none');
        setBuildTab('civic');
        gameAudio.playCrispClick();
        setHudSnap(makeHudSnapshot(w));
      } else if (k === 'v' && hasSettlerSelected) {
        e.preventDefault();
        setCommandMode(w, 'none');
        setBuildTab('military');
        gameAudio.playCrispClick();
        setHudSnap(makeHudSnapshot(w));
      } else if (e.altKey && k === 'g' && !e.repeat) {
        e.preventDefault();
        toggleDiplomacyColors(w);
        setHudSnap(makeHudSnapshot(w));
      } else if (!e.altKey && k === 'g' && hasPlayerUnitsSelected) {
        e.preventDefault();
        if (w.commandMode === 'garrison') {
          const ids = [...w.selectedUnitIds];
          const append = e.shiftKey;
          sendOrRunCmd({kind: 'garrison', unitIds: ids, append}, () => issueGarrisonCommand(w, ids, undefined, undefined, append));
          setCommandMode(w, 'none');
        } else {
          setCommandMode(w, 'garrison');
          addBanner(
            w,
            'Garrison: Click a Keep Hall, Citadel, Spire or Barge (or press G again for nearest shelter)',
            '#E8C87A',
          );
          gameAudio.playCrispClick();
        }
        setHudSnap(makeHudSnapshot(w));
      } else if (k === 'z' && hasPlayerUnitsSelected) {
        e.preventDefault();
        const nextMode: CommandTargetMode = w.commandMode === 'patrol' ? 'none' : 'patrol';
        setCommandMode(w, nextMode);
        if (nextMode === 'patrol') {
          addBanner(w, 'Patrol Mode: Click destination on map to set continuous patrol route.', '#38BDF8');
        }
        gameAudio.playCrispClick();
        setHudSnap(makeHudSnapshot(w));
      } else if (k === 'a' && !e.repeat && hasMilitarySelected) {
        e.preventDefault();
        const nextMode: CommandTargetMode = w.commandMode === 'attackMove' ? 'none' : 'attackMove';
        setCommandMode(w, nextMode);
        if (nextMode === 'attackMove') {
          addBanner(w, 'Attack-Move Mode: Click target location to march and engage hostiles.', '#F87171');
        }
        gameAudio.playCrispClick();
        setHudSnap(makeHudSnapshot(w));
      } else if (k === 'f' && !e.repeat) {
        e.preventDefault();
        const nextMode: CommandTargetMode = w.commandMode === 'flare' ? 'none' : 'flare';
        setCommandMode(w, nextMode);
        if (nextMode === 'flare') {
          addBanner(w, 'Map Flare Armed: Click canvas or minimap to signal allies!', '#FEF08A');
        }
        gameAudio.playCrispClick();
        setHudSnap(makeHudSnapshot(w));
      } else if (e.key === 'Delete') {
        e.preventDefault();
        sendOrRunCmd(
          {
            kind: 'scuttle',
            unitIds: [...w.selectedUnitIds],
            buildingIds: [...w.selectedBuildingIds],
          },
          () => scuttleSelected(w),
        );
        setHudSnap(makeHudSnapshot(w));
      } else if (e.key >= '1' && e.key <= '9') {
        const num = Number(e.key);
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          if (w.selectedUnitIds.length > 0) {
            w.controlGroups[num] = [...w.selectedUnitIds];
            addBanner(w, `Assigned Control Group ${num} (${w.selectedUnitIds.length} units).`, '#FDE68A');
            gameAudio.playConfirmSelect();
          } else if (w.selectedBuildingIds.length > 0) {
            w.controlGroups[num] = [...w.selectedBuildingIds];
            addBanner(w, `Assigned Control Group ${num} (${w.selectedBuildingIds.length} structures).`, '#FDE68A');
            gameAudio.playConfirmSelect();
          }
          setHudSnap(makeHudSnapshot(w));
        } else {
          const grp = w.controlGroups[num];
          if (grp && grp.length > 0) {
            const now = performance.now();
            const isDoubleTap =
              lastGroupTapRef.current.num === num && now - lastGroupTapRef.current.time <= 350;
            lastGroupTapRef.current = {num, time: now};

            const aliveUnits = grp
              .map((id) => w.units.find((u) => u.id === id && !u.dying && !u.garrisonedInId && u.faction === getLocalFactionId(w)))
              .filter((u): u is UnitEntity => Boolean(u));
            if (aliveUnits.length > 0) {
              w.selectedUnitIds = aliveUnits.map((u) => u.id);
              setSelectedBuildings(w, []);
              setCommandMode(w, 'none');
              if (isDoubleTap) {
                let cx = 0;
                let cy = 0;
                for (const u of aliveUnits) {
                  cx += u.gx;
                  cy += u.gy;
                }
                jumpCameraToGrid(cx / aliveUnits.length, cy / aliveUnits.length);
              }
              gameAudio.playCrispClick();
              setHudSnap(makeHudSnapshot(w));
            } else {
              const aliveBlds = grp
                .map((id) => w.buildings.find((x) => x.id === id && x.faction === getLocalFactionId(w)))
                .filter((b): b is BuildingEntity => Boolean(b));
              if (aliveBlds.length > 0) {
                setSelectedBuildings(
                  w,
                  aliveBlds.map((b) => b.id),
                );
                w.selectedUnitIds = [];
                setCommandMode(w, 'none');
                if (isDoubleTap) {
                  let cx = 0;
                  let cy = 0;
                  for (const b of aliveBlds) {
                    cx += b.tx + b.size * 0.5;
                    cy += b.ty + b.size * 0.5;
                  }
                  jumpCameraToGrid(cx / aliveBlds.length, cy / aliveBlds.length);
                }
                gameAudio.playCrispClick();
                setHudSnap(makeHudSnapshot(w));
              }
            }
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.code === 'Space') {
        if (spaceHeldRef.current) {
          const didDrag = spaceDraggedRef.current;
          spaceHeldRef.current = false;
          spaceDraggedRef.current = false;
          if (!didDrag && gameStateRef.current.status === 'PLAYING' && !isGameMenuOpenRef.current && !isCheatConsoleOpenRef.current) {
            centerOnSelection();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    jumpToKeepHall,
    handleSelectSovereign,
    cycleIdleSettler,
    cycleIdleMilitary,
    centerOnSelection,
    jumpCameraToGrid,
  ]);

  // --- CANVAS COORDINATE HELPER (1:1 live battlefield dimensions) ---
  const getCanvasPoint = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return {x: 0, y: 0};
    const rect = canvas.getBoundingClientRect();
    const viewW = Math.max(1, canvasSizeRef.current.w);
    const viewH = Math.max(1, canvasSizeRef.current.h);
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * viewW,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * viewH,
    };
  }, []);

  // --- TAP / CLICK SELECTION & SMART CONTEXT LOGIC ---
  const handleSelectTap = useCallback(
    (sx: number, sy: number, isDoubleTap: boolean, isTouch: boolean, shiftKey = false) => {
      const w = worldRef.current;
      if (!w) return;
      const viewW = Math.max(1, canvasSizeRef.current.w);
      const viewH = Math.max(1, canvasSizeRef.current.h);
      const {gx, gy} = screenToGrid(w, sx, sy, viewW, viewH);

      // Active Map Flare Mode ([FLARE] / F hotkey) works even with zero units selected!
      if (w.commandMode === 'flare') {
        sendOrRunCmd(
          {kind: 'flare', gx, gy},
          () => dropMapFlare(w, getLocalFactionId(w), gx, gy),
          {gx, gy, kind: 'move'},
        );
        setCommandMode(w, 'none');
        setHudSnap(makeHudSnapshot(w));
        return;
      }

      // Active Tactical Command Targeting Modes (Attack-Move [A], Patrol [Z], Garrison [G])
      if (w.commandMode !== 'none' && w.selectedUnitIds.length > 0) {
        if (w.commandMode === 'attackMove') {
          sendOrRunCmd(
            {kind: 'attackMove', unitIds: [...w.selectedUnitIds], gx, gy, append: shiftKey},
            () => issueAttackMoveCommand(w, w.selectedUnitIds, gx, gy, getLocalFactionId(w), shiftKey),
            {gx, gy, kind: 'attack'},
          );
        } else if (w.commandMode === 'patrol') {
          sendOrRunCmd(
            {kind: 'patrol', unitIds: [...w.selectedUnitIds], gx, gy, append: shiftKey},
            () => issuePatrolCommand(w, w.selectedUnitIds, gx, gy, getLocalFactionId(w), shiftKey),
            {gx, gy, kind: 'move'},
          );
        } else if (w.commandMode === 'garrison') {
          sendOrRunCmd(
            {kind: 'garrison', unitIds: [...w.selectedUnitIds], gx, gy, append: shiftKey},
            () => issueGarrisonCommand(w, w.selectedUnitIds, gx, gy, shiftKey),
            {gx, gy, kind: 'gather'},
          );
        }
        if (!shiftKey || w.commandMode === 'garrison') {
          setCommandMode(w, 'none');
        }
        setHudSnap(makeHudSnapshot(w));
        return;
      }

      // Placement confirmation (Settlers build land/shore structures; Fishing Skiffs build Fish Weirs on water)
      // Holding Ctrl OR Shift (or Mobile Multi-Build ON) keeps placement active and chains Settlers sequentially!
      if (w.placement) {
        const bType = w.placement.buildingType;
        const keepMulti = shiftKey || (effectiveMobileUiRef.current && mobileMultiBuildRef.current);
        const tx = Math.floor(gx - BUILDING_DEFS[bType].size * 0.5);
        const ty = Math.floor(gy - BUILDING_DEFS[bType].size * 0.5);
        const valid = canPlaceBuilding(w, bType, tx, ty);
        if (valid) {
          const builderKind: UnitTypeId = bType === 'fishWeir' ? 'fishingSkiff' : 'settler';
          const builders = w.selectedUnitIds.filter((id) =>
            w.units.some((u) => u.id === id && u.type === builderKind && !u.dying),
          );
          const fallbackBuilders =
            builders.length > 0
              ? builders
              : w.units
                  .filter((u) => u.faction === getLocalFactionId(w) && u.type === builderKind && !u.dying)
                  .slice(0, 1)
                  .map((u) => u.id);
          let placed = true;
          sendOrRunCmd(
            {kind: 'build', bType, tx, ty, builderIds: fallbackBuilders, append: keepMulti},
            () => {
              placed = Boolean(
                startBuildOrder(w, getLocalFactionId(w), bType, tx, ty, fallbackBuilders, keepMulti),
              );
            },
            {gx: tx + BUILDING_DEFS[bType].size * 0.5, gy: ty + BUILDING_DEFS[bType].size * 0.5, kind: 'gather'},
          );
          if (!keepMulti || !placed) {
            w.placement = null;
          } else {
            // Check if player still has enough resources for another building of this type!
            const pf = w.factions[getLocalFactionId(w)];
            const nextCost = getEffectiveBuildingCost(w, getLocalFactionId(w), bType);
            if (!isInfiniteResources(w) && pf && !canAfford(pf, nextCost)) {
              w.placement = null;
              addBanner(w, getMissingResourceMessage(pf, nextCost), '#EF4444');
            } else {
              w.placement = {
                buildingType: bType,
                tx,
                ty,
                valid: canPlaceBuilding(w, bType, tx, ty),
              };
            }
          }
          setHudSnap(makeHudSnapshot(w));
        } else {
          gameAudio.playErrorBuzz();
        }
        return;
      }

      // Check own friendly unit hit (synced to tight-cropped sprite heights for cavalry, elephants, siege & infantry!)
      let hitFriendlyUnit: UnitEntity | null = null;
      let bestScore = Infinity;
      for (const u of w.units) {
        if (u.faction === getLocalFactionId(w) && !u.dying && !u.garrisonedInId) {
          const sc = gridToScreen(w, u.gx, u.gy, viewW, viewH);
          const uSpec = resolveUnitVisualSpec(w, u);
          const bodyMidY = sc.sy - uSpec.targetVisibleH * 0.45 * w.camera.zoom;
          const dGround = Math.hypot(sc.sx - sx, sc.sy - sy);
          const dBody = Math.hypot(sc.sx - sx, bodyMidY - sy);
          const pxDist = Math.min(dGround, dBody);
          const maxHit =
            (isTouch ? 34 : 22) +
            Math.max(0, (uSpec.targetVisibleH - 40) * 0.28 * w.camera.zoom);
          if (pxDist < maxHit && pxDist < bestScore) {
            bestScore = pxDist;
            hitFriendlyUnit = u;
          }
        }
      }

      if (hitFriendlyUnit) {
        if (
          isTouch &&
          w.selectedUnitIds.length > 0 &&
          !w.selectedUnitIds.includes(hitFriendlyUnit.id)
        ) {
          const selLore = w.selectedUnitIds.some((id) =>
            w.units.some((u) => u.id === id && u.type === 'lorekeeper'),
          );
          const selLand = w.selectedUnitIds.some((id) =>
            w.units.some((u) => u.id === id && UNIT_DEFS[u.type].domain === 'land'),
          );
          if (
            (selLore && hitFriendlyUnit.hp < hitFriendlyUnit.maxHp) ||
            (hitFriendlyUnit.type === 'transportBarge' && selLand)
          ) {
            sendOrRunCmd(
              {kind: 'smart', unitIds: [...w.selectedUnitIds], gx: hitFriendlyUnit.gx, gy: hitFriendlyUnit.gy, append: false, isTouch: true},
              () => issueSmartCommand(w, w.selectedUnitIds, hitFriendlyUnit.gx, hitFriendlyUnit.gy, getLocalFactionId(w), false, true),
              {gx: hitFriendlyUnit.gx, gy: hitFriendlyUnit.gy, kind: 'gather'},
            );
            setHudSnap(makeHudSnapshot(w));
            return;
          }
        }

        if (isDoubleTap) {
          const sameType = w.units.filter((u) => {
            if (u.faction !== getLocalFactionId(w) || u.dying || u.garrisonedInId || u.type !== hitFriendlyUnit!.type) {
              return false;
            }
            const pt = gridToScreen(w, u.gx, u.gy, viewW, viewH);
            return pt.sx >= 0 && pt.sx <= viewW && pt.sy >= 0 && pt.sy <= viewH;
          });
          w.selectedUnitIds = sameType.map((u) => u.id);
        } else {
          w.selectedUnitIds = [hitFriendlyUnit.id];
        }
        setSelectedBuildings(w, []);
        gameAudio.playCrispClick();
        setHudSnap(makeHudSnapshot(w));
        return;
      }

      // Helper: match building footprint OR scaled monument/fortress visual facade (front-to-back)
      const findBuildingHit = (
        pred: (b: BuildingEntity) => boolean,
      ): BuildingEntity | null => {
        let picked: BuildingEntity | null = null;
        let bestDepth = -Infinity;
        const pad = isTouch ? 0.45 : 0.3;
        for (const b of w.buildings) {
          if (!pred(b)) continue;
          const inFootprint =
            gx >= b.tx - pad &&
            gx <= b.tx + b.size + pad &&
            gy >= b.ty - pad &&
            gy <= b.ty + b.size + pad;
          let inSprite = false;
          if (!inFootprint && b.type !== 'cropland') {
            const bcx = b.tx + b.size * 0.5;
            const bcy = b.ty + b.size * 0.5;
            const sc = gridToScreen(w, bcx, bcy, viewW, viewH);
            const zoom = w.camera.zoom;
            const owner = getFaction(w, b.faction);
            const bEra = owner ? owner.era : b.eraVisual;
            const bMetrics = getBuildingDrawMetrics(
              b.type,
              b.size,
              getFactionArchSet(w, b.faction),
              bEra,
            );
            if (bMetrics) {
              const drawW = bMetrics.drawW * zoom;
              const drawH = bMetrics.drawH * zoom;
              const yAnchor = bMetrics.yAnchor;
              const hitHalfW = drawW * 0.42 + (isTouch ? 8 : 0);
              const topY = sc.sy - drawH * (yAnchor - 0.04);
              const botY = sc.sy + drawH * (1 - yAnchor);
              inSprite =
                sx >= sc.sx - hitHalfW &&
                sx <= sc.sx + hitHalfW &&
                sy >= topY &&
                sy <= botY;
            } else {
              const halfW = (b.size >= 2 ? 38 : 22) * zoom + (isTouch ? 8 : 0);
              const topY = sc.sy - (b.type === 'fortressGate' || b.type === 'lookoutPost' ? 76 : 48) * zoom;
              inSprite =
                sx >= sc.sx - halfW &&
                sx <= sc.sx + halfW &&
                sy >= topY &&
                sy <= sc.sy + 14 * zoom;
            }
          }
          if (inFootprint || inSprite) {
            const depth = b.tx + b.ty + b.size;
            if (depth > bestDepth) {
              bestDepth = depth;
              picked = b;
            }
          }
        }
        return picked;
      };

      // Check own friendly building hit
      const hitFriendlyBld = findBuildingHit((b) => b.faction === getLocalFactionId(w));
      if (hitFriendlyBld) {
        if (isTouch && w.selectedUnitIds.length > 0) {
          const hasSelSettler = w.selectedUnitIds.some((id) =>
            w.units.some((u) => u.id === id && u.type === 'settler'),
          );
          const hasSelSovereign = w.selectedUnitIds.some((id) =>
            w.units.some((u) => u.id === id && u.type === 'highSovereign'),
          );
          const hasSelSkiff = w.selectedUnitIds.some((id) =>
            w.units.some((u) => u.id === id && u.type === 'fishingSkiff'),
          );
          const hasSelBrig = w.selectedUnitIds.some((id) =>
            w.units.some((u) => u.id === id && u.type === 'merchantBrig'),
          );
          const hasSelWagon = w.selectedUnitIds.some((id) =>
            w.units.some((u) => u.id === id && u.type === 'merchantWagon'),
          );
          const hasSelCrownLorekeeper = w.selectedUnitIds.some((id) =>
            w.units.some((u) => u.id === id && u.type === 'lorekeeper' && Boolean(u.carryingCrownstoneId)),
          );
          if (
            (hasSelSettler &&
              (!hitFriendlyBld.built ||
                hitFriendlyBld.type === 'cropland' ||
                hitFriendlyBld.hp < hitFriendlyBld.maxHp)) ||
            (hasSelSovereign &&
              hitFriendlyBld.built &&
              (BUILDING_DEFS[hitFriendlyBld.type].garrisonCap ?? 0) > 0) ||
            (hasSelSkiff &&
              (hitFriendlyBld.type === 'fishWeir' ||
                hitFriendlyBld.type === 'timberWharf')) ||
            (hasSelBrig && hitFriendlyBld.type === 'timberWharf') ||
            (hasSelWagon && hitFriendlyBld.type === 'tradePost') ||
            (hasSelCrownLorekeeper && hitFriendlyBld.type === 'lorehall')
          ) {
            sendOrRunCmd(
              {kind: 'smart', unitIds: [...w.selectedUnitIds], gx, gy, append: false, isTouch: true},
              () => issueSmartCommand(w, w.selectedUnitIds, gx, gy, getLocalFactionId(w), false, true),
              {gx, gy, kind: 'gather'},
            );
            setHudSnap(makeHudSnapshot(w));
            return;
          }
        }

        if (isDoubleTap && hitFriendlyBld.built) {
          const sameVisible = w.buildings.filter((b) => {
            if (b.faction !== getLocalFactionId(w) || !b.built || b.type !== hitFriendlyBld.type) {
              return false;
            }
            const pt = gridToScreen(
              w,
              b.tx + b.size * 0.5,
              b.ty + b.size * 0.5,
              viewW,
              viewH,
            );
            return pt.sx >= -60 && pt.sx <= viewW + 60 && pt.sy >= -60 && pt.sy <= viewH + 60;
          });
          setSelectedBuildings(
            w,
            sameVisible.length > 0 ? sameVisible.map((b) => b.id) : [hitFriendlyBld.id],
          );
        } else if (shiftKey && hitFriendlyBld.built) {
          const curSameType = w.selectedBuildingIds.filter((id) => {
            const existing = w.buildings.find((b) => b.id === id);
            return existing && existing.type === hitFriendlyBld.type && existing.built;
          });
          if (curSameType.includes(hitFriendlyBld.id)) {
            const next = curSameType.filter((id) => id !== hitFriendlyBld.id);
            setSelectedBuildings(w, next.length > 0 ? next : [hitFriendlyBld.id]);
          } else {
            setSelectedBuildings(w, [...curSameType, hitFriendlyBld.id]);
          }
        } else {
          setSelectedBuildings(w, [hitFriendlyBld.id]);
        }
        w.selectedUnitIds = [];
        gameAudio.playCrispClick();
        setHudSnap(makeHudSnapshot(w));
        return;
      }

      // On touch: if units are selected and tapping empty ground, resource, wildlife, ally Trade Post/Wharf, or enemy -> smart command!
      if (isTouch && w.selectedUnitIds.length > 0) {
        sendOrRunCmd(
          {kind: 'smart', unitIds: [...w.selectedUnitIds], gx, gy, append: false, isTouch: true},
          () => issueSmartCommand(w, w.selectedUnitIds, gx, gy, getLocalFactionId(w), false, true),
          {gx, gy, kind: 'move'},
        );
        setHudSnap(makeHudSnapshot(w));
        return;
      }

      // Inspect allied/hostile unit or building, or clear selection (also cleanly dismisses Portrait drawer!)
      const hitOtherUnit = w.units.find((u) => {
        if (
          u.faction === getLocalFactionId(w) ||
          u.dying ||
          u.garrisonedInId ||
          !(isAllied(w, u.faction, getLocalFactionId(w)) || isHostile(w, u.faction, getLocalFactionId(w)))
        ) {
          return false;
        }
        const sc = gridToScreen(w, u.gx, u.gy, viewW, viewH);
        const uSpec = resolveUnitVisualSpec(w, u);
        const bodyMidY = sc.sy - uSpec.targetVisibleH * 0.45 * w.camera.zoom;
        const maxHit =
          (isTouch ? 34 : 22) +
          Math.max(0, (uSpec.targetVisibleH - 40) * 0.28 * w.camera.zoom);
        return Math.min(Math.hypot(sc.sx - sx, sc.sy - sy), Math.hypot(sc.sx - sx, bodyMidY - sy)) <= maxHit;
      });
      if (hitOtherUnit) {
        w.selectedUnitIds = [hitOtherUnit.id];
        setSelectedBuildings(w, []);
        setHudSnap(makeHudSnapshot(w));
        return;
      }
      const hitOtherBld = findBuildingHit(
        (b) => b.faction !== getLocalFactionId(w) || b.faction === NEUTRAL_FACTION,
      );
      if (hitOtherBld) {
        setSelectedBuildings(w, [hitOtherBld.id]);
        w.selectedUnitIds = [];
        setHudSnap(makeHudSnapshot(w));
        return;
      }

      w.selectedUnitIds = [];
      setSelectedBuildings(w, []);
      setHudSnap(makeHudSnapshot(w));
    },
    [],
  );

  // --- CANVAS POINTER HANDLERS (MOUSE + MULTI-TOUCH PINCH/PAN/SELECT) ---
  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current.status !== 'PLAYING' || isGameMenuOpenRef.current) return;
    const w = worldRef.current;
    if (!w) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    activePointersRef.current.set(e.pointerId, {x: pt.x, y: pt.y, type: e.pointerType});

    // Two-finger midpoint-anchored pinch zoom start
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const viewW = Math.max(1, canvasSizeRef.current.w);
      const viewH = Math.max(1, canvasSizeRef.current.h);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const startDist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      pinchRef.current = {
        startDist,
        startZoom: w.camera.zoom,
        worldAnchorX: (midX - viewW * 0.5) / w.camera.zoom + w.camera.x,
        worldAnchorY: (midY - viewH * 0.5) / w.camera.zoom + w.camera.y,
      };
      dragStateRef.current = null;
      selectionBoxRef.current = null;
      return;
    }

    const viewW = Math.max(1, canvasSizeRef.current.w);
    const viewH = Math.max(1, canvasSizeRef.current.h);

    // Alt + Left-Click drops an instant Map Flare on the isometric canvas!
    if (e.button === 0 && e.altKey) {
      e.preventDefault();
      const {gx, gy} = screenToGrid(w, pt.x, pt.y, viewW, viewH);
      sendOrRunCmd(
        {kind: 'flare', gx, gy},
        () => dropMapFlare(w, getLocalFactionId(w), gx, gy),
        {gx, gy, kind: 'move'},
      );
      if (w.commandMode === 'flare') setCommandMode(w, 'none');
      setHudSnap(makeHudSnapshot(w));
      return;
    }

    // Right-click smart command / Shift+Right-Click waypoint queue / cancel placement or command mode / set rally point
    if (e.button === 2) {
      e.preventDefault();
      const {gx, gy} = screenToGrid(w, pt.x, pt.y, viewW, viewH);
      if (w.placement) {
        w.placement = null;
        // Shift + Right-Click right after placing a building (e.g., Sawmill -> tree) queues the order cleanly!
        if (e.shiftKey && w.selectedUnitIds.length > 0) {
          sendOrRunCmd(
            {kind: 'smart', unitIds: [...w.selectedUnitIds], gx, gy, append: true},
            () => issueSmartCommand(w, w.selectedUnitIds, gx, gy, getLocalFactionId(w), true),
            {gx, gy, kind: 'move'},
          );
        }
        setHudSnap(makeHudSnapshot(w));
        return;
      }
      if (w.commandMode !== 'none') {
        setCommandMode(w, 'none');
        setHudSnap(makeHudSnapshot(w));
        return;
      }
      if (w.selectedUnitIds.length > 0) {
        sendOrRunCmd(
          {kind: 'smart', unitIds: [...w.selectedUnitIds], gx, gy, append: e.shiftKey},
          () => issueSmartCommand(w, w.selectedUnitIds, gx, gy, getLocalFactionId(w), e.shiftKey),
          {gx, gy, kind: 'move'},
        );
        setHudSnap(makeHudSnapshot(w));
      } else if (w.selectedBuildingIds.length > 0) {
        let updatedRally = false;
        const rallyIds: string[] = [];
        for (const bid of w.selectedBuildingIds) {
          const b = w.buildings.find((x) => x.id === bid && x.faction === getLocalFactionId(w));
          if (b && BUILDING_DEFS[b.type].trains) {
            if (!lockstepActive()) {
              b.rallyGx = Math.max(1, Math.min(w.mapWidth - 2, gx));
              b.rallyGy = Math.max(1, Math.min(w.mapHeight - 2, gy));
            }
            rallyIds.push(b.id);
            updatedRally = true;
          }
        }
        if (updatedRally) {
          if (mpRoleRef.current === 'client' || lockstepActive()) {
            mpManagerRef.current?.sendCommand({kind: 'setRally', buildingIds: rallyIds, gx, gy});
          }
          spawnCommandMarker(w, gx, gy, 'move');
          gameAudio.playConfirmSelect();
        }
      }
      return;
    }

    if (e.button === 1) {
      e.preventDefault();
    }
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    const useMobileDrag = isTouch || effectiveMobileUiRef.current;
    const isSpaceLeftPan = e.button === 0 && !isTouch && spaceHeldRef.current;

    // Click-and-Drag Line Placement for Timber Fence & Fortress Wall!
    const isWallPlacement =
      e.button === 0 &&
      !isSpaceLeftPan &&
      w.placement !== null &&
      (w.placement.buildingType === 'timberFence' ||
        w.placement.buildingType === 'fortressWall');

    if (isWallPlacement && w.placement) {
      const {gx, gy} = screenToGrid(w, pt.x, pt.y, viewW, viewH);
      const startTx = Math.floor(gx - 0.5);
      const startTy = Math.floor(gy - 0.5);
      w.placement = {
        buildingType: w.placement.buildingType,
        tx: startTx,
        ty: startTy,
        valid: canPlaceBuilding(w, w.placement.buildingType, startTx, startTy),
        dragStartTx: startTx,
        dragStartTy: startTy,
        lineTiles: computeWallLineTiles(
          w,
          w.placement.buildingType,
          startTx,
          startTy,
          startTx,
          startTy,
        ),
      };
    }

    const mode: 'box' | 'pan' | 'wallLine' =
      e.button === 1 || isSpaceLeftPan
        ? 'pan'
        : isWallPlacement
          ? 'wallLine'
          : useMobileDrag
            ? touchDragModeRef.current === 'select'
              ? 'box'
              : 'pan'
            : 'box';

    dragStateRef.current = {
      pointerId: e.pointerId,
      button: e.button,
      pointerType: e.pointerType,
      startX: pt.x,
      startY: pt.y,
      lastX: pt.x,
      lastY: pt.y,
      moved: false,
      mode,
    };
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const w = worldRef.current;
    if (!w) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const viewW = Math.max(1, canvasSizeRef.current.w);
    const viewH = Math.max(1, canvasSizeRef.current.h);

    // Optional Desktop Edge-Pan (OFF by default; strictly restricted to thin inner playable canvas strip!)
    if (
      edgePanEnabledRef.current &&
      e.pointerType === 'mouse' &&
      e.target === canvasRef.current &&
      !isGameMenuOpenRef.current &&
      !isHowToPlayOpenRef.current &&
      !isCheatConsoleOpenRef.current &&
      pt.x >= 0 &&
      pt.x <= viewW &&
      pt.y >= 0 &&
      pt.y <= viewH
    ) {
      const margin = 20;
      edgePanRef.current = {
        x: pt.x < margin ? -1 : pt.x > viewW - margin ? 1 : 0,
        y: pt.y < margin ? -1 : pt.y > viewH - margin ? 1 : 0,
      };
    } else {
      edgePanRef.current = {x: 0, y: 0};
    }

    // Update placement ghost footprint (or live isometric wall drag-line preview!)
    if (w.placement) {
      const {gx, gy} = screenToGrid(w, pt.x, pt.y, viewW, viewH);
      const sz = BUILDING_DEFS[w.placement.buildingType].size;
      const tx = Math.floor(gx - sz * 0.5);
      const ty = Math.floor(gy - sz * 0.5);
      if (
        dragStateRef.current?.mode === 'wallLine' &&
        w.placement.dragStartTx !== undefined &&
        w.placement.dragStartTy !== undefined
      ) {
        w.placement = {
          ...w.placement,
          tx,
          ty,
          valid: canPlaceBuilding(w, w.placement.buildingType, tx, ty),
          lineTiles: computeWallLineTiles(
            w,
            w.placement.buildingType,
            w.placement.dragStartTx,
            w.placement.dragStartTy,
            tx,
            ty,
          ),
        };
      } else {
        w.placement = {
          buildingType: w.placement.buildingType,
          tx,
          ty,
          valid: canPlaceBuilding(w, w.placement.buildingType, tx, ty),
        };
      }
    }

    // Throttled desktop hover inspection tooltip (displays YOU / ALLY / ENEMY badge + House + HP!)
    if (
      e.pointerType === 'mouse' &&
      !dragStateRef.current &&
      !w.placement &&
      gameStateRef.current.status === 'PLAYING' &&
      !isGameMenuOpenRef.current
    ) {
      const now = performance.now();
      if (now - lastHoverSampleRef.current >= 65) {
        lastHoverSampleRef.current = now;
        const {gx, gy} = screenToGrid(w, pt.x, pt.y, viewW, viewH);
        let found: {
          x: number;
          y: number;
          name: string;
          faction: number;
          hp: number;
          maxHp: number;
        } | null = null;
        let bestD = 1.05;
        for (const u of w.units) {
          if (u.dying || u.garrisonedInId) continue;
          if (isHostile(w, u.faction, getLocalFactionId(w)) && !isTileVisibleToPlayer(w, u.gx, u.gy)) continue;
          const d = Math.hypot(u.gx - gx, u.gy - gy);
          if (d < bestD) {
            bestD = d;
            found = {
              x: pt.x,
              y: pt.y,
              name: getEffectiveUnitStats(w, u.faction, u.type).name,
              faction: u.faction,
              hp: Math.ceil(u.hp),
              maxHp: u.maxHp,
            };
          }
        }
        if (!found) {
          for (const b of w.buildings) {
            if (b.type === 'cropland') continue;
            const cx = b.tx + b.size * 0.5;
            const cy = b.ty + b.size * 0.5;
            if (isHostile(w, b.faction, getLocalFactionId(w)) && !isTileVisibleToPlayer(w, cx, cy)) continue;
            if (gx >= b.tx - 0.25 && gx <= b.tx + b.size + 0.25 && gy >= b.ty - 0.25 && gy <= b.ty + b.size + 0.25) {
              found = {
                x: pt.x,
                y: pt.y,
                name: BUILDING_DEFS[b.type].name,
                faction: b.faction,
                hp: Math.ceil(b.hp),
                maxHp: b.maxHp,
              };
              break;
            }
          }
        }
        setHoverInfo(found);
      }
    } else if (hoverInfo !== null && (dragStateRef.current || w.placement)) {
      setHoverInfo(null);
    }

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, {x: pt.x, y: pt.y, type: e.pointerType});
    }

    // Midpoint-Anchored 2-Finger Pinch-to-Zoom (locks terrain tile directly beneath the two fingers!)
    if (activePointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const scale = dist / pinchRef.current.startDist;
      const newZoom = Math.max(
        getDynamicMinZoom(w.mapWidth, w.mapHeight),
        Math.min(getConfig('cameraZoomMax'), pinchRef.current.startZoom * scale),
      );
      w.camera.zoom = newZoom;
      w.camera.x = pinchRef.current.worldAnchorX - (midX - viewW * 0.5) / newZoom;
      w.camera.y = pinchRef.current.worldAnchorY - (midY - viewH * 0.5) / newZoom;
      clampCamera(w);
      return;
    }

    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = pt.x - drag.lastX;
    const dy = pt.y - drag.lastY;
    const totalMove = Math.hypot(pt.x - drag.startX, pt.y - drag.startY);
    if (totalMove > 10) drag.moved = true;

    if (drag.moved) {
      if (drag.mode === 'pan') {
        if (spaceHeldRef.current) spaceDraggedRef.current = true;
        w.camera.x -= dx / w.camera.zoom;
        w.camera.y -= dy / w.camera.zoom;
        clampCamera(w);
      } else if (drag.mode === 'box' && !w.placement) {
        selectionBoxRef.current = {
          x0: drag.startX,
          y0: drag.startY,
          x1: pt.x,
          y1: pt.y,
        };
      }
    }
    drag.lastX = pt.x;
    drag.lastY = pt.y;
  };

  const onCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;

    const pt = getCanvasPoint(e.clientX, e.clientY);
    const viewW = Math.max(1, canvasSizeRef.current.w);
    const viewH = Math.max(1, canvasSizeRef.current.h);
    const w = worldRef.current;
    if (!w) return;

    // Stamp entire dragged Wall / Fence line on pointer release!
    if (drag.mode === 'wallLine' && w.placement) {
      const bType = w.placement.buildingType;
      const keepMulti =
        e.ctrlKey ||
        e.shiftKey ||
        e.metaKey ||
        (effectiveMobileUiRef.current && mobileMultiBuildRef.current);
      const {gx, gy} = screenToGrid(w, pt.x, pt.y, viewW, viewH);
      const endTx = Math.floor(gx - 0.5);
      const endTy = Math.floor(gy - 0.5);
      const tiles =
        w.placement.lineTiles && w.placement.lineTiles.length > 0
          ? w.placement.lineTiles
          : computeWallLineTiles(
              w,
              bType,
              w.placement.dragStartTx ?? endTx,
              w.placement.dragStartTy ?? endTy,
              endTx,
              endTy,
            );
      const builders = w.selectedUnitIds.filter((id) =>
        w.units.some((u) => u.id === id && u.type === 'settler' && !u.dying),
      );
      const fallbackBuilders =
        builders.length > 0
          ? builders
          : w.units
              .filter((u) => u.faction === getLocalFactionId(w) && u.type === 'settler' && !u.dying)
              .slice(0, 1)
              .map((u) => u.id);
      let res = {placed: 1, outOfResources: false};
      sendOrRunCmd(
        {kind: 'wallLine', bType, tiles, builderIds: fallbackBuilders, append: keepMulti},
        () => {
          res = placeWallLineOrder(
            w,
            getLocalFactionId(w),
            bType,
            tiles,
            fallbackBuilders,
            keepMulti,
          );
        },
        {gx: endTx + 0.5, gy: endTy + 0.5, kind: 'gather'},
      );
      const pf = w.factions[getLocalFactionId(w)];
      const nextCost = getEffectiveBuildingCost(w, getLocalFactionId(w), bType);
      const canStillAfford =
        isInfiniteResources(w) || (pf ? canAfford(pf, nextCost) : false);
      if (keepMulti && !res.outOfResources && canStillAfford) {
        w.placement = {
          buildingType: bType,
          tx: endTx,
          ty: endTy,
          valid: canPlaceBuilding(w, bType, endTx, endTy),
        };
      } else {
        w.placement = null;
        if (keepMulti && !res.outOfResources && !canStillAfford && pf) {
          addBanner(w, getMissingResourceMessage(pf, nextCost), '#EF4444');
        }
      }
      setHudSnap(makeHudSnapshot(w));
      return;
    }

    if (drag.moved && drag.mode === 'box' && selectionBoxRef.current) {
      const box = selectionBoxRef.current;
      const minX = Math.min(box.x0, box.x1);
      const maxX = Math.max(box.x0, box.x1);
      const minY = Math.min(box.y0, box.y1);
      const maxY = Math.max(box.y0, box.y1);
      const picked = w.units.filter((u) => {
        if (u.faction !== getLocalFactionId(w) || u.dying || u.garrisonedInId) return false;
        const sc = gridToScreen(w, u.gx, u.gy, viewW, viewH);
        return sc.sx >= minX && sc.sx <= maxX && sc.sy >= minY && sc.sy <= maxY;
      });
      if (picked.length > 0) {
        // Priority drag-box: strictly prioritizes military units over Settlers & civilians whenever both are inside!
        const mil = picked.filter(
          (u) =>
            u.type !== 'settler' &&
            u.type !== 'highSovereign' &&
            !UNIT_DEFS[u.type].isNavalCivilian &&
            !UNIT_DEFS[u.type].isLandCivilian,
        );
        w.selectedUnitIds = (mil.length > 0 ? mil : picked).map((u) => u.id);
        setSelectedBuildings(w, []);
        setCommandMode(w, 'none');
        gameAudio.playCrispClick();
      } else {
        const pickedBlds = w.buildings.filter((b) => {
          if (b.faction !== getLocalFactionId(w) || !b.built) return false;
          const sc = gridToScreen(
            w,
            b.tx + b.size * 0.5,
            b.ty + b.size * 0.5,
            viewW,
            viewH,
          );
          return sc.sx >= minX && sc.sx <= maxX && sc.sy >= minY && sc.sy <= maxY;
        });
        if (pickedBlds.length > 0) {
          const prodBlds = pickedBlds.filter((b) => Boolean(BUILDING_DEFS[b.type].trains));
          const pool = prodBlds.length > 0 ? prodBlds : pickedBlds;
          const primaryType = pool[0].type;
          const matched = pool.filter((b) => b.type === primaryType);
          setSelectedBuildings(
            w,
            matched.map((b) => b.id),
          );
          w.selectedUnitIds = [];
          gameAudio.playCrispClick();
        }
      }
      selectionBoxRef.current = null;
      setHudSnap(makeHudSnapshot(w));
      return;
    }

    selectionBoxRef.current = null;
    if (!drag.moved || (w.placement && drag.mode === 'box')) {
      const now = performance.now();
      const isDouble =
        !w.placement &&
        now - lastTapRef.current.time < 340 &&
        Math.hypot(pt.x - lastTapRef.current.x, pt.y - lastTapRef.current.y) < 28;
      lastTapRef.current = {time: now, x: pt.x, y: pt.y};
      handleSelectTap(
        pt.x,
        pt.y,
        isDouble,
        drag.pointerType !== 'mouse' || effectiveMobileUiRef.current,
        e.shiftKey || e.ctrlKey || e.metaKey,
      );
    }
  };

  const onCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const w = worldRef.current;
    if (!w) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const viewW = Math.max(1, canvasSizeRef.current.w);
    const viewH = Math.max(1, canvasSizeRef.current.h);
    const oldZoom = w.camera.zoom;
    const wxBefore = (pt.x - viewW * 0.5) / oldZoom + w.camera.x;
    const wyBefore = (pt.y - viewH * 0.5) / oldZoom + w.camera.y;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const newZoom = Math.max(
      getDynamicMinZoom(w.mapWidth, w.mapHeight),
      Math.min(getConfig('cameraZoomMax'), oldZoom * factor),
    );
    w.camera.zoom = newZoom;
    w.camera.x = wxBefore - (pt.x - viewW * 0.5) / newZoom;
    w.camera.y = wyBefore - (pt.y - viewH * 0.5) / newZoom;
    clampCamera(w);
  };

  const onMinimapPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = minimapRef.current;
    const w = worldRef.current;
    if (!canvas || !w) return;
    const mw = w.mapWidth;
    const mh = w.mapHeight;
    const span = Math.max(1, mw + mh);
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.5;
    const scaleX = (canvas.width * 0.92) / span;
    const scaleY = (canvas.height * 0.92) / span;
    const diff = (mx - cx) / scaleX + (mw - mh) * 0.5;
    const sum = (my - cy) / scaleY + span * 0.5;
    const gx = Math.max(1, Math.min(mw - 2, (sum + diff) * 0.5));
    const gy = Math.max(1, Math.min(mh - 2, (sum - diff) * 0.5));
    if ((e.type === 'pointerdown' && e.altKey) || w.commandMode === 'flare') {
      if (e.type === 'pointerdown') {
        sendOrRunCmd(
          {kind: 'flare', gx, gy},
          () => dropMapFlare(w, getLocalFactionId(w), gx, gy),
          {gx, gy, kind: 'move'},
        );
        if (w.commandMode === 'flare') setCommandMode(w, 'none');
        setHudSnap(makeHudSnapshot(w));
      }
      return;
    }
    lastMinimapRenderRef.current = 0;
    jumpCameraToGrid(gx, gy);
  };

  // --- SIMULATION UPDATE & DRAW ---
  const update = (dt: number) => {
    if (gameStateRef.current.status !== 'PLAYING') return;
    if (isGameMenuOpenRef.current || isHowToPlayOpenRef.current) {
      // a shared match does not stop for one player's menu
      if (lockstepActive()) {
        chainMgrRef.current?.frame(dt);
        chainMgrRef.current?.pulse();
      }
      return;
    }

    const w = worldRef.current;
    if (!w) return;
    const input = inputRef.current;

    // Camera Panning (WASD / Arrow Keys / Screen-Edge Pan with smooth inertia)
    const panSpeed = (getConfig('cameraPanSpeed') as number) / w.camera.zoom;
    const typingInConsole = isCheatConsoleOpenRef.current || isMpChatOpenRef.current;
    const suppressLeftForAttackMove = w.commandMode === 'attackMove';
    const kbX = typingInConsole
      ? 0
      : (input.actions.right ? 1 : 0) - (input.actions.left && !suppressLeftForAttackMove ? 1 : 0);
    const kbY = typingInConsole
      ? 0
      : (input.actions.down ? 1 : 0) - (input.actions.up ? 1 : 0);
    const edgeX = edgePanEnabledRef.current ? edgePanRef.current.x : 0;
    const edgeY = edgePanEnabledRef.current ? edgePanRef.current.y : 0;
    const dirX = kbX !== 0 ? kbX : edgeX;
    const dirY = kbY !== 0 ? kbY : edgeY;
    const smoothRate =
      dirX === 0 && dirY === 0
        ? (getConfig('steerReturnRate') as number)
        : (getConfig('steerRate') as number);
    const blend = 1 - Math.exp(-smoothRate * dt);
    w.camera.vx += (dirX * panSpeed - w.camera.vx) * blend;
    w.camera.vy += (dirY * panSpeed - w.camera.vy) * blend;
    if (Math.abs(w.camera.vx) > 0.5 || Math.abs(w.camera.vy) > 0.5) {
      w.camera.x += w.camera.vx * dt;
      w.camera.y += w.camera.vy * dt;
      clampCamera(w);
    }

    // Step simulation & sprite animations (frozen cleanly while live Pause || / F3 is active)
    if (lockstepActive()) {
      chainMgrRef.current?.frame(dt);
      chainMgrRef.current?.pulse();
      if (spritePackRef.current) {
        advanceSpriteAnimations(w, spritePackRef.current, dt * speedMultRef.current);
      }
    } else if (!isSimPausedRef.current) {
      if (mpRoleRef.current === 'client') {
        interpolateClientWorld(w, dt * speedMultRef.current);
      } else {
        updateWorld(w, dt, assistOnRef.current, speedMultRef.current);
      }
      if (spritePackRef.current) {
        advanceSpriteAnimations(w, spritePackRef.current, dt * speedMultRef.current);
      }
    }

    // Host broadcasts authoritative world state snapshots (~10 Hz) to all connected WebRTC peers
    // (Uses compact delta resource updates — zero 180KB periodic full-resource stalls!)
    if (mpRoleRef.current === 'host' && !lockstepRef.current) {
      mpSyncAccumRef.current += dt;
      if (mpSyncAccumRef.current >= 0.1) {
        mpSyncAccumRef.current = 0;
        mpSyncTickRef.current++;
        peerMgrRef.current?.broadcastWorldSnapshot(
          w,
          speedMultRef.current as GameSpeedPreset,
          isSimPausedRef.current,
          false,
        );
      }
    }

    // Check match completion -> transition directly to VICTORY or GAME_OVER
    if (w.outcome === 'victory') {
      const score = getFactionScore(w, getLocalFactionId(w)).total;
      setHudSnap(makeHudSnapshot(w));
      setGameState((prev) => ({
        ...prev,
        status: 'VICTORY',
        score,
        level: w.factions[getLocalFactionId(w)].era + 1,
      }));
      return;
    }
    if (w.outcome === 'defeat') {
      const score = getFactionScore(w, getLocalFactionId(w)).total;
      setHudSnap(makeHudSnapshot(w));
      setGameState((prev) => ({
        ...prev,
        status: 'GAME_OVER',
        score,
        level: w.factions[getLocalFactionId(w)].era + 1,
      }));
      return;
    }

    // Throttled HUD & SDK score sync (4 Hz — immediate updates still fire on user actions)
    hudSyncTimerRef.current += dt;
    if (hudSyncTimerRef.current >= 0.25) {
      hudSyncTimerRef.current = 0;
      setHudSnap(makeHudSnapshot(w));
      const score = getFactionScore(w, getLocalFactionId(w)).total;
      const eraLevel = w.factions[getLocalFactionId(w)].era + 1;
      if (
        score !== gameStateRef.current.score ||
        eraLevel !== gameStateRef.current.level
      ) {
        setGameState((prev) => ({...prev, score, level: eraLevel}));
      }

      // Sample water coverage around camera center for ambient coastal soundscape
      const centerGrid = worldToGrid(w.camera.x, w.camera.y);
      const cgx = Math.max(0, Math.min(w.mapWidth - 1, Math.round(centerGrid.gx)));
      const cgy = Math.max(0, Math.min(w.mapHeight - 1, Math.round(centerGrid.gy)));
      let waterCells = 0;
      let totalCells = 0;
      for (let dy = -3; dy <= 3; dy++) {
        const ny = cgy + dy;
        if (ny < 0 || ny >= w.mapHeight) continue;
        const rowOff = ny * w.mapWidth;
        for (let dx = -3; dx <= 3; dx++) {
          const nx = cgx + dx;
          if (nx < 0 || nx >= w.mapWidth) continue;
          totalCells++;
          if (w.terrain[rowOff + nx] >= 3) waterCells++;
        }
      }
      gameAudio.setAmbientWater(totalCells > 0 ? waterCells / totalCells : 0);
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, nowMs: number) => {
    const domCanvas = ctx.canvas;
    const domW = domCanvas.clientWidth;
    const domH = domCanvas.clientHeight;
    if (
      domW >= 32 &&
      domH >= 32 &&
      (domW !== canvasSizeRef.current.w || domH !== canvasSizeRef.current.h)
    ) {
      canvasSizeRef.current = {w: domW, h: domH};
    }
    const viewW = Math.max(1, canvasSizeRef.current.w);
    const viewH = Math.max(1, canvasSizeRef.current.h);
    const maxDpr =
      effectiveMobileUiRef.current || showTouchControlsRef.current || isMobileRef.current
        ? 1.0
        : 1.25;
    prepareCanvas(ctx, viewW, viewH, maxDpr);
    const w = worldRef.current;
    if (
      gameStateRef.current.status === 'START' ||
      !w ||
      !spritePackRef.current
    ) {
      // Atmospheric AoE2-inspired twilight medieval castle horizon & rising hearth embers (zero allocations)
      const maxDim = Math.max(viewW, viewH);
      const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
      skyGrad.addColorStop(0, '#0B0F17');
      skyGrad.addColorStop(0.45, '#191614');
      skyGrad.addColorStop(0.78, '#2C1D11');
      skyGrad.addColorStop(1, '#120D09');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, viewW, viewH);

      // Warm torchlight radial aura behind the citadel showcase
      const glowX = viewW * 0.68;
      const glowY = viewH * 0.56;
      const aura = ctx.createRadialGradient(glowX, glowY, 12, glowX, glowY, maxDim * 0.55);
      aura.addColorStop(0, 'rgba(234, 179, 8, 0.20)');
      aura.addColorStop(0.45, 'rgba(180, 83, 9, 0.10)');
      aura.addColorStop(1, 'rgba(12, 10, 9, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, viewW, viewH);

      // Distant highland mountain range silhouette
      const horizonY = viewH * 0.72;
      ctx.fillStyle = '#141110';
      ctx.beginPath();
      ctx.moveTo(0, viewH);
      ctx.lineTo(0, horizonY - 22);
      ctx.lineTo(viewW * 0.14, horizonY - 58);
      ctx.lineTo(viewW * 0.28, horizonY - 28);
      ctx.lineTo(viewW * 0.44, horizonY - 72);
      ctx.lineTo(viewW * 0.58, horizonY - 36);
      ctx.lineTo(viewW * 0.74, horizonY - 66);
      ctx.lineTo(viewW * 0.88, horizonY - 40);
      ctx.lineTo(viewW, horizonY - 54);
      ctx.lineTo(viewW, viewH);
      ctx.closePath();
      ctx.fill();

      // Foreground silhouetted battlements & towers along bottom edge
      const wallY = viewH * 0.85;
      ctx.fillStyle = '#0D0B0A';
      ctx.fillRect(0, wallY, viewW, viewH - wallY);
      const merlonW = 26;
      const merlonGap = 18;
      for (let mx = 0; mx < viewW + merlonW; mx += merlonW + merlonGap) {
        ctx.fillRect(mx, wallY - 12, merlonW, 13);
      }

      // Gently drifting warm golden hearth embers
      const sec = nowMs * 0.001;
      for (let i = 0; i < 28; i++) {
        const seedX = ((i * 197.3) % 100) * 0.01;
        const speed = 0.032 + (i % 5) * 0.012;
        const life = (sec * speed + i * 0.17) % 1;
        const ex = (seedX * viewW + Math.sin(sec * 1.1 + i * 2.1) * 28 + viewW) % viewW;
        const ey = viewH * (1.02 - life * 0.96);
        const alpha = Math.sin(life * Math.PI) * (0.35 + (i % 3) * 0.18);
        const rad = 1.2 + (i % 3) * 0.85;
        ctx.fillStyle = i % 2 === 0
          ? `rgba(253, 224, 71, ${alpha.toFixed(2)})`
          : `rgba(251, 146, 60, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    renderWorld(
      ctx,
      w,
      assetsRef.current,
      spritePackRef.current,
      viewW,
      viewH,
      selectionBoxRef.current,
    );

    // Throttle minimap redraws to ~12 Hz (every 85ms) to cut canvas overhead by 5x!
    if (nowMs - lastMinimapRenderRef.current >= 85) {
      const mCanvas = minimapRef.current;
      const mCtx = mCanvas?.getContext('2d', {alpha: false});
      if (mCtx && mCanvas) {
        lastMinimapRenderRef.current = nowMs;
        renderMinimap(
          mCtx,
          w,
          mCanvas.width,
          mCanvas.height,
          viewW,
          viewH,
          spritePackRef.current,
        );
      }
    }
  };

  // --- REF-CACHED GAME LOOP (Smooth VSync-aligned frame pacing — zero 0/2 sub-step judder!) ---
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    let lastTime = 0;
    const loop = (time: number) => {
      if (inputRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          const st = gameStateRef.current.status;
          if (st === 'START') {
            exitChat({}).catch(() => {});
          } else if (st === 'GAME_OVER' || st === 'VICTORY') {
            setGameState((prev) => ({...prev, status: 'START'}));
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      if (lastTime > 0) {
        const rawDt = Math.min(0.05, Math.max(0.001, (time - lastTime) * 0.001));
        if (rawDt > 0.034) {
          const half = rawDt * 0.5;
          updateRef.current(half);
          updateRef.current(half);
        } else {
          updateRef.current(rawDt);
        }
      }
      lastTime = time;

      const el = canvasRef.current;
      if (el) {
        if (mainCanvasElRef.current !== el) {
          mainCanvasElRef.current = el;
          mainCtxRef.current = el.getContext('2d', {alpha: false});
        }
        const ctx = mainCtxRef.current;
        if (ctx) drawRef.current(ctx, time);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isHowToPlayOpen && !isSimPaused;

  // --- COMMAND CONSOLE HANDLERS ---
  const handleStartPlacement = (type: BuildingTypeId) => {
    const w = worldRef.current;
    if (!w) return;
    const cx = Math.floor(w.mapWidth * 0.5);
    const cy = Math.floor(w.mapHeight * 0.5);
    w.placement = {buildingType: type, tx: cx, ty: cy, valid: false};
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  };

  const handleCancelPlacement = () => {
    const w = worldRef.current;
    if (!w) return;
    w.placement = null;
    setHudSnap(makeHudSnapshot(w));
  };

  const handleTrainUnit = (buildings: BuildingEntity[], type: UnitTypeId) => {
    const w = worldRef.current;
    if (!w) return;
    const ids = buildings.map((b) => b.id);
    sendOrRunCmd({kind: 'queueUnit', buildingIds: ids, unitType: type}, () => {
      queueUnitDistributed(w, ids, type);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleActivateSpyNetwork = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'spyNetwork'}, () => {
      activateSpyNetwork(w);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleResearchTech = (b: BuildingEntity, techId: TechId) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'queueTech', buildingId: b.id, techId}, () => {
      queueTech(w, b, techId);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleAdvanceEra = (b: BuildingEntity) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'queueEra', buildingId: b.id}, () => {
      queueEraAdvance(w, b);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleRallyHorn = (b: BuildingEntity) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'rallyHorn', buildingId: b.id}, () => {
      triggerRallyHorn(w, b);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleUngarrison = (b: BuildingEntity) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'ungarrisonBld', buildingId: b.id}, () => {
      ungarrisonBuilding(w, b);
      gameAudio.playConfirmSelect();
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleTrade = (res: 'wood' | 'food' | 'stone', mode: 'buy' | 'sell') => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'trade', res, mode}, () => {
      tradeResource(w, getLocalFactionId(w), res, mode);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleSpectatorResign = () => {
    const w = worldRef.current;
    if (!w) return;
    if (mpRoleRef.current === 'client' || lockstepActive()) {
      mpManagerRef.current?.sendCommand({kind: 'resign'});
      return;
    }
    resignPlayerMatch(w);
    const score = getFactionScore(w, getLocalFactionId(w)).total;
    setHudSnap(makeHudSnapshot(w));
    setGameState((prev) => ({
      ...prev,
      status: 'GAME_OVER',
      score,
      level: w.factions[getLocalFactionId(w)].era + 1,
    }));
  };

  const handleSetStance = (stance: UnitStance) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd(
      {kind: 'stance', unitIds: [...w.selectedUnitIds], stance},
      () => setUnitsStance(w, w.selectedUnitIds, stance),
    );
    setHudSnap(makeHudSnapshot(w));
  };

  const handleSetFormation = (formation: FormationType) => {
    const w = worldRef.current;
    if (!w) return;
    w.formation = formation;
    sendOrRunCmd(
      {kind: 'formation', unitIds: [...w.selectedUnitIds], formation},
      () => setUnitsFormation(w, formation, w.selectedUnitIds),
    );
    setHudSnap(makeHudSnapshot(w));
  };

  const handleSetCommandMode = (mode: CommandTargetMode) => {
    const w = worldRef.current;
    if (!w) return;
    setCommandMode(w, mode);
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  };

  const handleTriggerGarrison = () => {
    const w = worldRef.current;
    if (!w) return;
    if (w.commandMode === 'garrison') {
      sendOrRunCmd(
        {kind: 'garrison', unitIds: [...w.selectedUnitIds], append: false},
        () => issueGarrisonCommand(w, w.selectedUnitIds),
      );
      setCommandMode(w, 'none');
    } else {
      setCommandMode(w, 'garrison');
      addBanner(
        w,
        'Garrison: Click a Keep Hall, Citadel, Spire or Barge (or tap Garrison again for nearest shelter)',
        '#E8C87A',
      );
      gameAudio.playCrispClick();
    }
    setHudSnap(makeHudSnapshot(w));
  };

  const handleToggleGateLock = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd(
      {kind: 'gateLock', buildingIds: [...w.selectedBuildingIds]},
      () => toggleFortressGateLock(w, w.selectedBuildingIds),
    );
    setHudSnap(makeHudSnapshot(w));
  };

  const handleSetMinimapFilter = (filter: MinimapFilterMode) => {
    const w = worldRef.current;
    if (!w) return;
    setMinimapFilter(w, filter);
    setHudSnap(makeHudSnapshot(w));
  };

  const handleToggleDiplomacyColors = () => {
    const w = worldRef.current;
    if (!w) return;
    toggleDiplomacyColors(w);
    setHudSnap(makeHudSnapshot(w));
  };

  const handleToggleFlareMode = () => {
    const w = worldRef.current;
    if (!w) return;
    const next: CommandTargetMode = w.commandMode === 'flare' ? 'none' : 'flare';
    setCommandMode(w, next);
    if (next === 'flare') {
      addBanner(w, 'Map Flare Armed: Tap canvas or minimap to signal allies!', '#FEF08A');
    }
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  };

  const handleAllyDefendBase = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'allyCmd', action: 'defend'}, () => {
      issueAllyDefendBase(w);
    });
    setIsAlliesMenuOpen(false);
    setHudSnap(makeHudSnapshot(w));
  };

  const handleAllyJointAttack = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'allyCmd', action: 'attack'}, () => {
      issueAllyJointAttack(w);
    });
    setIsAlliesMenuOpen(false);
    setHudSnap(makeHudSnapshot(w));
  };

  const handleAllyRequestTribute = (res: ResourceType) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'allyCmd', action: 'reqTribute', res}, () => {
      requestAllyTribute(w, res);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleAllySendTribute = (res: ResourceType) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'allyCmd', action: 'sendTribute', res}, () => {
      sendAllyTribute(w, res);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleAllyStartTrade = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'allyCmd', action: 'trade'}, () => {
      issueAllyStartTrade(w);
    });
    setIsAlliesMenuOpen(false);
    setHudSnap(makeHudSnapshot(w));
  };

  const handleTogglePack = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd(
      {kind: 'packCatapult', unitIds: [...w.selectedUnitIds]},
      () => toggleCatapultPack(w, w.selectedUnitIds),
    );
    setHudSnap(makeHudSnapshot(w));
  };

  const handleToggleAutoScoutSelected = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd(
      {kind: 'autoScout', unitIds: [...w.selectedUnitIds]},
      () => toggleAutoScout(w, w.selectedUnitIds),
    );
    setHudSnap(makeHudSnapshot(w));
  };

  const handleToggleAutoScoutAll = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'autoScout', unitIds: []}, () => {
      toggleAutoScout(w);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleCycleSpeed = () => {
    if (mpRoleRef.current === 'client' || lockstepActive()) return;
    const idx = GAME_SPEED_OPTIONS.indexOf(speedMult);
    const next = GAME_SPEED_OPTIONS[(idx + 1) % GAME_SPEED_OPTIONS.length];
    setSpeedMult(next);
    if (worldRef.current) {
      worldRef.current.settings.gameSpeed = next;
    }
    gameAudio.playCrispClick();
  };

  const handleExecuteCheat = (cmd: string) => {
    const w = worldRef.current;
    if (!w) return {ok: false, message: 'No active match.'};
    if (mpRoleRef.current === 'client' || lockstepActive()) {
      mpManagerRef.current?.sendCommand({kind: 'cheat', rawCmd: cmd});
      return {ok: true, message: lockstepActive() ? `Sent "${cmd}".` : `Sent "${cmd}" to Host.`};
    }
    const res = executeCheatCommand(w, cmd);
    setHudSnap(makeHudSnapshot(w));
    return res;
  };

  const handleDetonatePowderSkiff = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd(
      {kind: 'detonate', unitIds: [...w.selectedUnitIds]},
      () => detonateSelectedPowderSkiffs(w, w.selectedUnitIds),
    );
    setHudSnap(makeHudSnapshot(w));
  };

  const handleUngarrisonRam = (ram: UnitEntity) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'ungarrisonRam', unitId: ram.id}, () => {
      ungarrisonRam(w, ram);
      gameAudio.playConfirmSelect();
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleUnloadBarge = (barge: UnitEntity) => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd({kind: 'unloadTransport', unitId: barge.id}, () => {
      unloadTransportNow(w, barge);
    });
    setHudSnap(makeHudSnapshot(w));
  };

  const handleScuttle = () => {
    const w = worldRef.current;
    if (!w) return;
    sendOrRunCmd(
      {
        kind: 'scuttle',
        unitIds: [...w.selectedUnitIds],
        buildingIds: [...w.selectedBuildingIds],
      },
      () => scuttleSelected(w),
    );
    setHudSnap(makeHudSnapshot(w));
  };

  const handleSelectSingleUnit = (id: string) => {
    const w = worldRef.current;
    if (!w) return;
    w.selectedUnitIds = [id];
    setSelectedBuildings(w, []);
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  };

  const handleClearSelection = () => {
    const w = worldRef.current;
    if (!w) return;
    w.selectedUnitIds = [];
    setSelectedBuildings(w, []);
    w.placement = null;
    setCommandMode(w, 'none');
    gameAudio.playCrispClick();
    setHudSnap(makeHudSnapshot(w));
  };

  return (
    <div
      className={`fixed inset-0 w-screen overflow-hidden touch-none select-none flex flex-col bg-[#120E0A] text-[#F5E6C8] ${
        isTheaterMode ? 'z-[9999]' : ''
      }`}
      style={{
        height: `${viewportSize.h}px`,
        maxHeight: '100dvh',
        fontFamily: THEME.fontBody,
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        overscrollBehavior: 'none',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}>
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#120E0A] text-[#F5E6C8] gap-3">
          <div
            className="text-2xl font-bold tracking-widest text-[#EAB308]"
            style={{fontFamily: THEME.fontDisplay}}>
            SOVEREIGN VALE
          </div>
          <div className="text-xs text-[#A6947A]">
            Preparing Highland Steppe &amp; Stronghold Forces...
          </div>
        </div>
      )}

      {/* Defer BGM fetch/decode until first skirmish start so Title Screen mounts immediately */}
      <BackgroundMusic
        url={hasStartedMatch ? BGM_URL : ''}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        volume={musicVolume}
      />

      {/* TOP RESOURCE BAR (<header>) — Hidden on AoE2 Main Menu Start Screen so Home Screen is full-bleed */}
      {gameState.status !== 'START' && (
      <header
        className={`w-full max-w-full overflow-x-hidden bg-gradient-to-b from-[#261D14] to-[#17110C] border-b-2 border-[#C89B49]/85 z-20 shrink-0 shadow-[inset_0_-1px_0_rgba(253,230,138,0.18)] ${
          isPortrait
            ? `flex flex-col gap-1 px-2 ${isTheaterMode ? 'py-0.5' : 'py-1'}`
            : `flex flex-nowrap items-center justify-between gap-1 ${
                isCompactLandscape ? 'px-1.5 py-0.5' : 'px-2 sm:px-3 py-1'
              }`
        }`}>
        {isPortrait ? (
          <>
            {/* PORTRAIT ROW 1: Compact Wood, Food, Gold, Stone & Population (fits 360px cleanly) */}
            <div className="w-full flex flex-wrap items-center justify-between gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/40 text-[10px] whitespace-nowrap font-semibold">
                  <span className="text-lime-400">W</span>{' '}
                  {hudSnap.infiniteResources ? '∞' : hudSnap.wood}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/40 text-[10px] whitespace-nowrap font-semibold">
                  <span className="text-rose-400">F</span>{' '}
                  {hudSnap.infiniteResources ? '∞' : hudSnap.food}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/40 text-[10px] whitespace-nowrap font-semibold">
                  <span className="text-yellow-400">G</span>{' '}
                  {hudSnap.infiniteResources ? '∞' : hudSnap.gold}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/40 text-[10px] whitespace-nowrap font-semibold">
                  <span className="text-[#D4C3A6]">S</span>{' '}
                  {hudSnap.infiniteResources ? '∞' : hudSnap.stone}
                </span>
              </div>
              <span
                className="px-1.5 py-0.5 rounded border text-[10px] whitespace-nowrap font-bold shrink-0"
                style={
                  hudSnap.popCurrent >= hudSnap.popCap
                    ? {
                        backgroundColor: 'rgba(127, 29, 29, 0.8)',
                        borderColor: '#EF4444',
                        color: '#FECACA',
                      }
                    : {
                        backgroundColor: '#241C14',
                        borderColor: `${TEAM_COLOR_DEFS[hudSnap.playerColor].primary}88`,
                        color: TEAM_COLOR_DEFS[hudSnap.playerColor].light,
                      }
                }>
                {hudSnap.popCurrent}/{hudSnap.popCap}
              </span>
            </div>

            {/* PORTRAIT ROW 2: Era, Speed, Pause, Allies/Diplomacy, Fullscreen [ ] & Gear Menu */}
            <div className="w-full flex flex-wrap items-center justify-between gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-[#231D12] border border-[#B48A3E] text-[10px] whitespace-nowrap font-bold text-[#FDE68A]">
                  Era {ERA_DEFS[hudSnap.era].roman}
                </span>
                {gameState.status === 'PLAYING' && (
                  <span
                    title={`${MAP_DEFS[hudSnap.mapType].name} • ${hudSnap.mapWidth}×${hudSnap.mapHeight}`}
                    className="px-1.5 py-0.5 rounded bg-[#241C14] border border-[#4D3D2D] text-[10px] whitespace-nowrap font-semibold text-[#E8C87A]">
                    {hudSnap.mapWidth}×{hudSnap.mapHeight}
                  </span>
                )}

                {gameState.status === 'PLAYING' && (
                  <>
                    <button
                      type="button"
                      onClick={handleCycleSpeed}
                      title="Cycle Game Speed (1.0x / 1.5x / 2.0x)"
                      className={`px-1.5 py-0.5 rounded border text-[10px] whitespace-nowrap font-bold transition-colors ${
                        speedMult >= 2.0
                          ? 'bg-[#B48A3E] border-[#FDE68A] text-[#1A120A]'
                          : speedMult > 1.0
                            ? 'bg-[#2A2213] border-[#B48A3E] text-[#FEF08A]'
                            : 'bg-[#241C14] border-[#634F3A] text-[#FDE68A]'
                      }`}>
                      {speedMult.toFixed(1)}x
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!lockstepActive()) setIsSimPaused((prev) => !prev);
                        gameAudio.playCrispClick();
                      }}
                      aria-label={isSimPaused ? 'Resume Simulation' : 'Pause Simulation'}
                      className={`px-1.5 py-0.5 rounded border text-[10px] whitespace-nowrap font-bold flex items-center ${
                        isSimPaused
                          ? 'bg-[#EAB308] border-[#FEF08A] text-[#1A120A]'
                          : 'bg-[#241C14] border-[#634F3A] text-[#F5E6C8]'
                      }`}>
                      {isSimPaused ? <Play size={11} /> : <Pause size={11} />}
                    </button>
                  </>
                )}

                {hudSnap.treatyRemaining > 0 && gameState.status === 'PLAYING' && (
                  <span className="px-1.5 py-0.5 rounded bg-[#261D12]/90 border border-[#C89B49] text-[10px] whitespace-nowrap font-bold text-[#E8C87A]">
                    {formatTime(hudSnap.treatyRemaining)}
                  </span>
                )}
                {hudSnap.monumentHolderTeam && gameState.status === 'PLAYING' && (
                  <span className="px-1.5 py-0.5 rounded border bg-yellow-500/25 border-yellow-300 text-yellow-200 text-[10px] whitespace-nowrap font-bold animate-pulse">
                    M {formatTime(hudSnap.monumentCountdown)}
                  </span>
                )}
                {hudSnap.anyCrownstonesHeld && gameState.status === 'PLAYING' && (
                  <span className="px-1.5 py-0.5 rounded border bg-[#231D12] border-[#B48A3E] text-[#FDE68A] text-[10px] whitespace-nowrap font-bold">
                    ★{hudSnap.playerTeamCrownstones}/5
                  </span>
                )}

                {gameState.status === 'PLAYING' &&
                  (hudSnap.gameMode === 'crown_guard' ||
                    hudSnap.victoryCondition === 'crown_guard') &&
                  hudSnap.hasPlayerSovereign && (
                    <button
                      type="button"
                      onClick={handleSelectSovereign}
                      className="px-1.5 py-0.5 rounded bg-[#B48A3E]/30 border border-[#FDE047] text-[10px] font-bold text-[#FEF08A] whitespace-nowrap">
                      👑
                    </button>
                  )}

                {hudSnap.allowCheats && gameState.status === 'PLAYING' && (
                  <button
                    type="button"
                    onClick={() => setIsCheatConsoleOpen((prev) => !prev)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap flex items-center ${
                      isCheatConsoleOpen
                        ? 'bg-purple-500 border-purple-200 text-[#1A120A]'
                        : 'bg-purple-950/70 border-purple-400 text-purple-200'
                    }`}>
                    <Sparkles size={11} />
                  </button>
                )}

                {gameState.status === 'PLAYING' && hudSnap.livingAlliesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsAlliesMenuOpen((prev) => !prev)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap flex items-center gap-0.5 ${
                      isAlliesMenuOpen
                        ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                        : 'bg-[#2B2216] border-[#B48A3E]/85 text-[#E8C87A]'
                    }`}>
                    <Shield size={10} />
                    <span>Allies</span>
                  </button>
                )}

                {gameState.status === 'PLAYING' && (
                  <button
                    type="button"
                    onClick={() => setShowDiplomacyWidget((prev) => !prev)}
                    aria-label="Toggle Diplomacy Scores"
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap flex items-center gap-0.5 ${
                      showDiplomacyWidget
                        ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                        : 'bg-[#241C14] border-[#B48A3E]/60 text-[#FDE68A]'
                    }`}>
                    <Trophy size={10} />
                    <span className="max-[400px]:hidden">Scores</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {mpRole !== 'offline' && gameState.status === 'PLAYING' && (
                  <button
                    type="button"
                    onClick={() => setIsMpChatOpen((prev) => !prev)}
                    className={`px-1.5 py-1 rounded border text-[10px] font-bold flex items-center gap-1 ${
                      isMpChatOpen
                        ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                        : 'bg-[#2B2216] border-[#B48A3E]/85 text-[#E8C87A]'
                    }`}>
                    <span>Chat</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreenActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  title={isFullscreenActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  className={`px-2 py-1 rounded border text-[10px] font-bold flex items-center justify-center active:scale-95 transition-colors ${
                    isFullscreenActive
                      ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                      : 'bg-[#2E2318] hover:bg-[#3F3122] border-[#B48A3E]/80 text-[#FDE68A]'
                  }`}>
                  <FullscreenIcon active={isFullscreenActive} size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (gameState.status === 'PLAYING') {
                      setSaveStatusMsg(null);
                      setIsGameMenuOpen((prev) => !prev);
                    }
                  }}
                  aria-label="Options and Pause Menu"
                  title="Options & Pause Menu"
                  className="px-2 py-1 rounded bg-[#2E2318] hover:bg-[#3F3122] border border-[#B48A3E] text-[#F5E6C8] text-[10px] font-bold flex items-center gap-1 transition-colors">
                  <Settings size={13} className="text-[#EAB308]" />
                  <span>Menu</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div
              className={`flex flex-nowrap items-center min-w-0 flex-1 overflow-x-auto no-scrollbar ${
                isCompactLandscape ? 'gap-1' : 'gap-1 sm:gap-1.5'
              }`}>
              {/* Four Highland Resources */}
              <div className="flex flex-nowrap items-center gap-0.5 sm:gap-1 shrink-0">
                <span
                  className={`${
                    isCompactLandscape ? 'px-1 text-[10px]' : 'px-1.5 text-[10px] sm:text-xs'
                  } py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/40 whitespace-nowrap font-semibold`}>
                  <span className="text-lime-400">W</span>{' '}
                  {hudSnap.infiniteResources ? '∞' : hudSnap.wood}
                </span>
                <span
                  className={`${
                    isCompactLandscape ? 'px-1 text-[10px]' : 'px-1.5 text-[10px] sm:text-xs'
                  } py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/40 whitespace-nowrap font-semibold`}>
                  <span className="text-rose-400">F</span>{' '}
                  {hudSnap.infiniteResources ? '∞' : hudSnap.food}
                </span>
                <span
                  className={`${
                    isCompactLandscape ? 'px-1 text-[10px]' : 'px-1.5 text-[10px] sm:text-xs'
                  } py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/40 whitespace-nowrap font-semibold`}>
                  <span className="text-yellow-400">G</span>{' '}
                  {hudSnap.infiniteResources ? '∞' : hudSnap.gold}
                </span>
                <span
                  className={`${
                    isCompactLandscape ? 'px-1 text-[10px]' : 'px-1.5 text-[10px] sm:text-xs'
                  } py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/40 whitespace-nowrap font-semibold`}>
                  <span className="text-[#D4C3A6]">S</span>{' '}
                  {hudSnap.infiniteResources ? '∞' : hudSnap.stone}
                </span>
              </div>

              {/* Population, Era, Timers & Tactical Actions */}
              <div className="flex flex-nowrap items-center gap-1 shrink-0">
                <span
                  className={`${
                    isCompactLandscape ? 'px-1 text-[10px]' : 'px-1.5 text-[10px] sm:text-xs'
                  } py-0.5 rounded border whitespace-nowrap font-semibold`}
                  style={
                    hudSnap.popCurrent >= hudSnap.popCap
                      ? {
                          backgroundColor: 'rgba(127, 29, 29, 0.8)',
                          borderColor: '#EF4444',
                          color: '#FECACA',
                        }
                      : {
                          backgroundColor: '#241C14',
                          borderColor: `${TEAM_COLOR_DEFS[hudSnap.playerColor].primary}88`,
                          color: TEAM_COLOR_DEFS[hudSnap.playerColor].light,
                        }
                  }>
                  {!isCompactLandscape && <span className="max-[400px]:hidden">Pop </span>}
                  {hudSnap.popCurrent}/{hudSnap.popCap}
                </span>
                <span
                  className={`${
                    isCompactLandscape ? 'px-1 text-[10px]' : 'px-1.5 text-[10px] sm:text-xs'
                  } py-0.5 rounded bg-[#231D12] border border-[#B48A3E] whitespace-nowrap font-bold text-[#FDE68A]`}>
                  {isCompactLandscape ? (
                    <>Era {ERA_DEFS[hudSnap.era].roman}</>
                  ) : (
                    <>
                      <span className="max-[400px]:hidden">
                        {ERA_DEFS[hudSnap.era].shortName}{' '}
                      </span>
                      {ERA_DEFS[hudSnap.era].roman}
                    </>
                  )}
                </span>
                <span
                  className={`${
                    isCompactLandscape
                      ? 'hidden min-[700px]:flex px-1 text-[10px]'
                      : 'flex px-1.5 text-[10px] sm:text-xs max-[400px]:hidden'
                  } py-0.5 rounded bg-[#241C14] border border-[#4D3D2D] whitespace-nowrap text-[#D4C3A6] items-center gap-1`}>
                  <Clock size={10} className="text-[#B48A3E]" />
                  {hudSnap.victoryCondition === 'time_limit'
                    ? formatTime(hudSnap.timeLimitRemaining)
                    : formatTime(hudSnap.elapsedTime)}
                </span>

                {/* Live Active Map Name & Exact Tile Grid Dimensions Pill (hidden on compact mobile landscape to keep 1 crisp row) */}
                {gameState.status === 'PLAYING' && !isCompactLandscape && (
                  <span
                    title={`Active Map: ${MAP_DEFS[hudSnap.mapType].name} • ${hudSnap.mapWidth}×${hudSnap.mapHeight} tiles`}
                    className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded bg-[#241C14] border border-[#B48A3E]/55 text-[10px] sm:text-xs whitespace-nowrap font-semibold text-[#E8C87A]">
                    <span className="hidden lg:inline text-[#F5E6C8] mr-1">
                      {MAP_DEFS[hudSnap.mapType].name} •
                    </span>
                    <span className="lg:hidden text-[#F5E6C8] mr-1">
                      {MAP_DEFS[hudSnap.mapType].shortName} •
                    </span>
                    {hudSnap.mapWidth}×{hudSnap.mapHeight}
                  </span>
                )}

                {/* Treaty Countdown Banner */}
                {hudSnap.treatyRemaining > 0 && gameState.status === 'PLAYING' && (
                  <span
                    title="Peace Treaty active — no combat or midline crossing until timer reaches 0:00"
                    className="px-1.5 py-0.5 rounded bg-[#261D12]/90 border border-[#C89B49] text-[10px] sm:text-xs whitespace-nowrap font-bold text-[#E8C87A]">
                    Treaty {formatTime(hudSnap.treatyRemaining)}
                  </span>
                )}

                {/* Grand Monument Victory Countdown */}
                {hudSnap.monumentHolderTeam && gameState.status === 'PLAYING' && (
                  <span
                    title="Team Grand Monument Victory Countdown"
                    className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs whitespace-nowrap font-bold animate-pulse ${
                      hudSnap.monumentHolderIsPlayerTeam
                        ? 'bg-yellow-500/25 border-yellow-300 text-yellow-200'
                        : 'bg-orange-600/30 border-orange-400 text-orange-200'
                    }`}>
                    Monument {formatTime(hudSnap.monumentCountdown)}
                  </span>
                )}

                {/* Golden Crownstone Team Counter */}
                {hudSnap.anyCrownstonesHeld && gameState.status === 'PLAYING' && (
                  <span
                    title={`Your Team's Golden Crownstones in Lorehalls: ${hudSnap.playerTeamCrownstones}/5`}
                    className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs whitespace-nowrap font-bold ${
                      hudSnap.crownstoneHolderTeam
                        ? hudSnap.crownstoneHolderIsPlayerTeam
                          ? 'bg-yellow-500/25 border-yellow-300 text-yellow-200 animate-pulse'
                          : 'bg-orange-600/30 border-orange-400 text-orange-200 animate-pulse'
                        : 'bg-[#231D12] border-[#B48A3E] text-[#FDE68A]'
                    }`}>
                    ★ {hudSnap.playerTeamCrownstones}/5
                    {hudSnap.crownstoneHolderTeam
                      ? ` · ${formatTime(hudSnap.crownstoneCountdown)}`
                      : ''}
                  </span>
                )}

                {/* Live Game Speed Cycler (1.0x Normal / 1.5x Fast / 2.0x Very Fast) + Live Pause (|| / F3) */}
                {gameState.status === 'PLAYING' && (
                  <>
                    <button
                      type="button"
                      onClick={handleCycleSpeed}
                      title="Cycle Game Speed (1.0x Normal / 1.5x Fast / 2.0x Very Fast)"
                      className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs whitespace-nowrap font-bold transition-colors ${
                        speedMult >= 2.0
                          ? 'bg-[#B48A3E] border-[#FDE68A] text-[#1A120A]'
                          : speedMult > 1.0
                            ? 'bg-[#2A2213] hover:bg-[#3A2F1B] border-[#B48A3E] text-[#FEF08A]'
                            : 'bg-[#241C14] hover:bg-[#2E2318] border-[#634F3A] text-[#FDE68A]'
                      }`}>
                      {speedMult.toFixed(1)}x
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (mpRoleRef.current === 'client') return;
                        if (!lockstepActive()) setIsSimPaused((prev) => !prev);
                        gameAudio.playCrispClick();
                      }}
                      aria-label={isSimPaused ? 'Resume Simulation' : 'Pause Simulation'}
                      title={isSimPaused ? 'Resume Match (F3)' : 'Pause Match (F3)'}
                      className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs whitespace-nowrap font-bold flex items-center gap-0.5 transition-colors ${
                        isSimPaused
                          ? 'bg-[#EAB308] border-[#FEF08A] text-[#1A120A]'
                          : 'bg-[#241C14] hover:bg-[#2E2318] border-[#634F3A] text-[#F5E6C8]'
                      }`}>
                      {isSimPaused ? <Play size={11} /> : <Pause size={11} />}
                    </button>
                    {mpRole !== 'offline' && (
                      <button
                        type="button"
                        onClick={() => setIsMpChatOpen((prev) => !prev)}
                        title={`Online Room ${mpRoomCode} (${mpPeers.length} players) — Toggle Chat`}
                        className={`px-2 py-0.5 rounded border text-[10px] sm:text-xs whitespace-nowrap font-bold flex items-center gap-1 transition-colors ${
                          isMpChatOpen
                            ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                            : 'bg-[#2B2216] hover:bg-[#3A2E1E] border-[#B48A3E]/85 text-[#E8C87A]'
                        }`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span>{mpRoomCode}</span>
                        <span className="text-[9px] opacity-85">({mpPeers.length}P)</span>
                      </button>
                    )}
                  </>
                )}

                {/* Quick-Jump Thumb Pills: Keep, Idle (with live badge), Mil, Horn */}
                {gameState.status === 'PLAYING' && (
                  <>
                    {hudSnap.hasKeepHall && (
                      <button
                        type="button"
                        onClick={jumpToKeepHall}
                        title={effectiveMobileUi ? 'Jump to Keep Hall' : 'Jump to Keep Hall (H)'}
                        className="px-1.5 py-0.5 rounded bg-[#231D12] hover:bg-[#382E1C] border border-[#B48A3E]/85 text-[10px] sm:text-xs font-bold text-[#FDE68A] whitespace-nowrap">
                        Keep
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={cycleIdleSettler}
                      title={effectiveMobileUi ? 'Cycle Idle Settlers' : 'Cycle Idle Settler (.)'}
                      className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                        hudSnap.idleSettlers > 0
                          ? 'bg-amber-500/30 border-amber-400 text-amber-200 animate-pulse hover:bg-amber-500/45'
                          : 'bg-[#241C14] border-[#4D3D2D] text-[#A6947A] hover:border-[#8C704B]'
                      }`}>
                      Idle {hudSnap.idleSettlers}
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectAllMilitary}
                      title="Select All Military Units"
                      className="px-1.5 py-0.5 rounded bg-[#8F261A]/20 hover:bg-[#8F261A]/35 border border-[#C89B49]/80 text-[10px] sm:text-xs font-bold text-[#E8C87A] whitespace-nowrap">
                      Mil {hudSnap.militaryCount}
                    </button>
                    {hudSnap.hasKeepHall && (
                      <button
                        type="button"
                        onClick={handleToggleKeepRallyHorn}
                        title={
                          hudSnap.keepRallyHornActive
                            ? 'All Clear: Return sheltered Settlers to work'
                            : 'Rally Horn: Shelter nearby Settlers in Keep Hall'
                        }
                        className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                          hudSnap.keepRallyHornActive
                            ? 'bg-[#EAB308] border-[#FEF08A] text-[#1A120A] animate-pulse'
                            : 'bg-[#2A2013] hover:bg-[#3B2D1A] border-[#B48A3E]/80 text-[#FEF08A]'
                        }`}>
                        {hudSnap.keepRallyHornActive ? 'Clear' : 'Horn'}
                      </button>
                    )}
                  </>
                )}

                {/* Crown Guard: Select High Sovereign Quick Button */}
                {gameState.status === 'PLAYING' &&
                  (hudSnap.gameMode === 'crown_guard' ||
                    hudSnap.victoryCondition === 'crown_guard') &&
                  hudSnap.hasPlayerSovereign && (
                    <button
                      type="button"
                      onClick={handleSelectSovereign}
                      title={
                        effectiveMobileUi
                          ? 'Select & Center on Your High Sovereign'
                          : 'Select & Center on Your High Sovereign (Hotkey: K)'
                      }
                      className="px-1.5 py-0.5 rounded bg-[#B48A3E]/30 hover:bg-[#B48A3E]/50 border border-[#FDE047] text-[10px] sm:text-xs font-bold text-[#FEF08A] whitespace-nowrap">
                      👑{' '}
                      <span className="max-[400px]:hidden">
                        {effectiveMobileUi ? 'Sovereign' : 'Sovereign (K)'}
                      </span>
                      <span className="hidden max-[400px]:inline">Sov</span>
                    </button>
                  )}

                {/* Cheat Console Quick Button (only shown when Allow Cheats is ON) */}
                {hudSnap.allowCheats && gameState.status === 'PLAYING' && (
                  <button
                    type="button"
                    onClick={() => setIsCheatConsoleOpen((prev) => !prev)}
                    title="Open Sovereign Command Console (Enter)"
                    className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-1 ${
                      isCheatConsoleOpen
                        ? 'bg-purple-500 border-purple-200 text-[#1A120A]'
                        : 'bg-purple-950/70 hover:bg-purple-900/70 border-purple-400 text-purple-200'
                    }`}>
                    <Sparkles size={11} />
                    <span>Cheats</span>
                  </button>
                )}

                {/* Collapsible Allies Command Pill (Visible whenever >= 1 living AI ally exists) */}
                {gameState.status === 'PLAYING' && hudSnap.livingAlliesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsAlliesMenuOpen((prev) => !prev)}
                    title="Open Allied Team Commands (Defend, Joint Attack, Tribute, Trade)"
                    className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-1 transition-colors ${
                      isAlliesMenuOpen
                        ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                        : 'bg-[#2B2216] hover:bg-[#1B3A3E] border-[#B48A3E]/85 text-[#E8C87A]'
                    }`}>
                    <Shield size={11} />
                    <span>Allies</span>
                  </button>
                )}

                {/* Diplomacy / Scores Widget Toggle Pill */}
                {gameState.status === 'PLAYING' && (
                  <button
                    type="button"
                    onClick={() => setShowDiplomacyWidget((prev) => !prev)}
                    title="Toggle Diplomacy & Live Scores Panel"
                    className={`${
                      isCompactLandscape ? 'px-1.5 text-[10px]' : 'px-1.5 text-[10px] sm:text-xs'
                    } py-0.5 rounded border font-bold whitespace-nowrap flex items-center gap-1 transition-colors ${
                      showDiplomacyWidget
                        ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                        : 'bg-[#241C14] hover:bg-[#2E2318] border-[#B48A3E]/60 text-[#FDE68A]'
                    }`}>
                    <Trophy size={11} />
                    {!isCompactLandscape && <span>Scores</span>}
                  </button>
                )}
              </div>
            </div>

            {/* Dedicated Top-Right Fullscreen [ ] + Settings/Pause Gear Buttons */}
            <div className="flex items-center gap-1 shrink-0 ml-0.5">
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreenActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                title={isFullscreenActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className={`${
                  isCompactLandscape ? 'px-1.5 py-0.5' : 'px-2 py-1'
                } rounded border text-xs font-bold flex items-center justify-center transition-colors active:scale-95 ${
                  isFullscreenActive
                    ? 'bg-[#B48A3E] border-[#FEF08A] text-[#1A120A]'
                    : 'bg-[#2E2318] hover:bg-[#3F3122] border-[#B48A3E]/80 text-[#FDE68A]'
                }`}>
                <FullscreenIcon active={isFullscreenActive} size={isCompactLandscape ? 13 : 14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (gameState.status === 'PLAYING') {
                    setSaveStatusMsg(null);
                    setIsGameMenuOpen((prev) => !prev);
                  }
                }}
                aria-label="Options & Pause Menu"
                title="Options & Pause Menu (Esc / P)"
                className={`${
                  isCompactLandscape ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
                } rounded bg-[#2E2318] hover:bg-[#3F3122] border border-[#B48A3E] text-[#F5E6C8] font-bold flex items-center gap-1 transition-colors`}>
                <Settings size={isCompactLandscape ? 13 : 14} className="text-[#EAB308]" />
                {!isCompactLandscape && <span>Menu</span>}
              </button>
            </div>
          </>
        )}
      </header>
      )}

      {/* Subtle 3-Second Dismissible iOS / Iframe Fullscreen Fallback Toast */}
      {iosTipVisible && (
        <div
          role="status"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-[10000] max-w-[92vw] px-3 py-1.5 rounded-full bg-[#1B150F]/95 border border-[#C89B49] text-[#FEF3C7] text-[11px] font-semibold shadow-2xl flex items-center gap-2">
          <span className="truncate">
            Tip: Add to Home Screen for full-screen play on iOS
          </span>
          <button
            type="button"
            onClick={() => setIosTipVisible(false)}
            aria-label="Dismiss tip"
            className="w-5 h-5 rounded-full bg-[#2E2318] text-[#EAE0CC] flex items-center justify-center shrink-0">
            <X size={12} />
          </button>
        </div>
      )}

      {/* PLAYABLE ISOMETRIC BATTLEFIELD CANVAS */}
      <div
        ref={canvasContainerRef}
        className="flex-1 w-full min-h-0 relative flex items-center justify-center bg-[#120E0A] overflow-hidden">
        {/* Live Pause Badge (when toggled via || / F3) */}
        {isSimPaused && gameState.status === 'PLAYING' && !isGameMenuOpen && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1 rounded-full bg-[#1B150F]/95 border-2 border-[#EAB308] shadow-xl">
            <span className="text-[11px] sm:text-xs font-black tracking-wider text-[#FEF08A] whitespace-nowrap">
              {effectiveMobileUi ? 'PAUSED' : 'PAUSED (F3)'}
            </span>
            <button
              onClick={() => {
                setIsSimPaused(false);
                gameAudio.playCrispClick();
              }}
              className="px-2 py-0.5 rounded-full bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] text-[10px] font-black transition-colors">
              Resume
            </button>
          </div>
        )}

        {/* Active Tactical Targeting Mode Pill (Attack-Move / Patrol / Garrison) */}
        {hudSnap.commandMode !== 'none' && gameState.status === 'PLAYING' && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3 py-1 rounded-full bg-[#1B150F]/95 border-2 border-[#FACC15] shadow-lg max-w-[82%]">
            <span className="text-[11px] sm:text-xs font-black tracking-wide text-[#FEF08A] truncate block">
              {hudSnap.commandMode === 'flare'
                ? effectiveMobileUi
                  ? 'MAP FLARE: Tap battlefield or minimap to rally allies'
                  : 'MAP FLARE: Click canvas or minimap to rally allies (Right-Click / Esc to cancel)'
                : hudSnap.commandMode === 'attackMove'
                  ? effectiveMobileUi
                    ? 'ATTACK-MOVE: Tap target destination on battlefield'
                    : 'ATTACK-MOVE: Click target destination (Right-Click / Esc to cancel)'
                  : hudSnap.commandMode === 'patrol'
                    ? effectiveMobileUi
                      ? 'PATROL: Tap target destination to loop patrol route'
                      : 'PATROL: Click target destination to loop patrol route'
                    : effectiveMobileUi
                      ? 'GARRISON: Tap Keep Hall, Citadel, Spire or Barge'
                      : 'GARRISON: Click Keep Hall, Citadel, Spire or Barge (or press G again)'}
            </span>
          </div>
        )}

        {/* Unobtrusive Fading Team Comms Feed (top-left, pointer-events-none, max 3 msgs, 7s fade) */}
        {gameState.status === 'PLAYING' && !isAlliesMenuOpen && hudSnap.teamMessages.length > 0 && (
          <div className="absolute top-2 left-2 z-10 pointer-events-none">
            <TeamCommsFeed messages={hudSnap.teamMessages} />
          </div>
        )}

        {/* Collapsible Allied Commands Dropdown Panel */}
        {gameState.status === 'PLAYING' && isAlliesMenuOpen && hudSnap.livingAlliesCount > 0 && (
          <div className="absolute top-2 left-2 z-30">
            <AlliesCommandDropdown
              livingAlliesCount={hudSnap.livingAlliesCount}
              onDefendBase={handleAllyDefendBase}
              onJointAttack={handleAllyJointAttack}
              onRequestTribute={handleAllyRequestTribute}
              onSendTribute={handleAllySendTribute}
              onStartTrade={handleAllyStartTrade}
              onClose={() => setIsAlliesMenuOpen(false)}
            />
          </div>
        )}

        {/* Non-blocking Transient Tactical Alert Banner */}
        {hudSnap.commandMode === 'none' && hudSnap.alertBanner && gameState.status === 'PLAYING' && !hudSnap.playerSpectating && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 pointer-events-none px-3 py-1 rounded-full bg-[#1B150F]/90 border border-[#B48A3E]/80 shadow-lg max-w-[78%]">
            <span
              className="text-[11px] sm:text-xs font-bold truncate block"
              style={{color: hudSnap.alertBanner.color}}>
              {hudSnap.alertBanner.text}
            </span>
          </div>
        )}

        {/* Team Spectating Banner when Player 0 is Eliminated while an Allied AI Still Fights */}
        {hudSnap.playerSpectating && gameState.status === 'PLAYING' && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1B150F]/95 border-2 border-[#FDE047] shadow-xl">
            <span className="text-[11px] sm:text-xs font-bold text-[#FDE047] whitespace-nowrap">
              You Were Eliminated — Watching Team
            </span>
            <button
              onClick={handleSpectatorResign}
              className="px-2.5 py-0.5 rounded-full bg-red-600 hover:bg-red-500 text-white text-[10px] sm:text-xs font-black transition-colors">
              Resign
            </button>
          </div>
        )}

        {/* Collapsible Upper-Right Diplomacy & Scores Widget (strictly clear of bottom minimap & zoom buttons!) */}
        {gameState.status === 'PLAYING' && showDiplomacyWidget && hudSnap.diplomacyRows.length > 0 && (
          <div className="absolute top-2 right-12 sm:right-14 z-10 pointer-events-none">
            <DiplomacyScoresWidget
              rows={hudSnap.diplomacyRows}
              crownGuard={
                hudSnap.gameMode === 'crown_guard' ||
                hudSnap.victoryCondition === 'crown_guard'
              }
            />
          </div>
        )}

        {/* Non-blocking In-Game Cheat Console Overlay */}
        {gameState.status === 'PLAYING' &&
          hudSnap.allowCheats &&
          isCheatConsoleOpen &&
          !isGameMenuOpen &&
          worldRef.current && (
            <CheatConsolePanel
              onExecute={handleExecuteCheat}
              onClose={() => setIsCheatConsoleOpen(false)}
              revealActive={worldRef.current.cheatRevealMap}
              fogClearActive={worldRef.current.cheatClearFog}
              swiftBuildActive={worldRef.current.cheatSwiftBuild}
            />
          )}

        {/* Desktop Canvas Hover Tooltip with Color-Coded YOU / ALLY / ENEMY Pill & House Name */}
        {hoverInfo &&
          gameState.status === 'PLAYING' &&
          !isGameMenuOpen &&
          !hudSnap.placementType &&
          worldRef.current && (() => {
            const hf = getFaction(worldRef.current, hoverInfo.faction);
            const houseShort = hf ? HOUSE_DEFS[hf.house].shortName : 'Neutral';
            const leftPx = Math.min(
              Math.max(8, hoverInfo.x + 14),
              Math.max(8, canvasSizeRef.current.w - 220),
            );
            const topPx = Math.max(8, hoverInfo.y - 42);
            return (
              <div
                className="absolute z-20 pointer-events-none px-2.5 py-1 rounded-lg bg-[#1B150F]/95 border border-[#C89B49]/85 shadow-xl flex items-center gap-1.5 text-[11px] whitespace-nowrap"
                style={{left: `${leftPx}px`, top: `${topPx}px`}}>
                <DiplomacyBadgePill
                  world={worldRef.current}
                  faction={hoverInfo.faction}
                  compact
                />
                <span className="font-bold text-[#F5E6C8]">{hoverInfo.name}</span>
                <span className="text-[10px] text-[#A6947A]">· {houseShort}</span>
                {hoverInfo.maxHp < 9000 && (
                  <span className="text-[10px] text-emerald-300 font-semibold">
                    {hoverInfo.hp}/{hoverInfo.maxHp}
                  </span>
                )}
              </div>
            );
          })()}

        {/* Mobile Multi-Build Floating Pill Bar (appears above bottom dock while placing ANY building in Mobile UI!) */}
        {effectiveMobileUi &&
          gameState.status === 'PLAYING' &&
          hudSnap.placementType && (
            <div
              className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-[#1B150F]/95 border-2 border-[#C89B49] shadow-2xl pointer-events-auto max-w-[94%]"
              onPointerDown={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.preventDefault()}>
              <button
                type="button"
                onClick={() => {
                  setMobileMultiBuild((prev) => !prev);
                  gameAudio.playCrispClick();
                }}
                style={{WebkitTouchCallout: 'none', WebkitUserSelect: 'none'}}
                className={`min-h-[44px] px-3.5 py-1.5 rounded-full border-2 font-black text-xs whitespace-nowrap active:scale-95 transition-colors ${
                  mobileMultiBuild
                    ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                    : 'bg-[#241C14] border-[#B48A3E]/80 text-[#FDE68A]'
                }`}>
                Multi-Build: {mobileMultiBuild ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={handleCancelPlacement}
                style={{WebkitTouchCallout: 'none', WebkitUserSelect: 'none'}}
                className="min-h-[44px] px-3.5 py-1.5 rounded-full border-2 border-slate-500 bg-[#2E2318] hover:bg-[#362B20] text-white font-black text-xs whitespace-nowrap active:scale-95 transition-colors">
                Done
              </button>
            </div>
          )}

        {/* Landscape Mobile Pan Mode vs. Box Select Pill (Portrait integrates [Pan / Box] into its bottom Quick-Action Bar) */}
        {!isPortrait && effectiveMobileUi && gameState.status === 'PLAYING' && !hudSnap.placementType && (
          <div
            className="absolute bottom-3 left-8 z-20 flex items-center pointer-events-auto"
            onPointerDown={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}>
            <button
              type="button"
              onClick={() => {
                setTouchDragMode((m) => (m === 'pan' ? 'select' : 'pan'));
                gameAudio.playCrispClick();
              }}
              style={{WebkitTouchCallout: 'none', WebkitUserSelect: 'none'}}
              className={`min-h-[44px] px-3.5 py-2 rounded-full border-2 font-black text-xs tracking-wide shadow-xl touch-none select-none active:scale-95 transition-all flex items-center gap-2 ${
                touchDragMode === 'select'
                  ? 'bg-[#8F261A] border-[#E6C272] text-[#FFF6DC]'
                  : 'bg-[#1A140E]/92 border-[#C89B49] text-[#FDE68A]'
              }`}>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  touchDragMode === 'select' ? 'bg-[#17110B]' : 'bg-[#E8C87A]'
                }`}
              />
              <span>{touchDragMode === 'select' ? 'Box Select' : 'Pan Mode'}</span>
            </button>
          </div>
        )}

        {/* Compact + / - Camera Zoom Buttons (anchored top-right of canvas, zero bottom-corner overlap) */}
        {gameState.status === 'PLAYING' && (
          <div className="absolute top-2 right-2 z-10 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => handleZoomStep(1)}
              aria-label="Zoom In"
              title="Zoom In"
              className={`${
                effectiveMobileUi ? 'w-11 h-11' : 'w-8 h-8'
              } rounded-lg bg-[#1A140E]/85 hover:bg-[#2E2318] border border-[#B48A3E]/80 text-[#FDE68A] font-black text-base flex items-center justify-center shadow-md active:scale-95 transition-transform`}>
              +
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep(-1)}
              aria-label="Zoom Out"
              title="Zoom Out"
              className={`${
                effectiveMobileUi ? 'w-11 h-11' : 'w-8 h-8'
              } rounded-lg bg-[#1A140E]/85 hover:bg-[#2E2318] border border-[#B48A3E]/80 text-[#FDE68A] font-black text-base flex items-center justify-center shadow-md active:scale-95 transition-transform`}>
              &minus;
            </button>
          </div>
        )}

        <canvas
          ref={canvasRef}
          onPointerDown={onCanvasPointerDown}
          onPointerMove={onCanvasPointerMove}
          onPointerUp={onCanvasPointerUp}
          onPointerCancel={(e) => {
            clearEdgePan(true);
            onCanvasPointerUp(e);
          }}
          onPointerLeave={() => {
            setHoverInfo(null);
            clearEdgePan(true);
          }}
          onMouseLeave={() => {
            setHoverInfo(null);
            clearEdgePan(true);
          }}
          onWheel={onCanvasWheel}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
            touchAction: 'none',
          }}
          className={`w-full h-full block touch-none select-none ${
            hudSnap.commandMode !== 'none' || hudSnap.placementType ? 'cursor-crosshair' : ''
          }`}
        />
      </div>

      {/* ADAPTIVE PORTRAIT CONTEXTUAL DRAWER / LANDSCAPE 3-SECTION COMMAND CONSOLE */}
      {gameState.status === 'PLAYING' && worldRef.current && (
        <BottomConsole
          world={worldRef.current}
          snapshot={hudSnap}
          minimapCanvasRef={minimapRef}
          buildTab={buildTab}
          setBuildTab={setBuildTab}
          onStartPlacement={handleStartPlacement}
          onCancelPlacement={handleCancelPlacement}
          onTrainUnit={handleTrainUnit}
          onResearchTech={handleResearchTech}
          onAdvanceEra={handleAdvanceEra}
          onRallyHorn={handleRallyHorn}
          onActivateSpyNetwork={handleActivateSpyNetwork}
          onUngarrison={handleUngarrison}
          onTrade={handleTrade}
          onSetStance={handleSetStance}
          onSetFormation={handleSetFormation}
          onSetCommandMode={handleSetCommandMode}
          onTriggerGarrison={handleTriggerGarrison}
          onToggleGateLock={handleToggleGateLock}
          onSetMinimapFilter={handleSetMinimapFilter}
          onToggleDiplomacyColors={handleToggleDiplomacyColors}
          onToggleFlareMode={handleToggleFlareMode}
          onTogglePack={handleTogglePack}
          onToggleAutoScout={handleToggleAutoScoutSelected}
          onDetonatePowderSkiff={handleDetonatePowderSkiff}
          onUngarrisonRam={handleUngarrisonRam}
          onUnloadBarge={handleUnloadBarge}
          onScuttle={handleScuttle}
          onSelectSingleUnit={handleSelectSingleUnit}
          onMinimapPointer={onMinimapPointer}
          showTouchControls={effectiveMobileUi}
          isPortrait={isPortrait}
          touchDragMode={touchDragMode}
          onToggleTouchDragMode={() => {
            setTouchDragMode((m) => (m === 'pan' ? 'select' : 'pan'));
            gameAudio.playCrispClick();
          }}
          onJumpToKeep={jumpToKeepHall}
          onCycleIdleSettler={cycleIdleSettler}
          onSelectAllMilitary={handleSelectAllMilitary}
          onToggleKeepRallyHorn={handleToggleKeepRallyHorn}
          onClearSelection={handleClearSelection}
          portraitMinimapExpanded={portraitMinimapExpanded}
          onTogglePortraitMinimap={() => {
            setPortraitMinimapExpanded((prev) => !prev);
            gameAudio.playCrispClick();
          }}
        />
      )}

      {/* ================================================================= */}
      {/* ROOT-MOUNTED OVERLAYS (START, GAME MENU, HOW TO PLAY, POST-GAME)  */}
      {/* ================================================================= */}

      {/* IN-GAME MULTIPLAYER CHAT DRAWER */}
      {gameState.status === 'PLAYING' && mpRole !== 'offline' && isMpChatOpen && (
        <div
          className="fixed left-3 bottom-36 sm:bottom-44 z-30 w-72 sm:w-80 bg-[#1B150F]/95 border border-[#B48A3E]/85 rounded-xl shadow-2xl p-2.5 flex flex-col gap-1.5"
          style={{touchAction: 'pan-y'}}>
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-black text-[#E8C87A] border-b border-[#4D3D2D] pb-1">
            <span>
              Online Room {mpRoomCode} · {mpRole === 'host' ? 'Host' : 'Player'}
            </span>
            <button
              type="button"
              onClick={() => setIsMpChatOpen(false)}
              className="text-[#A6947A] hover:text-white px-1">
              ✕
            </button>
          </div>
          <div className="max-h-36 overflow-y-auto flex flex-col gap-1 text-xs">
            {mpChat.length === 0 ? (
              <span className="text-[#84735D] italic text-[11px]">No messages yet...</span>
            ) : (
              mpChat.slice(-16).map((c) => (
                <div key={c.id} className="leading-snug break-words">
                  <span className="font-bold" style={{color: c.color}}>
                    {c.sender}:
                  </span>{' '}
                  <span className="text-slate-100">{c.text}</span>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!mpChatDraft.trim()) return;
              mpManagerRef.current?.sendChat(mpChatDraft, worldRef.current);
              setMpChatDraft('');
            }}
            className="flex items-center gap-1">
            <input
              type="text"
              value={mpChatDraft}
              onChange={(e) => setMpChatDraft(e.target.value)}
              placeholder="Message room..."
              maxLength={180}
              autoFocus
              className="flex-1 min-h-[30px] rounded bg-[#241C14] border border-[#634F3A] text-[#F5E6C8] text-xs px-2 focus:outline-none focus:border-[#E6C272]"
            />
            <button
              type="submit"
              className="min-h-[30px] px-2.5 rounded bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] text-xs font-black">
              Send
            </button>
          </form>
        </div>
      )}

      {/* CLIENT RECONNECT OVERLAY */}
      {gameState.status === 'PLAYING' &&
        mpRole === 'client' &&
        mpStatus === 'reconnecting' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reconnecting to Host"
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-gradient-to-b from-[#1A1511] to-[#130F0B] border-2 border-[#C89B49] rounded-xl p-5 shadow-2xl flex flex-col items-center text-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-[#E6C272] border-t-transparent animate-spin" />
              <h2
                className="text-lg font-black text-[#FDE047] tracking-wider"
                style={{fontFamily: THEME.fontDisplay}}>
                Connection to the Host lost
              </h2>
              <p className="text-xs text-[#EAE0CC]">
                Reconnecting… attempt {Math.max(1, mpReconnectAttempt)}/10
              </p>
              <button
                type="button"
                onClick={() => {
                  mpManagerRef.current?.leave(true);
                  setIsGameMenuOpen(false);
                  setGameState((prev) => ({...prev, status: 'START'}));
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] text-xs font-black">
                Return to Main Hall
              </button>
            </div>
          </div>
        )}

      {/* MULTI-FACTION PRE-GAME SKIRMISH SETUP LOBBY */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <PreGameLobbyModal
          settings={matchSettings}
          onUpdateSettings={handleUpdateSettings}
          onSelectGameModePreset={handleSelectGameModePreset}
          savedMatch={savedMatch}
          onStartMatch={initGame}
          onResumeSavedMatch={handleResumeSavedMatch}
          onOpenHowToPlay={() => setIsHowToPlayOpen(true)}
          isFullscreen={isFullscreenActive}
          onToggleFullscreen={handleToggleFullscreen}
          mpRole={mpRole}
          mpStatus={mpStatus}
          mpRoomCode={mpRoomCode}
          mpRoomTitle={mpRoomTitle}
          mpIsPublic={mpIsPublic}
          mpPeers={mpPeers}
          mpLocalSlotIndex={mpLocalSlotIndex}
          mpChat={mpChat}
          mpError={mpError}
          mpPlayerName={mpPlayerName}
          mpJoinCode={mpJoinCode}
          lastRoom={lastRoom}
          onMpPlayerNameChange={(name) => {
            setMpPlayerName(name);
            try {
              window.localStorage?.setItem('sv_player_name', name);
            } catch {
              // Ignore storage quota errors
            }
          }}
          onMpJoinCodeChange={setMpJoinCode}
          onMpHostRoom={(opts) => {
            void mpManagerRef.current?.hostRoom(
              mpPlayerName,
              matchSettingsRef.current,
              opts,
            );
          }}
          onMpJoinRoom={(code) => {
            void mpManagerRef.current?.joinRoom(code ?? mpJoinCode, mpPlayerName);
          }}
          onMpLeaveRoom={() => {
            mpManagerRef.current?.leave(true);
          }}
          onMpSetVisibility={(pub) => {
            mpManagerRef.current?.setRoomVisibility(pub);
          }}
          onMpRejoinLast={() => {
            const lr = getLastRoom();
            if (lr) {
              void mpManagerRef.current?.joinRoom(lr.code, mpPlayerName);
            }
          }}
          onMpSendChat={(text) => {
            mpManagerRef.current?.sendChat(text, worldRef.current);
          }}
          onMpClientSlotUpdate={(patch) => {
            mpManagerRef.current?.sendSlotUpdate(patch);
          }}
          netKind={netKind}
          onNetKindChange={switchNetKind}
        />
      )}

      {/* IN-GAME PAUSE & OPTIONS MODAL (keeps gameState.status === 'PLAYING') */}
      {gameState.status === 'PLAYING' && isGameMenuOpen && (
        <PauseOptionsModal
          onResume={() => setIsGameMenuOpen(false)}
          mapType={hudSnap.mapType}
          mapWidth={hudSnap.mapWidth}
          mapHeight={hudSnap.mapHeight}
          uiMode={uiMode}
          onChangeUiMode={setUiMode}
          healthBarMode={healthBarMode}
          onChangeHealthBarMode={(mode) => {
            setHealthBarMode(mode);
            if (worldRef.current) worldRef.current.healthBarMode = mode;
          }}
          autoReseedCroplands={autoReseedCroplands}
          onToggleAutoReseed={() => {
            setAutoReseedCroplands((prev) => {
              const next = !prev;
              if (worldRef.current) worldRef.current.autoReseedCroplands = next;
              return next;
            });
          }}
          showTerrainGrid={showTerrainGrid}
          onToggleTerrainGrid={() => {
            setShowTerrainGrid((prev) => {
              const next = !prev;
              if (worldRef.current) worldRef.current.showTerrainGrid = next;
              return next;
            });
          }}
          edgePanEnabled={edgePanEnabled}
          onToggleEdgePan={() => {
            setEdgePanEnabled((prev) => {
              const next = !prev;
              if (!next) edgePanRef.current = {x: 0, y: 0};
              return next;
            });
          }}
          onTriggerAutoScout={() => {
            handleToggleAutoScoutAll();
            setIsGameMenuOpen(false);
          }}
          allowCheats={hudSnap.allowCheats}
          fullMapRevealed={Boolean(
            worldRef.current?.cheatRevealMap && worldRef.current?.cheatClearFog,
          )}
          onToggleFullMapReveal={() => {
            if (!worldRef.current) return;
            sendOrRunCmd({kind: 'toggleFullMapReveal'}, () => {
              if (!worldRef.current) return;
              toggleFullMapReveal(worldRef.current);
              setHudSnap(makeHudSnapshot(worldRef.current));
            });
          }}
          sfxVolume={sfxVolume}
          onChangeSfxVolume={(v) => {
            setSfxVolume(v);
            gameAudio.setVolume(v);
            if (isSfxMuted && v > 0) {
              setIsSfxMuted(false);
              gameAudio.setMuted(false);
            }
          }}
          isSfxMuted={isSfxMuted}
          onToggleSfxMute={() => {
            const muted = gameAudio.toggleMute();
            setIsSfxMuted(muted);
          }}
          musicVolume={musicVolume}
          onChangeMusicVolume={(v) => {
            setMusicVolume(v);
            if (isMusicMuted && v > 0) setIsMusicMuted(false);
          }}
          isMusicMuted={isMusicMuted}
          onToggleMusicMute={() => setIsMusicMuted((prev) => !prev)}
          assistOn={assistOn}
          onToggleAssist={() => setAssistOn((prev) => !prev)}
          savedMatch={savedMatch}
          saveStatusMsg={saveStatusMsg}
          onSaveMatch={handleSaveMatch}
          onResumeSavedMatch={handleResumeSavedMatch}
          onTryAgain={() => {
            setIsGameMenuOpen(false);
            startRun(gameStateRef.current.level, levelStartScoreRef.current);
          }}
          onOpenHowToPlay={() => setIsHowToPlayOpen(true)}
          onQuitToMenu={() => {
            if (mpRoleRef.current !== 'offline') {
              mpManagerRef.current?.leave(true);
            }
            setIsGameMenuOpen(false);
            setIsHowToPlayOpen(false);
            setIsCheatConsoleOpen(false);
            setIsAlliesMenuOpen(false);
            setSavedMatch(getSavedMatchSummary());
            setGameState((prev) => ({...prev, status: 'START'}));
          }}
        />
      )}

      {/* HOW TO PLAY OVERLAY (zIndex above Game Menu) */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={60}>
          <div
            style={{touchAction: 'pan-y'}}
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1B150F] border-2 border-[#B48A3E] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-[#F5E6C8]">
            <div className="w-full flex items-center justify-between">
              <h2
                className="text-xl sm:text-2xl font-bold text-[#EAB308]"
                style={{fontFamily: THEME.fontDisplay}}>
                FIELD MANUAL
              </h2>
              <button
                onClick={() => setIsHowToPlayOpen(false)}
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#2E2318] border border-[#634F3A] flex items-center justify-center text-white hover:bg-[#362B20]">
                <X size={20} />
              </button>
            </div>

            <div className="w-full flex flex-col gap-2 text-xs text-[#EAE0CC] bg-[#241C14] border border-[#4D3D2D] rounded-lg p-3">
              <div>
                <span className="font-bold text-[#E8C87A]">Objective: </span>
                Lead your chosen House across 4 Eras, train Citadel Unique Units, and break the rival House&apos;s strongholds and armies.
              </div>
              <div>
                <span className="font-bold text-[#FDE68A]">Controls, Multi-Build &amp; Diplomacy: </span>
                {isMobile
                  ? 'Tap to select units or buildings (double-tap matching units/buildings). Tap ground/targets to move, gather, build, attack, garrison, or board/unload Transport Barges. While placing structures, toggle [Multi-Build: ON] to stamp rows of Cottages, Croplands, or drag-line Walls before tapping Done! Tap the Shield icon beside the Minimap to toggle Diplomacy Colors (You: Teal, Allies: Gold, Enemies: Red).'
                  : 'Pan camera with WASD / Arrows, Middle-Mouse drag, Space+Left-Drag, or Minimap click/drag. Hold Ctrl or Shift while placing ANY building to chain foundations sequentially on selected Settlers, or click-and-drag Timber Fences / Fortress Walls in a straight or L-shaped line! Press Alt+G (or click the Minimap Shield icon) to toggle Diplomacy Colors. Hotkeys: H Keep Hall, Space Center Selection, (.) Idle Settler, (,) Idle Military, B/V Build Tabs, A Attack-Move, Z Patrol, G Garrison, F / Alt+Click Flare, K Sovereign, Del Scuttle, F3 Live Pause, P/Esc Options, Ctrl+1–9 control groups.'}
              </div>
              <div>
                <span className="font-bold text-[#FB923C]">Victory, Treaties, QoL &amp; Save: </span>
                Win by Conquest, Time Limit score, Crown Guard, or Standard Victory (hold all 5 Golden Crownstones or defend a Sovereign-Era Grand Monument for 200s!). Press Esc or P to pause, tune Health Bars, Terrain Grid, Auto-Reseed Croplands, Auto-Scout, Audio sliders, or Save &amp; Resume your match locally.
              </div>
            </div>

            <button
              autoFocus
              onClick={() => setIsHowToPlayOpen(false)}
              className="w-full min-h-[48px] rounded-lg bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] font-black text-sm sm:text-base transition-colors">
              CLOSE MANUAL
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* POST-GAME VICTORY / DEFEAT MULTI-FACTION STATISTICS OVERLAY */}
      {(gameState.status === 'VICTORY' || gameState.status === 'GAME_OVER') &&
        worldRef.current && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Match Statistics"
            data-overlay-container=""
            data-playground-modal="true"
            style={{touchAction: 'pan-y'}}
            className={`absolute inset-0 z-50 overflow-y-auto ${
              gameState.status === 'VICTORY' ? 'bg-emerald-950/80' : 'bg-red-950/80'
            }`}>
            <div className="min-h-full flex flex-col items-center p-2 sm:p-4">
              <div className="m-auto w-full max-w-2xl flex flex-col items-center">
                <PostGameStatsCard
                  world={worldRef.current}
                  victory={gameState.status === 'VICTORY'}
                  onPlayAgain={gameState.status === 'VICTORY' ? resetGame : initGame}
                  onMainMenu={() => {
                    setSavedMatch(getSavedMatchSummary());
                    setGameState((prev) => ({...prev, status: 'START'}));
                  }}
                />
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
