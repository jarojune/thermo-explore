import { particleLab } from './particle-lab';

export * from './engine';
export * from './particle-lab';

/** Every engine implemented so far, by id (the Web Worker looks engines up here). */
export const ENGINES = {
  'particle-lab': particleLab,
} as const;
