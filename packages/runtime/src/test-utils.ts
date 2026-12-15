/** Test double for SimHost: a manual animation-frame scheduler. */

import type { Scheduler } from './sim-host';

export class ManualScheduler implements Scheduler {
  private queue = new Map<number, (t: number) => void>();
  private nextId = 1;
  time = 0;

  request(cb: (t: number) => void): number {
    const id = this.nextId++;
    this.queue.set(id, cb);
    return id;
  }

  cancel(id: number): void {
    this.queue.delete(id);
  }

  get pending(): number {
    return this.queue.size;
  }

  /** Run one animation frame: every callback queued so far. */
  frame(): void {
    this.time += 16;
    const due = [...this.queue.values()];
    this.queue.clear();
    for (const cb of due) cb(this.time);
  }
}
