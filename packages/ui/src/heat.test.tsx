import { describe, expect, it } from 'vitest';
import {
  HEAT_SCENES,
  createRng,
  decodeHeatGridSnapshot,
  defaultParams,
  heatGrid,
  stepHeatGrid,
  type HeatGridParams,
} from '@thermo/core';
import { formatDuration, heatColor, steadyRowProfile } from './sim/HeatGridView';

describe('Heat Grid view helpers @concept:5-1-conduction', () => {
  it('predicts the steady profile of a layered row from its resistances', () => {
    const p = {
      ...defaultParams(heatGrid.params),
      scene: HEAT_SCENES.series,
      nx: 16,
    } as HeatGridParams;
    const s = heatGrid.init(p, createRng(1));
    const dt = heatGrid.timestep(p);
    for (let n = 0; n < 60_000; n++) stepHeatGrid(s, dt);
    const snap = decodeHeatGridSnapshot(heatGrid.snapshot!(s));
    const mid = Math.floor(snap.ny / 2);
    const predicted = steadyRowProfile(snap, mid)!;
    expect(predicted).toHaveLength(16);
    for (let i = 0; i < 16; i++) expect(predicted[i]!).toBeCloseTo(snap.T[mid * 16 + i]!, 2);
    // Most of the drop is across the foam (right half).
    expect(predicted[7]! - p.Tcold).toBeGreaterThan(0.9 * (p.Thot - p.Tcold));
  });

  it('has no prediction without a heater at one end and a cooler at the other', () => {
    const p = { ...defaultParams(heatGrid.params), scene: HEAT_SCENES.pulse } as HeatGridParams;
    const snap = decodeHeatGridSnapshot(heatGrid.snapshot!(heatGrid.init(p, createRng(1))));
    expect(steadyRowProfile(snap, 3)).toBeNull();
  });

  it('maps temperature to a dark-to-bright colour scale and formats durations', () => {
    const lum = ([r, g, b]: [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    let prev = -1;
    for (let t = 0; t <= 1; t += 0.05) {
      const l = lum(heatColor(t));
      expect(l).toBeGreaterThan(prev);
      prev = l;
    }
    expect(formatDuration(30)).toBe('30 s');
    expect(formatDuration(600)).toBe('10 min');
    expect(formatDuration(7200)).toBe('2 h');
    expect(formatDuration(3 * 86_400)).toBe('3 days');
  });
});
