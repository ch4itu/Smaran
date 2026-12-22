import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {Html} from '@react-three/drei';
import {Bloom, EffectComposer} from '@react-three/postprocessing';
import {Physics} from '@react-three/rapier';
import {BlendFunction, Effect} from 'postprocessing';
import type {MutableRefObject} from 'react';
import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import * as THREE from 'three';
import {
  DICE_TRAY_POS,
  LudoBoardAndWorld,
  SculptedPawn,
} from './BoardAndEnvironment';
import {
  applyForgeSignature,
  BOARD_SKINS,
  type BoardSkinConfig,
  DICE_STYLES,
  type DiceStyleConfig,
  getConfig,
  getDiceAnimForDiceStyle,
  LEVEL_INFO,
  playThemeSfx,
  THEME,
  TOTAL_LEVELS,
} from './constants';
import {
  ConfettiBurstSystem,
  type ConfettiHandle,
  MovePreviewArc,
  PhysicalDice,
  type PhysicalDiceHandle,
  ShowcaseDicePedestal,
} from './DiceAndVfx';
import {type InputSnapshot, useInput} from './input';
import {
  chooseAiMove,
  computePawnLayoutMap,
  createInitialPawns,
  getBaseWorldPos,
  getLegalMoves,
} from './ludoLogic';
import type {
  BoardSkinId,
  CameraPreset,
  DiceStyleId,
  FactionId,
  ForgeSignature,
  LegalMove,
  LudoHudSnapshot,
  PawnState,
  PieceStyleId,
  Position3D,
  TouchState,
  TurnPhase,
} from './types';
import {gameAudio, type GameState} from './utils';
import {fairDie, Freeflow} from './freeflow';
import {LOBBY_WAIT, Online, TEAM} from './online';
import {Market} from './market';

/** Static initial camera config matching CLASSIC preset (never recreated inline on <Canvas>). */
const INITIAL_CAMERA_CONFIG = {
  fov: 44,
  near: 0.1,
  far: 240,
  position: [0, 15.2, 15.4] as [number, number, number],
};

// Pre-allocated scratch vectors for allocation-free useFrame camera & animation math.
const camTargetPos = new THREE.Vector3();
const camTargetLook = new THREE.Vector3();
const camLookCurrent = new THREE.Vector3(0, 0, 0.8);

interface HopAnimation {
  pawnId: string;
  move: LegalMove;
  startPos: Position3D;
  stepIdx: number;
  stepElapsed: number;
  stepDuration: number;
  faction: FactionId;
  moveAnim: BoardSkinConfig['moveAnim'];
  teleportMidTriggered?: boolean;
  trailAccum?: number;
}

interface KnockoutFlight {
  pawnId: string;
  startPos: Position3D;
  endPos: Position3D;
  elapsed: number;
  duration: number;
}

export type StudioPreviewMode = 'none' | 'skins' | 'tokens' | 'dice' | 'music';

export interface GameActionBridge {
  triggerRoll: () => void;
  selectPawnByIndex: (pawnIndex: number) => void;
  cycleFocusedPawn: (delta: number) => void;
  confirmFocusedPawn: () => void;
}

interface SceneProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  inputRef: MutableRefObject<InputSnapshot>;
  touchRef: MutableRefObject<TouchState>;
  gameStateRef: MutableRefObject<GameState>;
  isPaused: boolean;
  cameraPreset: CameraPreset;
  skin: BoardSkinConfig;
  patternSeed: number;
  pieceStyle: PieceStyleId;
  diceStyle: DiceStyleConfig;
  previewMode: StudioPreviewMode;
  previewSpinNonce: number;
  previewBurstNonce: number;
  aiSpeedMultiplier: number;
  assistOnRef: MutableRefObject<boolean>;
  orbitYawRef: MutableRefObject<number>;
  actionBridgeRef: MutableRefObject<GameActionBridge | null>;
  onHudUpdate: (hud: LudoHudSnapshot) => void;
}

const SHOWCASE_SLOTS: readonly {faction: FactionId; x: number; z: number}[] = [
  {faction: 0, x: 0, z: 1.55},
  {faction: 1, x: -1.55, z: 0},
  {faction: 2, x: 0, z: -1.55},
  {faction: 3, x: 1.55, z: 0},
];

