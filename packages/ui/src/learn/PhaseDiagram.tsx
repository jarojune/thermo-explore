/**
 * Phase equilibrium of the van der Waals fluid (curriculum 4.5), in reduced variables.
 *
 * Left: the P–T phase diagram. The vapour-pressure curve from Maxwell's construction ends at
 * the critical point (1, 1); the dashed tangent at the chosen isobar's boiling point has the
 * Clausius–Clapeyron slope L/(TΔV), computed from the latent heat and the volume jump alone.
 *
 * Right: molar Gibbs free energy of the liquid and the gas along that isobar. Each phase
 * exists (perhaps as a superheated liquid or supercooled vapour) over part of the range; the
 * stable one is the lower. They cross at the boiling point, where the phases coexist.
 */

import { useState } from 'react';
import { constants, realGas } from '@thermo/core';
import { Curve, HLine, Line, Plot, Points, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

const T_DOMAIN = [0.5, 1.15] as const;
/** Water in the van der Waals model, for the numbers in kelvin and bar. */
const WATER = realGas.vdwCritical(realGas.SUBSTANCES.H2O.a, realGas.SUBSTANCES.H2O.b);

/** Saturation curve samples, t from 0.5 up to the critical point. */
const COEX = (() => {
  const ts: number[] = [];
  const ps: number[] = [];
  for (let i = 0; i <= 120; i++) {
    const t = 0.5 + (0.5 * i) / 120;
    ts.push(t);
    ps.push(t < 1 ? realGas.coexistence(Math.min(t, 1 - 1e-9)).p : 1);
  }
  return { ts, ps };
})();

/** Slope of the vapour-pressure curve, two ways: Clausius–Clapeyron, and finite differences. */
export function clapeyronCheck(t: number) {
  const c = realGas.coexistence(t);
  // In reduced units R T_c = (8/3) P_c V_c, so L/(T ΔV) becomes (8/3)(L/RT_c)/(t Δv).
  const clapeyron = ((8 / 3) * c.latent) / (t * (c.vGas - c.vLiquid));
  const h = 1e-5;
  const numeric = (realGas.coexistence(t + h).p - realGas.coexistence(t - h).p) / (2 * h);
  return { ...c, clapeyron, numeric };
}

export interface PhaseDiagramProps {
  /** Initial reduced pressure of the isobar. */
  p?: number;
}

export function PhaseDiagram({ p: p0 = 0.3 }: PhaseDiagramProps) {
  const [p, setP] = useState(p0);
  const tSat = realGas.saturationTemperature(p);
  const cc = clapeyronCheck(tSat);
  // Gibbs free energy along the isobar, by branch. Where only one solution exists it belongs
  // to the liquid below the boiling point and to the gas above it.
  const ts: number[] = [];
  const gl: number[] = [];
  const gg: number[] = [];
  for (let i = 0; i <= 200; i++) {
    const t = T_DOMAIN[0] + ((T_DOMAIN[1] - T_DOMAIN[0]) * i) / 200;
    const vs = realGas.reducedVolumes(p, t);
    const liquid = vs.length === 3 || t < tSat ? vs[0]! : NaN;
    const gas = vs.length === 3 || t >= tSat ? vs[vs.length - 1]! : NaN;
    ts.push(t);
    gl.push(Number.isNaN(liquid) ? NaN : realGas.reducedGibbs(liquid, t));
    gg.push(Number.isNaN(gas) ? NaN : realGas.reducedGibbs(gas, t));
  }
  // Subtract a straight line common to both phases (through the crossing, with the mean of the
  // two slopes −s) so the crossing is visible; it cannot move the crossing.
  const sl = realGas.reducedEntropy(cc.vLiquid, tSat);
  const sg = realGas.reducedEntropy(cc.vGas, tSat);
  const gSat = realGas.reducedGibbs(cc.vGas, tSat);
  const ref = (t: number) => gSat - ((sl + sg) / 2) * (t - tSat);
  const dl = gl.map((g, i) => g - ref(ts[i]!));
  const dg = gg.map((g, i) => g - ref(ts[i]!));
  const finite = [...dl, ...dg].filter(Number.isFinite);
  const span = Math.max(0.05, ...finite.map(Math.abs));
  const tangent = (t: number) =>
    Math.abs(t - tSat) < 0.08 ? cc.p + cc.clapeyron * (t - tSat) : NaN;
  const R = constants.R.value;

  return (
    <section className="phase-diagram" aria-label="Phase diagram and Gibbs free energy">
      <div className="phase-diagram__plots">
        <Plot
          title={`Phase diagram of the van der Waals fluid: reduced vapour pressure against reduced temperature on a log scale, ending at the critical point. The isobar p = ${formatNumber(p, 3)} meets it at t = ${formatNumber(tSat, 4)}.`}
          x={{ domain: T_DOMAIN, label: 'reduced temperature t = T/T_c' }}
          y={{ domain: [0.02, 2], label: 'reduced pressure p = P/P_c', log: true }}
        >
          <Line xs={COEX.ts} ys={COEX.ps} className="theory" />
          <Curve f={tangent} className="theory-alt" />
          <HLine y={p} label="isobar" className="vdw-trial" />
          <VLine x={1} label="critical point (1, 1)" row={1} />
          <Points data={[{ x: 1, y: 1, label: 'critical point' }]} className="corrected" />
          <Points
            data={[{ x: tSat, y: p, label: `boils at t = ${formatNumber(tSat, 4)}` }]}
            className="state"
          />
        </Plot>
        <Plot
          title={`Molar Gibbs free energy of liquid and gas along the isobar p = ${formatNumber(p, 3)}, with a common straight line subtracted. The curves cross at t = ${formatNumber(tSat, 4)}: below it the liquid is lower, above it the gas.`}
          x={{ domain: T_DOMAIN, label: 'reduced temperature t' }}
          y={{ domain: [-1.2 * span, 1.2 * span], label: 'g − reference (P_c V_c)' }}
        >
          <Line xs={ts} ys={dl} className="series-2" />
          <Line xs={ts} ys={dg} className="series-1" />
          <VLine x={tSat} label="boiling point" row={0} />
          <Points data={[{ x: tSat, y: 0, label: 'g_liquid = g_gas' }]} className="state" />
        </Plot>
      </div>
      <p className="muted">
        Left: liquid lies above the curve, gas below; the dashed tangent has the Clausius–Clapeyron
        slope. Right: <span className="leg-swatch swatch-liquid" aria-hidden="true" /> liquid,{' '}
        <span className="leg-swatch swatch-gas" aria-hidden="true" /> gas. Each line stops where
        that phase can no longer exist even as a metastable state. The lower one is stable.
      </p>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Isobar pressure <Tex tex="p = P/P_c" />
            </>
          }
          value={p}
          min={0.05}
          max={0.95}
          log
          sig={3}
          onChange={setP}
          testId="phase-p"
        />
      </div>
      <p className="readout" data-testid="phase-readout">
        Boils at t = <strong>{formatNumber(tSat, 4)}</strong> (for water&apos;s a and b:{' '}
        {formatNumber(tSat * WATER.Tc - 273.15, 3)} °C at {formatNumber((p * WATER.Pc) / 1e5, 3)}{' '}
        bar). Latent heat <Tex tex="L" /> = {formatNumber(cc.latent, 4)} <Tex tex="RT_c" /> (
        {formatNumber((cc.latent * R * WATER.Tc) / 1000, 3)} kJ/mol for water). Slope of the curve:
        Clausius–Clapeyron <Tex tex="L/(T\Delta V)" /> gives{' '}
        <span data-testid="phase-clapeyron">{formatNumber(cc.clapeyron, 5)}</span>; the curve itself
        rises at <span data-testid="phase-numeric">{formatNumber(cc.numeric, 5)}</span> (in{' '}
        <Tex tex="P_c/T_c" />
        ).
      </p>
    </section>
  );
}
