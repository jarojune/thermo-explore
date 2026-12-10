import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { constants, realGas } from '@thermo/core';
import { LegendreExplorer, PotentialChooser } from './learn/LegendreExplorer';
import { MaxwellRelations } from './learn/MaxwellRelations';
import { VdwExplorer } from './learn/VdwExplorer';
import { PhaseDiagram, clapeyronCheck } from './learn/PhaseDiagram';
import { formatNumber } from './format';

afterEach(cleanup);
const R = constants.R.value;
const slider = (testId: string) => screen.getByTestId(testId).querySelector('input')!;

describe('LegendreExplorer @concept:legendre-transforms-and-potentials', () => {
  it('at 298.15 K the tangent touches at S = 0, so F = U = (3/2)RT', () => {
    render(<LegendreExplorer />);
    const text = screen.getByTestId('legendre-readout').textContent!;
    expect(text).toContain(`${formatNumber((1.5 * R * 298.15) / 1000, 4)} kJ`);
  });

  it('the numerical transform matches F = U − TS at the touching point, and turns negative when hot', () => {
    // 200 slider positions spanning 100–1000 K: the top is 1000 K.
    render(<LegendreExplorer />);
    fireEvent.change(slider('legendre-T'), { target: { value: '200' } });
    const T = 1000;
    const S = 1.5 * R * Math.log(T / 298.15);
    const F = 1.5 * R * T - T * S;
    const text = screen.getByTestId('legendre-readout').textContent!;
    expect(text).toContain(`${formatNumber(F / 1000, 4)} kJ`);
    expect(text).toContain('negative');
  });

  it('the chooser names the potential that is a minimum for what is held fixed', () => {
    render(<PotentialChooser />);
    expect(screen.getByTestId('potential-readout').textContent).toContain('Gibbs');
    fireEvent.click(screen.getByLabelText(/T and V/));
    expect(screen.getByTestId('potential-readout').textContent).toContain('Helmholtz');
    fireEvent.click(screen.getByLabelText(/S and P/));
    expect(screen.getByTestId('potential-readout').textContent).toContain('Enthalpy');
  });
});

describe('MaxwellRelations @concept:maxwell-relations', () => {
  it('shows the square and four relations whose sides agree, for a real and an ideal gas', () => {
    render(<MaxwellRelations />);
    expect(screen.getByRole('img', { name: /Thermodynamic square/ })).toBeTruthy();
    expect(screen.getByTestId('maxwell-table').querySelectorAll('tbody tr')).toHaveLength(4);
    expect(screen.getByTestId('maxwell-readout').textContent).toContain(
      'better than 1 part in a million',
    );
    fireEvent.change(screen.getByLabelText('Fluid'), { target: { value: 'ideal' } });
    // Ideal gas at 400 K and 1 L/mol: (∂S/∂V)_T = R/V.
    expect(screen.getByTestId('maxwell-readout').textContent).toContain(formatNumber(R / 1e-3, 6));
  });
});

describe('VdwExplorer @concept:phase-transitions', () => {
  it('the trial line starts too high; equalizing the areas lands on the saturation pressure', () => {
    render(<VdwExplorer t={0.9} />);
    const areas = screen.getByTestId('vdw-areas');
    expect(areas.textContent).toContain('too high');
    fireEvent.click(screen.getByRole('button', { name: 'Equalize the areas' }));
    expect(areas.textContent).toContain('equal');
    const co = realGas.coexistence(0.9);
    const { Pc } = realGas.vdwCritical(realGas.SUBSTANCES.CO2.a, realGas.SUBSTANCES.CO2.b);
    expect(screen.getByTestId('vdw-readout').textContent).toContain(
      `vapour pressure ${formatNumber((co.p * Pc) / 1e5, 4)} bar`,
    );
  });

  it('above the critical temperature there is no loop and no liquid @concept:real-gases', () => {
    render(<VdwExplorer t={1.2} />);
    expect(screen.queryByTestId('vdw-areas')).toBeNull();
    expect(screen.getByTestId('vdw-readout').textContent).toContain('no liquid');
    // Z at the state point (v = 3): (3/8) p v / t.
    const Z = (3 * realGas.reducedPressure(3, 1.2) * 3) / (8 * 1.2);
    expect(screen.getByTestId('vdw-readout').textContent).toContain(formatNumber(Z, 3));
  });
});

describe('PhaseDiagram @concept:chemical-potential-and-phase-equilibrium', () => {
  it('boils where the Gibbs curves cross; Clausius–Clapeyron gives the slope of the curve', () => {
    render(<PhaseDiagram p={0.3} />);
    const t = realGas.saturationTemperature(0.3);
    expect(screen.getByTestId('phase-readout').textContent).toContain(formatNumber(t, 4));
    const cc = clapeyronCheck(t);
    expect(Math.abs(cc.clapeyron / cc.numeric - 1)).toBeLessThan(1e-6);
    expect(screen.getByTestId('phase-clapeyron').textContent).toBe(
      screen.getByTestId('phase-numeric').textContent,
    );
    // At the boiling point the two phases have equal molar Gibbs free energy.
    const gl = realGas.reducedGibbs(cc.vLiquid, t);
    const gg = realGas.reducedGibbs(cc.vGas, t);
    expect(Math.abs(gl - gg)).toBeLessThan(1e-9);
  });
});
