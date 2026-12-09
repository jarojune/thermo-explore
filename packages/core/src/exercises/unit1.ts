/** Unit 1 exercises. Answers go through the equation registry. */

import { defineExercise } from './define';
import { idealGasLaw } from '../equations/unit1-kinetic';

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
export const UNIT1_EXERCISES = [heatedCylinder, molesInAFlask] as const;
