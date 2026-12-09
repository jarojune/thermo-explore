/** Unit 2 exercises. Answers go through the equation registry. */

import { defineExercise } from './define';
import {
  adiabaticRelation,
  boltzmannEntropy,
  carnotEfficiency,
  clausiusEntropy,
  conductionHeatFlow,
  einsteinMultiplicity,
  equilibriumTemperature,
  firstLaw,
  freeExpansionEntropy,
  idealGasInternalEnergy,
  isothermalEntropyChange,
  isothermalWork,
  mayerRelation,
  ottoEfficiency,
  refrigeratorCop,
  thermalRelaxationTime,
} from '../equations/unit2-laws';
import { R } from '../constants/constants';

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

// --- 2.2 Heat and work ------------------------------------------------------------------

export const isothermalCompressionWork = defineExercise({
  id: 'isothermal-compression-work',
  title: 'Squeezing a gas at constant temperature',
  equations: ['isothermal-work'],
  params: {
    n: { quantity: 'n', range: [0.2, 3], unit: 'mol', decimals: 1 },
    T: { quantity: 'T', range: [270, 400], unit: 'K' },
    V1: { quantity: 'V', range: [10, 30], unit: 'L' },
    r: { quantity: 'num', range: [2, 5], unit: '1', decimals: 1 },
  },
  prompt: (show) =>
    `${show('n')} of an ideal gas at ${show('T')} is compressed slowly from ${show('V1')} to ` +
    `1/${show('r')} of that volume, in good thermal contact with its surroundings so its ` +
    'temperature stays fixed. How much work does the piston do on the gas?',
  answer: {
    quantity: 'W',
    unit: 'J',
    compute: ({ n, T, V1, r }) =>
      isothermalWork.solveFor('W', { n: n!, T: T!, V1: V1!, V2: V1! / r! }),
  },
  tolerance: 0.01,
  hints: [
    'W = −∫P dV, with P = nRT/V all the way because T stays fixed.',
    'The integral gives W = −nRT ln(V₂/V₁). Compression has V₂ < V₁, so W > 0: work is done on the gas.',
  ],
  solution: (show, answer) => [
    'W = −∫P dV = −nRT ∫dV/V = −nRT ln(V₂/V₁).',
    `With V₂/V₁ = 1/${show('r')}: W = nRT ln ${show('r')} = ${answer}.`,
    'The gas’s energy does not change (T is fixed), so the same amount leaves as heat.',
  ],
});

export const adiabaticCompressionWork = defineExercise({
  id: 'adiabatic-compression-work',
  title: 'Work that only warms',
  equations: ['ideal-gas-internal-energy', 'first-law'],
  params: {
    n: { quantity: 'n', range: [0.5, 3], unit: 'mol', decimals: 1 },
    T1: { quantity: 'T', range: [280, 320], unit: 'K' },
    T2: { quantity: 'T', range: [400, 700], unit: 'K' },
  },
  prompt: (show) =>
    `${show('n')} of a diatomic ideal gas (f = 5) is compressed in an insulated cylinder, so no ` +
    `heat crosses its walls. Its temperature rises from ${show('T1')} to ${show('T2')}. How much ` +
    'work was done on it?',
  answer: {
    quantity: 'W',
    unit: 'J',
    compute: ({ n, T1, T2 }) => {
      const U = (T: number) => idealGasInternalEnergy.solveFor('U', { f: 5, n: n!, T });
      return firstLaw.solveFor('W', { dU: U(T2!) - U(T1!), Q: 0 });
    },
  },
  tolerance: 0.01,
  hints: [
    'Insulated means Q = 0, so the first law says W = ΔU.',
    'For an ideal gas U = (f/2) nRT, so ΔU = (5/2) nR ΔT.',
  ],
  solution: (show, answer) => [
    'No heat crosses: Q = 0, so W = ΔU.',
    `ΔU = (5/2) nR (T₂ − T₁) with T₂ − T₁ = ${show('T2')} − ${show('T1')}.`,
    `W = ${answer}.`,
  ],
});

