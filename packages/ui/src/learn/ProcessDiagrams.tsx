/**
 * P–V and T–S diagrams of ideal-gas paths, shared by the Process Explorer and Cycle Builder
 * (curriculum 2.3–2.7). On P–V, the area under a leg is the work; on T–S, the area under a
 * reversible leg is the heat. Legs are coloured by the sign of their heat.
 */

import { constants, idealGasProcess as igp } from '@thermo/core';
import { Area, Band, Line, Plot, Points } from '../plot/Plot';

type Leg = igp.Leg;

export interface DiagramPath {
  legs: readonly Leg[];
  /** Extra class for the whole path (e.g. "is-compare" draws it dashed). */
  className?: string;
  /** Shade the area under each leg on P–V (the work). */
  shadeWork?: boolean;
  /** Fill the inside of the loop (closed cycles). */
  fillLoop?: boolean;
  label: string;
}

export interface ProcessDiagramsProps {
  gas: igp.Gas;
  paths: DiagramPath[];
  /** Reference state for S = 0 (default: start of the first path). */
  reference?: igp.GasState;
  /** Highlight this leg of the first path. */
  highlight?: number;
  /** Logarithmic P and V axes: isotherms and adiabats become straight lines. */
  logPV?: boolean;
}

export const L_PER_M3 = 1e3;
export const KPA = 1e3;

export function legHeatClass(leg: Leg): string {
  const scale = Math.abs(leg.Q) + Math.abs(leg.W) + 1e-30;
  if (Math.abs(leg.Q) < 1e-9 * scale) return 'leg--none';
  return leg.Q > 0 ? 'leg--in' : 'leg--out';
}

function pad(
  [a, b]: [number, number],
  frac = 0.08,
  floor?: number,
  /** The quantity's natural size: spans far below it are rounding noise, and it sets the
   * width of the axis when the range collapses to a point. */
  scale?: number,
): [number, number] {
  // A span that is only rounding noise (T along an isotherm, S along an adiabat) counts as zero.
  const size = Math.max(Math.abs(a), Math.abs(b), scale ?? 0);
  const real = b - a > 1e-9 * size ? b - a : 0;
  const span = real || (scale ?? Math.abs(a) * 0.2) || 1;
  if (!real) b = a;
  const lo = a - span * frac;
  return [floor !== undefined ? Math.max(floor, lo) : lo, b + span * frac];
}