/** Floating 4-faction rotating 3D Token Turntable hovering over the steady board during Style Studio previews. */
function ShowcaseTokensTurntable({
  skin,
  pieceStyle,
}: {
  skin: BoardSkinConfig;
  pieceStyle: PieceStyleId;
}) {
  const turntableRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (turntableRef.current) {
      turntableRef.current.rotation.y += Math.min(delta, 0.08) * 0.72;
    }
  });

  return (
    <group position={[0, 2.8, 0.4]}>
      <group ref={turntableRef}>
        <mesh position={[0, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.9, 3.15, 0.24, 32]} />
          <meshStandardMaterial
            color="#1c120e"
            roughness={0.36}
            metalness={0.42}
          />
        </mesh>
        <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.6, 2.92, 32]} />
          <meshStandardMaterial
            color={skin.metalTrimLight}
            emissive={skin.metalTrimColor}
            emissiveIntensity={0.55}
            metalness={0.9}
            roughness={0.2}
            side={THREE.DoubleSide}
          />
        </mesh>
        {SHOWCASE_SLOTS.map(({faction, x, z}, idx) => (
          <group key={`show-p-${faction}`} position={[x, 0.12, z]} scale={2.25}>
            <SculptedPawn
              faction={faction}
              pawnIndex={idx}
              skin={skin}
              pieceStyle={pieceStyle}
              isSelectable={false}
              isFocused={faction === 0}
              isFinished={faction === 0}
              usingTouch={false}
              paused={false}
              onSelect={() => {}}
              onHover={() => {}}
            />
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * Rock-steady camera rig:
 * - Never shifts the board up or down when Style Studio, Pause Menu, or HUD overlays open/close.
 * - Uses horizontal-FOV framing on portrait so minor viewport height changes never bounce the board.
 */
/** Market Ludo: the race panel covers the lower part of the screen, so draw the table higher, in the space above it */
function MarketViewOffset() {
  const {camera, size} = useThree();
  useFrame(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const el = Market.active ? document.getElementById('mkPanel') : null;
    const rect = el ? el.getBoundingClientRect() : null;
    const side = !!rect && rect.left > size.width * 0.4; // the panel stands on the right (wide screens)
    const ox = rect && side ? Math.round((size.width - rect.left) * 0.5) : 0;
    const oy = rect && !side ? Math.round(Math.min(rect.height, size.height * 0.6) * 0.42) : 0;
    const on = !!(ox || oy), v = cam.view;
    if (on && v && v.enabled && v.offsetX === ox && v.offsetY === oy && v.fullWidth === size.width && v.fullHeight === size.height) return;
    if (!on && !(v && v.enabled)) return;
    if (on) cam.setViewOffset(size.width, size.height, ox, oy, size.width, size.height);
    else cam.clearViewOffset();
  });
  return null;
}

function CameraRig({
  cameraPreset,
  orbitYawRef,
  shakeRef,
  focusPosRef,
  isTitleMode,
  isPaused,
  seatYaw = 0,
}: {
  cameraPreset: CameraPreset;
  orbitYawRef: MutableRefObject<number>;
  shakeRef: MutableRefObject<number>;
  focusPosRef: MutableRefObject<THREE.Vector3>;
  isTitleMode: boolean;
  isPaused: boolean;
  /** Market Ludo: turn the table so the player's own token corner faces them */
  seatYaw?: number;
}) {
  const {camera, size} = useThree();

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const aspect = size.width / Math.max(1, size.height);
    const baseFov = getConfig('fov');

    // Keep horizontal framing constant on portrait without altering camera Y/Z height
    let targetFov = baseFov;
    if (aspect < 1) {
      const clampedAspect = Math.max(aspect, 0.45);
      const halfBaseRad = THREE.MathUtils.degToRad(baseFov * 0.5);
      const computedV = THREE.MathUtils.radToDeg(
        2 * Math.atan(Math.tan(halfBaseRad) / clampedAspect),
      );
      targetFov = Math.min(76, Math.max(baseFov, computedV));
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    if (isTitleMode) {
      orbitYawRef.current += dt * 0.14;
    }

    const yaw = orbitYawRef.current + seatYaw;

    if (cameraPreset === 'TOP_DOWN') {
      camTargetPos.set(Math.sin(yaw) * 2.6, 21.8, 0.65 + Math.cos(yaw) * 2.6);
      camTargetLook.set(0, 0, 0.7);
    } else if (cameraPreset === 'ACTION') {
      const fx = focusPosRef.current.x * 0.38;
      const fz = focusPosRef.current.z * 0.38;
      camTargetPos.set(
        fx + Math.sin(yaw) * 12.6,
        11.4,
        fz + 0.8 + Math.cos(yaw) * 12.6,
      );
      camTargetLook.set(fx, 0.25, fz + 0.5);
    } else {
      // CLASSIC royal isometric tabletop framing (stationary across all menu open/close events)
      camTargetPos.set(
        Math.sin(yaw) * 14.6,
        15.2,
        0.8 + Math.cos(yaw) * 14.6,
      );
      camTargetLook.set(0, 0, 0.85);
    }

    if (!isPaused && shakeRef.current > 0.001) {
      const s = shakeRef.current;
      camTargetPos.x += (Math.random() - 0.5) * s * 0.9;
      camTargetPos.y += (Math.random() - 0.5) * s * 0.5;
      camTargetPos.z += (Math.random() - 0.5) * s * 0.9;
      shakeRef.current = Math.max(0, s - dt * 3.2);
    }

    const lerpRate = Math.min(1, dt * 6.5);
    camera.position.lerp(camTargetPos, lerpRate);
    camLookCurrent.lerp(camTargetLook, lerpRate);
    camera.lookAt(camLookCurrent);
  });

  return null;
}

/** Synchronizes scene background and fog seamlessly whenever the active tabletop skin changes. */
function SceneAtmosphereSync({bgHex}: {bgHex: string}) {
  const {scene} = useThree();
  useEffect(() => {
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 30, 62);
  }, [scene, bgHex]);
  return null;
}

/**
 * EffectComposer switches the renderer's own tone mapping off, so without this the scene was written out with no
 * tone mapping at all: anything brighter than full white was cut off hard, which made bright colours look harsh.
 * This rolls the brightest values off smoothly (the shoulder of Khronos PBR Neutral) and leaves everything below
 * 80% exactly as designed, so the palette colours stay true.
 */
const HIGHLIGHT_ROLLOFF_FRAG = `
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = max(inputColor.rgb, vec3(0.0));
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.86); // a little less saturation: calmer, less gaudy colours
  float peak = max(c.r, max(c.g, c.b));
  if (peak > 0.8) {
    float n = 1.0 - 0.04 / (peak - 0.6);
    c *= n / peak;
    float w = 1.0 - 1.0 / (0.15 * (peak - n) + 1.0);
    c = mix(c, vec3(n), w);
  }
  outputColor = vec4(c, inputColor.a);
}
`;

function HighlightRolloff() {
  const effect = useMemo(
    () =>
      new Effect('HighlightRolloff', HIGHLIGHT_ROLLOFF_FRAG, {
        blendFunction: BlendFunction.SRC,
      }),
    [],
  );
  return <primitive object={effect} />;
}

/** Sun directional light with bounded shadow frustum centered cleanly over the tabletop. */
function TabletopSunLight({
  color,
  intensity,
}: {
  color: string;
  intensity: number;
}) {
  return (
    <directionalLight
      position={[11, 22, 13]}
      intensity={intensity}
      color={color}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-near={2}
      shadow-camera-far={55}
      shadow-camera-left={-15}
      shadow-camera-right={15}
      shadow-camera-top={15}
      shadow-camera-bottom={-15}
      shadow-bias={-0.0004}
      shadow-normalBias={0.025}
    />
  );
}

// ---------------------------------------------------------------- Ludo Freeflow on this table
// Our rules on their board: no turns, everyone rolls their own die. With bots (freeflow.ts) the bots roll every half
// second and your roll counts at once. Online (online.ts) the board is the chain's table: your die tumbles until the
// MagicBlock VRF answer arrives, then lands on it. Moves are animated token by token, any number at once.
// The board turns so your seat sits bottom left, nearest you: seat p is drawn in board slot (p - you) mod 4.
interface Flight { path: Position3D[]; seg: number; t: number; from: THREE.Vector3; knock: boolean; mine: boolean; deploy: boolean }
const BOTS = [1, 2, 3];
export const BOT_NAMES = ['You', 'Blue bot', 'Green bot', 'Yellow bot'];
const slotOf = (seat: number, v: number) => ((((seat - v) % 4) + 4) % 4) as FactionId;

