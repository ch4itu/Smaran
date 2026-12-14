// tslint:disable
/* eslint-disable */
import {
  Gamepad,
  Home,
  Info,
  Play,
  RotateCw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {
  useSyncExternalStore,useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AstrolabeRollButton,
  FactionSigil,
  OrnateFrame,
  RelicButton,
  UI_CHROME,
} from './BespokeChrome';
import {
  applyForgeSignature,
  BOARD_SKIN_ORDER,
  BOARD_SKINS,
  createRandomForgeSignature,
  DICE_STYLE_ORDER,
  DICE_STYLES,
  getConfig,
  LEVEL_INFO,
  MUSIC_CATALOG,
  MUSIC_TRACK_ORDER,
  PIECE_STYLE_ORDER,
  PIECE_STYLES,
  playThemeSfx,
  THEME,
  TOTAL_LEVELS,
} from './constants';
import {Game, type GameActionBridge, type StudioPreviewMode} from './Game';
import {createInitialInputSnapshot, type InputSnapshot} from './input';
import {
  type CustomizeTab,
  DiceFacePreviewSvg,
  SkinBoardThumbnail,
  StyleStudioDrawer,
  TokenPreviewSvg,
} from './StudioPreviews';
import type {
  BoardSkinId,
  CameraPreset,
  DiceStyleId,
  ForgeSignature,
  LudoHudSnapshot,
  MusicTrackId,
  PieceStyleId,
  TouchState,
} from './types';
import BackgroundMusic from './utils/BackgroundMusic';
import {AccountLine, LeaderboardPanel, OnlinePanel, RelicLine, SignInPanel} from './OnlinePanels';
import {Online} from './online';
import {Market} from './market';
import {MarketPanel} from './MarketPanel';
import {
  gameAudio,
  type GameState,
  MenuOverlay,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

const createTouchState = (usingTouch = isCoarsePointer()): TouchState => ({
  stickX: 0,
  stickY: 0,
  stickActive: false,
  held: {},
  taps: {},
  usingTouch,
});

/** Follows latest input source: touch/pen vs mouse/keyboard without gating keyboard. */
function useTouchMode(touch: React.MutableRefObject<TouchState>): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer);

  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer();
    let deferredTouch: boolean | null = null;
    let flushTimer = 0;

    const clearDeferred = () => {
      deferredTouch = null;
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flushTimer = 0;
      }
    };
    const clearActiveTouches = () => {
      Object.assign(touch.current, {
        stickX: 0,
        stickY: 0,
        stickActive: false,
        held: {},
        taps: {},
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      touch.current.usingTouch = isTouch;
      if (!isTouch) clearActiveTouches();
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
      setShowTouchControls(isTouch);
    };

    const flushNow = () => {
      if (deferredTouch === null) return;
      const next = deferredTouch;
      clearDeferred();
      if (!next) clearActiveTouches();
      setShowTouchControls(next);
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
      touch.current.usingTouch = false;
      clearActiveTouches();
      setShowTouchControls(false);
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
  }, [touch]);

  return showTouchControls;
}

