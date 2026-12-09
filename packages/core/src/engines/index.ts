import { particleLab } from './particle-lab';
import { thermalNetwork } from './thermal-network';
import { pistonLab } from './piston-lab';

export * from './engine';
export * from './particle-lab';
export * from './thermal-network';
export * from './piston-lab';

/** Every engine implemented so far, by id (the Web Worker looks engines up here). */
export const ENGINES = {
  'particle-lab': particleLab,
  'thermal-network': thermalNetwork,
  'piston-lab': pistonLab,
} as const;
