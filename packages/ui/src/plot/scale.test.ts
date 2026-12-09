import { describe, expect, it } from 'vitest';
import { niceDomain, niceTicks } from './scale';

describe('niceTicks', () => {
  it('gives round ticks across the range', () => {
    expect(niceTicks(0, 10, 5)).toEqual([0, 2, 4, 6, 8, 10]);
  });

  it('terminates when the span is tiny next to the values', () => {
    const ticks = niceTicks(300, 300 + 3e-11, 5);
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks.length).toBeLessThan(30);
  });

  it('copes with non-finite bounds', () => {
    expect(niceTicks(0, Infinity)).toEqual([0]);
    expect(niceTicks(NaN, 1)).toEqual([]);
  });
});

describe('niceDomain', () => {
  it('treats rounding noise on a constant as no span', () => {
    const [lo, hi] = niceDomain([300, 299.99999999997, 300.00000000002]);
    expect(lo).toBeLessThan(300);
    expect(hi).toBeGreaterThan(300);
    expect(hi - lo).toBeGreaterThan(10);
  });
});