// --- 2.3 First law ----------------------------------------------------------------------

export const firstLawBalance = defineExercise({
  id: 'first-law-balance',
  title: 'Balancing the books',
  equations: ['first-law'],
  params: {
    Q: { quantity: 'Q', range: [500, 3000], unit: 'J' },
    Wby: { quantity: 'W', range: [100, 450], unit: 'J' },
  },
  prompt: (show) =>
    `A gas absorbs ${show('Q')} of heat while pushing a piston out, doing ${show('Wby')} of work ` +
    'on its surroundings. By how much does its internal energy change?',
  answer: {
    quantity: 'U',
    unit: 'J',
    significant: 4,
    compute: ({ Q, Wby }) => firstLaw.solveFor('dU', { Q: Q!, W: -Wby! }),
  },
  tolerance: 0.002,
  hints: [
    'ΔU = Q + W, where W is the work done ON the gas.',
    'The gas does work on its surroundings, so the work done on it is negative.',
  ],
  solution: (show, answer) => [
    `Work done on the gas: W = −${show('Wby')}.`,
    `ΔU = Q + W = ${show('Q')} − ${show('Wby')} = ${answer}.`,
  ],
});

export const twoPathsHeat = defineExercise({
  id: 'two-paths-heat',
  title: 'Same ends, different heat',
  equations: ['first-law'],
  params: {
    QA: { quantity: 'Q', range: [2000, 5000], unit: 'J' },
    WA: { quantity: 'W', range: [500, 1500], unit: 'J' },
    WB: { quantity: 'W', range: [1600, 3000], unit: 'J' },
  },
  prompt: (show) =>
    `Along path A a gas takes in ${show('QA')} of heat and does ${show('WA')} of work on its ` +
    `surroundings. Along path B, between the same two states, it does ${show('WB')} of work. ` +
    'How much heat does it take in along path B?',
  answer: {
    quantity: 'Q',
    unit: 'J',
    significant: 4,
    compute: ({ QA, WA, WB }) => {
      const dU = firstLaw.solveFor('dU', { Q: QA!, W: -WA! });
      return firstLaw.solveFor('Q', { dU, W: -WB! });
    },
  },
  tolerance: 0.002,
  hints: [
    'U is a state function: ΔU is the same along both paths.',
    'Find ΔU from path A, then use ΔU = Q + W on path B.',
  ],
  solution: (show, answer) => [
    `Path A: ΔU = Q + W = ${show('QA')} − ${show('WA')}.`,
    `Path B: Q = ΔU − W = ΔU + ${show('WB')} = ${answer}.`,
    'The extra work on path B had to be paid for with extra heat.',
  ],
});

// --- 2.4 Processes and heat capacities -------------------------------------------------

export const isobaricHeat = defineExercise({
  id: 'isobaric-heat',
  title: 'Heating at constant pressure',
  equations: ['mayer-relation'],
  params: {
    n: { quantity: 'n', range: [0.5, 4], unit: 'mol', decimals: 1 },
    dT: { quantity: 'T', range: [10, 120], unit: 'K' },
  },
  prompt: (show) =>
    `${show('n')} of helium (a monatomic ideal gas, C_V,m = 3R/2) is warmed by ${show('dT')} in a ` +
    'cylinder with a freely sliding piston, so its pressure stays constant. How much heat does it take?',
  answer: {
    quantity: 'Q',
    unit: 'J',
    compute: ({ n, dT }) => n! * mayerRelation.solveFor('Cp', { Cv: 1.5 * R.value }) * dT!,
  },
  tolerance: 0.01,
  hints: [
    'At constant pressure Q = n C_P,m ΔT.',
    'Mayer: C_P,m = C_V,m + R = 5R/2 for a monatomic gas. The extra R pays for the work of expanding.',
  ],
  solution: (show, answer) => [
    'C_P,m = C_V,m + R = 3R/2 + R = 5R/2 ≈ 20.8 J/(mol·K).',
    `Q = n C_P,m ΔT = ${show('n')} × 20.8 J/(mol·K) × ${show('dT')} = ${answer}.`,
  ],
});

