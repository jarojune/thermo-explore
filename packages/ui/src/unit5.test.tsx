import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { constants, heatTransfer } from '@thermo/core';
import { CoolingExplorer } from './learn/CoolingExplorer';
import { PlanckExplorer } from './learn/PlanckExplorer';
import { RadiativeExchange, exchange } from './learn/RadiativeExchange';
import { BrownianMsd, RandomWalk } from './learn/RandomWalk';

afterEach(cleanup);

const slider = (testId: string) => screen.getByTestId(testId).querySelector('input')!;

describe('CoolingExplorer @concept:convection-and-lumped-cooling', () => {
  it('switches regime with the Biot number', () => {
    render(<CoolingExplorer material="steel" L={0.02} h={50} />);
    const readout = screen.getByTestId('cooling-readout');
    // Bi = 50 × 0.02 / 45.
    expect(readout.textContent).toMatch(/0\.0222/);
    expect(readout.textContent).toMatch(/lumped model works/);
    fireEvent.change(slider('cooling-h'), { target: { value: '200' } }); // h = 10⁴
    expect(readout.textContent).toMatch(/centre lags/);
  });
});

describe('PlanckExplorer @concept:radiation', () => {
  it('integrates the spectrum to σT⁴ and peaks at b/T', () => {
    render(<PlanckExplorer T={5772} />);
    const text = screen.getByTestId('planck-readout').textContent ?? '';
    expect(text).toMatch(/0\.502 µm/);
    // "they differ by 7.8 × 10⁻¹⁰": read the superscript exponent.
    const m = /they differ by [\d.]+ × 10⁻([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(text)!;
    const exponent = Number([...m[1]!].map((ch) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(ch)).join(''));
    expect(exponent).toBeGreaterThanOrEqual(7);
    expect(text).toMatch(/62938\.6 kW\/m²; σT4.*= 62938\.6 kW\/m²/);
    fireEvent.click(screen.getByRole('button', { name: 'Room (300 K)' }));
    expect(screen.getByTestId('planck-readout').textContent).toMatch(/infrared/);
  });
});

describe('RadiativeExchange @concept:radiation', () => {
  it('a shield adds a gap in series and settles between the plates', () => {
    const sigma = constants.sigma_SB.value;
    const bare = exchange(600, 300, 0.8, 0.8, null);
    expect(bare.q).toBeCloseTo(heatTransfer.parallelPlatesFlux(600, 300, 0.8, 0.8), 9);
    // Black plates and a black shield: the flux halves and T_s⁴ is the mean of the two.
    const shielded = exchange(600, 300, 1, 1, 1);
    expect(shielded.q).toBeCloseTo((sigma * (600 ** 4 - 300 ** 4)) / 2, 9);
    expect(shielded.Ts! ** 4).toBeCloseTo((600 ** 4 + 300 ** 4) / 2, 0);
    render(<RadiativeExchange />);
    fireEvent.click(screen.getByTestId('rx-shield'));
    expect(screen.getByTestId('rx-readout').textContent).toMatch(/shield sits at/);
  });
});

describe('Random walks @concept:diffusion-and-brownian-motion', () => {
  it('lattice walkers spread with ⟨r²⟩ = n', () => {
    render(<RandomWalk walkers={2000} />);
    for (let k = 0; k < 4; k++) fireEvent.click(screen.getByRole('button', { name: '100 steps' }));
    const text = screen.getByTestId('walk-readout').textContent ?? '';
    const msd = Number(/⟨r²⟩ = ([\d.]+)/.exec(text)![1]);
    expect(Math.abs(msd / 400 - 1)).toBeLessThan(0.08);
    const D = Number(/= ([\d.]+)\s*step²\/tick/.exec(text)![1]);
    expect(Math.abs(D / 0.25 - 1)).toBeLessThan(0.08);
  });

  it('Langevin particles recover the Einstein relation', () => {
    render(<BrownianMsd />);
    const text = screen.getByTestId('brownian-readout').textContent ?? '';
    const fit = Number(/late slope, D = ([\d.]+)/.exec(text)![1]);
    expect(Math.abs(fit - 1)).toBeLessThan(0.2);
  });
});
