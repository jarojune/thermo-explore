/**
 * Theory overlay for the Particle Lab (Phase 0 vertical slice): the measured pressure, with
 * its error bar, against the ideal gas law P = NkT/A and the excluded-area correction.
 *
 * Left: the running average since the last parameter change, converging as data accumulates.
 * Right: recorded measurements, each plotted against its own ideal-gas prediction, so runs at
 * different N, T and A collapse onto one line if the law holds.
 */

import { useEffect, useRef, useState } from 'react';
import { fromSI, particleLabPressureTheory } from '@thermo/core';
import { type Readout, simChannel } from '@thermo/runtime';
import { Band, HLine, Line, Plot, Points, Curve } from '../plot/Plot';
import { niceDomain } from '../plot/scale';
import { formatMeasurement, formatNumber, formatQuantity } from '../format';
import { useLive, useViewer } from '../hooks';

interface Trace {
  t: number[];
  mean: number[];
  lo: number[];
  hi: number[];
}

export interface Measurement {
  N: number;
  T: number;
  A: number;
  P: number;
  err: number;
  ideal: number;
  corrected: number;
  time: number;
}

const emptyTrace = (): Trace => ({ t: [], mean: [], lo: [], hi: [] });
const P_UNIT = 'mN/m';
const T_UNIT = 'ns';

