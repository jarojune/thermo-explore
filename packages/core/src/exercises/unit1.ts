/** Unit 1 exercises. Answers go through the equation registry. */

import { defineExercise } from './define';
import {
  equipartition2d,
  idealGasLaw,
  kineticPressure2dX,
  meanSpeed2d,
  mostProbableSpeed2d,
  pressureForce2d,
  rmsSpeed2d,
} from '@simengr/equations';
import { elasticCollision1d } from '@simengr/equations/models/collision';
import { m_u } from '@simengr/kernel/constants';

const NEON_U = 20.18;
const HELIUM_U = 4.0026;

// --- 1.2 Particles in a box ---------------------------------------------------------------

export const heliumHitsArgon = defineExercise({
  id: 'helium-hits-argon',
  title: 'A light atom hits a heavy one',
  equations: ['momentum', 'kinetic-energy'],
  params: {
    u: { quantity: 'v', range: [800, 2000], unit: 'm/s' },
  },
  prompt: (show) =>
    `A helium atom (4.0 u) moving at ${show('u')} hits a resting argon atom (40.0 u) head-on, ` +
    'elastically. How fast is the helium atom moving afterwards?',
  answer: {
    quantity: 'v',
    unit: 'm/s',
    compute: ({ u }) => Math.abs(elasticCollision1d(4 * m_u.value, u!, 40 * m_u.value, 0)[0]),
  },
  tolerance: 0.01,
  hints: [
    'Both momentum and kinetic energy are conserved. Two equations, two unknown final velocities.',
    'For a moving mass m₁ hitting a resting m₂: v₁ = (m₁ − m₂)/(m₁ + m₂) · u.',
  ],
  solution: (show, answer) => [
    'Conservation of momentum and of kinetic energy give v₁ = (m₁ − m₂)/(m₁ + m₂) · u₁.',
    `v₁ = (4 − 40)/(4 + 40) × ${show('u')}: negative, so the helium bounces back.`,
    `Its speed is ${answer}; the argon takes the rest of the energy.`,
  ],
});

export const wallHitRate = defineExercise({
  id: 'wall-hit-rate',
  title: 'How often does a particle hit the wall?',
  equations: [],
  params: {
    vx: { quantity: 'v', range: [100, 600], unit: 'm/s' },
    L: { quantity: 'L', range: [10, 50], unit: 'nm' },
  },
  prompt: (show) =>
    `A particle in a box of side ${show('L')} moves with x-velocity ${show('vx')} and bounces ` +
    'elastically. How much time passes between its hits on the right-hand wall?',
  answer: {
    quantity: 't',
    unit: 'ps',
    compute: ({ vx, L }) => (2 * L!) / vx!,
  },
  tolerance: 0.01,
  hints: [
    'Between two hits on the same wall it crosses the box and comes back.',
    'Elastic bounces keep |v_x| the same; collisions with other walls do not change v_x at all.',
  ],
  solution: (show, answer) => [
    `Round trip: 2L = 2 × ${show('L')}.`,
    `Time = 2L / |v_x| = ${answer}. So each particle hits that wall |v_x|/2L times a second.`,
  ],
});

// --- 1.3 Pressure from collisions -------------------------------------------------------

export const pressureFromVx = defineExercise({
  id: 'pressure-from-vx',
  title: 'Pressure from molecular motion (2D)',
  equations: ['kinetic-pressure-2d-x'],
  params: {
    N: { quantity: 'N', range: [100, 500], unit: '1' },
    vx: { quantity: 'v', range: [150, 400], unit: 'm/s' },
    L: { quantity: 'L', range: [20, 30], unit: 'nm', decimals: 1 },
  },
  prompt: (show) =>
    `${show('N')} argon atoms (39.95 u) move in a square 2D box of side ${show('L')}. Their ` +
    `root-mean-square x-velocity is ${show('vx')}. What is the 2D pressure (force per unit length of wall)?`,
  answer: {
    quantity: 'P2',
    unit: 'mN/m',
    compute: ({ N, vx, L }) =>
      kineticPressure2dX.solveFor('P', {
        N: N!,
        m: 39.948 * m_u.value,
        vx2: vx! * vx!,
        A: L! * L!,
      }),
  },
  tolerance: 0.01,
  hints: [
    'P A = N m ⟨v_x²⟩, and ⟨v_x²⟩ is the square of the rms x-velocity.',
    'Mass in kg: 39.95 u × 1.6605 × 10⁻²⁷ kg/u. Area A = L².',
  ],
  solution: (show, answer) => [
    `A = L² with L = ${show('L')}; ⟨v_x²⟩ = (${show('vx')})².`,
    `P = N m ⟨v_x²⟩ / A = ${answer}.`,
  ],
});

