import {useFrame} from '@react-three/fiber';
import {
  CuboidCollider,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier';
import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import * as THREE from 'three';
import {DICE_TRAY_POS} from './BoardAndEnvironment';
import {
  type DiceStyleConfig,
  getConfig,
  playThemeSfx,
  THEME,
} from './constants';
import type {
  BoardSkinId,
  DiceAnimStyle,
  LegalMove,
  Position3D,
} from './types';
import {isBodyAlive, tempQuat, tempVec3, toQuat, toVec3} from './utils';

// Face local normals matching Three.js BoxGeometry material indices:
// 0: +X (3), 1: -X (4), 2: +Y (1), 3: -Y (6), 4: +Z (2), 5: -Z (5)
const DICE_FACE_DEF: readonly {
  value: number;
  normal: [number, number, number];
  settleEuler: [number, number, number];
}[] = [
  {value: 3, normal: [1, 0, 0], settleEuler: [0, 0, Math.PI / 2]},
  {value: 4, normal: [-1, 0, 0], settleEuler: [0, 0, -Math.PI / 2]},
  {value: 1, normal: [0, 1, 0], settleEuler: [0, 0, 0]},
  {value: 6, normal: [0, -1, 0], settleEuler: [Math.PI, 0, 0]},
  {value: 2, normal: [0, 0, 1], settleEuler: [-Math.PI / 2, 0, 0]},
  {value: 5, normal: [0, 0, -1], settleEuler: [Math.PI / 2, 0, 0]},
];

const PIP_LAYOUTS: Record<number, readonly [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.28, 0.28],
    [0.72, 0.72],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  6: [
    [0.28, 0.24],
    [0.72, 0.24],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.76],
    [0.72, 0.76],
  ],
};