export function ProcessDiagrams({
  gas,
  paths,
  reference,
  highlight,
  logPV = false,
}: ProcessDiagramsProps) {
  const ref = reference ?? paths[0]?.legs[0]?.from;
  if (!ref) return null;
  const sampled = paths.map((p) => ({
    ...p,
    legs: p.legs.map((leg) => ({ leg, pts: igp.sampleLeg(gas, leg, ref, 64) })),
  }));
  const all = sampled.flatMap((p) => p.legs.flatMap((l) => l.pts));
  const range = (f: (p: igp.PathPoint) => number): [number, number] => {
    let lo = Infinity,
      hi = -Infinity;
    for (const p of all) {
      lo = Math.min(lo, f(p));
      hi = Math.max(hi, f(p));
    }
    return Number.isFinite(lo) ? [lo, hi] : [0, 1];
  };
  const logPad = ([a, b]: [number, number]): [number, number] => {
    const k = b / a > 1 + 1e-9 ? Math.pow(b / a, 0.06) : 1.1;
    return [a / k, b * k];
  };
  const vRange = range((p) => p.V * L_PER_M3);
  const pRange = range((p) => p.P / KPA);
  const vDom = logPV ? logPad(vRange) : pad(vRange, 0.08, 0);
  const pDom: [number, number] = logPV ? logPad(pRange) : [0, pad(pRange)[1]];
  // S is measured from the reference, so it sits near zero: judge noise against n·R instead.
  const sDom = pad(
    range((p) => p.S),
    0.08,
    undefined,
    ref.n * constants.R.value,
  );
  const tDom = pad(
    range((p) => p.T),
    0.08,
    0,
  );
  const tMin = tDom[0];

  const states = (sampled[0]?.legs ?? []).map(({ leg }) => leg.from);
  const last = sampled[0]?.legs.at(-1)?.leg.to;
  if (last) states.push(last);

  const describe = (p: (typeof sampled)[number]) =>
    `${p.label}: ${p.legs.map(({ leg }) => leg.kind).join(', ') || 'no legs'}`;
  const pvTitle = `Pressure against volume. ${sampled.map(describe).join('. ')}.`;
  const tsTitle = `Temperature against entropy. ${sampled.map(describe).join('. ')}.`;

  return (
    <div className="process-diagrams">
      <Plot
        title={pvTitle}
        width={420}
        height={300}
        x={{ domain: vDom, label: `volume V (L${logPV ? ', log scale' : ''})`, log: logPV }}
        y={{ domain: pDom, label: `pressure P (kPa${logPV ? ', log scale' : ''})`, log: logPV }}
      >
        {sampled.map((p, pi) => (
          <g key={`pv-${pi}`} className={['process-path', p.className].filter(Boolean).join(' ')}>
            {p.fillLoop && (
              <Area
                className="loop-fill"
                xs={p.legs.flatMap((l) => l.pts.map((q) => q.V * L_PER_M3))}
                ys={p.legs.flatMap((l) => l.pts.map((q) => q.P / KPA))}
              />
            )}
            {p.shadeWork &&
              !logPV &&
              p.legs.map(({ leg, pts }, i) =>
                leg.kind === 'isochoric' ? null : (
                  <Band
                    key={`w${i}`}
                    className={`work-shade ${leg.W > 0 ? 'work-shade--on' : 'work-shade--by'}${highlight === i && pi === 0 ? ' is-highlight' : ''}`}
                    xs={pts.map((q) => q.V * L_PER_M3)}
                    lo={pts.map(() => 0)}
                    hi={pts.map((q) => q.P / KPA)}
                  />
                ),
              )}
            {p.legs.map(({ leg, pts }, i) => (
              <Line
                key={i}
                className={`leg ${legHeatClass(leg)}${highlight === i && pi === 0 ? ' is-highlight' : ''}`}
                xs={pts.map((q) => q.V * L_PER_M3)}
                ys={pts.map((q) => q.P / KPA)}
              />
            ))}
          </g>
        ))}
        <Points
          className="process-states"
          r={4}
          data={states.map((s, i) => ({
            x: s.V * L_PER_M3,
            y: s.P / KPA,
            label: `State ${i + 1}: ${(s.V * L_PER_M3).toPrecision(3)} L, ${(s.P / KPA).toPrecision(3)} kPa, ${s.T.toPrecision(3)} K`,
          }))}
        />
      </Plot>
      <Plot
        title={tsTitle}
        width={420}
        height={300}
        x={{ domain: sDom, label: 'entropy S − S₁ (J/K)' }}
        y={{ domain: tDom, label: 'temperature T (K)' }}
      >
        {sampled.map((p, pi) => (
          <g key={`ts-${pi}`} className={['process-path', p.className].filter(Boolean).join(' ')}>
            {p.fillLoop && (
              <Area
                className="loop-fill"
                xs={p.legs.flatMap((l) => l.pts.map((q) => q.S))}
                ys={p.legs.flatMap((l) => l.pts.map((q) => q.T))}
              />
            )}
            {p.shadeWork &&
              p.legs.map(({ leg, pts }, i) =>
                leg.kind === 'adiabatic' ? null : (
                  <Band
                    key={`q${i}`}
                    className={`heat-shade ${leg.Q > 0 ? 'heat-shade--in' : 'heat-shade--out'}${highlight === i && pi === 0 ? ' is-highlight' : ''}`}
                    xs={pts.map((q) => q.S)}
                    lo={pts.map(() => tMin)}
                    hi={pts.map((q) => q.T)}
                  />
                ),
              )}
            {p.legs.map(({ leg, pts }, i) => (
              <Line
                key={i}
                className={`leg ${legHeatClass(leg)}${highlight === i && pi === 0 ? ' is-highlight' : ''}`}
                xs={pts.map((q) => q.S)}
                ys={pts.map((q) => q.T)}
              />
            ))}
          </g>
        ))}
        <Points
          className="process-states"
          r={4}
          data={states.map((s, i) => ({
            x: igp.entropyRelative(gas, s, ref),
            y: s.T,
            label: `State ${i + 1}: ${s.T.toPrecision(3)} K`,
          }))}
        />
      </Plot>
    </div>
  );
}
