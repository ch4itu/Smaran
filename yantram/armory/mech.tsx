// Yantram armory: the six mech chassis, drawn inside our game.
// The mech body and its sculpted parts come from the uploaded asset pack (MechVisual + SculptedMechParts).
// Changes from the pack: every chassis keeps its own paint whatever its team, the team shows on the
// shoulders, stripes and lights; the overhead callsign and HP bar of our game are kept; five teams.
import * as React from 'react';
import {useEffect, useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {getSculptedMechKit} from './parts';
import {CHASSIS, TEAM} from './chassis';

const HpBarBillboardPlanes = (props: any) => (globalThis as any).YT_RT.HpBar(props);

let hitFlash: THREE.MeshBasicMaterial | null = null;
const hitFlashMaterial = () =>
  (hitFlash ??= new THREE.MeshBasicMaterial({color: '#ffb454', toneMapped: false}));

function createSeededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function crisp(tex: THREE.CanvasTexture): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createHeadlightPoolTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size * 0.72,
    6,
    size / 2,
    size * 0.5,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
  grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.14)');
  grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createGroundShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 15, 24, 0.62)');
  grad.addColorStop(0.65, 'rgba(10, 15, 24, 0.28)');
  grad.addColorStop(1, 'rgba(10, 15, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createArmorPlateTexture(
  baseHex: string,
  seamHex: string,
  stripeHex: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRandom(3104);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // light wear marks, kept faint so painted plates read as metal, not wood grain
  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle =
      rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 4 + rng() * 10, 2 + rng() * 3);
  }

  ctx.strokeStyle = seamHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, size - 12, size - 12);
  ctx.beginPath();
  ctx.moveTo(6, size / 2);
  ctx.lineTo(size - 6, size / 2);
  ctx.moveTo(size / 2, 6);
  ctx.lineTo(size / 2, size - 6);
  ctx.stroke();

  ctx.fillStyle = stripeHex;
  ctx.fillRect(10, size - 24, size - 20, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return crisp(tex);
}

interface MechAnimData {
  x: number;
  y: number;
  z: number;
  bodyYaw: number;
  torsoYaw: number;
  armPitch?: number;
  speed: number;
  transformT: number;
  bankRoll: number;
  alive: boolean;
  respawnBeam: number;
  spawnShield?: number;
  recoil: number;
  hitFlash: number;
  hitJolt?: number;
  firing: boolean;
  boosting?: boolean;
  onWater?: boolean;
  hpRatio?: number;
  trailHpRatio?: number;
  showNavArrow?: boolean;
  navYaw?: number;
  navColor?: string;
  navUrgent?: boolean;
}

