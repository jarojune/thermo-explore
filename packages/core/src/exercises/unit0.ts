/** Unit 0 (toolkit) exercises. Answers go through the equation registry and the unit tables. */

import { defineExercise } from './define';
import { impulse, kineticEnergy, momentum } from '../equations/unit0-mechanics';
import { diceSumDistribution, diceSumMoments } from '../models/dice';

// --- 0.1 Quantities, units and dimensional analysis -------------------------------------

export const motorwaySpeed = defineExercise({
  id: 'motorway-speed',
  title: 'Kilometres per hour to metres per second',
  equations: [],
  params: {
    v: { quantity: 'v', range: [40, 130], unit: 'km/h' },
  },
  prompt: (show) => `A car drives at ${show('v')}. What is its speed in metres per second?`,
  answer: { quantity: 'v', unit: 'm/s', compute: ({ v }) => v! },
  tolerance: 0.01,
  hints: [
    'Write the units as a fraction and multiply by 1 in a useful form: 1 km = 1000 m, 1 h = 3600 s.',
    'km/h × (1000 m / 1 km) × (1 h / 3600 s): the km and h cancel.',
  ],
  solution: (show, answer) => [
    `${show('v')} × (1000 m / 1 km) × (1 h / 3600 s) = ${show('v')} ÷ 3.6.`,
    `= ${answer}.`,
  ],
});

export const tyrePressure = defineExercise({
  id: 'tyre-pressure',
  title: 'A tyre gauge in psi',
  equations: [],
  params: {
    P: { quantity: 'P', range: [26, 42], unit: 'psi' },
  },
  prompt: (show) =>
    `A tyre gauge made for the US market reads ${show('P')}. What is that in kilopascals? ` +
    '(1 psi is one pound-force per square inch, 6894.757 Pa.)',
  answer: { quantity: 'P', unit: 'kPa', compute: ({ P }) => P! },
  tolerance: 0.01,
  hints: [
    'Multiply by the size of one psi in pascals, then divide by 1000 for kPa.',
    'Gauges read pressure above the atmosphere ("gauge pressure"); the conversion is the same.',
  ],
  solution: (show, answer) => [
    `${show('P')} × 6894.757 Pa/psi, then ÷ 1000 Pa/kPa.`,
    `= ${answer}.`,
  ],
});

// --- 0.2 Mechanics refresher ------------------------------------------------------------

export const tennisServe = defineExercise({
  id: 'tennis-serve-momentum',
  title: 'Momentum of a tennis serve',
  equations: ['momentum'],
  params: {
    m: { quantity: 'm', range: [56, 59], unit: 'g', decimals: 1 },
    v: { quantity: 'v', range: [150, 230], unit: 'km/h' },
  },
  prompt: (show) =>
    `A tennis ball of mass ${show('m')} leaves the racket at ${show('v')}. What is its momentum?`,
  answer: {
    quantity: 'p',
    unit: 'kg·m/s',
    compute: ({ m, v }) => momentum.solveFor('p', { m: m!, v: v! }),
  },
  tolerance: 0.01,
  hints: ['p = mv.', 'Use SI: mass in kg, speed in m/s (divide km/h by 3.6).'],
  solution: (show, answer) => [
    `Convert: m = ${show('m')} → kg, v = ${show('v')} → m/s.`,
    `p = m v = ${answer}.`,
  ],
});

export const brakingEnergy = defineExercise({
  id: 'braking-energy',
  title: 'Energy a car’s brakes must remove',
  equations: ['kinetic-energy'],
  params: {
    m: { quantity: 'm', range: [900, 2200], unit: 'kg' },
    v: { quantity: 'v', range: [30, 120], unit: 'km/h' },
  },
  prompt: (show) =>
    `A ${show('m')} car brakes to a stop from ${show('v')}. How much kinetic energy do the brakes ` +
    'turn into heat?',
  answer: {
    quantity: 'E',
    unit: 'kJ',
    compute: ({ m, v }) => kineticEnergy.solveFor('Ek', { m: m!, v: v! }),
  },
  tolerance: 0.01,
  hints: ['E_k = ½ m v².', 'Convert the speed to m/s first; the square makes this important.'],
  solution: (show, answer) => [
    `v = ${show('v')} ÷ 3.6 in m/s.`,
    `E_k = ½ × ${show('m')} × v² = ${answer}.`,
  ],
});

