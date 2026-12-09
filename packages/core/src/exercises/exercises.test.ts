/** Auto-generated checks for every exercise, over many random instances. */

import { describe, expect, it } from 'vitest';
import { allExercises } from './registry';
import { fromSI } from '../units/units';
import { getEquation } from '../equations/registry';

for (const ex of allExercises()) {
  describe(`exercise ${ex.id} ${ex.equations.map((e) => `@eq:${e}`).join(' ')}`, () => {
    const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

    it('cites registered equations', () => {
      for (const e of ex.equations) expect(getEquation(e), e).toBeDefined();
    });

    it('produces finite, positive answers and a complete prompt for every seed', () => {
      for (const seed of seeds) {
        const inst = ex.instance(seed);
        expect(Number.isFinite(inst.answerSI) && inst.answerSI > 0).toBe(true);
        expect(inst.prompt).not.toMatch(/undefined|NaN/);
        expect(inst.solution.join(' ')).not.toMatch(/undefined|NaN/);
      }
    });

    it('accepts its own displayed answer, with or without the unit', () => {
      for (const seed of seeds) {
        const inst = ex.instance(seed);
        expect(inst.check(inst.answerText).status).toBe('correct');
        expect(inst.check(inst.answerText.split(' ')[0]!).status).toBe('correct');
      }
    });

    it('accepts the answer in other units of the same dimension', () => {
      const inst = ex.instance(7);
      const alt =
        ex.answer.quantity === 'P' ? 'bar' : ex.answer.quantity === 'n' ? 'mmol' : ex.answer.unit;
      expect(inst.check(`${fromSI(inst.answerSI, alt)} ${alt}`).status).toBe('correct');
    });

    it('rejects answers that are off by more than the tolerance, or have the wrong dimension', () => {
      const inst = ex.instance(9);
      const off = fromSI(inst.answerSI * (1 + 3 * ex.tolerance), ex.answer.unit);
      expect(inst.check(`${off} ${ex.answer.unit}`).status).toBe('incorrect');
      expect(inst.check('5 kg').status).toBe('wrong-dimension');
      expect(inst.check('lots').status).toBe('unreadable');
    });

    it('is reproducible from its seed', () => {
      expect(ex.instance(3).prompt).toBe(ex.instance(3).prompt);
      expect(ex.instance(3).prompt).not.toBe(ex.instance(4).prompt);
    });
  });
}

it('heated cylinder: the answer is P₁T₂/T₁ in kelvin @concept:ideal-gas-law', () => {
  const ex = allExercises().find((e) => e.id === 'heated-cylinder')!;
  const { values, answerSI } = ex.instance(11);
  expect(answerSI).toBeCloseTo((values.P1! * values.T2!) / values.T1!, 6);
});
