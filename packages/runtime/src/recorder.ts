/**
 * Recorder (architecture §7): time series for plots, running averages with honest error bars,
 * and CSV export.
 *
 * Averages are time-weighted (each frame counts for the simulated time it covers), so the
 * average of a rate measurement such as pressure is the ratio of totals: Σ impulse / Σ time.
 * Error bars come from block averaging over a fixed number of blocks that lengthen as data
 * accumulates. That is right for observables whose correlations die out within a block. For the
 * Particle Lab's wall pressure, momentum transport makes block means anti-correlated and the
 * bars come out 2–3× too large, i.e. conservative (docs/spikes/phase0.md).
 */

import type { Observables } from '@thermo/core';
import { type Average, Estimator } from '@simengr/runtime';
import type { Frame } from './driver';

export type { Average };

/** Fixed-capacity ring buffer of numbers. */
export class RingBuffer {
  private data: Float64Array;
  private start = 0;
  private count = 0;

  constructor(readonly capacity: number) {
    this.data = new Float64Array(capacity);
  }

  get length(): number {
    return this.count;
  }

  push(v: number): void {
    const i = (this.start + this.count) % this.capacity;
    this.data[i] = v;
    if (this.count < this.capacity) this.count++;
    else this.start = (this.start + 1) % this.capacity;
  }

  /** Oldest first. */
  toArray(): Float64Array {
    const out = new Float64Array(this.count);
    for (let k = 0; k < this.count; k++) out[k] = this.data[(this.start + k) % this.capacity]!;
    return out;
  }

  clear(): void {
    this.start = 0;
    this.count = 0;
  }
}

export interface RecorderOptions {
  /** Points kept for time-series plots. */
  capacity?: number;
  /** Blocks used for error bars. */
  blocks?: number;
  /** Observable keys to leave out entirely. */
  exclude?: readonly string[];
  /** Running totals: kept in the series (and CSV) but never averaged. */
  cumulative?: readonly string[];
}

export class Recorder {
  private readonly capacity: number;
  private readonly blocks: number;
  private readonly exclude: Set<string>;
  private readonly cumulative: Set<string>;
  private readonly series = new Map<string, RingBuffer>();
  private readonly averages = new Map<string, Estimator>();
  private readonly time: RingBuffer;
  private paramsVersion = -1;
  private epoch = -1;
  private prevT: number | null = null;
  private listeners = new Set<() => void>();

  constructor(opts: RecorderOptions = {}) {
    this.capacity = opts.capacity ?? 2048;
    this.blocks = opts.blocks ?? 10;
    this.exclude = new Set(opts.exclude ?? []);
    this.cumulative = new Set(opts.cumulative ?? []);
    this.time = new RingBuffer(this.capacity);
  }

  /** Record one frame. A parameter change or re-initialisation restarts the averages. */
  push(frame: Frame): void {
    if (frame.epoch !== this.epoch) {
      this.clear();
      this.epoch = frame.epoch;
    }
    if (frame.paramsVersion !== this.paramsVersion) {
      this.resetAverages();
      this.paramsVersion = frame.paramsVersion;
    }
    const t = frame.obs.t;
    if (t === undefined) throw new Error('Recorder needs an observable "t" (time, s)');
    const dt = this.prevT === null ? 0 : t - this.prevT;
    if (frame.steps === 0 && this.prevT !== null && dt === 0) return; // a refresh, not new data
    this.prevT = t;
    this.time.push(t);
    const all: Observables = { ...frame.obs, ...frame.measured };
    for (const [k, v] of Object.entries(all)) {
      if (k === 't' || this.exclude.has(k)) continue;
      let ring = this.series.get(k);
      if (!ring) {
        ring = new RingBuffer(this.capacity);
        // Pad so every series lines up with the time axis.
        for (let i = 1; i < this.time.length; i++) ring.push(NaN);
        this.series.set(k, ring);
      }
      ring.push(v);
      if (dt > 0 && !this.cumulative.has(k)) {
        let acc = this.averages.get(k);
        if (!acc) this.averages.set(k, (acc = new Estimator()));
        acc.push(v, dt);
      }
    }
    // Keys absent from this frame (e.g. measurements on the first frame) get a gap.
    for (const [k, ring] of this.series) if (!(k in all)) ring.push(NaN);
    for (const l of this.listeners) l();
  }

  keys(): string[] {
    return [...this.series.keys()];
  }

  /** Time axis and values for one key, oldest first. */
  getSeries(key: string): { t: Float64Array; v: Float64Array } {
    const ring = this.series.get(key);
    const t = this.time.toArray();
    return { t, v: ring ? ring.toArray() : new Float64Array(t.length).fill(NaN) };
  }

  average(key: string): Average | null {
    return this.averages.get(key)?.estimate(this.blocks) ?? null;
  }

  resetAverages(): void {
    for (const acc of this.averages.values()) acc.clear();
  }

  clear(): void {
    this.time.clear();
    this.series.clear();
    this.averages.clear();
    this.prevT = null;
    for (const l of this.listeners) l();
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** CSV of the recorded window: a time column then one column per key (SI units). */
  toCSV(keys: readonly string[] = this.keys(), units: Record<string, string> = {}): string {
    const head = ['t', ...keys].map((k) => {
      const u = k === 't' ? 's' : units[k];
      return u ? `${k} (${u})` : k;
    });
    const t = this.time.toArray();
    const cols = keys.map((k) => this.getSeries(k).v);
    const lines = [head.join(',')];
    for (let i = 0; i < t.length; i++) {
      lines.push(
        [t[i]!, ...cols.map((c) => c[i]!)]
          .map((x) => (Number.isFinite(x) ? String(x) : ''))
          .join(','),
      );
    }
    return lines.join('\n') + '\n';
  }
}
