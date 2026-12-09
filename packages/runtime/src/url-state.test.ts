import { describe, expect, it } from 'vitest';
import { particleLab } from '@thermo/core';
import { decodeSimState, encodeSimState } from './url-state';
import { fromDisplay, paramUnit, toDisplay } from './params';

const schema = particleLab.params;

describe('URL state', () => {
  it('writes only non-default values, in display units', () => {
    const params = { N: 150, T: 450, L: fromDisplay(schema.L, 15) };
    const q = encodeSimState('lab', schema, { params, seed: 7 });
    expect(q.toString()).toBe('lab.T=450&lab.L=15&lab.seed=7');
    expect(paramUnit(schema.L)).toBe('nm');
  });

  it('round-trips', () => {
    const params = { N: 222, T: 123.456, L: fromDisplay(schema.L, 19.5) };
    const q = encodeSimState('lab', schema, { params, seed: 42 });
    const back = decodeSimState('lab', schema, q.toString());
    expect(back.seed).toBe(42);
    expect(back.params.N).toBe(222);
    expect(back.params.T).toBeCloseTo(123.456, 9);
    expect(toDisplay(schema.L, back.params.L!)).toBeCloseTo(19.5, 9);
  });

  it('clamps out-of-range values and ignores garbage and other sims', () => {
    const back = decodeSimState('lab', schema, 'lab.T=1e9&lab.N=abc&lab.seed=-3&other.T=5');
    expect(back.params).toEqual({ T: schema.T.max });
    expect(back.seed).toBeUndefined();
  });

  it('leaves unrelated query keys alone and removes keys reset to defaults', () => {
    const q = new URLSearchParams('x=1&lab.T=450');
    encodeSimState('lab', schema, { params: { N: 150, T: 300, L: schema.L.default } }, q);
    expect(q.toString()).toBe('x=1');
  });
});
