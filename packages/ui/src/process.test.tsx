import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { idealGasProcess as igp } from '@thermo/core';
import { ProcessExplorer, toLegSteps, totals } from './learn/ProcessExplorer';
import { CycleBuilder, cycleFlows, CYCLES } from './learn/CycleBuilder';
import { EnergySankey } from './viz/EnergySankey';
import { EinsteinCurves } from './learn/EinsteinCurves';
import { ProcessDiagrams } from './learn/ProcessDiagrams';

afterEach(cleanup);

const num = (s: string) => Number(s.replace('−', '-').replace('+', ''));

describe('ProcessExplorer @concept:first-law', () => {
  it('tabulates each leg and the totals, and the ledger closes', () => {
    render(<ProcessExplorer />);
    const table = screen.getByTestId('leg-table');
    expect(within(table).getAllByRole('row')).toHaveLength(4); // header, 2 legs, total
    expect(screen.getByTestId('energy-ledger').textContent).toMatch(/the first law holds/);
    // Expanding 20 → 40 L at 300 K start, constant P: W = −PΔV = −nRT₀ = −2494 J.
    const firstLeg = within(table).getAllByRole('row')[1]!;
    const W = num(within(firstLeg).getAllByRole('cell')[1]!.textContent!);
    expect(W).toBeCloseTo(-2494, 0);
  });

  it('edits legs, adds them, and closes the path into a cycle with an efficiency', () => {
    render(<ProcessExplorer />);
    fireEvent.change(screen.getByLabelText('Leg 1 final volume (L)'), { target: { value: '60' } });
    expect(screen.getByTestId('process-readout').textContent).toMatch(/to 1200 K, 60 L/);
    fireEvent.click(screen.getByRole('button', { name: 'Heat, then expand' }));
    fireEvent.click(screen.getByRole('button', { name: 'Return to the start' }));
    expect(within(screen.getByTestId('leg-table')).getAllByRole('row')).toHaveLength(6);
    expect(screen.getByTestId('process-readout').textContent).toMatch(/A closed cycle/);
    // A rectangle on P–V: the net work is P₁ΔV = nRT₁ = 2494 J.
    expect(screen.getByTestId('process-readout').textContent).toMatch(/delivers 2490 J/);
    expect(screen.getByTestId('process-readout').textContent).toMatch(/η = \d/);
    fireEvent.click(screen.getByRole('button', { name: 'Remove leg 4' }));
    expect(screen.getByTestId('process-readout').textContent).not.toMatch(/closed cycle/);
    fireEvent.change(screen.getByLabelText('Leg 1 process'), { target: { value: 'adiabatic' } });
    expect(screen.getByLabelText('Leg 1 final volume (L)')).toHaveProperty('value', '10');
  });

  it('compare mode: same end states, same ΔU, different Q and W', () => {
    render(<ProcessExplorer compare />);
    const text = screen.getByTestId('compare-readout').textContent!;
    expect(text).toMatch(/Same start, same end/);
    expect(screen.getAllByTestId('energy-ledger')).toHaveLength(2);
    const presets = [
      [
        { kind: 'isobaric' as const, to: 40 },
        { kind: 'isochoric' as const, to: 1200 },
      ],
      [
        { kind: 'isochoric' as const, to: 600 },
        { kind: 'isobaric' as const, to: 40 },
      ],
    ];
    const s0 = igp.stateFromTVn(300, 0.02, 1);
    const [a, b] = presets.map((p) => totals(igp.buildPath(igp.MONATOMIC, s0, toLegSteps(p))));
    expect(a!.dU).toBeCloseTo(b!.dU, 6);
    expect(Math.abs(a!.W - b!.W)).toBeGreaterThan(1000);
  });
});

describe('ProcessDiagrams @concept:processes-and-heat-capacities', () => {
  /** The x coordinates of a path's points ("M1,2L3,4…"). */
  const pathXs = (d: string) => [...d.matchAll(/[ML]([-\d.e]+),/g)].map((m) => Number(m[1]));

  it.each([300, 1200])(
    'an adiabat is a vertical line on T–S, on an axis of sensible width (T₀ = %d K)',
    (T0) => {
      const s0 = igp.stateFromTVn(T0, 0.02, 1);
      const legs = igp.buildPath(igp.DIATOMIC, s0, [{ kind: 'adiabatic', to: 0.005 }]);
      const { container } = render(
        <ProcessDiagrams gas={igp.DIATOMIC} paths={[{ legs, label: 'Adiabat' }]} />,
      );
      const ts = container.querySelectorAll('figure.plot')[1]!;
      const xs = pathXs(ts.querySelector('path.leg')!.getAttribute('d')!);
      expect(xs.length).toBeGreaterThan(10);
      expect(new Set(xs).size).toBe(1);
      // Tick labels are ordinary numbers of order n·R, not rounding noise like 1e-16.
      const ticks = [...ts.querySelectorAll('.plot-axis text')].map((t) => t.textContent!);
      const xTicks = ticks.slice(0, ticks.length / 2);
      expect(xTicks.join(' ')).not.toMatch(/e[-−]|×10/);
      const values = xTicks.map(num).filter(Number.isFinite);
      expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.5);
    },
  );
});

