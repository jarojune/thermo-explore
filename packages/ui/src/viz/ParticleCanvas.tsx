/**
 * Canvas 2D renderer for Particle Lab snapshots ([L*, n, T*, then x*, y*, speed* per particle]).
 * Particles are coloured by speed relative to the thermal speed, binned into a few colours so
 * each frame is a handful of batched paths (thousands of particles stay cheap).
 */

import { useEffect, useRef } from 'react';
import type { ConnectedSim } from '@thermo/runtime';

const BINS = 8;
/** Cool → hot, readable on light and dark backgrounds. */
const PALETTE = [
  '#3b6fd8',
  '#3f8fd0',
  '#43aab8',
  '#6bbf8e',
  '#b5c25a',
  '#e0a83a',
  '#e57a35',
  '#d1495b',
];

export interface ParticleCanvasProps {
  sim: ConnectedSim | null;
  label: string;
}

export function drawParticles(ctx: CanvasRenderingContext2D, snap: Float32Array, size: number) {
  const L = snap[0]!;
  const n = snap[1]!;
  const T = Math.max(1e-6, snap[2]!);
  const pad = 6;
  const scale = (size - 2 * pad) / (L + 1); // one σ of margin so disks at the wall stay inside
  const off = pad + scale / 2;
  const r = Math.max(1, 0.5 * scale);
  ctx.clearRect(0, 0, size, size);
  ctx.lineWidth = 2;
  ctx.strokeStyle = getComputedStyle(ctx.canvas).getPropertyValue('--wall-color') || '#888';
  ctx.strokeRect(off - r, off - r, L * scale + 2 * r, L * scale + 2 * r);
  const vth = Math.sqrt(2 * T); // rms speed in 2D, √(2kT/m); colours span 0 to 2 v_rms
  const paths = Array.from({ length: BINS }, () => new Path2D());
  for (let i = 0; i < n; i++) {
    const x = snap[3 + 3 * i]!;
    const y = snap[4 + 3 * i]!;
    const v = snap[5 + 3 * i]!;
    const b = Math.min(BINS - 1, Math.floor((v / (2 * vth)) * BINS));
    const px = off + x * scale;
    const py = off + (L - y) * scale;
    paths[b]!.moveTo(px + r, py);
    paths[b]!.arc(px, py, r, 0, 2 * Math.PI);
  }
  for (let b = 0; b < BINS; b++) {
    ctx.fillStyle = PALETTE[b]!;
    ctx.fill(paths[b]!);
  }
}

export function ParticleCanvas({ sim, label }: ParticleCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !sim) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    let snap: Float32Array | null = sim.latest()?.snapshot ?? null;
    let dirty = true;
    let raf = 0;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const size = el.clientWidth;
      el.width = Math.round(size * dpr);
      el.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const off = sim.onFrame((f) => {
      if (f.snapshot) {
        snap = f.snapshot;
        dirty = true;
      }
    });
    const draw = () => {
      if (dirty && snap) {
        drawParticles(ctx, snap, el.clientWidth);
        dirty = false;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      off();
    };
  }, [sim]);

  return (
    <div className="particle-canvas">
      <canvas ref={canvas} role="img" aria-label={label} data-testid="particle-canvas" />
      <div className="speed-legend" aria-hidden="true">
        <span>slow</span>
        <span
          className="speed-legend__bar"
          style={{ background: `linear-gradient(90deg, ${PALETTE.join(',')})` }}
        />
        <span>fast</span>
      </div>
    </div>
  );
}