export const forceOnWall = defineExercise({
  id: 'force-on-wall',
  title: 'Force on one wall',
  equations: ['pressure-force-2d'],
  params: {
    P: { quantity: 'P2', range: [0.5, 5], unit: 'mN/m', decimals: 2 },
    L: { quantity: 'L', range: [20, 80], unit: 'nm' },
  },
  prompt: (show) =>
    `A 2D gas has pressure ${show('P')} in a box with walls ${show('L')} long. What force does ` +
    'it exert on one wall?',
  answer: {
    quantity: 'F',
    unit: 'pN',
    compute: ({ P, L }) => pressureForce2d.solveFor('F', { P: P!, L: L! }),
  },
  tolerance: 0.01,
  hints: ['In 2D, pressure is force per unit length: F = P L.', 'mN/m × nm = 10⁻¹² N = 1 pN.'],
  solution: (show, answer) => [`F = P L = ${show('P')} × ${show('L')} = ${answer}.`],
});

// --- 1.4 Temperature as kinetic energy --------------------------------------------------

export const meanKineticEnergy2d = defineExercise({
  id: 'mean-kinetic-energy-2d',
  title: 'Average energy of a particle',
  equations: ['equipartition-translational-2d'],
  params: {
    T: { quantity: 'T', range: [100, 1000], unit: 'K' },
  },
  prompt: (show) =>
    `A 2D gas is at ${show('T')}. What is the average kinetic energy of one particle, in meV?`,
  answer: {
    quantity: 'Ek',
    unit: 'meV',
    compute: ({ T }) => equipartition2d.solveFor('Ek', { T: T! }),
  },
  tolerance: 0.01,
  hints: [
    'In 2D each particle has two directions of motion, each holding ½ k_B T on average.',
    'k_B = 1.380649 × 10⁻²³ J/K, and 1 meV = 1.602 × 10⁻²² J.',
  ],
  solution: (show, answer) => [
    `⟨E_k⟩ = k_B T = 1.380649 × 10⁻²³ J/K × ${show('T')}.`,
    `In meV: ${answer}. (At room temperature this is about 26 meV, a number worth remembering.)`,
  ],
});

export const temperatureFromSpeed = defineExercise({
  id: 'temperature-from-speed',
  title: 'Reading a thermometer made of speeds',
  equations: ['rms-speed-2d'],
  params: {
    v: { quantity: 'v', range: [200, 600], unit: 'm/s' },
  },
  prompt: (show) =>
    `In a 2D simulation of argon (39.95 u), the root-mean-square speed is ${show('v')}. What is the temperature?`,
  answer: {
    quantity: 'T',
    unit: 'K',
    compute: ({ v }) => rmsSpeed2d.solveFor('T', { v: v!, m: 39.948 * m_u.value }),
  },
  tolerance: 0.01,
  hints: ['2D: ⟨E_k⟩ = k_B T, and ⟨E_k⟩ = ½ m ⟨v²⟩ = ½ m v_rms².', 'So T = m v_rms² / (2 k_B).'],
  solution: (show, answer) => [
    'Set ½ m v_rms² = k_B T.',
    `T = m v_rms² / (2 k_B) with v_rms = ${show('v')}: ${answer}.`,
  ],
});

// --- 1.5 Maxwell–Boltzmann --------------------------------------------------------------

export const mostProbableHelium = defineExercise({
  id: 'most-probable-helium',
  title: 'The commonest speed of helium',
  equations: ['most-probable-speed-2d'],
  params: {
    T: { quantity: 'T', range: [50, 600], unit: 'K' },
  },
  prompt: (show) =>
    `What is the most probable speed of helium atoms (4.003 u) in a 2D gas at ${show('T')}?`,
  answer: {
    quantity: 'v',
    unit: 'm/s',
    compute: ({ T }) => mostProbableSpeed2d.solveFor('v', { T: T!, m: HELIUM_U * m_u.value }),
  },
  tolerance: 0.01,
  hints: [
    'In 2D the speed distribution peaks at v_mp = √(k_B T / m).',
    'Mass in kg: 4.003 u × 1.6605 × 10⁻²⁷ kg/u.',
  ],
  solution: (show, answer) => [`v_mp = √(k_B T / m) at T = ${show('T')}: ${answer}.`],
});

