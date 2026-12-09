/**
 * Recorded observables against simulated time, from a sim's Recorder: energy, temperature,
 * heat… Redraws a few times a second while the sim runs.
 */

import { useEffect, useRef, useState } from 'react';
import { fromSI, getQuantity } from '@thermo/core';
import { simChannel } from '@thermo/runtime';
import { HLine, Line, Plot } from '../plot/Plot';
import { niceDomain } from '../plot/scale';
import { useViewer } from '../hooks';

export interface SeriesSpec {
  /** Observable key, e.g. 'E', 'T', 'Q'. */
  key: string;
  label: string;
  /** Multiply by this before converting units (e.g. 1/N for per-particle values). */
  factor?: number;
}

export interface TimeSeriesProps {
  bind: string;
  series: SeriesSpec[];
  /** Display unit for the y axis (all series share it). */
  unit: string;
  /** Axis label, without the unit. */
  yLabel: string;
  /** Accessible description of the plot. */
  title: string;
  /** Show only the last this many seconds of simulated time (default: everything recorded). */
  window?: number;
  /** Include zero on the y axis. */
  zero?: boolean;
  /** Reference lines, in SI. */
  refs?: { y: number; label: string }[];
  height?: number;
  /** Unit of the time axis (default ns, for molecular simulations; s or min for bodies). */
  timeUnit?: string;
  /** Time-axis label in place of "simulated time (unit)", e.g. "exchanges" for step counts. */
  timeLabel?: string;
}

export function TimeSeries({
  bind,
  series,
  unit,
  yLabel,
  title,
  window: win,
  zero = false,
  refs = [],
  height = 240,
  timeUnit: T_UNIT = 'ns',
  timeLabel,
}: TimeSeriesProps) {
  const ch = simChannel(bind);
  const section = useRef<HTMLElement>(null);
  useViewer(bind, section);
  const [data, setData] = useState<{ t: number[]; ys: number[][] } | null>(null);
  const spec = JSON.stringify(series);

  useEffect(() => {
    const read = () => {
      const rec = ch.recorder.get();
      if (!rec) return;
      const parsed = JSON.parse(spec) as SeriesSpec[];
      const t0 = rec.getSeries(parsed[0]!.key);
      const tEnd = t0.t.at(-1) ?? 0;
      const from = win ? tEnd - win : -Infinity;
      const keep: number[] = [];
      for (let i = 0; i < t0.t.length; i++) if (t0.t[i]! >= from) keep.push(i);
      const t = keep.map((i) => fromSI(t0.t[i]!, T_UNIT));
      const ys = parsed.map((s) => {
        const v = rec.getSeries(s.key).v;
        return keep.map((i) => convert(v[i]! * (s.factor ?? 1), unit, s.key));
      });
      setData({ t, ys });
    };
    read();
    const timer = setInterval(() => {
      if (ch.status.get().running) read();
    }, 300);
    const off = ch.readout.listen(() => {
      if (!ch.status.get().running) read();
    });
    return () => {
      clearInterval(timer);
      off();
    };
  }, [ch, spec, unit, win, T_UNIT]);

  const refVals = refs.map((r) => convert(r.y, unit, series[0]!.key));
  const all = [...(data?.ys.flat() ?? []), ...refVals].filter(Number.isFinite);
  const yDomain = niceDomain(all.length ? all : [0, 1], { zero, pad: 0.1 });
  const xDomain: [number, number] =
    data && data.t.length > 1 ? [data.t[0]!, data.t.at(-1)!] : [0, 1];

  return (
    <section ref={section} className="time-series" aria-label={title}>
      <Plot
        title={title}
        x={{ domain: xDomain, label: timeLabel ?? `simulated time (${T_UNIT})` }}
        y={{ domain: yDomain, label: unit === '1' ? yLabel : `${yLabel} (${unit})` }}
        height={height}
      >
        {refs.map((r, i) => (
          <HLine key={r.label} y={refVals[i]!} label={r.label} className="corrected" />
        ))}
        {data &&
          data.ys.map((ys, i) => (
            <Line key={series[i]!.key} xs={data.t} ys={ys} className={`series-${i % 4}`} />
          ))}
      </Plot>
      {series.length > 1 && (
        <ul className="legend">
          {series.map((s, i) => (
            <li key={s.key}>
              <span
                className="legend__swatch"
                style={{ background: `var(${SWATCH[i % 4]})` }}
                aria-hidden="true"
              />
              {s.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const SWATCH = ['--color-measured', '--color-heat', '--color-work', '--color-energy'];

function convert(v: number, unit: string, key: string): number {
  if (!Number.isFinite(v)) return NaN;
  const q = getQuantity(key);
  if (unit === '1' || (q && q.siUnit === unit)) return v;
  try {
    return fromSI(v, unit);
  } catch {
    return v;
  }
}
