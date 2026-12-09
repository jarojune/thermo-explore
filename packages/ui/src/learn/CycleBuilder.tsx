/**
 * Cycle Builder (curriculum 2.7): the classic ideal-gas cycles with their parameters on
 * sliders, drawn on P–V and T–S, with a Sankey diagram of where the energy goes and the
 * efficiency set against the Carnot bound. Carnot and Stirling cycles can be run backwards as
 * a refrigerator or heat pump. All numbers come from @thermo/core's ideal-gas-process model.
 */

import { useId, useState } from 'react';
import { idealGasProcess as igp } from '@thermo/core';
import { EnergySankey } from '../viz/EnergySankey';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { L_PER_M3, ProcessDiagrams } from './ProcessDiagrams';
import { GASES, type GasName, LegTable } from './ProcessExplorer';

export type CycleId = 'carnot' | 'otto' | 'diesel' | 'brayton' | 'stirling';

interface Slider {
  key: string;
  label: string;
  tex: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

interface CycleDef {
  label: string;
  blurb: string;
  sliders: Slider[];
  defaults: Record<string, number>;
  reversible: boolean;
  build: (gas: igp.Gas, p: Record<string, number>) => igp.Leg[];
}

const N = 1; // mol

export const CYCLES: Record<CycleId, CycleDef> = {
  carnot: {
    label: 'Carnot',
    blurb:
      'Two isotherms joined by two adiabats: heat enters only at the hot temperature and leaves only at the cold one. The most efficient cycle possible between two reservoirs.',
    sliders: [
      { key: 'Th', label: 'Hot reservoir', tex: 'T_h', min: 400, max: 1500, step: 10, unit: 'K' },
      { key: 'Tc', label: 'Cold reservoir', tex: 'T_c', min: 150, max: 1000, step: 10, unit: 'K' },
      {
        key: 'x',
        label: 'Isothermal expansion',
        tex: 'V_2/V_1',
        min: 1.2,
        max: 5,
        step: 0.1,
        unit: '',
      },
    ],
    defaults: { Th: 800, Tc: 300, x: 2.5 },
    reversible: true,
    build: (gas, p) =>
      igp.carnotCycle(
        gas,
        N,
        p.Th!,
        Math.min(p.Tc!, p.Th! - 20),
        5 / L_PER_M3,
        (5 * p.x!) / L_PER_M3,
      ),
  },
  otto: {
    label: 'Otto',
    blurb:
      'The petrol engine: adiabatic compression, fuel burns at constant volume, adiabatic power stroke, exhaust at constant volume.',
    sliders: [
      { key: 'r', label: 'Compression ratio', tex: 'r', min: 2, max: 14, step: 0.5, unit: '' },
      {
        key: 'T3',
        label: 'Peak temperature',
        tex: 'T_3',
        min: 800,
        max: 3000,
        step: 50,
        unit: 'K',
      },
    ],
    defaults: { r: 8, T3: 2000 },
    reversible: false,
    build: (gas, p) => {
      const T2 = 300 * Math.pow(p.r!, igp.gammaOf(gas) - 1);
      return igp.ottoCycle(gas, N, 300, 20 / L_PER_M3, p.r!, Math.max(p.T3!, T2 * 1.05));
    },
  },
  diesel: {
    label: 'Diesel',
    blurb:
      'Compression alone ignites the fuel, which burns at constant pressure while the piston moves out by the cutoff ratio.',
    sliders: [
      { key: 'r', label: 'Compression ratio', tex: 'r', min: 8, max: 24, step: 0.5, unit: '' },
      { key: 'rc', label: 'Cutoff ratio', tex: 'r_c', min: 1.2, max: 4, step: 0.1, unit: '' },
    ],
    defaults: { r: 18, rc: 2 },
    reversible: false,
    build: (gas, p) =>
      igp.dieselCycle(gas, N, 300, 20 / L_PER_M3, p.r!, Math.min(p.rc!, p.r! * 0.9)),
  },
  brayton: {
    label: 'Brayton',
    blurb:
      'The gas turbine and jet engine: compress, burn at constant pressure, expand through the turbine, cool at constant pressure.',
    sliders: [
      { key: 'rp', label: 'Pressure ratio', tex: 'r_p', min: 2, max: 30, step: 0.5, unit: '' },
      {
        key: 'T3',
        label: 'Turbine inlet temperature',
        tex: 'T_3',
        min: 700,
        max: 2000,
        step: 50,
        unit: 'K',
      },
    ],
    defaults: { rp: 10, T3: 1400 },
    reversible: false,
    build: (gas, p) => {
      const g = igp.gammaOf(gas);
      const T2 = 300 * Math.pow(p.rp!, (g - 1) / g);
      return igp.braytonCycle(gas, N, 300, 20 / L_PER_M3, p.rp!, Math.max(p.T3!, T2 * 1.05));
    },
  },
  stirling: {
    label: 'Stirling',
    blurb:
      'Two isotherms joined by two constant-volume legs. A regenerator can store the heat given up on one isochore and hand it back on the other.',
    sliders: [
      { key: 'Th', label: 'Hot reservoir', tex: 'T_h', min: 400, max: 1500, step: 10, unit: 'K' },
      { key: 'Tc', label: 'Cold reservoir', tex: 'T_c', min: 150, max: 1000, step: 10, unit: 'K' },
      { key: 'x', label: 'Volume ratio', tex: 'V_2/V_1', min: 1.2, max: 5, step: 0.1, unit: '' },
    ],
    defaults: { Th: 800, Tc: 300, x: 3 },
    reversible: true,
    build: (gas, p) =>
      igp.stirlingCycle(
        gas,
        N,
        p.Th!,
        Math.min(p.Tc!, p.Th! - 20),
        5 / L_PER_M3,
        (5 * p.x!) / L_PER_M3,
      ),
  },
};

export interface CycleBuilderProps {
  cycles?: CycleId[];
  initial?: CycleId;
  gas?: GasName;
  /** Offer the "run it backwards" switch (Carnot and Stirling only). */
  allowReverse?: boolean;
}

/** Heat bought from the hot side and dumped to the cold side, net of a perfect regenerator. */
export function cycleFlows(legs: readonly igp.Leg[], regenerate: boolean) {
  const c = igp.summarizeCycle(legs);
  const regen = regenerate
    ? legs.filter((l) => l.kind === 'isochoric' && l.Q > 0).reduce((s, l) => s + l.Q, 0)
    : 0;
  const heatIn = c.heatIn - regen;
  const heatOut = c.heatOut - regen;
  return { ...c, heatIn, heatOut, regen, efficiency: c.workOut > 0 ? c.workOut / heatIn : NaN };
}

function Bar({
  label,
  value,
  max,
  className,
}: {
  label: React.ReactNode;
  value: number;
  max: number;
  className: string;
}) {
  const w = Math.round(Math.max(0, Math.min(1, value / max)) * 1000) / 10;
  return (
    <div className="eff-bar">
      <span className="eff-bar__label">{label}</span>
      <span className="eff-bar__track" aria-hidden="true">
        <span className={`eff-bar__fill ${className}`} style={{ width: `${w}%` }} />
      </span>
    </div>
  );
}

export function CycleBuilder({
  cycles = ['carnot', 'otto', 'diesel', 'brayton', 'stirling'],
  initial,
  gas: gas0 = 'diatomic',
  allowReverse = true,
}: CycleBuilderProps) {
  const id = useId();
  const [which, setWhich] = useState<CycleId>(initial ?? cycles[0]!);
  const [gasName, setGasName] = useState<GasName>(gas0);
  const [params, setParams] = useState<Record<CycleId, Record<string, number>>>(
    () =>
      Object.fromEntries(Object.entries(CYCLES).map(([k, d]) => [k, { ...d.defaults }])) as Record<
        CycleId,
        Record<string, number>
      >,
  );
  const [reverse, setReverse] = useState(false);
  const [regenerator, setRegenerator] = useState(false);
  const [logPV, setLogPV] = useState(true);
  const def = CYCLES[which];
  const gas = GASES[gasName];
  const p = params[which];
  const forward = def.build(gas, p);
  const backwards = reverse && def.reversible && allowReverse;
  const legs = backwards ? igp.reverseCycle(gas, forward) : forward;
  const regen = which === 'stirling' && regenerator;
  const f = cycleFlows(legs, regen);
  const Th = f.Tmax,
    Tc = f.Tmin;
  const carnot = 1 - Tc / Th;
  const cop = backwards
    ? { cooling: f.heatIn / -f.workOut, heating: f.heatOut / -f.workOut }
    : undefined;

  return (
    <section className="cycle-builder" aria-label="Cycle builder">
      <div className="choice-row" role="radiogroup" aria-label="Cycle">
        {cycles.map((c) => (
          <label key={c} className="chip-radio">
            <input
              type="radio"
              name={`${id}-cycle`}
              checked={which === c}
              onChange={() => {
                setWhich(c);
                if (!CYCLES[c].reversible) setReverse(false);
              }}
            />{' '}
            {CYCLES[c].label}
          </label>
        ))}
      </div>
      <p className="muted">{def.blurb}</p>
      <ProcessDiagrams
        gas={gas}
        logPV={logPV}
        paths={[{ legs, label: `${def.label} cycle`, fillLoop: true }]}
      />
      <p className="muted">
        {logPV
          ? 'P–V on log scales, so the whole loop fits: isotherms and adiabats become straight lines, but the area inside is no longer the work. On T–S the area inside is the net heat taken in, which equals the work out.'
          : 'The area inside the P–V loop is the net work out per cycle; on T–S, the area inside is the net heat taken in. The first law makes them equal.'}{' '}
        <label>
          <input type="checkbox" checked={logPV} onChange={(e) => setLogPV(e.target.checked)} /> log
          scales
        </label>
      </p>
      <div className="param-controls">
        {def.sliders.map((s) => (
          <div className="param-control" key={s.key}>
            <label htmlFor={`${id}-${s.key}`}>
              {s.label} <Tex tex={s.tex} />
            </label>
            <input
              id={`${id}-${s.key}`}
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={p[s.key]}
              aria-valuetext={`${p[s.key]} ${s.unit}`.trim()}
              onChange={(e) =>
                setParams({ ...params, [which]: { ...p, [s.key]: Number(e.target.value) } })
              }
            />
            <span className="param-control__value">
              <output>{p[s.key]}</output> <span className="unit">{s.unit}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="choice-row">
        <fieldset className="choice-row">
          <legend>Gas</legend>
          {(['monatomic', 'diatomic'] as const).map((g) => (
            <label key={g}>
              <input
                type="radio"
                name={`${id}-gas`}
                checked={gasName === g}
                onChange={() => setGasName(g)}
              />{' '}
              {g}
            </label>
          ))}
        </fieldset>
        {def.reversible && allowReverse && (
          <label>
            <input
              type="checkbox"
              checked={reverse}
              onChange={(e) => setReverse(e.target.checked)}
            />{' '}
            Run it backwards (refrigerator / heat pump)
          </label>
        )}
        {which === 'stirling' && (
          <label>
            <input
              type="checkbox"
              checked={regenerator}
              onChange={(e) => setRegenerator(e.target.checked)}
            />{' '}
            Perfect regenerator
          </label>
        )}
      </div>
      {backwards ? (
        <EnergySankey
          title="Energy flow per cycle"
          device="pump"
          inputs={[
            { label: 'work in, W', value: -f.workOut, kind: 'work' },
            { label: 'from cold, Q_c', value: f.heatIn, kind: 'cold' },
          ]}
          outputs={[{ label: 'to hot, Q_h', value: f.heatOut, kind: 'heat' }]}
        />
      ) : (
        <EnergySankey
          title="Energy flow per cycle"
          device="engine"
          inputs={[{ label: 'from hot, Q_h', value: f.heatIn, kind: 'heat' }]}
          outputs={[
            { label: 'work out, W', value: f.workOut, kind: 'work' },
            { label: 'to cold, Q_c', value: f.heatOut, kind: 'cold' },
          ]}
        />
      )}
      {backwards && cop ? (
        <div className="eff-bars" data-testid="cycle-readout">
          <p className="readout">
            Refrigerator: <Tex tex="\mathrm{COP}_R = Q_c/W" /> ={' '}
            <strong>{formatNumber(cop.cooling, 4)}</strong> (Carnot limit{' '}
            <Tex tex="T_c/(T_h - T_c)" /> = {formatNumber(Tc / (Th - Tc), 4)}). Heat pump:{' '}
            <Tex tex="\mathrm{COP}_{HP} = Q_h/W" /> ={' '}
            <strong>{formatNumber(cop.heating, 4)}</strong> (limit {formatNumber(Th / (Th - Tc), 4)}
            ).
            {regen
              ? ' The regenerator shuttles heat between the two isochores, so only the isotherms trade heat with the reservoirs.'
              : ''}
            {which === 'stirling' && !regen
              ? ' Without a regenerator, the isochores exchange heat across a temperature gap and the COP falls short.'
              : ''}
          </p>
        </div>
      ) : (
        <div className="eff-bars" data-testid="cycle-readout">
          <Bar
            label={<>this cycle {formatNumber(100 * f.efficiency, 3)}%</>}
            value={f.efficiency}
            max={1}
            className="eff-bar--cycle"
          />
          <Bar
            label={<>Carnot limit {formatNumber(100 * carnot, 3)}%</>}
            value={carnot}
            max={1}
            className="eff-bar--carnot"
          />
          <p className="readout">
            <Tex tex="\eta = W_{\text{out}}/Q_h" /> = {formatNumber(f.workOut, 4)} J /{' '}
            {formatNumber(f.heatIn, 4)} J = <strong>{formatNumber(100 * f.efficiency, 4)}%</strong>.
            Between its hottest ({formatNumber(Th, 4)} K) and coldest ({formatNumber(Tc, 4)} K)
            points, no engine can beat <Tex tex="1 - T_c/T_h" /> = {formatNumber(100 * carnot, 4)}%.
            {regen && f.regen > 0
              ? ` The regenerator recycles ${formatNumber(f.regen, 3)} J per cycle.`
              : ''}
          </p>
        </div>
      )}
      <LegTable
        legs={legs}
        caption={`${def.label} cycle${backwards ? ', run backwards' : ''}: each leg`}
      />
    </section>
  );
}
