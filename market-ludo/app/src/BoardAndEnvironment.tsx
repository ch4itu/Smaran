import {Html} from '@react-three/drei';
import {useFrame} from '@react-three/fiber';
import {CuboidCollider, RigidBody} from '@react-three/rapier';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {type BoardSkinConfig, THEME} from './constants';
import {
  FACTION_START_OFFSET,
  gridToWorld,
  HOME_STRETCH_COORDS,
  MAIN_TRACK_COORDS,
  STAR_SAFE_INDICES,
  TILE_SIZE,
  YARD_SLOTS,
} from './ludoLogic';
import type {FactionId, Position3D} from './types';
import {createSeededRandom} from './utils';

export {SculptedPawn, type SculptedPawnProps} from './PieceModels';

export const DICE_TRAY_POS: Position3D = [0, 0, 8.25];
export const DICE_TRAY_INNER_W = 2.8;
export const DICE_TRAY_INNER_D = 1.9;

function createCanvasTexture(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  size = 256,
  repeat = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function makeNoise2D(seed: number) {
  const rng = createSeededRandom(seed);
  const p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a: number, b: number, t: number) => a + t * (b - a);
  const grad = (h: number, x: number, y: number) =>
    (h & 1 ? x : -x) + (h & 2 ? y : -y);
  return (x: number, y: number) => {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const u = fade(fx);
    const v = fade(fy);
    const A = p[X] + Y;
    const B = p[X + 1] + Y;
    return lerp(
      lerp(grad(p[A], fx, fy), grad(p[B], fx - 1, fy), u),
      lerp(grad(p[A + 1], fx, fy - 1), grad(p[B + 1], fx - 1, fy - 1), u),
      v,
    );
  };
}

/** 8-pointed compass-rose embossed medallion for safe tiles. */
function useStarGeometry() {
  return useMemo(() => {
    const shape = new THREE.Shape();
    const spikes = 8;
    const outerR = TILE_SIZE * 0.35;
    const innerR = TILE_SIZE * 0.13;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);
}

/** Directional arrow chevron geometry for Home Entry Gate tiles. */
function useChevronGeometry() {
  return useMemo(() => {
    const s = TILE_SIZE * 0.25;
    const shape = new THREE.Shape();
    shape.moveTo(0, s);
    shape.lineTo(s * 0.88, -s * 0.65);
    shape.lineTo(0, -s * 0.2);
    shape.lineTo(-s * 0.88, -s * 0.65);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.02,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);
}

/** Center sanctuary triangular wedge geometry for each faction. */
function useWedgeGeometry() {
  return useMemo(() => {
    const half = TILE_SIZE * 1.5;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-half, -half);
    shape.lineTo(half, -half);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.042,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);
}

/** Smooth horizon haze cylinder matching scene background and fog. */
function HazeWall({
  radius = 46,
  height = 18,
  color,
}: {
  radius?: number;
  height?: number;
  color: string;
}) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      const col = new THREE.Color(color);
      const r = Math.round(col.r * 255);
      const g = Math.round(col.g * 255);
      const b = Math.round(col.b * 255);
      const gr = ctx.createLinearGradient(0, 256, 0, 0);
      gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
      gr.addColorStop(0.58, `rgba(${r},${g},${b},0.45)`);
      gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 16, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [color]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <mesh position={[0, height * 0.35 - 4.5, 0]}>
      <cylinderGeometry args={[radius, radius, height, 40, 1, true]} />
      <meshBasicMaterial
        map={texture}
        transparent
        side={THREE.DoubleSide}
        fog={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Drifting crystalline dust motes floating in slow spiral currents around the Sanctum. */
const moteDummy = new THREE.Object3D();

function SunlitDustMotes({paused, color}: {paused: boolean; color: string}) {
  const count = 72;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const rng = createSeededRandom(9021);
    return Array.from({length: count}, () => ({
      radius: 7.5 + rng() * 14,
      angle: rng() * Math.PI * 2,
      y: 0.6 + rng() * 9.5,
      speed: 0.14 + rng() * 0.28,
      phase: rng() * Math.PI * 2,
      scale: 0.032 + rng() * 0.045,
    }));
  }, []);

  useFrame(({clock}) => {
    if (paused || !meshRef.current) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const ang = s.angle + t * s.speed * 0.22;
      const y = ((s.y + t * s.speed * 0.55) % 10.5) + 0.3;
      const x = Math.cos(ang) * s.radius;
      const z = Math.sin(ang) * s.radius;
      moteDummy.position.set(x, y, z);
      moteDummy.rotation.set(t * 0.8 + s.phase, t * 1.1, 0);
      moteDummy.scale.setScalar(
        s.scale * (0.72 + 0.38 * Math.sin(t * 2.2 + s.phase)),
      );
      moteDummy.updateMatrix();
      meshRef.current.setMatrixAt(i, moteDummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={color} transparent opacity={0.72} />
    </instancedMesh>
  );
}

/** Hovering Kinetic Armillary Centerpiece gently rotating above the central Sanctuary crown. */
function CenterSanctuaryAstrolabe({
  trimColor,
  trimLight,
  activeColor,
  activeEmissive,
  paused,
}: {
  trimColor: string;
  trimLight: string;
  activeColor: string;
  activeEmissive: string;
  paused: boolean;
}) {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();
    if (outerRingRef.current) {
      outerRingRef.current.rotation.y = t * 0.7;
      outerRingRef.current.rotation.x = 0.55 + Math.sin(t * 0.9) * 0.16;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.y = -t * 1.15;
      innerRingRef.current.rotation.z = 0.75 + Math.cos(t * 0.8) * 0.2;
    }
    if (coreRef.current) {
      coreRef.current.position.y = 0.62 + Math.sin(t * 2.6) * 0.05;
      coreRef.current.rotation.y = t * 1.8;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      <mesh ref={outerRingRef} position={[0, 0.62, 0]}>
        <torusGeometry args={[0.36, 0.018, 8, 28]} />
        <meshStandardMaterial
          color={trimLight}
          emissive={trimColor}
          emissiveIntensity={0.38}
          metalness={0.92}
          roughness={0.18}
        />
      </mesh>
      <mesh ref={innerRingRef} position={[0, 0.62, 0]}>
        <torusGeometry args={[0.26, 0.016, 8, 24]} />
        <meshStandardMaterial
          color={trimColor}
          emissive={activeEmissive}
          emissiveIntensity={0.45}
          metalness={0.9}
          roughness={0.2}
        />
      </mesh>
      <mesh ref={coreRef} position={[0, 0.62, 0]} castShadow>
        <octahedronGeometry args={[0.13, 0]} />
        <meshStandardMaterial
          color={activeColor}
          emissive={activeEmissive}
          emissiveIntensity={1.55}
          metalness={0.35}
          roughness={0.15}
        />
      </mesh>
    </group>
  );
}

/** Counter-rotating Giant Celestial Orrery Rings cradling the entire handcrafted tabletop! */
function KineticOrreryRings({
  trimColor,
  trimLight,
  glowColor,
  paused,
}: {
  trimColor: string;
  trimLight: string;
  glowColor: string;
  paused: boolean;
}) {
  const outerRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Group>(null);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();
    if (outerRef.current) outerRef.current.rotation.y = t * 0.09;
    if (innerRef.current) innerRef.current.rotation.y = -t * 0.14;
  });

  const nodes = useMemo(() => {
    return Array.from({length: 8}, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return [Math.cos(a) * 13.7, 0, Math.sin(a) * 13.7] as Position3D;
    });
  }, []);

  return (
    <group position={[0, -0.45, 0.6]}>
      {/* Outer Azimuth Orrery Ring with 8 luminous compass nodes */}
      <group ref={outerRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[13.7, 0.075, 10, 64]} />
          <meshStandardMaterial
            color={trimColor}
            emissive={trimColor}
            emissiveIntensity={0.25}
            metalness={0.9}
            roughness={0.22}
          />
        </mesh>
        {nodes.map((pos, idx) => (
          <mesh key={`onode-${idx}`} position={pos}>
            <octahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial
              color={trimLight}
              emissive={glowColor}
              emissiveIntensity={1.2}
              metalness={0.75}
              roughness={0.2}
            />
          </mesh>
        ))}
      </group>

      {/* Inner Tilted Meridian Ring */}
      <group ref={innerRef} position={[0, -0.35, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[12.95, 0.045, 8, 56]} />
          <meshStandardMaterial
            color={trimLight}
            emissive={trimColor}
            emissiveIntensity={0.22}
            metalness={0.92}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Kinetic Suspended Armillary Lantern (castShadow=false on light for smooth FPS). */
function KineticArmillaryLantern({
  position,
  seed,
  paused,
  metalColor,
  metalLight,
  glowColor,
}: {
  position: Position3D;
  seed: number;
  paused: boolean;
  metalColor: string;
  metalLight: string;
  glowColor: string;
  [key: string]: any;
}) {
  const lightRef = useRef<THREE.PointLight>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const crystalRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime() + seed * 4.7;
    if (lightRef.current) {
      lightRef.current.intensity =
        7 + Math.sin(t * 7.2) * 0.5 + Math.sin(t * 14.5) * 0.25;
    }
    if (ringARef.current) {
      ringARef.current.rotation.y = t * 1.1;
      ringARef.current.rotation.x = 0.65;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.y = -t * 1.45;
      ringBRef.current.rotation.z = 0.72;
    }
    if (crystalRef.current) {
      crystalRef.current.position.y = 1.08 + Math.sin(t * 2.4) * 0.08;
      crystalRef.current.rotation.y = t * 1.7;
    }
  });

  return (
    <group position={position}>
      {/* Sculpted triangular tripod pedestal */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.34, 0.5, 6]} />
        <meshStandardMaterial
          color={metalColor}
          metalness={0.86}
          roughness={0.26}
        />
      </mesh>
      {/* Twin counter-rotating brass armillary gimbal rings */}
      <mesh ref={ringARef} position={[0, 1.08, 0]}>
        <torusGeometry args={[0.48, 0.032, 8, 24]} />
        <meshStandardMaterial
          color={metalLight}
          metalness={0.92}
          roughness={0.2}
        />
      </mesh>
      <mesh ref={ringBRef} position={[0, 1.08, 0]}>
        <torusGeometry args={[0.36, 0.026, 8, 20]} />
        <meshStandardMaterial
          color={metalColor}
          metalness={0.88}
          roughness={0.24}
        />
      </mesh>
      {/* Levitating luminous crystal core */}
      <mesh ref={crystalRef} position={[0, 1.08, 0]}>
        <octahedronGeometry args={[0.24, 0]} />
        <meshStandardMaterial
          color="#fff7de"
          emissive={glowColor}
          emissiveIntensity={2.2}
          roughness={0.15}
        />
      </mesh>
      <pointLight
        ref={lightRef}
        position={[0, 1.1, 0]}
        color={glowColor}
        intensity={7}
        distance={14}
        decay={1.4}
        castShadow={false}
      />
    </group>
  );
}

