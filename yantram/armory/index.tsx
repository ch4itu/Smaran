// Entry for armory.js. The game calls globalThis.YT_MECH in place of its own mech (see build.py).
// YT_ARMORY holds the player's chassis choice; the menu's hangar reads and sets it.
import {useEffect, useRef} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import {MechVisual} from './mech';
import {CHASSIS, CHASSIS_ORDER, TEAM, type ChassisId} from './chassis';
import * as weapons from './weapons';

const KEY = 'yt-chassis';
const LOADOUT_KEY = 'yt-loadout';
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

// Every weapon, with one name everywhere (Hangar, Settings, online room, match). `won`: earned in the armory.
// The numbers in the lines are programs/yantram's (sim.rs PRIMARY, HEAVY, SPECIAL_COST and friends).
type Slot = 'primary' | 'heavy' | 'special';
type Weapon = {name: string; short: string; slot: Slot; won: boolean; color: string; line: string};
const WEAPONS: Record<string, Weapon> = {
  gatling: {name: 'Rotary Autocannon', short: 'ROTARY', slot: 'primary', won: false, color: '#ffbe0b', line: 'A fast stream of bullets, 10 damage each. Heats up if you hold the trigger too long.'},
  plasma: {name: 'Plasma Rifle', short: 'PLASMA', slot: 'primary', won: false, color: '#00f5ff', line: 'Plasma bolts, 16 each, 60% stronger against shields and turrets.'},
  concussion: {name: 'Concussion Cannon', short: 'CONCUSSION', slot: 'primary', won: false, color: '#ff922b', line: 'Slow, heavy shells, 32 each, that burst about 5 m wide.'},
  railgun: {name: 'Railgun', short: 'RAILGUN', slot: 'primary', won: true, color: '#9fc4e0', line: 'One heavy, very fast slug, 60 damage. Fires once every 0.9 s and heats up fast.'},
  scatter: {name: 'Scattergun', short: 'SCATTER', slot: 'primary', won: true, color: '#f2c14e', line: '7 pellets in a cone, 9 each. Strong up close, gone after about 35 m.'},
  flamethrower: {name: 'Flamethrower', short: 'FLAMER', slot: 'primary', won: true, color: '#ff6a1a', line: 'A stream of fire that splashes. Burns everything in front of you, out to about 18 m.'},
  tesla: {name: 'Tesla Cannon', short: 'TESLA', slot: 'primary', won: true, color: '#7fe8ff', line: 'A bolt at your target that arcs on to up to 3 more foes within 14 m, losing 30% each jump.'},
  missiles: {name: 'Seeker Missiles', short: 'SEEKER', slot: 'heavy', won: false, color: '#ff5c8a', line: 'Missiles that follow your locked target, in the air or on the ground. 10 per load.'},
  rockets: {name: 'Salvo Rockets', short: 'SALVO', slot: 'heavy', won: false, color: '#ff9f1c', line: 'Three rockets in a fan that fly straight. 8 per load.'},
  mortar: {name: 'Arcing Mortar', short: 'MORTAR', slot: 'heavy', won: false, color: '#c084fc', line: 'A high lob over walls and cover that bursts about 6 m wide. 8 per load.'},
  cluster: {name: 'Cluster Storm', short: 'CLUSTER', slot: 'heavy', won: true, color: '#fb7185', line: 'A lobbed shell that bursts at the top of its arc into 7 bomblets. 6 per load.'},
  swarm: {name: 'Micro-Swarm Pods', short: 'SWARM', slot: 'heavy', won: true, color: '#38bdf8', line: '8 small homing missiles from your shoulder pods, fanned out and climbing first. 7 per load.'},
  volt_orb: {name: 'Ball Lightning Orb', short: 'VOLT ORB', slot: 'heavy', won: true, color: '#67e8f9', line: 'A slow orb of lightning that zaps up to 2 foes within 16 m five times a second, then bursts.'},
  laser: {name: 'Sweeping Beam', short: 'BEAM', slot: 'special', won: false, color: '#ff2a55', line: 'A beam that sweeps in front of you and cuts through what it touches. 45% of your special bar.'},
  mines: {name: 'Proximity Mines', short: 'MINES', slot: 'special', won: false, color: '#facc15', line: 'Drops a mine where you stand. It goes off when a foe comes close. 30% of the bar.'},
  drone: {name: 'Strike Drone', short: 'DRONE', slot: 'special', won: false, color: '#38bdf8', line: 'A drone flies with you for 18 s and shoots nearby foes. 50% of the bar.'},
  emp: {name: 'EMP Nova', short: 'EMP', slot: 'special', won: true, color: '#5aa6c8', line: 'A 28 m blast around you that hurts every foe in it, shields most, and wipes out their shots. 55% of the bar.'},
  orbital: {name: 'Orbital Strike', short: 'ORBITAL', slot: 'special', won: true, color: '#e879f9', line: 'A beam from orbit on your locked target, or 26 m ahead, then two aftershocks. 70% of the bar.'},
};
const ORDER: Record<Slot, string[]> = {
  primary: ['gatling', 'plasma', 'concussion', 'railgun', 'scatter', 'flamethrower', 'tesla'],
  heavy: ['missiles', 'rockets', 'mortar', 'cluster', 'swarm', 'volt_orb'],
  special: ['laser', 'mines', 'drone', 'emp', 'orbital'],
};
const DEFAULT_LOADOUT = {primary: 'gatling', heavy: 'missiles', special: 'laser'};
function storedLoadout() {
  try {
    const v = JSON.parse(store.get(LOADOUT_KEY) || 'null');
    if (v && typeof v === 'object') return {...DEFAULT_LOADOUT, ...v};
  } catch {}
  const c = (globalThis as any).YT_CFG?.current?.loadout;
  return {...DEFAULT_LOADOUT, ...(c || {})};
}
let picked: Record<Slot, string> = storedLoadout();
// Win-to-own (programs/armory): Vanguard and the standard weapons are everyone's; the other five mechs and the won
// weapons are won. Online, the Yantram program checks ownership itself; here it decides what the Hangar offers.
const armory = {
  CHASSIS,
  CHASSIS_ORDER,
  TEAM,
  ITEMS: ['titan', 'spectre', 'raptor', 'inferno', 'aegis', ...Object.keys(WEAPONS).filter((k) => WEAPONS[k].won)],
  GUNS: ['railgun', 'scatter', 'flamethrower', 'tesla'],
  WEAPONS,
  ORDER,
  // the loadout the player brings to every match, solo and online; anything not owned falls back to the standard one
  get loadout(): Record<Slot, string> {
    const out = {...DEFAULT_LOADOUT} as Record<Slot, string>;
    for (const k of Object.keys(ORDER) as Slot[]) if (ORDER[k].includes(picked[k]) && armory.owns(picked[k])) out[k] = picked[k];
    return out;
  },
  setWeapon(id: string) {
    const w = WEAPONS[id];
    if (!w || !armory.owns(id)) return;
    picked = {...picked, [w.slot]: id};
    store.set(LOADOUT_KEY, JSON.stringify(picked));
    listeners.forEach((f) => f());
  },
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
    return id === 'vanguard' || (id in WEAPONS && !WEAPONS[id].won) || owned.includes(id);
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
    return ORDER.primary.filter((g) => armory.owns(g));
  },
  heavies() {
    return ORDER.heavy.filter((g) => armory.owns(g));
  },
  specials() {
    return ORDER.special.filter((g) => armory.owns(g));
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

// a heavy weapon or special on its own: boxes in the menu's model units (CSS pixels, y down), turned to 3D
function WeaponModel({boxes}: {boxes: any[]}) {
  return (
    <group position={[0, 2.6, 0]} scale={0.13}>
      {boxes.map(([x, y, z, w, h, d, c, rz]: any[], i: number) => (
        <mesh key={i} position={[x, -y, z]} rotation={[0, 0, -rz * Math.PI / 180]}>
          <boxGeometry args={[w, h, d]} />
          <meshLambertMaterial color={c} />
        </mesh>
      ))}
    </group>
  );
}

function HangarScene({id, weapon, view, item}: {id: string; weapon: string; view: any; item?: any[] | null}) {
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
        {item ? <WeaponModel boxes={item} /> : <MechVisual key={id} faction="blue" chassisId={id} primaryWeapon={weapon} animRef={anim} />}
      </group>
    </group>
  );
}

(armory as any).hangar = function hangar(canvas: HTMLCanvasElement, first: {id: string; weapon: string; item?: any[] | null}) {
  const RT = (globalThis as any).YT_RT;
  if (!RT?.createRoot) return null;
  const view = {yaw: Math.PI - 0.6, dragging: false}; // start facing the camera, turned a little
  let cur = {...first}, x0 = 0;
  // measured on the stage around the canvas: the renderer pins the canvas's own size in pixels
  const box = () => canvas.parentElement || canvas;
  const size = () => ({width: box().clientWidth || 300, height: box().clientHeight || 300, top: 0, left: 0});
  const root = RT.createRoot(canvas);
  const draw = () => root.render(<HangarScene id={cur.id} weapon={cur.weapon} view={view} item={cur.item} />);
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
    set(next: {id?: string; weapon?: string; item?: any[] | null}) { cur = {...cur, ...next}; draw(); },
    resize() { root.configure({size: size()}); },
    close() { root.unmount(); },
  };
};
export {MechVisual, SSMech};
