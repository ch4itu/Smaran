import * as THREE from 'three';

/**
 * Module-scoped cached sculpted 3D mech geometries (crisp beveled military-industrial
 * ExtrudeGeometry + smooth rotational LatheGeometry for turbines, pistons & Tesla coils).
 * Engineered for bold, broad-shouldered, heroic armored war-machine proportions at locked 60 FPS!
 */

function makeBeveledShape(
  pts: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.08,
  bevelSize = 0.07,
  bevelSegments = 2,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 6,
  });
  geom.center();
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

/** Builds a smooth rotational surface of revolution directly into a BufferGeometry. */
function makeLathe(
  profile: Array<[number, number]>,
  segments = 16,
): THREE.BufferGeometry {
  const rings = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings; r++) {
    const rad = Math.max(0.002, profile[r][0]);
    const y = profile[r][1];
    const v = rings > 1 ? r / (rings - 1) : 0;
    for (let s = 0; s <= segments; s++) {
      const u = s / segments;
      const theta = u * Math.PI * 2;
      positions.push(Math.sin(theta) * rad, y, Math.cos(theta) * rad);
      uvs.push(u, v);
    }
  }

  const stride = segments + 1;
  for (let r = 0; r < rings - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * stride + s;
      const b = (r + 1) * stride + s;
      const c = (r + 1) * stride + (s + 1);
      const d = r * stride + (s + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export interface SculptedMechGeomKit {
  torsoCore: THREE.BufferGeometry;
  chestProw: THREE.BufferGeometry;
  helmetCowl: THREE.BufferGeometry;
  pauldronCowl: THREE.BufferGeometry;
  pelvisSkirt: THREE.BufferGeometry;
  thighArmor: THREE.BufferGeometry;
  shinGreave: THREE.BufferGeometry;
  talonFoot: THREE.BufferGeometry;
  aeroWing: THREE.BufferGeometry;
  jetNacelle: THREE.BufferGeometry;
  thrusterBell: THREE.BufferGeometry;
  bucklerShield: THREE.BufferGeometry;
  fuelCylinder: THREE.BufferGeometry;
  teslaCoilBody: THREE.BufferGeometry;
  weaponPod: THREE.BufferGeometry;
}

let _cachedKit: SculptedMechGeomKit | null = null;

export function getSculptedMechKit(): SculptedMechGeomKit {
  if (_cachedKit) return _cachedKit;

  // 1. Broad Heroic V-Taper Armored Chest Fuselage (Wide upper chest, sturdy core, beveled facets)
  const torsoCore = makeBeveledShape(
    [
      [-0.68, -0.4],
      [0.68, -0.4],
      [0.94, 0.16],
      [0.82, 0.52],
      [-0.82, 0.52],
      [-0.94, 0.16],
    ],
    1.44,
    0.1,
    0.09,
    2,
  );

  // 2. Heavy Angular Sloped Breastplate Armor Prow (rugged military tank-glacis look)
  const chestProw = makeBeveledShape(
    [
      [-0.58, -0.3],
      [0.58, -0.3],
      [0.74, 0.08],
      [0.56, 0.32],
      [-0.56, 0.32],
      [-0.74, 0.08],
    ],
    0.62,
    0.08,
    0.07,
    2,
  );

  // 3. Aggressive Armored Combat Mech Helmet (angular brow ridge, heavy cheek guards & jaw)
  const helmetCowl = makeBeveledShape(
    [
      [-0.36, -0.26],
      [0.36, -0.26],
      [0.48, 0.04],
      [0.42, 0.28],
      [0.18, 0.38],
      [-0.18, 0.38],
      [-0.42, 0.28],
      [-0.48, 0.04],
    ],
    0.76,
    0.07,
    0.06,
    2,
  );

  // 4. Massive Angular Chamfered War-Pauldron (broad raised shoulder collar + heavy armored ridge!)
  const pauldronCowl = makeBeveledShape(
    [
      [-0.46, -0.32],
      [0.44, -0.26],
      [0.54, 0.16],
      [0.24, 0.44],
      [-0.3, 0.44],
      [-0.52, 0.1],
    ],
    1.26,
    0.09,
    0.08,
    2,
  );

  // 5. Sturdy Heavy Armored Pelvis Belt & Codpiece Block (ZERO narrow hourglass waist!)
  const pelvisSkirt = makeBeveledShape(
    [
      [-0.56, -0.24],
      [0.56, -0.24],
      [0.72, 0.08],
      [0.64, 0.28],
      [-0.64, 0.28],
      [-0.72, 0.08],
    ],
    0.96,
    0.07,
    0.06,
    2,
  );

  // 6. Thick Heavy Muscular Thigh Armor Block (beveled combat leg armor)
  const thighArmor = makeBeveledShape(
    [
      [-0.25, -0.4],
      [0.25, -0.4],
      [0.31, 0.04],
      [0.28, 0.42],
      [-0.28, 0.42],
      [-0.31, 0.04],
    ],
    0.46,
    0.06,
    0.05,
    2,
  );

  // 7. Heavy Flared Battle-Boot Shin Greave with Sharp Armored Knee-Ram Spike
  const shinGreave = makeBeveledShape(
    [
      [-0.28, -0.42],
      [0.28, -0.42],
      [0.25, 0.18],
      [0.28, 0.44],
      [0, 0.56],
      [-0.28, 0.44],
      [-0.25, 0.18],
    ],
    0.46,
    0.06,
    0.05,
    2,
  );

  // 8. Heavy Wide-Stance Armored Mech Stomp Boot
  const talonFoot = makeBeveledShape(
    [
      [-0.34, -0.11],
      [0.34, -0.11],
      [0.38, 0.04],
      [0.24, 0.14],
      [-0.24, 0.14],
      [-0.38, 0.04],
    ],
    1.04,
    0.05,
    0.04,
    2,
  );

  // 9. Sharp Angular Stealth-Fighter Delta Airfoil Wing (F-22 aggressive straight facets)
  const aeroWing = makeBeveledShape(
    [
      [0.0, -0.58],
      [1.46, -0.06],
      [1.46, 0.28],
      [0.72, 0.52],
      [0.0, 0.42],
    ],
    0.12,
    0.035,
    0.035,
    2,
  );

  // 10. Heavy Military Jet Turbine Nacelle
  const jetNacelle = makeLathe(
    [
      [0.16, -0.72],
      [0.28, -0.56],
      [0.34, -0.18],
      [0.33, 0.3],
      [0.28, 0.6],
      [0.2, 0.72],
      [0.14, 0.72],
    ],
    14,
  );

  // 11. Heavy Flared Afterburner Thruster Nozzle Bell
  const thrusterBell = makeLathe(
    [
      [0.3, -0.26],
      [0.25, -0.08],
      [0.18, 0.18],
      [0.21, 0.26],
    ],
    12,
  );

  // 12. Heavy Angular Tactical Riot / Siege Ram Shield (sharp armored hexagon, NOT curved!)
  const bucklerShield = makeBeveledShape(
    [
      [-0.34, -0.64],
      [0.34, -0.64],
      [0.52, -0.16],
      [0.48, 0.44],
      [0.22, 0.64],
      [-0.22, 0.64],
      [-0.48, 0.44],
      [-0.52, -0.16],
    ],
    0.16,
    0.05,
    0.045,
    2,
  );

  // 13. Heavy Industrial Pressurized Fuel Drum
  const fuelCylinder = makeLathe(
    [
      [0.01, -0.72],
      [0.25, -0.64],
      [0.33, -0.5],
      [0.33, 0.5],
      [0.25, 0.64],
      [0.01, 0.72],
    ],
    14,
  );

  // 14. Heavy Ribbed High-Voltage Tesla Coil Emitter Barrel
  const teslaCoilBody = makeLathe(
    [
      [0.16, -0.86],
      [0.24, -0.76],
      [0.16, -0.64],
      [0.28, -0.52],
      [0.17, -0.38],
      [0.3, -0.24],
      [0.18, -0.1],
      [0.32, 0.06],
      [0.2, 0.24],
      [0.28, 0.5],
      [0.24, 0.8],
      [0.1, 0.86],
    ],
    14,
  );

  // 15. Heavy Angular Armored Weapon Forearm Pod
  const weaponPod = makeBeveledShape(
    [
      [-0.28, -0.26],
      [0.28, -0.26],
      [0.34, 0.06],
      [0.24, 0.28],
      [-0.24, 0.28],
      [-0.34, 0.06],
    ],
    1.12,
    0.06,
    0.05,
    2,
  );

  _cachedKit = {
    torsoCore,
    chestProw,
    helmetCowl,
    pauldronCowl,
    pelvisSkirt,
    thighArmor,
    shinGreave,
    talonFoot,
    aeroWing,
    jetNacelle,
    thrusterBell,
    bucklerShield,
    fuelCylinder,
    teslaCoilBody,
    weaponPod,
  };
  return _cachedKit;
}
