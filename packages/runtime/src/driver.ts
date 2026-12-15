/**
 * The driver comes from @simengr/runtime (simulation-engine-repository, phase 3). Thermo
 * Explore names engines by id, so this module looks them up in @thermo/core's registry.
 */

import { ENGINES } from '@thermo/core';
import type { AnyEngine } from '@simengr/runtime';

export { EngineDriver, type AnyEngine, type Frame, type Params } from '@simengr/runtime';

export function getEngine(id: string): AnyEngine {
  const engine = (ENGINES as Record<string, unknown>)[id];
  if (!engine) throw new Error(`Unknown engine "${id}"`);
  return engine as AnyEngine;
}
