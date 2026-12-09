/**
 * Dice sums (curriculum 0.3): the simplest place to see a distribution emerge from random
 * events, and to see the central limit theorem turn it into a Gaussian.
 */

import type { Rng } from '../numerics/rng';

export interface DiscreteDistribution {
  /** Possible values, ascending. */
  values: number[];
  /** Probability of each value (sums to 1). */
  probs: number[];
}

/** Exact distribution of the sum of `k` fair dice with `sides` faces (by convolution). */
export function diceSumDistribution(k: number, sides = 6): DiscreteDistribution {
  if (!Number.isInteger(k) || k < 1) throw new Error('need at least one die');
  let probs = [1];
  for (let d = 0; d < k; d++) {
    const next = new Array<number>(probs.length + sides - 1).fill(0);
    for (let i = 0; i < probs.length; i++)
      for (let f = 0; f < sides; f++) next[i + f]! += probs[i]! / sides;
    probs = next;
  }
  return { values: probs.map((_, i) => k + i), probs };
}

/** Mean and variance of the sum of k fair dice: k(s+1)/2 and k(s²−1)/12. */
export function diceSumMoments(k: number, sides = 6): { mean: number; variance: number } {
  return { mean: (k * (sides + 1)) / 2, variance: (k * (sides * sides - 1)) / 12 };
}

export function rollDice(rng: Rng, k: number, sides = 6): number {
  let s = 0;
  for (let i = 0; i < k; i++) s += 1 + rng.int(sides);
  return s;
}

/** The Gaussian (normal) probability density. */
export function gaussianPdf(x: number, mean: number, sd: number): number {
  const z = (x - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

/** Mean and (population) variance of a discrete distribution. */
export function distributionMoments(d: DiscreteDistribution): { mean: number; variance: number } {
  let mean = 0;
  for (let i = 0; i < d.values.length; i++) mean += d.values[i]! * d.probs[i]!;
  let variance = 0;
  for (let i = 0; i < d.values.length; i++) variance += (d.values[i]! - mean) ** 2 * d.probs[i]!;
  return { mean, variance };
}