export const adiabaticPressure = defineExercise({
  id: 'adiabatic-pressure',
  title: 'Pressure after a quick squeeze',
  equations: ['adiabatic-relation'],
  params: {
    P1: { quantity: 'P', range: [90, 110], unit: 'kPa' },
    r: { quantity: 'num', range: [2, 10], unit: '1', decimals: 1 },
  },
  prompt: (show) =>
    `Air (γ = 1.4) at ${show('P1')} is compressed reversibly and adiabatically to 1/${show('r')} of ` +
    'its volume. What is its pressure now?',
  answer: {
    quantity: 'P',
    unit: 'kPa',
    compute: ({ P1, r }) =>
      adiabaticRelation.solveFor('P2', { P1: P1!, V1: 1, V2: 1 / r!, gamma: 1.4 }),
  },
  tolerance: 0.01,
  hints: [
    'Along a reversible adiabat PV^γ stays constant.',
    'So P₂ = P₁ (V₁/V₂)^γ, which beats the isothermal P₁ (V₁/V₂): the gas also heats up.',
  ],
  solution: (show, answer) => [
    `P₂ = P₁ (V₁/V₂)^γ = ${show('P1')} × ${show('r')}^1.4 = ${answer}.`,
    `An isothermal squeeze would give only ${show('r')} times the pressure.`,
  ],
});

// --- 2.5 Entropy and irreversibility ----------------------------------------------------

export const heatFlowEntropy = defineExercise({
  id: 'heat-flow-entropy',
  title: 'Entropy made by heat flowing',
  equations: ['clausius-entropy'],
  params: {
    Q: { quantity: 'Q', range: [500, 5000], unit: 'J' },
    Th: { quantity: 'T', range: [400, 700], unit: 'K' },
    Tc: { quantity: 'T', range: [250, 350], unit: 'K' },
  },
  prompt: (show) =>
    `${show('Q')} of heat leaks from a large reservoir at ${show('Th')} into another at ` +
    `${show('Tc')}. Both are so large their temperatures do not change. By how much does the ` +
    'entropy of the universe rise?',
  answer: {
    quantity: 'S',
    unit: 'J/K',
    compute: ({ Q, Th, Tc }) =>
      clausiusEntropy.solveFor('dS', { Q: Q!, T: Tc! }) +
      clausiusEntropy.solveFor('dS', { Q: -Q!, T: Th! }),
  },
  tolerance: 0.01,
  hints: [
    'Each reservoir’s entropy changes by Q/T, with Q the heat into it.',
    'The hot one loses Q at T_h; the cold one gains Q at T_c. Add them.',
  ],
  solution: (show, answer) => [
    `Hot reservoir: ΔS = −Q/T_h = −${show('Q')}/${show('Th')}.`,
    `Cold reservoir: ΔS = +Q/T_c = ${show('Q')}/${show('Tc')}.`,
    `Total: Q(1/T_c − 1/T_h) = ${answer}, positive because T_c < T_h.`,
  ],
});

export const isothermalExpansionEntropy = defineExercise({
  id: 'isothermal-expansion-entropy',
  title: 'Entropy of a slow expansion',
  equations: ['isothermal-entropy-change'],
  params: {
    n: { quantity: 'n', range: [0.5, 5], unit: 'mol', decimals: 1 },
    r: { quantity: 'num', range: [1.5, 6], unit: '1', decimals: 1 },
  },
  prompt: (show) =>
    `${show('n')} of an ideal gas expands slowly at constant temperature until its volume is ` +
    `${show('r')} times larger. By how much does its entropy change?`,
  answer: {
    quantity: 'S',
    unit: 'J/K',
    compute: ({ n, r }) => isothermalEntropyChange.solveFor('dS', { n: n!, V1: 1, V2: r! }),
  },
  tolerance: 0.01,
  hints: [
    'At constant T the gas takes in heat Q = nRT ln(V₂/V₁) reversibly.',
    'ΔS = Q/T: the temperature cancels.',
  ],
  solution: (show, answer) => [
    'Q_rev = nRT ln(V₂/V₁), so ΔS = Q_rev/T = nR ln(V₂/V₁).',
    `ΔS = ${show('n')} × 8.314 J/(mol·K) × ln ${show('r')} = ${answer}.`,
  ],
});

