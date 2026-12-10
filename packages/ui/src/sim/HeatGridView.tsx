/**
 * Heat Grid view (curriculum 5.1, 5.2): the plate as a heat map, with material borders and the
 * cells held hot or cold marked; brushes to paint heaters, coolers, materials and hot spots; a
 * temperature profile along the middle row against the steady state predicted by adding the
 * row's thermal resistances in series; and the heat ledger, per metre of depth.
 *
 * Options (from <Sim view={…}>): profile (show the profile plot, default true), brushes (show
 * the brush toolbar, default true), entropy (offer a map of where entropy is produced and an
 * entropy ledger, curriculum 6.1; default false; 'map' starts on the entropy map).
 */

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  CELL,
  HEAT_MATERIALS,
  PAINT,
  decodeHeatGridSnapshot,
  entropyProductionMap,
  type HeatGridSnapshot,
} from '@thermo/core';
import { sendCommand, simChannel } from '@thermo/runtime';
import { Line, Plot } from '../plot/Plot';
import { formatNumber } from '../format';
import { useLive } from '../hooks';
import type { ViewProps } from './view-props';

/** Inferno-like colour map stops (dark → hot). */
const STOPS: readonly [number, number, number][] = [
  [0, 0, 4],
  [40, 11, 84],
  [101, 21, 110],
  [159, 42, 99],
  [212, 72, 66],
  [245, 125, 21],
  [250, 193, 39],
  [252, 255, 164],
];

export function heatColor(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(x));
  const f = x - i;
  const a = STOPS[i]!;
  const b = STOPS[i + 1]!;
  return [
    Math.round(a[0] + f * (b[0] - a[0])),
    Math.round(a[1] + f * (b[1] - a[1])),
    Math.round(a[2] + f * (b[2] - a[2])),
  ];
}

const GRADIENT = `linear-gradient(to right, ${STOPS.map((c, i) => `rgb(${c.join(',')}) ${(100 * i) / (STOPS.length - 1)}%`).join(', ')})`;

export function formatDuration(t: number): string {
  if (t < 120) return `${formatNumber(t, 3)} s`;
  if (t < 7200) return `${formatNumber(t / 60, 3)} min`;
  if (t < 172_800) return `${formatNumber(t / 3600, 3)} h`;
  return `${formatNumber(t / 86_400, 3)} days`;
}

/** Colour range: the heater, cooler and ambient temperatures, widened to what is on the plate. */
function range(s: HeatGridSnapshot): [number, number] {
  let lo = Math.min(s.Tcold, s.Tamb, s.Thot);
  let hi = Math.max(s.Tcold, s.Tamb, s.Thot);
  for (let c = 0; c < s.T.length; c++) {
    const T = s.T[c]!;
    if (T < lo) lo = T;
    if (T > hi) hi = T;
  }
  if (hi - lo < 1e-6) hi = lo + 1;
  return [lo, hi];
}

/** Colour range of an entropy-production map: zero to its largest value (square-root scale). */
function sigmaRange(sigma: ArrayLike<number>): [number, number] {
  let hi = 0;
  for (let c = 0; c < sigma.length; c++) if (sigma[c]! > hi) hi = sigma[c]!;
  return [0, hi > 0 ? hi : 1];
}

/**
 * Steady profile of a row whose first cell is a heater and last a cooler, with no other fixed
 * cells: the heat through every face is the same, so each face drops ΔT in proportion to its
 * resistance 1/G (G the harmonic mean of the two conductivities).
 */
export function steadyRowProfile(s: HeatGridSnapshot, j: number): number[] | null {
  const { nx } = s;
  const code = (i: number) => s.codes[j * nx + i]!;
  const kind = (i: number) => Math.floor(code(i) / 16);
  if (kind(0) !== CELL.hot || kind(nx - 1) !== CELL.cold) return null;
  for (let i = 1; i < nx - 1; i++) if (kind(i) !== CELL.free) return null;
  const k = (i: number) => HEAT_MATERIALS[code(i) % 16]!.k;
  const r: number[] = [0];
  for (let i = 0; i < nx - 1; i++) r.push(r[i]! + (k(i) + k(i + 1)) / (2 * k(i) * k(i + 1)));
  const total = r[nx - 1]!;
  return r.map((ri) => s.Thot - ((s.Thot - s.Tcold) * ri) / total);
}

type Tool = 'look' | 'hot' | 'cold' | 'material' | 'spot' | 'free';

const TOOLS: { value: Tool; label: string }[] = [
  { value: 'look', label: 'Look' },
  { value: 'hot', label: 'Heater' },
  { value: 'cold', label: 'Cooler' },
  { value: 'spot', label: 'Hot spot' },
  { value: 'material', label: 'Material' },
  { value: 'free', label: 'Eraser' },
];

