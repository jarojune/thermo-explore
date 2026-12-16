import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { constants } from '@thermo/core';
import { type Readout, resetChannels, simChannel } from '@thermo/runtime';
import { PistonLabView, pistonLedgerTolerance } from './sim/PistonLabView';
import { EnergyLedger } from './viz/EnergyLedger';
import { frameRateFactor } from './sim/Sim';

afterEach(() => {
  cleanup();
  resetChannels();
});

describe('frameRateFactor', () => {
  it('gives the steps for 60 frames a second at any refresh rate', () => {
    expect(frameRateFactor(60)).toBe(1);
    expect(frameRateFactor(61.7)).toBe(1);
    expect(frameRateFactor(120)).toBeCloseTo(0.5, 12);
    expect(frameRateFactor(165)).toBeCloseTo(60 / 165, 12);
  });

  it('is 1 before any frame rate is measured, and stays within 0.25 to 2', () => {
    expect(frameRateFactor(undefined)).toBe(1);
    expect(frameRateFactor(0)).toBe(1);
    expect(frameRateFactor(Number.NaN)).toBe(1);
    expect(frameRateFactor(500)).toBe(0.25);
    expect(frameRateFactor(10)).toBe(2);
  });
});

describe('pistonLedgerTolerance @concept:first-law', () => {
  it("is the manifest's bound for short runs and grows as √steps after", () => {
    expect(pistonLedgerTolerance(0)).toBe(2e-3);
    expect(pistonLedgerTolerance(5000)).toBe(2e-3);
    expect(pistonLedgerTolerance(500_000)).toBeCloseTo(1e-2, 12);
    expect(pistonLedgerTolerance(2_000_000)).toBeCloseTo(2e-2, 12);
  });
});

describe('EnergyLedger tolerance @concept:first-law', () => {
  const E = 1e-18;
  it('judges the residual against the tolerance given', () => {
    const { rerender } = render(<EnergyLedger Q={0} W={1e-21} dU={1e-21 + 5e-21} reference={E} />);
    expect(screen.getByTestId('energy-ledger').textContent).not.toMatch(/the first law holds/);
    rerender(<EnergyLedger Q={0} W={1e-21} dU={1e-21 + 5e-21} reference={E} tolerance={6e-21} />);
    expect(screen.getByTestId('energy-ledger').textContent).toMatch(/the first law holds/);
  });
});

describe('PistonLabView ledger @concept:first-law', () => {
  function show(steps: number, ledgerOverE: number) {
    const E = 120 * 300 * constants.k_B.value;
    const W = 0.05 * E;
    const ch = simChannel('lab');
    ch.params.set({ N: 120, T: 300, walls: 0 });
    const obs = { t: 1e-9, N: 120, T: 300, A: 1e-16, Y: 1e-8, Q: 0, W, dE: W + ledgerOverE * E, E };
    const r: Readout = {
      t: 1e-9,
      obs,
      measured: {},
      averages: {},
      epoch: 1,
      paramsVersion: 0,
      steps,
    };
    act(() => ch.readout.set(r));
    return screen.getByTestId('energy-ledger').textContent ?? '';
  }

  it('allows the residual the model card expects after a long run, but not after a short one', () => {
    render(<PistonLabView sim={null} id="lab" />);
    expect(show(5000, 4e-3)).not.toMatch(/the first law holds/);
    expect(show(2_000_000, 4e-3)).toMatch(/the first law holds/);
    expect(show(2_000_000, 5e-2)).not.toMatch(/the first law holds/);
  });
});
