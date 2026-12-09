/** Every exercise, listed explicitly (see equations/registry.ts for why). */

import type { Exercise } from './define';
import { UNIT1_EXERCISES } from './unit1';

const ALL: readonly Exercise[] = [...UNIT1_EXERCISES];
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