function placedSkin(skin: BoardSkinConfig, v: number): BoardSkinConfig {
  if (!v) return skin;
  return {...skin, factionColors: [0, 1, 2, 3].map(q => skin.factionColors[(q + v) % 4]) as any};
}

/** what the table needs from the game, whichever game it is */
interface Source { pieces: number[][]; me: number | null; waiting: (number | null)[]; rolls: (number | null)[]; names: string[]; online: boolean; over: boolean; winner: number | null; market?: boolean }
function onlineSource(): Source {
  const S = Online.state, t = S.t;
  const seats = t ? t.seats : [];
  return {
    pieces: t ? seats.map(s => s.pieces.slice()) : [0, 1, 2, 3].map(() => [-1, -1, -1, -1]),
    me: S.seat, online: true, over: !!t && t.phase === 'finished', winner: t ? t.winner : null,
    waiting: t ? seats.map(s => (s.wait ? s.wait : null)) : [null, null, null, null],
    rolls: t ? seats.map(s => (s.seated && s.last ? s.last : null)) : [null, null, null, null],
    names: t ? seats.map((s, p) => (p === S.seat ? 'You' : s.seated ? s.name || TEAM[p] : 'Open')) : TEAM.slice(),
  };
}
/** Market Ludo: each colour's lead pawn stands where its token's price puts it; the other three wait in the yard */
function marketSource(): Source {
  const S = Market.state, t = Market.tokens();
  const pieces = [0, 1, 2, 3].map(i => (i < t.length ? [Market.square(i), -1, -1, -1] : [-1, -1, -1, -1]));
  const names = [0, 1, 2, 3].map(i => {
    if (!t[i]) return TEAM[i];
    const who = S.stage === 'lobby' ? 'free' : Market.ownerName(i) || 'bot';
    return '$' + t[i].symbol + ' · ' + who;
  });
  const r = S.round, closed = S.stage === 'closed' && r;
  const win = closed ? r.runners.findIndex((x: any) => x.rank === 1) : -1;
  return {pieces, me: Market.myIndex(), online: false, market: true, over: !!closed, winner: win >= 0 ? win : null,
    waiting: [null, null, null, null], rolls: [null, null, null, null], names};
}
function marketBanner(): {text: string; tone: LudoHudSnapshot['bannerTone']} {
  const S = Market.state;
  if (S.msg) return {text: S.msg, tone: S.bad ? 'crimson' : 'gold'};
  if (S.stage === 'loading') return {text: 'Loading the market race…', tone: 'neutral'};
  if (S.stage === 'lobby') return {text: 'Tap a token to start a race with it. Others get a minute to join.', tone: 'gold'};
  const me = Market.myIndex(), pl = Market.places(), t = Market.tokens();
  if (S.stage === 'picking') return {text: me === null ? 'A race is filling up. Tap a free token to join.' : `$${t[me].symbol} is yours. The race starts when the minute is up.`, tone: 'gold'};
  if (S.stage === 'racing') return {text: me === null ? 'Watching. Live CoinGecko prices move the pawns.' : `Your $${t[me].symbol} is ${['', '1st', '2nd', '3rd', '4th'][pl[me]] || 'waiting for a price'} right now.`, tone: me !== null && pl[me] === 1 ? 'emerald' : 'gold'};
  if (S.stage === 'ending') return {text: 'Finished. Posting the finish prices from CoinGecko…', tone: 'neutral'};
  const w = S.round ? S.round.runners.findIndex((x: any) => x.rank === 1) : -1;
  return {text: w >= 0 ? `$${S.round.runners[w].symbol} wins.` + (me === w ? ' That was yours!' : '') : 'Race over.', tone: me === w ? 'emerald' : 'neutral'};
}
/** the line under the top bar while online: what you can do now */
function onlineBanner(): {text: string; tone: LudoHudSnapshot['bannerTone']} {
  const S = Online.state, t = S.t, s = Online.mine;
  if (S.msg && S.bad) return {text: S.msg, tone: 'crimson'};
  if (!t) return {text: 'Connecting to the table…', tone: 'neutral'};
  const code = t.idx + '-' + t.match;
  if (t.phase === 'lobby') {
    const n = t.seats.filter(x => x.seated).length, left = t.lobbyAt ? Math.max(0, Math.ceil(t.lobbyAt + LOBBY_WAIT - Date.now() / 1000)) : 0;
    if (n < 2) return {text: `Code ${code}. Waiting for one more player.`, tone: 'neutral'};
    return {text: left > 0 ? `Code ${code}. Starts in ${left} s with ${n} players.` : `Starting with ${n} players…`, tone: 'gold'};
  }
  if (t.phase === 'finished') return {text: t.winner === null ? 'The match is over.' : t.winner === S.seat ? 'You won!' : `${t.seats[t.winner].name || TEAM[t.winner]} won.`, tone: t.winner === S.seat ? 'emerald' : 'crimson'};
  if (!s || s.left) return {text: 'You are watching this match.', tone: 'neutral'};
  if (Online.unanswered()) return {text: 'That die never arrived. Roll again.', tone: 'crimson'};
  if (s.pending || S.rollSeq !== null) return {text: 'Rolling… the die comes from MagicBlock VRF.', tone: 'gold'};
  if (s.wait) return Online.legalNow().length ? {text: `You rolled ${s.wait}. Tap Move, or a glowing token.`, tone: 'gold'} : {text: `A block stops your ${s.wait}. Roll to pass it.`, tone: 'neutral'};
  if (S.msg) return {text: S.msg, tone: 'gold'};
  return {text: s.bonus ? 'Bonus roll. Roll again!' : 'Roll whenever your die is free.', tone: 'gold'};
}