// --- 2.6 Entropy as counting ------------------------------------------------------------

export const einsteinCount = defineExercise({
  id: 'einstein-count',
  title: 'Counting microstates',
  equations: ['einstein-multiplicity'],
  params: {
    N: { quantity: 'N', range: [3, 8], unit: '1', decimals: 0 },
    q: { quantity: 'num', range: [2, 8], unit: '1', decimals: 0 },
  },
  prompt: (show) =>
    `In how many ways can ${show('q')} identical quanta of energy be shared among ${show('N')} ` +
    'oscillators?',
  answer: {
    quantity: 'Omega',
    unit: '1',
    significant: 6,
    compute: ({ N, q }) => Math.round(einsteinMultiplicity.solveFor('Omega', { N: N!, q: q! })),
  },
  tolerance: 1e-6,
  hints: [
    'Write the quanta as dots and separate the oscillators with N − 1 dividers.',
    'Every arrangement of q dots and N − 1 dividers in a row is one microstate: choose which q of the q + N − 1 places hold dots.',
  ],
  solution: (show, answer) => [
    `Ω = (q + N − 1)! / (q! (N − 1)!) with q = ${show('q')}, N = ${show('N')}.`,
    `Ω = ${answer}.`,
  ],
});

export const freeExpansionDS = defineExercise({
  id: 'free-expansion-ds',
  title: 'Entropy of a free expansion',
  equations: ['free-expansion-entropy', 'boltzmann-entropy'],
  params: {
    n: { quantity: 'n', range: [0.1, 2], unit: 'mol', decimals: 2 },
    r: { quantity: 'num', range: [2, 10], unit: '1', decimals: 0 },
  },
  prompt: (show) =>
    `A partition holding ${show('n')} of an ideal gas in one corner of an insulated box is ` +
    `removed, and the gas fills a volume ${show('r')} times larger. No work is done and no heat ` +
    'flows. By how much does its entropy change?',
  answer: {
    quantity: 'S',
    unit: 'J/K',
    compute: ({ n, r }) =>
      freeExpansionEntropy.solveFor('dS', { N: n! * 6.022_140_76e23, V1: 1, V2: r! }),
  },
  tolerance: 0.01,
  hints: [
    'No heat flows, but entropy is a state function: any path between the same states gives the same ΔS.',
    'Each particle has r times as many places to be, so Ω grows by r^N and ΔS = N k_B ln r = nR ln r.',
  ],
  solution: (show, answer) => [
    'Ω grows by a factor r^N, so ΔS = k_B ln r^N = N k_B ln r = nR ln r.',
    `ΔS = ${show('n')} × 8.314 J/(mol·K) × ln ${show('r')} = ${answer}.`,
    'The reversible isothermal expansion between the same states gives the same answer, with heat.',
  ],
});

// --- 2.7 Heat engines -------------------------------------------------------------------

export const carnotLimit = defineExercise({
  id: 'carnot-limit',
  title: 'The best a power station can do',
  equations: ['carnot-efficiency'],
  params: {
    Th: { quantity: 'T', range: [450, 650], unit: '°C' },
    Tc: { quantity: 'T', range: [15, 40], unit: '°C' },
  },
  prompt: (show) =>
    `A steam turbine takes steam at ${show('Th')} and rejects heat to river water at ${show('Tc')}. ` +
    'What is the highest efficiency it could possibly have?',
  answer: {
    quantity: 'eta',
    unit: '%',
    compute: ({ Th, Tc }) => carnotEfficiency.solveFor('eta', { Th: Th!, Tc: Tc! }),
  },
  tolerance: 0.01,
  hints: ['η ≤ 1 − T_c/T_h, with both temperatures in kelvin.'],
  solution: (show, answer) => [
    `In kelvin: T_h = ${show('Th')} + 273.15 K, T_c = ${show('Tc')} + 273.15 K.`,
    `η_C = 1 − T_c/T_h = ${answer}. Real stations reach about two thirds of this.`,
  ],
});

