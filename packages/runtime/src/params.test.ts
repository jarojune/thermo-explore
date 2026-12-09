import { describe, expect, it } from 'vitest';
import { NOBLE_GAS_MASS_U, constants } from '@thermo/core';
import { getEngine } from './driver';
import { MAX_TIME_SCALE, timeScale } from './params';

describe('timeScale', () => {
  const lab = getEngine('particle-lab');
  it('is 1 at the defaults and compensates smaller timesteps', () => {
    expect(timeScale(lab, {})).toBe(1);
    const he = NOBLE_GAS_MASS_U.He * constants.m_u.value;
    expect(timeScale(lab, { m: he })).toBeCloseTo(
      lab.timestep({ ...defaults() }) / lab.timestep({ ...defaults(), m: he }),
      9,
    );
    expect(timeScale(lab, { m: he })).toBeGreaterThan(3);
  });
  it('is capped', () => {
    expect(timeScale(lab, { m: 4 * constants.m_u.value, d: 1.7e-10, T: 1200 })).toBe(
      MAX_TIME_SCALE,
    );
  });
  function defaults() {
    return Object.fromEntries(Object.entries(lab.params).map(([k, s]) => [k, s.default]));
  }
});
