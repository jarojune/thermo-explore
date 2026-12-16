/**
 * Piston Lab view (curriculum 2.1–2.6): the cylinder with its piston and partition, particles
 * coloured by energy (or by gas, when there are two), a thermometer (one per chamber while a
 * partition stands), a manometer on the piston, and the energy ledger.
 *
 * Options (from <Sim view={…}>): ledger (show the energy ledger, default true), chambers
 * (always show left and right temperatures).
 */

import { useEffect, useRef } from 'react';
import {
  ARGON,
  DIM,
  PARTITION,
  PISTON_WALLS,
  decodePistonSnapshot,
  fromSI,
  reducedUnits,
  type PistonSnapshot,
} from '@thermo/core';
import { simChannel, type ConnectedSim } from '@thermo/runtime';
import { SPEED_PALETTE, wallTint } from '../viz/ParticleCanvas';
import { Gauge } from '../viz/Gauges';
import { EnergyLedger } from '../viz/EnergyLedger';
import { autoUnit, formatMeasurement, formatQuantity } from '../format';
import { useLive } from '../hooks';
import type { ViewProps } from './view-props';

const U = reducedUnits(ARGON);
const SPECIES = ['#2e6fdb', '#d1495b'];
const DEMON = '#7048e8';

function cssVar(el: HTMLElement, name: string, fallback: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

export function drawPiston(
  ctx: CanvasRenderingContext2D,
  s: PistonSnapshot,
  width: number,
  opts: { Tref: number; bySpecies: boolean; fg: string; wall: string; muted: string },
): void {
  const k = width / s.width;
  const height = s.Hmax * k;
  const Y = (y: number) => height - y * k;
  ctx.clearRect(0, 0, width, height);
  // Space above the piston.
  ctx.fillStyle = opts.muted;
  ctx.globalAlpha = 0.12;
  ctx.fillRect(0, 0, width, Y(s.Y));
  ctx.globalAlpha = 1;
  // Particles.
  const r = Math.max(1.5, 0.5 * k);
  const uRef = Math.sqrt(2 * opts.Tref);
  const p = s.particles;
  for (let i = 0; i < s.n; i++) {
    const x = p[5 * i]!;
    const y = p[5 * i + 1]!;
    const u = Math.hypot(p[5 * i + 2]!, p[5 * i + 3]!);
    ctx.fillStyle = opts.bySpecies
      ? SPECIES[p[5 * i + 4]!]!
      : SPEED_PALETTE[Math.min(SPEED_PALETTE.length - 1, Math.floor((u / (2 * uRef)) * 8))]!;
    ctx.beginPath();
    ctx.arc(x * k, Y(y), r, 0, 2 * Math.PI);
    ctx.fill();
  }
  // Walls: left, right, bottom.
  ctx.lineWidth = 4;
  ctx.strokeStyle = s.walls === PISTON_WALLS.thermal ? wallTint(s.Tw) : opts.wall;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(2, height - 2);
  ctx.lineTo(width - 2, height - 2);
  ctx.lineTo(width - 2, 0);
  ctx.stroke();
  // Partition.
  if (s.partition !== PARTITION.none) {
    const demon = s.partition === PARTITION.demon;
    ctx.lineWidth = 3;
    ctx.strokeStyle =
      s.partition === PARTITION.diathermal ? wallTint(s.Tp) : demon ? DEMON : opts.wall;
    ctx.setLineDash(s.partition === PARTITION.diathermal ? [6, 4] : demon ? [2, 5] : []);
    ctx.beginPath();
    ctx.moveTo(width / 2, Y(s.Y));
    ctx.lineTo(width / 2, height);
    ctx.stroke();
    ctx.setLineDash([]);
    if (demon) {
      // The demon: a small figure perched on the door, under the piston.
      const cx = width / 2;
      const cy = Y(s.Y) + 18;
      ctx.fillStyle = DEMON;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, 2 * Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 4);
      ctx.lineTo(cx - 5, cy - 14);
      ctx.lineTo(cx - 2, cy - 7);
      ctx.moveTo(cx + 7, cy - 4);
      ctx.lineTo(cx + 5, cy - 14);
      ctx.lineTo(cx + 2, cy - 7);
      ctx.fill();
    }
  }
  // Piston: a thick plate with a rod, and an arrow while it moves.
  ctx.fillStyle = opts.fg;
  ctx.fillRect(0, Y(s.Y) - 7, width, 7);
  ctx.fillRect(width / 2 - 4, 0, 8, Math.max(0, Y(s.Y) - 7));
  if (Math.abs(s.target - s.Y) > 1e-6) {
    const down = s.target < s.Y;
    const x = width * 0.8;
    const y0 = Y(s.Y) - 14;
    ctx.fillStyle = opts.fg;
    ctx.beginPath();
    ctx.moveTo(x - 8, down ? y0 - 10 : y0);
    ctx.lineTo(x + 8, down ? y0 - 10 : y0);
    ctx.lineTo(x, down ? y0 : y0 - 10);
    ctx.closePath();
    ctx.fill();
  }
}

