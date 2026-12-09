/**
 * Two-ball collision sandbox (curriculum 0.2): the seed of the Particle Lab. Set the masses,
 * speeds, how off-centre the hit is, and how bouncy the balls are. Momentum before and after
 * is always the same; kinetic energy is the same only for a perfectly elastic collision.
 *
 * The motion is exact (straight lines, one collision from the core model), so scrubbing the
 * time slider and playing give the same picture; with reduced motion nothing moves until
 * Play is pressed.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { collision } from '@thermo/core';
import { formatNumber } from '../format';

const DURATION = 6; // s
const CONTACT_AT = 3; // s
const R = 0.5; // m (ball radius)

interface Setup {
  mA: number;
  mB: number;
  uA: number;
  uB: number;
  /** Offset of the hit, as a fraction of the diameter (0 = head-on). */
  b: number;
  /** Coefficient of restitution. */
  e: number;
}

interface Ball {
  m: number;
  x0: number;
  y0: number;
  v: [number, number];
  /** Velocity after the collision. */
  w: [number, number];
}

function plan(s: Setup): { A: Ball; B: Ball; meets: boolean } {
  const dy = s.b * 2 * R;
  const dx = Math.sqrt(Math.max(0, (2 * R) ** 2 - dy * dy));
  // Positions at the moment of contact, centred on (0, 0).
  const cA = { x: -dx / 2, y: -dy / 2 };
  const cB = { x: dx / 2, y: dy / 2 };
  const vA: [number, number] = [s.uA, 0];
  const vB: [number, number] = [-s.uB, 0];
  const meets = s.uA + s.uB > 0;
  const out = collision.elasticCollision2d(
    { m: s.mA, x: cA.x, y: cA.y, vx: vA[0], vy: vA[1] },
    { m: s.mB, x: cB.x, y: cB.y, vx: vB[0], vy: vB[1] },
    s.e,
  );
  return {
    meets,
    A: { m: s.mA, x0: cA.x - CONTACT_AT * vA[0], y0: cA.y, v: vA, w: meets ? out.a : vA },
    B: { m: s.mB, x0: cB.x - CONTACT_AT * vB[0], y0: cB.y, v: vB, w: meets ? out.b : vB },
  };
}

function position(ball: Ball, t: number, meets: boolean): [number, number] {
  if (!meets || t <= CONTACT_AT) return [ball.x0 + ball.v[0] * t, ball.y0 + ball.v[1] * t];
  const cx = ball.x0 + ball.v[0] * CONTACT_AT;
  const cy = ball.y0 + ball.v[1] * CONTACT_AT;
  const dt = t - CONTACT_AT;
  return [cx + ball.w[0] * dt, cy + ball.w[1] * dt];
}