export function MechVisual({
  faction,
  chassisId = 'vanguard',
  primaryWeapon = 'gatling',
  animRef,
  showWorldLabels = false,
  isNight = false,
  showOverheadHp,
  callsign,
}: {
  faction: string;
  chassisId?: string;
  primaryWeapon?: string;
  animRef: React.MutableRefObject<MechAnimData>;
  showWorldLabels?: boolean;
  isNight?: boolean;
  showOverheadHp?: boolean;
  callsign?: string;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const chassisRef = useRef<THREE.Group>(null);
  const pelvisRef = useRef<THREE.Group>(null);
  const waistRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);

  const leftHipRef = useRef<THREE.Group>(null);
  const rightHipRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);
  const leftFootRef = useRef<THREE.Group>(null);
  const rightFootRef = useRef<THREE.Group>(null);

  const hoverWingsRef = useRef<THREE.Group>(null);
  const thrusterRef = useRef<THREE.Group>(null);
  const roadLightPoolRef = useRef<THREE.Mesh>(null);
  const waterRippleRef = useRef<THREE.Mesh>(null);
  const contactShadowRef = useRef<THREE.Mesh>(null);

  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftBarrelClusterRef = useRef<THREE.Group>(null);
  const rightBarrelClusterRef = useRef<THREE.Group>(null);
  const leftMuzzleRef = useRef<THREE.Mesh>(null);
  const rightMuzzleRef = useRef<THREE.Mesh>(null);

  const torsoHullMeshRef = useRef<THREE.Mesh>(null);
  const shoulderLMeshRef = useRef<THREE.Mesh>(null);
  const shoulderRMeshRef = useRef<THREE.Mesh>(null);
  const torsoHullMatRef = useRef<THREE.MeshLambertMaterial>(null);
  const shoulderLMatRef = useRef<THREE.MeshLambertMaterial>(null);
  const shoulderRMatRef = useRef<THREE.MeshLambertMaterial>(null);
  const nightHeadlightConeRef = useRef<THREE.Mesh>(null);
  const beaconLeftRef = useRef<THREE.MeshLambertMaterial>(null);
  const beaconRightRef = useRef<THREE.MeshLambertMaterial>(null);
  const kit = useMemo(() => getSculptedMechKit(), []);
  const beamRef = useRef<THREE.Group>(null);
  const spawnShieldMeshRef = useRef<THREE.Mesh>(null);
  const spawnShieldMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const rivalHpGroupRef = useRef<THREE.Group>(null);
  const rivalHpFillMeshRef = useRef<THREE.Mesh>(null);
  const rivalHpTrailMeshRef = useRef<THREE.Mesh>(null);

  const isBlue = faction === 'blue';
  const chassis = CHASSIS[chassisId as keyof typeof CHASSIS] ?? CHASSIS.vanguard;
  const team = TEAM[faction] ?? TEAM.red;
  const aegisDomeRef = useRef<THREE.Group>(null);
  const hpVisible = showOverheadHp ?? !isBlue;

  // Chassis paint on the body, team paint on the shoulders. Seams stay dark, stripes carry the team.
  const armorTex = useMemo(
    () => createArmorPlateTexture(chassis.armor, 'rgba(20,22,24,0.5)', team.paint),
    [chassis.armor, team.paint],
  );
  const trimTex = useMemo(
    () => createArmorPlateTexture(chassis.trim, 'rgba(12,14,16,0.5)', team.glow),
    [chassis.trim, team.glow],
  );
  const teamTex = useMemo(
    () => createArmorPlateTexture(team.paint, 'rgba(12,14,16,0.5)', chassis.armor),
    [team.paint, chassis.armor],
  );
  const headlightPoolTex = useMemo(() => createHeadlightPoolTexture(), []);
  const shadowTex = useMemo(() => createGroundShadowTexture(), []);
  const callsignTex = useMemo(() => {
    if (!callsign) return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d');
    if (!g) return null;
    g.fillStyle = 'rgba(14, 16, 20, 0.86)';
    g.strokeStyle = team.glow;
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(8, 10, 240, 44, 10);
    g.fill();
    g.stroke();
    g.font = '900 24px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = team.glow;
    g.fillText(callsign.slice(0, 14), 128, 33);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }, [callsign, team.glow]);

  useEffect(() => {
    return () => {
      armorTex.dispose();
      trimTex.dispose();
      teamTex.dispose();
    };
  }, [armorTex, trimTex, teamTex]);
  useEffect(() => () => callsignTex?.dispose(), [callsignTex]);
  // tests and the hangar find a team's mech here
  useEffect(() => {
    const live = ((globalThis as any).YT_ARMORY ??= {}).live ??= {};
    live[faction] = rootRef.current;
    return () => {
      if (live[faction] === rootRef.current) delete live[faction];
    };
  }, [faction]);

  const armorTint = '#ffffff';
  const trimTint = '#ffffff';
  const steelJoint = '#6f757a';
  const darkSteel = chassis.metal;
  const secondaryPaint = chassis.trim;
  const accentGlow = team.glow;
  const beaconAColor = team.glow;
  const beaconBColor = team.beacon;
  const visorGlow = chassis.visor;
  const mechScale = chassis.scale;

  const barrelSpinRef = useRef(0);
  const walkPhaseRef = useRef(0);

  useFrame(({clock, camera}, delta) => {
    const dt = Math.min(delta, 0.033);
    const d = animRef.current;
    const root = rootRef.current;
    if (!root) return;

    root.position.set(d.x, d.y, d.z);

    if (beamRef.current) {
      beamRef.current.visible = d.respawnBeam > 0.02;
      if (d.respawnBeam > 0.02) {
        const s = 0.45 + d.respawnBeam * 1.6;
        beamRef.current.scale.set(s, 1, s);
        beamRef.current.rotation.y = clock.getElapsedTime() * 8;
      }
    }

    // Ultra-fast 3D Billboarded Solid Plane HP Bar for Archon-9 (ZERO DOM thrashing!)
    if (rivalHpGroupRef.current) {
      const showHp = !isBlue && showWorldLabels && d.alive;
      rivalHpGroupRef.current.visible = showHp;
      if (showHp) {
        rivalHpGroupRef.current.quaternion.copy(camera.quaternion);
        const w = 3.2;
        const ratio = Math.max(0.001, Math.min(1, d.hpRatio ?? 1));
        const trail = Math.max(ratio, Math.min(1, d.trailHpRatio ?? ratio));
        if (rivalHpFillMeshRef.current) {
          rivalHpFillMeshRef.current.scale.x = w * ratio;
          rivalHpFillMeshRef.current.position.x = -w * 0.5 * (1 - ratio);
        }
        if (rivalHpTrailMeshRef.current) {
          rivalHpTrailMeshRef.current.scale.x = w * trail;
          rivalHpTrailMeshRef.current.position.x = -w * 0.5 * (1 - trail);
        }
      }
    }

    if (contactShadowRef.current) {
      contactShadowRef.current.visible = d.alive;
    }
    // Smooth, steady translucent cyan spawn-shield aura (zero rapid visibility flickering!)
    if (spawnShieldMeshRef.current && spawnShieldMatRef.current) {
      const shTime = d.spawnShield ?? 0;
      const sh = shTime > 0.02 && d.alive;
      spawnShieldMeshRef.current.visible = sh;
      if (sh) {
        const fade = Math.min(1, shTime / 0.45);
        spawnShieldMatRef.current.opacity = 0.22 * fade;
      }
    }

    if (nightHeadlightConeRef.current) {
      nightHeadlightConeRef.current.visible = isBlue && isNight && d.alive;
    }

    if (chassisRef.current) {
      chassisRef.current.visible = d.alive;
      if (!d.alive) {
        return;
      }

      const elapsed = clock.getElapsedTime();
      // Clean guarded 0.08s HIT_FLASH_MATERIAL swap (only touches .material when state changes!)
      const hf = d.hitFlash > 0.01;
      if (torsoHullMeshRef.current && torsoHullMatRef.current) {
        const nextMat = hf ? hitFlashMaterial() : torsoHullMatRef.current;
        if (torsoHullMeshRef.current.material !== nextMat) {
          torsoHullMeshRef.current.material = nextMat;
        }
      }
      if (shoulderLMeshRef.current && shoulderLMatRef.current) {
        const nextMat = hf ? hitFlashMaterial() : shoulderLMatRef.current;
        if (shoulderLMeshRef.current.material !== nextMat) {
          shoulderLMeshRef.current.material = nextMat;
        }
      }
      if (shoulderRMeshRef.current && shoulderRMatRef.current) {
        const nextMat = hf ? hitFlashMaterial() : shoulderRMatRef.current;
        if (shoulderRMeshRef.current.material !== nextMat) {
          shoulderRMeshRef.current.material = nextMat;
        }
      }
      if (nightHeadlightConeRef.current) {
        nightHeadlightConeRef.current.visible = isBlue && isNight && d.alive;
      }

      const t = d.transformT;
      const walkWeight = 1 - t;
      const spdNorm = Math.min(1.2, d.speed / 8.5);
      walkPhaseRef.current += dt * (4.5 + spdNorm * 7.5);
      const wp = walkPhaseRef.current;

      const stompBounce =
        walkWeight * Math.abs(Math.sin(wp)) * 0.14 * Math.min(1, spdNorm);
      const hoverFloat = t * (0.24 + Math.sin(elapsed * 8.5) * 0.08);
      const jolt = (d.hitJolt ?? 0) * 0.24;
      chassisRef.current.position.set(
        jolt > 0 ? Math.sin(elapsed * 90) * jolt : 0,
        stompBounce + hoverFloat,
        jolt > 0 ? Math.cos(elapsed * 90) * jolt : 0,
      );
      chassisRef.current.rotation.set(0, d.bodyYaw, d.bankRoll * (0.25 + t * 0.95));

      if (pelvisRef.current) {
        pelvisRef.current.position.y = THREE.MathUtils.lerp(1.52, 0.6, t);
      }
      if (waistRef.current) {
        waistRef.current.position.y = THREE.MathUtils.lerp(1.88, 0.72, t);
        waistRef.current.scale.y = THREE.MathUtils.lerp(1.0, 0.35, t);
      }

      const lSwing = Math.sin(wp) * 0.52 * spdNorm * walkWeight;
      const rSwing = -Math.sin(wp) * 0.52 * spdNorm * walkWeight;
      const lLift = Math.max(0, Math.cos(wp)) * 0.45 * spdNorm * walkWeight;
      const rLift = Math.max(0, -Math.cos(wp)) * 0.45 * spdNorm * walkWeight;

      if (leftHipRef.current && rightHipRef.current) {
        leftHipRef.current.position.set(
          THREE.MathUtils.lerp(-0.88, -1.24, t),
          THREE.MathUtils.lerp(1.48, 0.54, t),
          THREE.MathUtils.lerp(0, 0.28, t),
        );
        rightHipRef.current.position.set(
          THREE.MathUtils.lerp(0.88, 1.24, t),
          THREE.MathUtils.lerp(1.48, 0.54, t),
          THREE.MathUtils.lerp(0, 0.28, t),
        );
        leftHipRef.current.rotation.x =
          THREE.MathUtils.lerp(-0.34, 1.48, t) + lSwing;
        rightHipRef.current.rotation.x =
          THREE.MathUtils.lerp(-0.34, 1.48, t) + rSwing;
      }

      if (leftKneeRef.current && rightKneeRef.current) {
        leftKneeRef.current.rotation.x =
          THREE.MathUtils.lerp(0.72, 0.08, t) + lLift;
        rightKneeRef.current.rotation.x =
          THREE.MathUtils.lerp(0.72, 0.08, t) + rLift;
      }

      if (leftFootRef.current && rightFootRef.current) {
        leftFootRef.current.rotation.x =
          THREE.MathUtils.lerp(-0.38, -0.1, t) - (lSwing + lLift) * 0.72;
        rightFootRef.current.rotation.x =
          THREE.MathUtils.lerp(-0.38, -0.1, t) - (rSwing + rLift) * 0.72;
      }

      if (torsoRef.current) {
        let relYaw = d.torsoYaw - d.bodyYaw;
        relYaw =
          THREE.MathUtils.euclideanModulo(relYaw + Math.PI, Math.PI * 2) -
          Math.PI;
        torsoRef.current.rotation.y = relYaw * (1 - t * 0.65);
        torsoRef.current.position.y = THREE.MathUtils.lerp(2.38, 0.92, t);
        torsoRef.current.rotation.x = t * 0.14;
      }

      // Visually pitch both weapon arms upward toward elevated Gunships & Dreadnoughts
      const targetArmPitch = d.armPitch ?? 0;
      if (leftArmRef.current) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(
          leftArmRef.current.rotation.x,
          targetArmPitch,
          Math.min(1, dt * 12),
        );
      }
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.x,
          targetArmPitch,
          Math.min(1, dt * 12),
        );
      }

      if (hoverWingsRef.current) {
        const wScale = 0.25 + t * 0.95;
        hoverWingsRef.current.visible = t > 0.12;
        hoverWingsRef.current.scale.set(wScale, 0.6 + t * 0.4, 0.5 + t * 0.65);
      }

      // Tucked cleanly inside torso rear thruster vents: visible ONLY in Hover Mode or Nitro Boost!
      if (thrusterRef.current) {
        const boostActive = Boolean(d.boosting);
        const showThruster = t > 0.22 || boostActive;
        thrusterRef.current.visible = showThruster;
        if (showThruster) {
          const flicker = 0.86 + Math.sin(elapsed * 48) * 0.18;
          const boostScale = boostActive ? 1.55 : 1.0;
          thrusterRef.current.scale.set(
            boostActive ? 1.18 : 1,
            boostActive ? 1.18 : 1,
            (0.45 + t * 0.85) * flicker * boostScale,
          );
        }
      }

      if (roadLightPoolRef.current) {
        roadLightPoolRef.current.position.set(
          0,
          -chassisRef.current.position.y + 0.12,
          -4.4 - t * 1.2,
        );
      }

      // Dynamic glowing thruster downwash water-ripple ring when skimming canals in Hover Mode
      if (waterRippleRef.current) {
        const skimming = Boolean(d.onWater) && t > 0.3;
        waterRippleRef.current.visible = skimming;
        if (skimming) {
          const pulse = 1.0 + Math.sin(elapsed * 18) * 0.16 + (d.boosting ? 0.32 : 0);
          waterRippleRef.current.scale.set(pulse, pulse, 1);
          waterRippleRef.current.position.y = -chassisRef.current.position.y + 0.13;
        }
      }

      const isFlash = d.firing && Math.sin(elapsed * 58) > -0.15;
      if (d.firing || d.recoil > 0.1) {
        barrelSpinRef.current += dt * 34;
      }
      if (leftBarrelClusterRef.current) {
        leftBarrelClusterRef.current.rotation.z = barrelSpinRef.current;
        leftBarrelClusterRef.current.position.z = -0.95 + d.recoil * 0.15;
      }
      if (rightBarrelClusterRef.current) {
        rightBarrelClusterRef.current.rotation.z = -barrelSpinRef.current;
        rightBarrelClusterRef.current.position.z = -1.32 + d.recoil * 0.18;
      }
      if (leftMuzzleRef.current && rightMuzzleRef.current) {
        leftMuzzleRef.current.visible = isFlash;
        rightMuzzleRef.current.visible = isFlash;
        if (isFlash) {
          const ms = 0.8 + Math.random() * 0.6;
          leftMuzzleRef.current.scale.set(ms, ms, ms * 1.6);
          rightMuzzleRef.current.scale.set(ms, ms, ms * 1.6);
        }
      }
      if (contactShadowRef.current) {
        contactShadowRef.current.position.y = -d.y + 0.15;
        const shScale = 1 + t * 0.28;
        contactShadowRef.current.scale.set(shScale, shScale, 1);
      }

      const pulse = Math.sin(elapsed * 15) > 0;
      if (beaconLeftRef.current) {
        beaconLeftRef.current.emissiveIntensity = pulse ? 2.6 : 0.3;
      }
      if (beaconRightRef.current) {
        beaconRightRef.current.emissiveIntensity = pulse ? 0.3 : 2.6;
      }
      if (aegisDomeRef.current) {
        aegisDomeRef.current.rotation.y = elapsed * 2.2;
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* Crackling Multi-Ring Plasma Teleport Arrival Beam */}
      <group ref={beamRef} position={[0, 0, 0]} visible={false}>
        <mesh position={[0, 10, 0]}>
          <cylinderGeometry args={[1.9, 2.2, 20, 16, 1, true]} />
          <meshBasicMaterial
            color={accentGlow}
            transparent
            opacity={0.45}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 10, 0]}>
          <cylinderGeometry args={[0.75, 0.75, 20, 12, 1, true]} />
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.7}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {[2.2, 5.5, 9.2].map((ry, rIdx) => (
          <mesh key={rIdx} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, rIdx]}>
            <torusGeometry args={[2.3, 0.14, 8, 20]} />
            <meshBasicMaterial color={accentGlow} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {hpVisible && (
        <HpBarBillboardPlanes
          groupRef={rivalHpGroupRef}
          fillRef={rivalHpFillMeshRef}
          trailRef={rivalHpTrailMeshRef}
          yOffset={6.1}
          width={3.2}
          height={0.32}
        />
      )}
      {showWorldLabels && callsignTex && (
        <sprite
          onUpdate={(s: any) => {
            // the name goes when the mech is down, as its HP bar does
            s.onBeforeRender = () => { s.material.opacity = animRef.current.alive ? 1 : 0; };
          }}
          position={[0, 7.1, 0]}
          scale={[4.4, 1.1, 1]}>
          <spriteMaterial map={callsignTex} transparent depthTest={false} toneMapped={false} />
        </sprite>
      )}

      {/* Smooth, Steady Translucent Cyan Spawn-Shield Aura on Redeploy (Zero Blink/Flicker!) */}
      <mesh ref={spawnShieldMeshRef} position={[0, 2.55, 0]} visible={false}>
        <sphereGeometry args={[2.8, 18, 14]} />
        <meshBasicMaterial
          ref={spawnShieldMatRef}
          color={accentGlow}
          transparent
          opacity={0.22}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Pre-Baked Ground Contact Shadow Disc (y = 0.15 + polygonOffset -3, depthWrite = false!) */}
      <mesh
        ref={contactShadowRef}
        position={[0, 0.15, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow={false}>
        <planeGeometry args={[5.4, 5.4]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.78}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-3}
          polygonOffsetUnits={-3}
        />
      </mesh>

      <group ref={chassisRef} scale={[mechScale, mechScale, mechScale]}>
        <mesh
          ref={roadLightPoolRef}
          position={[0, 0.12, -4.4]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow={false}>
          <planeGeometry args={[3.6, 5.2]} />
          <meshBasicMaterial
            map={headlightPoolTex}
            color="#f4ead2"
            transparent
            opacity={0.42}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>

        {/* Glowing Thruster Downwash Water-Ripple Ring (Visible when Hover skims water!) */}
        <mesh
          ref={waterRippleRef}
          position={[0, 0.13, 0.2]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}>
          <ringGeometry args={[1.35, 2.15, 24]} />
          <meshBasicMaterial
            color="#e0f7ff"
            transparent
            opacity={0.78}
            side={THREE.DoubleSide}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
            toneMapped={false}
          />
        </mesh>

        {/* SCULPTED BEVELED PELVIS SKIRT & DEPLOYABLE SWEPT AERO HOVER WINGS */}
        <group ref={pelvisRef} position={[0, 1.52, 0]}>
          <mesh geometry={kit.pelvisSkirt} castShadow receiveShadow>
            <meshLambertMaterial map={trimTex} color={trimTint} />
          </mesh>
          {/* Glowing Waist Reactor Core Accent */}
          <mesh position={[0, 0.02, -0.46]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.14, 0.04, 8, 16]} />
            <meshBasicMaterial color={accentGlow} toneMapped={false} />
          </mesh>
          <group ref={hoverWingsRef} position={[0, 0.06, -0.18]} visible={false}>
            {/* Swept Beveled Left & Right Aero Hover Airfoils */}
            <mesh
              geometry={kit.aeroWing}
              position={[-0.95, 0.02, 0.12]}
              rotation={[-Math.PI / 2, 0, Math.PI]}
              scale={[1.05, 1.35, 1.0]}
              castShadow>
              <meshLambertMaterial map={armorTex} color={armorTint} />
            </mesh>
            <mesh
              geometry={kit.aeroWing}
              position={[0.95, 0.02, 0.12]}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={[1.05, 1.35, 1.0]}
              castShadow>
              <meshLambertMaterial map={armorTex} color={armorTint} />
            </mesh>
            {/* Sleek Forward Stabilizer Cowling + Glowing Energy Wing-Ribs */}
            <mesh geometry={kit.chestProw} position={[0, -0.02, -1.32]} scale={[1.35, 0.45, 0.85]} castShadow>
              <meshLambertMaterial map={trimTex} color={trimTint} />
            </mesh>
            <mesh position={[-1.48, 0.06, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 1.35, 8]} />
              <meshBasicMaterial color={accentGlow} toneMapped={false} />
            </mesh>
            <mesh position={[1.48, 0.06, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 1.35, 8]} />
              <meshBasicMaterial color={accentGlow} toneMapped={false} />
            </mesh>
          </group>
        </group>

        {/* HEAVY REINFORCED ARMORED WAIST CORE (Brushed Titanium Steel + Painted Core Plate!) */}
        <group ref={waistRef} position={[0, 1.88, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.58, 0.62, 0.58, 8]} />
            <meshLambertMaterial color={darkSteel} />
          </mesh>
          <mesh position={[-0.48, 0, 0.06]} castShadow>
            <boxGeometry args={[0.28, 0.56, 0.68]} />
            <meshLambertMaterial color={steelJoint} />
          </mesh>
          <mesh position={[0.48, 0, 0.06]} castShadow>
            <boxGeometry args={[0.28, 0.56, 0.68]} />
            <meshLambertMaterial color={steelJoint} />
          </mesh>
          <mesh position={[0, 0, -0.52]}>
            <boxGeometry args={[0.72, 0.44, 0.24]} />
            <meshLambertMaterial map={trimTex} color={trimTint} />
          </mesh>
        </group>

        {/* HEAVY WIDE-STANCE MUSCULAR COMBAT LEGS (Vibrant Painted Armor + Brushed Steel Joints!) */}
        {[
          {side: -1, hipRef: leftHipRef, kneeRef: leftKneeRef, footRef: leftFootRef},
          {side: 1, hipRef: rightHipRef, kneeRef: rightKneeRef, footRef: rightFootRef},
        ].map(({side, hipRef, kneeRef, footRef}) => (
          <group key={side} ref={hipRef} position={[side * 0.88, 1.48, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.28, 0.28, 0.5, 10]} />
              <meshLambertMaterial color={steelJoint} />
            </mesh>
            <mesh geometry={kit.thighArmor} position={[0, -0.38, 0]} castShadow>
              <meshLambertMaterial map={armorTex} color={armorTint} />
            </mesh>
            <mesh position={[side * 0.34, -0.36, 0]} castShadow>
              <boxGeometry args={[0.12, 0.62, 0.38]} />
              <meshLambertMaterial map={trimTex} color={trimTint} />
            </mesh>
            <group ref={kneeRef} position={[0, -0.78, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.26, 0.26, 0.56, 10]} />
                <meshLambertMaterial color={steelJoint} />
              </mesh>
              <mesh position={[0, 0.04, -0.32]} rotation={[0.25, 0, 0]} castShadow>
                <boxGeometry args={[0.38, 0.34, 0.22]} />
                <meshLambertMaterial map={armorTex} color={armorTint} />
              </mesh>
              <mesh geometry={kit.shinGreave} position={[0, -0.38, 0]} castShadow>
                <meshLambertMaterial map={trimTex} color={trimTint} />
              </mesh>
              <group ref={footRef} position={[0, -0.72, 0]}>
                <mesh geometry={kit.talonFoot} position={[0, -0.04, -0.18]} castShadow receiveShadow>
                  <meshLambertMaterial color={darkSteel} />
                </mesh>
                <mesh position={[-0.21, -0.06, -0.7]} castShadow>
                  <boxGeometry args={[0.2, 0.18, 0.34]} />
                  <meshLambertMaterial color={steelJoint} />
                </mesh>
                <mesh position={[0.21, -0.06, -0.7]} castShadow>
                  <boxGeometry args={[0.2, 0.18, 0.34]} />
                  <meshLambertMaterial color={steelJoint} />
                </mesh>
              </group>
            </group>
          </group>
        ))}

        {/* BROAD-SHOULDERED HEROIC ARMORED TORSO, AGGRESSIVE COMBAT HELMET & WAR-MACHINE KITS */}
        <group ref={torsoRef} position={[0, 2.38, 0]}>
          {/* Lightweight Additive Unlit Headlight Cone for Cyberpunk Night Mode (ZERO PointLights!) */}
          {isBlue && (
            <mesh
              ref={nightHeadlightConeRef}
              position={[0, -0.45, -8.2]}
              rotation={[-Math.PI / 2 - 0.12, 0, 0]}
              visible={false}>
              <coneGeometry args={[3.4, 14.5, 14, 1, true]} />
              <meshBasicMaterial
                color="#bae6fd"
                transparent
                opacity={0.16}
                blending={THREE.AdditiveBlending}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          )}

          {/* 1. Broad Heroic V-Taper Armored Chest Core (Satin Anodized Military Finish) */}
          <mesh ref={torsoHullMeshRef} geometry={kit.torsoCore} position={[0, 0.12, -0.02]} castShadow receiveShadow>
            <meshLambertMaterial
              ref={torsoHullMatRef}
              map={armorTex}
              color={armorTint}
            />
          </mesh>

          {/* 2. Heavy Sloped Armored Breastplate Prow + Subtle Tactical Chest Slit Vents */}
          <mesh geometry={kit.chestProw} position={[0, 0.04, -0.96]} rotation={[0.18, 0, 0]} castShadow>
            <meshLambertMaterial map={armorTex} color={armorTint} />
          </mesh>
          <mesh position={[-0.46, 0.12, -1.32]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.24, 0.09, 0.08]} />
            <meshBasicMaterial color={accentGlow} />
          </mesh>
          <mesh position={[0.46, 0.12, -1.32]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.24, 0.09, 0.08]} />
            <meshBasicMaterial color={accentGlow} />
          </mesh>
          {/* Heavy Armored Collarbone Guard framing the Mech Head */}
          <mesh position={[0, 0.64, -0.18]} castShadow>
            <boxGeometry args={[1.48, 0.24, 1.12]} />
            <meshLambertMaterial map={trimTex} color={trimTint} />
          </mesh>

          {/* 3. AGGRESSIVE ARMORED COMBAT HELMET HEAD (Vibrant Painted Armor + Brushed Steel Chin/Brow!) */}
          <group position={[0, 0.96, -0.18]}>
            <mesh geometry={kit.helmetCowl} castShadow>
              <meshLambertMaterial map={armorTex} color={armorTint} />
            </mesh>
            <mesh position={[0, 0.34, 0.04]} castShadow>
              <boxGeometry args={[0.18, 0.2, 0.88]} />
              <meshLambertMaterial map={trimTex} color={trimTint} />
            </mesh>
            <mesh position={[0, 0.16, -0.44]} rotation={[0.18, 0, 0]}>
              <boxGeometry args={[0.78, 0.14, 0.22]} />
              <meshLambertMaterial color={darkSteel} />
            </mesh>
            <mesh position={[-0.18, 0.03, -0.44]} rotation={[0, 0.16, -0.16]}>
              <boxGeometry args={[0.34, 0.13, 0.1]} />
              <meshBasicMaterial color={visorGlow} toneMapped={false} />
            </mesh>
            <mesh position={[0.18, 0.03, -0.44]} rotation={[0, -0.16, 0.16]}>
              <boxGeometry args={[0.34, 0.13, 0.1]} />
              <meshBasicMaterial color={visorGlow} toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.16, -0.42]}>
              <boxGeometry args={[0.52, 0.2, 0.16]} />
              <meshLambertMaterial color={steelJoint} />
            </mesh>
            {/* Tactical Side Comms Antenna on Right Helmet Cheek */}
            <mesh position={[0.52, 0.26, 0.12]} rotation={[-0.18, 0, -0.06]}>
              <cylinderGeometry args={[0.025, 0.04, 0.72, 6]} />
              <meshLambertMaterial color="#cbd5e1" />
            </mesh>
          </group>

          {/* 4. MASSIVE BROAD-SHOULDERED ANGULAR WAR-PAULDRONS (Satin Military Finish!) */}
          <mesh
            ref={shoulderLMeshRef}
            geometry={kit.pauldronCowl}
            position={[-1.26, 0.44, -0.04]}
            rotation={[0, 0, 0.12]}
            castShadow>
            <meshLambertMaterial
              ref={shoulderLMatRef}
              map={teamTex}
              color={armorTint}
            />
          </mesh>
          <mesh
            ref={shoulderRMeshRef}
            geometry={kit.pauldronCowl}
            position={[1.26, 0.44, -0.04]}
            scale={[-1, 1, 1]}
            rotation={[0, 0, -0.12]}
            castShadow>
            <meshLambertMaterial
              ref={shoulderRMatRef}
              map={teamTex}
              color={armorTint}
            />
          </mesh>
          {/* Subtle Brushed-Trim Shoulder Identification Bars */}
          <mesh position={[-1.34, 0.68, -0.04]}>
            <boxGeometry args={[0.14, 0.06, 0.88]} />
            <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.45} />
          </mesh>
          <mesh position={[1.34, 0.68, -0.04]}>
            <boxGeometry args={[0.14, 0.06, 0.88]} />
            <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.45} />
          </mesh>

          {/* Rugged Shoulder-Mounted Tactical Strobe Beacons */}
          <mesh position={[-0.66, 0.82, 0.22]}>
            <boxGeometry args={[0.24, 0.12, 0.22]} />
            <meshLambertMaterial ref={beaconLeftRef} color={beaconAColor} emissive={beaconAColor} emissiveIntensity={2.4} toneMapped={false} />
          </mesh>
          <mesh position={[0.66, 0.82, 0.22]}>
            <boxGeometry args={[0.24, 0.12, 0.22]} />
            <meshLambertMaterial ref={beaconRightRef} color={beaconBColor} emissive={beaconBColor} emissiveIntensity={1.8} toneMapped={false} />
          </mesh>

          {/* === 6 DISTINCT VIBRANT PAINTED WAR-MACHINE SILHOUETTE KITS === */}
          {chassis.id === 'vanguard' && (
            <group>
              {[-0.78, 0.78].map((sx, idx) => (
                <group key={idx} position={[sx, 0.96, 0.56]} rotation={[-0.12, 0, 0]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.46, 0.48, 0.78]} />
                    <meshLambertMaterial map={trimTex} color={trimTint} />
                  </mesh>
                  <mesh position={[0, 0, -0.41]}>
                    <boxGeometry args={[0.34, 0.3, 0.05]} />
                    <meshBasicMaterial color={accentGlow} toneMapped={false} />
                  </mesh>
                </group>
              ))}
            </group>
          )}

          {chassis.id === 'titan' && (
            <group>
              <mesh geometry={kit.bucklerShield} position={[-1.74, 0.36, -0.06]} rotation={[0, Math.PI / 2 - 0.1, 0.08]} scale={[1.22, 1.18, 1.35]} castShadow>
                <meshLambertMaterial map={armorTex} color={armorTint} />
              </mesh>
              <mesh geometry={kit.bucklerShield} position={[1.74, 0.36, -0.06]} rotation={[0, -Math.PI / 2 + 0.1, -0.08]} scale={[1.22, 1.18, 1.35]} castShadow>
                <meshLambertMaterial map={armorTex} color={armorTint} />
              </mesh>
              {[-0.66, 0.66].map((tx, idx) => (
                <group key={idx} position={[tx, 1.06, 0.64]} rotation={[-0.18, 0, 0]}>
                  <mesh geometry={kit.jetNacelle} scale={[0.92, 0.95, 0.92]}>
                    <meshLambertMaterial color={chassis.metal} />
                  </mesh>
                  <mesh position={[0, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.22, 0.04, 8, 16]} />
                    <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.6} />
                  </mesh>
                </group>
              ))}
            </group>
          )}

          {chassis.id === 'spectre' && (
            <group>
              <mesh geometry={kit.aeroWing} position={[-1.08, 0.42, 0.36]} rotation={[-Math.PI / 2 + 0.08, 0.16, Math.PI - 0.1]} scale={[1.3, 1.18, 1.0]} castShadow>
                <meshLambertMaterial map={armorTex} color={armorTint} />
              </mesh>
              <mesh geometry={kit.aeroWing} position={[1.08, 0.42, 0.36]} rotation={[-Math.PI / 2 + 0.08, -0.16, 0.1]} scale={[1.3, 1.18, 1.0]} castShadow>
                <meshLambertMaterial map={armorTex} color={armorTint} />
              </mesh>
              <mesh geometry={kit.aeroWing} position={[-0.62, 1.02, 0.72]} rotation={[0, Math.PI / 2, 0.24]} scale={[0.68, 0.62, 0.7]}>
                <meshLambertMaterial color={chassis.trim} />
              </mesh>
              <mesh geometry={kit.aeroWing} position={[0.62, 1.02, 0.72]} rotation={[0, Math.PI / 2, -0.24]} scale={[0.68, 0.62, 0.7]}>
                <meshLambertMaterial color={chassis.trim} />
              </mesh>
              <mesh position={[-2.42, 0.56, 0.72]} rotation={[Math.PI / 2, 0, 0.22]}>
                <cylinderGeometry args={[0.035, 0.035, 0.88, 8]} />
                <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.55} />
              </mesh>
              <mesh position={[2.42, 0.56, 0.72]} rotation={[Math.PI / 2, 0, -0.22]}>
                <cylinderGeometry args={[0.035, 0.035, 0.88, 8]} />
                <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.55} />
              </mesh>
            </group>
          )}

          {chassis.id === 'raptor' && (
            <group>
              {[-1, 1].map((side) => (
                <group key={side} position={[side * 1.12, 0.52, 0.48]}>
                  <mesh
                    geometry={kit.aeroWing}
                    position={[side * 0.12, 0.06, 0]}
                    rotation={[-Math.PI / 2 - 0.06, -side * 0.12, side < 0 ? Math.PI : 0]}
                    scale={[1.32, 1.08, 1.0]}
                    castShadow>
                    <meshLambertMaterial map={armorTex} color={armorTint} />
                  </mesh>
                  <mesh geometry={kit.jetNacelle} position={[side * 0.68, 0.24, 0.12]} rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 1.25, 1.15]} castShadow>
                    <meshLambertMaterial color={chassis.trim} />
                  </mesh>
                  <mesh position={[side * 0.68, 0.24, 1.0]}>
                    <torusGeometry args={[0.25, 0.042, 8, 16]} />
                    <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.65} />
                  </mesh>
                  <mesh position={[side * 1.46, 0.36, 0.26]} rotation={[0, 0, -side * 0.22]}>
                    <boxGeometry args={[0.1, 0.72, 0.68]} />
                    <meshLambertMaterial color={chassis.metal} />
                  </mesh>
                </group>
              ))}
            </group>
          )}

          {chassis.id === 'inferno' && (
            <group>
              {[-0.56, 0.56].map((tx, idx) => (
                <group key={idx} position={[tx, 0.52, 1.26]} rotation={[-0.12, 0, 0]}>
                  <mesh geometry={kit.fuelCylinder} scale={[1.18, 1.16, 1.18]} castShadow>
                    <meshLambertMaterial color={chassis.trim} />
                  </mesh>
                  <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.35, 0.045, 8, 16]} />
                    <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.45} />
                  </mesh>
                  <mesh position={[0, -0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.35, 0.045, 8, 16]} />
                    <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.45} />
                  </mesh>
                </group>
              ))}
              {[-1.34, 1.34].map((sx, idx) => (
                <mesh key={idx} position={[sx, 0.96, 0.28]} rotation={[-0.22, 0, idx === 0 ? 0.14 : -0.14]} castShadow>
                  <cylinderGeometry args={[0.16, 0.22, 0.85, 8]} />
                  <meshLambertMaterial color={chassis.metal} />
                </mesh>
              ))}
            </group>
          )}

          {chassis.id === 'aegis' && (
            <group>
              {[-1, 1].map((side) => (
                <group key={side} position={[side * 1.72, 0.34, -0.06]} rotation={[0, -side * (Math.PI / 2 - 0.12), -side * 0.08]}>
                  <mesh geometry={kit.bucklerShield} scale={[1.25, 1.22, 1.25]} castShadow>
                    <meshLambertMaterial map={armorTex} color={armorTint} />
                  </mesh>
                  <mesh position={[0, 0.02, 0.12]}>
                    <boxGeometry args={[0.42, 0.07, 0.06]} />
                    <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.4} />
                  </mesh>
                </group>
              ))}
              <group ref={aegisDomeRef} position={[0, 1.26, 0.42]}>
                <mesh castShadow>
                  <boxGeometry args={[1.45, 0.22, 0.38]} />
                  <meshLambertMaterial color={chassis.trim} />
                </mesh>
                <mesh position={[0, 0, -0.21]}>
                  <boxGeometry args={[1.2, 0.07, 0.06]} />
                  <meshLambertMaterial color={accentGlow} emissive={accentGlow} emissiveIntensity={0.55} />
                </mesh>
              </group>
            </group>
          )}

          {/* Left Arm Sculpted 6-Tube Missile Pod */}
          <group ref={leftArmRef} position={[-1.48, -0.02, -0.18]}>
            <mesh geometry={kit.weaponPod} castShadow>
              <meshLambertMaterial map={trimTex} color={trimTint} />
            </mesh>
            {[
              [-0.16, 0.11],
              [0, 0.11],
              [0.16, 0.11],
              [-0.16, -0.11],
              [0, -0.11],
              [0.16, -0.11],
            ].map(([mx, my], idx) => (
              <mesh key={idx} position={[mx, my, -0.66]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.14, 8]} />
                <meshBasicMaterial color="#f97316" />
              </mesh>
            ))}
            <group ref={leftBarrelClusterRef} position={[0, -0.36, -0.95]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.085, 1.0, 10]} />
                <meshLambertMaterial color="#cbd5e1" />
              </mesh>
            </group>
            <mesh ref={leftMuzzleRef} position={[0, -0.36, -1.55]} visible={false}>
              <octahedronGeometry args={[0.22, 0]} />
              <meshBasicMaterial color="#ffbe0b" toneMapped={false} />
            </mesh>
          </group>

          {/* Right Arm Sculpted Modular Primary Weapon Assembly */}
          <group ref={rightArmRef} position={[1.48, -0.06, -0.18]}>
            <mesh geometry={kit.weaponPod} castShadow>
              <meshLambertMaterial map={trimTex} color={trimTint} />
            </mesh>
            <group ref={rightBarrelClusterRef} position={[0, 0, -1.32]}>
              {primaryWeapon === 'tesla' ? (
                /* SCULPTED HIGH-VOLTAGE ARC TESLA COIL EMITTER (Ribbed Copper Rings + Glowing Plasma Orb Tip!) */
                <group>
                  <mesh geometry={kit.teslaCoilBody} position={[0, 0, -0.12]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <meshLambertMaterial color="#b45309" />
                  </mesh>
                  {[-0.64, -0.32, 0.0].map((rz, rIdx) => (
                    <mesh key={rIdx} position={[0, 0, rz]}>
                      <torusGeometry args={[0.24 - rIdx * 0.02, 0.045, 8, 16]} />
                      <meshBasicMaterial color="#38f8ff" toneMapped={false} />
                    </mesh>
                  ))}
                  <mesh position={[0, 0, -1.04]}>
                    <sphereGeometry args={[0.2, 12, 10]} />
                    <meshBasicMaterial color="#e0faff" toneMapped={false} />
                  </mesh>
                  <mesh position={[0, 0, -1.04]} rotation={[0.5, 0.4, 0]}>
                    <torusGeometry args={[0.3, 0.03, 6, 16]} />
                    <meshBasicMaterial color="#00f5ff" toneMapped={false} />
                  </mesh>
                </group>
              ) : primaryWeapon === 'railgun' ? (
                /* Extra-Long Twin Electromagnetic Accelerator Rails + Glowing Cyan Coil Core */
                <group>
                  <mesh position={[-0.14, 0, -0.48]} castShadow>
                    <boxGeometry args={[0.1, 0.26, 2.65]} />
                    <meshLambertMaterial color="#e2e8f0" />
                  </mesh>
                  <mesh position={[0.14, 0, -0.48]} castShadow>
                    <boxGeometry args={[0.1, 0.26, 2.65]} />
                    <meshLambertMaterial color="#e2e8f0" />
                  </mesh>
                  <mesh position={[0, 0, -0.46]}>
                    <boxGeometry args={[0.1, 0.12, 2.55]} />
                    <meshBasicMaterial color="#38bdf8" toneMapped={false} />
                  </mesh>
                </group>
              ) : primaryWeapon === 'scatter' ? (
                /* Wide Double-Bore Heavy Flak Scattergun Choke */
                <group>
                  <mesh geometry={kit.weaponPod} position={[0, 0, 0.15]} scale={[1.05, 0.78, 1.1]} castShadow>
                    <meshLambertMaterial color="#334155" />
                  </mesh>
                  <mesh position={[-0.14, 0, -0.58]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.13, 0.11, 0.65, 10]} />
                    <meshLambertMaterial color="#eab308" />
                  </mesh>
                  <mesh position={[0.14, 0, -0.58]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.13, 0.11, 0.65, 10]} />
                    <meshLambertMaterial color="#eab308" />
                  </mesh>
                </group>
              ) : primaryWeapon === 'flamethrower' ? (
                /* Pressurized Thermite Torcher Nozzle + Pilot Flame Igniter */
                <group>
                  <mesh geometry={kit.jetNacelle} position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[0.85, 1.15, 0.85]} castShadow>
                    <meshLambertMaterial color="#7c2d12" />
                  </mesh>
                  <mesh geometry={kit.fuelCylinder} position={[0, -0.26, 0.22]} rotation={[Math.PI / 2, 0, 0]} scale={[0.52, 0.75, 0.52]}>
                    <meshLambertMaterial color="#ea580c" />
                  </mesh>
                  <mesh position={[0, 0, -0.78]}>
                    <coneGeometry args={[0.18, 0.4, 10]} />
                    <meshBasicMaterial color="#ff6b1a" toneMapped={false} />
                  </mesh>
                </group>
              ) : primaryWeapon === 'plasma' ? (
                /* Dual Synchronized Pulse Plasma Emitters */
                <group>
                  <mesh position={[-0.14, 0, -0.12]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.09, 0.12, 1.75, 10]} />
                    <meshLambertMaterial color="#1e293b" />
                  </mesh>
                  <mesh position={[0.14, 0, -0.12]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.09, 0.12, 1.75, 10]} />
                    <meshLambertMaterial color="#1e293b" />
                  </mesh>
                  <mesh position={[-0.14, 0, -1.0]}>
                    <sphereGeometry args={[0.12, 10, 8]} />
                    <meshBasicMaterial color="#00f5ff" toneMapped={false} />
                  </mesh>
                  <mesh position={[0.14, 0, -1.0]}>
                    <sphereGeometry args={[0.12, 10, 8]} />
                    <meshBasicMaterial color="#00f5ff" toneMapped={false} />
                  </mesh>
                </group>
              ) : primaryWeapon === 'concussion' ? (
                /* Heavy Contoured Siege Concussion Cannon */
                <group>
                  <mesh geometry={kit.jetNacelle} position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]} scale={[1.0, 1.08, 1.0]} castShadow>
                    <meshLambertMaterial color="#475569" />
                  </mesh>
                  <mesh position={[0, 0, -0.68]}>
                    <torusGeometry args={[0.24, 0.055, 8, 16]} />
                    <meshBasicMaterial color="#ff922b" toneMapped={false} />
                  </mesh>
                </group>
              ) : (
                /* Default 4-Barrel Polished Rotary Autocannon */
                <group>
                  {[
                    [-0.085, 0.085],
                    [0.085, 0.085],
                    [-0.085, -0.085],
                    [0.085, -0.085],
                  ].map(([bx, by], idx) => (
                    <mesh key={idx} position={[bx, by, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                      <cylinderGeometry args={[0.048, 0.052, 1.62, 8]} />
                      <meshLambertMaterial color="#cbd5e1" />
                    </mesh>
                  ))}
                  <mesh position={[0, 0, -0.46]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.19, 0.19, 0.18, 12]} />
                    <meshLambertMaterial color="#334155" />
                  </mesh>
                </group>
              )}
            </group>
            <mesh ref={rightMuzzleRef} position={[0, 0, -2.3]} visible={false}>
              <octahedronGeometry args={[0.32, 0]} />
              <meshBasicMaterial color={primaryWeapon === 'tesla' ? '#38f8ff' : '#ffbe0b'} toneMapped={false} />
            </mesh>
          </group>

          {/* Twin Smooth Lathe-Turned Rear Jet Thruster Nacelles + Flared Exhaust Bells (+Z) */}
          <group position={[0, 0.14, 0.88]}>
            <mesh geometry={kit.jetNacelle} position={[-0.32, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 0.82, 0.92]} castShadow>
              <meshLambertMaterial color={secondaryPaint} />
            </mesh>
            <mesh geometry={kit.jetNacelle} position={[0.32, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 0.82, 0.92]} castShadow>
              <meshLambertMaterial color={secondaryPaint} />
            </mesh>
            <mesh geometry={kit.thrusterBell} position={[-0.32, 0, 0.56]} rotation={[Math.PI / 2, 0, 0]}>
              <meshLambertMaterial color={steelJoint} />
            </mesh>
            <mesh geometry={kit.thrusterBell} position={[0.32, 0, 0.56]} rotation={[Math.PI / 2, 0, 0]}>
              <meshLambertMaterial color={steelJoint} />
            </mesh>
            <mesh position={[-0.32, 0, 0.62]}>
              <circleGeometry args={[0.17, 12]} />
              <meshBasicMaterial color={accentGlow} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            <mesh position={[0.32, 0, 0.62]}>
              <circleGeometry args={[0.17, 12]} />
              <meshBasicMaterial color={accentGlow} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          </group>

          {/* Rear Jet Exhaust Flame Cones parented directly to Torso Thruster Bells (never detached!) */}
          <group ref={thrusterRef} position={[0, 0.14, 1.5]} visible={false}>
            <mesh position={[-0.32, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.18, 0.86, 10]} />
              <meshBasicMaterial color={accentGlow} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
            </mesh>
            <mesh position={[0.32, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.18, 0.86, 10]} />
              <meshBasicMaterial color={accentGlow} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