function PistonCanvas({
  sim,
  label,
  Tref,
  bySpecies,
}: {
  sim: ConnectedSim | null;
  label: string;
  Tref: number;
  bySpecies: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const opts = useRef({ Tref, bySpecies });
  opts.current = { Tref, bySpecies };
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
      el.width = Math.round(el.clientWidth * dpr);
      el.height = Math.round(el.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const off = sim.onFrame((f) => {
      if (!f.snapshot) return;
      snap = f.snapshot;
      dirty = true;
    });
    const draw = () => {
      if (dirty && snap) {
        drawPiston(ctx, decodePistonSnapshot(snap), el.clientWidth, {
          ...opts.current,
          fg: cssVar(el, '--fg', '#1d1f23'),
          wall: cssVar(el, '--wall-color', '#8a9099'),
          muted: cssVar(el, '--muted', '#5c626b'),
        });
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
    <div className="piston-canvas">
      <canvas ref={canvas} role="img" aria-label={label} data-testid="piston-canvas" />
      {bySpecies ? (
        <div className="speed-legend" aria-hidden="true">
          <span className="legend__swatch" style={{ background: SPECIES[0] }} /> gas A
          <span className="legend__swatch" style={{ background: SPECIES[1] }} /> gas B
        </div>
      ) : (
        <div className="speed-legend" aria-hidden="true">
          <span>low energy</span>
          <span
            className="speed-legend__bar"
            style={{ background: `linear-gradient(90deg, ${SPEED_PALETTE.join(',')})` }}
          />
          <span>high</span>
        </div>
      )}
    </div>
  );
}

/**
 * How far the first-law residual ΔE − (Q + W) may stray, as a fraction of the gas's energy E,
 * after `steps` physics steps, from the error figures in @simengr/piston-lab's model card
 * (MODEL.md, "Ledgers", and the manifest's first-law ledger note):
 *
 * - Runs of thousands of steps stay within the manifest's bound, 2 × 10⁻³ of E.
 * - Over longer runs the error wanders like a random walk, growing as √steps. The card's long
 *   claims allow 10⁻² of E at 500 000 steps (the largest of 200 seeds there was 4.5 × 10⁻³).
 *
 * So the allowance is the bound, rising as √(steps / 500 000) × 10⁻² once that is larger.
 */
export function pistonLedgerTolerance(steps: number): number {
  return Math.max(2e-3, 1e-2 * Math.sqrt(Math.max(0, steps) / 500_000));
}

const PARTITION_TEXT: Record<number, string> = {
  [PARTITION.none]: '',
  [PARTITION.adiabatic]: ' An insulating partition divides it.',
  [PARTITION.diathermal]: ' A conducting partition divides it.',
  [PARTITION.demon]:
    ' A partition with a door kept by Maxwell’s demon divides it: fast particles may pass to the right, slow ones to the left.',
};

export function PistonLabView({ sim, id, options = {} }: ViewProps) {
  const ch = simChannel(id);
  const params = useLive(ch.params, {});
  const readout = useLive(ch.readout, null);
  const obs = readout?.obs;
  const T = readout?.averages.T;
  const P = readout?.averages.P2;
  const partition = obs?.partition ?? params.partition ?? 0;
  const twoChambers = options.chambers === true || partition !== PARTITION.none;
  const species = params.species === 1;
  const Tref = U.fromSI(params.T ?? 300, DIM.temperature);
  const N = params.N ?? 0;
  const A = obs?.A;
  const ideal = T && A ? (N * 1.380_649e-23 * T.mean) / A : null;
  const pUnit = autoUnit(ideal ?? P?.mean ?? 1e-3, 'P2');
  const p = (x: number) => fromSI(x, pUnit);

  const label =
    `A cylinder of ${N} particles${species ? ' (two gases)' : ''} under a piston` +
    (obs ? `, ${formatNumber2(fromSI(obs.Y, 'nm'))} nm high` : '') +
    `, at about ${obs ? Math.round(obs.T) : Math.round(params.T ?? 0)} K.` +
    (PARTITION_TEXT[partition] ?? '') +
    (params.walls === PISTON_WALLS.thermal ? ' The walls are held at a fixed temperature.' : '');

  const tMarks = [];
  if (params.T) tMarks.push({ value: params.T, label: 'start', className: 'mark-set' });
  if (params.walls === PISTON_WALLS.thermal && params.Tw)
    tMarks.push({ value: params.Tw, label: 'walls', className: 'mark-corrected' });

  return (
    <div className="piston-lab">
      <PistonCanvas sim={sim} label={label} Tref={Tref} bySpecies={species} />
      <div className="instruments">
        {twoChambers && obs ? (
          <div className="chambers" data-testid="chamber-temperatures">
            <Gauge
              label="Left chamber"
              className="thermometer"
              value={obs.TL}
              min={0}
              max={1300}
              marks={tMarks}
              readout={Number.isFinite(obs.TL) ? `${Math.round(obs.TL)} K` : '—'}
            />
            <Gauge
              label="Right chamber"
              className="thermometer"
              value={obs.TR}
              min={0}
              max={1300}
              marks={params.T2 ? [{ value: params.T2, label: 'start', className: 'mark-set' }] : []}
              readout={Number.isFinite(obs.TR) ? `${Math.round(obs.TR)} K` : '—'}
            />
            {Number.isFinite(obs.Tp) && (
              <p className="instrument-note">Partition: {Math.round(obs.Tp)} K</p>
            )}
          </div>
        ) : (
          <Gauge
            label="Thermometer"
            className="thermometer"
            value={obs ? obs.T : null}
            min={0}
            max={1300}
            marks={tMarks}
            readout={obs ? `${Math.round(obs.T)} K` : '—'}
          />
        )}
        <Gauge
          label="Manometer (pressure on the piston)"
          className="manometer"
          value={P ? p(P.mean) : null}
          error={P && Number.isFinite(P.stderr) ? p(P.mean + P.stderr) - p(P.mean) : undefined}
          min={0}
          max={ideal ? p(ideal) * 2 : 1}
          marks={ideal ? [{ value: p(ideal), label: 'NkT/A', className: 'mark-ideal' }] : []}
          readout={
            P
              ? Number.isFinite(P.stderr)
                ? formatMeasurement(P.mean, P.stderr, 'P2', pUnit)
                : formatQuantity(P.mean, 'P2', pUnit)
              : 'measuring…'
          }
        />
        {partition === PARTITION.demon && obs && <DemonLedger obs={obs} Td={params.Td ?? 300} />}
        {options.ledger !== false && obs && (
          <EnergyLedger
            Q={obs.Q + 0}
            W={obs.W}
            dU={obs.dE}
            reference={obs.E}
            tolerance={pistonLedgerTolerance(readout?.steps ?? 0) * Math.abs(obs.E)}
            dULabel="ΔE"
            title="Energy ledger (since the start)"
          />
        )}
      </div>
    </div>
  );
}

/** What the demon has sorted, and what remembering it costs (curriculum 6.3). */
function DemonLedger({ obs, Td }: { obs: Record<string, number>; Td: number }) {
  const KB = 1.380_649e-23;
  const dS = (obs.dSgas ?? 0) / KB;
  const Sd = (obs.Sdemon ?? 0) / KB;
  const total = dS + Sd;
  return (
    <div className="demon-ledger" data-testid="demon-ledger">
      <h4>The demon&apos;s ledger</h4>
      <dl>
        <dt>Particles looked at (bits recorded)</dt>
        <dd>{Math.round(obs.bits ?? 0)}</dd>
        <dt>Let through the door</dt>
        <dd>{Math.round(obs.passes ?? 0)}</dd>
        <dt>Gas entropy change ΔS/k</dt>
        <dd className={dS < 0 ? 'is-negative' : ''}>{formatSigned(dS)}</dd>
        <dt>Cost of erasing the records, bits × ln 2</dt>
        <dd>{formatSigned(Sd)}</dd>
        <dt>Total (k)</dt>
        <dd className={total < 0 ? 'is-negative' : ''}>{formatSigned(total)}</dd>
      </dl>
      <p className="instrument-note">
        The demon calls a particle fast when its kinetic energy exceeds k·{Math.round(Td)} K. The
        door does no work, yet the gas sorts itself: its entropy falls. The memory the demon fills
        must be wiped before it can go on, and wiping each bit costs at least k ln 2.
      </p>
    </div>
  );
}

function formatSigned(x: number): string {
  if (!Number.isFinite(x)) return '—';
  const v = Math.abs(x) >= 100 ? Math.round(x).toString() : x.toFixed(1);
  return x > 0 ? `+${v}` : v.replace('-', '−');
}

function formatNumber2(x: number): string {
  return x.toFixed(1);
}
