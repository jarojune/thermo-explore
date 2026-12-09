import type { ConnectedSim } from '@thermo/runtime';

/** Props every engine view receives from <Sim>. */
export interface ViewProps {
  sim: ConnectedSim | null;
  id: string;
  /** View-specific options from <Sim view={…}>. */
  options?: Record<string, unknown>;
}