describe('CycleBuilder @concept:heat-engines', () => {
  it('the Carnot cycle reaches the Carnot limit; Otto falls short', () => {
    render(<CycleBuilder />);
    expect(screen.getByTestId('cycle-readout').textContent).toMatch(/this cycle 62\.5%/);
    expect(screen.getByTestId('cycle-readout').textContent).toMatch(/Carnot limit 62\.5%/);
    fireEvent.click(screen.getByLabelText('Otto'));
    const otto = screen.getByTestId('cycle-readout').textContent!;
    // Diatomic, r = 8: η = 1 − 8^(−0.4) = 56.5%.
    expect(otto).toMatch(/this cycle 56\.5%/);
    expect(screen.getByTestId('sankey').querySelector('svg')!.getAttribute('aria-label')).toMatch(
      /In: from hot, Q h .* Out: work out, W .*to cold, Q c/,
    );
  });

  it('run backwards, a Carnot cycle is a refrigerator at the Carnot COP', () => {
    render(<CycleBuilder />);
    fireEvent.click(screen.getByLabelText(/Run it backwards/));
    const text = screen.getByTestId('cycle-readout').textContent!;
    // 800 K and 300 K: COP_R = 300/500 = 0.6, COP_HP = 1.6.
    expect(text).toMatch(/= 0\.6 \(Carnot limit/);
    expect(text).toMatch(/= 1\.6 \(limit 1\.6\)/);
  });

  it('a perfect regenerator lifts the Stirling cycle to the Carnot efficiency', () => {
    const legs = CYCLES.stirling.build(igp.DIATOMIC, CYCLES.stirling.defaults);
    const plain = cycleFlows(legs, false);
    const regen = cycleFlows(legs, true);
    expect(plain.efficiency).toBeLessThan(0.625);
    expect(regen.efficiency).toBeCloseTo(0.625, 10);
    render(<CycleBuilder initial="stirling" />);
    fireEvent.click(screen.getByLabelText('Perfect regenerator'));
    expect(screen.getByTestId('cycle-readout').textContent).toMatch(/this cycle 62\.5%/);
  });

  it('every cycle at its default settings is an engine below the Carnot limit', () => {
    for (const def of Object.values(CYCLES)) {
      const f = cycleFlows(def.build(igp.DIATOMIC, def.defaults), false);
      expect(f.workOut).toBeGreaterThan(0);
      expect(f.efficiency).toBeLessThanOrEqual(1 - f.Tmin / f.Tmax + 1e-12);
    }
  });
});

describe('EnergySankey', () => {
  it('describes its flows for screen readers', () => {
    render(
      <EnergySankey
        device="engine"
        inputs={[{ label: 'Q_h', value: 100, kind: 'heat' }]}
        outputs={[
          { label: 'W', value: 40, kind: 'work' },
          { label: 'Q_c', value: 60, kind: 'cold' },
        ]}
      />,
    );
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'Energy flow. In: Q h 100 J. Out: W 40 J, Q c 60 J.',
    );
  });
});

describe('EinsteinCurves @concept:third-law', () => {
  it('heat capacity and entropy fall towards zero as T halves, never reaching it', () => {
    render(<EinsteinCurves />);
    const rows = within(screen.getByTestId('halvings')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(7);
    const S = rows.map((r) => within(r).getAllByRole('cell')[1]!.textContent!);
    // Six halvings from 150 K: S/Nk_B ≈ 1.6 × 10⁻²⁰, tiny but not zero.
    expect(S[6]).toMatch(/^1\.\d+ × 10⁻²⁰$/);
    expect(screen.getByTestId('einstein-readout').textContent).toMatch(/θE.*= 116 K/);
    fireEvent.change(screen.getByLabelText(/Temperature/), { target: { value: '600' } });
    // Far above θ_E: Dulong–Petit, C/Nk_B → 1.
    expect(screen.getByTestId('einstein-readout').textContent).toMatch(/= 0\.99\d/);
  });
});
