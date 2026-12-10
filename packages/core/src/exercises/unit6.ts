/** Unit 6 exercises. Answers go through the equation registry. */

import { defineExercise } from './define';
import {
  crooksTheorem,
  entropyProductionRate,
  jarzynskiEquality,
  landauerBound,
  rankineEfficiency,
  szilardWork,
  turbineEfficiency,
  vaporCompressionCop,
  vapourQuality,
} from '../equations/unit6-frontiers';

const kB = 1.380649e-23;
const fmt = (x: number, digits = 3) => Number(x.toPrecision(digits)).toString();

// --- 6.1 Entropy production ------------------------------------------------------------

export const windowEntropy = defineExercise({
  id: 'window-entropy',
  title: 'Entropy made by a window',
  equations: ['entropy-production-rate'],
  params: {
    Q: { quantity: 'Qdot', range: [50, 400], unit: 'W', decimals: 0 },
    Tin: { quantity: 'T', range: [18, 24], unit: '°C', decimals: 0 },
    Tout: { quantity: 'T', range: [-10, 10], unit: '°C', decimals: 0 },
  },
  prompt: (show) =>
    `On a winter night ${show('Q')} of heat leaks through a window from a room at ${show('Tin')} ` +
    `to the outside at ${show('Tout')}. How much entropy does the leak create each second?`,
  answer: {
    quantity: 'Sdot',
    unit: 'mW/K',
    compute: ({ Q, Tin, Tout }) =>
      entropyProductionRate.solveFor('S', { Q: Q!, Th: Tin!, Tc: Tout! }),
  },
  tolerance: 0.01,
  hints: [
    'Work in kelvin.',
    'The room loses Q̇/T_h of entropy each second; the outside gains Q̇/T_c.',
  ],
  solution: (_show, answer, v) => [
    `Q̇/T_c = ${fmt(v.Q! / v.Tout!)} W/K gained outside; Q̇/T_h = ${fmt(v.Q! / v.Tin!)} W/K lost inside.`,
    `The difference, ${answer}, is created by the flow and never undone.`,
  ],
});

export const heaterEntropy = defineExercise({
  id: 'heater-entropy',
  title: 'Entropy from a heating element',
  equations: ['entropy-production-rate'],
  params: {
    Q: { quantity: 'Qdot', range: [500, 2000], unit: 'W', decimals: 0 },
    Th: { quantity: 'T', range: [600, 1000], unit: '°C', decimals: 0 },
    Tc: { quantity: 'T', range: [15, 25], unit: '°C', decimals: 0 },
  },
  prompt: (show) =>
    `A heating element glowing at ${show('Th')} warms a room at ${show('Tc')} with ${show('Q')}. ` +
    `What is the rate of entropy production? (A heat pump could have delivered the same heat ` +
    `with almost none.)`,
  answer: {
    quantity: 'Sdot',
    unit: 'W/K',
    compute: ({ Q, Th, Tc }) => entropyProductionRate.solveFor('S', { Q: Q!, Th: Th!, Tc: Tc! }),
  },
  tolerance: 0.01,
  hints: ['Ṡ = Q̇/T_c − Q̇/T_h with both temperatures in kelvin.'],
  solution: (_show, answer, v) => [
    `Ṡ = ${v.Q!}/${fmt(v.Tc!, 5)} − ${v.Q!}/${fmt(v.Th!, 5)} = ${answer}.`,
    `Multiplying by the room temperature gives the work wasted: ${fmt(v.Tc! * (v.Q! / v.Tc! - v.Q! / v.Th!))} W.`,
  ],
});

// --- 6.2 Fluctuation theorems ----------------------------------------------------------

export const jarzynskiFreeEnergy = defineExercise({
  id: 'jarzynski-free-energy',
  title: 'Free energy from fast pulls',
  equations: ['jarzynski-equality'],
  params: {
    X: { quantity: 'num', range: [0.02, 0.6], unit: '1', decimals: 3 },
    T: { quantity: 'T', range: [20, 37], unit: '°C', decimals: 0 },
  },
  prompt: (show) =>
    `Single-molecule pulls at ${show('T')} give an average of e^{−W/k_BT} over many runs of ` +
    `${show('X')}. What is the free-energy change of unfolding, in zeptojoules?`,
  answer: {
    quantity: 'Fhelm',
    unit: 'zJ',
    compute: ({ X, T }) => jarzynskiEquality.solveFor('dF', { X: X!, T: T! }),
  },
  tolerance: 0.01,
  hints: ['ΔF = −k_BT ln⟨e^{−W/k_BT}⟩.', 'k_BT at body temperature is about 4.3 zJ.'],
  solution: (_show, answer, v) => [
    `k_BT = ${fmt(kB * v.T! * 1e21)} zJ and −ln(${v.X!}) = ${fmt(-Math.log(v.X!))}.`,
    `ΔF = ${answer}: less than the average work of the pulls, as the second law requires.`,
  ],
});

