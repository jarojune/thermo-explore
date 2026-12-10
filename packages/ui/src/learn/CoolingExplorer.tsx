/**
 * Cooling of a slab (curriculum 5.2): a plate of half-thickness L, initially at T_i, dropped into
 * a fluid at T∞ with heat transfer coefficient h on both faces. The exact solution (the
 * eigenfunction series of the heat equation) is compared with the lumped model, Newton's
 * exponential with τ = ρcL/h. The Biot number Bi = hL/k decides which regime applies: below
 * about 0.1 the inside keeps up with the surface and the lumped model is accurate; above it the
 * centre lags and the lumped model cools too fast.
 */

import { useId, useMemo, useState } from 'react';
import { HEAT_MATERIALS, heatTransfer } from '@thermo/core';
import { Curve, Plot, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

const TI = 363.15;
const TINF = 293.15;
const C0 = 273.15;
/** Materials worth cooling (still air is not a solid). */
const SOLIDS = HEAT_MATERIALS.map((m, i) => ({ m, i })).filter(({ m }) => m.id !== 'air');

function timeUnit(t: number): { div: number; name: string } {
  if (t < 300) return { div: 1, name: 's' };
  if (t < 3 * 3600) return { div: 60, name: 'min' };
  if (t < 3 * 86_400) return { div: 3600, name: 'h' };
  return { div: 86_400, name: 'days' };
}

export interface CoolingExplorerProps {
  /** Material id (HEAT_MATERIALS). */
  material?: string;
  /** Half-thickness, m. */
  L?: number;
  /** Heat transfer coefficient, W/(m²·K). */
  h?: number;
}

export function CoolingExplorer({
  material: mat0 = 'steel',
  L: L0 = 0.02,
  h: h0 = 50,
}: CoolingExplorerProps) {
  const id = useId();
  const [mi, setMi] = useState(
    Math.max(
      0,
      HEAT_MATERIALS.findIndex((m) => m.id === mat0),
    ),
  );
  const [L, setL] = useState(L0);
  const [h, setH] = useState(h0);
  const m = HEAT_MATERIALS[mi]!;
  const alpha = m.k / (m.rho * m.c);
  const Bi = heatTransfer.biotNumber(h, L, m.k);
  const tau = (m.rho * m.c * L) / h;
  const sol = useMemo(() => heatTransfer.slabSolution(Bi, 80), [Bi]);
  // Show until the exact mean has fallen to about 3 % (or the lumped one, if later).
  const z1 = sol.zeta[0]!;
  const c1 = ((4 * Math.sin(z1)) / (2 * z1 + Math.sin(2 * z1))) * (Math.sin(z1) / z1);
  const foEnd = Math.log(c1 / 0.03) / (z1 * z1);
  const tEnd = Math.max((foEnd * L * L) / alpha, 3.5 * tau);
  const u = timeUnit(tEnd);
  const toC = (theta: number) => TINF - C0 + theta * (TI - TINF);
  // 80 terms converge for Fo ≥ 10⁻³ (the plot cannot resolve earlier times anyway).
  const Fo = (tu: number) => Math.max(1e-3, (alpha * tu * u.div) / (L * L));
  const exactAtTau = toC(sol.mean((alpha * tau) / (L * L)));
  const lumpedAtTau = toC(Math.exp(-1));
  const lumpedOk = Bi < 0.1;

  return (
    <section className="cooling-explorer" aria-label="Cooling of a slab: exact against lumped">
      <div className="choice-row">
        <label htmlFor={`${id}-mat`}>Material</label>
        <select id={`${id}-mat`} value={mi} onChange={(e) => setMi(Number(e.target.value))}>
          {SOLIDS.map(({ m: mm, i }) => (
            <option key={mm.id} value={i}>
              {mm.name} (k = {mm.k} W/(m·K))
            </option>
          ))}
        </select>
      </div>
      <Plot
        title={`A ${m.name.toLowerCase()} plate ${formatNumber(2 * L * 1000, 3)} mm thick cooling from 90 °C in a 20 °C fluid: exact mean and centre temperatures against the lumped model. Bi = ${formatNumber(Bi, 3)}.`}
        x={{ domain: [0, tEnd / u.div], label: `time (${u.name})` }}
        y={{ domain: [15, 95], label: 'temperature (°C)' }}
      >
        <Curve
          f={(t) => toC(Math.exp(-(t * u.div) / tau))}
          className="ideal-dashed"
          samples={160}
        />
        <Curve f={(t) => toC(sol.centre(Fo(t)))} className="theory-alt" samples={160} />
        <Curve f={(t) => toC(sol.mean(Fo(t)))} className="theory" samples={160} />
        <VLine x={tau / u.div} label="τ = ρcL/h" row={0} />
      </Plot>
      <p className="muted">
        Solid: exact mean temperature. Thin: the centre of the plate. Dashed: lumped (Newton)
        cooling, <Tex tex="T = T_\infty + (T_0 - T_\infty)\, e^{-t/\tau}" />.
      </p>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Half-thickness <Tex tex="L" />
            </>
          }
          value={L * 1000}
          min={1}
          max={200}
          log
          unit="mm"
          onChange={(v) => setL(v / 1000)}
          testId="cooling-L"
        />
        <RangeControl
          label={
            <>
              Heat transfer coefficient <Tex tex="h" />
            </>
          }
          value={h}
          min={1}
          max={1e4}
          log
          unit="W/(m²·K)"
          onChange={setH}
          testId="cooling-h"
        />
      </div>
      <p className="readout" data-testid="cooling-readout">
        <Tex tex="\mathrm{Bi} = hL/k" /> = <strong>{formatNumber(Bi, 3)}</strong>
        {lumpedOk
          ? ': below 0.1, so the inside keeps up with the surface and the lumped model works.'
          : ': above 0.1, so the centre lags behind the surface and the lumped model cools too fast.'}{' '}
        Time constant τ = {formatNumber(tau / u.div, 3)} {u.name}. After one τ the exact mean is{' '}
        {formatNumber(exactAtTau, 3)} °C; the lumped model says {formatNumber(lumpedAtTau, 3)} °C.
      </p>
    </section>
  );
}
