/** Unit 3 exercises. Answers go through the equation registry. */

import { defineExercise } from './define';
import {
  barometricFormula,
  boltzmannFactor,
  debyeT3Law,
  einsteinHeatCapacity,
  isingCriticalTemperature,
  isingSpontaneousMagnetization,
  oscillatorMeanEnergy,
  paramagnetMagnetization,
  spinPopulationRatio,
  twoLevelPartitionFunction,
} from '../equations/unit3-statmech';
import { N_A, k_B, m_u, mu_B } from '../constants/constants';

const kB = k_B.value;
/** Mean molecular mass of dry air, 28.97 u. */
const AIR = 28.97 * m_u.value;
/** Debye temperature of copper (Kittel, Table 5.1). */
const THETA_D_CU = 343;
/** Einstein temperature of diamond (Einstein 1907). */
const THETA_E_DIAMOND = 1320;

// --- 3.1 Boltzmann distribution ---------------------------------------------------------

export const boltzmannOdds = defineExercise({
  id: 'boltzmann-odds',
  title: 'How much less likely?',
  equations: ['boltzmann-factor'],
  params: {
    dE: { quantity: 'E', range: [20, 200], unit: 'meV', decimals: 0 },
    T: { quantity: 'T', range: [200, 600], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `Two states of a molecule differ in energy by ${show('dE')}. At ${show('T')}, how many times ` +
    'more likely is the molecule to be in the lower state than in the upper one?',
  answer: {
    quantity: 'num',
    unit: '1',
    compute: ({ dE, T }) => 1 / boltzmannFactor.solveFor('r', { dE: dE!, T: T! }),
  },
  tolerance: 0.01,
  hints: [
    'The ratio of probabilities of two single states is a Boltzmann factor: p₂/p₁ = e^{−ΔE/k_BT}.',
    'k_BT at 300 K is about 25.9 meV.',
  ],
  solution: (show, answer, v) => [
    `k_BT = ${((kB * v.T!) / 1.602_176_634e-22).toFixed(2)} meV at ${show('T')}.`,
    `p_lower / p_upper = e^{ΔE/k_BT} = e^{${(v.dE! / (kB * v.T!)).toFixed(3)}} = ${answer}.`,
  ],
});

export const mountainPressure = defineExercise({
  id: 'mountain-pressure',
  title: 'Air on a mountain top',
  equations: ['barometric-formula'],
  params: {
    h: { quantity: 'L', range: [1, 9], unit: 'km', decimals: 1 },
    T: { quantity: 'T', range: [250, 300], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `Treat the atmosphere as isothermal at ${show('T')}, with 101 kPa at sea level and molecules of ` +
    `mass 28.97 u. Estimate the air pressure ${show('h')} up.`,
  answer: {
    quantity: 'P',
    unit: 'kPa',
    compute: ({ h, T }) =>
      barometricFormula.solveFor('P', { P0: 101_000, m: AIR, g: 9.81, h: h!, T: T! }),
  },
  tolerance: 0.01,
  hints: [
    'A molecule at height h has extra energy mgh, so the pressure falls by e^{−mgh/k_BT}.',
    'The scale height k_BT/mg is about 8 km for air near room temperature.',
  ],
  solution: (show, answer, v) => [
    `Scale height k_BT/mg = ${((kB * v.T!) / (AIR * 9.81) / 1000).toFixed(2)} km.`,
    `P = 101 kPa × e^{−${show('h')}/H} = ${answer}.`,
  ],
});

// --- 3.2 Partition function -------------------------------------------------------------

export const twoLevelUpper = defineExercise({
  id: 'two-level-upper',
  title: 'The upper level’s share',
  equations: ['two-level-partition-function', 'boltzmann-probability'],
  params: {
    eps: { quantity: 'E', range: [5, 80], unit: 'meV', decimals: 0 },
    T: { quantity: 'T', range: [50, 500], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `A system has two states, ${show('eps')} apart. At ${show('T')}, what fraction of the time is it ` +
    'in the upper state?',
  answer: {
    quantity: 'prob',
    unit: '%',
    compute: ({ eps, T }) => {
      const Z = twoLevelPartitionFunction.solveFor('Z', { eps: eps!, T: T! });
      return (Z - 1) / Z;
    },
  },
  tolerance: 0.01,
  hints: [
    'Z = 1 + e^{−ε/k_BT}: the ground state contributes 1, the upper state its Boltzmann factor.',
    'p_upper = e^{−ε/k_BT} / Z.',
  ],
  solution: (_show, answer, v) => {
    const x = v.eps! / (kB * v.T!);
    return [
      `ε/k_BT = ${x.toFixed(3)}, so e^{−ε/k_BT} = ${Math.exp(-x).toPrecision(4)}.`,
      `Z = 1 + ${Math.exp(-x).toPrecision(4)} = ${(1 + Math.exp(-x)).toPrecision(5)}.`,
      `p_upper = ${Math.exp(-x).toPrecision(4)} / Z = ${answer}.`,
    ];
  },
});

export const vibrationEnergy = defineExercise({
  id: 'vibration-energy',
  title: 'A stiff vibration',
  equations: ['oscillator-mean-energy', 'equipartition-energy'],
  params: {
    eps: { quantity: 'E', range: [30, 300], unit: 'meV', decimals: 0 },
    T: { quantity: 'T', range: [200, 1000], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `A molecular vibration has levels spaced ${show('eps')} apart. What is its mean energy above the ` +
    `ground state at ${show('T')}? (Equipartition would say k_BT.)`,
  answer: {
    quantity: 'E',
    unit: 'meV',
    compute: ({ eps, T }) => oscillatorMeanEnergy.solveFor('E', { eps: eps!, T: T! }),
  },
  tolerance: 0.01,
  hints: [
    '⟨E⟩ = ε/(e^{ε/k_BT} − 1), the Planck–Einstein result.',
    'When ε ≫ k_BT the answer is far below k_BT: the vibration is frozen out.',
  ],
  solution: (_show, answer, v) => [
    `k_BT = ${((kB * v.T!) / 1.602_176_634e-22).toFixed(2)} meV, ε/k_BT = ${(v.eps! / (kB * v.T!)).toFixed(3)}.`,
    `⟨E⟩ = ε/(e^{ε/k_BT} − 1) = ${answer}.`,
  ],
});

// --- 3.3 Equipartition and freeze-out ---------------------------------------------------

export const diamondHeatCapacity = defineExercise({
  id: 'diamond-heat-capacity',
  title: 'Diamond’s stubborn heat capacity',
  equations: ['einstein-heat-capacity'],
  params: {
    T: { quantity: 'T', range: [200, 1200], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `Einstein fitted diamond with θ_E = 1320 K. Using his model, what is the heat capacity of one ` +
    `mole of diamond at ${show('T')}? (Dulong–Petit would give 3R ≈ 24.9 J/K.)`,
  answer: {
    quantity: 'C',
    unit: 'J/K',
    compute: ({ T }) =>
      einsteinHeatCapacity.solveFor('C', { N: N_A.value, theta: THETA_E_DIAMOND, T: T! }),
  },
  tolerance: 0.01,
  hints: ['C = 3Nk_B x² eˣ/(eˣ − 1)² with x = θ_E/T.', 'For one mole, 3N_Ak_B = 3R = 24.94 J/K.'],
  solution: (_show, answer, v) => [
    `x = θ_E/T = ${(THETA_E_DIAMOND / v.T!).toFixed(3)}.`,
    `C = 3R × x² eˣ/(eˣ − 1)² = ${answer}.`,
  ],
});

export const copperT3 = defineExercise({
  id: 'copper-t3',
  title: 'Copper near absolute zero',
  equations: ['debye-t3-law'],
  params: {
    T: { quantity: 'T', range: [2, 7], unit: 'K', decimals: 1 },
    n: { quantity: 'n', range: [0.5, 5], unit: 'mol', decimals: 1 },
  },
  prompt: (show) =>
    `Copper has a Debye temperature of 343 K. What is the heat capacity of ${show('n')} of copper ` +
    `at ${show('T')}, from the lattice vibrations alone?`,
  answer: {
    quantity: 'C',
    unit: 'mJ/K',
    compute: ({ T, n }) =>
      debyeT3Law.solveFor('C', { N: n! * N_A.value, T: T!, theta: THETA_D_CU }),
  },
  tolerance: 0.01,
  hints: [
    'Far below θ_D, C = (12π⁴/5) N k_B (T/θ_D)³.',
    'N k_B = nR. (In a real metal the conduction electrons add a term linear in T, which matters at these temperatures; leave it out here.)',
  ],
  solution: (show, answer, v) => [
    `(T/θ_D)³ = (${show('T')}/343 K)³ = ${((v.T! / THETA_D_CU) ** 3).toPrecision(4)}.`,
    `C = (12π⁴/5) × nR × (T/θ_D)³ = 233.8 × ${(v.n! * 8.314_462_618).toPrecision(4)} J/K × ${((v.T! / THETA_D_CU) ** 3).toPrecision(4)} = ${answer}.`,
  ],
});

// --- 3.4 Paramagnet and negative temperature ---------------------------------------------

export const spinAlignment = defineExercise({
  id: 'spin-alignment',
  title: 'Lining up electron spins',
  equations: ['paramagnet-magnetization'],
  params: {
    B: { quantity: 'B', range: [0.5, 9], unit: 'T', decimals: 1 },
    T: { quantity: 'T', range: [0.5, 10], unit: 'K', decimals: 1 },
  },
  prompt: (show) =>
    `Electron spins (μ = μ_B = 9.274 × 10⁻²⁴ J/T) sit in a field of ${show('B')} at ${show('T')}. ` +
    'What fraction of full alignment, M/(Nμ), do they reach?',
  answer: {
    quantity: 'prob',
    unit: '%',
    compute: ({ B, T }) =>
      paramagnetMagnetization.solveFor('M', { N: 1, mu: mu_B.value, B: B!, T: T! }) / mu_B.value,
  },
  tolerance: 0.01,
  hints: ['M/(Nμ) = tanh(μB/k_BT).', 'μ_B B/k_B is 0.672 K for each tesla.'],
  solution: (_show, answer, v) => [
    `μB/k_BT = ${((mu_B.value * v.B!) / (kB * v.T!)).toFixed(4)}.`,
    `M/(Nμ) = tanh(${((mu_B.value * v.B!) / (kB * v.T!)).toFixed(4)}) = ${answer}.`,
  ],
});

export const spinTemperature = defineExercise({
  id: 'spin-temperature',
  title: 'Reading a temperature from spins',
  equations: ['spin-population-ratio'],
  params: {
    r: { quantity: 'num', range: [1.2, 6], unit: '1', decimals: 2 },
    B: { quantity: 'B', range: [1, 9], unit: 'T', decimals: 1 },
  },
  prompt: (show) =>
    `In a field of ${show('B')}, electron spins (μ = μ_B) are found ${show('r')} times as often along ` +
    'the field as against it. What is their temperature?',
  answer: {
    quantity: 'T',
    unit: 'K',
    compute: ({ r, B }) => spinPopulationRatio.solveFor('T', { r: r!, mu: mu_B.value, B: B! }),
  },
  tolerance: 0.01,
  hints: [
    'N↑/N↓ = e^{2μB/k_BT}: the two orientations differ in energy by 2μB.',
    'Solve for T: T = 2μB / (k_B ln(N↑/N↓)).',
  ],
  solution: (show, answer, v) => [
    `2μ_B B/k_B = ${((2 * mu_B.value * v.B!) / kB).toFixed(4)} K.`,
    `T = ${((2 * mu_B.value * v.B!) / kB).toFixed(4)} K / ln ${show('r')} = ${answer}.`,
    'Had the ratio been below 1, with more spins against the field, the same formula would give a negative temperature.',
  ],
});

// --- 3.5 Ising model ---------------------------------------------------------------------

export const isingTc = defineExercise({
  id: 'ising-tc',
  title: 'When does it order?',
  equations: ['ising-critical-temperature'],
  params: {
    J: { quantity: 'E', range: [1, 30], unit: 'meV', decimals: 1 },
  },
  prompt: (show) =>
    `A two-dimensional magnet behaves like an Ising model on a square lattice with coupling ` +
    `J = ${show('J')}. Below what temperature does it magnetize on its own?`,
  answer: {
    quantity: 'T',
    unit: 'K',
    compute: ({ J }) => isingCriticalTemperature.solveFor('Tc', { J: J! }),
  },
  tolerance: 0.01,
  hints: ['Onsager: k_BT_c = 2J/ln(1 + √2) ≈ 2.269 J.', '1 meV/k_B = 11.6 K.'],
  solution: (_show, answer, v) => [
    `J/k_B = ${(v.J! / kB).toFixed(2)} K.`,
    `T_c = 2.269 × J/k_B = ${answer}.`,
  ],
});

export const isingOrder = defineExercise({
  id: 'ising-order',
  title: 'How ordered, below T_c?',
  equations: ['ising-spontaneous-magnetization', 'ising-critical-temperature'],
  params: {
    f: { quantity: 'num', range: [0.6, 0.98], unit: '1', decimals: 2 },
  },
  prompt: (show) =>
    `A square-lattice Ising magnet is held at ${show('f')} of its critical temperature, with no ` +
    'field. What is its spontaneous magnetization, as a fraction of full alignment?',
  answer: {
    quantity: 'prob',
    unit: '%',
    compute: ({ f }) => {
      const J = 1e-21;
      const Tc = isingCriticalTemperature.solveFor('Tc', { J });
      return isingSpontaneousMagnetization.solveFor('m', { J, T: f! * Tc });
    },
  },
  tolerance: 0.01,
  hints: [
    'm = (1 − sinh⁻⁴(2J/k_BT))^{1/8}.',
    'With k_BT = f k_BT_c = f × 2J/ln(1 + √2), the argument is 2J/k_BT = ln(1 + √2)/f.',
  ],
  solution: (show, answer, v) => {
    const a = Math.log(1 + Math.SQRT2) / v.f!;
    return [
      `2J/k_BT = ln(1 + √2)/${show('f')} = ${a.toFixed(4)}; sinh of that is ${Math.sinh(a).toFixed(4)}.`,
      `m = (1 − ${Math.sinh(a).toFixed(4)}⁻⁴)^{1/8} = ${answer}. The 1/8 power keeps m large until very close to T_c.`,
    ];
  },
});

export const UNIT3_EXERCISES = [
  boltzmannOdds,
  mountainPressure,
  twoLevelUpper,
  vibrationEnergy,
  diamondHeatCapacity,
  copperT3,
  spinAlignment,
  spinTemperature,
  isingTc,
  isingOrder,
] as const;
