// The six chassis: their paint and their traits.
// Paint: each chassis keeps its own colours on every team. The team colour goes on the shoulders,
// the stripes and the lights, so a mech always reads as "Titan, red team".
// Traits: plain multipliers on the game's own numbers. 1 = same as today's mech.
//   armor  - max armor
//   walk   - walker speed
//   hover  - hover speed
//   cool   - how fast the primary weapon cools down
//   energy - how fast special energy refills
//   nitro  - how fast nitro refills

export type ChassisId = 'vanguard' | 'titan' | 'spectre' | 'raptor' | 'inferno' | 'aegis';

export interface Chassis {
  id: ChassisId;
  name: string;
  role: string;
  line: string; // one plain line for the hangar
  armor: string; // main plates
  trim: string; // secondary plates
  metal: string; // joints, feet, waist
  visor: string;
  scale: number;
  traits: {armor: number; walk: number; hover: number; cool: number; energy: number; nitro: number};
}

export const CHASSIS_ORDER: ChassisId[] = ['vanguard', 'titan', 'spectre', 'raptor', 'inferno', 'aegis'];

export const CHASSIS: Record<ChassisId, Chassis> = {
  vanguard: {
    id: 'vanguard',
    name: 'Vanguard',
    role: 'All-rounder',
    line: 'No weak spot, no big strength. The mech you start with.',
    armor: '#858b8d',
    trim: '#53585b',
    metal: '#3a3f42',
    visor: '#e8b34a',
    scale: 1.6,
    traits: {armor: 1, walk: 1, hover: 1, cool: 1, energy: 1, nitro: 1},
  },
  titan: {
    id: 'titan',
    name: 'Titan',
    role: 'Heavy',
    line: 'Takes a beating. Slow on its feet.',
    armor: '#b39a6c',
    trim: '#5c5040',
    metal: '#3f3a33',
    visor: '#e8b34a',
    scale: 1.78,
    traits: {armor: 1.3, walk: 0.86, hover: 0.9, cool: 1, energy: 1, nitro: 0.9},
  },
  spectre: {
    id: 'spectre',
    name: 'Spectre',
    role: 'Runner',
    line: 'Fastest legs and quick nitro. Thin armor.',
    armor: '#4d545b',
    trim: '#2e3338',
    metal: '#24282c',
    visor: '#d9d3c4',
    scale: 1.54,
    traits: {armor: 0.85, walk: 1.2, hover: 1.12, cool: 1, energy: 1, nitro: 1.35},
  },
  raptor: {
    id: 'raptor',
    name: 'Raptor',
    role: 'Flyer',
    line: 'Best in hover mode. Specials come back faster.',
    armor: '#d2cfc4',
    trim: '#3a3e42',
    metal: '#2c3034',
    visor: '#e8b34a',
    scale: 1.62,
    traits: {armor: 0.92, walk: 1, hover: 1.18, cool: 1, energy: 1.3, nitro: 1},
  },
  inferno: {
    id: 'inferno',
    name: 'Inferno',
    role: 'Gunner',
    line: 'Primary weapon cools much faster, so it fires longer.',
    armor: '#8c5038',
    trim: '#4a423d',
    metal: '#35302c',
    visor: '#ebd070',
    scale: 1.68,
    traits: {armor: 1.08, walk: 0.96, hover: 1, cool: 1.45, energy: 1, nitro: 1},
  },
  aegis: {
    id: 'aegis',
    name: 'Aegis',
    role: 'Guardian',
    line: 'Heavy plates and a faster special. A bit slower.',
    armor: '#6b7250',
    trim: '#40452f',
    metal: '#2f3326',
    visor: '#e8b34a',
    scale: 1.7,
    traits: {armor: 1.2, walk: 0.94, hover: 0.96, cool: 1, energy: 1.15, nitro: 1},
  },
};

// Team colours: shoulders, stripes, beacons, thruster glow. Kept a step below full saturation.
export const TEAM: Record<string, {paint: string; glow: string; beacon: string}> = {
  blue: {paint: '#335a7d', glow: '#58b4e8', beacon: '#e0a040'},
  red: {paint: '#8e2b28', glow: '#ee5545', beacon: '#f08a3a'},
  amber: {paint: '#9a6a1c', glow: '#f0b040', beacon: '#f6d36a'},
  violet: {paint: '#5b3a85', glow: '#b07ee8', beacon: '#e08ae8'},
  wingman: {paint: '#2c6b5a', glow: '#4fd0a4', beacon: '#7fd8e8'},
};
