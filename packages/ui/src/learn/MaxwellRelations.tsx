/**
 * Maxwell relations (curriculum 4.2): the thermodynamic square, and each of the four relations
 * checked numerically on a model fluid. Both sides are separate finite differences of the
 * model's own S, P, T and V, so their agreement is a real check, not an identity.
 */

import { useId, useState } from 'react';
import { constants, realGas } from '@thermo/core';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

const MODELS = {
  ideal: { label: 'Ideal monatomic gas', model: realGas.IDEAL_MONATOMIC },
  Ar: {
    label: 'Argon (van der Waals)',
    model: { a: realGas.SUBSTANCES.Ar.a, b: realGas.SUBSTANCES.Ar.b, cv: 1.5 },
  },
  CO2: {
    label: 'Carbon dioxide (van der Waals)',
    // Linear molecule, vibrations frozen: c_V = 5R/2.
    model: { a: realGas.SUBSTANCES.CO2.a, b: realGas.SUBSTANCES.CO2.b, cv: 2.5 },
  },
} as const;
type ModelKey = keyof typeof MODELS;

/**
 * The thermodynamic square (Born's mnemonic): each potential on an edge sits between its
 * natural variables; the diagonal arrows give the signs.
 */
export function ThermodynamicSquare() {
  const s = 150;
  const m = 30;
  const corner = (cx: number, cy: number, t: string) => (
    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" className="tsq-var">
      {t}
    </text>
  );
  const edge = (cx: number, cy: number, t: string) => (
    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" className="tsq-pot">
      {t}
    </text>
  );
  return (
    <svg
      viewBox={`0 0 ${s + 2 * m} ${s + 2 * m}`}
      className="thermo-square"
      role="img"
      aria-label="Thermodynamic square: corners V (top left), T (top right), P (bottom right), S (bottom left); edges F (top), G (right), H (bottom), U (left); arrows from S to T and from P to V."
    >
      <defs>
        <marker
          id="tsq-arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M0,0L10,5L0,10z" className="tsq-head" />
        </marker>
      </defs>
      <rect x={m} y={m} width={s} height={s} className="tsq-box" />
      <line
        x1={m + 14}
        y1={m + s - 14}
        x2={m + s - 14}
        y2={m + 14}
        className="tsq-arrow"
        markerEnd="url(#tsq-arrow)"
      />
      <line
        x1={m + s - 14}
        y1={m + s - 14}
        x2={m + 14}
        y2={m + 14}
        className="tsq-arrow"
        markerEnd="url(#tsq-arrow)"
      />
      {corner(m, m, 'V')}
      {corner(m + s, m, 'T')}
      {corner(m + s, m + s, 'P')}
      {corner(m, m + s, 'S')}
      {edge(m + s / 2, m - 14, 'F')}
      {edge(m + s + 16, m + s / 2, 'G')}
      {edge(m + s / 2, m + s + 16, 'H')}
      {edge(m - 16, m + s / 2, 'U')}
    </svg>
  );
}

export interface MaxwellRelationsProps {
  model?: ModelKey;
  T?: number;
  /** Molar volume, L/mol. */
  V?: number;
}

export function MaxwellRelations({
  model: m0 = 'Ar',
  T: T0 = 400,
  V: V0 = 1,
}: MaxwellRelationsProps) {
  const id = useId();
  const [key, setKey] = useState<ModelKey>(m0);
  const [T, setT] = useState(T0);
  const [VL, setVL] = useState(V0);
  const model = MODELS[key].model;
  const V = VL / 1000;
  const rows = realGas.maxwellRelations(model, T, V);
  const worst = Math.max(...rows.map((r) => Math.abs(r.lhs / r.rhs - 1)));
  const exact = constants.R.value / (V - model.b);

  return (
    <section className="maxwell-relations" aria-label="Maxwell relations, checked numerically">
      <div className="maxwell-relations__top">
        <ThermodynamicSquare />
        <div>
          <div className="choice-row">
            <label htmlFor={`${id}-model`}>Fluid</label>
            <select
              id={`${id}-model`}
              value={key}
              onChange={(e) => setKey(e.target.value as ModelKey)}
            >
              {(Object.keys(MODELS) as ModelKey[]).map((k) => (
                <option key={k} value={k}>
                  {MODELS[k].label}
                </option>
              ))}
            </select>
          </div>
          <div className="param-controls">
            <RangeControl
              label={
                <>
                  Temperature <Tex tex="T" />
                </>
              }
              value={T}
              min={350}
              max={1500}
              log
              unit="K"
              onChange={setT}
              testId="maxwell-T"
            />
            <RangeControl
              label={
                <>
                  Molar volume <Tex tex="V_m" />
                </>
              }
              value={VL}
              min={0.15}
              max={50}
              log
              unit="L/mol"
              onChange={setVL}
              testId="maxwell-V"
            />
          </div>
        </div>
      </div>
      <table className="leg-table" data-testid="maxwell-table">
        <caption className="muted">
          One mole at {formatNumber(T, 3)} K and {formatNumber(VL, 3)} L/mol (P ={' '}
          {formatNumber(realGas.fluidPressure(model, T, V) / 1e5, 4)} bar). Each side is a separate
          finite difference.
        </caption>
        <thead>
          <tr>
            <th scope="col">Potential</th>
            <th scope="col">Relation</th>
            <th scope="col">left side</th>
            <th scope="col">right side</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>{r.name.replace('From ', '')}</td>
              <td>
                <Tex tex={r.latex} />
              </td>
              <td>{formatNumber(r.lhs, 6)}</td>
              <td>{formatNumber(r.rhs, 6)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="readout" data-testid="maxwell-readout">
        The two sides agree to{' '}
        {worst < 1e-6 ? 'better than 1 part in a million' : `${formatNumber(worst, 2)} (relative)`}.
        For this fluid{' '}
        <Tex tex="(\partial S/\partial V)_T = (\partial P/\partial T)_V = R/(V_m - b)" /> ={' '}
        {formatNumber(exact, 6)} J/(K·m³): the attraction <Tex tex="a" /> drops out.
      </p>
    </section>
  );
}
