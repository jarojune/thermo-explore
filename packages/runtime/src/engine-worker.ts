/**
 * Web Worker entry: runs engines off the main thread (architecture §4.2). SimHost loads it
 * with `new Worker(new URL('./engine-worker.ts', import.meta.url), { type: 'module' })`; it
 * serves every engine in @thermo/core's registry.
 */

import { serveEngines } from '@simengr/runtime';
import { ENGINES } from '@thermo/core';

serveEngines(ENGINES);
