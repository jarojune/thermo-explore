import { describe, expect, it } from 'vitest';
import {
  diceSumDistribution,
  diceSumMoments,
  distributionMoments,
  gaussianPdf,
  rollDice,
} from './dice';
import { createRng } from '../numerics/rng';
import { adaptiveSimpson } from '../numerics/quadrature';

describe('dice sums @concept:probability-and-distributions', () => {
  it('two dice: 7 is the most likely total, with probability 6/36', () => {
    const d = diceSumDistribution(2);
    expect(d.values[0]).toBe(2);
    expect(d.values.at(-1)).toBe(12);
    expect(d.probs[5]).toBeCloseTo(6 / 36, 15);
    expect(d.probs[0]).toBeCloseTo(1 / 36, 15);
  });

  it('probabilities sum to 1 and moments match k(s+1)/2 and k(s²−1)/12', () => {
    for (const [k, s] of [
      [1, 6],
      [3, 6],
      [10, 6],
      [4, 20],
      [7, 2],
    ] as const) {
      const d = diceSumDistribution(k, s);
      expect(d.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      const m = distributionMoments(d);
      const exact = diceSumMoments(k, s);
      expect(m.mean).toBeCloseTo(exact.mean, 10);
      expect(m.variance).toBeCloseTo(exact.variance, 10);
    }
  });

  it('sampled rolls agree with the exact distribution (law of large numbers)', () => {
    const rng = createRng(3);
    const k = 3;
    const n = 60_000;
    const counts = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      const s = rollDice(rng, k);
      counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    const d = diceSumDistribution(k);
    // chi-square with 15 degrees of freedom: 99.9th percentile ≈ 37.7
    let chi2 = 0;
    d.values.forEach((v, i) => {
      const expected = n * d.probs[i]!;
      chi2 += ((counts.get(v) ?? 0) - expected) ** 2 / expected;
    });
    expect(chi2).toBeLessThan(37.7);
  });

  it('the sum of many dice approaches a Gaussian (central limit theorem)', () => {
    const maxGap = (k: number) => {
      const d = diceSumDistribution(k);
      const { mean, variance } = diceSumMoments(k);
      const sd = Math.sqrt(variance);
      let gap = 0;
      d.values.forEach((v, i) => {
        gap = Math.max(gap, Math.abs(d.probs[i]! - gaussianPdf(v, mean, sd)) * sd);
      });
      return gap;
    };
    expect(maxGap(30)).toBeLessThan(maxGap(3));
    expect(maxGap(30)).toBeLessThan(0.005);
  });

  it('the Gaussian density integrates to 1 with 68 % within one standard deviation', () => {
    expect(adaptiveSimpson((x) => gaussianPdf(x, 2, 0.5), -6, 10, 1e-12)).toBeCloseTo(1, 10);
    expect(adaptiveSimpson((x) => gaussianPdf(x, 2, 0.5), 1.5, 2.5, 1e-12)).toBeCloseTo(
      0.682_689,
      6,
    );
  });
});
