/**
 * Canvas 2D renderer for Particle Lab snapshots (see `decodeParticleSnapshot` in core).
 *
 * - Particles are coloured by speed relative to the rms speed √(2kT/m), binned into a few
 *   colours so each frame is a handful of batched paths (thousands of particles stay cheap).
 * - Walls show their mode: solid (reflecting), tinted by wall temperature (thermal), or
 *   dashed (periodic: no walls).
 * - Wall hits flash briefly, brighter for harder hits.
 * - Optional: velocity arrows, and a tracked particle with its recent path.
 */

import { useEffect, useRef } from 'react';
import { type ParticleSnapshot, WALLS, decodeParticleSnapshot } from '@thermo/core';
import type { ConnectedSim } from '@thermo/runtime';

const BINS = 8;
/** Cool → hot, readable on light and dark backgrounds. */
export const SPEED_PALETTE = [
  '#3b6fd8',
  '#3f8fd0',
  '#43aab8',
  '#6bbf8e',
  '#b5c25a',
  '#e0a83a',
  '#e57a35',
  '#d1495b',
];

/** How many frames a wall flash lasts, and how long a tracked path is (points). */
const FLASH_FRAMES = 14;
const TRAIL_POINTS = 240;

export interface ParticleViewOptions {
  /** Draw each particle's velocity as an arrow. */
  arrows?: boolean;
  /** Highlight particle 0 and draw its recent path. */
  track?: boolean;
  /** Flash wall hits (default true). */
  flashes?: boolean;
}

/** Renderer memory carried between frames: fading flashes and the tracked particle's path. */
export interface ParticleCanvasMemory {
  flashes: { x: number; y: number; strength: number; age: number }[];
  trail: { x: number; y: number }[];
}

export function createCanvasMemory(): ParticleCanvasMemory {
  return { flashes: [], trail: [] };
}

