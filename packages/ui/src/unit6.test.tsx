import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PARTITION, constants, createRng, fluctuations } from '@thermo/core';
import * as realFluids from '@thermo/core/real-fluids';
import { type Readout, resetChannels, simChannel } from '@thermo/runtime';
import { RankineCycle, RefrigerationCycle } from './learn/RealFluidCycles';
import { JarzynskiLab } from './learn/JarzynskiLab';
import { ErasureLab, SzilardEngine } from './learn/InformationLabs';
import { PistonLabView } from './sim/PistonLabView';
import { HeatGridView } from './sim/HeatGridView';
import { SANDBOX_LABS, decodeSandbox, encodeSandbox } from './sim/Sandbox';
import { formatNumber } from './format';

afterEach(() => {
  cleanup();
  resetChannels();
});

const slider = (testId: string) => screen.getByTestId(testId).querySelector('input')!;

function readout(obs: Record<string, number>, params: Record<string, number>, id: string) {
  const ch = simChannel(id);
  ch.params.set(params);
  const r: Readout = {
    t: 1e-9,
    obs,
    measured: {},
    averages: {},
    epoch: 1,
    paramsVersion: 0,
    steps: 0,
  };
  act(() => ch.readout.set(r));
}

describe('RankineCycle @concept:engineering-cycles', () => {
  it('reports the core model’s efficiency and loses efficiency with a lossy turbine', () => {
    render(<RankineCycle Pboiler={8e6} Pcondenser={10e3} turbineC={480} />);
    const ideal = realFluids.rankineCycle({
      Pboiler: 8e6,
      Pcondenser: 10e3,
      Tturbine: 480 + 273.15,
    });
    const text = () => screen.getByTestId('rankine-readout').textContent ?? '';
    expect(text()).toContain(`${formatNumber(100 * ideal.efficiency, 3)} %`);
    expect(text()).toContain(`${formatNumber(100 * ideal.carnot, 3)} %`);
    expect(ideal.efficiency).toBeLessThan(ideal.carnot);
    expect(screen.getByTestId('rankine-states').querySelectorAll('tbody tr')).toHaveLength(4);
    fireEvent.change(slider('rankine-eta-t'), { target: { value: '0.8' } });
    const lossy = realFluids.rankineCycle({
      Pboiler: 8e6,
      Pcondenser: 10e3,
      Tturbine: 480 + 273.15,
      etaTurbine: 0.8,
    });
    expect(lossy.efficiency).toBeLessThan(ideal.efficiency);
    expect(text()).toContain(`${formatNumber(100 * lossy.efficiency, 3)} %`);
  });

  it('warns about wet steam when the turbine takes saturated vapour', () => {
    render(<RankineCycle Pboiler={8e6} Pcondenser={10e3} turbineC={250} />);
    const text = screen.getByTestId('rankine-readout').textContent ?? '';
    expect(text).toMatch(/saturated vapour/);
    expect(text).toMatch(/erode/);
  });
});

describe('RefrigerationCycle @concept:engineering-cycles', () => {
  it('reports the COP and loses COP as the condenser gets hotter', () => {
    render(<RefrigerationCycle evaporatorC={-10} condenserC={40} />);
    const c = realFluids.vaporCompressionCycle({ Tevaporator: 263.15, Tcondenser: 313.15 });
    const text = () => screen.getByTestId('fridge-readout').textContent ?? '';
    expect(text()).toContain(formatNumber(c.cop, 3));
    expect(text()).toContain(formatNumber(c.copCarnot, 3));
    fireEvent.change(slider('fridge-condenser'), { target: { value: '55' } });
    const hot = realFluids.vaporCompressionCycle({ Tevaporator: 263.15, Tcondenser: 328.15 });
    expect(hot.cop).toBeLessThan(c.cop);
    expect(text()).toContain(formatNumber(hot.cop, 3));
  });
});

describe('JarzynskiLab @concept:fluctuation-theorems', () => {
  it('shows mean work above ΔF and a Jarzynski estimate close to it', () => {
    render(<JarzynskiLab runs={1000} steps={50} seed={4} duration={0.5} />);
    const rng = createRng(4);
    const p = { kind: 'stiffness' as const, k0: 1, k1: 4, distance: 3, duration: 0.5 };
    const fwd = fluctuations.trapWork(p, rng, { runs: 1000, steps: 50 });
    const mean = fluctuations.workStats(fwd.works).mean;
    const est = fluctuations.jarzynskiEstimate(fwd.works);
    expect(mean).toBeGreaterThan(fwd.deltaF);
    expect(Math.abs(est - fwd.deltaF)).toBeLessThan(0.1);
    const text = screen.getByTestId('jarzynski-readout').textContent ?? '';
    expect(text).toContain(`ΔF = ${formatNumber(Math.log(4) / 2, 3)} kT`);
    expect(text).toContain(formatNumber(mean, 3));
    expect(text).toContain(formatNumber(est, 3));
    fireEvent.click(screen.getByRole('radio', { name: /Drag the trap/ }));
    expect(screen.getByTestId('jarzynski-readout').textContent).toContain('ΔF = 0 kT');
  });
});