function hudFor(src: Source, banner: {text: string; tone: LudoHudSnapshot['bannerTone']}, legal: number[], focused: number | null, captures: number, phase: TurnPhase): LudoHudSnapshot {
  const counts = [0, 1, 2, 3].map(p => src.pieces[p].filter(v => v === 56).length) as [number, number, number, number];
  return {
    currentTurn: 0, phase, diceValue: (src.me !== null ? src.rolls[src.me] : null) ?? 6, consecutiveSixes: 0, homeCounts: counts,
    bannerText: banner.text, bannerTone: banner.tone, legalPawnIndices: legal, focusedPawnIndex: focused, capturesByPlayer: captures,
    winnerFaction: src.winner as FactionId | null, rolls: src.rolls.slice(), waiting: src.waiting.slice(), names: src.names, me: src.me, online: src.online,
  } as LudoHudSnapshot;
}

/** the move to make without asking: the only one, or any when every choice is a token leaving the base (all the same) */
function autoPick(pieces: number[], legal: number[]): number | null {
  if (!getConfig('autoMoveSingleOption') || !legal.length) return null;
  if (legal.length === 1 || legal.every(i => pieces[i] === -1)) return legal[0];
  return null;
}

function LudoScene({gameState, setGameState, inputRef, touchRef, gameStateRef, isPaused, cameraPreset, skin, patternSeed, pieceStyle, diceStyle,
  previewMode, previewSpinNonce, previewBurstNonce, orbitYawRef, actionBridgeRef, onHudUpdate}: SceneProps) {
  useSyncExternalStore(Online.subscribe, Online.version);
  useSyncExternalStore(Market.subscribe, Market.version);
  const diceRef = useRef<PhysicalDiceHandle>(null);
  const confettiRef = useRef<ConfettiHandle>(null);
  const groups = useRef<Record<string, THREE.Group | null>>({});
  const shakeRef = useRef(0);
  const focusPosRef = useRef(new THREE.Vector3(0, 0, 2));
  const skinIdRef = useRef<BoardSkinId>(skin.id); skinIdRef.current = skin.id;
  const moveAnimRef = useRef(skin.moveAnim); moveAnimRef.current = skin.moveAnim;
  const bannerRef = useRef<{text: string; tone: LudoHudSnapshot['bannerTone']}>({text: 'Roll whenever your die is free. Nobody waits for a turn.', tone: 'gold'});
  const focusedRef = useRef<number | null>(null);
  const tumblingRef = useRef(false); // online: your die is in the air, waiting for the VRF answer
  const [, setTick] = useState(0);
  const say = (text: string, tone: LudoHudSnapshot['bannerTone'] = 'gold') => { bannerRef.current = {text, tone}; };

  // the game: bots on this device, or the chain's table
  const engineRef = useRef<Freeflow | null>(null);
  const endingRef = useRef(0);
  if (!engineRef.current) {
    engineRef.current = new Freeflow(ev => {
      const e = engineRef.current!;
      if (ev.kind === 'move') {
        const {m} = ev;
        if (m.p === 0) {
          if (m.win) say('All four home. You win!', 'emerald');
          else if (m.captured.length) say('Capture! Roll again.', 'crimson');
          else if (m.home) say('A token is home.', 'emerald');
          else if (e.bonus[0]) say('A 6. Roll again.', 'gold');
          else say('Roll whenever your die is free.', 'gold');
        } else {
          if (m.captured.some(([q]) => q === 0)) { say(`${BOT_NAMES[m.p]} captured your token. Back to base.`, 'crimson'); shakeRef.current = 0.5; }
          if (m.win) say(`${BOT_NAMES[m.p]} brought all four home first.`, 'crimson');
        }
        if (m.win) endingRef.current = 1.4;
      } else if (ev.kind === 'pass' && ev.p === 0) {
        say(e.pieces[0].every(v => v === -1) ? `You rolled ${ev.d}. A 6 brings a token out. Roll again.` : `Your ${ev.d} has no move. Roll again.`, 'neutral');
      } else if (ev.kind === 'forfeit' && ev.p === 0) {
        say('Three 6s in a row: the third one is lost. Roll again.', 'crimson');
      } else if (ev.kind === 'roll' && ev.p === 0) {
        say(ev.moves.length > 1 ? `You rolled ${ev.d}. Tap Move, or a glowing token.` : `You rolled ${ev.d}.`, 'gold');
      }
    });
  }
  const e = engineRef.current;
  (globalThis as any).LudoLocal = e; // for tests: the game against the bots
  const online = Online.inMatch;
  const src: Source = Market.active ? marketSource() : online ? onlineSource()
    : {pieces: e.pieces, me: 0, waiting: e.waiting, rolls: e.rolls, names: BOT_NAMES, online: false, over: e.over, winner: e.winner};
  const srcRef = useRef(src); srcRef.current = src;
  const view = src.market ? 0 : src.me ?? 0; // Market Ludo: each token keeps its colour on every screen
  const shownSkin = useMemo(() => placedSkin(skin, view), [skin, view]);
  const skinRef = useRef(shownSkin); skinRef.current = shownSkin;
  const myLegal = (): number[] => {
    const s = srcRef.current;
    if (s.me === null || s.market) return [];
    if (s.online) return Online.canMove() ? Online.legalNow() : [];
    const d = e.waiting[0];
    return d !== null ? e.legal(0, d) : [];
  };
  const phaseNow = (): TurnPhase => (tumblingRef.current ? 'ROLLING' : myLegal().length ? 'SELECT_PAWN' : 'WAIT_ROLL');
  const pushHud = useCallback(() => {
    const s = srcRef.current;
    onHudUpdate(hudFor(s, s.market ? marketBanner() : s.online ? onlineBanner() : bannerRef.current, myLegal(), focusedRef.current, s.online ? 0 : e.captures[0], phaseNow()));
    setTick(t => t + 1);
  }, [onHudUpdate]);
  useEffect(() => { pushHud(); }, [pushHud]);
  useEffect(() => { if (previewBurstNonce > 0) confettiRef.current?.burst([0, 0.3, 0], skin.metalTrimLight, 34); }, [previewBurstNonce, skin.metalTrimLight]);

  // online: the chain's effects (your die's value, captures, the end)
  useEffect(() => {
    Online.onEffect((ef, t) => {
      const me = Online.state.seat;
      if (ef.kind === 'roll' && ef.seat === me) {
        if (tumblingRef.current) diceRef.current?.setTarget(ef.value); else diceRef.current?.roll(ef.value);
        tumblingRef.current = false;
        if (ef.value === 6 && !ef.note) confettiRef.current?.burst([0, 0.6, 8.25], skinRef.current.metalTrimLight, 18);
        const moves = Online.legalNow();
        focusedRef.current = moves[0] ?? null;
        const mineNow = Online.mine, auto = mineNow ? autoPick(mineNow.pieces, moves) : null;
        if (auto !== null) setTimeout(() => Online.move(auto), 250);
      } else if (ef.kind === 'capture' && ef.victim === me) shakeRef.current = 0.5;
      else if (ef.kind === 'win') endingRef.current = 1.4;
      void t;
      pushHud();
    });
    return () => Online.onEffect(() => {});
  }, [pushHud]);

  const playing = () => gameStateRef.current.status === 'PLAYING' && !isPaused;
  const triggerRoll = useCallback(() => {
    if (!playing()) return;
    const s = srcRef.current;
    if (s.market) return; // Market Ludo has no dice: prices move the pawns
    if (s.online) {
      const m = Online.mine, S = Online.state;
      if (!m || !Online.canMove() || s.me === null) return;
      const free = !m.wait && ((!m.pending && S.rollSeq === null) || Online.unanswered());
      if (free) { tumblingRef.current = true; diceRef.current?.roll(null); }
      Online.roll().then(ok => { if (!ok && free) tumblingRef.current = false; pushHud(); });
      pushHud();
      return;
    }
    if (e.over) return;
    if (e.waiting[0] !== null) {
      // like the flat board: the button moves a token for you (the first that can go)
      const list = e.legal(0, e.waiting[0]!);
      if (list.length) { moveMine(list[0]); return; }
      // a die that a new block has stopped: give it up
      e.pass(0); say('That die could no longer move. Roll again.', 'neutral'); pushHud();
      return;
    }
    // the roll counts at once (tokens glow straight away); the die in the tray shows the same value
    const d = fairDie();
    diceRef.current?.roll(d);
    e.roll(0, d);
    if (d === 6) confettiRef.current?.burst([0, 0.6, 8.25], skinRef.current.metalTrimLight, 18);
    const moves = e.waiting[0] !== null ? e.legal(0, e.waiting[0]!) : [];
    focusedRef.current = moves[0] ?? null;
    // like the old board: a move with no real choice is made for you
    const auto = autoPick(e.pieces[0], moves);
    if (auto !== null) e.move(0, auto);
    pushHud();
  }, [e, isPaused, pushHud]);
  const moveMine = useCallback((i: number) => {
    if (!playing() || !myLegal().includes(i)) return;
    playThemeSfx(skinIdRef.current, 'select');
    focusedRef.current = null;
    if (srcRef.current.online) Online.move(i); else e.move(0, i);
    pushHud();
  }, [e, isPaused, pushHud]);

  // the buttons outside the 3D view (Roll, the token medallions, keys) reach this table through the bridge; it is set
  // on every render, and cleared only by the table that set it (a new table may already have taken it)
  useEffect(() => {
    const bridge = {
      triggerRoll,
      selectPawnByIndex: moveMine,
      cycleFocusedPawn: (delta: number) => {
        const list = myLegal(); if (!list.length) return;
        const at = list.indexOf(focusedRef.current ?? -1);
        focusedRef.current = list[at < 0 ? 0 : (at + delta + list.length) % list.length];
        playThemeSfx(skinIdRef.current, 'select'); pushHud();
      },
      confirmFocusedPawn: () => {
        const list = myLegal();
        if (!list.length) return triggerRoll();
        moveMine(list.includes(focusedRef.current ?? -1) ? focusedRef.current! : list[0]);
      },
    };
    actionBridgeRef.current = bridge;
    return () => { if (actionBridgeRef.current === bridge) actionBridgeRef.current = null; };
  });

  // tokens: where they stand, and their flights from square to square
  const shown = useRef<Record<string, number>>({});
  const flights = useRef<Record<string, Flight>>({});
  const lastView = useRef(view);
  const lastRace = useRef('');
  const tags = useRef<Record<number, THREE.Group | null>>({});
  const prevKeys = useRef({confirm: false, left: false, right: false});
  const botClock = useRef(1.1);
  const marketDone = useRef(0);
  const hudClock = useRef(0);
  const layoutFor = (s: Source, v: number) => {
    const pawns: PawnState[] = [];
    for (let seat = 0; seat < 4; seat++) for (let i = 0; i < 4; i++) pawns.push({id: `${seat}-${i}`, faction: slotOf(seat, v), index: i, progress: s.pieces[seat][i]});
    return computePawnLayoutMap(pawns);
  };
  const pathFor = (seat: number, i: number, from: number, to: number, v: number): Position3D[] => {
    const q = slotOf(seat, v);
    if (to < 0) return [getBaseWorldPos(q, i, -1)];
    if (to < from && from - to <= 12) { const back: Position3D[] = []; for (let n = from - 1; n >= to; n--) back.push(getBaseWorldPos(q, i, n)); return back; }
    if (from < 0 || to < from || to - from > 12) return [getBaseWorldPos(q, i, to)];
    const out: Position3D[] = [];
    for (let n = from + 1; n <= to; n++) out.push(getBaseWorldPos(q, i, n));
    return out;
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = srcRef.current, v = s.market ? 0 : s.me ?? 0;
    const go = gameStateRef.current.status === 'PLAYING' && !isPaused;
    // keys: Space or Enter to roll or move, arrows to pick a token
    const a = inputRef.current?.actions;
    if (a && go) {
      if (a.confirm && !prevKeys.current.confirm) actionBridgeRef.current?.confirmFocusedPawn();
      if (a.left && !prevKeys.current.left) actionBridgeRef.current?.cycleFocusedPawn(-1);
      if (a.right && !prevKeys.current.right) actionBridgeRef.current?.cycleFocusedPawn(1);
      prevKeys.current = {confirm: !!a.confirm, left: !!a.left, right: !!a.right};
    }
    // the bots roll every half second
    if (go && !s.online && !s.market && !e.over) {
      botClock.current -= dt;
      if (botClock.current <= 0) { botClock.current = 0.5; e.botsStep(BOTS); hudClock.current = 0; }
    }
    if (s.market && s.over && s.winner !== null && Market.state.round && marketDone.current !== Market.state.round.id) {
      marketDone.current = Market.state.round.id;
      // everyone sees the results card (MarketPanel); the winner's pawn gets the fireworks
      const L = groups.current[`${s.winner}-0`], col = skinRef.current.factionColors[slotOf(s.winner, v)];
      if (L) confettiRef.current?.burst([L.position.x, 0.8, L.position.z], col.light, s.winner === s.me ? 90 : 40);
      playThemeSfx(skinIdRef.current, s.winner === s.me ? 'finish' : 'land');
    }
    if (endingRef.current > 0) {
      endingRef.current -= dt;
      if (endingRef.current <= 0) {
        const won = s.winner !== null && s.winner === s.me;
        if (won) setGameState(p => ({...p, status: 'VICTORY', score: (p.score ?? 0) + 1}));
        else setGameState(p => ({...p, status: 'GAME_OVER'}));
      }
    }
    hudClock.current -= dt;
    if (hudClock.current <= 0) { hudClock.current = 0.25; pushHud(); }

    // token flights (a new view, e.g. a seat taken online, starts from where things stand)
    if (lastView.current !== v) { lastView.current = v; shown.current = {}; flights.current = {}; }
    // market: a new race puts every pawn straight back on its start square (no walking back from the last race)
    const rk = s.market ? Market.raceKey() : '';
    if (lastRace.current !== rk) { lastRace.current = rk; shown.current = {}; flights.current = {}; }
    const lay = layoutFor(s, v), style = moveAnimRef.current, hop = getConfig('pawnHopDuration');
    if (s.market) for (let seat = 0; seat < 4; seat++) { const L = lay[`${seat}-0`]; if (L) L.scale *= 1.7; } // one big pawn per token
    for (let seat = 0; seat < 4; seat++) for (let i = 0; i < 4; i++) {
      const id = `${seat}-${i}`, g = groups.current[id], now = s.pieces[seat][i];
      if (!g) continue;
      g.visible = !(s.market && i > 0); // market: one pawn per token, the other three are not in play
      if (s.market && i === 0) { const tg = tags.current[seat]; if (tg) tg.position.set(g.position.x, g.position.y + 1.9, g.position.z); }
      const was = shown.current[id];
      if (was === undefined) { shown.current[id] = now; const L0 = lay[id]; g.position.set(L0.pos[0], L0.pos[1], L0.pos[2]); g.scale.setScalar(L0.scale); }
      else if (was !== now) {
        const knock = now < 0 && was >= 0;
        flights.current[id] = {path: pathFor(seat, i, was, now, v), seg: 0, t: 0, from: g.position.clone(), knock, mine: seat === s.me, deploy: was < 0 && now >= 0};
        shown.current[id] = now;
        const col = skinRef.current.factionColors[slotOf(seat, v)];
        if (knock) { playThemeSfx(skinIdRef.current, 'capture'); confettiRef.current?.burst([g.position.x, 0.6, g.position.z], col.primary, 26); }
        else if (now === 56) { playThemeSfx(skinIdRef.current, 'finish'); confettiRef.current?.burst([0, 0.8, 0], col.light, 60); }
        else if (was < 0) playThemeSfx(skinIdRef.current, 'deploy');
      }
      const L = lay[id], f = flights.current[id];
      if (!f) {
        g.position.lerp(tmpTarget.set(L.pos[0], L.pos[1], L.pos[2]), Math.min(1, dt * 12));
        g.scale.setScalar(g.scale.x + (L.scale - g.scale.x) * Math.min(1, dt * 12));
        continue;
      }
      const last = f.seg === f.path.length - 1, to = last ? L.pos : f.path[f.seg];
      const dur = f.knock ? 0.6 : style === 'teleport' ? 0.5 : style === 'speedster' ? Math.max(0.05, hop * 0.4) : style === 'glide' ? hop * 0.85 : f.deploy ? hop * 1.6 : hop;
      f.t += dt / dur;
      const t = Math.min(1, f.t);
      const px = f.from.x + (to[0] - f.from.x) * t, pz = f.from.z + (to[2] - f.from.z) * t;
      if (f.knock) { g.position.set(px, Math.sin(t * Math.PI) * 3.2, pz); g.rotation.set(t * Math.PI * 4, t * Math.PI * 3, 0); }
      else if (style === 'teleport') {
        // the theme's teleport: shrinks away, then grows back at the end square
        if (f.seg < f.path.length - 1) f.seg = f.path.length - 1;
        const sc = t < 0.45 ? Math.max(0.01, 1 - t / 0.45) : t < 0.55 ? 0.01 : (t - 0.55) / 0.45;
        if (t < 0.5) g.position.set(f.from.x, 0.1, f.from.z); else g.position.set(L.pos[0], 0.1, L.pos[2]);
        g.scale.set(sc * L.scale, (1 + (1 - sc) * 1.5) * L.scale, sc * L.scale);
      } else if (style === 'speedster') { g.position.set(px, 0.14 + Math.sin(t * Math.PI) * 0.12, pz); g.rotation.set((to[2] - f.from.z) * 0.45, 0, -(to[0] - f.from.x) * 0.45); }
      else if (style === 'glide') { g.position.set(px, 0.26 * Math.sin(Math.min(1, (f.seg + t) / f.path.length) * Math.PI) + 0.05, pz); }
      else { g.position.set(px, Math.sin(t * Math.PI) * (f.deploy ? 1.45 : 0.62), pz); const st = 1 + Math.sin(t * Math.PI) * 0.14; g.scale.set(L.scale / Math.sqrt(st), L.scale * st, L.scale / Math.sqrt(st)); }
      if (f.mine) focusPosRef.current.set(px, 0, pz);
      if (t >= 1) {
        if (f.mine && !f.knock && style !== 'teleport') playThemeSfx(skinIdRef.current, 'hop');
        f.seg++; f.t = 0; f.from.set(to[0], 0, to[2]);
        if (f.seg >= f.path.length) { delete flights.current[id]; g.rotation.set(0, 0, 0); g.scale.setScalar(L.scale); if (f.mine) playThemeSfx(skinIdRef.current, 'land'); }
      }
    }
  });

  const legalSet = new Set(myLegal());
  const myWaiting = src.me !== null ? src.waiting[src.me] : null;
  const canPlayerRoll = !src.market && gameState.status === 'PLAYING' && !isPaused && !src.over && src.me !== null && myWaiting === null && !tumblingRef.current
    && (!src.online || (Online.canMove() && !!Online.mine && ((!Online.mine.pending && Online.state.rollSeq === null) || Online.unanswered())));
  const homeCounts = [0, 1, 2, 3].map(q => src.pieces[(q + view) % 4].filter(x => x === 56).length) as [number, number, number, number];
  const names = [0, 1, 2, 3].map(q => src.names[(q + view) % 4].toUpperCase());
  const usingTouch = touchRef.current.usingTouch;
  const showBoardLabels = gameState.status === 'PLAYING' && !isPaused && previewMode === 'none';
  const focused = focusedRef.current;

  return (
    <group>
      <MarketViewOffset />
      <CameraRig cameraPreset={cameraPreset} orbitYawRef={orbitYawRef} shakeRef={shakeRef} focusPosRef={focusPosRef}
        isTitleMode={gameState.status === 'START'} isPaused={isPaused}
        seatYaw={src.market && src.me != null ? -src.me * Math.PI / 2 : 0} />
      <LudoBoardAndWorld skin={shownSkin} patternSeed={patternSeed} canPlayerRoll={canPlayerRoll} onRequestRoll={triggerRoll}
        paused={isPaused && previewMode === 'none'} currentTurn={0} homeCounts={homeCounts} showBoardLabels={showBoardLabels} names={names} />
      {src.market && Market.tokens().map((t, i) => {
        const p = Market.pct(i), img = Market.image(i), col = shownSkin.factionColors[slotOf(i, view)].primary;
        return (
          <group key={'tag' + i} ref={(el: THREE.Group | null) => { tags.current[i] = el; }}>
            <Html center zIndexRange={[20, 0]} style={{pointerEvents: 'none'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 4, padding: '2px 7px 2px 2px', borderRadius: 999, whiteSpace: 'nowrap',
                background: 'rgba(16,8,6,0.88)', border: `2px solid ${col}`, color: '#fff3d6', font: '800 11px system-ui, sans-serif',
                boxShadow: i === src.me ? `0 0 0 2px #ffd98a, 0 0 12px ${col}` : 'none'}}>
                <span style={{width: 18, height: 18, borderRadius: 999, overflow: 'hidden', background: col, display: 'grid', placeItems: 'center', fontSize: 10}}>
                  {img ? <img src={img} alt="" referrerPolicy="no-referrer" style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : t.symbol.slice(0, 1)}
                </span>
                <span>{i === src.me ? 'YOU ' : ''}${t.symbol}</span>
                {p != null && Market.state.stage !== 'lobby' && <span style={{color: p > 0 ? '#9ccfa6' : p < 0 ? '#e39a8f' : '#e7d8bd'}}>{(p > 0 ? '+' : '') + p.toFixed(2)}%</span>}
              </div>
            </Html>
          </group>
        );
      })}
      {!src.market && <PhysicalDice ref={diceRef} skinId={skin.id} diceStyle={diceStyle} diceAnim={getDiceAnimForDiceStyle(diceStyle.id, skin.diceAnim)}
        canPlayerRoll={canPlayerRoll} paused={isPaused} onRequestRoll={triggerRoll} onSettled={() => {}} />}
      {previewMode === 'tokens' && <ShowcaseTokensTurntable skin={skin} pieceStyle={pieceStyle} />}
      {previewMode === 'dice' && (
        <ShowcaseDicePedestal diceStyle={diceStyle} diceAnim={getDiceAnimForDiceStyle(diceStyle.id, skin.diceAnim)}
          trimColor={skin.metalTrimColor} trimLight={skin.metalTrimLight} spinNonce={previewSpinNonce} />
      )}
      {[0, 1, 2, 3].flatMap(seat => [0, 1, 2, 3].map(i => {
        const id = `${seat}-${i}`, sel = seat === src.me && legalSet.has(i);
        return (
          <SculptedPawn key={id} ref={(el: THREE.Group | null) => { groups.current[id] = el; }} faction={slotOf(seat, view)} pawnIndex={i}
            skin={shownSkin} pieceStyle={pieceStyle} isSelectable={sel} isFocused={sel && focused === i} isFinished={src.pieces[seat][i] === 56}
            usingTouch={usingTouch} paused={isPaused} onSelect={() => sel && moveMine(i)} onHover={() => {}} />
        );
      }))}
      <ConfettiBurstSystem ref={confettiRef} paused={isPaused && previewMode === 'none'} />
    </group>
  );
}
const tmpTarget = new THREE.Vector3();

