/** Every exercise, listed explicitly (see equations/registry.ts for why). */

import type { Exercise } from './define';
import { UNIT0_EXERCISES } from './unit0';
import { UNIT1_EXERCISES } from './unit1';
import { UNIT2_EXERCISES } from './unit2';
import { UNIT3_EXERCISES } from './unit3';
import { UNIT4_EXERCISES } from './unit4';
import { UNIT5_EXERCISES } from './unit5';
import { UNIT6_EXERCISES } from './unit6';

const ALL: readonly Exercise[] = [
  ...UNIT0_EXERCISES,
  ...UNIT1_EXERCISES,
  ...UNIT2_EXERCISES,
  ...UNIT3_EXERCISES,
  ...UNIT4_EXERCISES,
  ...UNIT5_EXERCISES,
  ...UNIT6_EXERCISES,
];
const byId = new Map<string, Exercise>();
for (const ex of ALL) {
  if (byId.has(ex.id)) throw new Error(`Duplicate exercise id "${ex.id}"`);
  byId.set(ex.id, ex);
}

export function getExercise(id: string): Exercise | undefined {
  return byId.get(id);
}

export function allExercises(): Exercise[] {
  return [...ALL];
}
