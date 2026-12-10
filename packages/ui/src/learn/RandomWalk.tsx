/**
 * Random walks and Brownian motion (curriculum 5.4).
 *
 * RandomWalk: an ensemble of walkers on a square lattice, each stepping one unit left, right, up
 * or down per tick. Their mean squared distance from the start grows as ⟨r²⟩ = n (in units of
 * the step²), so D = ℓ²/(2dτ) = 1/4; and the spread of x is a Gaussian of variance n/2, the same
 * shape as heat spreading from a hot spot.
 *
 * BrownianMsd: a Langevin particle (mass m, drag ζ, kicks at temperature T) moves ballistically
 * for times shorter than τ_p = m/ζ, ⟨r²⟩ = 2(k_BT/m)t², and diffusively later, ⟨r²⟩ = 4Dt with
 * D = k_BT/ζ. The simulated ensemble is compared with Ornstein–Fürth's exact formula.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { createRng, heatTransfer } from '@thermo/core';
import { Bars, Curve, Line, Plot, Points } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

const TRAILS = 3;
const TRAIL_LEN = 400;

interface Walk {
  x: Int32Array;
  y: Int32Array;
  n: number;
  msd: number[];
  trails: { x: number; y: number }[][];
}

function newWalk(walkers: number): Walk {
  return {
    x: new Int32Array(walkers),
    y: new Int32Array(walkers),
    n: 0,
    msd: [0],
    trails: Array.from({ length: TRAILS }, () => [{ x: 0, y: 0 }]),
  };
}

export interface RandomWalkProps {
  walkers?: number;
  /** Steps per animation tick. */
  speed?: number;
  /** Stop after this many steps. */
  maxSteps?: number;
  seed?: number;
}