/** Synchronously probes WebGL2 support cleanly without leaking a context slot. */
function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    probeCanvas.width = 0;
    probeCanvas.height = 0;
    return true;
  } catch {
    return false;
  }
}

function WebGlUnavailableFallback() {
  return (
    <div
      role="alert"
      className="w-full h-full flex items-center justify-center bg-stone-950 text-amber-100 p-6 text-center text-sm">
      3D graphics unavailable on this device or browser tab.
    </div>
  );
}

const WEBGL_CONTEXT_ERROR_RE = /webgl2? context/i;

interface CanvasErrorBoundaryProps {
  readonly children: React.ReactNode;
}

interface CanvasErrorBoundaryState {
  readonly error: Error | null;
}

class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  state: CanvasErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): CanvasErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error): void {
    if (WEBGL_CONTEXT_ERROR_RE.test(error?.message ?? '')) {
      console.error(error);
    }
  }

  render(): React.ReactNode {
    const {error} = this.state;
    if (error) {
      if (!WEBGL_CONTEXT_ERROR_RE.test(error.message ?? '')) {
        throw error;
      }
      return <WebGlUnavailableFallback />;
    }
    return this.props.children;
  }
}

export interface GameProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  gameStateRef: MutableRefObject<GameState>;
  externalInputRef?: MutableRefObject<InputSnapshot>;
  touchRef: MutableRefObject<TouchState>;
  isPaused: boolean;
  cameraPreset: CameraPreset;
  skinId: BoardSkinId;
  forgeSignature: ForgeSignature | null;
  pieceStyle: PieceStyleId;
  diceStyleId: DiceStyleId;
  previewMode: StudioPreviewMode;
  previewSpinNonce: number;
  previewBurstNonce: number;
  aiSpeedMultiplier: number;
  assistOnRef: MutableRefObject<boolean>;
  actionBridgeRef: MutableRefObject<GameActionBridge | null>;
  onHudUpdate: (hud: LudoHudSnapshot) => void;
}

