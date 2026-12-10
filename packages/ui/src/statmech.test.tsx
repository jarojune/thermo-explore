import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { statMech } from '@thermo/core';
import { IsingScan } from './learn/IsingScan';
import { LevelDiagramEditor } from './learn/LevelDiagramEditor';
import {
  DiatomicCurves,
  SolidCurves,
  DEBYE_TEMPERATURES,
  EINSTEIN_FROM_DEBYE,
} from './learn/HeatCapacityCurves';
import { ParamagnetExplorer } from './learn/ParamagnetExplorer';
import { formatNumber } from './format';

afterEach(cleanup);

describe('IsingScan @concept:ising-model', () => {
  it('heats a lattice through T_c, plotting points as they are measured', async () => {
    render(<IsingScan L={16} equilibrate={20} measure={40} />);
    const readout = screen.getByTestId('ising-scan-readout');
    expect(readout.textContent).toMatch(/Run the scan/);
    fireEvent.click(screen.getByRole('button', { name: 'Run the scan' }));
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    await waitFor(() => expect(readout.textContent).toMatch(/^31 of 31/), { timeout: 10_000 });
    expect(await screen.findByRole('button', { name: 'Scan again' })).toBeTruthy();
    // Ordered at the start, disordered at the end.
    const pts = [...document.querySelectorAll('.plot-points.measured')][0]!;
    const labels = [...pts.querySelectorAll('title')].map((t) => t.textContent ?? '');
    expect(labels).toHaveLength(31);
    const absM = (s: string) => Number(/⟨\|m\|⟩ = ([\d.]+)/.exec(s)![1]);
    expect(absM(labels[0]!)).toBeGreaterThan(0.99);
    expect(absM(labels[30]!)).toBeLessThan(0.4);
  });

  it('can be stopped part-way', async () => {
    render(<IsingScan L={64} equilibrate={50} measure={50} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run the scan' }));
    await waitFor(() =>
      expect(screen.getByTestId('ising-scan-readout').textContent).toMatch(/^\d+ of 31/),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    const n = Number(/^(\d+)/.exec(screen.getByTestId('ising-scan-readout').textContent!)![1]);
    expect(n).toBeLessThan(31);
    expect(screen.getByRole('button', { name: 'Scan again' })).toBeTruthy();
  });
});

describe('LevelDiagramEditor @concept:partition-function', () => {
  it('two levels at k_BT = 1: Z = 1 + 1/e, and ⟨E⟩ agrees with −∂ln Z/∂β', () => {
    render(<LevelDiagramEditor />);
    const text = screen.getByTestId('level-readout').textContent!;
    expect(text).toContain(`= ${formatNumber(1 + Math.exp(-1), 4)}`);
    const mean = formatNumber(Math.exp(-1) / (1 + Math.exp(-1)), 4);
    // Once as ⟨E⟩, once as the finite-difference derivative.
    expect(text.split(mean).length - 1).toBe(2);
    expect(screen.getAllByRole('slider', { name: /^Level/ })).toHaveLength(2);
  });

  it('levels can be added, moved with the keyboard, retyped and removed', () => {
    render(<LevelDiagramEditor />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a level' }));
    expect(screen.getAllByRole('slider', { name: /^Level/ })).toHaveLength(3);
    const third = screen.getByRole('slider', { name: /^Level 3/ });
    expect(third.getAttribute('aria-valuenow')).toBe('2');
    fireEvent.keyDown(third, { key: 'ArrowUp', shiftKey: true });
    expect(third.getAttribute('aria-valuenow')).toBe('3');
    fireEvent.change(screen.getByLabelText('Degeneracy of level 2'), { target: { value: '3' } });
    const c = statMech.canonical(
      [
        { E: 0, g: 1 },
        { E: 1, g: 3 },
        { E: 3, g: 1 },
      ],
      1,
    );
    expect(screen.getByTestId('level-readout').textContent).toContain(formatNumber(c.Z, 4));
    fireEvent.click(screen.getByRole('button', { name: 'Remove level 3' }));
    expect(screen.getAllByRole('slider', { name: /^Level/ })).toHaveLength(2);
  });

  it('overlays the oscillator closed form for an evenly spaced ladder', () => {
    render(<LevelDiagramEditor initial="ladder" kT={0.5} />);
    expect(screen.getAllByRole('img', { name: /infinite ladder/ }).length).toBeGreaterThan(0);
    const osc = statMech.oscillator(0.5);
    expect(screen.getByTestId('level-readout').textContent).toContain(formatNumber(osc.energy, 4));
  });
});

describe('Heat capacity curves @concept:equipartition-and-freeze-out', () => {
  it('diatomic gas: translation and rotation at room temperature, vibration frozen out', () => {
    render(<DiatomicCurves gas="N2" T={300} />);
    const c = statMech.diatomicHeatCapacity(300, 2.88, 3390);
    expect(c.total).toBeCloseTo(2.5, 2);
    const text = screen.getByTestId('cv-readout').textContent!;
    expect(text).toContain(formatNumber(c.total, 3));
    expect(text).toMatch(/short of the classical 7\/2/);
  });

  it('solids: diamond is far below Dulong–Petit at room temperature; lead is close to it', () => {
    render(<SolidCurves element="C" />);
    const tD = DEBYE_TEMPERATURES.C.thetaD;
    const debye = statMech.debye(298 / tD).heatCapacity / 3;
    expect(debye).toBeLessThan(0.35);
    expect(screen.getByTestId('solid-readout').textContent).toContain(formatNumber(debye, 3));
    fireEvent.change(screen.getByLabelText('Element'), { target: { value: 'Pb' } });
    const lead = statMech.debye(298 / 105).heatCapacity / 3;
    expect(lead).toBeGreaterThan(0.95);
    expect(screen.getByTestId('solid-readout').textContent).toContain(formatNumber(lead, 3));
    // Einstein matches Debye at high temperature with θ_E = √(3/5) θ_D.
    const t = 20;
    expect(statMech.einsteinSolid3d(t / EINSTEIN_FROM_DEBYE).heatCapacity).toBeCloseTo(
      statMech.debye(t).heatCapacity,
      5,
    );
  });
});

describe('ParamagnetExplorer @concept:paramagnet-and-negative-temperature', () => {
  it('temperature is positive below the midpoint, infinite at it, negative above it', () => {
    render(<ParamagnetExplorer N={100} Nup={70} />);
    const readout = () => screen.getByTestId('paramagnet-readout').textContent!;
    const t70 = statMech.paramagnetState(100, 70).temperature;
    expect(t70).toBeGreaterThan(0);
    expect(readout()).toContain(formatNumber(t70, 3));
    expect(readout()).toMatch(/Positive temperature/);
    const slider = screen.getByTestId('paramagnet-up').querySelector('input')!;
    fireEvent.change(slider, { target: { value: '50' } });
    expect(readout()).toMatch(/±∞/);
    fireEvent.change(slider, { target: { value: '30' } });
    expect(readout()).toMatch(/Negative temperature/);
    expect(readout()).toContain(formatNumber(-t70, 3));
  });

  it("Curie's law overestimates tanh, by more as the spins saturate", () => {
    render(<ParamagnetExplorer />);
    const pct = () =>
      Number(/([\d.]+)% too high/.exec(screen.getByTestId('curie-readout').textContent!)![1]);
    const small = pct();
    expect(small).toBeLessThan(5);
    const slider = screen.getByTestId('curie-x').querySelector('input')!;
    fireEvent.change(slider, { target: { value: '200' } });
    expect(pct()).toBeGreaterThan(100);
  });
});