/** Levitating Split Monolith Spire (replaces standard pillars with avant-garde floating architecture). */
function FloatingMonolithSpire({
  position,
  index,
  bodyColor,
  capColor,
  glowColor,
  metalness,
  paused,
}: {
  position: Position3D;
  index: number;
  bodyColor: string;
  capColor: string;
  glowColor: string;
  metalness: number;
  paused: boolean;
  [key: string]: any;
}) {
  const upperRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime() + index * 1.3;
    if (upperRef.current) {
      upperRef.current.position.y = 6.2 + Math.sin(t * 1.15) * 0.28;
      upperRef.current.rotation.y = Math.sin(t * 0.5) * 0.18;
    }
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 0.65;
    }
  });

  return (
    <group position={position}>
      {/* Grounded hexagonal plinth */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.85, 1.15, 1.0, 6]} />
        <meshStandardMaterial color={bodyColor} roughness={0.7} />
      </mesh>
      {/* Tapered lower monolith shaft */}
      <mesh position={[0, 2.75, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.48, 0.72, 3.6, 6]} />
        <meshStandardMaterial color={bodyColor} roughness={0.62} />
      </mesh>
      {/* Glowing metallic levitation ring between split segments */}
      <mesh
        ref={haloRef}
        position={[0, 4.95, 0]}
        rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.82, 0.055, 8, 24]} />
        <meshStandardMaterial
          color={capColor}
          emissive={glowColor}
          emissiveIntensity={0.6}
          metalness={Math.max(0.7, metalness)}
          roughness={0.24}
        />
      </mesh>
      {/* Floating upper obelisk crown */}
      <group ref={upperRef} position={[0, 6.2, 0]}>
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.52, 2.2, 6]} />
          <meshStandardMaterial color={bodyColor} roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.55, 0]} castShadow>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial
            color={capColor}
            emissive={glowColor}
            emissiveIntensity={0.75}
            metalness={0.85}
            roughness={0.22}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Avant-garde Sculpted Geometric Origami Botanical Plinth replacing ordinary cypress trees. */
function SculptedOrigamiPlanter({
  position,
  scale,
  yaw,
  tintHex,
  potColor,
  trimColor,
  glowColor,
}: {
  position: Position3D;
  scale: number;
  yaw: number;
  tintHex: string;
  potColor: string;
  trimColor: string;
  glowColor: string;
  [key: string]: any;
}) {
  return (
    <group position={position} rotation={[0, yaw, 0]} scale={scale}>
      {/* Faceted hexagonal chalice basin */}
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.66, 0.4, 0.96, 6]} />
        <meshStandardMaterial color={potColor} roughness={0.65} flatShading />
      </mesh>
      <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.66, 0.06, 8, 6]} />
        <meshStandardMaterial color={trimColor} metalness={0.85} roughness={0.26} />
      </mesh>
      {/* Helical twisted crystal-botanical blades */}
      <mesh position={[0, 1.85, 0]} rotation={[0, 0.25, 0]} castShadow>
        <octahedronGeometry args={[0.78, 0]} />
        <meshStandardMaterial color={tintHex} roughness={0.72} flatShading />
      </mesh>
      <mesh position={[0, 2.95, 0]} rotation={[0, 0.75, 0]} castShadow>
        <octahedronGeometry args={[0.56, 0]} />
        <meshStandardMaterial color={tintHex} roughness={0.68} flatShading />
      </mesh>
      <mesh position={[0, 3.85, 0]} castShadow>
        <octahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial
          color={trimColor}
          emissive={glowColor}
          emissiveIntensity={0.65}
          metalness={0.85}
          roughness={0.22}
        />
      </mesh>
    </group>
  );
}

const starDummy = new THREE.Object3D();
const starColorScratch = new THREE.Color();

/**
 * Procedural 3D Celestial Sky & Cosmic Landmarks rendered around the tabletop
 * whenever a space/cosmic theme (Moon, Space, Mars, Andromeda, Galaxy, Cosmic) is active.
 */
