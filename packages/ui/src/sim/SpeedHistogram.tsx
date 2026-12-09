/**
 * Histogram of particle speeds from a Particle Lab sim, pooled over the last few snapshots,
 * against the 2D Maxwell–Boltzmann distribution at the measured temperature (curriculum 1.5).
 *
 * The pool restarts when the parameters change or the run is reset, so a new mass or
 * temperature shows its own distribution building up.
 */

import { useEffect, useRef, useState } from 'react';
import { DIM, PARTICLE_LAB_UNITS, decodeParticleSnapshot, maxwellBoltzmann } from '@thermo/core';
import { simChannel } from '@thermo/runtime';
import { Bars, Curve, Plot, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { useViewer } from '../hooks';

const U = PARTICLE_LAB_UNITS;

export interface SpeedHistogramProps {
  bind: string;
  /** Number of bins (default 24). */
  bins?: number;
  /** Snapshots pooled (default 40): more gives a smoother histogram, slower to react. */
  pool?: number;
  /** Show the Maxwell–Boltzmann curve (default true). */
  theory?: boolean;
  /** Mark the most probable, mean and rms speeds (default true). */
  marks?: boolean;
}

interface HistState {
  edges: number[];
  density: number[];
  samples: number;
  /** Measured temperature (K), mass (kg) and mean speed (m/s) over the pool. */
  T: number;
  m: number;
  mean: number;
  vmax: number;
}

export function SpeedHistogram({
  bind,
  bins = 24,
  pool = 40,
  theory = true,
  marks = true,
}: SpeedHistogramProps) {
  const ch = simChannel(bind);
  const section = useRef<HTMLElement>(null);
  useViewer(bind, section);
  const [hist, setHist] = useState<HistState | null>(null);

  useEffect(() => {
    let frames: { speeds: Float64Array; T: number; m: number }[] = [];
    let key = '';
    let dirty = false;
    const offSnap = ch.snapshot.listen((buf) => {
      if (!buf) return;
      const r = ch.readout.get();
      const k = r ? `${r.epoch}:${r.paramsVersion}` : '';
      if (k !== key) {
        key = k;
        frames = [];
      }
      const s = decodeParticleSnapshot(buf);
      const unit = U.toSI(1, DIM.speed);
      const speeds = new Float64Array(s.n);
      for (let i = 0; i < s.n; i++) {
        speeds[i] = Math.hypot(s.particles[4 * i + 2]!, s.particles[4 * i + 3]!) * unit;
      }
      frames.push({
        speeds,
        T: U.toSI(s.T, DIM.temperature),
        m: U.toSI(s.mass, DIM.mass),
      });
      if (frames.length > pool) frames.shift();
      dirty = true;
    });
    // Re-render at a calm rate, not every frame.
    const timer = setInterval(() => {
      if (!dirty || frames.length === 0) return;
      dirty = false;
      const T = frames.reduce((a, f) => a + f.T, 0) / frames.length;
      const m = frames.at(-1)!.m;
      // Axis to 3 v_rms (v_rms = √(2kT/m) in 2D): the tail beyond holds e^{-9} of particles.
      const vmax = 3 * maxwellBoltzmann.characteristicSpeeds(T, m, 2).rms;
      const width = vmax / bins;
      const counts = new Array<number>(bins).fill(0);
      let total = 0;
      let sum = 0;
      for (const f of frames) {
        for (const v of f.speeds) {
          total++;
          sum += v;
          const b = Math.floor(v / width);
          if (b < bins) counts[b]!++;
        }
      }
      setHist({
        edges: Array.from({ length: bins + 1 }, (_, i) => i * width),
        density: counts.map((c) => c / (total * width)),
        samples: total,
        T,
        m,
        mean: sum / total,
        vmax,
      });
    }, 250);
    return () => {
      offSnap();
      clearInterval(timer);
    };
  }, [ch, bins, pool]);

  const speeds = hist ? maxwellBoltzmann.characteristicSpeeds(hist.T, hist.m, 2) : null;
  const peak =
    hist && speeds ? maxwellBoltzmann.speedPdf(speeds.mostProbable, hist.T, hist.m, 2) : 1;
  const yMax = hist ? Math.max(peak, ...hist.density) * 1.15 : 1;
  const k = 1000; // plot in km/s
  const pdf = (v: number) => (hist ? maxwellBoltzmann.speedPdf(v * k, hist.T, hist.m, 2) * k : NaN);

  return (
    <section ref={section} className="speed-histogram" aria-label="Distribution of particle speeds">
      <Plot
        title="Histogram of particle speeds against the two-dimensional Maxwell–Boltzmann distribution at the measured temperature"
        x={{ domain: [0, hist ? hist.vmax / k : 1], label: 'speed v (km/s)' }}
        y={{ domain: [0, yMax * k], label: 'fraction per km/s', format: (v) => formatNumber(v, 2) }}
        height={260}
      >
        {hist && (
          <Bars edges={hist.edges.map((e) => e / k)} heights={hist.density.map((d) => d * k)} />
        )}
        {hist && theory && <Curve f={pdf} className="theory" />}
        {hist && speeds && marks && (
          <>
            <VLine x={speeds.mostProbable / k} label="v_mp" row={0} />
            <VLine x={speeds.mean / k} label="⟨v⟩" row={1} />
            <VLine x={speeds.rms / k} label="v_rms" row={2} />
          </>
        )}
      </Plot>
      <p className="instrument-note" data-testid="histogram-summary">
        {hist ? (
          <>
            {hist.samples.toLocaleString('en')} speeds pooled. Measured mean speed{' '}
            <strong>{formatNumber(hist.mean, 3)} m/s</strong>; Maxwell–Boltzmann at{' '}
            {Math.round(hist.T)} K predicts {formatNumber(speeds!.mean, 3)} m/s.
          </>
        ) : (
          <span className="muted">Waiting for the simulation…</span>
        )}
      </p>
    </section>
  );
}