export const crooksOdds = defineExercise({
  id: 'crooks-odds',
  title: 'Odds of running backwards',
  equations: ['crooks-theorem'],
  params: {
    n: { quantity: 'num', range: [1, 8], unit: '1', decimals: 1 },
  },
  prompt: (show) =>
    `A small system dissipates W − ΔF = ${show('n')} k_BT in one forward run. How many times ` +
    `more likely is that forward run than the reversed run giving the work back?`,
  answer: {
    quantity: 'ratio',
    unit: '1',
    compute: ({ n }) => crooksTheorem.solveFor('r', { W: n! * kB * 300, dF: 0, T: 300 }),
  },
  tolerance: 0.01,
  hints: ['Crooks: P_F(W)/P_R(−W) = e^{(W − ΔF)/k_BT}.'],
  solution: (_show, answer, v) => [
    `The ratio is e^{${v.n!}} = ${answer}.`,
    'A few k_BT of dissipation already makes going backwards rare; at 100 k_BT it never happens.',
  ],
});

// --- 6.3 Information --------------------------------------------------------------------

export const eraseGigabyte = defineExercise({
  id: 'erase-gigabyte',
  title: 'The price of forgetting',
  equations: ['landauer-bound'],
  params: {
    GB: { quantity: 'num', range: [1, 64], unit: '1', decimals: 0 },
    T: { quantity: 'T', range: [20, 60], unit: '°C', decimals: 0 },
  },
  prompt: (show) =>
    `What is the least energy needed to erase ${show('GB')} gigabytes (8 × 10⁹ bits each) ` +
    `in a chip at ${show('T')}?`,
  answer: {
    quantity: 'W',
    unit: 'nJ',
    compute: ({ GB, T }) => landauerBound.solveFor('W', { N: GB! * 8e9, T: T! }),
  },
  tolerance: 0.01,
  hints: ['Landauer: N k_B T ln 2.', 'Count the bits first: N = 8 × 10⁹ per gigabyte.'],
  solution: (_show, answer, v) => [
    `N = ${fmt(v.GB! * 8e9)} bits; k_BT ln 2 = ${fmt(kB * v.T! * Math.LN2 * 1e21)} zJ per bit.`,
    `W_min = ${answer}. Real chips spend about a million times more.`,
  ],
});

