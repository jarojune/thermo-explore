/**
 * Density of a Particle Lab gas against height, pooled over recent snapshots, compared with the
 * barometric formula n(y) ∝ e^{−m g y/k_BT} at the measured temperature (curriculum 3.1).
 * Particle centres live in 0 ≤ y ≤ L, so the prediction is the exponential normalized over the
 * box. The pool restarts when the parameters change or the run is reset.
 */

import { useEffect, useRef, useState } from 'react';
import { DIM, PARTICLE_LAB_UNITS, decodeParticleSnapshot, statMech } from '@thermo/core';
import { simChannel } from '@thermo/runtime';
import { Bars, Curve, Plot, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { useViewer } from '../hooks';

const U = PARTICLE_LAB_UNITS;

export interface DensityProfileProps {
  bind: string;
  /** Number of height slices (default 12). */
  bins?: number;
  /** Snapshots pooled (default 60). */
  pool?: number;
}

interface ProfileState {
  /** Box height, nm. */
  L: number;
  /** Fraction of particles per nm in each slice. */
  density: number[];
  samples: number;
  /** Scale height k_BT/(mg) at the pooled temperature, nm (∞ without gravity). */
  H: number;
  /** Mean height of the pooled particles, nm. */
  mean: number;
  T: number;
}

export function DensityProfile({ bind, bins = 12, pool = 60 }: DensityProfileProps) {
  const ch = simChannel(bind);
  const section = useRef<HTMLElement>(null);
  useViewer(bind, section);
  const [prof, setProf] = useState<ProfileState | null>(null);

  useEffect(() => {
    let frames: { ys: Float64Array; T: number; mass: number; g: number; L: number }[] = [];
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
      const ys = new Float64Array(s.n);
      for (let i = 0; i < s.n; i++) ys[i] = s.particles[4 * i + 1]!;
      frames.push({ ys, T: s.T, mass: s.mass, g: s.g, L: s.L });
      if (frames.length > pool) frames.shift();
      dirty = true;
    });
    const timer = setInterval(() => {
      if (!dirty || frames.length === 0) return;
      dirty = false;
      const last = frames.at(-1)!;
      const L = last.L;
      const T = frames.reduce((a, f) => a + f.T, 0) / frames.length;
      const counts = new Array<number>(bins).fill(0);
      let total = 0;
      let sum = 0;
      for (const f of frames) {
        for (const y of f.ys) {
          total++;
          sum += y;
          counts[Math.min(bins - 1, Math.max(0, Math.floor((y / L) * bins)))]!++;
        }
      }
      const nm = U.toSI(1, DIM.length) * 1e9;
      const width = (L / bins) * nm;
      setProf({
        L: L * nm,
        density: counts.map((c) => c / (total * width)),
        samples: total,
        H: last.g > 0 ? (T / (last.mass * last.g)) * nm : Infinity,
        mean: (sum / total) * nm,
        T: U.toSI(T, DIM.temperature),
      });
    }, 250);
    return () => {
      offSnap();
      clearInterval(timer);
    };
  }, [ch, bins, pool]);

  const L = prof?.L ?? 1;
  const H = prof?.H ?? Infinity;
  // Barometric density per nm, normalized over the box.
  const theory = (y: number) =>
    Number.isFinite(H) ? Math.exp(-y / H) / (H * -Math.expm1(-L / H)) : 1 / L;
  const yMax = prof ? Math.max(theory(0), ...prof.density) * 1.15 : 1;
  const meanTheory = statMech.barometricMeanHeight(L, H);

  return (
    <section
      ref={section}
      className="density-profile"
      aria-label="Density of the gas against height"
    >
      <Plot
        title="Share of the particles at each height (bars) against the barometric formula at the measured temperature (line)"
        x={{ domain: [0, L], label: 'height above the floor y (nm)' }}
        y={{ domain: [0, yMax], label: 'fraction per nm', format: (v) => formatNumber(v, 2) }}
        height={240}
      >
        {prof && (
          <Bars
            edges={Array.from({ length: prof.density.length + 1 }, (_, i) => (i * L) / bins)}
            heights={prof.density}
          />
        )}
        {prof && <Curve f={theory} className="theory" />}
        {prof && Number.isFinite(H) && H < L && <VLine x={H} label="scale height" />}
      </Plot>
      <p className="instrument-note" data-testid="density-summary">
        {prof ? (
          <>
            {prof.samples.toLocaleString('en')} positions pooled at {Math.round(prof.T)} K.{' '}
            {Number.isFinite(H) ? (
              <>
                Scale height k<sub>B</sub>T/mg = {formatNumber(H, 3)} nm. Mean height{' '}
                <strong>{formatNumber(prof.mean, 3)} nm</strong>; the barometric formula predicts{' '}
                {formatNumber(meanTheory, 3)} nm.
              </>
            ) : (
              <>
                No gravity: the gas fills the box evenly (mean height{' '}
                <strong>{formatNumber(prof.mean, 3)} nm</strong>, half the box is{' '}
                {formatNumber(L / 2, 3)} nm).
              </>
            )}
          </>
        ) : (
          <span className="muted">Waiting for the simulation…</span>
        )}
      </p>
    </section>
  );
}
