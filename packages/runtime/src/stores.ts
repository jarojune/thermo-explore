/**
 * Shared state between islands (architecture §7). Astro islands are separate React roots;
 * a channel keyed by sim id lets `<Sim id="lab">` publish what `<Equation bind="lab">`,
 * plots and readouts display, and lets controls anywhere on the page steer the sim.
 */

import { atom, type WritableAtom } from 'nanostores';
import type { Observables } from '@thermo/core';
import type { Average, Recorder } from './recorder';
import type { SimStats } from './sim-host';
import type { Params } from './driver';

/** Readouts change at a calm rate (not every frame) so text is legible and React stays idle. */
export interface Readout {
  t: number;
  obs: Observables;
  measured: Observables;
  averages: Record<string, Average>;
  epoch: number;
  paramsVersion: number;
  /**
   * Physics steps since the engine's state was last initialised (a new epoch): how long the
   * run behind cumulative observables such as a ledger has been going.
   */
  steps: number;
}

export interface SimStatus {
  running: boolean;
  stats: SimStats | null;
  seed: number;
}

export interface SimChannel {
  readonly id: string;
  readonly params: WritableAtom<Params>;
  readonly readout: WritableAtom<Readout | null>;
  readonly status: WritableAtom<SimStatus>;
  /** Commands from any island to the sim that owns the channel. */
  readonly commands: WritableAtom<SimCommand | null>;
  /** The recorder, once the sim has started (for plots and CSV export). */
  readonly recorder: WritableAtom<Recorder | null>;
  /**
   * Bound components currently on screen (readouts, plots, equations). The sim keeps running
   * while any of them is visible, even if the sim itself is scrolled out of view.
   */
  readonly viewers: WritableAtom<number>;
  /** The latest render snapshot (set every frame that carries one), for histograms and views. */
  readonly snapshot: WritableAtom<Float32Array | null>;
}

export type SimCommand =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'reset'; seed?: number }
  /** Run an engine action; `args` carries numbers such as the cell a brush touched. */
  | { type: 'action'; name: string; args?: number[] }
  | { type: 'step'; n: number }
  /** Forget the running averages (keep the run): e.g. after a warm-up. */
  | { type: 'resetAverages' };

const channels = new Map<string, SimChannel>();

export function simChannel(id: string): SimChannel {
  let ch = channels.get(id);
  if (!ch) {
    ch = {
      id,
      params: atom<Params>({}),
      readout: atom<Readout | null>(null),
      status: atom<SimStatus>({ running: false, stats: null, seed: 1 }),
      commands: atom<SimCommand | null>(null),
      recorder: atom<Recorder | null>(null),
      viewers: atom(0),
      snapshot: atom<Float32Array | null>(null),
    };
    channels.set(id, ch);
  }
  return ch;
}

/** Send a command to the sim owning `id`. */
export function sendCommand(id: string, command: SimCommand): void {
  simChannel(id).commands.set({ ...command });
}

/** Set one or more parameters on a channel (the owning sim forwards them to its host). */
export function setParams(id: string, partial: Partial<Params>): void {
  const ch = simChannel(id);
  const cur = ch.params.get();
  const next = { ...cur };
  let changed = false;
  for (const [k, v] of Object.entries(partial)) {
    if (v !== undefined && cur[k] !== v) {
      next[k] = v;
      changed = true;
    }
  }
  if (changed) ch.params.set(next);
}

/** For tests: forget all channels. */
export function resetChannels(): void {
  channels.clear();
}