function drawStyledPip(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  shape: DiceStyleConfig['pipShape'],
  fillColor: string,
  rimColor: string,
) {
  const safeR = Math.max(2, r);
  ctx.save();
  ctx.translate(cx, cy);

  if (shape === 'diamond') {
    const d = safeR * 1.18;
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.moveTo(0, -(d + 4));
    ctx.lineTo(d + 4, 0);
    ctx.lineTo(0, d + 4);
    ctx.lineTo(-(d + 4), 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(0, -d);
    ctx.lineTo(d, 0);
    ctx.lineTo(0, d);
    ctx.lineTo(-d, 0);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'star') {
    const spikes = 5;
    const outer = safeR * 1.24;
    const inner = safeR * 0.54;
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? outer : inner;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'petal') {
    ctx.fillStyle = fillColor;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(
        Math.cos(a) * safeR * 0.52,
        Math.sin(a) * safeR * 0.52,
        Math.max(1, safeR * 0.54),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = '#ffe599';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, safeR * 0.28), 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'ring') {
    ctx.strokeStyle = fillColor;
    ctx.lineWidth = Math.max(4, safeR * 0.34);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, safeR * 0.84), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, safeR * 0.34), 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'square') {
    const s = safeR * 0.96;
    ctx.fillStyle = rimColor;
    ctx.fillRect(-(s + 3), -(s + 3), (s + 3) * 2, (s + 3) * 2);
    ctx.fillStyle = fillColor;
    ctx.fillRect(-s, -s, s * 2, s * 2);
  } else if (shape === 'snowflake') {
    ctx.strokeStyle = fillColor;
    ctx.lineWidth = Math.max(3, safeR * 0.22);
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * safeR * 1.1, Math.sin(a) * safeR * 1.1);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, safeR * 0.36), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = fillColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (shape === 'gear') {
    ctx.fillStyle = fillColor;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-safeR * 0.22, -safeR * 1.16, safeR * 0.44, safeR * 0.38);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, safeR * 0.9), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, safeR * 0.36), 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic engraved round pip
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.arc(0, 0, safeR + 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.arc(0, 0, safeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(
      -safeR * 0.28,
      -safeR * 0.28,
      Math.max(1, safeR * 0.24),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.restore();
}

function createDiceFaceTexture(
  value: number,
  diceStyle: DiceStyleConfig,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = diceStyle.bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle radial sheen
    const grad = ctx.createRadialGradient(
      size * 0.35,
      size * 0.3,
      12,
      size * 0.5,
      size * 0.5,
      size * 0.72,
    );
    grad.addColorStop(0, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Outer border
    ctx.strokeStyle = diceStyle.border;
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, size - 24, size - 24);

    // Inner filigree / circuit frame
    ctx.strokeStyle = diceStyle.innerFrame;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(26, 26, size - 52, size - 52);
    ctx.globalAlpha = 1;

    // Corner detailing
    const corners: [number, number][] = [
      [34, 34],
      [size - 34, 34],
      [34, size - 34],
      [size - 34, size - 34],
    ];
    if (diceStyle.cornerStyle === 'rivets' || diceStyle.cornerStyle === 'dots') {
      ctx.fillStyle = diceStyle.innerFrame;
      for (const [x, y] of corners) {
        ctx.beginPath();
        ctx.arc(x, y, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (diceStyle.cornerStyle === 'circuit') {
      ctx.strokeStyle = diceStyle.border;
      ctx.lineWidth = 3;
      for (const [x, y] of corners) {
        ctx.strokeRect(x - 8, y - 8, 16, 16);
      }
    } else if (diceStyle.cornerStyle === 'stars') {
      ctx.fillStyle = diceStyle.innerFrame;
      for (const [x, y] of corners) {
        ctx.beginPath();
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x + 3, y - 3);
        ctx.lineTo(x + 8, y);
        ctx.lineTo(x + 3, y + 3);
        ctx.lineTo(x, y + 8);
        ctx.lineTo(x - 3, y + 3);
        ctx.lineTo(x - 8, y);
        ctx.lineTo(x - 3, y - 3);
        ctx.closePath();
        ctx.fill();
      }
    }

    const pips = PIP_LAYOUTS[value] ?? [];
    const radius = value === 1 ? 30 : 21;
    for (const [px, py] of pips) {
      drawStyledPip(
        ctx,
        px * size,
        py * size,
        radius,
        diceStyle.pipShape,
        value === 1 ? diceStyle.onePipColor : diceStyle.pipColor,
        diceStyle.innerFrame,
      );
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const diceSettleEuler = new THREE.Euler();

// Ludo Freeflow: the face is decided by the game (crypto locally, MagicBlock VRF online), never by the physics.
// roll(value) lands on that value; roll(null) tumbles and waits, and setTarget(value) lands it when the value arrives.
export interface PhysicalDiceHandle {
  roll: (target?: number | null) => void;
  setTarget: (value: number) => void;
}

interface PhysicalDiceProps {
  skinId: BoardSkinId;
  diceStyle: DiceStyleConfig;
  diceAnim: DiceAnimStyle;
  canPlayerRoll: boolean;
  paused: boolean;
  onRequestRoll: () => void;
  onSettled: (value: number) => void;
}

/**
 * Rapier-driven 3D tumbling die supporting 26 custom sculpted faces and 8 distinct
 * theme-specific roll animations (classic, lowgrav, orbital, warp, cyclone, slam, float, snappy).
 */
export const PhysicalDice = forwardRef<PhysicalDiceHandle, PhysicalDiceProps>(
  function PhysicalDice(
    {
      skinId,
      diceStyle,
      diceAnim,
      canPlayerRoll,
      paused,
      onRequestRoll,
      onSettled,
    },
    ref,
  ) {
    const bodyRef = useRef<RapierRigidBody>(null);
    const meshRef = useRef<THREE.Mesh>(null);
    const rollingRef = useRef(false);
    const elapsedRef = useRef(0);
    const settleHoldRef = useRef(0);
    const preferSixRef = useRef(false);
    const lastClackRef = useRef(0);
    const slamTriggeredRef = useRef(false);
    const warpBlinkStepRef = useRef(0);
    const scriptedTargetFaceRef = useRef(DICE_FACE_DEF[2]);
    const targetRef = useRef<number | null>(null);
    const pendingRef = useRef(false);
    const onSettledRef = useRef(onSettled);
    onSettledRef.current = onSettled;
    const skinIdRef = useRef<BoardSkinId>(skinId);
    skinIdRef.current = skinId;
    const diceAnimRef = useRef<DiceAnimStyle>(diceAnim);
    diceAnimRef.current = diceAnim;

    const materials = useMemo(() => {
      return DICE_FACE_DEF.map((def) => {
        const tex = createDiceFaceTexture(def.value, diceStyle);
        return new THREE.MeshStandardMaterial({
          map: tex,
          roughness: diceStyle.roughness,
          metalness: diceStyle.metalness,
          emissive: diceStyle.emissive ?? '#000000',
          emissiveIntensity: diceStyle.emissiveIntensity ?? 0,
        });
      });
    }, [diceStyle]);

    useEffect(() => {
      return () => {
        materials.forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
      };
    }, [materials]);

    useImperativeHandle(ref, () => ({
      setTarget(value: number) {
        targetRef.current = value;
        if (pendingRef.current) {
          // landed already, waiting: finish on the next frame on this face
          pendingRef.current = false;
          rollingRef.current = true;
          elapsedRef.current = 99;
        }
      },
      roll(target: number | null = null) {
        const body = bodyRef.current;
        if (!body || !isBodyAlive(body)) return;
        targetRef.current = target;
        pendingRef.current = false;
        preferSixRef.current = false;
        rollingRef.current = true;
        elapsedRef.current = 0;
        settleHoldRef.current = 0;
        slamTriggeredRef.current = false;
        warpBlinkStepRef.current = 0;
        if (meshRef.current) meshRef.current.scale.setScalar(1);

        // Pre-pick uniform fair target face for choreographed animations
        const randIdx = Math.floor(Math.random() * DICE_FACE_DEF.length);
        scriptedTargetFaceRef.current =
          (target && DICE_FACE_DEF.find((f) => f.value === target)) || DICE_FACE_DEF[randIdx];

        const anim = diceAnimRef.current;
        const strength = getConfig('diceThrowStrength');
        const startX = DICE_TRAY_POS[0] + (Math.random() - 0.5) * 0.9;
        const startZ = DICE_TRAY_POS[2] + (Math.random() - 0.5) * 0.5;

        const launchY = anim === 'slam' ? 2.55 : anim === 'lowgrav' ? 1.95 : 1.55;
        body.setTranslation(toVec3({x: startX, y: launchY, z: startZ}), true);

        diceSettleEuler.set(
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2,
        );
        tempQuat.setFromEuler(diceSettleEuler);
        body.setRotation(toQuat(tempQuat), true);

        const spinBoost = anim === 'cyclone' ? 42 : anim === 'lowgrav' ? 14 : 26;
        body.setLinvel(
          toVec3({
            x: (DICE_TRAY_POS[0] - startX) * 2.8 + (Math.random() - 0.5) * 3.2,
            y:
              anim === 'slam'
                ? strength * 0.65
                : anim === 'lowgrav'
                  ? strength * 0.52
                  : strength * 0.42,
            z: (DICE_TRAY_POS[2] - startZ) * 2.8 + (Math.random() - 0.5) * 2.6,
          }),
          true,
        );
        body.setAngvel(
          toVec3({
            x: (Math.random() - 0.5) * spinBoost + (Math.random() > 0.5 ? 9 : -9),
            y: (Math.random() - 0.5) * spinBoost,
            z: (Math.random() - 0.5) * spinBoost + (Math.random() > 0.5 ? 9 : -9),
          }),
          true,
        );
        playThemeSfx(skinIdRef.current, 'diceRoll');
      },
    }));

    useFrame((_, delta) => {
      if (paused || !rollingRef.current) return;
      const body = bodyRef.current;
      if (!body || !isBodyAlive(body)) return;

      const dt = Math.min(delta, 0.1);
      elapsedRef.current += dt;
      const t = elapsedRef.current;
      const anim = diceAnimRef.current;

      const finishSettle = (_scripted?: (typeof DICE_FACE_DEF)[number]) => {
        rollingRef.current = false;
        if (targetRef.current == null) {
          // the value is not known yet (online): hold still until setTarget
          pendingRef.current = true;
          body.setLinvel({x: 0, y: 0, z: 0}, true);
          body.setAngvel({x: 0, y: 0, z: 0}, true);
          return;
        }
        const forcedFace = DICE_FACE_DEF.find((f) => f.value === targetRef.current);
        if (meshRef.current) meshRef.current.scale.setScalar(1);

        const r = body.rotation();
        tempQuat.set(r.x, r.y, r.z, r.w);
        let bestFace = forcedFace ?? DICE_FACE_DEF[2];
        if (!forcedFace) {
          let bestDot = -Infinity;
          for (const face of DICE_FACE_DEF) {
            tempVec3
              .set(face.normal[0], face.normal[1], face.normal[2])
              .applyQuaternion(tempQuat);
            if (tempVec3.y > bestDot) {
              bestDot = tempVec3.y;
              bestFace = face;
            }
          }
          if (
            preferSixRef.current &&
            bestFace.value !== 6 &&
            Math.random() < 0.55
          ) {
            bestFace = DICE_FACE_DEF[3];
          }
        }

        const yawKeep = Math.atan2(
          2 * (r.w * r.y + r.x * r.z),
          1 - 2 * (r.y * r.y + r.z * r.z),
        );
        diceSettleEuler.set(
          bestFace.settleEuler[0],
          yawKeep,
          bestFace.settleEuler[2],
          'YXZ',
        );
        tempQuat.setFromEuler(diceSettleEuler);
        const curPos = body.translation();
        body.setTranslation(
          toVec3({
            x: THREE.MathUtils.clamp(
              curPos.x,
              DICE_TRAY_POS[0] - 0.85,
              DICE_TRAY_POS[0] + 0.85,
            ),
            y: 0.44,
            z: THREE.MathUtils.clamp(
              curPos.z,
              DICE_TRAY_POS[2] - 0.48,
              DICE_TRAY_POS[2] + 0.48,
            ),
          }),
          true,
        );
        body.setRotation(toQuat(tempQuat), true);
        body.setLinvel({x: 0, y: 0, z: 0}, true);
        body.setAngvel({x: 0, y: 0, z: 0}, true);

        playThemeSfx(skinIdRef.current, 'diceSettle');
        onSettledRef.current(bestFace.value);
      };

      // --- CHOREOGRAPHED THEME-SPECIFIC DICE ANIMATIONS ---
      if (anim === 'warp') {
        // Quantum Blink: vanishes & re-emerges across 3 spots in the velvet tray
        const totalDur = 0.78;
        const p = Math.min(1, t / totalDur);
        const blinkStep = Math.floor(p * 3);
        const localP = (p * 3) % 1;
        if (blinkStep > warpBlinkStepRef.current) {
          warpBlinkStepRef.current = blinkStep;
          const bx = DICE_TRAY_POS[0] + (Math.random() - 0.5) * 1.3;
          const bz = DICE_TRAY_POS[2] + (Math.random() - 0.5) * 0.7;
          body.setTranslation(toVec3({x: bx, y: 0.95 - p * 0.45, z: bz}), true);
          playThemeSfx(skinIdRef.current, 'diceBounce');
        }
        const s = Math.max(0.08, Math.sin(localP * Math.PI));
        if (meshRef.current) meshRef.current.scale.set(s, 1.35 - s * 0.35, s);
        diceSettleEuler.set(t * 14, t * 18, t * 11);
        tempQuat.setFromEuler(diceSettleEuler);
        body.setRotation(toQuat(tempQuat), true);
        body.setLinvel({x: 0, y: 0, z: 0}, true);
        body.setAngvel({x: 0, y: 0, z: 0}, true);
        if (p >= 1) finishSettle(scriptedTargetFaceRef.current);
        return;
      }

      if (anim === 'cyclone') {
        // Hyper-Bolt Cyclone: blistering tight vortex whirl that halts in a snap
        const totalDur = 0.68;
        const p = Math.min(1, t / totalDur);
        const radius = (1 - p) * 0.68;
        const ang = t * 28;
        body.setTranslation(
          toVec3({
            x: DICE_TRAY_POS[0] + Math.cos(ang) * radius,
            y: 0.44 + (1 - p) * 0.75,
            z: DICE_TRAY_POS[2] + Math.sin(ang) * radius * 0.62,
          }),
          true,
        );
        diceSettleEuler.set(t * 24, t * 34, t * 16);
        tempQuat.setFromEuler(diceSettleEuler);
        body.setRotation(toQuat(tempQuat), true);
        body.setLinvel({x: 0, y: 0, z: 0}, true);
        body.setAngvel({x: 0, y: 0, z: 0}, true);
        if (meshRef.current) {
          const stretch = 1 + (1 - p) * 0.28;
          meshRef.current.scale.set(stretch, 1 / stretch, stretch);
        }
        if (p >= 1) finishSettle(scriptedTargetFaceRef.current);
        return;
      }

      if (anim === 'orbital') {
        // Celestial Orbital Swirl: smooth levitating spiral descent
        const totalDur = 0.88;
        const p = Math.min(1, t / totalDur);
        const ease = 1 - Math.pow(1 - p, 2);
        const radius = (1 - ease) * 0.82;
        const ang = t * 11;
        body.setTranslation(
          toVec3({
            x: DICE_TRAY_POS[0] + Math.cos(ang) * radius,
            y: 0.44 + Math.sin(p * Math.PI) * 1.45,
            z: DICE_TRAY_POS[2] + Math.sin(ang) * radius * 0.6,
          }),
          true,
        );
        diceSettleEuler.set(t * 9, t * 12, t * 7);
        tempQuat.setFromEuler(diceSettleEuler);
        body.setRotation(toQuat(tempQuat), true);
        body.setLinvel({x: 0, y: 0, z: 0}, true);
        body.setAngvel({x: 0, y: 0, z: 0}, true);
        if (p >= 1) finishSettle(scriptedTargetFaceRef.current);
        return;
      }

      if (anim === 'float') {
        // Buoyant Underwater / Silk Drift: gentle undulating bobbing tumble
        const totalDur = 0.92;
        const p = Math.min(1, t / totalDur);
        const swayX = Math.sin(t * 6.5) * (1 - p) * 0.65;
        const swayZ = Math.cos(t * 5.2) * (1 - p) * 0.35;
        const bobY =
          0.44 + (1 - p) * 1.15 + Math.sin(t * 11) * (1 - p) * 0.22;
        body.setTranslation(
          toVec3({
            x: DICE_TRAY_POS[0] + swayX,
            y: Math.max(0.44, bobY),
            z: DICE_TRAY_POS[2] + swayZ,
          }),
          true,
        );
        diceSettleEuler.set(t * 6.5, t * 8.2, t * 5.4);
        tempQuat.setFromEuler(diceSettleEuler);
        body.setRotation(toQuat(tempQuat), true);
        body.setLinvel({x: 0, y: 0, z: 0}, true);
        body.setAngvel({x: 0, y: 0, z: 0}, true);
        if (p >= 1) finishSettle(scriptedTargetFaceRef.current);
        return;
      }

      if (anim === 'snappy') {
        // Crisp Stepped Retro Cascade: two punchy arcade hops with 90-degree snaps
        const totalDur = 0.72;
        const p = Math.min(1, t / totalDur);
        const bounce = Math.abs(Math.sin(p * Math.PI * 2.5)) * (1 - p * 0.75) * 1.25;
        const step = Math.floor(p * 8);
        body.setTranslation(
          toVec3({
            x: DICE_TRAY_POS[0] + Math.sin(p * Math.PI * 2) * (1 - p) * 0.55,
            y: 0.44 + bounce,
            z: DICE_TRAY_POS[2],
          }),
          true,
        );
        diceSettleEuler.set(
          step * (Math.PI / 2),
          step * (Math.PI / 2),
          (step % 4) * (Math.PI / 2),
        );
        tempQuat.setFromEuler(diceSettleEuler);
        body.setRotation(toQuat(tempQuat), true);
        body.setLinvel({x: 0, y: 0, z: 0}, true);
        body.setAngvel({x: 0, y: 0, z: 0}, true);
        if (p >= 1) finishSettle(scriptedTargetFaceRef.current);
        return;
      }

      // --- PHYSICS-ENHANCED MODES: 'classic', 'lowgrav', 'slam' ---
      if (anim === 'lowgrav' && t < 0.65) {
        // Counteract ~65% of gravity for genuine Moon/Mars slow buoyant tumble
        const lvCur = body.linvel();
        body.setLinvel(toVec3({x: lvCur.x, y: lvCur.y + 16.5 * dt, z: lvCur.z}), true);
      } else if (anim === 'slam' && t > 0.26 && !slamTriggeredRef.current) {
        // Meteor Slam straight downward into the tray!
        slamTriggeredRef.current = true;
        body.setLinvel(toVec3({x: 0, y: -21, z: 0}), true);
      }

      const lv = body.linvel();
      const av = body.angvel();
      const speedSq = lv.x * lv.x + lv.y * lv.y + lv.z * lv.z;
      const spinSq = av.x * av.x + av.y * av.y + av.z * av.z;

      if (t > 0.38 && speedSq < 0.08 && spinSq < 0.25) {
        settleHoldRef.current += dt;
      } else {
        settleHoldRef.current = 0;
      }

      if (settleHoldRef.current >= 0.14 || t >= 1.12) {
        finishSettle();
      }
    });

    return (
      <RigidBody
        ref={bodyRef}
        type="dynamic"
        colliders={false}
        position={[DICE_TRAY_POS[0], 0.46, DICE_TRAY_POS[2]]}
        mass={1.2}
        restitution={0.42}
        friction={0.55}
        linearDamping={0.45}
        angularDamping={0.55}
        ccd
        onCollisionEnter={() => {
          if (!rollingRef.current) return;
          const now = performance.now();
          if (now - lastClackRef.current > 90) {
            lastClackRef.current = now;
            playThemeSfx(skinIdRef.current, 'diceBounce');
          }
        }}>
        <CuboidCollider args={[0.37, 0.37, 0.37]} />
        <mesh
          ref={meshRef}
          material={materials}
          castShadow
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            if (canPlayerRoll) onRequestRoll();
          }}
          onPointerOver={(e) => {
            if (!canPlayerRoll) return;
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'default';
          }}>
          <boxGeometry args={[0.74, 0.74, 0.74]} />
        </mesh>
      </RigidBody>
    );
  },
);

/** Hero close-up 3D showcase die rendered when previewing Dice in Relic Atelier (demonstrates active diceAnim!). */
export function ShowcaseDicePedestal({
  diceStyle,
  diceAnim,
  trimColor,
  trimLight,
  spinNonce,
}: {
  diceStyle: DiceStyleConfig;
  diceAnim: DiceAnimStyle;
  trimColor: string;
  trimLight: string;
  spinNonce: number;
}) {
  const dieMeshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const burstSpinRef = useRef(0);

  const materials = useMemo(() => {
    return DICE_FACE_DEF.map((def) => {
      const tex = createDiceFaceTexture(def.value, diceStyle);
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: diceStyle.roughness,
        metalness: diceStyle.metalness,
        emissive: diceStyle.emissive ?? '#000000',
        emissiveIntensity: diceStyle.emissiveIntensity ?? 0,
      });
    });
  }, [diceStyle]);

  useEffect(() => {
    return () => {
      materials.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    };
  }, [materials]);

  useEffect(() => {
    if (spinNonce > 0) {
      burstSpinRef.current = 1.0;
    }
  }, [spinNonce]);

  useFrame(({clock}, delta) => {
    const dt = Math.min(delta, 0.08);
    const t = clock.getElapsedTime();

    if (burstSpinRef.current > 0) {
      burstSpinRef.current = Math.max(0, burstSpinRef.current - dt * 1.15);
    }

    if (dieMeshRef.current) {
      const extra = burstSpinRef.current;
      if (extra > 0.01 && diceAnim === 'warp') {
        const pulse = Math.max(0.12, Math.abs(Math.sin(extra * Math.PI * 3)));
        dieMeshRef.current.scale.set(pulse, 1.4 - pulse * 0.4, pulse);
        dieMeshRef.current.position.set(
          Math.sin(extra * 22) * 0.5,
          1.55 + Math.sin(extra * Math.PI) * 0.6,
          0,
        );
        dieMeshRef.current.rotation.y += dt * 16;
      } else if (extra > 0.01 && diceAnim === 'cyclone') {
        const r = extra * 0.75;
        dieMeshRef.current.scale.set(1 + extra * 0.22, 1 / (1 + extra * 0.22), 1 + extra * 0.22);
        dieMeshRef.current.position.set(
          Math.cos(t * 26) * r,
          1.55 + extra * 0.55,
          Math.sin(t * 26) * r,
        );
        dieMeshRef.current.rotation.y += dt * 28;
      } else if (extra > 0.01 && diceAnim === 'slam') {
        dieMeshRef.current.scale.setScalar(1);
        const h = extra > 0.35 ? 1.55 + (1 - Math.abs(extra - 0.68) * 3) * 1.5 : 1.35 + extra * 0.6;
        dieMeshRef.current.position.set(0, Math.max(1.25, h), 0);
        dieMeshRef.current.rotation.x += dt * 18;
      } else if (extra > 0.01 && diceAnim === 'snappy') {
        dieMeshRef.current.scale.setScalar(1);
        const step = Math.floor(extra * 8);
        dieMeshRef.current.position.set(0, 1.55 + Math.abs(Math.sin(extra * Math.PI * 3)) * 0.85, 0);
        dieMeshRef.current.rotation.set(step * (Math.PI / 2), step * (Math.PI / 2), 0);
      } else {
        dieMeshRef.current.scale.setScalar(1);
        dieMeshRef.current.position.set(
          diceAnim === 'orbital' ? Math.cos(t * 7) * extra * 0.65 : 0,
          1.55 + Math.sin(t * 2.4) * 0.1 + Math.sin(extra * Math.PI) * 0.95,
          diceAnim === 'orbital' ? Math.sin(t * 7) * extra * 0.65 : 0,
        );
        dieMeshRef.current.rotation.y += dt * (0.85 + extra * 11.0);
        dieMeshRef.current.rotation.x =
          Math.sin(t * 0.9) * 0.48 + extra * extra * Math.PI * 3.0;
        dieMeshRef.current.rotation.z =
          Math.cos(t * 0.7) * 0.25 + extra * 1.4;
      }
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.65;
    }
  });

  return (
    <group position={[0, 2.8, 0.4]}>
      {/* Floating ornate circular showcase plinth hovering over steady board */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.3, 2.55, 0.22, 32]} />
        <meshStandardMaterial
          color="#1e1310"
          roughness={0.35}
          metalness={0.45}
        />
      </mesh>
      <mesh
        ref={ringRef}
        position={[0, 0.13, 0]}
        rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.0, 2.32, 32]} />
        <meshStandardMaterial
          color={trimLight}
          emissive={trimColor}
          emissiveIntensity={0.6}
          metalness={0.9}
          roughness={0.2}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Large hero close-up 3D Die */}
      <mesh
        ref={dieMeshRef}
        position={[0, 1.55, 0]}
        material={materials}
        castShadow
        receiveShadow>
        <boxGeometry args={[2.25, 2.25, 2.25]} />
      </mesh>
    </group>
  );
}

