/**
 * Ising temperature scan (curriculum 3.5): heats one lattice step by step from the ordered
 * state, measuring the magnetization and heat capacity at each temperature, and plots them
 * against the exact infinite-lattice results (Yang's magnetization, the heat capacity from
 * Onsager's energy). Runs on the main thread a temperature at a time, so the points appear as
 * they are measured; the same `measureAt` routine is checked against Onsager in core's tests.
 */

import { useEffect, useId, useRef, useState } from 'react';
import {
  MC_START,
  createLattice,
  createRng,
  measureAt,
  statMech,
  type ScanPoint,
} from '@thermo/core';
import { Curve, Plot, Points, VLine } from '../plot/Plot';
import { formatNumber } from '../format';

const T_MIN = 1;
const T_MAX = 4;
const STEP = 0.1;
const SIZES = [16, 32, 64] as const;

/** Heat capacity per spin of the infinite lattice: dU/dT from Onsager's energy, in k_B. */
function exactHeatCapacity(t: number): number {
  const h = 1e-4 * t;
  return (statMech.isingEnergyPerSpin(t + h) - statMech.isingEnergyPerSpin(t - h)) / (2 * h);
}

export interface IsingScanProps {
  /** Lattice side to start with (16, 32 or 64). */
  L?: 16 | 32 | 64;
  /** Sweeps to equilibrate and to measure at each temperature. */
  equilibrate?: number;
  measure?: number;
}

export function IsingScan({ L: L0 = 32, equilibrate = 300, measure = 1000 }: IsingScanProps) {
  const id = useId();
  const [L, setL] = useState<number>(L0);
  const [points, setPoints] = useState<ScanPoint[]>([]);
  const [running, setRunning] = useState(false);
  const cancel = useRef<() => void>(() => {});

  useEffect(() => () => cancel.current(), []);

  const run = () => {
    cancel.current();
    setPoints([]);
    setRunning(true);
    const rng = createRng(L * 1000 + 7);
    const lattice = createLattice(L, 1, T_MIN, 0, MC_START.up, rng);
    const temps: number[] = [];
    for (let t = T_MIN; t <= T_MAX + 1e-9; t += STEP) temps.push(Math.round(t * 100) / 100);
    let k = 0;
    let timer = 0;
    const next = () => {
      if (k >= temps.length) {
        setRunning(false);
        return;
      }
      const p = measureAt(lattice, temps[k]!, 0, equilibrate, measure, rng);
      setPoints((ps) => [...ps, p]);
      k++;
      timer = window.setTimeout(next, 0);
    };
    timer = window.setTimeout(next, 0);
    cancel.current = () => {
      window.clearTimeout(timer);
      setRunning(false);
    };
  };

  const last = points.at(-1);
  const tc = statMech.ISING_TC;

  return (
    <section className="ising-scan" aria-label="Ising model temperature scan">
      <div className="choice-row">
        <label htmlFor={`${id}-L`}>Lattice</label>
        <select
          id={`${id}-L`}
          value={L}
          disabled={running}
          onChange={(e) => setL(Number(e.target.value))}
        >
          {SIZES.map((n) => (
            <option key={n} value={n}>
              {n} × {n}
            </option>
          ))}
        </select>
        <button type="button" onClick={running ? () => cancel.current() : run}>
          {running ? 'Stop' : points.length ? 'Scan again' : 'Run the scan'}
        </button>
      </div>
      <Plot
        title={`Magnetization per spin against temperature for a ${L} × ${L} lattice, with Yang's exact result for an infinite lattice. ${points.length} of 31 temperatures measured.`}
        x={{ domain: [T_MIN, T_MAX], label: 'temperature k_BT/J' }}
        y={{ domain: [0, 1.05], label: '⟨|m|⟩' }}
      >
        <Curve
          f={(t) => statMech.isingSpontaneousMagnetization(t)}
          samples={300}
          className="theory"
        />
        <VLine x={tc} label="T_c" className="mark-ideal" />
        <Points
          className="measured"
          data={points.map((p) => ({
            x: p.kT,
            y: p.absM,
            label: `k_BT = ${p.kT}: ⟨|m|⟩ = ${formatNumber(p.absM, 3)}`,
          }))}
        />
      </Plot>
      <Plot
        title={`Heat capacity per spin against temperature for a ${L} × ${L} lattice, from energy fluctuations, with the exact infinite-lattice curve.`}
        x={{ domain: [T_MIN, T_MAX], label: 'temperature k_BT/J' }}
        y={{ domain: [0, 3], label: 'C/Nk_B' }}
      >
        <Curve
          f={(t) => (Math.abs(t - tc) < 2e-3 ? Number.NaN : Math.min(3.5, exactHeatCapacity(t)))}
          samples={600}
          className="theory"
        />
        <VLine x={tc} label="T_c" className="mark-ideal" />
        <Points
          className="measured"
          data={points.map((p) => ({
            x: p.kT,
            y: Math.min(p.heatCapacity, 3),
            label: `k_BT = ${p.kT}: C/Nk_B = ${formatNumber(p.heatCapacity, 3)}`,
          }))}
        />
      </Plot>
      <p className="readout" data-testid="ising-scan-readout" aria-live="polite">
        {last
          ? `${points.length} of 31 temperatures done. At k_BT = ${formatNumber(last.kT, 3)} J: ⟨|m|⟩ = ${formatNumber(last.absM, 3)} (exact, infinite lattice: ${formatNumber(statMech.isingSpontaneousMagnetization(last.kT), 3)}), C/Nk_B = ${formatNumber(last.heatCapacity, 3)}.`
          : `Press “Run the scan” to heat a ${L} × ${L} lattice from k_BT = 1 J to 4 J, ${equilibrate} sweeps to settle and ${measure} to measure at each step.`}
      </p>
    </section>
  );
}
