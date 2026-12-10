/** Unit 4 exercises. Answers go through the equation registry. */

import { defineExercise } from './define';
import {
  chemicalPotentialIdealGas,
  clausiusClapeyron,
  clausiusClapeyronIntegrated,
  compressibilityFactor,
  enthalpy,
  gibbsFreeEnergy,
  helmholtzDefinition,
  vanDerWaals,
  vdwCriticalTemperature,
  vdwSecondVirial,
} from '../equations/unit4-potentials';
import { R as R_CONST } from '../constants/constants';

const R = R_CONST.value;
/** van der Waals constants of CO₂ (CRC Handbook). */
const CO2 = { a: 0.364, b: 4.267e-5 };
/** Molar enthalpy of vaporization of water at its normal boiling point (CRC Handbook). */
const L_WATER = 40_650;
const T_BOIL = 373.15;
const P_ATM = 101_325;

// --- 4.1 Legendre transforms and potentials ----------------------------------------------

export const gasEnthalpy = defineExercise({
  id: 'gas-enthalpy',
  title: 'Enthalpy of a gas',
  equations: ['enthalpy'],
  params: {
    n: { quantity: 'n', range: [0.5, 5], unit: 'mol', decimals: 1 },
    T: { quantity: 'T', range: [250, 600], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `What is the enthalpy of ${show('n')} of helium (a monatomic ideal gas) at ${show('T')}, ` +
    'counting U from zero at absolute zero?',
  answer: {
    quantity: 'H',
    unit: 'kJ',
    compute: ({ n, T }) => {
      const U = 1.5 * n! * R * T!;
      const P = 1e5;
      return enthalpy.solveFor('H', { U, P, V: (n! * R * T!) / P });
    },
  },
  tolerance: 0.01,
  hints: [
    'H = U + PV. For a monatomic ideal gas U = (3/2)nRT.',
    'PV = nRT whatever the pressure, so H = (5/2)nRT.',
  ],
  solution: (_show, answer, v) => [
    `U = (3/2)nRT = ${((1.5 * v.n! * R * v.T!) / 1000).toFixed(3)} kJ and PV = nRT = ${((v.n! * R * v.T!) / 1000).toFixed(3)} kJ.`,
    `H = U + PV = (5/2)nRT = ${answer}.`,
  ],
});

export const isothermalFreeEnergy = defineExercise({
  id: 'isothermal-free-energy',
  title: 'Most work at constant temperature',
  equations: ['helmholtz-definition'],
  params: {
    n: { quantity: 'n', range: [0.5, 3], unit: 'mol', decimals: 1 },
    T: { quantity: 'T', range: [250, 500], unit: 'K', decimals: 0 },
    k: { quantity: 'num', range: [2, 8], unit: '1', decimals: 0 },
  },
  prompt: (show) =>
    `${show('n')} of an ideal gas in contact with a heat bath at ${show('T')} expands to ` +
    `${show('k')} times its volume. By how much does its Helmholtz free energy fall? ` +
    '(This is the most work the expansion can deliver.)',
  answer: {
    quantity: 'E',
    unit: 'kJ',
    compute: ({ n, T, k }) => {
      // ΔU = 0 for an ideal gas at constant T; ΔS = nR ln k.
      const dS = n! * R * Math.log(k!);
      return -helmholtzDefinition.solveFor('F', { U: 0, T: T!, S: dS });
    },
  },
  tolerance: 0.01,
  hints: [
    'ΔF = ΔU − TΔS at constant temperature.',
    'For an ideal gas U depends only on T, so ΔU = 0; ΔS = nR ln(V₂/V₁).',
  ],
  solution: (_show, answer, v) => [
    `ΔS = nR ln ${v.k!} = ${(v.n! * R * Math.log(v.k!)).toFixed(3)} J/K, and ΔU = 0.`,
    `ΔF = −TΔS, so F falls by ${answer}: the work done on a slowly retreating piston.`,
  ],
});

// --- 4.2 Maxwell relations --------------------------------------------------------------

export const vdwExpansionEntropy = defineExercise({
  id: 'vdw-expansion-entropy',
  title: 'Entropy of a real gas expanding',
  equations: ['van-der-waals'],
  params: {
    V1: { quantity: 'V', range: [0.2, 1], unit: 'L', decimals: 2 },
    k: { quantity: 'num', range: [2, 10], unit: '1', decimals: 0 },
  },
  prompt: (show) =>
    `One mole of CO₂ (van der Waals b = 42.67 cm³/mol) expands isothermally from ${show('V1')} ` +
    `to ${show('k')} times that volume. Use the Maxwell relation (∂S/∂V)_T = (∂P/∂T)_V to find ΔS.`,
  answer: {
    quantity: 'S',
    unit: 'J/K',
    compute: ({ V1, k }) => {
      // (∂P/∂T)_V from the van der Waals equation, by its own solver: P is linear in T.
      const n = 1;
      const dPdT = (V: number) =>
        vanDerWaals.solveFor('P', { n, T: 2, V, ...CO2 }) -
        vanDerWaals.solveFor('P', { n, T: 1, V, ...CO2 });
      // ∫ nR/(V − nb) dV = nR ln((V₂ − nb)/(V₁ − nb)), with nR/(V − nb) = dPdT(V).
      const V2 = V1! * k!;
      return dPdT(V1!) * (V1! - n * CO2.b) * Math.log((V2 - n * CO2.b) / (V1! - n * CO2.b));
    },
  },
  tolerance: 0.005,
  hints: [
    'From P = nRT/(V − nb) − an²/V², (∂P/∂T)_V = nR/(V − nb): the a term does not depend on T.',
    'Integrate nR/(V − nb) from V₁ to V₂.',
  ],
  solution: (_show, answer, v) => [
    '(∂S/∂V)_T = (∂P/∂T)_V = nR/(V − nb).',
    `ΔS = nR ln((V₂ − nb)/(V₁ − nb)) = ${answer}, a little more than the ideal-gas nR ln ${v.k!} = ${(R * Math.log(v.k!)).toFixed(2)} J/K.`,
  ],
});

// --- 4.3 Real gases ---------------------------------------------------------------------

export const co2Pressure = defineExercise({
  id: 'co2-pressure',
  title: 'Carbon dioxide in a cylinder',
  equations: ['van-der-waals', 'compressibility-factor'],
  params: {
    n: { quantity: 'n', range: [0.5, 2], unit: 'mol', decimals: 2 },
    V: { quantity: 'V', range: [0.5, 2], unit: 'L', decimals: 2 },
    T: { quantity: 'T', range: [310, 400], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `${show('n')} of CO₂ is held in ${show('V')} at ${show('T')}. Using the van der Waals ` +
    'equation with a = 0.3640 Pa·m⁶/mol² and b = 4.267 × 10⁻⁵ m³/mol, what is the pressure?',
  answer: {
    quantity: 'P',
    unit: 'bar',
    compute: ({ n, V, T }) => vanDerWaals.solveFor('P', { n: n!, V: V!, T: T!, ...CO2 }),
  },
  tolerance: 0.01,
  hints: [
    'P = nRT/(V − nb) − an²/V². Keep everything in SI units: V in m³.',
    'nb is the volume the molecules themselves exclude; an²/V² is the pull of attraction.',
  ],
  solution: (_show, answer, v) => {
    const ideal = (v.n! * R * v.T!) / v.V!;
    const Z = compressibilityFactor.solveFor('Z', {
      P: vanDerWaals.solveFor('P', { n: v.n!, V: v.V!, T: v.T!, ...CO2 }),
      V: v.V!,
      n: v.n!,
      T: v.T!,
    });
    return [
      `nRT/(V − nb) = ${((v.n! * R * v.T!) / (v.V! - v.n! * CO2.b) / 1e5).toFixed(2)} bar; an²/V² = ${((CO2.a * v.n! ** 2) / v.V! ** 2 / 1e5).toFixed(2)} bar.`,
      `P = ${answer}, against ${(ideal / 1e5).toFixed(2)} bar for an ideal gas: Z = ${Z.toFixed(3)}.`,
    ];
  },
});

export const criticalFromAB = defineExercise({
  id: 'critical-temperature-from-ab',
  title: 'Critical temperature from a and b',
  equations: ['vdw-critical-temperature'],
  params: {
    a: { quantity: 'vdwA', range: [0.1, 0.6], unit: 'Pa·m⁶/mol²', decimals: 3 },
    b: { quantity: 'vdwB', range: [25, 50], unit: 'cm³/mol', decimals: 1 },
  },
  prompt: (show) =>
    `A gas has van der Waals constants a = ${show('a')} and b = ${show('b')}. ` +
    'Above what temperature can it not be liquefied, however hard it is squeezed?',
  answer: {
    quantity: 'T',
    unit: 'K',
    compute: ({ a, b }) => vdwCriticalTemperature.solveFor('Tc', { a: a!, b: b! }),
  },
  tolerance: 0.01,
  hints: [
    'That is the critical temperature, where the isotherm has an inflection with zero slope.',
    'For the van der Waals model T_c = 8a/(27Rb). Convert b to m³/mol first.',
  ],
  solution: (_show, answer) => [`T_c = 8a/(27Rb) = ${answer}.`],
});

export const boyleTemperature = defineExercise({
  id: 'boyle-temperature',
  title: 'When attraction and size cancel',
  equations: ['vdw-second-virial'],
  params: {
    a: { quantity: 'vdwA', range: [0.1, 0.6], unit: 'Pa·m⁶/mol²', decimals: 3 },
    b: { quantity: 'vdwB', range: [25, 50], unit: 'cm³/mol', decimals: 1 },
  },
  prompt: (show) =>
    `For a van der Waals gas with a = ${show('a')} and b = ${show('b')}, at what temperature ` +
    'does the dilute gas behave ideally to first order in the density (B₂ = 0)?',
  answer: {
    quantity: 'T',
    unit: 'K',
    compute: ({ a, b }) => vdwSecondVirial.solveFor('T', { B2: 0, a: a!, b: b! }),
  },
  tolerance: 0.01,
  hints: ['B₂ = b − a/(RT).', 'Set B₂ = 0 and solve: T_B = a/(Rb), which is 27/8 of T_c.'],
  solution: (_show, answer) => [`b − a/(RT_B) = 0, so T_B = a/(Rb) = ${answer}.`],
});

// --- 4.4 Phase transitions --------------------------------------------------------------

export const boilingEntropy = defineExercise({
  id: 'boiling-entropy',
  title: 'Entropy of boiling',
  equations: ['gibbs-free-energy'],
  params: {
    n: { quantity: 'n', range: [0.5, 5], unit: 'mol', decimals: 1 },
    L: { quantity: 'Lm', range: [20, 45], unit: 'kJ/mol', decimals: 1 },
    T: { quantity: 'T', range: [250, 400], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `A liquid with latent heat of vaporization ${show('L')} boils at ${show('T')}. By how much ` +
    `does the entropy rise when ${show('n')} of it boils at that temperature?`,
  answer: {
    quantity: 'S',
    unit: 'J/K',
    // Liquid and vapour coexist: ΔG = 0, so ΔS = ΔH/T.
    compute: ({ n, L, T }) => gibbsFreeEnergy.solveFor('S', { G: 0, H: n! * L!, T: T! }),
  },
  tolerance: 0.01,
  hints: [
    'At the boiling point the two phases coexist, so their Gibbs free energies are equal: ΔG = 0.',
    'ΔG = ΔH − TΔS = 0 gives ΔS = ΔH/T, with ΔH = nL.',
  ],
  solution: (_show, answer) => [`ΔS = nL/T = ${answer}.`],
});

// --- 4.5 Chemical potential and phase equilibrium ---------------------------------------

export const altitudeBoiling = defineExercise({
  id: 'altitude-boiling',
  title: 'Boiling an egg on a mountain',
  equations: ['clausius-clapeyron-integrated'],
  params: {
    P: { quantity: 'P', range: [40, 95], unit: 'kPa', decimals: 0 },
  },
  prompt: (show) =>
    `Water boils at 100.0 °C at 101.325 kPa, and its latent heat is 40.65 kJ/mol. At what ` +
    `temperature does it boil where the air pressure is ${show('P')}?`,
  answer: {
    quantity: 'T',
    unit: '°C',
    compute: ({ P }) =>
      clausiusClapeyronIntegrated.solveFor('T2', { P2: P!, P1: P_ATM, L: L_WATER, T1: T_BOIL }),
  },
  tolerance: 0.002,
  hints: [
    'Integrate Clausius–Clapeyron with an ideal vapour: ln(P₂/P₁) = −(L/R)(1/T₂ − 1/T₁).',
    'Solve for 1/T₂ = 1/T₁ − (R/L) ln(P₂/P₁), with T₁ = 373.15 K.',
  ],
  solution: (_show, answer, v) => [
    `1/T₂ = 1/373.15 K − (R/L) ln(${(v.P! / 1000).toFixed(0)} kPa/101.325 kPa) = ${(1 / T_BOIL - (R * Math.log(v.P! / P_ATM)) / L_WATER).toExponential(5)} K⁻¹.`,
    `T₂ = ${answer}.`,
  ],
});

export const vapourSlope = defineExercise({
  id: 'vapour-pressure-slope',
  title: 'How fast vapour pressure climbs',
  equations: ['clausius-clapeyron'],
  params: {
    L: { quantity: 'Lm', range: [20, 45], unit: 'kJ/mol', decimals: 1 },
    T: { quantity: 'T', range: [250, 400], unit: 'K', decimals: 0 },
    P: { quantity: 'P', range: [20, 200], unit: 'kPa', decimals: 0 },
  },
  prompt: (show) =>
    `A liquid with latent heat ${show('L')} has vapour pressure ${show('P')} at ${show('T')}. ` +
    'Treating the vapour as ideal and neglecting the volume of the liquid, how much does the ' +
    'vapour pressure rise per kelvin?',
  answer: {
    quantity: 'dPdT',
    unit: 'kPa/K',
    compute: ({ L, T, P }) =>
      clausiusClapeyron.solveFor('dPdT', { L: L!, T: T!, dV: (R * T!) / P! }),
  },
  tolerance: 0.01,
  hints: ['dP/dT = L/(TΔV_m).', 'ΔV_m ≈ V_gas = RT/P, so dP/dT ≈ LP/(RT²).'],
  solution: (_show, answer, v) => [
    `ΔV_m ≈ RT/P = ${(((R * v.T!) / v.P!) * 1000).toFixed(2)} L/mol.`,
    `dP/dT = L/(TΔV_m) = LP/(RT²) = ${answer}.`,
  ],
});

export const compressionMu = defineExercise({
  id: 'compression-chemical-potential',
  title: 'Squeezing raises μ',
  equations: ['chemical-potential-ideal-gas'],
  params: {
    T: { quantity: 'T', range: [250, 600], unit: 'K', decimals: 0 },
    k: { quantity: 'num', range: [2, 50], unit: '1', decimals: 0 },
  },
  prompt: (show) =>
    `An ideal gas at ${show('T')} is compressed isothermally to ${show('k')} times its pressure. ` +
    'By how much does its chemical potential rise?',
  answer: {
    quantity: 'chem',
    unit: 'kJ/mol',
    compute: ({ T, k }) =>
      chemicalPotentialIdealGas.solveFor('mu', { mu0: 0, T: T!, P: k! * 1e5, P0: 1e5 }),
  },
  tolerance: 0.01,
  hints: ['μ = μ° + RT ln(P/P°).', 'The change is RT ln(P₂/P₁), whatever the reference.'],
  solution: (_show, answer, v) => [`Δμ = RT ln ${v.k!} = ${answer}.`],
});

export const UNIT4_EXERCISES = [
  gasEnthalpy,
  isothermalFreeEnergy,
  vdwExpansionEntropy,
  co2Pressure,
  criticalFromAB,
  boyleTemperature,
  boilingEntropy,
  altitudeBoiling,
  vapourSlope,
  compressionMu,
] as const;