/** Root 3D Game Canvas component with inlined 3-point lighting, Rapier physics, and orbit drag. */
export function Game({
  gameState,
  setGameState,
  gameStateRef,
  externalInputRef,
  touchRef,
  isPaused,
  cameraPreset,
  skinId,
  forgeSignature,
  pieceStyle,
  diceStyleId,
  previewMode,
  previewSpinNonce,
  previewBurstNonce,
  aiSpeedMultiplier,
  assistOnRef,
  actionBridgeRef,
  onHudUpdate,
}: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Preserve native useInput hook so desktop keyboard stays active every frame!
  const inputRef = useInput(containerRef, {enabled: true, externalInputRef});
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);

  // Smooth horizontal drag-to-orbit camera around the handcrafted tabletop
  const orbitYawRef = useRef(0);
  const dragStateRef = useRef<{
    pointerId: number | null;
    lastX: number;
  }>({pointerId: null, lastX: 0});

  const handleOrbitDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.pointerId !== null) return;
    dragStateRef.current = {pointerId: e.pointerId, lastX: e.clientX};
  }, []);

  const handleOrbitMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragStateRef.current.lastX;
    dragStateRef.current.lastX = e.clientX;
    orbitYawRef.current -= dx * getConfig('orbitSensitivity');
  }, []);

  const handleOrbitUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.pointerId === e.pointerId) {
      dragStateRef.current.pointerId = null;
    }
  }, []);

  const skin = useMemo(
    () => applyForgeSignature(BOARD_SKINS[skinId], forgeSignature),
    [skinId, forgeSignature],
  );
  const diceStyle = DICE_STYLES[diceStyleId];
  const isDefaultSkin = skinId === 'mahogany' && !forgeSignature;
  const activeBgHex = isDefaultSkin ? getConfig('backgroundColor') : skin.bgColor;
  const activeAmbientColor = isDefaultSkin
    ? getConfig('ambientColor')
    : skin.ambientColor;
  const activeAmbientIntensity = isDefaultSkin
    ? getConfig('ambientIntensity')
    : skin.ambientIntensity;
  const activeSunColor = isDefaultSkin ? getConfig('sunColor') : skin.sunColor;
  const activeSunIntensity = isDefaultSkin
    ? getConfig('sunIntensity')
    : skin.sunIntensity;
  const activeHemiSky = isDefaultSkin
    ? getConfig('hemiSkyColor')
    : skin.hemiSkyColor;
  const activeHemiGround = isDefaultSkin
    ? getConfig('hemiGroundColor')
    : skin.hemiGroundColor;
  const activeHemiIntensity = isDefaultSkin
    ? getConfig('hemiIntensity')
    : skin.hemiIntensity;

  const createGlRenderer = useCallback(
    (defaultProps: Record<string, unknown>) => {
      try {
        const context =
          !defaultProps.context &&
          defaultProps.canvas instanceof HTMLCanvasElement
            ? (defaultProps.canvas.getContext('webgl2', {
                alpha: false,
                antialias: false,
                powerPreference: 'high-performance',
                preserveDrawingBuffer: false,
              }) ?? undefined)
            : undefined;
        const renderer = new THREE.WebGLRenderer({
          ...defaultProps,
          ...(context ? {context} : {}),
          alpha: false,
          antialias: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
        // Tone mapping is done by HighlightRolloff in the EffectComposer, which turns the renderer's own off.
        return renderer;
      } catch (err) {
        console.error(err);
        setWebGlAvailable(false);
        return new Promise<never>(() => {});
      }
    },
    [],
  );

  return (
    <div
      ref={containerRef}
      onPointerDown={handleOrbitDown}
      onPointerMove={handleOrbitMove}
      onPointerUp={handleOrbitUp}
      onPointerCancel={handleOrbitUp}
      className="w-full h-full canvas-wrapper touch-none select-none">
      {webGlAvailable ? (
        <CanvasErrorBoundary>
          <Canvas
            shadows
            dpr={[1, 1.25]}
            camera={INITIAL_CAMERA_CONFIG}
            gl={createGlRenderer}
            style={{width: '100%', height: '100%'}}>
            <SceneAtmosphereSync bgHex={activeBgHex} />

            <Suspense fallback={null}>
              {/* Inlined 3-Point Physically-Scaled Conservatory Lighting Rig */}
              <ambientLight
                color={activeAmbientColor}
                intensity={activeAmbientIntensity}
              />
              <TabletopSunLight
                color={activeSunColor}
                intensity={activeSunIntensity}
              />
              <hemisphereLight
                color={activeHemiSky}
                groundColor={activeHemiGround}
                intensity={activeHemiIntensity}
              />

              <Physics
                gravity={[0, getConfig('gravity'), 0]}
                paused={isPaused || gameState.status !== 'PLAYING'}
                timeStep={1 / 60}
                interpolate={false}>
                <LudoScene
                  gameState={gameState}
                  setGameState={setGameState}
                  inputRef={inputRef}
                  touchRef={touchRef}
                  gameStateRef={gameStateRef}
                  isPaused={isPaused}
                  cameraPreset={cameraPreset}
                  skin={skin}
                  patternSeed={forgeSignature?.patternSeed ?? 0}
                  pieceStyle={pieceStyle}
                  diceStyle={diceStyle}
                  previewMode={previewMode}
                  previewSpinNonce={previewSpinNonce}
                  previewBurstNonce={previewBurstNonce}
                  aiSpeedMultiplier={aiSpeedMultiplier}
                  assistOnRef={assistOnRef}
                  orbitYawRef={orbitYawRef}
                  actionBridgeRef={actionBridgeRef}
                  onHudUpdate={onHudUpdate}
                />
              </Physics>

              <EffectComposer multisampling={4}>
                <Bloom
                  luminanceThreshold={1.08}
                  luminanceSmoothing={0.85}
                  intensity={0.24}
                  mipmapBlur
                />
                <HighlightRolloff />
              </EffectComposer>
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback />
      )}
    </div>
  );
}
