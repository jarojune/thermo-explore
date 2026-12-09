/** Unit 2 exercises. Answers go through the equation registry. */

import { defineExercise } from './define';
import {
  conductionHeatFlow,
  equilibriumTemperature,
  thermalRelaxationTime,
} from '../equations/unit2-laws';

const WATER_C = 4184; // J/K for 1 kg (1 L) of water
const IRON_c = 450; // J/(kg·K)

// --- 2.1 Zeroth law ---------------------------------------------------------------------

export const ironInWater = defineExercise({
  id: 'iron-in-water',
  title: 'A hot iron block in cold water',
  equations: ['equilibrium-temperature'],
  params: {
    m: { quantity: 'm', range: [0.2, 2], unit: 'kg', decimals: 1 },
    Ti: { quantity: 'T', range: [80, 300], unit: '°C' },
    Tw: { quantity: 'T', range: [5, 25], unit: '°C' },
  },
  prompt: (show) =>
    `An iron block of mass ${show('m')} at ${show('Ti')} is dropped into 1 L of water at ` +
    `${show('Tw')}, in an insulated jug. Iron's specific heat capacity is 450 J/(kg·K), and 1 L ` +
    'of water has a heat capacity of 4184 J/K. What temperature do they settle at?',
  answer: {
    quantity: 'T',
    unit: '°C',
    significant: 4,
    compute: ({ m, Ti, Tw }) =>
      equilibriumTemperature.solveFor('Tf', { C1: IRON_c * m!, T1: Ti!, C2: WATER_C, T2: Tw! }),
  },
  tolerance: 0.001,
  hints: [
    'The jug is insulated: the heat the iron loses is the heat the water gains.',
    'The block’s heat capacity is C = m c. Then T_f is the heat-capacity-weighted average.',
  ],
  solution: (show, answer) => [
    `Heat capacity of the block: C₁ = 450 J/(kg·K) × ${show('m')}.`,
    'Energy conservation: C₁(T₁ − T_f) = C₂(T_f − T₂), so T_f = (C₁T₁ + C₂T₂)/(C₁ + C₂).',
    'The weighted average works in °C as well as in kelvin, because only differences appear.',
    `T_f = ${answer}. The water’s large heat capacity keeps it close to its start.`,
  ],
});

export const thermometerDisturbance = defineExercise({
  id: 'thermometer-disturbance',
  title: 'What does taking a temperature cost?',
  equations: ['equilibrium-temperature'],
  params: {
    Cth: { quantity: 'C', range: [2, 10], unit: 'J/K', decimals: 1 },
    Cs: { quantity: 'C', range: [100, 800], unit: 'J/K' },
    Ts: { quantity: 'T', range: [60, 90], unit: '°C' },
  },
  prompt: (show) =>
    `A thermometer with heat capacity ${show('Cth')}, at 20 °C, is dipped into a small cup of tea ` +
    `(heat capacity ${show('Cs')}) at ${show('Ts')}. Ignoring any other losses, by how much does ` +
    'the tea cool while the thermometer comes to its temperature?',
  answer: {
    quantity: 'T',
    unit: 'K',
    compute: ({ Cth, Cs, Ts }) => {
      const T20 = 293.15;
      const Tf = equilibriumTemperature.solveFor('Tf', { C1: Cs!, T1: Ts!, C2: Cth!, T2: T20 });
      return Ts! - Tf;
    },
  },
  tolerance: 0.01,
  hints: [
    'The thermometer and the tea end at one temperature T_f: that is what the thermometer reads.',
    'The tea cools by T_tea − T_f. With C_tea ≫ C_th this is about (C_th/C_tea)(T_tea − 20 °C).',
  ],
  solution: (_show, answer) => [
    'The thermometer reads the common final temperature T_f = (C_s T_s + C_th T_th)/(C_s + C_th).',
    `The tea cools by T_s − T_f = C_th (T_s − T_th)/(C_s + C_th) = ${answer}.`,
    'A thermometer only works because its heat capacity is small compared with what it measures.',
  ],
});

export const coolingTimeConstant = defineExercise({
  id: 'cooling-time-constant',
  title: 'How long does it take to even out?',
  equations: ['thermal-relaxation-time'],
  params: {
    C1: { quantity: 'C', range: [200, 2000], unit: 'J/K' },
    C2: { quantity: 'C', range: [2000, 10000], unit: 'J/K' },
    G: { quantity: 'G', range: [1, 20], unit: 'W/K', decimals: 1 },
  },
  prompt: (show) =>
    `Two bodies with heat capacities ${show('C1')} and ${show('C2')} touch through a contact of ` +
    `conductance ${show('G')}. What is the time constant τ with which their temperature ` +
    'difference decays?',
  answer: {
    quantity: 't',
    unit: 's',
    compute: ({ C1, C2, G }) => thermalRelaxationTime.solveFor('tau', { C1: C1!, C2: C2!, G: G! }),
  },
  tolerance: 0.01,
  hints: [
    'The difference ΔT shrinks at the rate G ΔT (1/C₁ + 1/C₂): heat leaves one body and enters the other.',
    'So τ = 1 / (G (1/C₁ + 1/C₂)) = C₁C₂ / (G (C₁ + C₂)).',
  ],
  solution: (_show, answer) => [
    'd(ΔT)/dt = −G ΔT (1/C₁ + 1/C₂), an exponential decay.',
    `τ = C₁C₂ / (G(C₁ + C₂)) = ${answer}.`,
    'After 3τ only 5 % of the starting difference is left.',
  ],
});

export const contactHeatFlow = defineExercise({
  id: 'contact-heat-flow',
  title: 'Heat through a contact',
  equations: ['conduction-heat-flow'],
  params: {
    G: { quantity: 'G', range: [2, 50], unit: 'W/K' },
    T1: { quantity: 'T', range: [60, 95], unit: '°C' },
    T2: { quantity: 'T', range: [5, 25], unit: '°C' },
  },
  prompt: (show) =>
    `A pan of soup at ${show('T1')} stands on a cold stone counter at ${show('T2')}. The contact ` +
    `has a thermal conductance of ${show('G')}. How fast does heat flow into the counter?`,
  answer: {
    quantity: 'Qdot',
    unit: 'W',
    compute: ({ G, T1, T2 }) => conductionHeatFlow.solveFor('Qdot', { G: G!, T1: T1!, T2: T2! }),
  },
  tolerance: 0.01,
  hints: [
    'Heat flow = conductance × temperature difference. A difference is the same in K and °C.',
  ],
  solution: (show, answer) => [
    `Q̇ = G (T₁ − T₂) = ${show('G')} × (${show('T1')} − ${show('T2')}) = ${answer}.`,
    'As the soup cools the difference shrinks, and so does the flow.',
  ],
});

export const UNIT2_EXERCISES = [
  ironInWater,
  thermometerDisturbance,
  coolingTimeConstant,
  contactHeatFlow,
] as const;
