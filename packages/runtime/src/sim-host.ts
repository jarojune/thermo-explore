/**
 * SimHost from @simengr/runtime, taking an engine id as Thermo Explore's islands do. It runs
 * the engine in this package's worker when the platform has workers, and on the main thread
 * with the same frames otherwise.
 */

import {
  SimHost as EngineHost,
  type SimHostOptions as EngineHostOptions,
  type WorkerLike,
} from '@simengr/runtime';
import { getEngine } from './driver';

export {
  defaultScheduler,
  type FrameListener,
  type Scheduler,
  type SimMode,
  type SimStats,
  type WorkerLike,
} from '@simengr/runtime';

export interface SimHostOptions extends Omit<EngineHostOptions, 'engine'> {
  /** The engine's id in @thermo/core's registry. */
  engine: string;
}

function defaultWorker(): WorkerLike {
  return new Worker(new URL('./engine-worker.ts', import.meta.url), { type: 'module' });
}

/** `engineId` is the engine's id, as before. */
export class SimHost extends EngineHost {
  constructor(opts: SimHostOptions) {
    const mode = opts.mode ?? 'auto';
    const createWorker =
      opts.createWorker ??
      (mode !== 'main' && typeof Worker !== 'undefined' ? defaultWorker : undefined);
    super({ ...opts, engine: getEngine(opts.engine), createWorker });
  }
}
