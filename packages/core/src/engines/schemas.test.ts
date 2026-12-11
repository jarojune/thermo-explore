import { describe, expect, it } from 'vitest';
import { type ParamSpec, clampParams, defaultParams } from '@simengr/kernel';
import { ENGINES } from './index';

describe('engine parameter schemas', () => {
  for (const [id, engine] of Object.entries(ENGINES)) {
    it(`${id}: defaults and every option survive clamping`, () => {
      const schema = engine.params as Record<string, ParamSpec>;
      const defaults = defaultParams(schema);
      expect(clampParams(schema, defaults)).toEqual(defaults);
      for (const [key, spec] of Object.entries(schema)) {
        expect(spec.min, key).toBeLessThanOrEqual(spec.max);
        for (const o of spec.options ?? []) {
          // An option outside [min, max] would be clamped away whenever it is chosen.
          expect(clampParams(schema, { [key]: o.value })[key], `${key} = ${o.label}`).toBe(o.value);
        }
      }
    });
  }
});