export const neonMatchesHelium = defineExercise({
  id: 'neon-matches-helium',
  title: 'Same speed, different gas',
  equations: ['mean-speed-2d'],
  params: {
    T: { quantity: 'T', range: [100, 300], unit: 'K' },
  },
  prompt: (show) =>
    `Helium (4.003 u) at ${show('T')} has a certain mean speed. To what temperature must neon ` +
    '(20.18 u) be heated for its atoms to have the same mean speed?',
  answer: {
    quantity: 'T',
    unit: 'K',
    compute: ({ T }) => {
      const v = meanSpeed2d.solveFor('v', { T: T!, m: HELIUM_U * m_u.value });
      return meanSpeed2d.solveFor('T', { v, m: NEON_U * m_u.value });
    },
  },
  tolerance: 0.01,
  hints: [
    '⟨v⟩ = √(π k_B T / 2m) depends on T/m only.',
    'Same speed means the same T/m: T_Ne = T_He × m_Ne / m_He.',
  ],
  solution: (show, answer) => [
    'Equal mean speeds need equal T/m.',
    `T_Ne = ${show('T')} × 20.18 / 4.003 = ${answer}: five times hotter for an atom five times heavier.`,
  ],
});

export const heatedCylinder = defineExercise({
  id: 'heated-cylinder',
  title: 'A gas cylinder in the sun',
  equations: ['ideal-gas-law'],
  params: {
    P1: { quantity: 'P', range: [150, 900], unit: 'kPa' },
    T1: { quantity: 'T', range: [5, 25], unit: '°C' },
    T2: { quantity: 'T', range: [40, 70], unit: '°C' },
  },
  prompt: (show) =>
    `A sealed, rigid steel cylinder holds gas at ${show('P1')} and ${show('T1')}. ` +
    `It is left in the sun and warms to ${show('T2')}. What is the pressure inside now?`,
  answer: {
    quantity: 'P',
    unit: 'kPa',
    // Same n and V before and after: find n/V from state 1, then P at T2.
    compute: ({ P1, T1, T2 }) => {
      const n = idealGasLaw.solveFor('n', { P: P1!, V: 1, T: T1! });
      return idealGasLaw.solveFor('P', { n, V: 1, T: T2! });
    },
  },
  tolerance: 0.01,
  hints: [
    'Which quantities stay the same? The cylinder is sealed (same n) and rigid (same V).',
    'Write PV = nRT for both states and divide one by the other: P₂/P₁ = T₂/T₁.',
    'Temperatures must be absolute: convert °C to kelvin by adding 273.15.',
  ],
  solution: (show, answer) => [
    'The cylinder is sealed and rigid, so n and V do not change. From PV = nRT, P/T stays constant.',
    `Convert to kelvin: T₁ = ${show('T1')} + 273.15, T₂ = ${show('T2')} + 273.15.`,
    `P₂ = P₁ × T₂/T₁ = ${answer}.`,
  ],
});

export const molesInAFlask = defineExercise({
  id: 'moles-in-a-flask',
  title: 'How much gas is in the flask?',
  equations: ['ideal-gas-law'],
  params: {
    V: { quantity: 'V', range: [0.5, 5], unit: 'L', decimals: 1 },
    P: { quantity: 'P', range: [90, 110], unit: 'kPa', decimals: 1 },
    T: { quantity: 'T', range: [280, 320], unit: 'K' },
  },
  prompt: (show) =>
    `A ${show('V')} flask is filled with nitrogen at ${show('P')} and ${show('T')}. ` +
    `How many moles of gas does it hold?`,
  answer: {
    quantity: 'n',
    unit: 'mol',
    compute: ({ V, P, T }) => idealGasLaw.solveFor('n', { P: P!, V: V!, T: T! }),
  },
  tolerance: 0.01,
  hints: [
    'Rearrange PV = nRT for n.',
    'Use SI units: pressure in Pa and volume in m³ (1 L = 0.001 m³), with R = 8.314 J/(mol·K).',
  ],
  solution: (show, answer) => [
    'n = PV / (RT).',
    `Convert to SI: P = ${show('P')} → Pa, V = ${show('V')} → m³.`,
    `n = ${answer}.`,
  ],
});

/** Unit 1 exercises in teaching order. */
export const UNIT1_EXERCISES = [
  heliumHitsArgon,
  wallHitRate,
  pressureFromVx,
  forceOnWall,
  meanKineticEnergy2d,
  temperatureFromSpeed,
  mostProbableHelium,
  neonMatchesHelium,
  heatedCylinder,
  molesInAFlask,
] as const;