export const bouncingBall = defineExercise({
  id: 'bouncing-ball-force',
  title: 'The force of a bounce',
  equations: ['momentum', 'impulse'],
  params: {
    m: { quantity: 'm', range: [50, 450], unit: 'g' },
    v: { quantity: 'v', range: [2, 12], unit: 'm/s', decimals: 1 },
    t: { quantity: 't', range: [2, 10], unit: 'ms', decimals: 1 },
  },
  prompt: (show) =>
    `A ${show('m')} ball hits a wall head-on at ${show('v')} and bounces straight back at the same ` +
    `speed. It is in contact with the wall for ${show('t')}. What average force does it push on the wall with?`,
  answer: {
    quantity: 'F',
    unit: 'N',
    compute: ({ m, v, t }) => {
      // The momentum changes from +mv to −mv: the wall receives 2mv.
      const J = 2 * momentum.solveFor('p', { m: m!, v: v! });
      return impulse.solveFor('F', { J, t: t! });
    },
  },
  tolerance: 0.01,
  hints: [
    'How much does the ball’s momentum change? It goes from +mv to −mv.',
    'The wall receives the opposite change, 2mv. Average force = impulse / contact time.',
  ],
  solution: (show, answer) => [
    'Momentum change of the ball: −mv − (+mv) = −2mv. The wall receives +2mv.',
    `F = 2mv / Δt with m = ${show('m')}, v = ${show('v')}, Δt = ${show('t')}.`,
    `F = ${answer}. A gas molecule does the same thing, billions of times a second.`,
  ],
});

// --- 0.3 Probability and distributions --------------------------------------------------

export const diceAtLeast = defineExercise({
  id: 'dice-at-least',
  title: 'Rolling a high total',
  equations: [],
  params: {
    k: { quantity: 'N', range: [8, 11], unit: '1' },
  },
  prompt: (show) =>
    `You roll two fair six-sided dice. What is the probability that the total is at least ${show('k')}?`,
  answer: {
    quantity: 'prob',
    unit: '%',
    compute: ({ k }) => {
      const d = diceSumDistribution(2);
      return d.values.reduce((s, v, i) => s + (v >= k! ? d.probs[i]! : 0), 0);
    },
  },
  tolerance: 0.01,
  hints: [
    'There are 6 × 6 = 36 equally likely ordered outcomes.',
    'Count the ordered pairs with a total of 12, 11, 10, … down to your threshold.',
  ],
  solution: (show, answer) => [
    'Ways to make each total: 12 → 1, 11 → 2, 10 → 3, 9 → 4, 8 → 5.',
    `Add the ways for totals ≥ ${show('k')} and divide by 36: ${answer}.`,
  ],
});

export const diceSpread = defineExercise({
  id: 'dice-spread',
  title: 'How spread out is a sum of dice?',
  equations: [],
  params: {
    k: { quantity: 'N', range: [4, 40], unit: '1' },
  },
  prompt: (show) =>
    `You roll ${show('k')} fair six-sided dice and add them up. One die has variance 35/12. ` +
    'What is the standard deviation of the total?',
  answer: {
    quantity: 'num',
    unit: '1',
    compute: ({ k }) => Math.sqrt(diceSumMoments(k!).variance),
  },
  tolerance: 0.01,
  hints: [
    'For independent random numbers, variances add (standard deviations do not).',
    'Variance of the total = k × 35/12. Take the square root.',
  ],
  solution: (show, answer) => [
    `Variance of the total = ${show('k')} × 35/12.`,
    `Standard deviation = √(variance) = ${answer}: it grows only as √k, so the total gets relatively sharper.`,
  ],
});

/** Unit 0 exercises in teaching order. */
export const UNIT0_EXERCISES = [
  motorwaySpeed,
  tyrePressure,
  tennisServe,
  brakingEnergy,
  bouncingBall,
  diceAtLeast,
  diceSpread,
] as const;
