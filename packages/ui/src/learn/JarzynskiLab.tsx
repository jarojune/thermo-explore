/**
 * Fluctuation theorems with a bead in an optical trap (curriculum 6.2).
 *
 * A colloidal bead jiggles in a harmonic trap in water (overdamped Langevin dynamics, exact
 * between protocol jumps). The protocol either stiffens the trap, k → 4k (ΔF = ½kT ln 4), or
 * drags it sideways (ΔF = 0). Thousands of repetitions give the work distribution: its mean
 * exceeds ΔF (the second law, on average), some single runs do better than ΔF, Jarzynski's
 * ⟨e^{−W/kT}⟩ = e^{−ΔF/kT} recovers ΔF from irreversible runs, and the forward and reverse
 * distributions cross at W = ΔF (Crooks). Reduced units: kT = γ = 1, trap k₀ = 1.
 */

import { useMemo, useState } from 'react';
import { createRng, fluctuations } from '@thermo/core';
import { Bars, Line, Plot, VLine, HLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

type Kind = fluctuations.TrapProtocolKind;

const BINS = 40;

export interface JarzynskiLabProps {
  runs?: number;
  steps?: number;
  seed?: number;
  /** Starting protocol and duration (in relaxation times γ/k₀). */
  kind?: Kind;
  duration?: number;
}

export function JarzynskiLab({
  runs = 2000,
  steps = 100,
  seed = 11,
  kind: kind0 = 'stiffness',
  duration: d0 = 0.5,
}: JarzynskiLabProps) {
  const [kind, setKind] = useState<Kind>(kind0);
  const [duration, setDuration] = useState(d0);
  const [draw, setDraw] = useState(0);

  const protocol: fluctuations.TrapProtocol = useMemo(
    () => ({ kind, k0: 1, k1: 4, distance: 3, duration }),
    [kind, duration],
  );
  const res = useMemo(() => {
    const rng = createRng(seed + 7919 * draw);
    const fwd = fluctuations.trapWork(protocol, rng, { runs, steps });
    const rev = fluctuations.trapWork(protocol, rng, { runs, steps, reverse: true });
    return { fwd, rev };
  }, [protocol, runs, steps, seed, draw]);

  const dF = res.fwd.deltaF;
  const W = res.fwd.works;
  const minusWr = Float64Array.from(res.rev.works, (w) => -w);
  const stats = fluctuations.workStats(W);
  const statsR = fluctuations.workStats(minusWr);
  const estimate = fluctuations.jarzynskiEstimate(W);
  const violations = fluctuations.violationFraction(W, dF);

  // A common window for both histograms: the middle of the two distributions.
  const sorted = Float64Array.from([...W, ...minusWr]).sort();
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!;
  let lo = Math.min(q(0.003), dF - 0.5);
  let hi = Math.max(q(0.997), dF + 0.5);
  const pad = 0.05 * (hi - lo);
  lo -= pad;
  hi += pad;
  const edges = Array.from({ length: BINS + 1 }, (_, i) => lo + ((hi - lo) * i) / BINS);
  const pF = fluctuations.density(W, lo, hi, BINS);
  const pR = fluctuations.density(minusWr, lo, hi, BINS);
  const top = 1.15 * Math.max(...pF, ...pR);

  // Running Jarzynski estimate as more runs are averaged.
  const running = useMemo(() => {
    const ns: number[] = [];
    const est: number[] = [];
    let m = -Infinity; // running max of −W, for a stable log-sum-exp
    let sum = 0;
    for (let i = 0; i < W.length; i++) {
      const a = -W[i]!;
      if (a > m) {
        sum = sum * Math.exp(m - a) + 1;
        m = a;
      } else sum += Math.exp(a - m);
      const n = i + 1;
      if (n === 1 || n % Math.max(1, Math.floor(W.length / 200)) === 0 || n === W.length) {
        ns.push(n);
        est.push(-(m + Math.log(sum / n)));
      }
    }
    return { ns, est };
  }, [W]);
  const estLo = Math.min(dF, ...running.est);
  const estHi = Math.max(dF, stats.mean, ...running.est);

  return (
    <section className="jarzynski-lab" aria-label="Work fluctuations of a bead in a moving trap">
      <div className="choice-row" role="radiogroup" aria-label="Protocol">
        <label>
          <input
            type="radio"
            name="jarzynski-kind"
            checked={kind === 'stiffness'}
            onChange={() => setKind('stiffness')}
          />{' '}
          Stiffen the trap, k → 4k
        </label>
        <label>
          <input
            type="radio"
            name="jarzynski-kind"
            checked={kind === 'drag'}
            onChange={() => setKind('drag')}
          />{' '}
          Drag the trap 3 widths sideways
        </label>
        <button type="button" onClick={() => setDraw((d) => d + 1)}>
          Repeat the experiment
        </button>
      </div>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Protocol time <Tex tex="\tau" /> (relaxation times)
            </>
          }
          value={duration}
          min={0.02}
          max={20}
          log
          onChange={setDuration}
          testId="jarzynski-duration"
        />
      </div>
      <div className="fluct-plots">
        <Plot
          title={`Work distributions over ${runs} runs: forward P_F(W) (blue bars), reverse P_R(−W) (orange line), ΔF and the mean forward work marked`}
          x={{ domain: [lo, hi], label: 'work W (kT)' }}
          y={{ domain: [0, top], label: 'probability density' }}
          height={240}
        >
          <Bars edges={edges} heights={pF} />
          <Line
            xs={edges.slice(0, -1).map((e, i) => (e + edges[i + 1]!) / 2)}
            ys={Array.from(pR)}
            className="series-1"
          />
          <VLine x={dF} label="ΔF" className="theory" />
          <VLine x={stats.mean} label="⟨W⟩" className="corrected" row={1} />
        </Plot>
        <Plot
          title="Jarzynski estimate of ΔF against the number of runs averaged (solid), with the true ΔF (line) and the mean work (dashed)"
          x={{ domain: [1, runs], label: 'runs averaged', log: true }}
          y={{
            domain: [estLo - 0.1 * (estHi - estLo + 0.1), estHi + 0.1 * (estHi - estLo + 0.1)],
            label: 'kT',
          }}
          height={240}
        >
          <HLine y={dF} label="ΔF" className="theory" />
          <HLine y={stats.mean} label="⟨W⟩" className="corrected" labelPosition="below-start" />
          <Line xs={running.ns} ys={running.est} />
        </Plot>
      </div>
      <p className="readout" data-testid="jarzynski-readout">
        ΔF = {formatNumber(dF, 3)} kT. Mean work ⟨W⟩ ={' '}
        <strong>{formatNumber(stats.mean, 3)}</strong> kT ≥ ΔF, so{' '}
        {formatNumber(stats.mean - dF, 3)} kT is dissipated on average. Yet{' '}
        <strong>{formatNumber(100 * violations, 3)} %</strong> of runs needed less work than ΔF.
        Jarzynski: <Tex tex="-kT\ln\langle e^{-W/kT}\rangle" /> ={' '}
        <strong>{formatNumber(estimate, 3)}</strong> kT. The reverse runs average{' '}
        {formatNumber(-statsR.mean, 3)} kT of work; the two histograms cross near W = ΔF (Crooks).
      </p>
    </section>
  );
}