function useTouchReset(
  touch: React.MutableRefObject<TouchState>,
  resetKey?: unknown,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
) {
  useEffect(() => {
    touch.current = createTouchState(touch.current.usingTouch);
  }, [touch, resetKey, isGameMenuOpen]);

  useEffect(() => {
    if (showTouchControls === false) {
      touch.current = createTouchState(touch.current.usingTouch);
    }
  }, [touch, showTouchControls]);

  useEffect(() => {
    const reset = () => {
      touch.current = createTouchState(touch.current.usingTouch);
    };
    const onVisibility = () => {
      if (document.hidden) reset();
    };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [touch]);
}

const INITIAL_HUD: LudoHudSnapshot = {
  currentTurn: 0,
  phase: 'WAIT_ROLL',
  diceValue: 6,
  consecutiveSixes: 0,
  homeCounts: [0, 0, 0, 0],
  bannerText: 'Roll whenever your die is free.',
  bannerTone: 'gold',
  legalPawnIndices: [],
  focusedPawnIndex: null,
  capturesByPlayer: 0,
  winnerFaction: null,
};

const CAMERA_ORDER: readonly CameraPreset[] = ['CLASSIC', 'TOP_DOWN', 'ACTION'];
const CAMERA_LABELS: Record<CameraPreset, string> = {
  CLASSIC: 'View',
  TOP_DOWN: 'Top',
  ACTION: 'Close',
};

export default function App() {
  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const isMobile = useIsMobile();
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
  const touchRef = useRef<TouchState>(createTouchState());
  const showTouchControls = useTouchMode(touchRef);
  const actionBridgeRef = useRef<GameActionBridge | null>(null);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(initialLevel, TOTAL_LEVELS);
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
    moves: 0,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [gameKey, setGameKey] = useState(0);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [customizeTab, setCustomizeTab] = useState<CustomizeTab>('skins');
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('CLASSIC');
  const [skinId, setSkinId] = useState<BoardSkinId>('mahogany');
  const [pieceStyle, setPieceStyle] = useState<PieceStyleId>('crown');
  const [diceStyleId, setDiceStyleId] = useState<DiceStyleId>('ivoryGold');
  const [musicTrackId, setMusicTrackId] =
    useState<MusicTrackId>('stadium_rush');
  const [forgeSignature, setForgeSignature] = useState<ForgeSignature | null>(
    null,
  );
  const [hoveredSkinId, setHoveredSkinId] = useState<BoardSkinId | null>(null);
  const [hoveredPieceStyle, setHoveredPieceStyle] =
    useState<PieceStyleId | null>(null);
  const [hoveredDiceStyleId, setHoveredDiceStyleId] =
    useState<DiceStyleId | null>(null);
  const [previewSpinNonce, setPreviewSpinNonce] = useState(0);
  const [previewBurstNonce, setPreviewBurstNonce] = useState(0);
  const [fastAi, setFastAi] = useState(false);
  const [hud, setHud] = useState<LudoHudSnapshot>(INITIAL_HUD);
  // Smaran and the online tables (online.ts)
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [signIn, setSignIn] = useState<{then: () => void} | null>(null);
  const [invite, setInvite] = useState('');
  const online = useSyncExternalStore(Online.subscribe, () => Online.inMatch);
  const market = useSyncExternalStore(Market.subscribe, () => Market.active);
  const [showControlHint, setShowControlHint] = useState(true);
  const [skinToast, setSkinToast] = useState<string | null>(null);

  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen);

  // Apply configured SFX default volume on boot
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
  }, []);

  // Load Google Fonts (Cinzel + Plus Jakarta Sans) cleanly in runtime head
  useEffect(() => {
    const id = 'gilded-ludo-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    void link; // fonts are inside the page
  }, []);

  // Auto-hide subtle non-blocking hint after 5 seconds of play
  useEffect(() => {
    if (gameState.status !== 'PLAYING') return;
    setShowControlHint(true);
    const id = window.setTimeout(() => setShowControlHint(false), 5000);
    return () => window.clearTimeout(id);
  }, [gameState.status, gameKey]);

  // Win / Level Complete / Defeat stingers
  useEffect(() => {
    if (gameState.status === 'GAME_OVER') gameAudio.playDefeatMotif();
    if (gameState.status === 'VICTORY') gameAudio.playVictoryFanfare();
    if (gameState.status === 'LEVEL_COMPLETE') gameAudio.playLevelUpStinger();
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey = ['PLAYING', 'PAUSED'].includes(gameState.status);
    (window as unknown as Record<string, unknown>).canHandleBackKey =
      canHandleBackKey;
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

  // an online match (created, joined, continued, watched or resumed after a reload) takes the table; leaving it goes back
  const wasOnline = useRef(false);
  useEffect(() => {
    if (online && !wasOnline.current) { setOnlineOpen(false); setIsGameMenuOpen(false); startRun(1, 0); }
    if (!online && wasOnline.current) { setGameState(prev => ({...prev, status: 'START'})); setOnlineOpen(true); }
    wasOnline.current = online;
  }, [online]);
  useEffect(() => {
    Online.boot().then(r => { if (r === 'invite') { setInvite(Online.inviteCode()); setOnlineOpen(true); } });
  }, []);

  // --- Game Init / Run Control ---
  const startRun = useCallback(
    (level: number, score: number) => {
      const clampedLevel = Math.max(1, Math.min(level, TOTAL_LEVELS));
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;
      Object.assign(sharedInputRef.current, createInitialInputSnapshot());
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsCustomizeOpen(false);
      setHud(INITIAL_HUD);
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLevel,
        score,
        moves: 0,
      }));
      setGameKey((prev) => prev + 1);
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

  const startNextLevel = useCallback(() => {
    const nextLvl = Math.min(gameStateRef.current.level + 1, TOTAL_LEVELS);
    startRun(nextLvl, gameStateRef.current.score);
  }, [startRun]);

  const cycleCamera = useCallback(() => {
    gameAudio.playCrispClick();
    setCameraPreset((prev) => {
      const idx = CAMERA_ORDER.indexOf(prev);
      return CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    });
  }, []);

  const selectTheme = useCallback((nextId: BoardSkinId, showToast = false) => {
    const cfg = BOARD_SKINS[nextId];
    playThemeSfx(nextId, 'themeSwitch');
    setForgeSignature(null);
    setSkinId(nextId);
    setPieceStyle(cfg.defaultPieceStyle);
    setDiceStyleId(cfg.defaultDiceStyle);
    setMusicTrackId(cfg.defaultMusicId);
    if (showToast) {
      const pieceName = PIECE_STYLES[cfg.defaultPieceStyle].name;
      const musicName = MUSIC_CATALOG[cfg.defaultMusicId].name;
      setSkinToast(`${cfg.name} · ${pieceName} · ${musicName}`);
    }
  }, []);

  const forgeUniqueSet = useCallback(() => {
    const randSkin =
      BOARD_SKIN_ORDER[Math.floor(Math.random() * BOARD_SKIN_ORDER.length)];
    const randPiece =
      PIECE_STYLE_ORDER[Math.floor(Math.random() * PIECE_STYLE_ORDER.length)];
    const randDice =
      DICE_STYLE_ORDER[Math.floor(Math.random() * DICE_STYLE_ORDER.length)];
    const randMusic =
      MUSIC_TRACK_ORDER[Math.floor(Math.random() * MUSIC_TRACK_ORDER.length)];
    const sig = createRandomForgeSignature();
    playThemeSfx(randSkin, 'themeSwitch');
    setSkinId(randSkin);
    setPieceStyle(randPiece);
    setDiceStyleId(randDice);
    setMusicTrackId(randMusic);
    setForgeSignature(sig);
    setPreviewSpinNonce((n) => n + 1);
    setPreviewBurstNonce((n) => n + 1);
    setSkinToast(
      `Forged ${sig.code} · ${PIECE_STYLES[randPiece].name} · ${DICE_STYLES[randDice].name}`,
    );
  }, []);

  const cycleSkin = useCallback(() => {
    const idx = BOARD_SKIN_ORDER.indexOf(skinId);
    const next = BOARD_SKIN_ORDER[(idx + 1) % BOARD_SKIN_ORDER.length];
    selectTheme(next, true);
  }, [selectTheme, skinId]);

  const cyclePieces = useCallback(() => {
    const idx = PIECE_STYLE_ORDER.indexOf(pieceStyle);
    const next = PIECE_STYLE_ORDER[(idx + 1) % PIECE_STYLE_ORDER.length];
    playThemeSfx(skinId, 'select');
    setPieceStyle(next);
    setSkinToast(`Tokens: ${PIECE_STYLES[next].name}`);
  }, [pieceStyle, skinId]);

  const cycleDice = useCallback(() => {
    const idx = DICE_STYLE_ORDER.indexOf(diceStyleId);
    const next = DICE_STYLE_ORDER[(idx + 1) % DICE_STYLE_ORDER.length];
    playThemeSfx(skinId, 'diceSettle');
    setDiceStyleId(next);
    setSkinToast(`Dice: ${DICE_STYLES[next].name}`);
  }, [diceStyleId, skinId]);

  const cycleMusic = useCallback(() => {
    const idx = MUSIC_TRACK_ORDER.indexOf(musicTrackId);
    const next = MUSIC_TRACK_ORDER[(idx + 1) % MUSIC_TRACK_ORDER.length];
    playThemeSfx(skinId, 'select');
    setMusicTrackId(next);
    setSkinToast(`Music: ${MUSIC_CATALOG[next].name}`);
  }, [musicTrackId, skinId]);

  useEffect(() => {
    if (!skinToast) return;
    const id = window.setTimeout(() => setSkinToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [skinToast]);

  // Mandatory Escape toggle for Game Menu + discrete 1-4 / C / K / P / D / M shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (isCustomizeOpen) {
          e.preventDefault();
          setHoveredSkinId(null);
          setHoveredPieceStyle(null);
          setHoveredDiceStyleId(null);
          setIsCustomizeOpen(false);
          return;
        }
        if (isHowToPlayOpen) {
          e.preventDefault();
          setIsHowToPlayOpen(false);
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          e.preventDefault();
          setIsGameMenuOpen((open) => !open);
          return;
        }
      }
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        isCustomizeOpen
      ) {
        return;
      }
      if (e.key === 'c' || e.key === 'C') {
        cycleCamera();
      } else if (e.key === 'k' || e.key === 'K') {
        cycleSkin();
      } else if (e.key === 'p' || e.key === 'P') {
        cyclePieces();
      } else if (e.key === 'd' || e.key === 'D') {
        cycleDice();
      } else if (e.key === 'm' || e.key === 'M') {
        cycleMusic();
      } else if (e.key >= '1' && e.key <= '4') {
        actionBridgeRef.current?.selectPawnByIndex(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cycleCamera,
    cycleDice,
    cycleMusic,
    cyclePieces,
    cycleSkin,
    isCustomizeOpen,
    isGameMenuOpen,
    isHowToPlayOpen,
  ]);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is present in URL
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

  const isPaused = isGameMenuOpen || isHowToPlayOpen || isCustomizeOpen;
  const isMusicPlaying =
    (['PLAYING', 'LEVEL_COMPLETE'].includes(gameState.status) &&
      !isGameMenuOpen &&
      !isHowToPlayOpen) ||
    isCustomizeOpen;

  const previewSkinId = isCustomizeOpen ? (hoveredSkinId ?? skinId) : skinId;
  const previewPieceStyle = isCustomizeOpen
    ? (hoveredPieceStyle ??
      (hoveredSkinId
        ? BOARD_SKINS[hoveredSkinId].defaultPieceStyle
        : pieceStyle))
    : pieceStyle;
  const previewDiceStyleId = isCustomizeOpen
    ? (hoveredDiceStyleId ??
      (hoveredSkinId
        ? BOARD_SKINS[hoveredSkinId].defaultDiceStyle
        : diceStyleId))
    : diceStyleId;
  const previewMode: StudioPreviewMode = isCustomizeOpen
    ? customizeTab
    : 'none';

  const activeFaction = THEME.factions[hud.currentTurn];
  const activeSkin = useMemo(
    () =>
      ({
        ...applyForgeSignature(
          BOARD_SKINS[previewSkinId],
          hoveredSkinId ? null : forgeSignature,
        ),
        ...UI_CHROME,
      }),
    [previewSkinId, hoveredSkinId, forgeSignature],
  );
  const committedSkin = useMemo(
    () => ({...applyForgeSignature(BOARD_SKINS[skinId], forgeSignature), ...UI_CHROME}),
    [skinId, forgeSignature],
  );
  const activeDiceStyle = DICE_STYLES[previewDiceStyleId];
  const activeMusic = MUSIC_CATALOG[musicTrackId];
  const currentLvlInfo =
    LEVEL_INFO[Math.max(0, Math.min(gameState.level, TOTAL_LEVELS) - 1)];

  const canPlayerRoll =
    gameState.status === 'PLAYING' &&
    !isPaused &&
    hud.currentTurn === 0 &&
    hud.phase === 'WAIT_ROLL';

  const isPlayerSelecting =
    gameState.status === 'PLAYING' &&
    !isPaused &&
    hud.currentTurn === 0 &&
    hud.phase === 'SELECT_PAWN';

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none bg-[#22120c] text-amber-50 select-none"
      style={{fontFamily: THEME.fontBody}}>
      <BackgroundMusic
        url={activeMusic.url}
        isPlaying={isMusicPlaying}
        isMuted={musicMuted}
        volume={getConfig('defaultMusicVolume')}
      />

      {/* === STABLE FULL-VIEWPORT 3D CANVAS (Never resizes or shifts when HUD bars/menus change!) === */}
      <div className="absolute inset-0 overflow-hidden">
        <Game
          key={gameKey}
          gameState={gameState}
          setGameState={setGameState}
          gameStateRef={gameStateRef}
          externalInputRef={sharedInputRef}
          touchRef={touchRef}
          isPaused={isPaused}
          cameraPreset={cameraPreset}
          skinId={previewSkinId}
          forgeSignature={hoveredSkinId ? null : forgeSignature}
          pieceStyle={previewPieceStyle}
          diceStyleId={previewDiceStyleId}
          previewMode={previewMode}
          previewSpinNonce={previewSpinNonce}
          previewBurstNonce={previewBurstNonce}
          aiSpeedMultiplier={fastAi ? 1.85 : 1.0}
          assistOnRef={assistOnRef}
          actionBridgeRef={actionBridgeRef}
          onHudUpdate={setHud}
        />
      </div>

      {/* === BESPOKE CELESTIAL RELIC TOP HUD RIBBON (Skin-reactive metallic chrome, fixed-width pills, zero wrap jitter) === */}
      {gameState.status === 'PLAYING' && (
        <div className="absolute top-0 inset-x-0 z-20 flex flex-col items-center pointer-events-none">
          <header
            className="pointer-events-auto w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 backdrop-blur-md"
            style={{
              background: `linear-gradient(180deg, rgba(16,8,6,0.95) 0%, rgba(24,12,8,0.88) 100%)`,
              borderBottom: `1.5px solid ${activeSkin.metalTrimColor}88`,
            }}>
            {/* Left-grouped engraved relics + quick controls */}
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
              {/* Chamfered Level + Score Relic Plaque */}
              <div
                className="min-w-[68px] flex items-center justify-center gap-1.5 px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold whitespace-nowrap tabular-nums"
                style={{
                  clipPath:
                    'polygon(6px 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 6px 100%, 0 50%)',
                  backgroundColor: 'rgba(38, 19, 12, 0.95)',
                  border: `1px solid ${activeSkin.metalTrimColor}66`,
                  color: activeSkin.metalTrimLight,
                }}>
                <span className="text-amber-50">
                  {online && Online.state.t ? `Code ${Online.state.t.idx}-${Online.state.t.match}` : market ? 'Market Ludo' : 'Vs bots'}
                </span>
              </div>

              {/* Fixed-Width 4-Faction Engraved Sigil Roster (never shifts layout on turn change!) */}
              <div
                className="flex items-center gap-0.5 px-1 py-0.5 text-[10px] sm:text-xs font-bold whitespace-nowrap tabular-nums"
                style={{
                  backgroundColor: 'rgba(12, 6, 4, 0.9)',
                  border: `1px solid ${activeSkin.metalTrimColor}44`,
                }}>
                {THEME.factions.map((f) => {
                  const seat = (f.id + (hud.me ?? 0)) % 4;
                  const isTurn = hud.me === seat || (!online && seat === 0);
                  const col = activeSkin.factionColors[seat].primary;
                  const last = hud.rolls?.[seat];
                  return (
                    <div
                      key={f.id}
                      title={`${hud.names?.[seat] ?? f.name} · last roll ${last ?? '-'} · ${hud.homeCounts[seat]}/4 home`}
                      className={`w-11 sm:w-12 justify-center flex items-center gap-0.5 py-0.5 transition-colors ${
                        isTurn ? 'text-white shadow-sm' : 'text-stone-400 opacity-75'
                      }`}
                      style={
                        isTurn
                          ? {
                              clipPath:
                                'polygon(4px 0, calc(100% - 4px) 0, 100% 50%, calc(100% - 4px) 100%, 4px 100%, 0 50%)',
                              backgroundColor: col,
                            }
                          : undefined
                      }>
                      <FactionSigil
                        faction={seat as FactionId}
                        color={isTurn ? '#fef08a' : col}
                        size={11}
                      />
                      <span className="text-[10px]">
                        {hud.homeCounts[seat]}
                      </span>
                      {last ? <span className="text-[11px] leading-none opacity-90">{'⚀⚁⚂⚃⚄⚅'[last - 1]}</span> : null}
                    </div>
                  );
                })}
              </div>

              {/* Etched Chamfered Tabletop Controls (zero overlap with Cast Die!) */}
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                <button
                  type="button"
                  aria-label="Change the table look"
                  title={`Look · ${activeSkin.name} (Keys K/P/D/M)`}
                  onClick={() => {
                    playThemeSfx(skinId, 'select');
                    setIsCustomizeOpen(true);
                  }}
                  className="px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap text-amber-50 hover:text-white"
                  style={{
                    clipPath:
                      'polygon(5px 0, calc(100% - 5px) 0, 100% 50%, calc(100% - 5px) 100%, 5px 100%, 0 50%)',
                    backgroundColor: 'rgba(42, 22, 14, 0.95)',
                    border: `1px solid ${activeSkin.metalTrimColor}80`,
                  }}>
                  <span
                    className="w-2.5 h-2.5 rotate-45 border border-white/80 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${activeSkin.swatchPrimary} 50%, ${activeSkin.swatchAccent} 50%)`,
                    }}
                  />
                  <span>Look</span>
                </button>

                {online && Online.state.t?.phase === 'lobby' && (
                  <button type="button" id="olShare" onClick={() => { gameAudio.playCrispClick(); Online.share(); }}
                    className="px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold text-amber-50 whitespace-nowrap"
                    style={{clipPath: 'polygon(4px 0, calc(100% - 4px) 0, 100% 50%, calc(100% - 4px) 100%, 4px 100%, 0 50%)', backgroundColor: 'rgba(42, 22, 14, 0.95)', border: `1px solid ${activeSkin.metalTrimColor}80`}}>
                    Copy invite
                  </button>
                )}

                <button
                  type="button"
                  aria-label="Switch Camera Angle"
                  title="Cycle Camera View (Key C)"
                  onClick={cycleCamera}
                  className="w-9 py-0.5 text-[10px] sm:text-xs font-extrabold text-center transition-colors whitespace-nowrap text-amber-50"
                  style={{
                    clipPath:
                      'polygon(4px 0, calc(100% - 4px) 0, 100% 50%, calc(100% - 4px) 100%, 4px 100%, 0 50%)',
                    backgroundColor: 'rgba(42, 22, 14, 0.95)',
                    border: `1px solid ${activeSkin.metalTrimColor}80`,
                  }}>
                  {CAMERA_LABELS[cameraPreset]}
                </button>
              </div>
            </div>

            {/* Top-Right Exclusively Reserved for Game Menu Button */}
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(true);
              }}
              className="shrink-0 ml-auto px-3 py-1 text-xs font-extrabold flex items-center gap-1 transition-colors pointer-events-auto text-amber-50 hover:text-white"
              style={{
                clipPath:
                  'polygon(6px 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 6px 100%, 0 50%)',
                background: `linear-gradient(135deg, ${activeSkin.metalTrimColor}44, rgba(32,16,10,0.95))`,
                border: `1px solid ${activeSkin.metalTrimLight}88`,
              }}>
              <Settings size={13} />
              <span>Menu</span>
            </button>
          </header>

          {/* Winged Chamfered Active-Faction Crest Banner */}
          {!isPaused && (
            <div className="mt-1.5 px-3 max-w-full flex justify-center">
              <div
                className="px-5 py-1.5 justify-center text-[11px] sm:text-xs font-bold tracking-wide shadow-lg backdrop-blur-md flex items-center gap-2 transition-colors max-w-full"
                style={{
                  clipPath:
                    'polygon(12px 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 12px 100%, 0 50%)',
                  backgroundColor: skinToast
                    ? 'rgba(22, 14, 34, 0.94)'
                    : 'rgba(18, 9, 6, 0.92)',
                  border: `1.5px solid ${
                    skinToast
                      ? activeSkin.metalTrimLight
                      : activeSkin.factionColors[hud.currentTurn].light
                  }`,
                  color: skinToast ? activeSkin.metalTrimLight : '#fffbeb',
                }}>
                {!skinToast && (
                  <span
                    className="px-2 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-white flex items-center gap-1 shrink-0"
                    style={{
                      clipPath:
                        'polygon(5px 0, calc(100% - 5px) 0, 100% 50%, calc(100% - 5px) 100%, 5px 100%, 0 50%)',
                      backgroundColor:
                        activeSkin.factionColors[hud.currentTurn].primary,
                    }}>
                    <FactionSigil
                      faction={hud.currentTurn}
                      color="#fef08a"
                      size={11}
                    />
                    <span>{online && Online.state.seat === null ? 'WATCHING' : 'YOU'}</span>
                  </span>
                )}
                <span className="text-center leading-snug">
                  {skinToast ? skinToast : hud.bannerText}
                </span>
                {!skinToast && (
                  <DiceFacePreviewSvg
                    value={hud.diceValue}
                    diceStyle={activeDiceStyle}
                    size={16}
                  />
                )}
              </div>
            </div>
          )}

          {/* Brief Auto-Hiding Control Hint */}
          {!isPaused && showControlHint && (
            <div className="mt-1 px-4 flex justify-center">
              <div className="px-2.5 py-0.5 bg-black/65 text-amber-100/90 text-[10px] sm:text-xs">
                {showTouchControls || isMobile
                  ? 'Tap the die to roll · tap a glowing token · drag to turn the table'
                  : 'Space to roll or move · click the die or a token · drag to turn · C for the camera'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* === DIRECT TABLETOP ACTION CONTROLS (Kinetic Astrolabe Cast Button & Faceted Pawn Medallions) === */}
      {gameState.status === 'PLAYING' && !isPaused && (
        <div className="absolute inset-0 pointer-events-none z-20">
          {(canPlayerRoll || isPlayerSelecting) && (
            <div
              className="absolute left-1/2 -translate-x-1/2 pointer-events-auto"
              style={{
                bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))',
              }}>
              {/* like the flat board: after a roll the same button moves a token (no choice to make); tapping a
                  glowing token on the table still moves that one */}
              <AstrolabeRollButton
                skin={activeSkin}
                label={isPlayerSelecting ? 'MOVE' : 'ROLL'}
                sub={isPlayerSelecting ? `TOKEN · ${hud.waiting?.[hud.me ?? 0] ?? hud.diceValue}` : 'TAP OR SPACE'}
                onClick={() => actionBridgeRef.current?.triggerRoll()}
              />
            </div>
          )}
        </div>
      )}

      {/* === START / TITLE OVERLAY (Bespoke Chamfered Celestial Relic Frame, Hidden while Atelier Open) === */}
      {gameState.status === 'START' && !autoStartPending && !isCustomizeOpen && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <OrnateFrame skin={committedSkin} className="w-full max-w-md">
            <div className="flex flex-col items-center p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5">
              <div
                className="[@media(max-height:450px)]:hidden px-3.5 py-0.5 text-[10px] font-black tracking-[0.22em] uppercase flex items-center gap-1.5"
                style={{
                  clipPath:
                    'polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%)',
                  backgroundColor: `${committedSkin.metalTrimColor}26`,
                  color: committedSkin.metalTrimLight,
                  border: `1px solid ${committedSkin.metalTrimColor}66`,
                }}>
                <span>◆</span>
                <span>
                  {forgeSignature
                    ? `Forged Edition · ${forgeSignature.code}`
                    : 'No turns · four players'}
                </span>
                <span>◆</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-center leading-tight tracking-wider"
                style={{
                  fontFamily: THEME.fontDisplay,
                  color: committedSkin.metalTrimLight,
                  }}>
                {getConfig('title')}
              </h1>

              <p className="text-amber-100/80 text-xs sm:text-sm text-center line-clamp-2 max-w-xs [@media(max-height:450px)]:hidden">
                Four players. One board. Zero waiting. Everyone rolls their own die,
                nobody waits for a turn.
              </p>

              {/* Primary CTA always above secondary actions for 800x360 fold safety */}
              <div className="w-full flex flex-col gap-2 [@media(max-height:450px)]:gap-1.5">
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  variant="primary"
                  autoFocus
                  data-testid="start-button"
                  id="lfStartBots"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    initGame();
                  }}
                  className="w-full text-base sm:text-lg [@media(max-height:450px)]:text-sm">
                  <span>PLAY WITH BOTS</span>
                </RelicButton>

                <RelicButton
                  type="button"
                  id="lfStartOnline"
                  skin={committedSkin}
                  onClick={() => { gameAudio.playCrispClick(); setOnlineOpen(true); }}
                  className="w-full text-base sm:text-lg [@media(max-height:450px)]:text-sm">
                  <span>PLAY ONLINE</span>
                </RelicButton>

                <RelicButton
                  type="button"
                  id="lfStartMarket"
                  skin={committedSkin}
                  onClick={() => { gameAudio.playCrispClick(); Market.enter(); startRun(1, 0); }}
                  className="w-full text-base sm:text-lg [@media(max-height:450px)]:text-sm">
                  <span>MARKET LUDO</span>
                </RelicButton>

                <div className="w-full grid grid-cols-3 gap-1.5 [&_button>span]:px-1.5">
                  <RelicButton
                    type="button"
                    skin={committedSkin}
                    onClick={() => {
                      playThemeSfx(skinId, 'select');
                      setCustomizeTab('skins');
                      setIsCustomizeOpen(true);
                    }}
                    className="w-full text-[11px] sm:text-xs">
                    <span className="whitespace-nowrap">Table look</span>
                  </RelicButton>

                  <RelicButton
                    type="button"
                    id="lfStartBoard"
                    skin={committedSkin}
                    onClick={() => { gameAudio.playCrispClick(); setBoardOpen(true); }}
                    className="w-full text-[11px] sm:text-xs">
                    <span className="whitespace-nowrap">Leaderboard</span>
                  </RelicButton>

                  <RelicButton
                    type="button"
                    skin={committedSkin}
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setIsHowToPlayOpen(true);
                    }}
                    className="w-full text-[11px] sm:text-xs">
                    <span className="whitespace-nowrap">How to play</span>
                  </RelicButton>
                </div>
                <AccountLine skin={committedSkin} onSignIn={() => setSignIn({then: () => {}})} />
                <RelicLine skin={committedSkin} />
                <p className="text-[10px] text-amber-100/60 text-center leading-snug">
                  The 3D table, tokens, dice and sounds were made with Google's Playground (as "Gilded Ludo").
                  The no-turns rules, online play and Smaran sign-in are Ludo Freeflow's.
                </p>
              </div>

              {/* Active 4-Part Bespoke Visual Loadout Strip */}
              <div className="[@media(max-height:450px)]:hidden w-full grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    playThemeSfx(skinId, 'select');
                    setCustomizeTab('skins');
                    setIsCustomizeOpen(true);
                  }}
                  className="px-2.5 py-1.5 bg-black/45 hover:bg-black/65 border text-left flex items-center gap-2 transition-colors"
                  style={{borderColor: `${committedSkin.metalTrimColor}55`}}>
                  <SkinBoardThumbnail skin={committedSkin} size={30} />
                  <div className="min-w-0">
                    <div
                      className="text-[9px] uppercase tracking-widest font-bold"
                      style={{color: committedSkin.metalTrimLight}}>
                      Table
                    </div>
                    <div className="text-[11px] font-bold text-amber-50 truncate">
                      {committedSkin.name}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playThemeSfx(skinId, 'select');
                    setCustomizeTab('tokens');
                    setIsCustomizeOpen(true);
                  }}
                  className="px-2.5 py-1.5 bg-black/45 hover:bg-black/65 border text-left flex items-center gap-2 transition-colors"
                  style={{borderColor: `${committedSkin.metalTrimColor}55`}}>
                  <TokenPreviewSvg
                    styleId={pieceStyle}
                    skin={committedSkin}
                    size={30}
                  />
                  <div className="min-w-0">
                    <div
                      className="text-[9px] uppercase tracking-widest font-bold"
                      style={{color: committedSkin.metalTrimLight}}>
                      Tokens
                    </div>
                    <div className="text-[11px] font-bold text-amber-50 truncate">
                      {PIECE_STYLES[pieceStyle].name}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playThemeSfx(skinId, 'select');
                    setCustomizeTab('dice');
                    setIsCustomizeOpen(true);
                  }}
                  className="px-2.5 py-1.5 bg-black/45 hover:bg-black/65 border text-left flex items-center gap-2 transition-colors"
                  style={{borderColor: `${committedSkin.metalTrimColor}55`}}>
                  <DiceFacePreviewSvg
                    value={6}
                    diceStyle={DICE_STYLES[diceStyleId]}
                    size={28}
                  />
                  <div className="min-w-0">
                    <div
                      className="text-[9px] uppercase tracking-widest font-bold"
                      style={{color: committedSkin.metalTrimLight}}>
                      3D Die
                    </div>
                    <div className="text-[11px] font-bold text-amber-50 truncate">
                      {DICE_STYLES[diceStyleId].name}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playThemeSfx(skinId, 'select');
                    setCustomizeTab('music');
                    setIsCustomizeOpen(true);
                  }}
                  className="px-2.5 py-1.5 bg-black/45 hover:bg-black/65 border text-left flex items-center gap-2 transition-colors"
                  style={{borderColor: `${committedSkin.metalTrimColor}55`}}>
                  <span
                    className="w-7 h-7 border border-white/70 shrink-0 flex items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${activeMusic.swatchA}, ${activeMusic.swatchB})`,
                    }}>
                    <Volume2 size={14} className="text-white" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className="text-[9px] uppercase tracking-widest font-bold"
                      style={{color: committedSkin.metalTrimLight}}>
                      Free Music
                    </div>
                    <div className="text-[11px] font-bold text-amber-50 truncate">
                      {activeMusic.name}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </OrnateFrame>
        </MenuOverlay>
      )}

      {/* === LIVE-PREVIEW SPLIT RELIC ATELIER (12 Sanctums, 12 Kinetic Sculpts, 12 Dice & 12 Free Tracks + Forge) === */}
      {isCustomizeOpen && (
        <StyleStudioDrawer
          activeTab={customizeTab}
          setActiveTab={setCustomizeTab}
          skinId={skinId}
          pieceStyle={pieceStyle}
          diceStyleId={diceStyleId}
          resolvedSkin={activeSkin}
          previewPieceStyle={previewPieceStyle}
          previewDiceStyleId={previewDiceStyleId}
          forgeSignature={forgeSignature}
          musicTrackId={musicTrackId}
          musicMuted={musicMuted}
          onSelectSkin={(id) => {
            setHoveredSkinId(null);
            selectTheme(id, false);
          }}
          onSelectPiece={(id) => {
            setHoveredPieceStyle(null);
            playThemeSfx(skinId, 'select');
            setPieceStyle(id);
          }}
          onSelectDice={(id) => {
            setHoveredDiceStyleId(null);
            playThemeSfx(skinId, 'diceSettle');
            setDiceStyleId(id);
            setPreviewSpinNonce((n) => n + 1);
          }}
          onSelectMusic={(id) => {
            playThemeSfx(skinId, 'select');
            setMusicTrackId(id);
            setMusicMuted(false);
          }}
          onForgeUnique={forgeUniqueSet}
          onClearForge={() => {
            gameAudio.playCrispClick();
            setForgeSignature(null);
          }}
          onToggleMusicMute={() => {
            gameAudio.playCrispClick();
            setMusicMuted((m) => !m);
          }}
          onHoverSkin={setHoveredSkinId}
          onHoverPiece={setHoveredPieceStyle}
          onHoverDice={setHoveredDiceStyleId}
          onTestDiceSpin={() => {
            playThemeSfx(skinId, 'diceRoll');
            setPreviewSpinNonce((n) => n + 1);
          }}
          onTestSfxCue={(cue) => {
            playThemeSfx(skinId, cue);
            if (cue === 'capture' || cue === 'finish') {
              setPreviewBurstNonce((n) => n + 1);
            }
          }}
          onClose={() => {
            setHoveredSkinId(null);
            setHoveredPieceStyle(null);
            setHoveredDiceStyleId(null);
            setIsCustomizeOpen(false);
          }}
        />
      )}

      {/* === GAME MENU / PAUSE OVERLAY (Bespoke Relic Frame; Primary gameState stays PLAYING behind it!) === */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <OrnateFrame skin={committedSkin} className="w-full max-w-md">
            <div className="flex flex-col items-center p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5">
              <h2
                className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black tracking-wider"
                style={{
                  fontFamily: THEME.fontDisplay,
                  color: committedSkin.metalTrimLight,
                }}>
                Menu
              </h2>

              {/* ONLY Resume is full-width */}
              <RelicButton
                type="button"
                skin={committedSkin}
                variant="primary"
                autoFocus
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                }}
                className="w-full text-base sm:text-lg [@media(max-height:450px)]:text-sm">
                <Play size={18} />
                <span>Resume</span>
              </RelicButton>

              {/* Compact 3-Row Secondary Grid (4 total rows with Resume, short-landscape safe!) */}
              <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    playThemeSfx(skinId, 'select');
                    setIsGameMenuOpen(false);
                    setIsCustomizeOpen(true);
                  }}
                  className="text-xs sm:text-sm">
                  <span
                    className="w-3 h-3 rotate-45 border border-white/80 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${committedSkin.swatchPrimary} 50%, ${committedSkin.swatchAccent} 50%)`,
                    }}
                  />
                  <span>Table look</span>
                </RelicButton>

                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsGameMenuOpen(false);
                    if (online) Online.share(); else startRun(1, 0);
                  }}
                  className="text-xs sm:text-sm">
                  <RotateCw size={14} />
                  <span>{online ? 'Copy invite' : 'New game'}</span>
                </RelicButton>

                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    const nextMuted = gameAudio.toggleMute();
                    setSfxMuted(nextMuted);
                    if (!nextMuted) gameAudio.playCrispClick();
                  }}
                  className="text-xs sm:text-sm">
                  {sfxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>SFX: {sfxMuted ? 'Off' : 'On'}</span>
                </RelicButton>

                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setMusicMuted((m) => !m);
                  }}
                  className="text-xs sm:text-sm">
                  {musicMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>Music: {musicMuted ? 'Off' : 'On'}</span>
                </RelicButton>
              </div>

              <div className="w-full grid grid-cols-3 gap-1.5 [&_button>span]:px-1.5">
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setBoardOpen(true);
                  }}
                  className="text-[11px] sm:text-xs">
                  <Trophy size={13} />
                  <span>Leaderboard</span>
                </RelicButton>

                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(true);
                  }}
                  className="text-[11px] sm:text-xs">
                  <Info size={13} />
                  <span>How to play</span>
                </RelicButton>

                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsGameMenuOpen(false);
                    setIsHowToPlayOpen(false);
                    if (online) Online.leave(); else { if (Market.active) Market.leave(); setGameState((prev) => ({...prev, status: 'START'})); }
                  }}
                  className="text-[11px] sm:text-xs">
                  <Home size={13} />
                  <span>{online ? (Online.state.seat === null ? 'Stop watching' : 'Leave match') : 'Quit'}</span>
                </RelicButton>
              </div>
            </div>
          </OrnateFrame>
        </MenuOverlay>
      )}

      {/* === HOW TO PLAY MODAL (Higher Z-Index over Game Menu / Main Menu) === */}
      {isHowToPlayOpen && (
        <div className="fixed inset-0 bg-black/85 z-[55]">
          <MenuOverlay tone="neutral" zIndex={60}>
            <OrnateFrame skin={committedSkin} className="w-full max-w-md">
              <div className="flex flex-col items-stretch p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-2">
                <h2
                  className="text-2xl [@media(max-height:450px)]:text-xl font-black text-center tracking-wider"
                  style={{
                    fontFamily: THEME.fontDisplay,
                    color: committedSkin.metalTrimLight,
                  }}>
                  How to play
                </h2>
                <div className="space-y-2 text-xs sm:text-sm text-amber-100/90 leading-snug">
                  <p><strong style={{color: committedSkin.metalTrimLight}}>No turns.</strong> Everyone has their own die. Roll whenever yours is free: nobody waits for anybody.</p>
                  <p><strong style={{color: committedSkin.metalTrimLight}}>Getting out.</strong> A 6 brings a token out of your base and gives you another roll. Three 6s in a row: the third one is lost.</p>
                  <p><strong style={{color: committedSkin.metalTrimLight}}>Captures.</strong> Land on a lone token of another colour to send it back to base, and roll again. Stars and start squares are safe. Two tokens of one colour on a square block it for others.</p>
                  <p><strong style={{color: committedSkin.metalTrimLight}}>Finishing.</strong> Go round the board and up your own colour's column. You need the exact roll to reach home. First to bring all four home wins.</p>
                  <p><strong style={{color: committedSkin.metalTrimLight}}>Online.</strong> Sign in with Smaran (a name and a password, free). Create a match or join one with its code. When a second player joins, the match starts 30 seconds later. Every roll is a fair draw made on chain by MagicBlock VRF, and every finished match goes on the leaderboard.</p>
                  <p><strong style={{color: committedSkin.metalTrimLight}}>Made with.</strong> The 3D table, tokens, dice, sounds and music player were created with Google's Playground (as "Gilded Ludo"). Ludo Freeflow adds its own no-turns rules, online play on MagicBlock and Smaran sign-in.</p>
                  <p><strong style={{color: committedSkin.metalTrimLight}}>Controls.</strong> Tap the die or Roll (Space). Then tap Move (or Space) to move a token, or tap a glowing token to pick one. Drag the table to turn it.</p>
                </div>
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  variant="primary"
                  autoFocus
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(false);
                  }}
                  className="w-full text-base">
                  Close
                </RelicButton>
              </div>
            </OrnateFrame>
          </MenuOverlay>
        </div>
      )}

      {/* === LEVEL COMPLETE OVERLAY === */}
      {gameState.status === 'LEVEL_COMPLETE' && (
        <MenuOverlay tone="victory" zIndex={45}>
          <OrnateFrame
            skin={committedSkin}
            bgOverride="#0f2419"
            accentOverride="#34d399"
            className="w-full max-w-md">
            <div className="flex flex-col items-center p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5">
              <h2
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-amber-300 text-center leading-tight tracking-wider"
                style={{fontFamily: THEME.fontDisplay}}>
                COURT CONQUERED
              </h2>
              <p className="text-emerald-100 text-sm text-center">
                {currentLvlInfo.name} cleared · Score:{' '}
                <strong className="text-amber-300">{gameState.score}</strong> ·
                Captures: <strong>{hud.capturesByPlayer}</strong>
              </p>
              <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  variant="primary"
                  autoFocus
                  onClick={() => {
                    gameAudio.playCrispClick();
                    startNextLevel();
                  }}
                  className="w-full text-base">
                  <Play size={18} />
                  <span>NEXT SANCTUM</span>
                </RelicButton>
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    if (online) Online.leave(); else { if (Market.active) Market.leave(); setGameState((prev) => ({...prev, status: 'START'})); }
                  }}
                  className="w-full text-sm">
                  <Home size={16} />
                  <span>Menu</span>
                </RelicButton>
              </div>
            </div>
          </OrnateFrame>
        </MenuOverlay>
      )}

      {/* === GAME OVER / DEFEAT OVERLAY === */}
      {gameState.status === 'GAME_OVER' && (
        <MenuOverlay tone="danger" zIndex={45}>
          <OrnateFrame
            skin={committedSkin}
            bgOverride="#260d11"
            accentOverride="#fb7185"
            className="w-full max-w-md">
            <div className="flex flex-col items-center p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5">
              {/* the winner comes first: who won, in their colour, large; then the standings */}
              {(() => {
                const w = hud.winnerFaction;
                const wcol = w !== null ? activeSkin.factionColors[w].primary : '#fb7185';
                const wlight = w !== null ? activeSkin.factionColors[w].light : '#fecdd3';
                const wname = w !== null && hud.names ? String(hud.names[w]).toUpperCase() : '';
                return (
                  <>
                    <Trophy size={40} style={{color: wlight, filter: `drop-shadow(0 0 8px ${wcol})`}} className="[@media(max-height:450px)]:hidden" />
                    <h2
                      className="text-4xl sm:text-5xl [@media(max-height:450px)]:text-2xl font-black text-center leading-tight tracking-wider break-words max-w-full"
                      style={{fontFamily: THEME.fontDisplay, color: '#fff', textShadow: `0 0 20px ${wcol}, 0 0 6px ${wcol}, 0 2px 10px rgba(0,0,0,0.6)`}}>
                      {w !== null ? `${wname} WINS` : 'MATCH OVER'}
                    </h2>
                    <p className="text-rose-100/90 text-sm text-center">
                      {w !== null ? 'brought all four tokens home first.' : 'The match has ended.'}
                    </p>
                    <div className="w-full grid grid-cols-2 gap-1.5">
                      {THEME.factions.map((f) => {
                        const seat = (f.id + (hud.me ?? 0)) % 4;
                        const isW = seat === w;
                        const col = activeSkin.factionColors[seat].primary;
                        return (
                          <div
                            key={`end-${seat}`}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-bold"
                            style={{
                              background: isW ? `${col}33` : 'rgba(0,0,0,0.28)',
                              border: `1.5px solid ${isW ? col : 'rgba(255,255,255,0.12)'}`,
                              color: isW ? '#fff' : 'rgba(255,255,255,0.75)',
                            }}>
                            <span className="flex items-center gap-1.5 min-w-0">
                              <i className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{background: col}} />
                              <span className="truncate">{hud.names?.[seat] ?? f.name}</span>
                            </span>
                            <span className="tabular-nums shrink-0">{hud.homeCounts[seat]}/4 home</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
              <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  variant="primary"
                  autoFocus
                  onClick={() => {
                    gameAudio.playCrispClick();
                    if (online) Online.leave(); else initGame();
                  }}
                  className="w-full text-base">
                  <RotateCw size={18} />
                  <span>{online ? 'BACK TO THE TABLES' : 'PLAY AGAIN'}</span>
                </RelicButton>
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    if (online) Online.leave(); else { if (Market.active) Market.leave(); setGameState((prev) => ({...prev, status: 'START'})); }
                  }}
                  className="w-full text-sm">
                  <Home size={16} />
                  <span>Menu</span>
                </RelicButton>
              </div>
            </div>
          </OrnateFrame>
        </MenuOverlay>
      )}

      {/* === VICTORY OVERLAY (ALL 3 CHAMPIONSHIPS CLEARED) === */}
      {gameState.status === 'VICTORY' && (
        <MenuOverlay tone="victory" zIndex={45}>
          <OrnateFrame
            skin={committedSkin}
            bgOverride="#152414"
            accentOverride="#fbbf24"
            className="w-full max-w-md">
            <div className="flex flex-col items-center p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5">
              <Trophy
                size={38}
                className="text-amber-300 [@media(max-height:450px)]:hidden"
              />
              <h2
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-amber-300 text-center leading-tight tracking-wider"
                style={{fontFamily: THEME.fontDisplay}}>
                YOU WIN!
              </h2>
              <p className="text-amber-100 text-sm text-center">
                {market ? 'Your token climbed the most. +3 points, kept on Solana.' : <>All four of your tokens are home{online ? '. The win is on the leaderboard and your Smaran profile.' : '.'}</>}
              </p>
              {online && <RelicLine skin={committedSkin} />}
              <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  variant="primary"
                  autoFocus
                  onClick={() => {
                    gameAudio.playCrispClick();
                    if (online) Online.leave(); else if (market) setGameState((prev) => ({...prev, status: 'PLAYING'})); else resetGame();
                  }}
                  className="w-full text-base">
                  <RotateCw size={18} />
                  <span>{online ? 'BACK TO THE TABLES' : market ? 'NEXT RACE' : 'PLAY AGAIN'}</span>
                </RelicButton>
                <RelicButton
                  type="button"
                  skin={committedSkin}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    if (online) Online.leave(); else { if (Market.active) Market.leave(); setGameState((prev) => ({...prev, status: 'START'})); }
                  }}
                  className="w-full text-sm">
                  <Home size={16} />
                  <span>Menu</span>
                </RelicButton>
              </div>
            </div>
          </OrnateFrame>
        </MenuOverlay>
      )}
      {gameState.status === 'PLAYING' && market && !isPaused && (
        <MarketPanel skin={activeSkin} onSignIn={then => setSignIn({then})} />
      )}
      {onlineOpen && !online && (
        <OnlinePanel skin={committedSkin} invite={invite} onClose={() => setOnlineOpen(false)} onSignIn={then => setSignIn({then})} />
      )}
      {boardOpen && <LeaderboardPanel skin={committedSkin} onClose={() => setBoardOpen(false)} />}
      {signIn && (
        <SignInPanel skin={committedSkin} onCancel={() => setSignIn(null)} onDone={() => { const t = signIn.then; setSignIn(null); t(); }} />
      )}
    </div>
  );
}
