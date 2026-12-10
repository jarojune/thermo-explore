/**
 * Monte Carlo view (curriculum 3.4, 3.5): the lattice of spins, one square each (up dark, down
 * light), a magnetization gauge with the exact answer marked (Yang's spontaneous magnetization
 * for the Ising model, tanh for the paramagnet), the energy per spin against Onsager's exact
 * result, and the heat capacity and susceptibility measured from fluctuations.
 *
 * Options (from <Sim view={…}>): exact (compare with exact results, default true),
 * fluctuations (show C and χ from the running averages, default true).
 */

import { useEffect, useRef } from 'react';
import { MC_MODELS, decodeMonteCarloSnapshot, statMech } from '@thermo/core';
import { simChannel, type ConnectedSim } from '@thermo/runtime';
import { Gauge } from '../viz/Gauges';
import { formatNumber } from '../format';
import { useLive } from '../hooks';
import type { ViewProps } from './view-props';

function cssVar(el: HTMLElement, name: string, fallback: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)] : [0, 0, 0];
}

function SpinCanvas({ sim, label }: { sim: ConnectedSim | null; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !sim) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    if (!octx) return;
    let snap: Float32Array | null = sim.latest()?.snapshot ?? null;
    let dirty = true;
    let raf = 0;
    let image: ImageData | null = null;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      el.width = Math.round(el.clientWidth * dpr);
      el.height = Math.round(el.clientHeight * dpr);
      dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const unsubscribe = sim.onFrame((f) => {
      if (!f.snapshot) return;
      snap = f.snapshot;
      dirty = true;
    });
    const draw = () => {
      if (dirty && snap) {
        const s = decodeMonteCarloSnapshot(snap);
        const L = s.L;
        if (off.width !== L) {
          off.width = L;
          off.height = L;
          image = null;
        }
        image ??= octx.createImageData(L, L);
        const up = hexToRgb(cssVar(el, '--spin-up', '#26408b'));
        const down = hexToRgb(cssVar(el, '--spin-down', '#f2e3c6'));
        const d = image.data;
        for (let i = 0; i < L * L; i++) {
          const c = s.spins[i]! > 0 ? up : down;
          d[4 * i] = c[0];
          d[4 * i + 1] = c[1];
          d[4 * i + 2] = c[2];
          d[4 * i + 3] = 255;
        }
        octx.putImageData(image, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, 0, 0, el.width, el.height);
        dirty = false;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      unsubscribe();
    };
  }, [sim]);
  return (
    <div className="spin-canvas">
      <canvas ref={canvas} role="img" aria-label={label} data-testid="spin-canvas" />
      <div className="speed-legend" aria-hidden="true">
        <span className="legend__swatch spin-swatch--up" /> up (+1)
        <span className="legend__swatch spin-swatch--down" /> down (−1)
      </div>
    </div>
  );
}

export function MonteCarloView({ sim, id, options = {} }: ViewProps) {
  const ch = simChannel(id);
  const params = useLive(ch.params, {});
  const readout = useLive(ch.readout, null);
  const obs = readout?.obs;
  const avg = readout?.averages ?? {};
  const ising = (params.model ?? MC_MODELS.ising) === MC_MODELS.ising;
  const kT = params.kT ?? 2;
  const h = params.h ?? 0;
  const L = Math.round(params.L ?? 64);
  const N = L * L;
  const showExact = options.exact !== false;

  // Exact answers for the infinite lattice (Ising, zero field) or for independent spins.
  const exactM = ising
    ? h === 0
      ? statMech.isingSpontaneousMagnetization(kT)
      : null
    : statMech.paramagnet(h / kT).magnetization;
  const exactE = ising
    ? h === 0
      ? statMech.isingEnergyPerSpin(kT)
      : null
    : -h * statMech.paramagnet(h / kT).magnetization;

  const m = obs?.m;
  const absM = avg.absM;
  const mAvg = avg.m;
  const e = avg.e;
  const C =
    avg.e2 && avg.e ? (N * Math.max(0, avg.e2.mean - avg.e.mean ** 2)) / (kT * kT) : undefined;
  const chi =
    avg.m2 && avg.absM ? (N * Math.max(0, avg.m2.mean - avg.absM.mean ** 2)) / kT : undefined;

  const upPct = m === undefined ? null : Math.round(50 * (1 + m));
  const label =
    `${L} × ${L} ${ising ? 'coupled' : 'independent'} spins at k_BT = ${formatNumber(kT, 3)}` +
    `${ising ? ' J' : ''}${h !== 0 ? `, field h = ${formatNumber(h, 3)}` : ', no field'}` +
    (upPct === null ? '.' : `: ${upPct}% point up.`);

  const marks =
    showExact && exactM !== null
      ? ising && h === 0
        ? exactM > 0
          ? [
              { value: exactM, label: '+m₀', className: 'mark-ideal' },
              { value: -exactM, label: '−m₀', className: 'mark-ideal' },
            ]
          : [{ value: 0, label: 'exact: 0', className: 'mark-ideal' }]
        : [{ value: exactM, label: 'tanh', className: 'mark-ideal' }]
      : [];

  return (
    <div className="monte-carlo">
      <SpinCanvas sim={sim} label={label} />
      <div className="instruments">
        <Gauge
          label="Magnetization per spin, m = M/N"
          className="magnetometer"
          value={m ?? null}
          min={-1}
          max={1}
          marks={marks}
          readout={m === undefined ? '—' : formatNumber(m, 3)}
        />
        <p className="instrument-note" data-testid="mc-readout">
          {absM && mAvg && e ? (
            <>
              Averages so far: ⟨m⟩ = {formatNumber(mAvg.mean, 3)}, ⟨|m|⟩ ={' '}
              {formatNumber(absM.mean, 3)}
              {Number.isFinite(absM.stderr) ? ` ± ${formatNumber(absM.stderr, 2)}` : ''}, energy per
              spin ⟨E⟩/N = {formatNumber(e.mean, 4)}
              {ising ? ' J' : ''}.
              {showExact && exactM !== null && (
                <>
                  {' '}
                  Exact{ising ? ' (infinite lattice, Onsager and Yang)' : ' (tanh)'}:{' '}
                  {ising ? '|m|' : 'm'} = {formatNumber(exactM, 3)}
                  {exactE !== null ? `, E/N = ${formatNumber(exactE, 4)}` : ''}.
                </>
              )}
              {ising && h === 0 && showExact && (
                <>
                  {' '}
                  T is {kT < statMech.ISING_TC ? 'below' : 'above'} T_c ={' '}
                  {formatNumber(statMech.ISING_TC, 4)} J/k_B.
                </>
              )}
            </>
          ) : (
            'measuring…'
          )}
        </p>
        {options.fluctuations !== false && C !== undefined && chi !== undefined && (
          <p className="instrument-note" data-testid="mc-fluctuations">
            From the fluctuations: heat capacity C/Nk_B = N(⟨e²⟩ − ⟨e⟩²)/(k_BT)² ={' '}
            {formatNumber(C, 3)}, susceptibility χ = N(⟨m²⟩ − ⟨|m|⟩²)/k_BT = {formatNumber(chi, 3)}.
          </p>
        )}
        {obs && (
          <p className="instrument-note muted">
            Sweeps: {Math.round(obs.t)}. Flips accepted in the last sweep:{' '}
            {Math.round(100 * obs.acceptRate)}%.
          </p>
        )}
      </div>
    </div>
  );
}
