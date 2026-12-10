/**
 * Legendre transforms and the four potentials (curriculum 4.1).
 *
 * LegendreExplorer: U(S) of one mole of monatomic ideal gas at fixed volume, with the tangent
 * of slope T. The tangent touches where ∂U/∂S = T and meets the axis S = 0 at U − TS = F: the
 * Legendre transform trades the variable S for the slope T without losing information.
 *
 * PotentialChooser: "which potential?" From what is held fixed, the potential that is a
 * minimum in equilibrium, its natural variables and its differential.
 */

import { useId, useState } from 'react';
import { realGas } from '@thermo/core';
import { Curve, HLine, Plot, Points, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

const S_DOMAIN = [-15, 20] as const;

export interface LegendreExplorerProps {
  /** Initial temperature (the slope), K. */
  T?: number;
}

export function LegendreExplorer({ T: T0 = 298.15 }: LegendreExplorerProps) {
  const [T, setT] = useState(T0);
  const U = (S: number) => realGas.idealGasEnergyOfEntropy(S);
  const kJ = (x: number) => x / 1000;
  // The numerical transform, independent of the closed form F = U − TS at ∂U/∂S = T.
  const { g: F, x: S } = realGas.legendre(U, T, S_DOMAIN[0] - 30, S_DOMAIN[1] + 30);
  const Ustar = U(S);
  const tangent = (s: number) => kJ(Ustar + T * (s - S));

  return (
    <section className="legendre-explorer" aria-label="Legendre transform of U(S)">
      <Plot
        title={`Internal energy of one mole of monatomic ideal gas against its entropy, at fixed volume. The tangent of slope T = ${formatNumber(T, 3)} K touches at S = ${formatNumber(S, 3)} J/K and crosses S = 0 at F = U − TS = ${formatNumber(kJ(F), 3)} kJ.`}
        x={{ domain: S_DOMAIN, label: 'entropy S (J/K, zero at 298 K and 1 bar)' }}
        y={{ domain: [-6, 20], label: 'energy (kJ)' }}
      >
        <Curve f={(s) => kJ(U(s))} className="theory" />
        <Curve f={tangent} className="theory-alt" />
        <HLine y={0} className="zero" />
        <VLine x={0} label="S = 0" row={0} />
        <Points
          data={[
            { x: S, y: kJ(Ustar), label: `touches at U = ${formatNumber(kJ(Ustar), 4)} kJ` },
            { x: 0, y: kJ(F), label: `intercept F = ${formatNumber(kJ(F), 4)} kJ` },
          ]}
          className="state"
        />
      </Plot>
      <p className="muted">
        Solid: <Tex tex="U(S)" />. Dashed: the tangent whose slope is the temperature,{' '}
        <Tex tex="T = (\partial U/\partial S)_V" />. Its intercept is the Helmholtz free energy.
      </p>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Slope (temperature) <Tex tex="T" />
            </>
          }
          value={T}
          min={100}
          max={1000}
          log
          unit="K"
          onChange={setT}
          testId="legendre-T"
        />
      </div>
      <p className="readout" data-testid="legendre-readout">
        At <Tex tex="T" /> = {formatNumber(T, 4)} K the tangent touches at S ={' '}
        {formatNumber(Math.abs(S) < 1e-6 ? 0 : S, 4)} J/K, where U = {formatNumber(kJ(Ustar), 4)}{' '}
        kJ. Intercept: <Tex tex="F = U - TS" /> = <strong>{formatNumber(kJ(F), 4)} kJ</strong>
        {F < 0 ? ' (negative: TS exceeds U).' : '.'}
      </p>
    </section>
  );
}

/** Each potential: what it is minimal at, its natural variables, its differential. */
export const POTENTIALS = [
  {
    fixed: 'S and V (isolated, rigid, no heat)',
    name: 'Internal energy',
    symbol: 'U',
    def: 'U',
    differential: 'dU = T\\,dS - P\\,dV',
  },
  {
    fixed: 'S and P (insulated, under a free piston)',
    name: 'Enthalpy',
    symbol: 'H',
    def: 'H = U + PV',
    differential: 'dH = T\\,dS + V\\,dP',
  },
  {
    fixed: 'T and V (rigid, in a heat bath)',
    name: 'Helmholtz free energy',
    symbol: 'F',
    def: 'F = U - TS',
    differential: 'dF = -S\\,dT - P\\,dV',
  },
  {
    fixed: 'T and P (open beaker on the bench)',
    name: 'Gibbs free energy',
    symbol: 'G',
    def: 'G = H - TS',
    differential: 'dG = -S\\,dT + V\\,dP',
  },
] as const;

export function PotentialChooser() {
  const id = useId();
  const [choice, setChoice] = useState(3);
  const p = POTENTIALS[choice]!;
  return (
    <section className="potential-chooser" aria-label="Which potential?">
      <fieldset className="choice-row">
        <legend>What does the setting hold fixed?</legend>
        {POTENTIALS.map((q, i) => (
          <label key={q.symbol} htmlFor={`${id}-${i}`}>
            <input
              id={`${id}-${i}`}
              type="radio"
              name={`${id}-fixed`}
              checked={choice === i}
              onChange={() => setChoice(i)}
            />{' '}
            {q.fixed}
          </label>
        ))}
      </fieldset>
      <p className="readout" data-testid="potential-readout">
        {p.name} <Tex tex={p.def} /> is a minimum in equilibrium. Its natural variables are the ones
        held fixed: <Tex tex={p.differential} />.
      </p>
    </section>
  );
}
