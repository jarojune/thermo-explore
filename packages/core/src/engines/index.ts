import { particleLab } from './particle-lab';
import { thermalNetwork } from '@simengr/thermal-network';
import { pistonLab } from './piston-lab';
import { quantaExchange } from './quanta-exchange';
import { monteCarlo } from './monte-carlo';
import { heatGrid } from '@simengr/heat-grid';

/** Engines planned in docs/architecture.md §4. Concept frontmatter may only reference these. */
export const ENGINE_IDS = [
  'particle-lab',
  'piston-lab',
  'process-explorer',
  'thermal-network',
  'quanta-exchange',
  'monte-carlo',
  'heat-grid',
  'radiation',
] as const;

export type EngineId = (typeof ENGINE_IDS)[number];

export * from './particle-lab';
export * from '@simengr/thermal-network';
export * from './piston-lab';
export * from './quanta-exchange';
export * from './monte-carlo';
export * from '@simengr/heat-grid';

/** Every engine implemented so far, by id (the Web Worker looks engines up here). */
export const ENGINES = {
  'particle-lab': particleLab,
  'thermal-network': thermalNetwork,
  'piston-lab': pistonLab,
  'quanta-exchange': quantaExchange,
  'monte-carlo': monteCarlo,
  'heat-grid': heatGrid,
} as const;
