import {useFrame} from '@react-three/fiber';
import React, {forwardRef, useRef} from 'react';
import * as THREE from 'three';
import {getConfig} from './constants';
import type {BoardSkinConfig} from './themeCatalog';
import type {FactionId, PieceStyleId} from './types';

export interface SculptedPawnProps {
  faction: FactionId;
  pawnIndex: number;
  skin: BoardSkinConfig;
  pieceStyle: PieceStyleId;
  isSelectable: boolean;
  isFocused: boolean;
  isFinished: boolean;
  usingTouch: boolean;
  paused: boolean;
  onSelect: () => void;
  onHover: (hovering: boolean) => void;
  [key: string]: any;
}

const QUAD_ANGLES: readonly number[] = [
  0,
  Math.PI * 0.5,
  Math.PI,
  Math.PI * 1.5,
];

const TRI_ANGLES: readonly number[] = [
  0,
  (Math.PI * 2) / 3,
  (Math.PI * 4) / 3,
];

/**
 * 12 Avant-Garde Kinetic 3D Sculptural Tokens — bespoke museum-grade articulated designs
 * with counter-rotating astrolabe rings, levitating split cores, interlocking clockwork gears,
 * swept seraph wings, and faceted origami architecture.
 * Every token base rests strictly at local Y = 0 so pawns sit cleanly on board tiles without sinking.
 */
