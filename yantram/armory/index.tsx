// Entry for armory.js. The game calls globalThis.YT_MECH in place of its own mech (see build.py).
// YT_ARMORY holds the player's chassis choice; the menu's hangar reads and sets it.
import {useEffect, useRef} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import {MechVisual} from './mech';
import {CHASSIS, CHASSIS_ORDER, TEAM, type ChassisId} from './chassis';
import * as weapons from './weapons';

const KEY = 'yt-chassis';
const OWNED_KEY = 'yt-owned'; // the last list read from the armory, so solo play keeps won items while signed out

const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};
function cachedOwned(): string[] {
  try {
    const v = JSON.parse(store.get(OWNED_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

type Chain = {signedIn: boolean; points: number; owned: string[]; unclaimed: number; group: number | null; rec: number | null};
const listeners = new Set<() => void>();
let chosen: string = store.get(KEY) || 'vanguard';
let chain: Chain | null = null;
let owned: string[] = cachedOwned();

// Win-to-own (programs/armory): Vanguard and the standard guns and specials are everyone's; the other five mechs, the
// won guns and the EMP nova are won. Online, the Yantram program checks ownership itself; here it decides what the Hangar offers.
const armory = {
  CHASSIS,
  CHASSIS_ORDER,
  TEAM,
  ITEMS: ['titan', 'spectre', 'raptor', 'inferno', 'aegis', 'railgun', 'scatter', 'flamethrower', 'tesla', 'emp'],
  GUNS: ['railgun', 'scatter', 'flamethrower', 'tesla'],
  get mine(): ChassisId {
    return (chosen in CHASSIS && armory.owns(chosen) ? chosen : 'vanguard') as ChassisId;
  },
  get chosen() {
    return chosen;
  },
  setMine(id: ChassisId) {
    if (!(id in CHASSIS) || !armory.owns(id)) return;
    chosen = id;
    store.set(KEY, id);
  },
  owns(id: string) {
    return id === 'vanguard' || owned.includes(id);
  },
  get chain() {
    return chain;
  },
  // onchain.js hands over what the armory account says, after sign-in, a claim or a finished match
  setChain(c: Chain | null) {
    chain = c;
    if (c && c.signedIn) {
      owned = Array.isArray(c.owned) ? c.owned.slice() : [];
      store.set(OWNED_KEY, JSON.stringify(owned));
    }
    listeners.forEach((f) => f());
  },
  onChange(f: () => void) {
    listeners.add(f);
    return () => listeners.delete(f);
  },
  refresh() {
    return (globalThis as any).YantramChain?.armory?.read?.();
  },
  claim(id: string) {
    const A = (globalThis as any).YantramChain?.armory;
    if (!A) return Promise.reject(new Error('Online play is not available on this page.'));
    return A.claim(id);
  },
  primaries() {
    return ['gatling', 'plasma', 'concussion', ...armory.GUNS.filter((g) => armory.owns(g))];
  },
  specials() {
    return ['laser', 'mines', 'drone', ...(armory.owns('emp') ? ['emp'] : [])];
  },
  traits(id?: string) {
    return (CHASSIS[(id ?? armory.mine) as ChassisId] ?? CHASSIS.vanguard).traits;
  },
};
(globalThis as any).YT_ARMORY = armory;
// the game's solo match reads the player's traits through this (see build.py); online, the Yantram program applies
// them itself (programs/yantram, sim::TRAITS), so the page's own copy of the match keeps the standard numbers
(globalThis as any).YT_TRAIT = (k: string) =>
  ((globalThis as any).YT_NET?.role ?? 'none') === 'none' ? ((armory.traits() as any)[k] ?? 1) : 1;

function SSMech(props: any) {
  const {ytMine, ytMp, ytCfg, ytCoop, ...rest} = props;
  const faction: string = rest.faction;
  // In co-op the wingman is the red slot's player, and the red mech is the AI rival.
  const slotFaction = faction === 'wingman' ? 'red' : ytCoop && faction === 'red' ? null : faction;
  const slot = slotFaction ? ytMp?.slotsRef?.current?.find((q: any) => q.faction === slotFaction) : null;
  const isMine = slotFaction === (ytMine ?? 'blue');
  // online, the arena says which chassis each seat brought; in solo play the player's own pick. AI mechs are Vanguards
  // (they play with the standard numbers).
  const chassisId: string = slot?.isHuman && slot.chassis in CHASSIS ? slot.chassis : isMine && !slot ? armory.mine : 'vanguard';
  const loadout = slot?.loadout ?? (isMine ? ytCfg?.loadout : null);
  const primaryWeapon = loadout?.primary ?? 'gatling';
  return <MechVisual {...rest} chassisId={chassisId} primaryWeapon={primaryWeapon} />;
}

(globalThis as any).YT_MECH = SSMech;
(globalThis as any).YT_WPN = weapons;

// ---------------------------------------------------------------- hangar: one mech on a turntable, drag to turn it
const still = () => ({
  x: 0, y: 0, z: 0, bodyYaw: 0, torsoYaw: 0, armPitch: 0, speed: 0, transformT: 0, bankRoll: 0, alive: true,
  respawnBeam: 0, spawnShield: 0, recoil: 0, hitFlash: 0, hitJolt: 0, firing: false, boosting: false, onWater: false,
});

function HangarScene({id, weapon, view}: {id: string; weapon: string; view: any}) {
  const anim = useRef(still());
  const turn = useRef<any>(null);
  const {camera, size} = useThree() as any;
  useEffect(() => {
    // tall screens: step back so the whole mech fits the width
    const aspect = size.width / Math.max(1, size.height);
    const d = 14.5 * Math.max(1, 0.85 / aspect);
    camera.position.set(0, 5.2 + (d - 14.5) * 0.1, d);
    camera.lookAt(0, 3.7, 0);
  }, [camera, size.width, size.height]);
  useFrame((_: any, dt: number) => {
    if (!view.dragging) view.yaw += Math.min(dt, 0.05) * 0.45;
    if (turn.current) turn.current.rotation.y = view.yaw;
  });
  return (
    <group>
      <hemisphereLight args={['#dfe6ee', '#5d5a52', 1.5]} />
      <directionalLight position={[7, 12, 9]} intensity={2.6} />
      <directionalLight position={[-8, 6, -6]} intensity={0.9} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[5.2, 48]} />
        <meshLambertMaterial color="#3a3d40" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[5.0, 5.2, 48]} />
        <meshBasicMaterial color="#c9a24a" />
      </mesh>
      <group ref={turn}>
        <MechVisual key={id} faction="blue" chassisId={id} primaryWeapon={weapon} animRef={anim} />
      </group>
    </group>
  );
}

(armory as any).hangar = function hangar(canvas: HTMLCanvasElement, first: {id: string; weapon: string}) {
  const RT = (globalThis as any).YT_RT;
  if (!RT?.createRoot) return null;
  const view = {yaw: Math.PI - 0.6, dragging: false}; // start facing the camera, turned a little
  let cur = {...first}, x0 = 0;
  const size = () => ({width: canvas.clientWidth || 300, height: canvas.clientHeight || 300, top: 0, left: 0});
  const root = RT.createRoot(canvas);
  const draw = () => root.render(<HangarScene id={cur.id} weapon={cur.weapon} view={view} />);
  root.configure({size: size(), dpr: Math.min(2, devicePixelRatio || 1), camera: {fov: 38, near: 0.5, far: 80, position: [0, 5.2, 14.5]}, gl: {antialias: true}});
  draw();
  const down = (e: PointerEvent) => { view.dragging = true; x0 = e.clientX; canvas.setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent) => { if (!view.dragging) return; view.yaw += (e.clientX - x0) * 0.012; x0 = e.clientX; };
  const up = () => { view.dragging = false; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  return {
    set(next: {id?: string; weapon?: string}) { cur = {...cur, ...next}; draw(); },
    resize() { root.configure({size: size()}); },
    close() { root.unmount(); },
  };
};
export {MechVisual, SSMech};
