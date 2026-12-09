/**
 * Analytic isotherm explorer: P against V for an ideal gas, from the registry's ideal gas law.
 * The state point moves with the sliders; the highlighted curve is its isotherm (PV constant).
 */

import { useId, useState } from 'react';
import { requireEquation } from '@thermo/core';
import { Curve, Plot, Points } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';

export interface IsothermExplorerProps {
  /** Background isotherms, K. */
  temperatures?: number[];
  initial?: { n?: number; T?: number; V?: number };
}

const V_RANGE: [number, number] = [2, 50]; // L
const P_MAX = 1000; // kPa

export function IsothermExplorer({
  temperatures = [150, 300, 600],
  initial = {},
}: IsothermExplorerProps) {
  const eq = requireEquation('ideal-gas-law');
  const [n, setN] = useState(initial.n ?? 1);
  const [T, setT] = useState(initial.T ?? 300);
  const [V, setV] = useState(initial.V ?? 24);
  const id = useId();
  // Display units: V in L, P in kPa. The registry works in SI.
  const P = (vL: number, temp: number) => eq.solveFor('P', { n, T: temp, V: vL * 1e-3 }) / 1e3;
  const Pnow = P(V, T);

  const slider = (
    key: string,
    label: React.ReactNode,
    value: number,
    set: (v: number) => void,
    min: number,
    max: number,
    step: number,
    unit: string,
  ) => (
    <div className="param-control">
      <label htmlFor={`${id}-${key}`}>{label}</label>
      <input
        id={`${id}-${key}`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={`${value} ${unit}`}
        onChange={(e) => set(Number(e.target.value))}
      />
      <span className="param-control__value">
        <output>{value}</output> <span className="unit">{unit}</span>
      </span>
    </div>
  );

  return (
    <section className="isotherms" aria-label="Isotherm explorer">
      <Plot
        title={`Isotherms of ${n} mol of ideal gas; the current state is at V = ${V} L, T = ${T} K, P = ${formatNumber(Pnow, 3)} kPa`}
        x={{ domain: V_RANGE, label: 'volume V (L)' }}
        y={{ domain: [0, P_MAX], label: 'pressure P (kPa)' }}
      >
        {temperatures.map((t) => (
          <Curve key={t} f={(v) => P(v, t)} className="isotherm" />
        ))}
        <Curve f={(v) => P(v, T)} className="isotherm current" />
        <Points data={[{ x: V, y: Math.min(Pnow, P_MAX * 1.2) }]} className="state" r={6} />
      </Plot>
      <p className="isotherm-legend muted">
        Faint curves: {temperatures.map((t) => `${t} K`).join(', ')}. Bold: the current temperature.
      </p>
      <div className="param-controls">
        {slider(
          'n',
          <>
            Amount <Tex tex="n" />
          </>,
          n,
          setN,
          0.1,
          3,
          0.1,
          'mol',
        )}
        {slider(
          'T',
          <>
            Temperature <Tex tex="T" />
          </>,
          T,
          setT,
          50,
          900,
          10,
          'K',
        )}
        {slider(
          'V',
          <>
            Volume <Tex tex="V" />
          </>,
          V,
          setV,
          V_RANGE[0],
          V_RANGE[1],
          0.5,
          'L',
        )}
      </div>
      <p className="readout" data-testid="isotherm-readout">
        <Tex tex="P = \dfrac{nRT}{V}" /> = <strong>{formatNumber(Pnow, 4)} kPa</strong>
        <span className="muted">
          {' '}
          · <Tex tex="PV" /> = {formatNumber(Pnow * V, 4)} J, the same everywhere on this isotherm
        </span>
      </p>
    </section>
  );
}