describe('SzilardEngine @concept:information-and-thermodynamics', () => {
  it('averages kT ln 2 per cycle at f = ½', () => {
    render(<SzilardEngine fraction={0.5} />);
    fireEvent.click(screen.getByRole('button', { name: '100 cycles' }));
    const text = screen.getByTestId('szilard-readout').textContent ?? '';
    expect(text).toMatch(/Average over 100 cycles/);
    expect(text).toContain(`${formatNumber(Math.LN2, 3)} kT`);
  });

  it('gains less than ln 2 on average off centre', () => {
    render(<SzilardEngine fraction={0.2} seed={9} />);
    fireEvent.click(screen.getByRole('button', { name: '100 cycles' }));
    const text = screen.getByTestId('szilard-readout').textContent ?? '';
    const m = /Average over 100 cycles: ([\d.]+) kT/.exec(text)!;
    const mean = Number(m[1]);
    // H(0.2) = 0.500 nats; 100 cycles scatter by about 0.06.
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.2);
    expect(text).toMatch(/0\.722 bits/);
  });
});

describe('ErasureLab @concept:information-and-thermodynamics', () => {
  it('erases a batch in chunks and never beats Landauer on average', async () => {
    render(<ErasureLab runs={6} chunk={2} duration={2} seed={3} />);
    fireEvent.click(screen.getByRole('button', { name: 'Erase 6 bits' }));
    await waitFor(
      () => expect(screen.getByTestId('erasure-readout').textContent).toMatch(/over 6 bits/),
      { timeout: 10_000 },
    );
    const text = screen.getByTestId('erasure-readout').textContent ?? '';
    const mean = Number(/⟨W⟩ = ([\d.]+) kT/.exec(text)![1]);
    expect(mean).toBeGreaterThan(Math.LN2);
  });
});

describe('PistonLabView demon @concept:information-and-thermodynamics', () => {
  it('shows the demon’s ledger: the gas loses entropy, the records cost more', () => {
    const bits = 300;
    readout(
      {
        partition: PARTITION.demon,
        TL: 150,
        TR: 450,
        T: 300,
        Y: 2e-8,
        A: 1e-15,
        Q: 0,
        W: 0,
        dE: 1e-23,
        E: 200 * 300 * constants.k_B.value,
        bits,
        passes: 80,
        dSgas: -40 * constants.k_B.value,
        Sdemon: bits * Math.LN2 * constants.k_B.value,
      },
      { N: 200, T: 300, T2: 300, partition: PARTITION.demon, Td: 300 },
      'demon',
    );
    render(<PistonLabView sim={null} id="demon" />);
    const ledger = screen.getByTestId('demon-ledger').textContent ?? '';
    expect(ledger).toContain('300');
    expect(ledger).toContain('−40.0');
    expect(ledger).toContain(`+${Math.round(bits * Math.LN2)}`);
    expect(ledger).toContain(`+${Math.round(bits * Math.LN2 - 40)}`);
    // Nothing flows in or out: rounding drift is judged against the gas's total energy.
    expect(screen.getByTestId('energy-ledger').textContent).toMatch(/the first law holds/);
  });
});

describe('HeatGridView entropy @concept:entropy-production', () => {
  it('offers an entropy map and an entropy ledger only when asked', () => {
    const obs = {
      t: 10,
      Tmean: 320,
      Sgen: 0.0123,
      Sexport: 0.0123,
      SgenTotal: 0.5,
      SexpTotal: 0.4,
    };
    readout(obs, { Thot: 373.15, Tcold: 273.15 }, 'grid');
    render(<HeatGridView sim={null} id="grid" options={{ entropy: true }} />);
    expect(screen.getByTestId('heat-entropy').textContent).toMatch(/0\.0123 W\/K/);
    expect(screen.getByTestId('heat-map-entropy')).toBeTruthy();
    cleanup();
    readout(obs, { Thot: 373.15, Tcold: 273.15 }, 'grid2');
    render(<HeatGridView sim={null} id="grid2" />);
    expect(screen.queryByTestId('heat-entropy')).toBeNull();
  });
});

describe('Sandbox URL @concept:sandbox', () => {
  it('round-trips the lab, view options and plotted observables', () => {
    const s = decodeSandbox(
      '?lab=heat-grid&view=entropy&hide=brushes&plot=Sgen,Tmean',
      'piston-lab',
    );
    expect(s).toEqual({
      lab: 'heat-grid',
      view: { profile: true, brushes: false, entropy: true },
      plot: ['Sgen', 'Tmean'],
    });
    const q = encodeSandbox(s, new URLSearchParams('heat-grid.Thot=400'));
    expect(q.get('heat-grid.Thot')).toBe('400');
    expect(decodeSandbox(`?${q.toString()}`, 'piston-lab')).toEqual(s);
  });

  it('falls back to defaults for unknown labs and strips odd observable names', () => {
    const s = decodeSandbox('?lab=nonsense&plot=<script>', 'piston-lab');
    expect(s.lab).toBe('piston-lab');
    expect(s.plot).toEqual(SANDBOX_LABS['piston-lab']!.plot);
    const q = encodeSandbox(s, new URLSearchParams());
    expect(q.toString()).toBe('lab=piston-lab');
  });
});