export const szilardOffCentre = defineExercise({
  id: 'szilard-off-centre',
  title: 'An off-centre Szilard engine',
  equations: ['szilard-work'],
  params: {
    f: { quantity: 'prob', range: [0.05, 0.45], unit: '1', decimals: 2 },
    T: { quantity: 'T', range: [250, 400], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `A Szilard engine at ${show('T')} slides its partition in at a fraction ${show('f')} of ` +
    `the box. How much work does it deliver per cycle on average?`,
  answer: {
    quantity: 'W',
    unit: 'zJ',
    compute: ({ f, T }) => szilardWork.solveFor('W', { f: f!, T: T! }),
  },
  tolerance: 0.01,
  hints: [
    'If the molecule is on the small side, expanding it gives k_BT ln(1/f); on the big side, k_BT ln(1/(1 − f)).',
    'Weight each by how often it happens.',
  ],
  solution: (_show, answer, v) => [
    `⟨W⟩ = k_BT[f ln(1/f) + (1 − f) ln(1/(1 − f))] = ${fmt(-(v.f! * Math.log(v.f!) + (1 - v.f!) * Math.log(1 - v.f!)))} k_BT = ${answer}.`,
    `That is ${fmt(-(v.f! * Math.log2(v.f!) + (1 - v.f!) * Math.log2(1 - v.f!)))} bit of information per look, times k_BT ln 2.`,
  ],
});

// --- 6.4 Engineering cycles ------------------------------------------------------------

export const turbineExitQuality = defineExercise({
  id: 'turbine-exit-quality',
  title: 'Wet steam leaving a turbine',
  equations: ['vapour-quality'],
  params: {
    h: { quantity: 'hspec', range: [2000, 2450], unit: 'kJ/kg', decimals: 0 },
  },
  prompt: (show) =>
    `Steam leaves a turbine into a condenser at 10 kPa (h_f = 191.8 kJ/kg, ` +
    `h_g = 2583.9 kJ/kg) with h = ${show('h')}. What fraction of it is vapour?`,
  answer: {
    quantity: 'quality',
    unit: '%',
    compute: ({ h }) => vapourQuality.solveFor('x', { h: h!, hf: 191_800, hg: 2_583_900 }),
  },
  tolerance: 0.005,
  hints: ['x = (h − h_f)/(h_g − h_f).'],
  solution: (_show, answer, v) => [
    `x = (${fmt(v.h! / 1e3, 5)} − 191.8)/(2583.9 − 191.8) = ${answer}.`,
    'Below about 88 % the droplets erode turbine blades; superheating keeps the exhaust drier.',
  ],
});

export const realTurbine = defineExercise({
  id: 'real-turbine',
  title: 'A real turbine',
  equations: ['isentropic-efficiency'],
  params: {
    eta: { quantity: 'eta', range: [75, 92], unit: '%', decimals: 0 },
  },
  prompt: (show) =>
    `Steam enters a turbine at 8 MPa and 500 °C (h₃ = 3399.5 kJ/kg). Expanding at constant ` +
    `entropy to 10 kPa would leave h₄ₛ = 2130.2 kJ/kg. The turbine's isentropic efficiency is ` +
    `${show('eta')}. What is the actual exit enthalpy?`,
  answer: {
    quantity: 'hspec',
    unit: 'kJ/kg',
    compute: ({ eta }) =>
      turbineEfficiency.solveFor('h4', { eta: eta!, h3: 3_399_500, h4s: 2_130_200 }),
  },
  tolerance: 0.005,
  hints: ['η_t = (h₃ − h₄)/(h₃ − h₄ₛ): the turbine delivers only η_t of the ideal drop.'],
  solution: (_show, answer, v) => [
    `Ideal drop: 1269.3 kJ/kg; actual drop: ${fmt(v.eta! * 1269.3, 4)} kJ/kg.`,
    `h₄ = 3399.5 − ${fmt(v.eta! * 1269.3, 4)} = ${answer}. The missing work stays in the exhaust as heat.`,
  ],
});

export const powerPlantEfficiency = defineExercise({
  id: 'power-plant-efficiency',
  title: 'Efficiency of a steam plant',
  equations: ['rankine-efficiency'],
  params: {
    wt: { quantity: 'qspec', range: [900, 1300], unit: 'kJ/kg', decimals: 0 },
    wp: { quantity: 'qspec', range: [5, 15], unit: 'kJ/kg', decimals: 1 },
    qin: { quantity: 'qspec', range: [2800, 3400], unit: 'kJ/kg', decimals: 0 },
  },
  prompt: (show) =>
    `Per kilogram of steam, a plant's turbine delivers ${show('wt')}, its feed pump takes ` +
    `${show('wp')} and its boiler adds ${show('qin')}. What is its thermal efficiency?`,
  answer: {
    quantity: 'eta',
    unit: '%',
    compute: ({ wt, wp, qin }) =>
      rankineEfficiency.solveFor('eta', { wt: wt!, wp: wp!, qin: qin! }),
  },
  tolerance: 0.005,
  hints: ['Net work is turbine work minus pump work.', 'Divide by the heat added.'],
  solution: (_show, answer, v) => [
    `w_net = ${fmt(v.wt! / 1e3, 4)} − ${fmt(v.wp! / 1e3, 3)} = ${fmt((v.wt! - v.wp!) / 1e3, 4)} kJ/kg.`,
    `η = w_net/q_in = ${answer}. The pump costs little because liquid barely changes volume.`,
  ],
});

export const refrigerantCop = defineExercise({
  id: 'refrigerant-cop',
  title: 'A refrigerator with R134a',
  equations: ['vapor-compression-cop'],
  params: {
    h2: { quantity: 'hspec', range: [420, 445], unit: 'kJ/kg', decimals: 1 },
  },
  prompt: (show) =>
    `R134a leaves the evaporator of a fridge as saturated vapour at −10 °C (h₁ = 392.7 kJ/kg) ` +
    `and enters it after the expansion valve with h₄ = 256.4 kJ/kg. The compressor delivers it ` +
    `with h₂ = ${show('h2')}. What is the COP?`,
  answer: {
    quantity: 'COP',
    unit: '1',
    compute: ({ h2 }) => vaporCompressionCop.solveFor('COP', { h1: 392_700, h2: h2!, h4: 256_400 }),
  },
  tolerance: 0.01,
  hints: [
    'Cooling per kilogram: h₁ − h₄. Work per kilogram: h₂ − h₁.',
    'The valve does no work, so h₄ = h₃.',
  ],
  solution: (_show, answer, v) => [
    `q_L = 392.7 − 256.4 = 136.3 kJ/kg; w = ${fmt(v.h2! / 1e3, 4)} − 392.7 = ${fmt(v.h2! / 1e3 - 392.7, 3)} kJ/kg.`,
    `COP = ${answer}, against Carnot's 263.15/50 = 5.26.`,
  ],
});

export const UNIT6_EXERCISES = [
  windowEntropy,
  heaterEntropy,
  jarzynskiFreeEnergy,
  crooksOdds,
  eraseGigabyte,
  szilardOffCentre,
  turbineExitQuality,
  realTurbine,
  powerPlantEfficiency,
  refrigerantCop,
] as const;