function CosmicSkyBackdrop({
  skinId,
  paused,
}: {
  skinId: BoardSkinConfig['id'];
  paused: boolean;
}) {
  const starMeshRef = useRef<THREE.InstancedMesh>(null);
  const featureRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const starCount = 160;

  const stars = useMemo(() => {
    const rng = createSeededRandom(5512);
    return Array.from({length: starCount}, () => {
      const theta = rng() * Math.PI * 2;
      const phi = 0.25 + rng() * 1.1;
      const radius = 28 + rng() * 14;
      return {
        x: Math.cos(theta) * Math.cos(phi) * radius,
        y: 3 + Math.sin(phi) * radius * 0.72,
        z: Math.sin(theta) * Math.cos(phi) * radius,
        scale: 0.08 + rng() * 0.14,
        phase: rng() * Math.PI * 2,
        hue: rng(),
      };
    });
  }, []);

  useEffect(() => {
    const mesh = starMeshRef.current;
    if (!mesh) return;
    for (let i = 0; i < starCount; i++) {
      const s = stars[i];
      if (skinId === 'andromeda') {
        starColorScratch.set(
          s.hue < 0.35 ? '#5eead4' : s.hue < 0.7 ? '#f9a8d4' : '#ffffff',
        );
      } else if (skinId === 'galaxy') {
        starColorScratch.set(
          s.hue < 0.4 ? '#fde047' : s.hue < 0.75 ? '#93c5fd' : '#ffffff',
        );
      } else if (skinId === 'mars') {
        starColorScratch.set(s.hue < 0.5 ? '#ffd9a8' : '#ffffff');
      } else {
        starColorScratch.set(s.hue < 0.35 ? '#bae6fd' : '#ffffff');
      }
      mesh.setColorAt(i, starColorScratch);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [skinId, stars]);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();
    if (starMeshRef.current) {
      for (let i = 0; i < starCount; i++) {
        const s = stars[i];
        const tw = 0.65 + 0.45 * Math.sin(t * 2.2 + s.phase);
        starDummy.position.set(s.x, s.y, s.z);
        starDummy.scale.setScalar(s.scale * tw);
        starDummy.updateMatrix();
        starMeshRef.current.setMatrixAt(i, starDummy.matrix);
      }
      starMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (featureRef.current) {
      featureRef.current.rotation.y = t * 0.08;
    }
    if (ringARef.current) {
      ringARef.current.rotation.z = t * 0.18;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z = -t * 0.12;
    }
  });

  const isCosmic =
    skinId === 'moon' ||
    skinId === 'space' ||
    skinId === 'mars' ||
    skinId === 'andromeda' ||
    skinId === 'galaxy' ||
    skinId === 'cosmic' ||
    skinId === 'quantum' ||
    skinId === 'hyperbolt';
  if (!isCosmic) return null;

  return (
    <group>
      {/* Twinkling 3D Instanced Starfield Dome */}
      <instancedMesh ref={starMeshRef} args={[undefined, undefined, starCount]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffffff" fog={false} />
      </instancedMesh>

      {/* Theme-Specific Hero Celestial Landmark in the Sky */}
      <group ref={featureRef} position={[0, 12.5, -24]}>
        {skinId === 'moon' && (
          /* Glowing Blue-White Earthrise floating over the Lunar Horizon */
          <group>
            <mesh>
              <sphereGeometry args={[4.4, 24, 20]} />
              <meshStandardMaterial
                color="#2563eb"
                emissive="#1d4ed8"
                emissiveIntensity={0.9}
                roughness={0.5}
              />
            </mesh>
            <mesh rotation={[0.4, 0.8, 0.2]} scale={1.03}>
              <sphereGeometry args={[4.4, 18, 16]} />
              <meshBasicMaterial
                color="#e0f2fe"
                transparent
                opacity={0.32}
                wireframe
                fog={false}
              />
            </mesh>
          </group>
        )}

        {skinId === 'space' && (
          /* Ringed Ice Giant Planet in Deep Space */
          <group rotation={[0.35, 0, -0.22]}>
            <mesh>
              <sphereGeometry args={[3.6, 24, 20]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#0369a1"
                emissiveIntensity={0.85}
                roughness={0.4}
              />
            </mesh>
            <mesh ref={ringARef} rotation={[Math.PI / 2, 0, 0]}>
              <ringGeometry args={[4.8, 7.6, 48]} />
              <meshBasicMaterial
                color="#bae6fd"
                transparent
                opacity={0.52}
                side={THREE.DoubleSide}
                fog={false}
              />
            </mesh>
          </group>
        )}

        {skinId === 'mars' && (
          /* Twin Martian Moons (Phobos & Deimos) + Warm Red Solar Glow */
          <group>
            <mesh position={[-6.5, 2.2, 0]}>
              <dodecahedronGeometry args={[1.55, 1]} />
              <meshStandardMaterial
                color="#c99b7a"
                emissive="#7c3e26"
                emissiveIntensity={0.45}
                roughness={0.85}
                flatShading
              />
            </mesh>
            <mesh position={[7.2, 4.4, -2]}>
              <dodecahedronGeometry args={[0.95, 1]} />
              <meshStandardMaterial
                color="#e6bfa0"
                emissive="#9a5233"
                emissiveIntensity={0.45}
                roughness={0.85}
                flatShading
              />
            </mesh>
          </group>
        )}

        {skinId === 'andromeda' && (
          /* Giant Tilted Twin-Spiral Andromeda Nebula Disc */
          <group rotation={[0.95, 0.2, -0.3]}>
            <mesh>
              <sphereGeometry args={[2.2, 18, 16]} />
              <meshBasicMaterial color="#fdf2f8" fog={false} />
            </mesh>
            <mesh ref={ringARef}>
              <ringGeometry args={[2.5, 6.2, 48]} />
              <meshBasicMaterial
                color="#f472b6"
                transparent
                opacity={0.5}
                side={THREE.DoubleSide}
                fog={false}
              />
            </mesh>
            <mesh ref={ringBRef} position={[0, 0, 0.1]}>
              <ringGeometry args={[5.4, 9.6, 48]} />
              <meshBasicMaterial
                color="#2dd4bf"
                transparent
                opacity={0.42}
                side={THREE.DoubleSide}
                fog={false}
              />
            </mesh>
          </group>
        )}

        {skinId === 'quantum' && (
          /* Interlocking Mint-and-Violet Quantum Warp Portal Gates */
          <group>
            <mesh ref={ringARef} rotation={[0.35, 0.2, 0]}>
              <torusGeometry args={[5.8, 0.28, 12, 48]} />
              <meshBasicMaterial color="#34f5c5" fog={false} />
            </mesh>
            <mesh ref={ringBRef} rotation={[-0.55, 0.4, 0.3]}>
              <torusGeometry args={[4.1, 0.24, 12, 42]} />
              <meshBasicMaterial color="#c084fc" fog={false} />
            </mesh>
            <mesh>
              <octahedronGeometry args={[1.9, 0]} />
              <meshBasicMaterial color="#f0abfc" wireframe fog={false} />
            </mesh>
          </group>
        )}

        {skinId === 'hyperbolt' && (
          /* Twin Electric Accelerator Speed Rings + Golden Plasma Core */
          <group rotation={[0.25, 0, 0]}>
            <mesh ref={ringARef}>
              <torusGeometry args={[6.4, 0.22, 10, 48]} />
              <meshBasicMaterial color="#22d3ee" fog={false} />
            </mesh>
            <mesh ref={ringBRef} rotation={[0.6, 0.3, 0]}>
              <torusGeometry args={[4.5, 0.26, 10, 40]} />
              <meshBasicMaterial color="#fde047" fog={false} />
            </mesh>
            <mesh>
              <octahedronGeometry args={[2.1, 0]} />
              <meshBasicMaterial color="#fef08a" fog={false} />
            </mesh>
          </group>
        )}

        {skinId === 'cosmic' && (
          /* Radiant Orchid-and-Gold Astral Crystal Constellation */
          <group rotation={[0.4, 0.3, 0.2]}>
            <mesh>
              <octahedronGeometry args={[2.8, 0]} />
              <meshBasicMaterial color="#f0abfc" fog={false} />
            </mesh>
            <mesh ref={ringARef}>
              <ringGeometry args={[3.8, 6.2, 6]} />
              <meshBasicMaterial
                color="#e879f9"
                transparent
                opacity={0.5}
                side={THREE.DoubleSide}
                fog={false}
              />
            </mesh>
            <mesh ref={ringBRef} position={[0, 0, 0.15]}>
              <ringGeometry args={[6.8, 9.2, 6]} />
              <meshBasicMaterial
                color="#fde68a"
                transparent
                opacity={0.38}
                side={THREE.DoubleSide}
                fog={false}
              />
            </mesh>
          </group>
        )}

        {skinId === 'galaxy' && (
          /* Radiant Golden-Sapphire Spiral Galaxy Wheel */
          <group rotation={[0.85, 0.15, 0.25]}>
            <mesh>
              <sphereGeometry args={[2.4, 20, 16]} />
              <meshBasicMaterial color="#fef08a" fog={false} />
            </mesh>
            <mesh ref={ringARef}>
              <ringGeometry args={[2.6, 6.5, 48]} />
              <meshBasicMaterial
                color="#facc15"
                transparent
                opacity={0.5}
                side={THREE.DoubleSide}
                fog={false}
              />
            </mesh>
            <mesh ref={ringBRef} position={[0, 0, 0.12]}>
              <ringGeometry args={[5.8, 10.2, 48]} />
              <meshBasicMaterial
                color="#818cf8"
                transparent
                opacity={0.42}
                side={THREE.DoubleSide}
                fog={false}
              />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

/** Home entry gate arrows pointing cleanly into each faction's home column. */
const HOME_GATE_ARROWS: Record<number, {faction: FactionId; rotY: number}> = {
  50: {faction: 0, rotY: 0},
  11: {faction: 1, rotY: -Math.PI / 2},
  24: {faction: 2, rotY: Math.PI},
  37: {faction: 3, rotY: Math.PI / 2},
};

/** Animated 3D Active-Player Turn Beacon hovering over the currently playing faction's yard. */
function ActiveYardBeacon({
  position,
  color,
  emissive,
  yardW,
  paused,
}: {
  position: Position3D;
  color: string;
  emissive: string;
  yardW: number;
  paused: boolean;
}) {
  const frameRef = useRef<THREE.Group>(null);
  const prismRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();
    const pulse = 1 + Math.sin(t * 5.2) * 0.025;
    if (frameRef.current) {
      frameRef.current.scale.set(pulse, 1, pulse);
    }
    if (prismRef.current) {
      prismRef.current.position.y = 1.58 + Math.sin(t * 4.4) * 0.16;
      prismRef.current.rotation.y = t * 2.2;
    }
    if (ringRef.current) {
      const rs = 1 + Math.sin(t * 5.0) * 0.12;
      ringRef.current.scale.set(rs, rs, 1);
      ringRef.current.rotation.z = -t * 1.1;
    }
  });

  const half = yardW / 2 + 0.04;
  const barLen = yardW + 0.18;

  return (
    <group position={position}>
      <group ref={frameRef}>
        {[
          [0, 0.045, -half, barLen, 0.075, 0.11],
          [0, 0.045, half, barLen, 0.075, 0.11],
          [-half, 0.045, 0, 0.11, 0.075, barLen],
          [half, 0.045, 0, 0.11, 0.075, barLen],
        ].map(([x, y, z, w, h, d], idx) => (
          <mesh key={`ayb-${idx}`} position={[x, y, z]}>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial
              color="#fff4bf"
              emissive={emissive}
              emissiveIntensity={2.0}
              roughness={0.2}
            />
          </mesh>
        ))}
      </group>

      <mesh
        ref={ringRef}
        position={[0, 0.025, 0]}
        rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.56, 28]} />
        <meshBasicMaterial
          color="#fff099"
          transparent
          opacity={0.82}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh ref={prismRef} position={[0, 1.58, 0]} castShadow>
        <octahedronGeometry args={[0.26, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={1.65}
          metalness={0.45}
          roughness={0.18}
        />
      </mesh>
    </group>
  );
}

/** Full handcrafted 3D Kinetic Orrery Ludo Board + Floating Monolith Observatory. */
export const LudoBoardAndWorld = React.memo(function LudoBoardAndWorld({
  skin,
  patternSeed = 0,
  canPlayerRoll,
  onRequestRoll,
  paused,
  currentTurn,
  homeCounts,
  showBoardLabels,
  names,
}: {
  skin: BoardSkinConfig;
  patternSeed?: number;
  canPlayerRoll: boolean;
  onRequestRoll: () => void;
  paused: boolean;
  currentTurn: FactionId;
  homeCounts: [number, number, number, number];
  showBoardLabels: boolean;
  /** Ludo Freeflow: the players' names on the corner plates */
  names?: string[];
}) {
  const starGeo = useStarGeometry();
  const chevronGeo = useChevronGeometry();
  const wedgeGeo = useWedgeGeometry();
  const trayGlowRef = useRef<THREE.MeshStandardMaterial>(null);

  // Undulating sanctum courtyard terrain geometry
  const courtyardGeo = useMemo(() => {
    const size = 96;
    const geom = new THREE.PlaneGeometry(size, size, 32, 32);
    const noise = makeNoise2D(404);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getY(i);
      const dist = Math.hypot(vx, vz);
      let y = 0;
      if (dist > 14) {
        const outerT = Math.min(1, (dist - 14) / 22);
        y += noise(vx * 0.08, vz * 0.08) * 2.1 * outerT;
      }
      if (dist > 34) {
        const dropT = (dist - 34) / 14;
        y -= dropT * dropT * 4.5;
      }
      pos.setZ(i, y);
    }
    geom.computeVertexNormals();
    return geom;
  }, []);

  useEffect(() => {
    return () => {
      courtyardGeo.dispose();
    };
  }, [courtyardGeo]);

  // Procedural bespoke Art-Deco Filigree Canvas Textures (uniquely mutated by patternSeed when forged!)
  const {woodTex, floorTex, feltTex, cellBevelTex} = useMemo(() => {
    const wood = createCanvasTexture((ctx, w, h) => {
      ctx.fillStyle = skin.woodGrainBase;
      ctx.fillRect(0, 0, w, h);
      const rng = createSeededRandom(101 + patternSeed);
      for (let i = 0; i < 160; i++) {
        const y = rng() * h;
        const thick = 1 + rng() * 4;
        ctx.fillStyle = rng() > 0.5 ? skin.woodGrainLight : skin.woodGrainDark;
        ctx.fillRect(0, y, w, thick);
      }
      // Subtle inlaid geometric filigree veining
      ctx.strokeStyle = skin.woodGrainLight;
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 28; i++) {
        ctx.beginPath();
        const y0 = rng() * h;
        ctx.moveTo(0, y0);
        ctx.bezierCurveTo(
          w * 0.33,
          y0 + (rng() - 0.5) * 20,
          w * 0.66,
          y0 + (rng() - 0.5) * 20,
          w,
          y0,
        );
        ctx.stroke();
      }
    }, 256, 2);

    // Sacred-geometry astrolabe courtyard mosaic floor
    const floor = createCanvasTexture((ctx, w, h) => {
      ctx.fillStyle = skin.courtyardTileB;
      ctx.fillRect(0, 0, w, h);
      const cells = 4;
      const step = w / cells;
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          ctx.fillStyle =
            (r + c) % 2 === 0 ? skin.courtyardTileA : skin.courtyardTileB;
          ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
          // Sacred diamond inlay at tile intersection
          ctx.strokeStyle = 'rgba(130, 115, 92, 0.24)';
          ctx.lineWidth = 1.5;
          const cx = c * step + step * 0.5;
          const cy = r * step + step * 0.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy - step * 0.32);
          ctx.lineTo(cx + step * 0.32, cy);
          ctx.lineTo(cx, cy + step * 0.32);
          ctx.lineTo(cx - step * 0.32, cy);
          ctx.closePath();
          ctx.stroke();
        }
      }
    }, 256, 12);

    const felt = createCanvasTexture((ctx, w, h) => {
      ctx.fillStyle = skin.feltBase;
      ctx.fillRect(0, 0, w, h);
      const rng = createSeededRandom(303 + patternSeed);
      for (let i = 0; i < 3200; i++) {
        ctx.fillStyle = rng() > 0.5 ? skin.feltLight : skin.feltDark;
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
      // Subtle engraved astrolabe circle on dice tray velvet
      ctx.strokeStyle = 'rgba(255, 240, 200, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.34, 0, Math.PI * 2);
      ctx.stroke();
    }, 256, 1);

    // Artisanal Chamfered Filigree Tile Engraving (grayscale multiplied by tile color)
    const cell = createCanvasTexture((ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      // Outer sculpted bevel edge
      ctx.strokeStyle = '#606060';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      // Chamfered inner cartouche octagon
      const m = 17;
      const ch = 12;
      ctx.strokeStyle = '#a8a8a8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(m + ch, m);
      ctx.lineTo(w - m - ch, m);
      ctx.lineTo(w - m, m + ch);
      ctx.lineTo(w - m, h - m - ch);
      ctx.lineTo(w - m - ch, h - m);
      ctx.lineTo(m + ch, h - m);
      ctx.lineTo(m, h - m - ch);
      ctx.lineTo(m, m + ch);
      ctx.closePath();
      ctx.stroke();

      // Corner micro-diamonds (unique engraving variant when forged!)
      const variant = patternSeed % 3;
      ctx.fillStyle = '#9a9a9a';
      if (variant === 1) {
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 11, 0, Math.PI * 2);
        ctx.strokeStyle = '#c4c4c4';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (variant === 2) {
        ctx.strokeStyle = '#c0c0c0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w / 2, 26);
        ctx.lineTo(w - 26, h / 2);
        ctx.lineTo(w / 2, h - 26);
        ctx.lineTo(26, h / 2);
        ctx.closePath();
        ctx.stroke();
      } else {
        const pts = [
          [16, 16],
          [w - 16, 16],
          [16, h - 16],
          [w - 16, h - 16],
        ];
        for (const [px, py] of pts) {
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft enamel gloss sheen
      const g = ctx.createRadialGradient(
        w * 0.36,
        h * 0.32,
        6,
        w * 0.5,
        h * 0.5,
        w * 0.68,
      );
      g.addColorStop(0, 'rgba(255,255,255,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0.07)');
      ctx.fillStyle = g;
      ctx.fillRect(10, 10, w - 20, h - 20);
    }, 128, 1);

    return {
      woodTex: wood,
      floorTex: floor,
      feltTex: felt,
      cellBevelTex: cell,
    };
  }, [skin, patternSeed]);

  useEffect(() => {
    return () => {
      woodTex.dispose();
      floorTex.dispose();
      feltTex.dispose();
      cellBevelTex.dispose();
    };
  }, [woodTex, floorTex, feltTex, cellBevelTex]);

  // Seeded surrounding floating monoliths, origami planters & kinetic armillary lanterns
  const {pillars, planters, lanterns} = useMemo(() => {
    const rng = createSeededRandom(777);
    const pList: Position3D[] = [];
    const plList: {
      pos: Position3D;
      scale: number;
      yaw: number;
      tintHex: string;
    }[] = [];
    const lList: {pos: Position3D; seed: number}[] = [];

    const colRadius = 19.5;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
      pList.push([
        Math.cos(angle) * colRadius,
        -4.2,
        Math.sin(angle) * colRadius,
      ]);

      const midAngle = angle + Math.PI / 8;
      const planterR = 17.2 + (rng() - 0.5) * 1.4;
      const baseColor = new THREE.Color(skin.foliageBaseColor);
      baseColor.offsetHSL((rng() - 0.5) * 0.04, 0, (rng() - 0.5) * 0.08);
      plList.push({
        pos: [
          Math.cos(midAngle) * planterR,
          -4.2,
          Math.sin(midAngle) * planterR,
        ],
        scale: 0.92 + rng() * 0.28,
        yaw: rng() * Math.PI * 2,
        tintHex: `#${baseColor.getHexString()}`,
      });
    }

    const lanternAngles = [
      Math.PI * 0.25,
      Math.PI * 0.75,
      Math.PI * 1.25,
      Math.PI * 1.75,
    ];
    lanternAngles.forEach((a, idx) => {
      lList.push({
        pos: [Math.cos(a) * 12.6, -0.55, Math.sin(a) * 12.6],
        seed: idx + 1,
      });
    });

    return {pillars: pList, planters: plList, lanterns: lList};
  }, [skin.foliageBaseColor]);

  // Pulse metallic rim glow on the Dice Tray when waiting for player to roll
  useFrame(({clock}) => {
    if (paused || !trayGlowRef.current) return;
    if (canPlayerRoll) {
      const pulse = 0.55 + 0.45 * Math.sin(clock.getElapsedTime() * 5.2);
      trayGlowRef.current.emissiveIntensity = 0.45 + pulse * 0.85;
    } else {
      trayGlowRef.current.emissiveIntensity = 0.08;
    }
  });

  const boardSize = 15 * TILE_SIZE; // 12.6
  const activeFactionColor = skin.factionColors[currentTurn].primary;
  const activeFactionLight = skin.factionColors[currentTurn].light;
  const activeFactionEmissive = skin.factionColors[currentTurn].emissive;

  const yardCenters: {
    faction: FactionId;
    col: number;
    row: number;
    labelCol: number;
    labelRow: number;
  }[] = [
    {faction: 0, col: 2.5, row: 11.5, labelCol: 2.5, labelRow: 14.95},
    {faction: 1, col: 2.5, row: 2.5, labelCol: 2.5, labelRow: -0.95},
    {faction: 2, col: 11.5, row: 2.5, labelCol: 11.5, labelRow: -0.95},
    {faction: 3, col: 11.5, row: 11.5, labelCol: 11.5, labelRow: 14.95},
  ];

  const wedgeConfigs: {faction: FactionId; rotY: number}[] = [
    {faction: 2, rotY: 0},
    {faction: 1, rotY: Math.PI / 2},
    {faction: 0, rotY: Math.PI},
    {faction: 3, rotY: -Math.PI / 2},
  ];

  const startTileOwner = (trackIdx: number): FactionId | null => {
    for (let f = 0; f < 4; f++) {
      if (FACTION_START_OFFSET[f as FactionId] === trackIdx) {
        return f as FactionId;
      }
    }
    return null;
  };

  return (
    <group>
      {/* === 1. CELESTIAL OBSERVATORY COURTYARD & HORIZON === */}
      <mesh
        geometry={courtyardGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -4.2, 0]}
        receiveShadow>
        <meshStandardMaterial map={floorTex} roughness={0.86} metalness={0.05} />
      </mesh>
      <HazeWall radius={46} height={18} color={skin.bgColor} />
      <CosmicSkyBackdrop skinId={skin.id} paused={paused} />
      <SunlitDustMotes paused={paused} color={skin.moteColor} />

      {/* Levitating Split Monolith Spires */}
      {pillars.map((pos, i) => (
        <FloatingMonolithSpire
          key={`pillar-${i}`}
          position={pos}
          index={i}
          bodyColor={skin.pillarColor}
          capColor={skin.pillarCapColor}
          glowColor={skin.lanternGlow}
          metalness={skin.metalness}
          paused={paused}
        />
      ))}

      {/* Sculpted Origami Botanical Planters */}
      {planters.map((p, i) => (
        <SculptedOrigamiPlanter
          key={`planter-${i}`}
          position={p.pos}
          scale={p.scale}
          yaw={p.yaw}
          tintHex={p.tintHex}
          potColor={skin.planterPotColor}
          trimColor={skin.metalTrimColor}
          glowColor={skin.lanternGlow}
        />
      ))}

      {/* === 2. SUSPENDED KINETIC ORRERY SANCTUM TABLE === */}
      <KineticOrreryRings
        trimColor={skin.metalTrimColor}
        trimLight={skin.metalTrimLight}
        glowColor={skin.lanternGlow}
        paused={paused}
      />

      <group position={[0, -0.62, 0.6]}>
        <mesh position={[0, 0, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[12.35, 11.4, 0.85, 8]} />
          <meshStandardMaterial
            map={woodTex}
            color={skin.tableColor}
            roughness={0.5}
            metalness={skin.id === 'marble' ? 0.14 : 0.1}
          />
        </mesh>
        <mesh position={[0, 0.43, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]}>
          <torusGeometry args={[12.22, 0.11, 8, 8]} />
          <meshStandardMaterial
            color={skin.metalTrimColor}
            metalness={skin.metalness}
            roughness={0.24}
          />
        </mesh>
        {/* Fluted hourglass central sanctum pedestal */}
        <mesh position={[0, -1.6, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.5, 4.1, 2.4, 8]} />
          <meshStandardMaterial
            map={woodTex}
            color={skin.tablePedestalColor}
            roughness={0.62}
          />
        </mesh>
        <mesh position={[0, -1.65, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.45, 0.14, 8, 24]} />
          <meshStandardMaterial
            color={skin.metalTrimLight}
            emissive={skin.metalTrimColor}
            emissiveIntensity={0.35}
            metalness={0.9}
            roughness={0.22}
          />
        </mesh>
      </group>

      {/* Four Corner Kinetic Armillary Lanterns */}
      {lanterns.map((l, i) => (
        <KineticArmillaryLantern
          key={`lantern-${i}`}
          position={l.pos}
          seed={l.seed}
          paused={paused}
          metalColor={skin.metalTrimColor}
          metalLight={skin.metalTrimLight}
          glowColor={skin.lanternGlow}
        />
      ))}

      {/* === 3. HANDCRAFTED 15x15 LUDO BOARD (TILE TOPS AT Y=0.000, GROUT AT Y=-0.045) === */}
      <mesh position={[0, -0.265, 0]} receiveShadow castShadow>
        <boxGeometry args={[boardSize + 1.0, 0.44, boardSize + 1.0]} />
        <meshStandardMaterial
          map={woodTex}
          color={skin.boardChassisColor}
          roughness={0.44}
          metalness={0.12}
        />
      </mesh>

      {/* Corner Sculpted Metallic Clasp Finials on the Board Frame */}
      {[
        [-(boardSize / 2 + 0.34), 0.11, -(boardSize / 2 + 0.34)],
        [boardSize / 2 + 0.34, 0.11, -(boardSize / 2 + 0.34)],
        [-(boardSize / 2 + 0.34), 0.11, boardSize / 2 + 0.34],
        [boardSize / 2 + 0.34, 0.11, boardSize / 2 + 0.34],
      ].map(([cx, cy, cz], idx) => (
        <group key={`corner-clasp-${idx}`} position={[cx, cy, cz]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.24, 0.32, 0.18, 6]} />
            <meshStandardMaterial
              color={skin.metalTrimColor}
              metalness={skin.metalness}
              roughness={0.22}
            />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial
              color={skin.metalTrimLight}
              emissive={skin.lanternGlow}
              emissiveIntensity={0.8}
              metalness={0.9}
              roughness={0.18}
            />
          </mesh>
        </group>
      ))}

      {/* Recessed High-Contrast Grout Bed (top strictly at Y = -0.044) */}
      <mesh position={[0, -0.064, 0]} receiveShadow>
        <boxGeometry args={[boardSize + 0.04, 0.04, boardSize + 0.04]} />
        <meshStandardMaterial
          color={skin.groutColor}
          emissive={
            skin.id === 'cyber' ||
            skin.id === 'cosmic' ||
            skin.id === 'space' ||
            skin.id === 'andromeda' ||
            skin.id === 'galaxy' ||
            skin.id === 'quantum' ||
            skin.id === 'hyperbolt' ||
            skin.id === 'prismdesk' ||
            skin.id === 'volcano' ||
            skin.id === 'atlantis'
              ? skin.groutColor
              : '#000000'
          }
          emissiveIntensity={
            skin.id === 'cyber' ||
            skin.id === 'cosmic' ||
            skin.id === 'space' ||
            skin.id === 'andromeda' ||
            skin.id === 'galaxy' ||
            skin.id === 'quantum' ||
            skin.id === 'hyperbolt' ||
            skin.id === 'prismdesk' ||
            skin.id === 'volcano' ||
            skin.id === 'atlantis'
              ? 0.5
              : 0
          }
          roughness={0.5}
          metalness={
            skin.id === 'obsidian' ||
            skin.id === 'cyber' ||
            skin.id === 'cosmic' ||
            skin.id === 'space' ||
            skin.id === 'andromeda' ||
            skin.id === 'galaxy' ||
            skin.id === 'quantum' ||
            skin.id === 'hyperbolt' ||
            skin.id === 'prismdesk'
              ? 0.65
              : 0.15
          }
        />
      </mesh>

      {/* Hollow 4-Bar Active Turn Accent Strip strictly OUTSIDE the 15x15 grid */}
      {[
        [0, -0.012, -(boardSize / 2 + 0.08), boardSize + 0.28, 0.044, 0.1],
        [0, -0.012, boardSize / 2 + 0.08, boardSize + 0.28, 0.044, 0.1],
        [-(boardSize / 2 + 0.08), -0.012, 0, 0.1, 0.044, boardSize + 0.28],
        [boardSize / 2 + 0.08, -0.012, 0, 0.1, 0.044, boardSize + 0.28],
      ].map(([x, y, z, w, h, d], idx) => (
        <mesh key={`turn-rim-${idx}`} position={[x, y, z]}>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial
            color={activeFactionColor}
            emissive={activeFactionEmissive}
            emissiveIntensity={0.8}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* Raised Outer Metallic Bezel Framing the Board */}
      {[
        [0, 0.03, -(boardSize / 2 + 0.25), boardSize + 0.68, 0.12, 0.18],
        [0, 0.03, boardSize / 2 + 0.25, boardSize + 0.68, 0.12, 0.18],
        [-(boardSize / 2 + 0.25), 0.03, 0, 0.18, 0.12, boardSize + 0.68],
        [boardSize / 2 + 0.25, 0.03, 0, 0.18, 0.12, boardSize + 0.68],
      ].map(([x, y, z, w, h, d], idx) => (
        <mesh key={`bezel-${idx}`} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial
            color={skin.metalTrimColor}
            metalness={skin.metalness}
            roughness={0.24}
          />
        </mesh>
      ))}

      {/* --- 4 COLORED HOME YARDS (6x6 corners, flush top at Y=0.000) --- */}
      {yardCenters.map(({faction, col, row, labelCol, labelRow}) => {
        const fCol = skin.factionColors[faction];
        const fMeta = THEME.factions[faction];
        const [wx, , wz] = gridToWorld(col, row, 0);
        const [lx, , lz] = gridToWorld(labelCol, labelRow, 0.55);
        const yardW = 6 * TILE_SIZE - 0.08;
        const innerW = 4.32 * TILE_SIZE;
        const isCurrent = currentTurn === faction;
        return (
          <group key={`yard-${faction}`}>
            <mesh position={[wx, -0.025, wz]} receiveShadow>
              <boxGeometry args={[yardW, 0.038, yardW]} />
              <meshStandardMaterial
                color={fCol.primary}
                emissive={fCol.emissive}
                emissiveIntensity={isCurrent ? 0.72 : 0.04}
                roughness={0.38}
                metalness={0.12}
              />
            </mesh>
            {isCurrent && (
              <ActiveYardBeacon
                position={[wx, 0, wz]}
                color={fCol.light}
                emissive={fCol.emissive}
                yardW={yardW}
                paused={paused}
              />
            )}
            {/* World-space Chamfered Corner Nameplates (strictly hidden when paused/menus open!) */}
            {showBoardLabels && (
              <Html
                position={[lx, 0.55, lz]}
                center
                zIndexRange={[10, 0]}
                style={{pointerEvents: 'none'}}>
                <div
                  className={`px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider whitespace-nowrap flex items-center gap-1.5 shadow-lg transition-all ${
                    isCurrent ? 'scale-110 text-white' : 'text-stone-200/85'
                  }`}
                  style={{
                    clipPath:
                      'polygon(7px 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 7px 100%, 0 50%)',
                    backgroundColor: isCurrent
                      ? fCol.primary
                      : 'rgba(18, 9, 6, 0.88)',
                    border: `1px solid ${isCurrent ? skin.metalTrimLight : `${skin.metalTrimColor}55`}`,
                  }}>
                  <span
                    className={`w-2 h-2 rotate-45 shrink-0 ${
                      isCurrent ? 'bg-amber-200 animate-ping' : ''
                    }`}
                    style={!isCurrent ? {backgroundColor: fCol.primary} : undefined}
                  />
                  <span>
                    {names?.[faction] ?? (faction === 0 ? 'YOU' : `${fMeta.shortName.toUpperCase()} BOT`)}
                  </span>
                  {!(globalThis as any).VegamMarket?.active && <span className="opacity-85">{homeCounts[faction]}/4</span>}
                </div>
              </Html>
            )}
            <mesh position={[wx, -0.021, wz]} receiveShadow>
              <boxGeometry args={[innerW + 0.18, 0.038, innerW + 0.18]} />
              <meshStandardMaterial
                color={skin.metalTrimColor}
                metalness={skin.metalness}
                roughness={0.25}
              />
            </mesh>
            <mesh position={[wx, -0.019, wz]} receiveShadow>
              <boxGeometry args={[innerW, 0.038, innerW]} />
              <meshStandardMaterial
                color={skin.yardInnerColor}
                roughness={0.5}
              />
            </mesh>
            {/* 4 Sculpted Octagonal Pawn Pedestals */}
            {YARD_SLOTS[faction].map(([sc, sr], slotIdx) => {
              const [sx, , sz] = gridToWorld(sc, sr, 0);
              return (
                <group key={`ped-${faction}-${slotIdx}`} position={[sx, 0, sz]}>
                  <mesh position={[0, 0.005, 0]} receiveShadow>
                    <cylinderGeometry args={[0.35, 0.39, 0.01, 8]} />
                    <meshStandardMaterial color={fCol.primary} roughness={0.42} />
                  </mesh>
                  <mesh
                    position={[0, 0.012, 0]}
                    rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[0.31, 0.38, 8]} />
                    <meshStandardMaterial
                      color={skin.metalTrimLight}
                      metalness={skin.metalness}
                      roughness={0.24}
                    />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
      })}

      {/* --- 52 CRISP, SEPARATED FILIGREE MAIN TRACK CELLS (TOP AT Y=0.000) --- */}
      {MAIN_TRACK_COORDS.map(([col, row], idx) => {
        const [wx, , wz] = gridToWorld(col, row, 0);
        const owner = startTileOwner(idx);
        const isStar = STAR_SAFE_INDICES.has(idx);
        const gateInfo = HOME_GATE_ARROWS[idx];
        const tileColor =
          owner !== null
            ? skin.factionColors[owner].primary
            : isStar
              ? skin.starTileBg
              : idx % 2 === 0
                ? skin.tileLight
                : skin.tileAlt;

        return (
          <group key={`tile-${idx}`} position={[wx, 0, wz]}>
            <mesh position={[0, -0.022, 0]} receiveShadow>
              <boxGeometry
                args={[TILE_SIZE - 0.075, 0.044, TILE_SIZE - 0.075]}
              />
              <meshStandardMaterial
                map={cellBevelTex}
                color={tileColor}
                roughness={owner !== null ? 0.42 : 0.55}
                metalness={owner !== null ? 0.1 : 0.06}
              />
            </mesh>

            {(isStar || owner !== null) && (
              <mesh
                geometry={starGeo}
                position={[0, 0.001, 0]}
                receiveShadow>
                <meshStandardMaterial
                  color={owner !== null ? skin.metalTrimLight : skin.metalTrimColor}
                  metalness={skin.metalness}
                  roughness={0.22}
                />
              </mesh>
            )}

            {gateInfo && (
              <mesh
                geometry={chevronGeo}
                position={[0, 0.001, 0]}
                rotation={[0, gateInfo.rotY, 0]}
                receiveShadow>
                <meshStandardMaterial
                  color={skin.factionColors[gateInfo.faction].primary}
                  emissive={skin.factionColors[gateInfo.faction].emissive}
                  emissiveIntensity={0.25}
                  roughness={0.35}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* --- 4 COLORED HOME STRETCH COLUMNS (20 CRISP SEPARATED CELLS, TOP AT Y=0.000) --- */}
      {([0, 1, 2, 3] as FactionId[]).map((faction) => {
        const fCol = skin.factionColors[faction];
        return HOME_STRETCH_COORDS[faction].map(([col, row], stepIdx) => {
          const [wx, , wz] = gridToWorld(col, row, 0);
          return (
            <group key={`home-${faction}-${stepIdx}`} position={[wx, 0, wz]}>
              <mesh position={[0, -0.022, 0]} receiveShadow>
                <boxGeometry
                  args={[TILE_SIZE - 0.075, 0.044, TILE_SIZE - 0.075]}
                />
                <meshStandardMaterial
                  map={cellBevelTex}
                  color={fCol.primary}
                  roughness={0.38}
                  metalness={0.14}
                />
              </mesh>
              <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.14, 0.21, 8]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={skin.metalness}
                  roughness={0.24}
                />
              </mesh>
            </group>
          );
        });
      })}

      {/* --- CENTRAL 3x3 SANCTUARY + HOVERING GYROSCOPE ASTROLABE --- */}
      <group position={[0, 0, 0]}>
        {wedgeConfigs.map(({faction, rotY}) => (
          <mesh
            key={`wedge-${faction}`}
            geometry={wedgeGeo}
            position={[0, -0.042, 0]}
            rotation={[0, rotY, 0]}
            receiveShadow>
            <meshStandardMaterial
              color={skin.factionColors[faction].primary}
              roughness={0.36}
              metalness={0.16}
            />
          </mesh>
        ))}
        <mesh position={[0, 0.008, 0]} rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[TILE_SIZE * 4.16, 0.016, 0.075]} />
          <meshStandardMaterial
            color={skin.metalTrimColor}
            metalness={skin.metalness}
            roughness={0.22}
          />
        </mesh>
        <mesh position={[0, 0.008, 0]} rotation={[0, -Math.PI / 4, 0]}>
          <boxGeometry args={[TILE_SIZE * 4.16, 0.016, 0.075]} />
          <meshStandardMaterial
            color={skin.metalTrimColor}
            metalness={skin.metalness}
            roughness={0.22}
          />
        </mesh>
        <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.48, 0.036, 8]} />
          <meshStandardMaterial
            color={skin.metalTrimLight}
            metalness={0.9}
            roughness={0.18}
          />
        </mesh>
        {/* Hovering Miniature Kinetic Gyroscope Heart (reacts to active player's jewel tone!) */}
        <CenterSanctuaryAstrolabe
          trimColor={skin.metalTrimColor}
          trimLight={skin.metalTrimLight}
          activeColor={activeFactionLight}
          activeEmissive={activeFactionEmissive}
          paused={paused}
        />
      </group>

      {/* === 4. SCULPTED RELIC DICE CRADLE (WITH RAPIER COLLIDERS) === */}
      <group position={DICE_TRAY_POS} visible={!(globalThis as any).VegamMarket?.active}>
        <mesh
          position={[0, -0.14, 0]}
          receiveShadow
          castShadow
          onClick={(e) => {
            e.stopPropagation();
            if (canPlayerRoll) onRequestRoll();
          }}>
          <boxGeometry
            args={[DICE_TRAY_INNER_W + 0.5, 0.34, DICE_TRAY_INNER_D + 0.5]}
          />
          <meshStandardMaterial
            map={woodTex}
            color={skin.boardChassisColor}
            roughness={0.45}
          />
        </mesh>
        <mesh
          position={[0, 0.035, 0]}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            if (canPlayerRoll) onRequestRoll();
          }}>
          <boxGeometry args={[DICE_TRAY_INNER_W, 0.03, DICE_TRAY_INNER_D]} />
          <meshStandardMaterial map={feltTex} roughness={0.92} />
        </mesh>
        {[
          [
            0,
            0.16,
            -(DICE_TRAY_INNER_D / 2 + 0.12),
            DICE_TRAY_INNER_W + 0.44,
            0.28,
            0.22,
          ],
          [
            0,
            0.16,
            DICE_TRAY_INNER_D / 2 + 0.12,
            DICE_TRAY_INNER_W + 0.44,
            0.28,
            0.22,
          ],
          [
            -(DICE_TRAY_INNER_W / 2 + 0.12),
            0.16,
            0,
            0.22,
            0.28,
            DICE_TRAY_INNER_D + 0.44,
          ],
          [
            DICE_TRAY_INNER_W / 2 + 0.12,
            0.16,
            0,
            0.22,
            0.28,
            DICE_TRAY_INNER_D + 0.44,
          ],
        ].map(([x, y, z, w, h, d], idx) => (
          <mesh
            key={`tray-rail-${idx}`}
            position={[x, y, z]}
            castShadow
            receiveShadow
            onClick={(e) => {
              e.stopPropagation();
              if (canPlayerRoll) onRequestRoll();
            }}>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial
              ref={idx === 0 ? trayGlowRef : undefined}
              color={skin.metalTrimColor}
              emissive={skin.metalTrimColor}
              emissiveIntensity={canPlayerRoll ? 0.7 : 0.08}
              metalness={skin.metalness}
              roughness={0.24}
            />
          </mesh>
        ))}

        {/* 4 Sculpted Corner Jewel Finials on the Dice Cradle */}
        {[
          [-(DICE_TRAY_INNER_W / 2 + 0.14), 0.34, -(DICE_TRAY_INNER_D / 2 + 0.14)],
          [DICE_TRAY_INNER_W / 2 + 0.14, 0.34, -(DICE_TRAY_INNER_D / 2 + 0.14)],
          [-(DICE_TRAY_INNER_W / 2 + 0.14), 0.34, DICE_TRAY_INNER_D / 2 + 0.14],
          [DICE_TRAY_INNER_W / 2 + 0.14, 0.34, DICE_TRAY_INNER_D / 2 + 0.14],
        ].map(([cx, cy, cz], idx) => (
          <mesh key={`tray-claw-${idx}`} position={[cx, cy, cz]} castShadow>
            <octahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial
              color={skin.metalTrimLight}
              emissive={canPlayerRoll ? skin.lanternGlow : skin.metalTrimColor}
              emissiveIntensity={canPlayerRoll ? 1.3 : 0.3}
              metalness={0.92}
              roughness={0.18}
            />
          </mesh>
        ))}

        {/* Rapier Fixed Colliders sealing the Dice Tray Floor, Walls & Invisible High Fence */}
        <RigidBody
          type="fixed"
          colliders={false}
          restitution={0.35}
          friction={0.65}>
          <CuboidCollider
            args={[
              DICE_TRAY_INNER_W / 2 + 0.3,
              0.25,
              DICE_TRAY_INNER_D / 2 + 0.3,
            ]}
            position={[0, -0.2, 0]}
          />
          <CuboidCollider
            args={[DICE_TRAY_INNER_W / 2 + 0.3, 2.2, 0.2]}
            position={[0, 2.0, -(DICE_TRAY_INNER_D / 2 + 0.2)]}
          />
          <CuboidCollider
            args={[DICE_TRAY_INNER_W / 2 + 0.3, 2.2, 0.2]}
            position={[0, 2.0, DICE_TRAY_INNER_D / 2 + 0.2]}
          />
          <CuboidCollider
            args={[0.2, 2.2, DICE_TRAY_INNER_D / 2 + 0.3]}
            position={[-(DICE_TRAY_INNER_W / 2 + 0.2), 2.0, 0]}
          />
          <CuboidCollider
            args={[0.2, 2.2, DICE_TRAY_INNER_D / 2 + 0.3]}
            position={[DICE_TRAY_INNER_W / 2 + 0.2, 2.0, 0]}
          />
          <CuboidCollider
            args={[
              DICE_TRAY_INNER_W / 2 + 0.3,
              0.2,
              DICE_TRAY_INNER_D / 2 + 0.3,
            ]}
            position={[0, 4.2, 0]}
          />
        </RigidBody>
      </group>
    </group>
  );
});