export function PressureOverlay({ bind }: { bind: string }) {
  const ch = simChannel(bind);
  const readout = useLive(ch.readout, null);
  const params = useLive(ch.params, {});
  const section = useRef<HTMLElement>(null);
  useViewer(bind, section);
  const [trace, setTrace] = useState<Trace>(emptyTrace);
  const [version, setVersion] = useState<string>('');
  const [points, setPoints] = useState<Measurement[]>([]);

  // Accumulate the running average, restarting whenever the averages restart.
  useEffect(() => {
    if (!readout) return;
    const key = `${readout.epoch}:${readout.paramsVersion}`;
    const P = readout.averages.P2;
    setTrace((prev) => {
      const base = key === version ? prev : emptyTrace();
      if (!P) return base;
      const last = base.t.at(-1);
      if (last !== undefined && readout.t <= last) return base;
      const e = Number.isFinite(P.stderr) ? P.stderr : NaN;
      return {
        t: [...base.t, readout.t],
        mean: [...base.mean, P.mean],
        lo: [...base.lo, P.mean - e],
        hi: [...base.hi, P.mean + e],
      };
    });
    if (key !== version) setVersion(key);
  }, [readout, version]);

  const theory = theoryFor(readout, params.N);
  const P = readout?.averages.P2;
  const ready = P && Number.isFinite(P.stderr);
  const p = (x: number) => fromSI(x, P_UNIT);
  const ts = trace.t.map((t) => fromSI(t, T_UNIT));
  const yDomain = niceDomain(
    [
      ...trace.lo.map(p),
      ...trace.hi.map(p),
      ...(theory ? [p(theory.ideal), p(theory.corrected)] : []),
    ],
    { zero: false, pad: 0.15 },
  );
  const xDomain: [number, number] = ts.length > 1 ? [ts[0]!, ts.at(-1)!] : [0, 1];

  const record = () => {
    if (!readout || !P || !theory || !ready) return;
    setPoints((pts) => [
      ...pts,
      {
        N: params.N ?? 0,
        T: readout.averages.T!.mean,
        A: readout.obs.A!,
        P: P.mean,
        err: P.stderr,
        ideal: theory.ideal,
        corrected: theory.corrected,
        time: P.weight,
      },
    ]);
  };

  const all = points.flatMap((m) => [p(m.ideal), p(m.P + m.err), p(m.corrected)]);
  const collapse = niceDomain([0, ...all], { zero: true, pad: 0.1 });

  return (
    <section ref={section} className="overlay" aria-label="Measured pressure against theory">
      <div className="overlay__grid">
        <Plot
          title="Running average of the measured pressure, with its error band, against the ideal gas law and the corrected prediction"
          x={{ domain: xDomain, label: `simulated time since last change (${T_UNIT})` }}
          y={{ domain: yDomain, label: `pressure P (${P_UNIT})` }}
          height={280}
        >
          <Band xs={ts} lo={trace.lo.map(p)} hi={trace.hi.map(p)} className="measured" />
          <Line xs={ts} ys={trace.mean.map(p)} className="measured" />
          {theory && (
            <HLine
              y={p(theory.ideal)}
              label="ideal: NkT/A"
              className="ideal"
              labelPosition="below-start"
            />
          )}
          {theory && <HLine y={p(theory.corrected)} label="with disk size" className="corrected" />}
        </Plot>
        <Plot
          title="Recorded measurements: measured pressure against the ideal gas prediction for each run"
          x={{ domain: collapse, label: `ideal prediction NkT/A (${P_UNIT})` }}
          y={{ domain: collapse, label: `measured P (${P_UNIT})` }}
          height={280}
        >
          <Curve f={(x) => x} className="ideal" />
          <Points
            data={points.map((m) => ({
              x: p(m.ideal),
              y: p(m.corrected),
              label: 'corrected prediction',
            }))}
            className="corrected"
            r={3}
          />
          <Points
            data={points.map((m) => ({
              x: p(m.ideal),
              y: p(m.P),
              yErr: p(m.P + m.err) - p(m.P),
              label: `N = ${m.N}, T = ${Math.round(m.T)} K: ${formatMeasurement(m.P, m.err, 'P2', P_UNIT)}`,
            }))}
            className="measured"
          />
        </Plot>
      </div>
      <div className="overlay__summary" data-testid="overlay-summary">
        {P && theory ? (
          <p>
            Measured{' '}
            <strong>
              {ready
                ? formatMeasurement(P.mean, P.stderr, 'P2', P_UNIT)
                : formatQuantity(P.mean, 'P2', P_UNIT)}
            </strong>{' '}
            over {formatNumber(fromSI(P.weight, T_UNIT), 3)} {T_UNIT}. Ideal gas law:{' '}
            {formatQuantity(theory.ideal, 'P2', P_UNIT)} ({signedPercent(P.mean / theory.ideal - 1)}
            ). With the disks' own area excluded: {formatQuantity(theory.corrected, 'P2', P_UNIT)} (
            {signedPercent(P.mean / theory.corrected - 1)}).
          </p>
        ) : (
          <p className="muted">Waiting for the first pressure readings…</p>
        )}
        <button type="button" onClick={record} disabled={!ready}>
          Record this measurement
        </button>{' '}
        {points.length > 0 && (
          <button type="button" onClick={() => setPoints([])}>
            Clear {points.length} recorded
          </button>
        )}
      </div>
      {points.length > 0 && (
        <table className="data-table">
          <caption>Recorded measurements</caption>
          <thead>
            <tr>
              <th scope="col">N</th>
              <th scope="col">T (K)</th>
              <th scope="col">A (nm²)</th>
              <th scope="col">measured P ({P_UNIT})</th>
              <th scope="col">NkT/A</th>
              <th scope="col">with disk size</th>
            </tr>
          </thead>
          <tbody>
            {points.map((m, i) => (
              <tr key={i}>
                <td>{m.N}</td>
                <td>{m.T.toFixed(1)}</td>
                <td>{formatNumber(fromSI(m.A, 'nm²'), 4)}</td>
                <td>{formatMeasurement(m.P, m.err, 'P2', P_UNIT).replace(` ${P_UNIT}`, '')}</td>
                <td>{formatNumber(p(m.ideal), 4)}</td>
                <td>{formatNumber(p(m.corrected), 4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function theoryFor(readout: Readout | null, N: number | undefined) {
  const T = readout?.averages.T?.mean;
  const A = readout?.obs.A;
  const d = readout?.obs.d;
  if (!T || !A || !N) return null;
  const attraction = (readout?.obs.attraction ?? 0) >= 0.5;
  return particleLabPressureTheory({ N, T, A, attraction, ...(d ? { d } : {}) });
}

function signedPercent(x: number): string {
  return `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(1)} %`;
}
