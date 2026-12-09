/**
 * Process Explorer (curriculum 2.3–2.5): build a path of reversible ideal-gas processes leg by
 * leg and read off Q, W, ΔU and ΔS for each, on P–V and T–S diagrams. In compare mode two
 * ready-made paths between the same states sit side by side: ΔU and ΔS agree, Q and W do not.
 * All numbers come from @thermo/core's ideal-gas-process model.
 */

import { useId, useMemo, useState } from 'react';
import { idealGasProcess as igp } from '@thermo/core';
import { EnergyLedger } from '../viz/EnergyLedger';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { L_PER_M3, ProcessDiagrams, legHeatClass } from './ProcessDiagrams';

export type GasName = 'monatomic' | 'diatomic';
/** A leg in display units: target T in K (isochoric) or V in L (the others). */
export interface StepSpec {
  kind: igp.LegKind;
  to: number;
}
export interface PathPreset {
  label: string;
  steps: StepSpec[];
}

export interface ProcessExplorerProps {
  gas?: GasName;
  /** Starting state: T in K, V in L, n in mol. */
  start?: { T?: number; V?: number; n?: number };
  presets?: PathPreset[];
  /** Initial steps if no preset is chosen (default: the first preset). */
  steps?: StepSpec[];
  /** Show two presets side by side instead of the leg editor. */
  compare?: boolean;
}

export const GASES: Record<GasName, igp.Gas> = {
  monatomic: igp.MONATOMIC,
  diatomic: igp.DIATOMIC,
};

const KIND_LABEL: Record<igp.LegKind, string> = {
  isochoric: 'constant volume',
  isobaric: 'constant pressure',
  isothermal: 'constant temperature',
  adiabatic: 'no heat (adiabatic)',
};

const LIMITS = { T: [50, 3000], V: [1, 200] } as const;

const DEFAULT_PRESETS: PathPreset[] = [
  {
    label: 'Expand, then heat',
    steps: [
      { kind: 'isobaric', to: 40 },
      { kind: 'isochoric', to: 1200 },
    ],
  },
  {
    label: 'Heat, then expand',
    steps: [
      { kind: 'isochoric', to: 600 },
      { kind: 'isobaric', to: 40 },
    ],
  },
  {
    label: 'Isothermal expansion',
    steps: [{ kind: 'isothermal', to: 40 }],
  },
  {
    label: 'Adiabatic compression',
    steps: [{ kind: 'adiabatic', to: 8 }],
  },
];

export function toLegSteps(steps: readonly StepSpec[]): igp.LegStep[] {
  return steps.map((s) => ({ kind: s.kind, to: s.kind === 'isochoric' ? s.to : s.to / L_PER_M3 }));
}

export interface PathTotals {
  Q: number;
  W: number;
  dU: number;
  dS: number;
}

/** Sums over the legs, with rounding residue (below 1e-9 of the leg sizes) snapped to 0. */
export function totals(legs: readonly igp.Leg[]): PathTotals {
  const sum = (f: (l: igp.Leg) => number) => {
    let s = 0,
      size = 0;
    for (const l of legs) {
      s += f(l);
      size += Math.abs(f(l));
    }
    return Math.abs(s) <= 1e-9 * size ? 0 : s;
  };
  return { Q: sum((l) => l.Q), W: sum((l) => l.W), dU: sum((l) => l.dU), dS: sum((l) => l.dS) };
}

const J = { label: 'J', joules: 1 };

export function signed(x: number, digits = 3): string {
  if (x === 0 || !Number.isFinite(x)) return Number.isFinite(x) ? '0' : '—';
  return `${x > 0 ? '+' : '−'}${formatNumber(Math.abs(x), digits)}`;
}

