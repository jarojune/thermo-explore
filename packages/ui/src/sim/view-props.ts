import type { ConnectedSim } from '@thermo/runtime';

/** Props every engine view receives from <Sim>. */
export interface ViewProps {
  sim: ConnectedSim | null;
  id: string;
}
