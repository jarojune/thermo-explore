import { particleLab } from './particle-lab';
import { thermalNetwork } from './thermal-network';
import { pistonLab } from './piston-lab';
import { quantaExchange } from './quanta-exchange';
import { monteCarlo } from './monte-carlo';

export * from './engine';
export * from './particle-lab';
export * from './thermal-network';
export * from './piston-lab';
export * from './quanta-exchange';
export * from './monte-carlo';

/** Every engine implemented so far, by id (the Web Worker looks engines up here). */
export const ENGINES = {
  'particle-lab': particleLab,
  'thermal-network': thermalNetwork,
  'piston-lab': pistonLab,
  'quanta-exchange': quantaExchange,
  'monte-carlo': monteCarlo,
} as const;
