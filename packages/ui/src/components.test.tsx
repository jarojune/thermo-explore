import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { act } from 'react';
import { type Readout, resetChannels, simChannel } from '@thermo/runtime';
import { getExercise } from '@thermo/core';
import { Calculator } from './learn/Calculator';
import { Exercise } from './learn/Exercise';
import { Equation } from './Equation';
import { ParamControls } from './sim/ParamControls';
import { IsothermExplorer } from './learn/IsothermExplorer';
import { niceTicks } from './plot/scale';

afterEach(() => {
  cleanup();
  resetChannels();
});

describe('Calculator @eq:ideal-gas-law', () => {
  it('solves with mixed units and switches the unknown', () => {
    render(<Calculator id="ideal-gas-law" solveFor="P" />);
    const n = screen.getByLabelText(/Amount of substance/, { selector: 'input:not([type=radio])' });
    const T = screen.getByLabelText(/Temperature/, { selector: 'input:not([type=radio])' });
    const V = screen.getByLabelText(/Volume/, { selector: 'input:not([type=radio])' });
    fireEvent.change(n, { target: { value: '1 mol' } });
    fireEvent.change(T, { target: { value: '0 °C' } });
    fireEvent.change(V, { target: { value: '22.413969545 L' } });
    const out = screen.getByTestId('calculator-result');
    expect(out.textContent).toContain('101325 Pa');
    fireEvent.change(within(out).getByRole('combobox'), { target: { value: 'atm' } });
    expect(out.textContent).toContain('1 atm');
  });

  it('reports unreadable and wrong-dimension inputs', () => {
    render(<Calculator id="ideal-gas-law" solveFor="P" />);
    fireEvent.change(
      screen.getByLabelText(/Temperature/, { selector: 'input:not([type=radio])' }),
      { target: { value: '3 kg' } },
    );
    expect(screen.getByText(/not a temperature/i)).toBeTruthy();
    expect(screen.getByTestId('calculator-result').textContent).toMatch(/Fix the highlighted/);
  });
});

describe('Exercise @concept:ideal-gas-law', () => {
  it('accepts the registry answer in another unit and rejects a wrong one', () => {
    render(<Exercise id="heated-cylinder" seed={3} />);
    const inst = getExercise('heated-cylinder')!.instance(3);
    const input = screen.getByLabelText(/Your answer/);
    fireEvent.change(input, { target: { value: `${inst.answerSI / 1e5} bar` } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByTestId('exercise-feedback').textContent).toMatch(/Correct/);
    fireEvent.change(input, { target: { value: '1 kPa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByTestId('exercise-feedback').textContent).toMatch(/Not quite/);
  });

  it('reveals hints one at a time and draws new numbers', () => {
    render(<Exercise id="heated-cylinder" seed={3} />);
    const before = screen.getByTestId('exercise-prompt').textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Hint' }));
    expect(screen.getAllByRole('listitem').length).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'New numbers' }));
    expect(screen.getByTestId('exercise-prompt').textContent).not.toBe(before);
    expect(screen.queryAllByRole('listitem').length).toBe(0);
  });
});

describe('Equation', () => {
  it('annotates every symbol in the rendered LaTeX', () => {
    const { container } = render(<Equation id="ideal-gas-law" />);
    const syms = [...container.querySelectorAll('[data-sym]')].map((e) =>
      e.getAttribute('data-sym'),
    );
    expect(new Set(syms)).toEqual(new Set(['P', 'V', 'n', 'T', 'const-R']));
  });

  it('shows live values and checks the equation against measurement @eq:ideal-gas-law-2d', () => {
    const ch = simChannel('lab');
    ch.params.set({ N: 150, T: 300, L: 2.38e-8 });
    const readout: Readout = {
      t: 1e-9,
      obs: { A: 5.68e-16, T: 301 },
      measured: {},
      averages: {
        P2: { mean: 1.1e-3, stderr: 1e-5, samples: 100, blocks: 10, weight: 1e-9 },
        T: { mean: 300, stderr: 0.5, samples: 100, blocks: 10, weight: 1e-9 },
      },
      epoch: 1,
      paramsVersion: 0,
      steps: 0,
    };
    act(() => ch.readout.set(readout));
    render(<Equation id="ideal-gas-law-2d" bind="lab" check="P" />);
    expect(screen.getByTestId('value-N').textContent).toContain('150');
    expect(screen.getByTestId('value-T').textContent).toContain('300.00 ± 0.50 K');
    const check = screen.getByTestId('equation-check').textContent!;
    // N k T / A = 150 · 1.380649e-23 · 300 / 5.68e-16 = 1.0938e-3 N/m
    expect(check).toContain('1.094 mN/m');
    expect(check).toMatch(/\+0\.6 %/);
  });

  it('highlights a symbol when its legend row is focused', () => {
    const { container } = render(<Equation id="ideal-gas-law" />);
    const rows = screen.getAllByRole('row');
    fireEvent.focus(rows[1]!);
    expect(container.querySelectorAll('[data-sym].is-active').length).toBeGreaterThan(0);
    expect(screen.getByRole('tooltip')).toBeTruthy();
  });
});

describe('ParamControls', () => {
  it('writes display-unit edits to the channel in SI', () => {
    const ch = simChannel('lab');
    ch.params.set({ N: 150, T: 300, L: 2.38e-8 });
    render(
      <ParamControls
        bind="lab"
        engine="particle-lab"
        presets={[{ label: 'Hot', values: { T: 900 } }]}
      />,
    );
    fireEvent.change(screen.getByLabelText('Box size in nm'), { target: { value: '15' } });
    expect(ch.params.get().L).toBeCloseTo(15e-9, 15);
    fireEvent.click(screen.getByRole('button', { name: 'Hot' }));
    expect(ch.params.get().T).toBe(900);
    const slider = screen.getByLabelText(/Temperature/, { selector: 'input[type=range]' });
    expect(slider.getAttribute('aria-valuetext')).toBe('900 K');
  });
});

describe('IsothermExplorer @eq:ideal-gas-law', () => {
  it('computes P from the registry as the sliders move', () => {
    render(<IsothermExplorer initial={{ n: 1, T: 300, V: 24 }} />);
    expect(screen.getByTestId('isotherm-readout').textContent).toContain('103.9 kPa');
    fireEvent.change(screen.getByLabelText(/Volume/, { selector: 'input:not([type=radio])' }), {
      target: { value: '12' },
    });
    expect(screen.getByTestId('isotherm-readout').textContent).toContain('207.9 kPa');
  });
});

describe('niceTicks', () => {
  it('produces round steps', () => {
    expect(niceTicks(0, 1, 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(niceTicks(2, 50, 5)).toEqual([10, 20, 30, 40, 50]);
  });
});