export const SculptedPawn = forwardRef<THREE.Group, SculptedPawnProps>(
  function SculptedPawn(
    {
      faction,
      pawnIndex,
      skin,
      pieceStyle,
      isSelectable,
      isFocused,
      isFinished,
      usingTouch,
      paused,
      onSelect,
      onHover,
    },
    ref,
  ) {
    const fCol = skin.factionColors[faction];
    const haloRef = useRef<THREE.Mesh>(null);
    const arrowRef = useRef<THREE.Mesh>(null);
    const bodyGroupRef = useRef<THREE.Group>(null);
    const spinRingARef = useRef<THREE.Mesh>(null);
    const spinRingBRef = useRef<THREE.Mesh>(null);
    const floatCoreRef = useRef<THREE.Mesh>(null);

    useFrame(({clock}) => {
      if (paused) return;
      const t = clock.getElapsedTime();
      const phase = pawnIndex * 1.15 + faction * 0.7;

      if (haloRef.current && isSelectable) {
        const pulse = 1 + Math.sin(t * 6.5) * 0.14;
        haloRef.current.scale.set(pulse, pulse, 1);
      }
      if (arrowRef.current && isSelectable) {
        arrowRef.current.position.y = 1.42 + Math.sin(t * 7.0) * 0.11;
        arrowRef.current.rotation.y = t * 2.4;
      }
      if (bodyGroupRef.current) {
        if (isSelectable) {
          bodyGroupRef.current.position.y =
            (isFocused ? 0.11 : 0.04) + Math.abs(Math.sin(t * 5.2)) * 0.06;
        } else {
          bodyGroupRef.current.position.y = 0;
        }
      }
      if (spinRingARef.current) {
        spinRingARef.current.rotation.y = t * 1.65 + phase;
        spinRingARef.current.rotation.z = 0.42 + Math.sin(t * 1.5 + phase) * 0.14;
      }
      if (spinRingBRef.current) {
        spinRingBRef.current.rotation.y = -t * 2.1 + phase;
        spinRingBRef.current.rotation.x = 0.7 + Math.cos(t * 1.4 + phase) * 0.16;
      }
      if (floatCoreRef.current) {
        floatCoreRef.current.position.y =
          0.9 + Math.sin(t * 3.4 + phase) * 0.045;
        floatCoreRef.current.rotation.y = t * 2.1 + phase;
      }
    });

    const hitRadius = usingTouch ? getConfig('touchHitRadiusBoost') : 0.42;
    const bodyEmissive = isFocused ? 0.5 : isSelectable ? 0.26 : 0.07;
    const headEmissive = isFocused ? 0.48 : isSelectable ? 0.24 : 0.06;

    return (
      <group ref={ref}>
        {isSelectable && (
          <mesh
            position={[0, 0.6, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(true);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              onHover(false);
              document.body.style.cursor = 'default';
            }}>
            <cylinderGeometry args={[hitRadius, hitRadius, 1.25, 12]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}

        {isSelectable && (
          <mesh
            ref={haloRef}
            position={[0, 0.025, 0]}
            rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.3, 0.44, 8]} />
            <meshBasicMaterial
              color={isFocused ? '#fff08a' : '#f7c148'}
              transparent
              opacity={isFocused ? 0.95 : 0.75}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        {isSelectable && (
          <mesh
            ref={arrowRef}
            position={[0, 1.42, 0]}
            rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.14, 0.26, 4]} />
            <meshStandardMaterial
              color={isFocused ? '#fff5ad' : '#f7c148'}
              emissive="#ffbe3b"
              emissiveIntensity={isFocused ? 1.85 : 0.95}
              metalness={0.5}
              roughness={0.2}
            />
          </mesh>
        )}

        {/* Sculpted Kinetic Piece Body (Base strictly at Y = 0) */}
        <group ref={bodyGroupRef}>
          {/* 1. SOVEREIGN ARMILLARY (crown) — Double-chalice + counter-spinning gimbal halo */}
          {pieceStyle === 'crown' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.25, 0.31, 0.09, 8]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={skin.metalness}
                  roughness={0.22}
                />
              </mesh>
              <mesh position={[0, 0.29, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.11, 0.24, 0.4, 8]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.2}
                  metalness={0.22}
                />
              </mesh>
              {/* Inverted upper chalice cup */}
              <mesh position={[0, 0.57, 0]} castShadow>
                <cylinderGeometry args={[0.23, 0.11, 0.17, 8]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={headEmissive}
                  roughness={0.18}
                  metalness={0.25}
                />
              </mesh>
              {/* Twin kinetic armillary rings crowning the goblet */}
              <mesh ref={spinRingARef} position={[0, 0.88, 0]}>
                <torusGeometry args={[0.21, 0.022, 8, 22]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.94}
                  roughness={0.16}
                />
              </mesh>
              <mesh ref={spinRingBRef} position={[0, 0.88, 0]}>
                <torusGeometry args={[0.15, 0.018, 8, 18]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.9}
                  roughness={0.2}
                />
              </mesh>
              {/* Floating Sovereign Jewel Heart */}
              <mesh ref={floatCoreRef} position={[0, 0.9, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.12 : 0.09, 0]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={isFinished ? 1.5 : 0.85}
                  roughness={0.12}
                  metalness={0.35}
                />
              </mesh>
            </>
          )}

          {/* 2. BASTION SPIRE (castle) — Flying-buttress citadel with floating keystone turret */}
          {pieceStyle === 'castle' && (
            <>
              <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.28, 0.32, 0.1, 8]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={skin.metalness}
                  roughness={0.24}
                />
              </mesh>
              <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.15, 0.21, 0.52, 8]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.26}
                  metalness={0.18}
                />
              </mesh>
              {/* 4 Sculpted Flying Buttress Fins */}
              {QUAD_ANGLES.map((ang, idx) => (
                <mesh
                  key={`but-${idx}`}
                  position={[Math.cos(ang) * 0.21, 0.34, Math.sin(ang) * 0.21]}
                  rotation={[0, -ang, 0]}
                  castShadow>
                  <boxGeometry args={[0.14, 0.44, 0.055]} />
                  <meshStandardMaterial
                    color={skin.metalTrimLight}
                    metalness={0.86}
                    roughness={0.22}
                  />
                </mesh>
              ))}
              {/* Cantilevered Turret Ring */}
              <mesh position={[0, 0.68, 0]} castShadow>
                <cylinderGeometry args={[0.25, 0.17, 0.14, 8]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={headEmissive}
                  roughness={0.2}
                  metalness={0.22}
                />
              </mesh>
              {/* Floating Citadel Keystone Core */}
              <mesh ref={floatCoreRef} position={[0, 0.9, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.135 : 0.105, 0]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={fCol.emissive}
                  emissiveIntensity={isFinished ? 1.5 : 0.85}
                  roughness={0.12}
                  metalness={0.4}
                />
              </mesh>
            </>
          )}

          {/* 3. CHROMATIC SINGULARITY (crystal) — Split levitating obelisk + twin tilted orbital halos */}
          {pieceStyle === 'crystal' && (
            <>
              <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.31, 0.1, 6]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={skin.metalness}
                  roughness={0.2}
                />
              </mesh>
              {/* Lower crystal cradle */}
              <mesh position={[0, 0.26, 0]} castShadow>
                <cylinderGeometry args={[0.18, 0.11, 0.32, 6]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive + 0.18}
                  roughness={0.12}
                  metalness={0.35}
                  flatShading
                />
              </mesh>
              {/* Twin intersecting kinetic energy rings */}
              <mesh ref={spinRingARef} position={[0, 0.58, 0]}>
                <torusGeometry args={[0.28, 0.022, 8, 24]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={skin.metalTrimColor}
                  emissiveIntensity={0.65}
                  metalness={0.94}
                  roughness={0.14}
                />
              </mesh>
              <mesh ref={spinRingBRef} position={[0, 0.58, 0]}>
                <torusGeometry args={[0.21, 0.018, 8, 20]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={0.85}
                  metalness={0.6}
                  roughness={0.15}
                />
              </mesh>
              {/* Split Floating Upper Obelisk Pyramid */}
              <mesh ref={floatCoreRef} position={[0, 0.9, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.18 : 0.15, 0]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={isFinished ? 1.7 : 1.0}
                  roughness={0.1}
                  metalness={0.45}
                  flatShading
                />
              </mesh>
            </>
          )}

          {/* 4. SOLARIS PHAROS (beacon) — Spiral coastal observatory with rotating twin prism beam */}
          {pieceStyle === 'beacon' && (
            <>
              <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.27, 0.32, 0.1, 8]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={skin.metalness}
                  roughness={0.26}
                />
              </mesh>
              <mesh position={[0, 0.22, 0]} castShadow>
                <cylinderGeometry args={[0.19, 0.24, 0.24, 12]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.24}
                  metalness={0.16}
                />
              </mesh>
              <mesh position={[0, 0.42, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.19, 0.16, 12]} />
                <meshStandardMaterial color="#fff8eb" roughness={0.32} />
              </mesh>
              <mesh position={[0, 0.58, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.16, 0.16, 12]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.22}
                />
              </mesh>
              {/* Cantilevered bronze balcony + rotating lighthouse lens */}
              <mesh position={[0, 0.68, 0]} castShadow>
                <cylinderGeometry args={[0.23, 0.18, 0.05, 12]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.88}
                  roughness={0.22}
                />
              </mesh>
              <mesh ref={spinRingARef} position={[0, 0.79, 0]}>
                <boxGeometry args={[0.34, 0.08, 0.09]} />
                <meshStandardMaterial
                  color="#fff8d6"
                  emissive={isFinished ? '#ffe066' : fCol.light}
                  emissiveIntensity={2.0}
                />
              </mesh>
              <mesh position={[0, 0.94, 0]} castShadow>
                <coneGeometry args={[0.18, 0.18, 8]} />
                <meshStandardMaterial color={fCol.light} metalness={0.42} roughness={0.22} />
              </mesh>
            </>
          )}

          {/* 5. ORIGAMI TORII (pagoda) — Sculpted cantilevered shrine eaves + hovering lantern halo */}
          {pieceStyle === 'pagoda' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.52, 0.09, 0.52]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={skin.metalness}
                  roughness={0.26}
                />
              </mesh>
              {/* Twin sacred red/faction Torii columns */}
              <mesh position={[-0.14, 0.34, 0]} castShadow>
                <cylinderGeometry args={[0.048, 0.06, 0.52, 8]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.24}
                />
              </mesh>
              <mesh position={[0.14, 0.34, 0]} castShadow>
                <cylinderGeometry args={[0.048, 0.06, 0.52, 8]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.24}
                />
              </mesh>
              {/* Suspended glowing paper-lantern core between columns */}
              <mesh position={[0, 0.35, 0]}>
                <octahedronGeometry args={[0.11, 0]} />
                <meshStandardMaterial
                  color="#fff6e0"
                  emissive={fCol.light}
                  emissiveIntensity={1.65}
                />
              </mesh>
              {/* Sweeping cantilevered twin-tier shrine lintels */}
              <mesh position={[0, 0.62, 0]} castShadow>
                <boxGeometry args={[0.56, 0.075, 0.18]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={headEmissive}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[0, 0.73, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.32, 0.16, 4]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.88}
                  roughness={0.2}
                />
              </mesh>
              <mesh ref={spinRingARef} position={[0, 0.88, 0]}>
                <torusGeometry args={[0.18, 0.018, 8, 20]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={fCol.emissive}
                  emissiveIntensity={0.6}
                  metalness={0.9}
                />
              </mesh>
            </>
          )}

          {/* 6. VALKYRIE SERAPH (mech) — Swept energy-winged cybernetic sentinel */}
          {pieceStyle === 'mech' && (
            <>
              <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.31, 0.1, 6]} />
                <meshStandardMaterial color="#1d2542" metalness={0.82} roughness={0.24} />
              </mesh>
              {/* Tapered armored fuselage */}
              <mesh position={[0, 0.34, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.12, 0.48, 6]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive + 0.1}
                  metalness={0.5}
                  roughness={0.2}
                />
              </mesh>
              {/* Swept twin Valkyrie energy wings */}
              <mesh position={[-0.26, 0.56, -0.04]} rotation={[0.15, 0.25, 0.58]} castShadow>
                <boxGeometry args={[0.32, 0.1, 0.04]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={fCol.emissive}
                  emissiveIntensity={1.2}
                  metalness={0.7}
                />
              </mesh>
              <mesh position={[0.26, 0.56, -0.04]} rotation={[0.15, -0.25, -0.58]} castShadow>
                <boxGeometry args={[0.32, 0.1, 0.04]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={fCol.emissive}
                  emissiveIntensity={1.2}
                  metalness={0.7}
                />
              </mesh>
              {/* Angular Seraph Helmet + Glowing Visor */}
              <mesh position={[0, 0.72, 0]} castShadow>
                <octahedronGeometry args={[0.17, 0]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={headEmissive}
                  metalness={0.55}
                  roughness={0.18}
                />
              </mesh>
              <mesh ref={spinRingARef} position={[0, 0.92, 0]}>
                <torusGeometry args={[0.19, 0.02, 8, 20]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={skin.metalTrimLight}
                  emissiveIntensity={isFinished ? 2.0 : 1.25}
                />
              </mesh>
            </>
          )}

          {/* 7. HELIOS SUNDIAL (pyramid) — Split levitating pyramid + rotating solar eclipse ring */}
          {pieceStyle === 'pyramid' && (
            <>
              <mesh position={[0, 0.075, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.56, 0.15, 0.56]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={skin.metalness}
                  roughness={0.24}
                />
              </mesh>
              <mesh position={[0, 0.27, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <cylinderGeometry args={[0.21, 0.36, 0.24, 4]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.28}
                />
              </mesh>
              {/* Rotating equatorial sundial ring */}
              <mesh ref={spinRingARef} position={[0, 0.62, 0]}>
                <torusGeometry args={[0.25, 0.024, 8, 24]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={skin.metalTrimColor}
                  emissiveIntensity={0.55}
                  metalness={0.94}
                  roughness={0.16}
                />
              </mesh>
              {/* Floating golden pyramid capstone */}
              <mesh ref={floatCoreRef} position={[0, 0.88, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.22, 0.28, 4]} />
                <meshStandardMaterial
                  color="#fff3b0"
                  emissive="#ffbe2e"
                  emissiveIntensity={isFinished ? 1.55 : 0.85}
                  metalness={0.88}
                  roughness={0.16}
                />
              </mesh>
            </>
          )}

          {/* 8. AURORA PRISM (glacier) — Helical sweeping ice crystal blades + spinning snowflake star */}
          {pieceStyle === 'glacier' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.31, 0.09, 6]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.86}
                  roughness={0.18}
                />
              </mesh>
              <mesh position={[0, 0.44, 0]} castShadow>
                <coneGeometry args={[0.19, 0.72, 6]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive + 0.14}
                  roughness={0.08}
                  metalness={0.32}
                  flatShading
                />
              </mesh>
              {TRI_ANGLES.map((ang, idx) => (
                <mesh
                  key={`blade-${idx}`}
                  position={[Math.cos(ang) * 0.17, 0.34, Math.sin(ang) * 0.17]}
                  rotation={[Math.sin(ang) * 0.3, -ang, -Math.cos(ang) * 0.3]}
                  castShadow>
                  <coneGeometry args={[0.09, 0.54, 4]} />
                  <meshStandardMaterial
                    color={fCol.light}
                    emissive={fCol.emissive}
                    emissiveIntensity={headEmissive + 0.18}
                    roughness={0.08}
                    metalness={0.38}
                    flatShading
                  />
                </mesh>
              ))}
              <mesh ref={floatCoreRef} position={[0, 0.92, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.14 : 0.11, 0]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={fCol.light}
                  emissiveIntensity={isFinished ? 1.6 : 0.85}
                  roughness={0.08}
                  metalness={0.4}
                />
              </mesh>
            </>
          )}

          {/* 9. QUETZAL RELIC (totem) — Feathered sunburst serpent-mask monolith */}
          {pieceStyle === 'totem' && (
            <>
              <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.5, 0.1, 0.42]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={skin.metalness}
                  roughness={0.28}
                />
              </mesh>
              <mesh position={[0, 0.4, 0]} castShadow>
                <boxGeometry args={[0.28, 0.6, 0.26]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.28}
                  metalness={0.18}
                />
              </mesh>
              {/* Layered ceremonial feathered wings */}
              <mesh position={[-0.25, 0.44, 0]} rotation={[0, 0, 0.38]} castShadow>
                <boxGeometry args={[0.22, 0.32, 0.06]} />
                <meshStandardMaterial color={fCol.light} emissive={fCol.emissive} emissiveIntensity={headEmissive} />
              </mesh>
              <mesh position={[0.25, 0.44, 0]} rotation={[0, 0, -0.38]} castShadow>
                <boxGeometry args={[0.22, 0.32, 0.06]} />
                <meshStandardMaterial color={fCol.light} emissive={fCol.emissive} emissiveIntensity={headEmissive} />
              </mesh>
              {/* Glowing ceremonial relic eyes */}
              <mesh position={[-0.075, 0.54, 0.14]}>
                <octahedronGeometry args={[0.045, 0]} />
                <meshStandardMaterial color="#fff5b8" emissive="#ffcf40" emissiveIntensity={1.6} />
              </mesh>
              <mesh position={[0.075, 0.54, 0.14]}>
                <octahedronGeometry args={[0.045, 0]} />
                <meshStandardMaterial color="#fff5b8" emissive="#ffcf40" emissiveIntensity={1.6} />
              </mesh>
              {/* Rotating sunburst crown halo */}
              <mesh ref={spinRingARef} position={[0, 0.84, 0]}>
                <torusGeometry args={[0.22, 0.028, 6, 8]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={skin.metalTrimColor}
                  emissiveIntensity={isFinished ? 1.1 : 0.45}
                  metalness={0.9}
                  roughness={0.2}
                />
              </mesh>
            </>
          )}

          {/* 10. PATISSERIE SPIRE (cupcake) — Haute sculptural macaron spire + golden spun-sugar halo */}
          {pieceStyle === 'cupcake' && (
            <>
              <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.28, 0.21, 0.32, 12]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.72}
                  roughness={0.26}
                />
              </mesh>
              {/* Sculpted ribbed macaron tier 1 */}
              <mesh position={[0, 0.41, 0]} castShadow>
                <cylinderGeometry args={[0.28, 0.28, 0.16, 18]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[0, 0.52, 0]}>
                <cylinderGeometry args={[0.26, 0.26, 0.06, 18]} />
                <meshStandardMaterial color="#fff8f0" roughness={0.25} />
              </mesh>
              {/* Sculpted tier 2 */}
              <mesh position={[0, 0.65, 0]} castShadow>
                <sphereGeometry args={[0.21, 16, 14]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={headEmissive}
                  roughness={0.18}
                />
              </mesh>
              {/* Spinning golden spun-sugar caramel halo */}
              <mesh ref={spinRingARef} position={[0, 0.74, 0]}>
                <torusGeometry args={[0.27, 0.02, 8, 24]} />
                <meshStandardMaterial
                  color="#ffe499"
                  emissive="#ffbe40"
                  emissiveIntensity={0.5}
                  metalness={0.85}
                  roughness={0.18}
                />
              </mesh>
              {/* Floating faceted berry crystal topper */}
              <mesh ref={floatCoreRef} position={[0, 0.92, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.115 : 0.09, 0]} />
                <meshStandardMaterial
                  color="#ff2e63"
                  emissive="#ff2e63"
                  emissiveIntensity={isFinished ? 1.4 : 0.65}
                  roughness={0.1}
                  metalness={0.25}
                />
              </mesh>
            </>
          )}

          {/* 11. CHRONOS ORRERY (automaton) — Interlocking twin vertical + horizontal spinning brass gears */}
          {pieceStyle === 'automaton' && (
            <>
              <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.29, 0.32, 0.1, 10]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.9}
                  roughness={0.22}
                />
              </mesh>
              <mesh position={[0, 0.34, 0]} castShadow>
                <cylinderGeometry args={[0.17, 0.22, 0.48, 12]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  metalness={0.45}
                  roughness={0.24}
                />
              </mesh>
              {/* Horizontal & vertical interlocking clockwork rings */}
              <mesh ref={spinRingARef} position={[0, 0.46, 0]}>
                <torusGeometry args={[0.26, 0.032, 8, 12]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.94}
                  roughness={0.18}
                />
              </mesh>
              <mesh ref={spinRingBRef} position={[0, 0.72, 0]}>
                <torusGeometry args={[0.21, 0.026, 8, 12]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.9}
                  roughness={0.2}
                />
              </mesh>
              {/* Glowing horology crystal pendulum heart */}
              <mesh ref={floatCoreRef} position={[0, 0.88, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.125 : 0.1, 0]} />
                <meshStandardMaterial
                  color="#fff3c4"
                  emissive="#ffae33"
                  emissiveIntensity={isFinished ? 1.8 : 1.2}
                />
              </mesh>
            </>
          )}

          {/* 12. AETHER SLIPSTREAM (rocket) — Swept art-deco starship needle + glowing ion torus ring */}
          {pieceStyle === 'rocket' && (
            <>
              <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.3, 0.08, 16]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.88}
                  roughness={0.2}
                />
              </mesh>
              {/* Glowing ion drive ring */}
              <mesh ref={spinRingARef} position={[0, 0.22, 0]}>
                <torusGeometry args={[0.24, 0.024, 8, 22]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={skin.metalTrimLight}
                  emissiveIntensity={1.45}
                />
              </mesh>
              {/* Art-Deco swept needle fuselage */}
              <mesh position={[0, 0.49, 0]} castShadow>
                <cylinderGeometry args={[0.13, 0.2, 0.58, 14]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive + 0.1}
                  roughness={0.16}
                  metalness={0.36}
                />
              </mesh>
              {TRI_ANGLES.map((ang, idx) => (
                <mesh
                  key={`fin-${idx}`}
                  position={[Math.cos(ang) * 0.2, 0.26, Math.sin(ang) * 0.2]}
                  rotation={[0, -ang, 0]}
                  castShadow>
                  <boxGeometry args={[0.15, 0.3, 0.04]} />
                  <meshStandardMaterial
                    color={fCol.light}
                    emissive={fCol.emissive}
                    emissiveIntensity={headEmissive}
                    metalness={0.4}
                    roughness={0.2}
                  />
                </mesh>
              ))}
              <mesh position={[0, 0.9, 0]} castShadow>
                <coneGeometry args={[0.13, 0.3, 14]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={headEmissive + 0.15}
                  roughness={0.14}
                  metalness={0.4}
                />
              </mesh>
              <mesh ref={floatCoreRef} position={[0, 1.06, 0]}>
                <octahedronGeometry args={[isFinished ? 0.09 : 0.06, 0]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={skin.metalTrimLight}
                  emissiveIntensity={isFinished ? 1.9 : 1.0}
                />
              </mesh>
            </>
          )}

          {/* 13. LUNAR LANDER (lander) — 4-legged gold-foil descent pad + faceted ascent cabin + dish */}
          {pieceStyle === 'lander' && (
            <>
              {/* Landing pad ring base (0..0.07) */}
              <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.27, 0.31, 0.07, 8]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.86}
                  roughness={0.25}
                />
              </mesh>
              {/* 4 angled gold-foil landing struts */}
              {QUAD_ANGLES.map((ang, idx) => (
                <mesh
                  key={`leg-${idx}`}
                  position={[Math.cos(ang) * 0.21, 0.19, Math.sin(ang) * 0.21]}
                  rotation={[Math.sin(ang) * 0.38, -ang, -Math.cos(ang) * 0.38]}
                  castShadow>
                  <cylinderGeometry args={[0.025, 0.032, 0.32, 6]} />
                  <meshStandardMaterial
                    color="#f0c75e"
                    metalness={0.9}
                    roughness={0.22}
                  />
                </mesh>
              ))}
              {/* Octagonal gold-foil descent stage */}
              <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.23, 0.25, 0.22, 8]} />
                <meshStandardMaterial
                  color="#e5b84b"
                  metalness={0.85}
                  roughness={0.26}
                />
              </mesh>
              {/* Faction-colored faceted ascent crew cabin */}
              <mesh position={[0, 0.62, 0]} castShadow>
                <cylinderGeometry args={[0.17, 0.21, 0.34, 6]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive + 0.08}
                  roughness={0.22}
                  metalness={0.32}
                />
              </mesh>
              {/* Illuminated triangular viewport window */}
              <mesh position={[0, 0.65, 0.18]}>
                <boxGeometry args={[0.14, 0.09, 0.04]} />
                <meshStandardMaterial
                  color="#e0f2fe"
                  emissive="#7dd3fc"
                  emissiveIntensity={1.6}
                />
              </mesh>
              {/* Rotating top parabolic comm dish */}
              <mesh ref={spinRingARef} position={[0, 0.89, 0]}>
                <torusGeometry args={[0.13, 0.02, 8, 16]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.92}
                  roughness={0.18}
                />
              </mesh>
              <mesh ref={floatCoreRef} position={[0, 0.94, 0]}>
                <octahedronGeometry args={[isFinished ? 0.085 : 0.06, 0]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={fCol.light}
                  emissiveIntensity={isFinished ? 1.8 : 0.9}
                />
              </mesh>
            </>
          )}

          {/* 14. ORBITAL RELAY (satellite) — Sleek core bus + swept twin solar wings + spinning radar */}
          {pieceStyle === 'satellite' && (
            <>
              <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.25, 0.29, 0.08, 12]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.88}
                  roughness={0.22}
                />
              </mesh>
              {/* Orbital mast */}
              <mesh position={[0, 0.23, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.075, 0.32, 8]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.88}
                  roughness={0.2}
                />
              </mesh>
              {/* Hexagonal satellite core bus */}
              <mesh position={[0, 0.54, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.15, 0.34, 6]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive + 0.12}
                  metalness={0.45}
                  roughness={0.2}
                />
              </mesh>
              {/* Twin sweeping photovoltaic solar wing panels */}
              <mesh position={[-0.31, 0.54, 0]} rotation={[0.32, 0, 0]} castShadow>
                <boxGeometry args={[0.3, 0.18, 0.03]} />
                <meshStandardMaterial
                  color="#1d4ed8"
                  emissive="#38bdf8"
                  emissiveIntensity={0.65}
                  metalness={0.75}
                  roughness={0.18}
                />
              </mesh>
              <mesh position={[0.31, 0.54, 0]} rotation={[-0.32, 0, 0]} castShadow>
                <boxGeometry args={[0.3, 0.18, 0.03]} />
                <meshStandardMaterial
                  color="#1d4ed8"
                  emissive="#38bdf8"
                  emissiveIntensity={0.65}
                  metalness={0.75}
                  roughness={0.18}
                />
              </mesh>
              {/* Spinning sensor ring & telemetry beacon */}
              <mesh ref={spinRingARef} position={[0, 0.84, 0]}>
                <torusGeometry args={[0.17, 0.02, 8, 20]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={skin.lanternGlow}
                  emissiveIntensity={0.7}
                  metalness={0.92}
                />
              </mesh>
              <mesh ref={floatCoreRef} position={[0, 0.92, 0]}>
                <octahedronGeometry args={[isFinished ? 0.1 : 0.075, 0]} />
                <meshStandardMaterial
                  color="#e0f2fe"
                  emissive="#38bdf8"
                  emissiveIntensity={isFinished ? 1.9 : 1.1}
                />
              </mesh>
            </>
          )}

          {/* 15. MARS EXPLORER (rover) — 6-wheel desert chassis + camera mast + scanning laser eye */}
          {pieceStyle === 'rover' && (
            <>
              {/* Solid chassis skid plate + 4 corner treads resting strictly at Y = 0 */}
              <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.46, 0.08, 0.5]} />
                <meshStandardMaterial
                  color="#2c1c18"
                  metalness={0.65}
                  roughness={0.4}
                />
              </mesh>
              {[
                [-0.24, 0.11, -0.17],
                [0.24, 0.11, -0.17],
                [-0.24, 0.11, 0.17],
                [0.24, 0.11, 0.17],
              ].map(([wx, wy, wz], idx) => (
                <mesh
                  key={`whl-${idx}`}
                  position={[wx, wy, wz]}
                  rotation={[0, 0, Math.PI / 2]}
                  castShadow>
                  <cylinderGeometry args={[0.11, 0.11, 0.09, 10]} />
                  <meshStandardMaterial
                    color={skin.metalTrimColor}
                    metalness={0.78}
                    roughness={0.32}
                  />
                </mesh>
              ))}
              {/* Armored faction rover hull */}
              <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.38, 0.22, 0.44]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive}
                  roughness={0.26}
                  metalness={0.28}
                />
              </mesh>
              {/* Golden rear RTG solar deck */}
              <mesh position={[0, 0.41, 0.06]} castShadow>
                <boxGeometry args={[0.34, 0.05, 0.26]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.86}
                  roughness={0.22}
                />
              </mesh>
              {/* Tall camera mast neck */}
              <mesh position={[0, 0.62, -0.06]} castShadow>
                <cylinderGeometry args={[0.045, 0.06, 0.42, 8]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  metalness={0.85}
                  roughness={0.24}
                />
              </mesh>
              {/* Rover head + glowing laser optical eye */}
              <mesh position={[0, 0.85, -0.06]} castShadow>
                <boxGeometry args={[0.24, 0.14, 0.16]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={headEmissive}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[0, 0.85, -0.15]}>
                <sphereGeometry args={[0.055, 12, 12]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={isFinished ? '#ffe066' : '#38bdf8'}
                  emissiveIntensity={1.8}
                />
              </mesh>
            </>
          )}

          {/* 16. ANDROMEDA QUASAR (quasar) — Twin relativistic jets + glowing accretion disc + dark core */}
          {pieceStyle === 'quasar' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.25, 0.3, 0.09, 12]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.9}
                  roughness={0.2}
                />
              </mesh>
              {/* Lower relativistic energy jet cone */}
              <mesh position={[0, 0.28, 0]}>
                <coneGeometry args={[0.12, 0.42, 10]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={1.25}
                  roughness={0.14}
                />
              </mesh>
              {/* Dark singularity event-horizon core */}
              <mesh position={[0, 0.56, 0]} castShadow>
                <sphereGeometry args={[0.145, 18, 16]} />
                <meshStandardMaterial
                  color="#0a0614"
                  emissive={fCol.primary}
                  emissiveIntensity={0.45}
                  metalness={0.95}
                  roughness={0.08}
                />
              </mesh>
              {/* Twin luminous counter-spinning accretion rings */}
              <mesh ref={spinRingARef} position={[0, 0.56, 0]}>
                <torusGeometry args={[0.29, 0.03, 10, 28]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={skin.metalTrimColor}
                  emissiveIntensity={1.2}
                  metalness={0.75}
                />
              </mesh>
              <mesh ref={spinRingBRef} position={[0, 0.56, 0]}>
                <torusGeometry args={[0.22, 0.022, 8, 24]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={1.4}
                />
              </mesh>
              {/* Upper relativistic energy jet spire */}
              <mesh position={[0, 0.88, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.11, 0.4, 10]} />
                <meshStandardMaterial
                  color={skin.metalTrimLight}
                  emissive={isFinished ? '#ffe066' : fCol.emissive}
                  emissiveIntensity={1.45}
                  roughness={0.12}
                />
              </mesh>
            </>
          )}

          {/* 17. GALAXY PULSAR (spiral) — Swept spiral arms + glowing golden galactic core + orbiting moon */}
          {pieceStyle === 'spiral' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.25, 0.3, 0.09, 16]} />
                <meshStandardMaterial
                  color={skin.metalTrimColor}
                  metalness={0.9}
                  roughness={0.2}
                />
              </mesh>
              {/* Tapered cosmic pedestal column */}
              <mesh position={[0, 0.28, 0]} castShadow>
                <cylinderGeometry args={[0.09, 0.2, 0.38, 12]} />
                <meshStandardMaterial
                  color={fCol.primary}
                  emissive={fCol.emissive}
                  emissiveIntensity={bodyEmissive + 0.12}
                  roughness={0.2}
                  metalness={0.35}
                />
              </mesh>
              {/* Tilted triple-wing spiral galaxy disc */}
              <mesh ref={spinRingARef} position={[0, 0.62, 0]}>
                <torusGeometry args={[0.28, 0.032, 8, 24]} />
                <meshStandardMaterial
                  color={fCol.light}
                  emissive={fCol.emissive}
                  emissiveIntensity={1.25}
                  metalness={0.5}
                />
              </mesh>
              <mesh ref={spinRingBRef} position={[0, 0.62, 0]}>
                <torusGeometry args={[0.19, 0.024, 8, 20]} />
                <meshStandardMaterial
                  color="#fef08a"
                  emissive="#facc15"
                  emissiveIntensity={1.3}
                  metalness={0.75}
                />
              </mesh>
              {/* Radiant golden starcore heart */}
              <mesh ref={floatCoreRef} position={[0, 0.88, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.145 : 0.115, 0]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#fde047"
                  emissiveIntensity={isFinished ? 2.0 : 1.35}
                  roughness={0.1}
                />
              </mesh>
            </>
          )}

          {/* 18. WARP CONDUIT (portal) — Twin phase-gate pillars cradling a spinning wormhole ring */}
          {pieceStyle === 'portal' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.31, 0.09, 8]} />
                <meshStandardMaterial color={skin.metalTrimColor} metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh position={[-0.19, 0.42, 0]} castShadow>
                <boxGeometry args={[0.08, 0.68, 0.11]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive + 0.1} metalness={0.4} roughness={0.2} />
              </mesh>
              <mesh position={[0.19, 0.42, 0]} castShadow>
                <boxGeometry args={[0.08, 0.68, 0.11]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive + 0.1} metalness={0.4} roughness={0.2} />
              </mesh>
              <mesh ref={spinRingARef} position={[0, 0.56, 0]}>
                <torusGeometry args={[0.24, 0.028, 10, 24]} />
                <meshStandardMaterial color={skin.metalTrimColor} emissive={skin.metalTrimColor} emissiveIntensity={1.45} />
              </mesh>
              <mesh ref={spinRingBRef} position={[0, 0.56, 0]}>
                <torusGeometry args={[0.15, 0.02, 8, 20]} />
                <meshStandardMaterial color={skin.metalTrimLight} emissive={skin.metalTrimLight} emissiveIntensity={1.55} />
              </mesh>
              <mesh ref={floatCoreRef} position={[0, 0.9, 0]}>
                <octahedronGeometry args={[isFinished ? 0.12 : 0.09, 0]} />
                <meshStandardMaterial color="#ffffff" emissive={skin.metalTrimColor} emissiveIntensity={1.8} />
              </mesh>
            </>
          )}

          {/* 19. VOLT TURBINE (voltbolt) — Aerodynamic swept lightning pylon with twin plasma arcs */}
          {pieceStyle === 'voltbolt' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.31, 0.09, 6]} />
                <meshStandardMaterial color={skin.metalTrimColor} metalness={0.92} roughness={0.18} />
              </mesh>
              <mesh position={[0, 0.29, 0]} rotation={[0.14, 0, 0]} castShadow>
                <coneGeometry args={[0.2, 0.44, 4]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive + 0.18} roughness={0.18} metalness={0.35} />
              </mesh>
              {/* Swept twin kinetic speed fins */}
              <mesh position={[-0.21, 0.48, 0.05]} rotation={[0.25, 0, 0.48]} castShadow>
                <boxGeometry args={[0.28, 0.07, 0.04]} />
                <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.5} />
              </mesh>
              <mesh position={[0.21, 0.48, 0.05]} rotation={[0.25, 0, -0.48]} castShadow>
                <boxGeometry args={[0.28, 0.07, 0.04]} />
                <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.5} />
              </mesh>
              <mesh ref={spinRingARef} position={[0, 0.62, 0]}>
                <torusGeometry args={[0.25, 0.022, 8, 22]} />
                <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1.6} />
              </mesh>
              <mesh ref={floatCoreRef} position={[0, 0.89, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.14 : 0.11, 0]} />
                <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.9} />
              </mesh>
            </>
          )}

          {/* 20. AERO POINTER (cursor) — Glossy early-2000s beveled geometric pointer prism */}
          {pieceStyle === 'cursor' && (
            <>
              <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.27, 0.31, 0.1, 20]} />
                <meshStandardMaterial color={skin.metalTrimColor} metalness={0.55} roughness={0.14} />
              </mesh>
              {/* Glossy beveled orb body */}
              <mesh position={[0, 0.34, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.24, 0.48, 16]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive} roughness={0.12} metalness={0.2} />
              </mesh>
              {/* Crisp glossy floating directional arrow head */}
              <mesh position={[0, 0.74, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.24, 0.38, 4]} />
                <meshStandardMaterial color="#ffffff" emissive={fCol.light} emissiveIntensity={0.35} roughness={0.1} metalness={0.25} />
              </mesh>
              <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.19, 0.028, 10, 20]} />
                <meshStandardMaterial color={skin.metalTrimLight} metalness={0.6} roughness={0.14} />
              </mesh>
            </>
          )}

          {/* 21. FROSTED WIDGET (glassorb) — Sleek translucent glass cube + hovering cyan halo */}
          {pieceStyle === 'glassorb' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.5, 0.09, 0.5]} />
                <meshStandardMaterial color={skin.metalTrimColor} metalness={0.85} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.36, 0]} castShadow>
                <boxGeometry args={[0.34, 0.52, 0.34]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive + 0.08} roughness={0.12} metalness={0.35} />
              </mesh>
              <mesh ref={spinRingARef} position={[0, 0.68, 0]}>
                <torusGeometry args={[0.24, 0.022, 8, 24]} />
                <meshStandardMaterial color={skin.metalTrimLight} emissive={skin.metalTrimColor} emissiveIntensity={0.95} />
              </mesh>
              <mesh ref={floatCoreRef} position={[0, 0.88, 0]} castShadow>
                <boxGeometry args={[0.19, 0.19, 0.19]} />
                <meshStandardMaterial color={fCol.light} emissive={skin.metalTrimColor} emissiveIntensity={0.85} roughness={0.12} metalness={0.45} />
              </mesh>
            </>
          )}

          {/* 22. MINIMALIST KEY (monolith) — Matte Scandinavian sculpted keycap pillar */}
          {pieceStyle === 'monolith' && (
            <>
              <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.52, 0.1, 0.52]} />
                <meshStandardMaterial color="#18181b" roughness={0.6} metalness={0.15} />
              </mesh>
              <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.42, 0.48, 0.42]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive} roughness={0.48} metalness={0.08} />
              </mesh>
              <mesh position={[0, 0.64, 0]} castShadow>
                <boxGeometry args={[0.34, 0.12, 0.34]} />
                <meshStandardMaterial color="#fafafa" roughness={0.42} />
              </mesh>
              <mesh position={[0, 0.74, 0]}>
                <boxGeometry args={[0.16, 0.08, 0.16]} />
                <meshStandardMaterial color={skin.metalTrimColor} emissive={skin.metalTrimColor} emissiveIntensity={isFinished ? 1.2 : 0.4} roughness={0.3} />
              </mesh>
            </>
          )}

          {/* 23. ALUMINA MONOLITH (quartz) — Satin brushed-titanium pill spire with glowing pearl halo */}
          {pieceStyle === 'quartz' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.3, 0.09, 24]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.16} />
              </mesh>
              <mesh position={[0, 0.38, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.21, 0.58, 24]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive} roughness={0.16} metalness={0.48} />
              </mesh>
              <mesh position={[0, 0.67, 0]} castShadow>
                <sphereGeometry args={[0.16, 20, 16]} />
                <meshStandardMaterial color={fCol.light} emissive={fCol.emissive} emissiveIntensity={headEmissive} roughness={0.12} metalness={0.52} />
              </mesh>
              <mesh ref={spinRingARef} position={[0, 0.66, 0]}>
                <torusGeometry args={[0.23, 0.018, 8, 28]} />
                <meshStandardMaterial color="#ffffff" emissive={skin.lanternGlow} emissiveIntensity={0.85} metalness={0.92} roughness={0.12} />
              </mesh>
            </>
          )}

          {/* 24. EMBER TITAN (magma) — Jagged obsidian volcanic crag with glowing molten core */}
          {pieceStyle === 'magma' && (
            <>
              <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.28, 0.33, 0.11, 7]} />
                <meshStandardMaterial color="#1f1412" roughness={0.6} metalness={0.3} />
              </mesh>
              <mesh position={[0, 0.36, 0]} castShadow>
                <coneGeometry args={[0.27, 0.54, 7]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive + 0.14} roughness={0.4} flatShading />
              </mesh>
              <mesh position={[0, 0.58, 0]}>
                <dodecahedronGeometry args={[0.16, 0]} />
                <meshStandardMaterial color="#fde047" emissive="#f97316" emissiveIntensity={1.65} flatShading />
              </mesh>
              <mesh ref={floatCoreRef} position={[0, 0.9, 0]} castShadow>
                <octahedronGeometry args={[isFinished ? 0.14 : 0.11, 0]} />
                <meshStandardMaterial color="#fffbeb" emissive="#ef4444" emissiveIntensity={1.85} />
              </mesh>
            </>
          )}

          {/* 25. CORAL TRIDENT (trident) — Sculpted sea-crest trident cradling a luminous abyssal pearl */}
          {pieceStyle === 'trident' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.31, 0.09, 12]} />
                <meshStandardMaterial color={skin.metalTrimColor} metalness={0.86} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.3, 0]} castShadow>
                <cylinderGeometry args={[0.1, 0.18, 0.42, 12]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive} roughness={0.2} metalness={0.25} />
              </mesh>
              {/* Crossbar & 3 sculpted trident prongs */}
              <mesh position={[0, 0.53, 0]} castShadow>
                <boxGeometry args={[0.42, 0.07, 0.09]} />
                <meshStandardMaterial color={skin.metalTrimLight} metalness={0.88} roughness={0.2} />
              </mesh>
              <mesh position={[-0.18, 0.72, 0]} castShadow>
                <coneGeometry args={[0.05, 0.34, 6]} />
                <meshStandardMaterial color={fCol.light} emissive={fCol.emissive} emissiveIntensity={headEmissive} metalness={0.45} />
              </mesh>
              <mesh position={[0.18, 0.72, 0]} castShadow>
                <coneGeometry args={[0.05, 0.34, 6]} />
                <meshStandardMaterial color={fCol.light} emissive={fCol.emissive} emissiveIntensity={headEmissive} metalness={0.45} />
              </mesh>
              <mesh position={[0, 0.8, 0]} castShadow>
                <coneGeometry args={[0.06, 0.46, 6]} />
                <meshStandardMaterial color={skin.metalTrimLight} emissive={skin.metalTrimColor} emissiveIntensity={0.6} metalness={0.85} />
              </mesh>
              <mesh position={[0, 0.66, 0]}>
                <sphereGeometry args={[0.09, 14, 14]} />
                <meshStandardMaterial color="#ffffff" emissive="#67e8f9" emissiveIntensity={1.65} />
              </mesh>
            </>
          )}

          {/* 26. MAPLE LANTERN (lantern) — Warm autumn acorn-cupped woodland spirit lantern */}
          {pieceStyle === 'lantern' && (
            <>
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.25, 0.3, 0.09, 12]} />
                <meshStandardMaterial color={skin.metalTrimColor} metalness={0.8} roughness={0.26} />
              </mesh>
              <mesh position={[0, 0.25, 0]} castShadow>
                <cylinderGeometry args={[0.18, 0.14, 0.32, 10]} />
                <meshStandardMaterial color={fCol.primary} emissive={fCol.emissive} emissiveIntensity={bodyEmissive} roughness={0.32} />
              </mesh>
              <mesh position={[0, 0.54, 0]}>
                <octahedronGeometry args={[0.18, 0]} />
                <meshStandardMaterial color="#fffbeb" emissive="#fbbf24" emissiveIntensity={1.65} roughness={0.18} />
              </mesh>
              {/* Sculpted autumn canopy cap */}
              <mesh position={[0, 0.77, 0]} castShadow>
                <coneGeometry args={[0.29, 0.22, 8]} />
                <meshStandardMaterial color={fCol.light} emissive={fCol.emissive} emissiveIntensity={headEmissive} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.92, 0]} castShadow>
                <cylinderGeometry args={[0.02, 0.035, 0.12, 8]} />
                <meshStandardMaterial color={skin.metalTrimColor} metalness={0.8} />
              </mesh>
            </>
          )}
        </group>
      </group>
    );
  },
);
