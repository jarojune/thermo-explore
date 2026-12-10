/**
 * Radiative exchange between two large parallel plates (curriculum 5.3), with an optional thin
 * radiation shield between them. Gray plates exchange
 *
 *   q = σ(T₁⁴ − T₂⁴) / (1/ε₁ + 1/ε₂ − 1),
 *
 * a "resistance" of (1/ε₁ + 1/ε₂ − 1) per unit σ(T⁴) difference. A shield adds a second gap in
 * series, so its resistances add, just like conduction. The plot shows how the flux grows with
 * the hot plate's temperature: as T⁴, not linearly, so a radiative "heat transfer coefficient"
 * h_r = q/(T₁ − T₂) depends strongly on temperature.
 */

import { useId, useState } from 'react';
import { constants, heatTransfer } from '@thermo/core';
import { Curve, Plot, Points } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

const SIGMA = constants.sigma_SB.value;

/** Radiative resistance of one gap between gray plates (per unit area and unit σ). */
const gap = (e1: number, e2: number) => 1 / e1 + 1 / e2 - 1;

export interface ExchangeResult {
  /** Net flux from plate 1 to plate 2, W/m². */
  q: number;
  /** Shield temperature, K (null without a shield). */
  Ts: number | null;
}

export function exchange(
  T1: number,
  T2: number,
  e1: number,
  e2: number,
  shield: number | null,
): ExchangeResult {
  if (shield === null) return { q: heatTransfer.parallelPlatesFlux(T1, T2, e1, e2), Ts: null };
  const r1 = gap(e1, shield);
  const r2 = gap(shield, e2);
  const q = (SIGMA * (T1 ** 4 - T2 ** 4)) / (r1 + r2);
  const Ts = Math.pow(T1 ** 4 - (q * r1) / SIGMA, 0.25);
  return { q, Ts };
}

export interface RadiativeExchangeProps {
  T1?: number;
  T2?: number;
}

export function RadiativeExchange({ T1: T10 = 600, T2: T20 = 300 }: RadiativeExchangeProps) {
  const markerId = `rx-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [T1, setT1] = useState(T10);
  const [T2, setT2] = useState(T20);
  const [e1, setE1] = useState(0.8);
  const [e2, setE2] = useState(0.8);
  const [withShield, setWithShield] = useState(false);
  const [es, setEs] = useState(0.05);
  const shield = withShield ? es : null;
  const now = exchange(T1, T2, e1, e2, shield);
  const black = heatTransfer.parallelPlatesFlux(T1, T2, 1, 1);
  const bare = heatTransfer.parallelPlatesFlux(T1, T2, e1, e2);
  const hr = T1 !== T2 ? now.q / (T1 - T2) : NaN;
  const TMAX = 1500;
  const qMax = Math.max(heatTransfer.parallelPlatesFlux(TMAX, T2, 1, 1), 1);

  return (
    <section className="radiative-exchange" aria-label="Radiation between two plates">
      <svg
        className="plates"
        viewBox="0 0 320 132"
        role="img"
        aria-label={`Hot plate at ${formatNumber(T1, 4)} K facing a plate at ${formatNumber(T2, 4)} K${withShield ? `, with a shield between them at ${formatNumber(now.Ts!, 4)} K` : ''}.`}
      >
        <rect x={20} y={10} width={24} height={100} className="plate plate--hot" />
        <rect x={276} y={10} width={24} height={100} className="plate plate--cold" />
        {withShield && (
          <rect x={157} y={10} width={6} height={100} className="plate plate--shield" />
        )}
        <text x={32} y={128} textAnchor="middle" className="plate__label">
          ε₁ = {formatNumber(e1, 2)}
        </text>
        <text x={288} y={128} textAnchor="middle" className="plate__label">
          ε₂ = {formatNumber(e2, 2)}
        </text>
        <line
          x1={60}
          x2={260}
          y1={60}
          y2={60}
          className="plate__arrow"
          markerEnd={`url(#${markerId})`}
        />
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX={9}
            refY={5}
            markerWidth={6}
            markerHeight={6}
            orient="auto"
          >
            <path d="M0,0 L10,5 L0,10 z" className="plate__arrowhead" />
          </marker>
        </defs>
        <text x={160} y={50} textAnchor="middle" className="plate__label">
          q = {formatNumber(now.q, 3)} W/m²
        </text>
      </svg>
      <Plot
        title={`Net radiative flux between the plates against the hot plate's temperature, with the cold plate at ${formatNumber(T2, 4)} K: black plates, the present gray plates, and the present state.`}
        x={{ domain: [T2, TMAX], label: 'hot plate T₁ (K)' }}
        y={{ domain: [0, qMax], label: 'q (W/m²)', format: (v) => formatNumber(v, 2) }}
      >
        <Curve f={(T) => heatTransfer.parallelPlatesFlux(T, T2, 1, 1)} className="ideal-dashed" />
        <Curve f={(T) => exchange(T, T2, e1, e2, shield).q} className="theory" />
        {T1 >= T2 && (
          <Points
            data={[{ x: T1, y: now.q, label: `q = ${formatNumber(now.q, 3)} W/m²` }]}
            className="state"
          />
        )}
      </Plot>
      <p className="muted">
        Dashed: two black plates, <Tex tex="\sigma(T_1^4 - T_2^4)" />. Solid: the plates as set
        {withShield ? ', with the shield' : ''}.
      </p>
      <div className="param-controls">
        <RangeControl
          label="Hot plate T₁"
          value={T1}
          min={250}
          max={TMAX}
          unit="K"
          sig={4}
          onChange={setT1}
          testId="rx-T1"
        />
        <RangeControl
          label="Cold plate T₂"
          value={T2}
          min={50}
          max={1000}
          unit="K"
          sig={4}
          onChange={setT2}
          testId="rx-T2"
        />
        <RangeControl
          label="Emissivity ε₁"
          value={e1}
          min={0.02}
          max={1}
          step={0.01}
          onChange={setE1}
          testId="rx-e1"
        />
        <RangeControl
          label="Emissivity ε₂"
          value={e2}
          min={0.02}
          max={1}
          step={0.01}
          onChange={setE2}
          testId="rx-e2"
        />
        {withShield && (
          <RangeControl
            label="Shield emissivity"
            value={es}
            min={0.02}
            max={1}
            step={0.01}
            onChange={setEs}
            testId="rx-es"
          />
        )}
      </div>
      <label className="choice-row">
        <input
          type="checkbox"
          checked={withShield}
          onChange={(e) => setWithShield(e.target.checked)}
          data-testid="rx-shield"
        />{' '}
        Put a thin shield between the plates
      </label>
      <p className="readout" data-testid="rx-readout">
        Net flux <strong>{formatNumber(now.q, 3)} W/m²</strong>
        {withShield
          ? `: the shield sits at ${formatNumber(now.Ts!, 4)} K and cuts the flux to ${formatNumber((100 * now.q) / bare, 3)} % of the unshielded ${formatNumber(bare, 3)} W/m².`
          : `, ${formatNumber((100 * now.q) / black, 3)} % of what black plates would exchange.`}{' '}
        As a heat transfer coefficient, <Tex tex="h_r = q/(T_1 - T_2)" /> = {formatNumber(hr, 3)}{' '}
        W/(m²·K).
      </p>
    </section>
  );
}
