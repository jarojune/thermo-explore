/**
 * Dice sampler (curriculum 0.3): roll k dice many times and watch the histogram of totals
 * approach the exact distribution, and, as k grows, a Gaussian (the central limit theorem).
 */

import { useId, useMemo, useRef, useState } from 'react';
import { createRng, dice } from '@thermo/core';
import { Bars, Curve, Plot, Points } from '../plot/Plot';
import { formatNumber } from '../format';

export interface DiceSamplerProps {
  /** Number of dice to start with. */
  dice?: number;
  seed?: number;
}

export function DiceSampler({ dice: k0 = 2, seed = 1 }: DiceSamplerProps) {
  const [k, setK] = useState(k0);
  const [counts, setCounts] = useState<Map<number, number>>(new Map());
  const [gauss, setGauss] = useState(false);
  const rng = useRef(createRng(seed));
  const uid = useId();
  const exact = useMemo(() => dice.diceSumDistribution(k), [k]);
  const moments = dice.diceSumMoments(k);
  const n = [...counts.values()].reduce((a, b) => a + b, 0);

  const roll = (times: number) => {
    setCounts((prev) => {
      const next = new Map(prev);
      for (let i = 0; i < times; i++) {
        const s = dice.rollDice(rng.current, k);
        next.set(s, (next.get(s) ?? 0) + 1);
      }
      return next;
    });
  };

  let mean = NaN;
  let sd = NaN;
  if (n > 0) {
    let s = 0;
    for (const [v, c] of counts) s += v * c;
    mean = s / n;
    let ss = 0;
    for (const [v, c] of counts) ss += c * (v - mean) ** 2;
    sd = n > 1 ? Math.sqrt(ss / (n - 1)) : NaN;
  }

  const values = exact.values;
  const edges = [...values.map((v) => v - 0.5), values.at(-1)! + 0.5];
  const freq = values.map((v) => (n ? (counts.get(v) ?? 0) / n : 0));
  const yMax = Math.max(...exact.probs, ...freq) * 1.15;
  const sdExact = Math.sqrt(moments.variance);

  return (
    <section className="dice-sampler card" aria-labelledby={`${uid}-h`}>
      <h3 id={`${uid}-h`}>Dice sampler</h3>
      <div className="exercise__actions">
        <label htmlFor={`${uid}-k`}>Dice per roll</label>
        <select
          id={`${uid}-k`}
          value={k}
          onChange={(e) => {
            setK(Number(e.target.value));
            setCounts(new Map());
          }}
        >
          {[1, 2, 3, 4, 6, 10, 20].map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
        <button type="button" className="primary" onClick={() => roll(1)}>
          Roll once
        </button>
        <button type="button" onClick={() => roll(100)}>
          Roll 100 times
        </button>
        <button type="button" onClick={() => roll(10_000)}>
          Roll 10 000 times
        </button>
        <button type="button" onClick={() => setCounts(new Map())} disabled={n === 0}>
          Clear
        </button>
        <label>
          <input type="checkbox" checked={gauss} onChange={(e) => setGauss(e.target.checked)} />{' '}
          Gaussian
        </label>
      </div>
      <Plot
        title={`Histogram of the total of ${k} dice over ${n} rolls, against the exact probabilities`}
        x={{
          domain: [edges[0]!, edges.at(-1)!],
          label: `total of ${k} ${k === 1 ? 'die' : 'dice'}`,
        }}
        y={{ domain: [0, yMax], label: 'fraction of rolls', format: (v) => formatNumber(v, 2) }}
        height={240}
      >
        <Bars edges={edges} heights={freq} />
        <Points
          data={values.map((v, i) => ({
            x: v,
            y: exact.probs[i]!,
            label: `P(${v}) = ${formatNumber(exact.probs[i]!, 3)}`,
          }))}
          className="corrected"
          r={2.5}
        />
        {gauss && (
          <Curve f={(x) => dice.gaussianPdf(x, moments.mean, sdExact)} className="theory" />
        )}
      </Plot>
      <p className="instrument-note" aria-live="polite" data-testid="dice-summary">
        {n === 0
          ? 'No rolls yet.'
          : `${n.toLocaleString('en')} rolls. Mean ${formatNumber(mean, 4)} (exact ${formatNumber(moments.mean, 4)}), standard deviation ${Number.isFinite(sd) ? formatNumber(sd, 3) : '—'} (exact ${formatNumber(sdExact, 3)}).`}
      </p>
    </section>
  );
}
