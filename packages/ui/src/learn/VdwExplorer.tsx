/**
 * van der Waals isotherms (curriculum 4.3 and 4.4), in reduced variables p = P/P_c,
 * v = V/V_c, t = T/T_c, where every van der Waals gas has the same isotherms:
 *   p = 8t/(3v − 1) − 3/v².
 *
 * Above t = 1 an isotherm falls steadily. Below, it loops, and the loop is not physical: the
 * fluid splits into liquid and vapour at one pressure, the one that cuts the loop into equal
 * areas (Maxwell's construction). The trial-pressure slider shows the two areas; they balance
 * only at the saturation pressure, where liquid and vapour have equal Gibbs free energy.
 *
 * A substance menu turns the reduced numbers into kelvin, bar and litres per mole through the
 * critical point its van der Waals a and b predict (T_c = 8a/27Rb, P_c = a/27b², V_c = 3b), so
 * every number shown obeys the same model. Real critical volumes are smaller: the model's
 * Z_c = 3/8 against about 0.29 measured.
 */

import { useId, useState } from 'react';
import { constants, realGas } from '@thermo/core';
import { Area, Curve, HLine, Plot, Points, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

type Substance = keyof typeof realGas.SUBSTANCES;
const V_DOMAIN = [0.4, 10] as const;
const P_DOMAIN = [-1, 2] as const;

/** Points along the isotherm t from v1 to v2 (v1 < v2), spaced evenly in ln v. */
function isotherm(t: number, v1: number, v2: number, n = 80) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) {
    const v = v1 * (v2 / v1) ** (i / n);
    xs.push(v);
    ys.push(realGas.reducedPressure(v, t));
  }
  return { xs, ys };
}

/** The region between the isotherm and the line p from v1 to v2, as a closed polygon. */
function lobe(t: number, p: number, v1: number, v2: number) {
  const { xs, ys } = isotherm(t, v1, v2);
  return { xs: [...xs, v2, v1], ys: [...ys, p, p] };
}

export interface VdwExplorerProps {
  t?: number;
  substance?: Substance;
}