/** Glowing parabolic trajectory dots + pulsing destination target ring for hovered/focused move. */
export function MovePreviewArc({
  fromPos,
  move,
  paused,
}: {
  fromPos: Position3D | null;
  move: LegalMove | null;
  paused: boolean;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  const isCapture = Boolean(move && move.capturedPawnIds.length > 0);
  const isFinish = Boolean(move && move.isFinish);
  const accentColor = isCapture
    ? '#ff3b30'
    : isFinish
      ? '#fff08a'
      : THEME.goldLight;

  const arcDots = useMemo(() => {
    if (!fromPos || !move) return [];
    const dest = move.destinationPos;
    const count = 9;
    const pts: Position3D[] = [];
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const x = THREE.MathUtils.lerp(fromPos[0], dest[0], t);
      const z = THREE.MathUtils.lerp(fromPos[2], dest[2], t);
      const dist = Math.hypot(dest[0] - fromPos[0], dest[2] - fromPos[2]);
      const peak = Math.min(2.2, 0.65 + dist * 0.25);
      const y = 0.25 + Math.sin(t * Math.PI) * peak;
      pts.push([x, y, z]);
    }
    return pts;
  }, [fromPos, move]);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 7) * 0.16;
      ringRef.current.scale.set(s, s, 1);
      ringRef.current.rotation.z = t * 1.4;
    }
    if (innerRef.current) {
      innerRef.current.position.y = 0.16 + Math.sin(t * 6) * 0.08;
    }
  });

  if (!fromPos || !move) return null;
  const [dx, , dz] = move.destinationPos;

  return (
    <group>
      {arcDots.map((pt, i) => (
        <mesh key={`arc-${i}`} position={pt}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={1.6}
          />
        </mesh>
      ))}
      <group position={[dx, 0.04, dz]}>
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 0.42, 24]} />
          <meshBasicMaterial
            color={accentColor}
            transparent
            opacity={0.92}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh ref={innerRef}>
          <octahedronGeometry args={[isCapture ? 0.17 : 0.13, 0]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={2.0}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Allocation-free 3D confetti & impact burst pool using InstancedMesh. */
interface ConfettiSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ConfettiHandle {
  burst: (pos: Position3D, colorHex: string, count?: number) => void;
}

const confettiDummy = new THREE.Object3D();
const confettiColor = new THREE.Color();
const MAX_CONFETTI = 140;

export const ConfettiBurstSystem = forwardRef<ConfettiHandle, {paused: boolean}>(
  function ConfettiBurstSystem({paused}, ref) {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    const poolRef = useRef<ConfettiSlot[]>(
      Array.from({length: MAX_CONFETTI}, () => ({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 0,
        vry: 0,
        life: 0,
        maxLife: 1,
        scale: 0.1,
      })),
    );
    const cursorRef = useRef(0);

    useImperativeHandle(ref, () => ({
      burst(pos: Position3D, colorHex: string, count = 28) {
        const mesh = meshRef.current;
        if (!mesh) return;
        const pool = poolRef.current;
        for (let i = 0; i < count; i++) {
          const idx = cursorRef.current % MAX_CONFETTI;
          cursorRef.current++;
          const slot = pool[idx];
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.6 + Math.random() * 3.8;
          slot.active = true;
          slot.x = pos[0];
          slot.y = pos[1] + 0.45;
          slot.z = pos[2];
          slot.vx = Math.cos(angle) * speed;
          slot.vy = 3.5 + Math.random() * 4.2;
          slot.vz = Math.sin(angle) * speed;
          slot.rx = Math.random() * Math.PI;
          slot.ry = Math.random() * Math.PI;
          slot.vrx = (Math.random() - 0.5) * 12;
          slot.vry = (Math.random() - 0.5) * 12;
          slot.life = 0;
          slot.maxLife = 0.75 + Math.random() * 0.55;
          slot.scale = 0.08 + Math.random() * 0.08;

          confettiColor.set(i % 3 === 0 ? '#ffe17d' : colorHex);
          mesh.setColorAt(idx, confettiColor);
        }
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
    }));

    useFrame((_, delta) => {
      if (paused || !meshRef.current) return;
      const dt = Math.min(delta, 0.08);
      const pool = poolRef.current;
      let dirty = false;

      for (let i = 0; i < MAX_CONFETTI; i++) {
        const s = pool[i];
        if (!s.active) continue;
        dirty = true;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.active = false;
          confettiDummy.position.set(0, -20, 0);
          confettiDummy.scale.setScalar(0.0001);
          confettiDummy.updateMatrix();
          meshRef.current.setMatrixAt(i, confettiDummy.matrix);
          continue;
        }
        s.vy -= 12.5 * dt;
        s.x += s.vx * dt;
        s.y = Math.max(0.05, s.y + s.vy * dt);
        s.z += s.vz * dt;
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;

        const fade = 1 - s.life / s.maxLife;
        confettiDummy.position.set(s.x, s.y, s.z);
        confettiDummy.rotation.set(s.rx, s.ry, 0);
        confettiDummy.scale.set(
          s.scale * fade,
          s.scale * 0.35 * fade,
          s.scale * fade,
        );
        confettiDummy.updateMatrix();
        meshRef.current.setMatrixAt(i, confettiDummy.matrix);
      }

      if (dirty) {
        meshRef.current.instanceMatrix.needsUpdate = true;
      }
    });

    // Initialize off-screen scales on mount
    useEffect(() => {
      const mesh = meshRef.current;
      if (!mesh) return;
      confettiDummy.position.set(0, -20, 0);
      confettiDummy.scale.setScalar(0.0001);
      confettiDummy.updateMatrix();
      for (let i = 0; i < MAX_CONFETTI; i++) {
        mesh.setMatrixAt(i, confettiDummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }, []);

    return (
      <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_CONFETTI]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.25}
          metalness={0.55}
          emissive="#ffffff"
          emissiveIntensity={0.25}
        />
      </instancedMesh>
    );
  },
);
