import { describe, expect, it } from 'vitest';
import { RingBuffer, Recorder } from './recorder';
import { EngineDriver, type Frame, getEngine } from './driver';

describe('RingBuffer', () => {
  it('keeps the newest values, oldest first', () => {
    const r = new RingBuffer(3);
    [1, 2, 3, 4, 5].forEach((v) => r.push(v));
    expect([...r.toArray()]).toEqual([3, 4, 5]);
  });
});

describe('Recorder', () => {
  function run(steps: number[], params = { N: 80, L: 0 }) {
    const d = new EngineDriver(getEngine('particle-lab'), params, 2);
    const rec = new Recorder({ capacity: 50, exclude: ['impulse', 'impulseSmooth', 'perimeter'] });
    const frames: Frame[] = [];
    for (const s of steps) {
      const f = d.tick(s);
      frames.push(f);
      rec.push(f);
    }
    return { d, rec, frames };
  }

  it('averages rates as a ratio of totals', () => {
    const { rec, frames } = run([0, ...Array(30).fill(200)]);
    const first = frames[0]!.obs;
    const last = frames.at(-1)!.obs;
    const span = (last.t! - first.t!) * last.perimeter!;
    const total = (last.impulseSmooth! - first.impulseSmooth!) / span;
    expect(rec.average('P2')!.mean / total).toBeCloseTo(1, 10);
    const wall = (last.impulse! - first.impulse!) / span;
    expect(rec.average('P2wall')!.mean / wall).toBeCloseTo(1, 10);
    expect(rec.keys()).not.toContain('impulse');
  });

  it('aligns series with time and pads missing values', () => {
    const { rec } = run([0, 10, 10, 10]);
    const { t, v } = rec.getSeries('P2');
    expect(t.length).toBe(4);
    expect(v.length).toBe(4);
    expect(Number.isNaN(v[0]!)).toBe(true);
    expect(rec.getSeries('T').v.every(Number.isFinite)).toBe(true);
  });

  it('restarts averages on a parameter change and clears on re-init', () => {
    const { d, rec } = run([0, ...Array(10).fill(50)]);
    expect(rec.average('T')!.samples).toBe(10);
    d.setParams({ T: 600 });
    rec.push(d.tick(50));
    rec.push(d.tick(50));
    expect(rec.average('T')!.samples).toBe(2);
    expect(rec.getSeries('T').t.length).toBe(13);
    d.setParams({ N: 90 });
    rec.push(d.tick(0));
    expect(rec.getSeries('T').t.length).toBe(1);
  });

  it('ignores refresh frames that add no time', () => {
    const { d, rec } = run([0, 10]);
    rec.push(d.tick(0));
    expect(rec.getSeries('T').t.length).toBe(2);
  });

  it('exports CSV with units in the header', () => {
    const { rec } = run([0, 10, 10]);
    const csv = rec.toCSV(['T', 'P2'], { T: 'K', P2: 'N/m' });
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('t (s),T (K),P2 (N/m)');
    expect(lines.length).toBe(4);
    expect(lines[1]!.split(',')[2]).toBe(''); // no pressure on the first frame
    expect(Number(lines[2]!.split(',')[1])).toBeGreaterThan(0);
  });
});

describe('Recorder: running totals', () => {
  it('records cumulative observables but does not average them', () => {
    const d = new EngineDriver(getEngine('particle-lab'), { N: 50 }, 1);
    const rec = new Recorder({ cumulative: ['impulse'] });
    for (let i = 0; i < 5; i++) rec.push(d.tick(10));
    expect(rec.keys()).toContain('impulse');
    expect(rec.average('impulse')).toBeNull();
    expect(rec.average('T')).not.toBeNull();
  });
});