function totals(A: Ball, B: Ball, after: boolean) {
  const va = after ? A.w : A.v;
  const vb = after ? B.w : B.v;
  return {
    px: A.m * va[0] + B.m * vb[0],
    py: A.m * va[1] + B.m * vb[1],
    E: 0.5 * A.m * (va[0] ** 2 + va[1] ** 2) + 0.5 * B.m * (vb[0] ** 2 + vb[1] ** 2),
  };
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const fmt = (x: number) => formatNumber(Math.abs(x) < 1e-12 ? 0 : x, 3);

export function CollisionSandbox() {
  const [s, setS] = useState<Setup>({ mA: 1, mB: 1, uA: 2, uB: 0, b: 0, e: 1 });
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const uid = useId();
  const { A, B, meets } = useMemo(() => plan(s), [s]);
  const last = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = (now: number) => {
      const prev = last.current ?? now;
      last.current = now;
      setT((x) => {
        const next = x + (now - prev) / 1000;
        if (next >= DURATION) {
          setPlaying(false);
          return DURATION;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      last.current = null;
    };
  }, [playing]);

  // Start playing once on mount unless the reader prefers reduced motion.
  useEffect(() => {
    if (!prefersReducedMotion()) setPlaying(true);
  }, []);

  const set = (patch: Partial<Setup>) => {
    setS((x) => ({ ...x, ...patch }));
    setT(0);
  };

  // Fit the view to both trajectories.
  const view = useMemo(() => {
    const pts = [0, CONTACT_AT, DURATION].flatMap((tt) => [
      position(A, tt, meets),
      position(B, tt, meets),
    ]);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs) - 1;
    const x1 = Math.max(...xs) + 1;
    const yc = (Math.min(...ys) + Math.max(...ys)) / 2;
    const h = Math.max(4, Math.max(...ys) - Math.min(...ys) + 2, (x1 - x0) / 3);
    return { x0, w: x1 - x0, y0: yc - h / 2, h };
  }, [A, B, meets]);

  const before = totals(A, B, false);
  const after = totals(A, B, true);
  const pa = position(A, t, meets);
  const pb = position(B, t, meets);
  const va = meets && t > CONTACT_AT ? A.w : A.v;
  const vb = meets && t > CONTACT_AT ? B.w : B.v;
  const arrow = (p: [number, number], v: [number, number]) =>
    `M${p[0]},${-p[1]} L${p[0] + 0.5 * v[0]},${-(p[1] + 0.5 * v[1])}`;

  const slider = (
    key: keyof Setup,
    label: string,
    min: number,
    max: number,
    step: number,
    unit: string,
  ) => (
    <div className="param-control">
      <label htmlFor={`${uid}-${key}`}>{label}</label>
      <input
        id={`${uid}-${key}`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={s[key]}
        onChange={(e) => set({ [key]: Number(e.target.value) })}
        aria-valuetext={`${s[key]} ${unit}`.trim()}
      />
      <span className="param-control__value">
        {formatNumber(s[key], 3)} <span className="unit">{unit}</span>
      </span>
    </div>
  );

  return (
    <section className="collision-sandbox card" aria-labelledby={`${uid}-h`}>
      <h3 id={`${uid}-h`}>Collision sandbox</h3>
      <svg
        viewBox={`${view.x0} ${-(view.y0 + view.h)} ${view.w} ${view.h}`}
        role="img"
        aria-label={`Ball A (${s.mA} kg) and ball B (${s.mB} kg) ${meets ? 'collide' : 'never meet'}. Time ${t.toFixed(1)} s.`}
        className="collision-sandbox__stage"
        data-testid="collision-stage"
      >
        {/* Equal sizes, so contact happens where the model says; mass is in the label. */}
        <circle cx={pa[0]} cy={-pa[1]} r={R} className="ball ball--a" />
        <circle cx={pb[0]} cy={-pb[1]} r={R} className="ball ball--b" />
        <text x={pa[0]} y={-pa[1]} className="ball-label" textAnchor="middle" dy="0.35em">
          A
        </text>
        <text x={pb[0]} y={-pb[1]} className="ball-label" textAnchor="middle" dy="0.35em">
          B
        </text>
        <path d={arrow(pa, va)} className="velocity-arrow" />
        <path d={arrow(pb, vb)} className="velocity-arrow" />
      </svg>
      <div className="collision-sandbox__transport">
        <button
          type="button"
          className="primary"
          onClick={() => {
            if (t >= DURATION) setT(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <label htmlFor={`${uid}-t`}>Time</label>
        <input
          id={`${uid}-t`}
          type="range"
          min={0}
          max={DURATION}
          step={0.01}
          value={t}
          onChange={(e) => {
            setPlaying(false);
            setT(Number(e.target.value));
          }}
        />
        <span className="readout">{t.toFixed(2)} s</span>
      </div>
      <div className="param-controls">
        {slider('mA', 'Mass of A', 0.2, 5, 0.1, 'kg')}
        {slider('mB', 'Mass of B', 0.2, 5, 0.1, 'kg')}
        {slider('uA', 'Speed of A (→)', 0, 4, 0.1, 'm/s')}
        {slider('uB', 'Speed of B (←)', 0, 4, 0.1, 'm/s')}
        {slider('b', 'Off-centre hit', 0, 0.9, 0.05, '× diameter')}
        {slider('e', 'Bounciness (restitution)', 0, 1, 0.05, '')}
      </div>
      <table className="data-table" data-testid="collision-totals">
        <caption>Totals for both balls</caption>
        <thead>
          <tr>
            <th scope="col"></th>
            <th scope="col">momentum p_x (kg·m/s)</th>
            <th scope="col">momentum p_y (kg·m/s)</th>
            <th scope="col">kinetic energy (J)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">before</th>
            <td>{fmt(before.px)}</td>
            <td>{fmt(before.py)}</td>
            <td>{fmt(before.E)}</td>
          </tr>
          <tr>
            <th scope="row">after</th>
            <td>{fmt(after.px)}</td>
            <td>{fmt(after.py)}</td>
            <td>{fmt(after.E)}</td>
          </tr>
        </tbody>
      </table>
      <p className="muted small" aria-live="polite">
        {!meets
          ? 'The balls never meet: give one of them a speed towards the other.'
          : s.e === 1
            ? 'Elastic: momentum and kinetic energy are both unchanged.'
            : `Momentum unchanged; ${fmt(before.E - after.E)} J of kinetic energy turned into heat and sound.`}
      </p>
    </section>
  );
}