export const ottoEngine = defineExercise({
  id: 'otto-engine',
  title: 'A petrol engine’s ideal efficiency',
  equations: ['otto-efficiency'],
  params: {
    r: { quantity: 'ratio', range: [6, 12], unit: '1', decimals: 1 },
  },
  prompt: (show) =>
    `An engine has a compression ratio of ${show('r')}. Treating it as an ideal Otto cycle in air ` +
    '(γ = 1.4), what is its efficiency?',
  answer: {
    quantity: 'eta',
    unit: '%',
    compute: ({ r }) => ottoEfficiency.solveFor('eta', { r: r!, gamma: 1.4 }),
  },
  tolerance: 0.01,
  hints: ['η = 1 − r^(1−γ): only the compression ratio and the gas matter.'],
  solution: (show, answer) => [`η = 1 − ${show('r')}^(−0.4) = ${answer}.`],
});

export const fridgeCop = defineExercise({
  id: 'fridge-cop',
  title: 'How good can a freezer be?',
  equations: ['refrigerator-cop'],
  params: {
    Tc: { quantity: 'T', range: [-25, -10], unit: '°C' },
    Th: { quantity: 'T', range: [18, 30], unit: '°C' },
  },
  prompt: (show) =>
    `A freezer keeps its inside at ${show('Tc')} in a kitchen at ${show('Th')}. What is the ` +
    'largest coefficient of performance (heat removed per joule of work) it could have?',
  answer: {
    quantity: 'COP',
    unit: '1',
    compute: ({ Tc, Th }) => refrigeratorCop.solveFor('COP', { Tc: Tc!, Th: Th! }),
  },
  tolerance: 0.01,
  hints: ['COP_R ≤ T_c/(T_h − T_c), in kelvin. It can be well above 1.'],
  solution: (show, answer) => [
    `T_c = ${show('Tc')} + 273.15 K; T_h − T_c is the same in K and °C.`,
    `COP_R = T_c/(T_h − T_c) = ${answer}.`,
  ],
});

// --- 2.8 Third law ----------------------------------------------------------------------

export const oneQuantumEntropy = defineExercise({
  id: 'one-quantum-entropy',
  title: 'The first step up from zero',
  equations: ['einstein-multiplicity', 'boltzmann-entropy'],
  params: {
    N: { quantity: 'N', range: [10, 10000], unit: '1', decimals: 0 },
  },
  prompt: (show) =>
    `An Einstein solid of ${show('N')} oscillators holds no quanta at all; then it absorbs exactly ` +
    'one. What is its entropy now?',
  answer: {
    quantity: 'S',
    unit: 'J/K',
    compute: ({ N }) =>
      boltzmannEntropy.solveFor('S', {
        Omega: einsteinMultiplicity.solveFor('Omega', { N: N!, q: 1 }),
      }),
  },
  tolerance: 0.01,
  hints: [
    'With no quanta there is one microstate, so S = k_B ln 1 = 0.',
    'One quantum can sit on any of the N oscillators: Ω = N.',
  ],
  solution: (show, answer) => [
    `Ω(N, 1) = N = ${show('N')}.`,
    `S = k_B ln N = ${answer}: tiny, but no longer zero.`,
  ],
});

export const UNIT2_EXERCISES = [
  ironInWater,
  thermometerDisturbance,
  coolingTimeConstant,
  contactHeatFlow,
  isothermalCompressionWork,
  adiabaticCompressionWork,
  firstLawBalance,
  twoPathsHeat,
  isobaricHeat,
  adiabaticPressure,
  heatFlowEntropy,
  isothermalExpansionEntropy,
  einsteinCount,
  freeExpansionDS,
  carnotLimit,
  ottoEngine,
  fridgeCop,
  oneQuantumEntropy,
] as const;