export function VdwExplorer({ t: t0 = 0.9, substance: sub0 = 'CO2' }: VdwExplorerProps) {
  const id = useId();
  const [t, setT] = useState(t0);
  const [sub, setSub] = useState<Substance>(sub0);
  const [trial, setTrial] = useState<number | null>(null);
  const [v, setV] = useState(3);
  const gas = realGas.SUBSTANCES[sub];
  const crit = realGas.vdwCritical(gas.a, gas.b);
  const VcL = crit.Vc * 1000;
  const sp = t < 1 ? realGas.spinodal(t) : null;
  const co = t < 1 && t >= 0.5 ? realGas.coexistence(t) : null;
  // Trial pressure range: where the line cuts the loop three times.
  const lo = sp ? Math.max(sp.pMin, 0) + 1e-6 : 0;
  const hi = sp ? sp.pMax - 1e-6 : 0;
  const pLine = co ? Math.min(hi, Math.max(lo, trial ?? co.p + 0.5 * (hi - co.p))) : null;
  const roots = pLine !== null ? realGas.reducedVolumes(pLine, t) : [];
  const three = roots.length === 3;
  const [v1, v2, v3] = three ? (roots as [number, number, number]) : [0, 0, 0];
  const below = three ? pLine! * (v2 - v1) - realGas.reducedWork(v1, v2, t) : 0;
  const above = three ? realGas.reducedWork(v2, v3, t) - pLine! * (v3 - v2) : 0;
  const p = realGas.reducedPressure(v, t);
  // Z = PV/RT = (3/8) p v / t, since P_c V_c = (3/8) R T_c for a van der Waals gas.
  const Z = (3 * p * v) / (8 * t);
  const inside = co ? v > co.vLiquid && v < co.vGas : false;

  return (
    <section className="vdw-explorer" aria-label="van der Waals isotherms">
      <div className="choice-row">
        <label htmlFor={`${id}-sub`}>Substance</label>
        <select id={`${id}-sub`} value={sub} onChange={(e) => setSub(e.target.value as Substance)}>
          {(Object.keys(realGas.SUBSTANCES) as Substance[]).map((k) => (
            <option key={k} value={k}>
              {realGas.SUBSTANCES[k].name}
            </option>
          ))}
        </select>
      </div>
      <Plot
        title={`van der Waals isotherm at t = T/T_c = ${formatNumber(t, 3)}, reduced pressure against reduced volume on a log scale, with the ideal gas for comparison.${co ? ` Liquid and vapour coexist at p = ${formatNumber(co.p, 4)}.` : ' Above the critical temperature there is no loop.'}`}
        x={{ domain: V_DOMAIN, label: 'reduced volume v = V/V_c', log: true }}
        y={{ domain: P_DOMAIN, label: 'reduced pressure p = P/P_c' }}
      >
        {three && (
          <>
            <Area {...lobe(t, pLine!, v1, v2)} className="vdw-lobe-below" />
            <Area {...lobe(t, pLine!, v2, v3)} className="vdw-lobe-above" />
          </>
        )}
        <Curve f={(x) => (8 * t) / (3 * x)} className="ideal-dashed" />
        <Curve f={(x) => realGas.reducedPressure(x, t)} samples={300} className="theory" />
        <HLine y={0} className="zero" />
        {co && (
          <HLine y={co.p} label="saturation" className="vdw-sat" labelPosition="below-start" />
        )}
        {pLine !== null && <HLine y={pLine} label="trial line" className="vdw-trial" />}
        <VLine x={1} label="V_c" row={0} />
        <Points
          data={[
            { x: v, y: p, label: `state: p = ${formatNumber(p, 3)}, Z = ${formatNumber(Z, 3)}` },
          ]}
          className="state"
        />
      </Plot>
      <p className="muted">
        Solid: van der Waals. Dashed: ideal gas <Tex tex="p = 8t/3v" />. Shaded: the areas between
        the trial line and the loop.
      </p>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Temperature <Tex tex="t = T/T_c" />
            </>
          }
          value={t}
          min={0.8}
          max={1.5}
          step={0.005}
          onChange={(x) => {
            setT(x);
            setTrial(null);
          }}
          testId="vdw-t"
        />
        <RangeControl
          label={
            <>
              State volume <Tex tex="v = V/V_c" />
            </>
          }
          value={v}
          min={0.45}
          max={10}
          log
          onChange={setV}
          testId="vdw-v"
        />
        {co && (
          <RangeControl
            label={
              <>
                Trial pressure <Tex tex="p" />
              </>
            }
            value={pLine!}
            min={lo}
            max={hi}
            step={(hi - lo) / 400}
            sig={4}
            onChange={setTrial}
            testId="vdw-trial"
          />
        )}
      </div>
      {co && (
        <p className="readout" data-testid="vdw-areas">
          Area below the line {formatNumber(below, 3)}, above it {formatNumber(above, 3)}
          {Math.abs(below - above) < 2e-3 * Math.max(below, above)
            ? ': equal. This is the saturation pressure.'
            : below > above
              ? ': the line is too high.'
              : ': the line is too low.'}{' '}
          <button type="button" onClick={() => setTrial(co.p)}>
            Equalize the areas
          </button>
        </p>
      )}
      <p className="readout" data-testid="vdw-readout">
        {gas.name} (model T_c = {formatNumber(crit.Tc, 4)} K, measured {formatNumber(gas.Tc, 4)} K):
        T = {formatNumber(t * crit.Tc, 4)} K
        {co
          ? `, vapour pressure ${formatNumber((co.p * crit.Pc) / 1e5, 4)} bar; liquid ${formatNumber(co.vLiquid * VcL, 3)} L/mol, vapour ${formatNumber(co.vGas * VcL, 3)} L/mol; latent heat ${formatNumber((co.latent * constants.R.value * crit.Tc) / 1000, 3)} kJ/mol.`
          : t < 1
            ? '.'
            : ', above the critical temperature: no liquid however hard it is squeezed.'}{' '}
        At the state point: P = {formatNumber((p * crit.Pc) / 1e5, 4)} bar, V ={' '}
        {formatNumber(v * VcL, 3)} L/mol, <Tex tex="Z = PV/RT" /> ={' '}
        <strong>{formatNumber(Z, 3)}</strong>
        {inside ? ' (inside the loop: the real fluid has split into liquid and vapour here)' : ''}.
      </p>
    </section>
  );
}