export function RandomWalk({
  walkers = 600,
  speed = 4,
  maxSteps = 2000,
  seed = 1,
}: RandomWalkProps) {
  const rng = useRef(createRng(seed));
  const walk = useRef<Walk>(newWalk(walkers));
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  const advance = (k: number) => {
    const w = walk.current;
    const r = rng.current;
    for (let s = 0; s < k && w.n < maxSteps; s++) {
      let sum = 0;
      for (let i = 0; i < w.x.length; i++) {
        const dir = r.int(4);
        if (dir === 0) w.x[i]!++;
        else if (dir === 1) w.x[i]!--;
        else if (dir === 2) w.y[i]!++;
        else w.y[i]!--;
        sum += w.x[i]! ** 2 + w.y[i]! ** 2;
      }
      w.n++;
      w.msd.push(sum / w.x.length);
      for (let t = 0; t < TRAILS; t++) {
        const tr = w.trails[t]!;
        tr.push({ x: w.x[t]!, y: w.y[t]! });
        if (tr.length > TRAIL_LEN) tr.shift();
      }
    }
    setTick((v) => v + 1);
  };

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (walk.current.n >= maxSteps) {
        setRunning(false);
        return;
      }
      advance(speed);
    }, 40);
    return () => clearInterval(timer);
  }, [running, speed, maxSteps]);

  const w = walk.current;
  // Draw the cloud of walkers and a few paths.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    el.width = Math.round(el.clientWidth * dpr);
    el.height = Math.round(el.clientHeight * dpr);
    const half = Math.max(20, 3 * Math.sqrt(Math.max(1, w.n)));
    const scale = el.width / (2 * half);
    const cx = el.width / 2;
    const cy = el.height / 2;
    ctx.clearRect(0, 0, el.width, el.height);
    const style = getComputedStyle(el);
    ctx.fillStyle = style.getPropertyValue('--walker').trim() || '#4c6ef5';
    const r = Math.max(1.2, 1.5 * dpr);
    for (let i = 0; i < w.x.length; i++) {
      ctx.fillRect(cx + w.x[i]! * scale - r / 2, cy - w.y[i]! * scale - r / 2, r, r);
    }
    const colours = ['#e8590c', '#2f9e44', '#ae3ec9'];
    w.trails.forEach((tr, t) => {
      ctx.strokeStyle = colours[t]!;
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      tr.forEach((q, k) => {
        const px = cx + q.x * scale;
        const py = cy - q.y * scale;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    });
    // Circle of radius √⟨r²⟩.
    ctx.strokeStyle = style.getPropertyValue('--ink').trim() || '#222';
    ctx.setLineDash([4 * dpr, 4 * dpr]);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.sqrt(w.msd[w.n]!) * scale, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  const n = w.n;
  const steps = Array.from({ length: n + 1 }, (_, i) => i);
  // Slope of ⟨r²⟩ by least squares through the origin: 2dD with d = 2.
  let sxy = 0;
  let sxx = 0;
  for (let i = 1; i <= n; i++) {
    sxy += i * w.msd[i]!;
    sxx += i * i;
  }
  const D = n > 0 ? sxy / sxx / 4 : NaN;
  // Histogram of x against the Gaussian of variance n/2.
  const hist = useMemo(() => {
    const width = Math.max(1, Math.round(Math.sqrt(Math.max(n, 1)) / 3)) * 2;
    const lim = Math.max(10, Math.ceil((4 * Math.sqrt(Math.max(n, 1) / 2)) / width) * width);
    const nb = Math.round((2 * lim) / width);
    const counts = new Array<number>(nb).fill(0);
    for (let i = 0; i < w.x.length; i++) {
      const b = Math.floor((w.x[i]! + lim) / width);
      if (b >= 0 && b < nb) counts[b]!++;
    }
    return {
      edges: Array.from({ length: nb + 1 }, (_, k) => -lim + k * width),
      heights: counts.map((c) => c / (w.x.length * width)),
      lim,
    };
  }, [n]);
  const varX = Math.max(n / 2, 0.25);
  const gauss = (x: number) => Math.exp((-x * x) / (2 * varX)) / Math.sqrt(2 * Math.PI * varX);

  return (
    <section className="random-walk" aria-label="Random walkers on a lattice">
      <canvas
        ref={canvas}
        className="random-walk__cloud"
        role="img"
        aria-label={`${walkers} walkers after ${n} steps; three paths traced; dashed circle of radius √⟨r²⟩ = ${formatNumber(Math.sqrt(w.msd[n]!), 3)} steps.`}
        data-testid="walk-canvas"
      />
      <div className="choice-row">
        <button type="button" onClick={() => setRunning((r) => !r)} disabled={n >= maxSteps}>
          {running ? 'Pause' : n === 0 ? 'Start walking' : 'Continue'}
        </button>
        <button type="button" onClick={() => advance(100)} disabled={n >= maxSteps}>
          100 steps
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            walk.current = newWalk(walkers);
            setTick((v) => v + 1);
          }}
        >
          Back to the start
        </button>
      </div>
      <div className="random-walk__plots">
        <Plot
          title="Mean squared distance from the start against the number of steps: measured (solid) and n (dashed)"
          x={{ domain: [0, Math.max(10, n)], label: 'steps n' }}
          y={{ domain: [0, Math.max(10, n) * 1.2], label: '⟨r²⟩ (steps²)' }}
          height={200}
        >
          <Curve f={(x) => x} className="ideal-dashed" />
          {n > 0 && <Line xs={steps} ys={w.msd} className="theory" />}
        </Plot>
        <Plot
          title={`Where the walkers are along x (bars) against a Gaussian of variance n/2 = ${formatNumber(varX, 3)} (line)`}
          x={{ domain: [-hist.lim, hist.lim], label: 'x (steps)' }}
          y={{ domain: [0, 1.3 * Math.max(gauss(0), ...hist.heights)], label: 'share per step' }}
          height={200}
        >
          <Bars edges={hist.edges} heights={hist.heights} />
          <Curve f={gauss} className="theory" samples={120} />
        </Plot>
      </div>
      <p className="readout" data-testid="walk-readout">
        After {n} steps: ⟨r²⟩ = {formatNumber(w.msd[n]!, 3)} steps², typical distance √⟨r²⟩ ={' '}
        {formatNumber(Math.sqrt(w.msd[n]!), 3)} steps.
        {n > 0 && (
          <>
            {' '}
            Fitted slope gives <Tex tex="D = \langle r^2\rangle / 4n" /> = {formatNumber(D, 3)}{' '}
            step²/tick; theory <Tex tex="\ell^2/(2d\tau)" /> = 0.25.
          </>
        )}
      </p>
    </section>
  );
}