function cssVar(el: HTMLElement, name: string, fallback: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

/** Colour for a thermal wall at T* (reduced units): blue when cold, red when hot. */
export function wallTint(Tw: number): string {
  // 30 K … 1200 K is T* 0.25 … 10; map log T* to the palette.
  const t = Math.min(1, Math.max(0, Math.log(Tw / 0.25) / Math.log(40)));
  return SPEED_PALETTE[Math.min(BINS - 1, Math.floor(t * BINS))]!;
}

/** Remember new wall hits; age and drop old ones. */
export function absorbSnapshot(mem: ParticleCanvasMemory, s: ParticleSnapshot): void {
  for (const f of mem.flashes) f.age++;
  mem.flashes = mem.flashes.filter((f) => f.age < FLASH_FRAMES);
  // A typical hit delivers 2 m v_rms; scale flash strength by that.
  const typical = 2 * s.mass * Math.sqrt((2 * Math.max(s.T, 1e-6)) / s.mass);
  for (let k = 0; k < s.hits.length; k += 3) {
    mem.flashes.push({
      x: s.hits[k]!,
      y: s.hits[k + 1]!,
      strength: Math.min(1.5, s.hits[k + 2]! / typical),
      age: 0,
    });
  }
  if (s.n > 0) {
    const last = mem.trail.at(-1);
    const x = s.particles[0]!;
    const y = s.particles[1]!;
    // A jump of more than half the box is a periodic wrap (or a reset): break the path.
    if (last && Math.hypot(x - last.x, y - last.y) > s.L / 2) mem.trail = [];
    mem.trail.push({ x, y });
    if (mem.trail.length > TRAIL_POINTS) mem.trail.shift();
  }
}

export function drawParticles(
  ctx: CanvasRenderingContext2D,
  snap: Float32Array,
  size: number,
  opts: ParticleViewOptions = {},
  mem: ParticleCanvasMemory = createCanvasMemory(),
) {
  const s = decodeParticleSnapshot(snap);
  const { L, n, particles: p } = s;
  const pad = 6;
  // Centres stay in [0, L]; leave one radius of margin so disks at the wall stay inside it.
  const scale = (size - 2 * pad) / (L + s.diameter);
  const r = Math.max(1, 0.5 * s.diameter * scale);
  const off = pad + r;
  const X = (x: number) => off + x * scale;
  const Y = (y: number) => off + (L - y) * scale;
  const wallColor = cssVar(ctx.canvas, '--wall-color', '#888');
  ctx.clearRect(0, 0, size, size);

  // Walls
  ctx.save();
  if (s.walls === WALLS.periodic) {
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = wallColor;
  } else if (s.walls === WALLS.thermal) {
    ctx.lineWidth = 4;
    ctx.strokeStyle = wallTint(s.Tw);
  } else {
    ctx.lineWidth = 2;
    ctx.strokeStyle = wallColor;
  }
  ctx.strokeRect(off - r, off - r, L * scale + 2 * r, L * scale + 2 * r);
  ctx.restore();

  // Wall flashes
  if (opts.flashes !== false && s.walls !== WALLS.periodic) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const f of mem.flashes) {
      const fade = 1 - f.age / FLASH_FRAMES;
      ctx.globalAlpha = Math.min(1, 0.25 + 0.6 * f.strength) * fade;
      ctx.strokeStyle = cssVar(ctx.canvas, '--color-work', '#2e6fdb');
      ctx.lineWidth = 3;
      const half = (0.6 + f.strength) * scale;
      const px = X(f.x);
      const py = Y(f.y);
      const onSide = f.x <= 1e-3 || f.x >= L - 1e-3;
      const wx = f.x <= 1e-3 ? -r : f.x >= L - 1e-3 ? r : 0;
      const wy = f.y <= 1e-3 ? r : f.y >= L - 1e-3 ? -r : 0;
      ctx.beginPath();
      if (onSide) {
        ctx.moveTo(px + wx, py - half);
        ctx.lineTo(px + wx, py + half);
      } else {
        ctx.moveTo(px - half, py + wy);
        ctx.lineTo(px + half, py + wy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tracked particle's path (under the particles)
  if (opts.track && mem.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = cssVar(ctx.canvas, '--color-measured', '#1d1f23');
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    mem.trail.forEach((q, i) =>
      i === 0 ? ctx.moveTo(X(q.x), Y(q.y)) : ctx.lineTo(X(q.x), Y(q.y)),
    );
    ctx.stroke();
    ctx.restore();
  }

  // Particles, batched by speed bin
  const vrms = Math.sqrt((2 * Math.max(s.T, 1e-6)) / s.mass); // colours span 0 to 2 v_rms
  const paths = Array.from({ length: BINS }, () => new Path2D());
  for (let i = 0; i < n; i++) {
    const x = p[4 * i]!;
    const y = p[4 * i + 1]!;
    const v = Math.hypot(p[4 * i + 2]!, p[4 * i + 3]!);
    const b = Math.min(BINS - 1, Math.floor((v / (2 * vrms)) * BINS));
    const px = X(x);
    const py = Y(y);
    paths[b]!.moveTo(px + r, py);
    paths[b]!.arc(px, py, r, 0, 2 * Math.PI);
  }
  for (let b = 0; b < BINS; b++) {
    ctx.fillStyle = SPEED_PALETTE[b]!;
    ctx.fill(paths[b]!);
  }

  // Velocity arrows: length 3σ at the rms speed
  if (opts.arrows) {
    ctx.save();
    ctx.strokeStyle = cssVar(ctx.canvas, '--color-measured', '#1d1f23');
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1;
    const k = (3 * scale) / vrms;
    const arrows = new Path2D();
    for (let i = 0; i < n; i++) {
      const px = X(p[4 * i]!);
      const py = Y(p[4 * i + 1]!);
      const dx = p[4 * i + 2]! * k;
      const dy = -p[4 * i + 3]! * k;
      const len = Math.hypot(dx, dy);
      if (len < 2) continue;
      const ex = px + dx;
      const ey = py + dy;
      arrows.moveTo(px, py);
      arrows.lineTo(ex, ey);
      const head = Math.min(5, 0.35 * len);
      const ux = dx / len;
      const uy = dy / len;
      arrows.moveTo(ex - head * (ux - 0.5 * uy), ey - head * (uy + 0.5 * ux));
      arrows.lineTo(ex, ey);
      arrows.lineTo(ex - head * (ux + 0.5 * uy), ey - head * (uy - 0.5 * ux));
    }
    ctx.stroke(arrows);
    ctx.restore();
  }

  // Tracked particle on top
  if (opts.track && n > 0) {
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = cssVar(ctx.canvas, '--color-measured', '#1d1f23');
    ctx.beginPath();
    ctx.arc(X(p[0]!), Y(p[1]!), r + 2.5, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}

export interface ParticleCanvasProps extends ParticleViewOptions {
  sim: ConnectedSim | null;
  label: string;
}

export function ParticleCanvas({ sim, label, arrows, track, flashes }: ParticleCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const opts = useRef<ParticleViewOptions>({});
  opts.current = { arrows: !!arrows, track: !!track, flashes: flashes !== false };

  useEffect(() => {
    const el = canvas.current;
    if (!el || !sim) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const mem = createCanvasMemory();
    let snap: Float32Array | null = sim.latest()?.snapshot ?? null;
    let dirty = true;
    let raf = 0;
    let lastEpoch = -1;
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
      if (!f.snapshot) return;
      if (f.epoch !== lastEpoch) {
        // a reset: forget the old run's flashes and path
        lastEpoch = f.epoch;
        mem.flashes = [];
        mem.trail = [];
      }
      snap = f.snapshot;
      absorbSnapshot(mem, decodeParticleSnapshot(snap));
      dirty = true;
    });
    let drawnWith = '';
    const draw = () => {
      const key = JSON.stringify(opts.current);
      if ((dirty || key !== drawnWith) && snap) {
        drawParticles(ctx, snap, el.clientWidth, opts.current, mem);
        dirty = false;
        drawnWith = key;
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
          style={{ background: `linear-gradient(90deg, ${SPEED_PALETTE.join(',')})` }}
        />
        <span>fast</span>
      </div>
    </div>
  );
}
