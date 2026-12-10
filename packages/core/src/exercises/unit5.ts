/** Unit 5 exercises. Answers go through the equation registry. */

import { defineExercise } from './define';
import {
  biotNumber,
  conductionResistance,
  fourierLaw,
  lumpedTimeConstant,
  meanSquaredDisplacement,
  newtonCooling,
  radiativeExchange,
  resistanceHeatFlow,
  stefanBoltzmann,
  stokesEinstein,
  thermalDiffusivity,
  wienDisplacement,
} from '../equations/unit5-radiation';

const C0 = 273.15;
const fmt = (x: number, digits = 3) => Number(x.toPrecision(digits)).toString();
const SUP: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};
/** 3 significant figures in scientific notation, e.g. 3.20 × 10⁶. */
const sci = (x: number) => {
  const [m, e] = x.toExponential(2).split('e');
  const exp = Number(e);
  if (exp === 0) return m!;
  return `${m} × 10${String(exp).replace(/./g, (ch) => SUP[ch] ?? ch)}`;
};

// --- 5.1 Conduction ---------------------------------------------------------------------

export const wallHeatLoss = defineExercise({
  id: 'wall-heat-loss',
  title: 'Heat loss through a wall',
  equations: ['fourier-law'],
  params: {
    L: { quantity: 'L', range: [10, 30], unit: 'cm', decimals: 0 },
    A: { quantity: 'A', range: [5, 20], unit: 'm²', decimals: 0 },
    dT: { quantity: 'T', range: [5, 30], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `A brick wall (k = 0.8 W/(m·K)) ${show('L')} thick and ${show('A')} in area has ` +
    `${show('dT')} of temperature difference across it. How much heat flows through it?`,
  answer: {
    quantity: 'Qdot',
    unit: 'W',
    compute: ({ L, A, dT }) => fourierLaw.solveFor('q', { k: 0.8, dT: dT!, L: L! }) * A!,
  },
  tolerance: 0.01,
  hints: ['Fourier: the flux is q = kΔT/L.', 'Multiply the flux by the area to get the heat flow.'],
  solution: (show, answer, v) => [
    `q = kΔT/L = 0.8 × ${v.dT!} / ${fmt(v.L!)} = ${fmt((0.8 * v.dT!) / v.L!)} W/m².`,
    `Q̇ = qA = ${answer} through ${show('A')}.`,
  ],
});

export const insulatedWall = defineExercise({
  id: 'insulated-wall',
  title: 'Insulating a wall',
  equations: ['conduction-resistance', 'resistance-heat-flow'],
  params: {
    L1: { quantity: 'L', range: [10, 25], unit: 'cm', decimals: 0 },
    L2: { quantity: 'L', range: [2, 15], unit: 'cm', decimals: 0 },
    dT: { quantity: 'T', range: [10, 30], unit: 'K', decimals: 0 },
  },
  prompt: (show) =>
    `A wall is ${show('L1')} of brick (k = 0.8 W/(m·K)) covered by ${show('L2')} of mineral ` +
    `wool (k = 0.04 W/(m·K)). With ${show('dT')} across it, what heat flux passes through each ` +
    'square metre?',
  answer: {
    quantity: 'qflux',
    unit: 'W/m²',
    compute: ({ L1, L2, dT }) => {
      const R1 = conductionResistance.solveFor('R', { L: L1!, k: 0.8, A: 1 });
      const R2 = conductionResistance.solveFor('R', { L: L2!, k: 0.04, A: 1 });
      return resistanceHeatFlow.solveFor('Qdot', { dT: dT!, R: R1 + R2 });
    },
  },
  tolerance: 0.01,
  hints: [
    'Each layer has resistance R = L/(kA); per square metre, take A = 1 m².',
    'The layers are in series, so the resistances add: Q̇ = ΔT/(R₁ + R₂).',
  ],
  solution: (_show, answer, v) => {
    const R1 = v.L1! / 0.8;
    const R2 = v.L2! / 0.04;
    return [
      `Brick: R₁ = ${fmt(v.L1!)}/0.8 = ${fmt(R1)} K/W. Wool: R₂ = ${fmt(v.L2!)}/0.04 = ${fmt(R2)} K/W.`,
      `q = ΔT/(R₁ + R₂) = ${v.dT!}/${fmt(R1 + R2)} = ${answer}. The thin wool layer does most of the work.`,
    ];
  },
});

export const materialDiffusivity = defineExercise({
  id: 'material-diffusivity',
  title: 'How fast does heat spread?',
  equations: ['thermal-diffusivity'],
  params: {
    k: { quantity: 'kth', range: [100, 400], unit: 'W/(m·K)', decimals: 0 },
    rho: { quantity: 'rho', range: [2000, 9000], unit: 'kg/m³', decimals: 0 },
    c: { quantity: 'cp', range: [380, 900], unit: 'J/(kg·K)', decimals: 0 },
  },
  prompt: (show) =>
    `A metal has thermal conductivity ${show('k')}, density ${show('rho')} and specific heat ` +
    `${show('c')}. What is its thermal diffusivity?`,
  answer: {
    quantity: 'alphaT',
    unit: 'mm²/s',
    compute: ({ k, rho, c }) => thermalDiffusivity.solveFor('alpha', { k: k!, rho: rho!, c: c! }),
  },
  tolerance: 0.01,
  hints: ['α = k/(ρc): conductivity over heat capacity per unit volume.', '1 m²/s = 10⁶ mm²/s.'],
  solution: (_show, answer, v) => [
    `ρc = ${v.rho!} × ${v.c!} = ${sci(v.rho! * v.c!)} J/(m³·K).`,
    `α = k/(ρc) = ${v.k!} / (${sci(v.rho! * v.c!)}) = ${sci(v.k! / (v.rho! * v.c!))} m²/s = ${answer}.`,
  ],
});

// --- 5.2 Convection and lumped cooling ---------------------------------------------------

export const coffeeCooling = defineExercise({
  id: 'coffee-cooling',
  title: 'Cooling coffee',
  equations: ['newton-cooling'],
  params: {
    T0: { quantity: 'T', range: [80, 95], unit: '°C', decimals: 0 },
    Tinf: { quantity: 'T', range: [18, 24], unit: '°C', decimals: 0 },
    tau: { quantity: 't', range: [20, 60], unit: 'min', decimals: 0 },
    t: { quantity: 't', range: [5, 40], unit: 'min', decimals: 0 },
  },
  prompt: (show) =>
    `Coffee poured at ${show('T0')} cools in a ${show('Tinf')} room with a time constant of ` +
    `${show('tau')}. What is its temperature after ${show('t')}?`,
  answer: {
    quantity: 'T',
    unit: '°C',
    compute: ({ T0, Tinf, tau, t }) =>
      newtonCooling.solveFor('T', { T0: T0!, Tinf: Tinf!, tau: tau!, t: t! }),
  },
  tolerance: 0.005,
  hints: [
    'Newton: the excess over room temperature decays as e^{−t/τ}.',
    'T = T∞ + (T₀ − T∞) e^{−t/τ}; work with the difference T₀ − T∞.',
  ],
  solution: (show, answer, v) => [
    `The excess starts at ${fmt(v.T0! - v.Tinf!)} K and is multiplied by e^{−${fmt(v.t! / 60)}/${fmt(v.tau! / 60)}} = ${fmt(Math.exp(-v.t! / v.tau!))}.`,
    `T = ${show('Tinf')} + ${fmt((v.T0! - v.Tinf!) * Math.exp(-v.t! / v.tau!))} K = ${answer}.`,
  ],
});

export const coolingWait = defineExercise({
  id: 'cooling-wait',
  title: 'When is it drinkable?',
  equations: ['newton-cooling'],
  params: {
    T0: { quantity: 'T', range: [85, 95], unit: '°C', decimals: 0 },
    T: { quantity: 'T', range: [55, 65], unit: '°C', decimals: 0 },
    tau: { quantity: 't', range: [20, 60], unit: 'min', decimals: 0 },
  },
  prompt: (show) =>
    `Tea at ${show('T0')} cools in a 20 °C room with a time constant of ${show('tau')}. ` +
    `How long until it reaches ${show('T')}?`,
  answer: {
    quantity: 't',
    unit: 'min',
    compute: ({ T0, T, tau }) =>
      newtonCooling.solveFor('t', { T: T!, T0: T0!, Tinf: C0 + 20, tau: tau! }),
  },
  tolerance: 0.01,
  hints: ['Solve T = T∞ + (T₀ − T∞)e^{−t/τ} for t.', 't = τ ln[(T₀ − T∞)/(T − T∞)].'],
  solution: (show, answer, v) => [
    `The excess must fall from ${fmt(v.T0! - C0 - 20)} K to ${fmt(v.T! - C0 - 20)} K, a factor of ${fmt((v.T0! - C0 - 20) / (v.T! - C0 - 20))}.`,
    `t = τ ln(${fmt((v.T0! - C0 - 20) / (v.T! - C0 - 20))}) = ${show('tau')} × ${fmt(Math.log((v.T0! - C0 - 20) / (v.T! - C0 - 20)))} = ${answer}.`,
  ],
});

export const steelBallBiot = defineExercise({
  id: 'steel-ball-biot',
  title: 'Can a steel ball be treated as lumped?',
  equations: ['biot-number'],
  params: {
    r: { quantity: 'L', range: [5, 50], unit: 'mm', decimals: 0 },
    h: { quantity: 'hconv', range: [20, 500], unit: 'W/(m²·K)', decimals: 0 },
  },
  prompt: (show) =>
    `A steel ball (k = 45 W/(m·K)) of radius ${show('r')} is quenched in a fluid with ` +
    `h = ${show('h')}. What is its Biot number? (For a sphere the characteristic length ` +
    'V/A is r/3.)',
  answer: {
    quantity: 'Bi',
    unit: '1',
    compute: ({ r, h }) => biotNumber.solveFor('Bi', { h: h!, L: r! / 3, k: 45 }),
  },
  tolerance: 0.01,
  hints: ['Bi = hL_c/k with L_c = V/A.', 'For a sphere V/A = (4/3 πr³)/(4πr²) = r/3.'],
  solution: (_show, answer, v) => [
    `L_c = r/3 = ${fmt((v.r! / 3) * 1000)} mm.`,
    `Bi = hL_c/k = ${v.h!} × ${fmt(v.r! / 3)} / 45 = ${answer}. ${(v.h! * v.r!) / 3 / 45 < 0.1 ? 'Below 0.1: lumped cooling is a good model.' : 'Above 0.1: the inside lags the surface; the lumped model is too crude.'}`,
  ],
});

export const sphereTimeConstant = defineExercise({
  id: 'sphere-time-constant',
  title: 'Time constant of a copper sphere',
  equations: ['lumped-time-constant'],
  params: {
    r: { quantity: 'L', range: [2, 20], unit: 'mm', decimals: 0 },
    h: { quantity: 'hconv', range: [10, 200], unit: 'W/(m²·K)', decimals: 0 },
  },
  prompt: (show) =>
    `A copper sphere (ρ = 8960 kg/m³, c = 385 J/(kg·K)) of radius ${show('r')} cools in a ` +
    `fluid with h = ${show('h')}. What is its lumped time constant?`,
  answer: {
    quantity: 't',
    unit: 's',
    compute: ({ r, h }) => {
      const V = (4 / 3) * Math.PI * r! ** 3;
      const A = 4 * Math.PI * r! ** 2;
      return lumpedTimeConstant.solveFor('tau', { C: 8960 * 385 * V, h: h!, A });
    },
  },
  tolerance: 0.01,
  hints: ['τ = C/(hA) with C = ρcV.', 'For a sphere V/A = r/3, so τ = ρcr/(3h).'],
  solution: (_show, answer, v) => [
    `τ = ρcV/(hA) = ρc r/(3h) = 8960 × 385 × ${fmt(v.r!)} / (3 × ${v.h!}) = ${answer}.`,
    'Copper conducts so well (k ≈ 400 W/(m·K)) that Bi is tiny: the lumped model is excellent.',
  ],
});

// --- 5.3 Radiation ----------------------------------------------------------------------------

export const starPeak = defineExercise({
  id: 'star-peak',
  title: 'Colour of a star',
  equations: ['wien-displacement'],
  params: { T: { quantity: 'T', range: [3000, 30000], unit: 'K', decimals: 0 } },
  prompt: (show) =>
    `A star's surface is at ${show('T')}. At what wavelength does its spectrum (per unit ` +
    'wavelength) peak?',
  answer: {
    quantity: 'lambda',
    unit: 'nm',
    compute: ({ T }) => wienDisplacement.solveFor('lambda', { T: T! }),
  },
  tolerance: 0.01,
  hints: ['Wien: λ_max T = b ≈ 2.898 × 10⁻³ m·K.'],
  solution: (show, answer) => [
    `λ_max = b/T = 2.898 × 10⁻³ m·K / ${show('T')} = ${answer}.`,
    'Visible light spans about 380–750 nm: hotter stars peak in the blue or ultraviolet.',
  ],
});

export const surfaceTemperature = defineExercise({
  id: 'surface-temperature',
  title: 'Temperature from radiated power',
  equations: ['stefan-boltzmann'],
  params: { j: { quantity: 'j', range: [5, 100], unit: 'MW/m²', decimals: 0 } },
  prompt: (show) => `A black-body surface radiates ${show('j')}. What is its temperature?`,
  answer: {
    quantity: 'T',
    unit: 'K',
    compute: ({ j }) => stefanBoltzmann.solveFor('T', { j: j! }),
  },
  tolerance: 0.01,
  hints: ['j = σT⁴ with σ = 5.670 × 10⁻⁸ W/(m²·K⁴).', 'T = (j/σ)^{1/4}.'],
  solution: (_show, answer, v) => [
    `j/σ = ${sci(v.j!)} / (5.670 × 10⁻⁸) = ${sci(v.j! / 5.670_374_419e-8)} K⁴.`,
    `T = (j/σ)^{1/4} = ${answer}.`,
  ],
});

export const bodyRadiation = defineExercise({
  id: 'body-radiation',
  title: 'Radiating to a cold room',
  equations: ['radiative-exchange'],
  params: {
    A: { quantity: 'A', range: [1.4, 2], unit: 'm²', decimals: 1 },
    Ts: { quantity: 'T', range: [31, 35], unit: '°C', decimals: 0 },
    Tsur: { quantity: 'T', range: [5, 22], unit: '°C', decimals: 0 },
  },
  prompt: (show) =>
    `Bare skin (ε = 0.97) at ${show('Ts')}, with ${show('A')} exposed, faces walls at ` +
    `${show('Tsur')}. What net power does it radiate to them?`,
  answer: {
    quantity: 'Qdot',
    unit: 'W',
    compute: ({ A, Ts, Tsur }) =>
      radiativeExchange.solveFor('Qdot', { eps: 0.97, A: A!, T: Ts!, Tsur: Tsur! }),
  },
  tolerance: 0.01,
  hints: [
    'Q̇ = εσA(T⁴ − T_sur⁴), with both temperatures in kelvin.',
    'Do not use the difference of the temperatures: radiation goes as T⁴.',
  ],
  solution: (show, answer, v) => [
    `In kelvin: T = ${fmt(v.Ts!, 5)} K, T_sur = ${fmt(v.Tsur!, 5)} K.`,
    `Q̇ = 0.97 × 5.670 × 10⁻⁸ × ${show('A')} × (${fmt(v.Ts!, 5)}⁴ − ${fmt(v.Tsur!, 5)}⁴) = ${answer}.`,
  ],
});

// --- 5.4 Diffusion and Brownian motion ------------------------------------------------------

export const beadDiffusion = defineExercise({
  id: 'bead-diffusion',
  title: 'Diffusion of a bead in water',
  equations: ['stokes-einstein'],
  params: {
    r: { quantity: 'L', range: [0.1, 2], unit: 'µm', decimals: 2 },
    T: { quantity: 'T', range: [15, 37], unit: '°C', decimals: 0 },
  },
  prompt: (show) =>
    `A bead of radius ${show('r')} is suspended in water (η = 0.89 mPa·s) at ${show('T')}. ` +
    'What is its diffusion coefficient?',
  answer: {
    quantity: 'Dcoef',
    unit: 'µm²/s',
    compute: ({ r, T }) => stokesEinstein.solveFor('D', { T: T!, eta: 0.89e-3, r: r! }),
  },
  tolerance: 0.01,
  hints: ['Stokes–Einstein: D = k_BT/(6πηr).', 'Use kelvin; 1 m²/s = 10¹² µm²/s.'],
  solution: (_show, answer, v) => [
    `ζ = 6πηr = 6π × 0.89 × 10⁻³ × ${sci(v.r!)} = ${sci(6 * Math.PI * 0.89e-3 * v.r!)} kg/s.`,
    `D = k_BT/ζ = 1.381 × 10⁻²³ × ${fmt(v.T!, 5)} / (${sci(6 * Math.PI * 0.89e-3 * v.r!)}) = ${answer}.`,
  ],
});

export const wanderTime = defineExercise({
  id: 'wander-time',
  title: 'How long to wander away?',
  equations: ['mean-squared-displacement'],
  params: {
    D: { quantity: 'Dcoef', range: [0.2, 2], unit: 'µm²/s', decimals: 1 },
    x: { quantity: 'L', range: [5, 20], unit: 'µm', decimals: 0 },
  },
  prompt: (show) =>
    `Under a microscope (two dimensions) a bead diffuses with D = ${show('D')}. After how long ` +
    `is its root-mean-square distance from the start ${show('x')}?`,
  answer: {
    quantity: 't',
    unit: 's',
    compute: ({ D, x }) => meanSquaredDisplacement.solveFor('t', { r2: x! ** 2, d: 2, D: D! }),
  },
  tolerance: 0.01,
  hints: [
    '⟨r²⟩ = 2dDt with d = 2 in the image plane.',
    'Set ⟨r²⟩ equal to the square of the distance: t = x²/(4D).',
  ],
  solution: (show, answer, v) => [
    `⟨r²⟩ = (${show('x')})² = ${fmt(v.x! ** 2 * 1e12)} µm².`,
    `t = ⟨r²⟩/(4D) = ${fmt(v.x! ** 2 * 1e12)} / (4 × ${fmt(v.D! * 1e12)}) = ${answer}. Twice as far takes four times as long.`,
  ],
});

export const UNIT5_EXERCISES = [
  wallHeatLoss,
  insulatedWall,
  materialDiffusivity,
  coffeeCooling,
  coolingWait,
  steelBallBiot,
  sphereTimeConstant,
  starPeak,
  surfaceTemperature,
  bodyRadiation,
  beadDiffusion,
  wanderTime,
] as const;