export interface BrownianMsdProps {
  seed?: number;
}

/** Langevin particles, reduced units: m = 1. */
export function BrownianMsd({ seed = 3 }: BrownianMsdProps) {
  const [zeta, setZeta] = useState(1);
  const [kT, setKT] = useState(1);
  const tauP = 1 / zeta;
  const D = kT / zeta;
  const res = useMemo(() => {
    const dt = 0.04 * tauP;
    return heatTransfer.langevinMsd(createRng(seed), {
      particles: 200,
      steps: 5000,
      dt,
      d: 2,
      mass: 1,
      zeta,
      kT,
      every: 1,
    });
  }, [zeta, kT, tauP, seed]);
  // Logarithmically spaced samples for the log–log plot.
  const pts = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    let last = 0;
    for (let i = 1; i < res.t.length; i++) {
      if (i >= last * 1.25) {
        out.push({ x: res.t[i]!, y: res.msd[i]! });
        last = i;
      }
    }
    return out;
  }, [res]);
  const n = res.t.length - 1;
  const half = Math.floor(n / 2);
  const Dfit = (res.msd[n]! - res.msd[half]!) / (res.t[n]! - res.t[half]!) / 4;
  const tMin = res.t[1]!;
  const tMax = res.t[n]!;

  return (
    <section
      className="brownian-msd"
      aria-label="Ballistic and diffusive motion of a Brownian particle"
    >
      <Plot
        title="Mean squared displacement of Langevin particles against time, log–log: simulation (points), Ornstein–Fürth (solid), ballistic and diffusive limits (dashed)"
        x={{ domain: [tMin, tMax], label: 'time t (reduced units, m = 1)', log: true }}
        y={{
          domain: [Math.min(...pts.map((p) => p.y)) / 2, Math.max(...pts.map((p) => p.y)) * 2],
          label: '⟨r²⟩',
          log: true,
          format: (v) => formatNumber(v, 1),
        }}
        height={260}
      >
        <Curve f={(t) => 2 * kT * t * t} className="ideal-dashed" />
        <Curve f={(t) => 4 * D * t} className="theory-alt" />
        <Curve f={(t) => heatTransfer.ornsteinFurthMsd(t, D, tauP, 2)} className="theory" />
        <Points data={pts} className="measured" r={2.5} />
      </Plot>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Drag <Tex tex="\zeta" />
            </>
          }
          value={zeta}
          min={0.2}
          max={5}
          log
          onChange={setZeta}
          testId="brownian-zeta"
        />
        <RangeControl
          label={
            <>
              Temperature <Tex tex="k_B T" />
            </>
          }
          value={kT}
          min={0.25}
          max={4}
          log
          onChange={setKT}
          testId="brownian-kT"
        />
      </div>
      <p className="readout" data-testid="brownian-readout">
        Momentum relaxes in <Tex tex="\tau_p = m/\zeta" /> = {formatNumber(tauP, 3)}. Before that
        the particle coasts (<Tex tex="\langle r^2\rangle = 2(k_BT/m)\,t^2" />
        ); after it, it diffuses (
        <Tex tex="\langle r^2\rangle = 4Dt" />
        ). From the late slope, D = <strong>{formatNumber(Dfit, 3)}</strong>; Einstein&apos;s{' '}
        <Tex tex="k_BT/\zeta" /> = {formatNumber(D, 3)}.
      </p>
    </section>
  );
}