interface Probe {
  i: number;
  j: number;
}

export function HeatGridView({ sim, id, options = {} }: ViewProps) {
  const ch = simChannel(id);
  const params = useLive(ch.params, {});
  const readout = useLive(ch.readout, null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef<HeatGridSnapshot | null>(null);
  const [view, setView] = useState<HeatGridSnapshot | null>(null);
  const [tool, setTool] = useState<Tool>('look');
  const [material, setMaterial] = useState(HEAT_MATERIALS.findIndex((m) => m.id === 'copper'));
  const [radius, setRadius] = useState(1);
  const [probe, setProbe] = useState<Probe | null>(null);
  const lastCell = useRef('');
  const showProfile = options.profile !== false;
  const showBrushes = options.brushes !== false;
  const offerEntropy = options.entropy === true || options.entropy === 'map';
  const [mapMode, setMapMode] = useState<'T' | 'S'>(options.entropy === 'map' ? 'S' : 'T');
  const mode = useRef(mapMode);
  mode.current = mapMode;

  // Draw every frame that carries a snapshot; publish a copy to React a few times a second.
  useEffect(() => {
    const el = canvas.current;
    if (!el || !sim) return;
    const ctx = el.getContext('2d');
    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    if (!ctx || !octx) return;
    const first = sim.latest()?.snapshot;
    let snap: HeatGridSnapshot | null = first ? decodeHeatGridSnapshot(first) : null;
    let dirty = true;
    let raf = 0;
    let image: ImageData | null = null;
    let drawn = mode.current;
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
      snap = decodeHeatGridSnapshot(f.snapshot);
      latest.current = snap;
      dirty = true;
    });
    const publish = setInterval(() => {
      if (latest.current) setView(latest.current);
    }, 250);
    const draw = () => {
      if (dirty && snap && el.width > 0) {
        const { nx, ny } = snap;
        if (off.width !== nx || off.height !== ny) {
          off.width = nx;
          off.height = ny;
          image = null;
        }
        image ??= octx.createImageData(nx, ny);
        const entropy = mode.current === 'S';
        const field = entropy ? entropyProductionMap(snap) : snap.T;
        const [lo, hi] = entropy ? sigmaRange(field) : range(snap);
        const d = image.data;
        for (let c = 0; c < nx * ny; c++) {
          const col = heatColor(entropy ? Math.sqrt(field[c]! / hi) : (field[c]! - lo) / (hi - lo));
          d[4 * c] = col[0];
          d[4 * c + 1] = col[1];
          d[4 * c + 2] = col[2];
          d[4 * c + 3] = 255;
        }
        octx.putImageData(image, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, 0, 0, el.width, el.height);
        const cw = el.width / nx;
        const chh = el.height / ny;
        // Material borders.
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1, cw / 8);
        ctx.beginPath();
        for (let j = 0; j < ny; j++)
          for (let i = 0; i < nx; i++) {
            const m = snap.codes[j * nx + i]! % 16;
            if (i < nx - 1 && snap.codes[j * nx + i + 1]! % 16 !== m) {
              ctx.moveTo((i + 1) * cw, j * chh);
              ctx.lineTo((i + 1) * cw, (j + 1) * chh);
            }
            if (j < ny - 1 && snap.codes[(j + 1) * nx + i]! % 16 !== m) {
              ctx.moveTo(i * cw, (j + 1) * chh);
              ctx.lineTo((i + 1) * cw, (j + 1) * chh);
            }
          }
        ctx.stroke();
        // Heaters and coolers: a dot in the cell.
        for (let c = 0; c < nx * ny; c++) {
          const kind = Math.floor(snap.codes[c]! / 16);
          if (kind === CELL.free) continue;
          ctx.fillStyle = kind === CELL.hot ? '#ffffff' : '#5ec8ff';
          const i = c % nx;
          const j = Math.floor(c / nx);
          const r = Math.max(1.5, Math.min(cw, chh) * 0.22);
          ctx.beginPath();
          ctx.arc((i + 0.5) * cw, (j + 0.5) * chh, r, 0, 2 * Math.PI);
          ctx.fill();
        }
        dirty = false;
      }
      if (drawn !== mode.current) {
        drawn = mode.current;
        dirty = true;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(publish);
      ro.disconnect();
      unsubscribe();
    };
  }, [sim]);

  const cellAt = (e: ReactPointerEvent<HTMLCanvasElement>): Probe | null => {
    const s = latest.current;
    const el = canvas.current;
    if (!s || !el) return null;
    const rect = el.getBoundingClientRect();
    const i = Math.floor(((e.clientX - rect.left) / rect.width) * s.nx);
    const j = Math.floor(((e.clientY - rect.top) / rect.height) * s.ny);
    if (i < 0 || j < 0 || i >= s.nx || j >= s.ny) return null;
    return { i, j };
  };

  const paint = (cell: Probe) => {
    if (tool === 'look') return;
    const key = `${cell.i},${cell.j},${tool},${material},${radius}`;
    if (key === lastCell.current) return;
    lastCell.current = key;
    const toolCode = {
      hot: PAINT.hot,
      cold: PAINT.cold,
      material: PAINT.material,
      spot: PAINT.temperature,
      free: PAINT.free,
    }[tool];
    const value = tool === 'material' ? material : tool === 'spot' ? (params.Thot ?? 373.15) : 0;
    sendCommand(id, {
      type: 'action',
      name: 'paint',
      args: [cell.i, cell.j, radius, toolCode, value],
    });
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const cell = cellAt(e);
    if (!cell) return;
    setProbe(cell);
    if (tool !== 'look') {
      e.currentTarget.setPointerCapture(e.pointerId);
      lastCell.current = '';
      paint(cell);
    }
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const cell = cellAt(e);
    if (!cell) return;
    if (tool === 'look' || e.pointerType === 'mouse') setProbe(cell);
    if (tool !== 'look' && e.buttons & 1) paint(cell);
  };

  const s = view;
  const obs = readout?.obs;
  const [lo, hi] = s ? range(s) : [0, 1];
  const showS = offerEntropy && mapMode === 'S';
  const sigmaHi = showS && s ? sigmaRange(entropyProductionMap(s))[1] : 1;
  const mid = s ? Math.floor(s.ny / 2) : 0;
  const xsCm = s ? Array.from({ length: s.nx }, (_, i) => (i + 0.5) * s.h * 100) : [];
  const rowT = s ? Array.from({ length: s.nx }, (_, i) => s.T[mid * s.nx + i]!) : [];
  const steady = s ? steadyRowProfile(s, mid) : null;
  const flowHot = obs?.flowHot ?? 0;
  const flowCold = obs?.flowCold ?? 0;
  const flowBnd = obs?.flowBnd ?? 0;
  const hasHot = s ? s.codes.some((c) => Math.floor(c / 16) === CELL.hot) : false;
  const hasCold = s ? s.codes.some((c) => Math.floor(c / 16) === CELL.cold) : false;
  const isSteady =
    hasHot &&
    Math.abs(flowHot) > 0 &&
    Math.abs(flowHot - flowCold - flowBnd) < 0.01 * Math.abs(flowHot);
  const dT = (params.Thot ?? 0) - (params.Tcold ?? 0);
  const probeText = (() => {
    if (!s || !probe) return null;
    const c = probe.j * s.nx + probe.i;
    const kind = Math.floor(s.codes[c]! / 16);
    const mat = HEAT_MATERIALS[s.codes[c]! % 16]!;
    return (
      `At x = ${formatNumber((probe.i + 0.5) * s.h * 100, 3)} cm, y = ` +
      `${formatNumber((probe.j + 0.5) * s.h * 100, 3)} cm: ${formatNumber(s.T[c]!, 4)} K, ` +
      `${mat.name.toLowerCase()}${kind === CELL.hot ? ' (heater)' : kind === CELL.cold ? ' (cooler)' : ''}.`
    );
  })();
  const label =
    showS && s
      ? `Map of where entropy is produced on a ${s.nx} by ${s.ny} cell plate, from none (dark) to ${formatNumber(sigmaHi, 3)} W/(K·m³) (bright), on a square-root scale.`
      : s
        ? `Heat map of a ${s.nx} by ${s.ny} cell plate, ${formatNumber(s.nx * s.h * 100, 3)} cm wide, ` +
          `from ${formatNumber(lo, 4)} K (dark) to ${formatNumber(hi, 4)} K (bright).`
        : 'Heat map of the plate.';

  return (
    <div className="heat-grid">
      {showBrushes && (
        <div className="heat-grid__tools" role="group" aria-label="Brush">
          <div className="heat-grid__toolset" role="radiogroup" aria-label="Brush tool">
            {TOOLS.map((t) => (
              <label key={t.value} className={tool === t.value ? 'is-active' : ''}>
                <input
                  type="radio"
                  name={`${id}-tool`}
                  value={t.value}
                  checked={tool === t.value}
                  onChange={() => setTool(t.value)}
                />
                {t.label}
              </label>
            ))}
          </div>
          {tool === 'material' && (
            <label>
              Material{' '}
              <select
                value={material}
                onChange={(e) => setMaterial(Number(e.target.value))}
                data-testid="heat-material"
              >
                {HEAT_MATERIALS.map((m, i) => (
                  <option key={m.id} value={i}>
                    {m.name} (k = {m.k} W/(m·K))
                  </option>
                ))}
              </select>
            </label>
          )}
          {tool !== 'look' && (
            <label>
              Size{' '}
              <select value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                <option value={0}>1 cell</option>
                <option value={1}>small</option>
                <option value={2}>medium</option>
                <option value={4}>large</option>
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => sendCommand(id, { type: 'action', name: 'equalize' })}
          >
            Back to T₀
          </button>
        </div>
      )}
      <div className="heat-grid__map">
        <canvas
          ref={canvas}
          role="img"
          aria-label={label}
          data-testid="heat-canvas"
          className={tool === 'look' ? '' : 'is-painting'}
          style={s ? { aspectRatio: `${s.nx} / ${s.ny}` } : undefined}
          onPointerDown={onDown}
          onPointerMove={onMove}
        />
        {offerEntropy && (
          <div className="choice-row" role="radiogroup" aria-label="Map shows">
            <label>
              <input
                type="radio"
                name={`${id}-map`}
                checked={mapMode === 'T'}
                onChange={() => setMapMode('T')}
              />{' '}
              Temperature
            </label>
            <label>
              <input
                type="radio"
                name={`${id}-map`}
                checked={mapMode === 'S'}
                onChange={() => setMapMode('S')}
                data-testid="heat-map-entropy"
              />{' '}
              Entropy production
            </label>
          </div>
        )}
        <div className="heat-grid__scale" aria-hidden="true">
          <span>{showS ? '0' : `${formatNumber(lo, 4)} K`}</span>
          <span className="heat-grid__bar" style={{ background: GRADIENT }} />
          <span>{showS ? `${formatNumber(sigmaHi, 3)} W/(K·m³)` : `${formatNumber(hi, 4)} K`}</span>
        </div>
        <p className="instrument-note heat-grid__legend">
          White dots: heaters at {formatNumber(params.Thot ?? 0, 4)} K. Blue dots: coolers at{' '}
          {formatNumber(params.Tcold ?? 0, 4)} K. Thin lines: borders between materials.
          {tool === 'look'
            ? ' Point at the plate to read a temperature.'
            : ' Drag on the plate to paint.'}
        </p>
        <p className="instrument-note" role="status" data-testid="heat-probe">
          {probeText ?? ' '}
        </p>
      </div>
      <div className="instruments">
        {obs && (
          <p className="instrument-note" data-testid="heat-ledger">
            After {formatDuration(obs.t ?? 0)}: mean temperature {formatNumber(obs.Tmean ?? 0, 4)}{' '}
            K. Per metre of depth, heaters deliver {formatNumber(flowHot, 3)} W, coolers take{' '}
            {formatNumber(flowCold, 3)} W, edges lose {formatNumber(flowBnd, 3)} W.
            {hasHot && hasCold && Math.abs(flowHot) > 1e-12 && (
              <>
                {' '}
                Effective resistance ΔT/Q̇ = {formatNumber(dT / flowHot, 3)} K·m/W
                {isSteady ? ' (steady).' : ' (still settling).'}
              </>
            )}{' '}
            Energy check: {formatNumber(obs.balance ?? 0, 2)} J/m.
            {(obs.substeps ?? 1) > 1 && (
              <> A fast conductor is on the plate: {Math.round(obs.substeps!)} substeps per step.</>
            )}
          </p>
        )}
        {offerEntropy && obs && (
          <p className="instrument-note" data-testid="heat-entropy">
            Entropy, per metre of depth: produced inside the plate{' '}
            <strong>{formatNumber(obs.Sgen ?? 0, 3)} W/K</strong>, carried out to the coolers and
            surroundings (less what heaters bring in) {formatNumber(obs.Sexport ?? 0, 3)} W/K. Since
            the start: {formatNumber(obs.SgenTotal ?? 0, 3)} J/K produced,{' '}
            {formatNumber(obs.SexpTotal ?? 0, 3)} J/K exported.
            {isSteady && ' Steady: everything made inside is carried out, at a constant rate.'}
          </p>
        )}
        {showProfile && s && (
          <Plot
            title="Temperature along the middle row (solid) and the steady state predicted by adding resistances in series (dashed)"
            x={{ domain: [0, s.nx * s.h * 100], label: 'x (cm)' }}
            y={{ domain: [lo, hi], label: 'T (K)', format: (v) => formatNumber(v, 4) }}
            height={200}
          >
            {steady && <Line xs={xsCm} ys={steady} className="theory" />}
            <Line xs={xsCm} ys={rowT} />
          </Plot>
        )}
      </div>
    </div>
  );
}