export function LegTable({ legs, caption }: { legs: readonly igp.Leg[]; caption: string }) {
  const t = totals(legs);
  return (
    <table className="leg-table" data-testid="leg-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Leg</th>
          <th scope="col">
            <Tex tex="Q" /> (J)
          </th>
          <th scope="col">
            <Tex tex="W" /> (J)
          </th>
          <th scope="col">
            <Tex tex="\Delta U" /> (J)
          </th>
          <th scope="col">
            <Tex tex="\Delta S" /> (J/K)
          </th>
        </tr>
      </thead>
      <tbody>
        {legs.map((l, i) => (
          <tr key={i}>
            <th scope="row">
              <span className={`leg-swatch ${legHeatClass(l)}`} aria-hidden="true" />
              {i + 1}. {KIND_LABEL[l.kind]}
            </th>
            <td className="num">{signed(l.Q, 4)}</td>
            <td className="num">{signed(l.W, 4)}</td>
            <td className="num">{signed(l.dU, 4)}</td>
            <td className="num">{signed(l.dS, 4)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td className="num">{signed(t.Q, 4)}</td>
          <td className="num">{signed(t.W, 4)}</td>
          <td className="num">{signed(t.dU, 4)}</td>
          <td className="num">{signed(t.dS, 4)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function isClosed(legs: readonly igp.Leg[]): boolean {
  if (legs.length < 2) return false;
  const a = legs[0]!.from,
    z = legs[legs.length - 1]!.to;
  return Math.abs(z.T - a.T) <= 1e-3 * a.T && Math.abs(z.V - a.V) <= 1e-3 * a.V;
}

export function ProcessExplorer({
  gas: gas0 = 'monatomic',
  start = {},
  presets = DEFAULT_PRESETS,
  steps: steps0,
  compare = false,
}: ProcessExplorerProps) {
  const id = useId();
  const [gasName, setGasName] = useState<GasName>(gas0);
  const [steps, setSteps] = useState<StepSpec[]>(steps0 ?? presets[0]?.steps ?? []);
  const [pick, setPick] = useState<[number, number]>([0, Math.min(1, presets.length - 1)]);
  const [highlight, setHighlight] = useState<number | undefined>(undefined);
  const gas = GASES[gasName];
  const s0 = useMemo(
    () => igp.stateFromTVn(start.T ?? 300, (start.V ?? 20) / L_PER_M3, start.n ?? 1),
    [start.T, start.V, start.n],
  );

  const pathA = useMemo(
    () => igp.buildPath(gas, s0, toLegSteps(compare ? (presets[pick[0]]?.steps ?? []) : steps)),
    [gas, s0, compare, presets, pick, steps],
  );
  const pathB = useMemo(
    () => (compare ? igp.buildPath(gas, s0, toLegSteps(presets[pick[1]]?.steps ?? [])) : []),
    [gas, s0, compare, presets, pick],
  );

  const gasPicker = (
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
          {g === 'monatomic' ? (
            <>
              monatomic (<Tex tex="f = 3" />)
            </>
          ) : (
            <>
              diatomic (<Tex tex="f = 5" />)
            </>
          )}
        </label>
      ))}
    </fieldset>
  );

  if (compare) {
    const tA = totals(pathA),
      tB = totals(pathB);
    const endA = pathA.at(-1)?.to,
      endB = pathB.at(-1)?.to;
    const sameEnds =
      endA &&
      endB &&
      Math.abs(endA.T - endB.T) < 1e-6 * endA.T &&
      Math.abs(endA.V - endB.V) < 1e-6 * endA.V;
    const scale = Math.max(
      ...[tA, tB].flatMap((t) => [Math.abs(t.Q), Math.abs(t.W), Math.abs(t.dU)]),
    );
    return (
      <section
        className="process-explorer is-compare"
        aria-label="Two paths between the same states"
      >
        <div className="choice-row">
          {(['A', 'B'] as const).map((which, k) => (
            <label key={which}>
              Path {which}{' '}
              <select
                value={pick[k]}
                onChange={(e) => {
                  const next: [number, number] = [...pick];
                  next[k] = Number(e.target.value);
                  setPick(next);
                }}
              >
                {presets.map((p, i) => (
                  <option key={i} value={i}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {gasPicker}
        <ProcessDiagrams
          gas={gas}
          paths={[
            { legs: pathA, label: 'Path A', shadeWork: true },
            { legs: pathB, label: 'Path B', className: 'is-compare' },
          ]}
        />
        <p className="muted">Solid: path A, with the work under it shaded. Dashed: path B.</p>
        <div className="ledger-pair">
          <EnergyLedger
            Q={tA.Q}
            W={tA.W}
            dU={tA.dU}
            unit={J}
            scale={scale}
            title={`Path A: ${presets[pick[0]]?.label}`}
          />
          <EnergyLedger
            Q={tB.Q}
            W={tB.W}
            dU={tB.dU}
            unit={J}
            scale={scale}
            title={`Path B: ${presets[pick[1]]?.label}`}
          />
        </div>
        <p className="readout" data-testid="compare-readout">
          {sameEnds ? (
            <>
              Same start, same end. <Tex tex="\Delta U" />: {signed(tA.dU)} J and {signed(tB.dU)} J
              (equal); <Tex tex="\Delta S" />: {signed(tA.dS)} and {signed(tB.dS)} J/K (equal). But{' '}
              <Tex tex="Q" />: {signed(tA.Q)} J against {signed(tB.Q)} J, and <Tex tex="W" />:{' '}
              {signed(tA.W)} J against {signed(tB.W)} J.
            </>
          ) : (
            <>These two paths end in different states, so even ΔU differs.</>
          )}
        </p>
      </section>
    );
  }

  const t = totals(pathA);
  const closed = isClosed(pathA);
  const summary = closed ? igp.summarizeCycle(pathA) : undefined;
  const setStep = (i: number, s: Partial<StepSpec>) =>
    setSteps(steps.map((x, k) => (k === i ? { ...x, ...s } : x)));
  const end = pathA.at(-1)?.to ?? s0;

  return (
    <section className="process-explorer" aria-label="Process explorer">
      <ProcessDiagrams
        gas={gas}
        paths={[{ legs: pathA, label: 'Path', shadeWork: true, fillLoop: closed }]}
        highlight={highlight}
      />
      <p className="muted process-legend">
        <span className="leg-swatch leg--in" aria-hidden="true" /> heat in{' '}
        <span className="leg-swatch leg--out" aria-hidden="true" /> heat out{' '}
        <span className="leg-swatch leg--none" aria-hidden="true" /> no heat. Shading: on P–V the
        work (blue where the gas does work, red where work is done on it); on T–S the heat.
      </p>
      <div className="process-controls">
        <div className="choice-row" role="group" aria-label="Preset paths">
          {presets.map((p, i) => (
            <button key={i} type="button" className="chip" onClick={() => setSteps(p.steps)}>
              {p.label}
            </button>
          ))}
        </div>
        {gasPicker}
        <ol className="leg-editor" aria-label="Legs of the path">
          {steps.map((s, i) => {
            const isT = s.kind === 'isochoric';
            const [lo, hi] = isT ? LIMITS.T : LIMITS.V;
            return (
              <li key={i} onFocus={() => setHighlight(i)} onBlur={() => setHighlight(undefined)}>
                <select
                  aria-label={`Leg ${i + 1} process`}
                  value={s.kind}
                  onChange={(e) => {
                    const kind = e.target.value as igp.LegKind;
                    const from = pathA[i]?.from ?? s0;
                    const to =
                      kind === 'isochoric'
                        ? Math.round(from.T * 1.5)
                        : Math.round(from.V * L_PER_M3 * (kind === 'adiabatic' ? 0.5 : 2));
                    setStep(i, { kind, to });
                  }}
                >
                  {(Object.keys(KIND_LABEL) as igp.LegKind[]).map((k) => (
                    <option key={k} value={k}>
                      {k} ({KIND_LABEL[k]})
                    </option>
                  ))}
                </select>{' '}
                to{' '}
                <input
                  type="number"
                  aria-label={`Leg ${i + 1} final ${isT ? 'temperature (K)' : 'volume (L)'}`}
                  min={lo}
                  max={hi}
                  step={isT ? 10 : 1}
                  value={s.to}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) setStep(i, { to: Math.min(hi, Math.max(lo, v)) });
                  }}
                />{' '}
                {isT ? 'K' : 'L'}{' '}
                <button
                  type="button"
                  className="chip"
                  aria-label={`Remove leg ${i + 1}`}
                  onClick={() => setSteps(steps.filter((_, k) => k !== i))}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ol>
        <div className="choice-row">
          <button
            type="button"
            className="chip"
            disabled={steps.length >= 8}
            onClick={() =>
              setSteps([...steps, { kind: 'isothermal', to: Math.round(end.V * L_PER_M3 * 0.5) }])
            }
          >
            Add a leg
          </button>
          <button
            type="button"
            className="chip"
            disabled={closed || steps.length >= 7}
            onClick={() =>
              setSteps([
                ...steps,
                // Back to the starting pressure at constant volume, then along it to V₁.
                { kind: 'isochoric', to: (s0.T * end.V) / s0.V },
                { kind: 'isobaric', to: s0.V * L_PER_M3 },
              ])
            }
          >
            Return to the start
          </button>
        </div>
      </div>
      <LegTable legs={pathA} caption="Each leg, from the core model (W is work done on the gas)" />
      <div className="process-ledger">
        <EnergyLedger Q={t.Q} W={t.W} dU={t.dU} unit={J} title="Whole path" />
        <p className="readout" data-testid="process-readout">
          From {formatNumber(s0.T, 4)} K, {formatNumber(s0.V * L_PER_M3, 3)} L,{' '}
          {formatNumber(s0.P / 1e3, 4)} kPa to {formatNumber(end.T, 4)} K,{' '}
          {formatNumber(end.V * L_PER_M3, 3)} L, {formatNumber(end.P / 1e3, 4)} kPa.
          {summary && Math.abs(summary.workOut) <= 1e-9 * (summary.heatIn + 1e-30) && (
            <>
              {' '}
              The path retraces itself: a closed loop with no area, so no net work and no net heat.
            </>
          )}
          {summary && summary.workOut > 1e-9 * summary.heatIn && (
            <>
              {' '}
              A closed cycle: it delivers {formatNumber(summary.workOut, 3)} J of work per cycle
              from {formatNumber(summary.heatIn, 3)} J of heat, <Tex tex="\eta" /> ={' '}
              {formatNumber(100 * summary.efficiency, 3)}%. A Carnot engine between its extreme
              temperatures ({formatNumber(summary.Tmin, 3)} K and {formatNumber(summary.Tmax, 3)} K)
              would reach {formatNumber(100 * (1 - summary.Tmin / summary.Tmax), 3)}%.
            </>
          )}
          {summary && summary.workOut < -1e-9 * summary.heatIn && (
            <>
              {' '}
              A closed cycle run the refrigerator way: it takes in{' '}
              {formatNumber(-summary.workOut, 3)} J of work.
            </>
          )}
        </p>
      </div>
    </section>
  );
}
