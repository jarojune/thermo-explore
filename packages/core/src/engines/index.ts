import { particleLab } from './particle-lab';
import { thermalNetwork } from './thermal-network';

export * from './engine';
export * from './particle-lab';
export * from './thermal-network';

/** Every engine implemented so far, by id (the Web Worker looks engines up here). */
export const ENGINES = {
  'particle-lab': particleLab,
  'thermal-network': thermalNetwork,
} as const;
