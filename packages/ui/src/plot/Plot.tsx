/**
 * SVG plot frame with axes; children draw with the scales from context. Static teaching
 * diagrams and slow-updating live plots use this; fast streaming plots can move to a canvas
 * renderer later without changing callers (docs/roadmap.md: uPlot deferred).
 */

import { createContext, type ReactNode, useContext, useId } from 'react';
import { type Scale, linearScale, logScale } from './scale';
import { formatNumber } from '../format';

export interface AxisSpec {
  domain: readonly [number, number];
  label: string;
  log?: boolean;
  /** Format tick values (default: formatNumber with 3 significant figures). */
  format?: (v: number) => string;
  ticks?: number;
}

interface PlotContext {
  x: Scale;
  y: Scale;
  width: number;
  height: number;
  clipId: string;
}

const Ctx = createContext<PlotContext | null>(null);

export function usePlot(): PlotContext {
  const c = useContext(Ctx);
  if (!c) throw new Error('Plot primitives must be inside <Plot>');
  return c;
}

export interface PlotProps {
  x: AxisSpec;
  y: AxisSpec;
  /** Accessible description of what the plot shows. */
  title: string;
  width?: number;
  height?: number;
  children?: ReactNode;
  caption?: ReactNode;
  className?: string;
}

const M = { top: 12, right: 16, bottom: 44, left: 64 };

/**
 * Round a pixel coordinate. Server and browser can disagree in the last bits of Math.pow or
 * Math.log, and an unrounded coordinate then breaks hydration.
 */
export const px = (v: number) => Math.round(v * 100) / 100;

export function Plot({
  x,
  y,
  title,
  width = 560,
  height = 320,
  children,
  caption,
  className,
}: PlotProps) {
  const clipId = useId().replace(/:/g, '');
  const iw = width - M.left - M.right;
  const ih = height - M.top - M.bottom;
  const sx = (x.log ? logScale : linearScale)(x.domain, [0, iw]);
  const sy = (y.log ? logScale : linearScale)(y.domain, [ih, 0]);
  const fx = x.format ?? ((v: number) => formatNumber(v, 3));
  const fy = y.format ?? ((v: number) => formatNumber(v, 3));
  return (
    <figure className={['plot', className].filter(Boolean).join(' ')}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={iw} height={ih} />
          </clipPath>
        </defs>
        <g transform={`translate(${M.left},${M.top})`}>
          <g className="plot-grid" aria-hidden="true">
            {sy.ticks(y.ticks).map((t) => (
              <line key={`gy${t}`} x1={0} x2={iw} y1={px(sy(t))} y2={px(sy(t))} />
            ))}
          </g>
          <g className="plot-axis" aria-hidden="true">
            <line x1={0} x2={iw} y1={ih} y2={ih} />
            <line x1={0} x2={0} y1={0} y2={ih} />
            {sx.ticks(x.ticks).map((t) => (
              <g key={`x${t}`} transform={`translate(${px(sx(t))},${ih})`}>
                <line y2={5} />
                <text y={18} textAnchor="middle">
                  {fx(t)}
                </text>
              </g>
            ))}
            {sy.ticks(y.ticks).map((t) => (
              <g key={`y${t}`} transform={`translate(0,${px(sy(t))})`}>
                <line x2={-5} />
                <text x={-8} dy="0.32em" textAnchor="end">
                  {fy(t)}
                </text>
              </g>
            ))}
            <text className="plot-label" x={iw / 2} y={ih + 38} textAnchor="middle">
              {x.label}
            </text>
            <text
              className="plot-label"
              transform={`translate(${-M.left + 14},${ih / 2}) rotate(-90)`}
              textAnchor="middle"
            >
              {y.label}
            </text>
          </g>
          <Ctx.Provider value={{ x: sx, y: sy, width: iw, height: ih, clipId }}>
            <g clipPath={`url(#${clipId})`}>{children}</g>
          </Ctx.Provider>
        </g>
      </svg>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export interface LineProps {
  xs: ArrayLike<number>;
  ys: ArrayLike<number>;
  className?: string;
  label?: string;
}

/** Polyline; non-finite points break the line. */
export function Line({ xs, ys, className }: LineProps) {
  const { x, y } = usePlot();
  let d = '';
  let pen = false;
  for (let i = 0; i < xs.length; i++) {
    const a = xs[i]!;
    const b = ys[i]!;
    if (!Number.isFinite(a) || !Number.isFinite(b) || (x.log && a <= 0) || (y.log && b <= 0)) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${x(a).toFixed(2)},${y(b).toFixed(2)}`;
    pen = true;
  }
  return <path className={['plot-line', className].filter(Boolean).join(' ')} d={d} />;
}

/** Shaded band between lo and hi. */
export function Band({
  xs,
  lo,
  hi,
  className,
}: {
  xs: ArrayLike<number>;
  lo: ArrayLike<number>;
  hi: ArrayLike<number>;
  className?: string;
}) {
  const { x, y } = usePlot();
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i < xs.length; i++) {
    if (![xs[i], lo[i], hi[i]].every((v) => Number.isFinite(v))) continue;
    top.push(`${x(xs[i]!).toFixed(2)},${y(hi[i]!).toFixed(2)}`);
    bottom.push(`${x(xs[i]!).toFixed(2)},${y(lo[i]!).toFixed(2)}`);
  }
  if (top.length < 2) return null;
  const d = `M${top.join('L')}L${bottom.reverse().join('L')}Z`;
  return <path className={['plot-band', className].filter(Boolean).join(' ')} d={d} />;
}

export interface Point {
  x: number;
  y: number;
  yErr?: number;
  label?: string;
}

/** Markers with optional vertical error bars. */
export function Points({
  data,
  className,
  r = 4,
}: {
  data: readonly Point[];
  className?: string;
  r?: number;
}) {
  const { x, y } = usePlot();
  return (
    <g className={['plot-points', className].filter(Boolean).join(' ')}>
      {data.map((p, i) => (
        <g key={i}>
          {p.yErr !== undefined && Number.isFinite(p.yErr) && (
            <line
              className="plot-errorbar"
              x1={px(x(p.x))}
              x2={px(x(p.x))}
              y1={px(y(p.y - p.yErr))}
              y2={px(y(p.y + p.yErr))}
            />
          )}
          <circle cx={px(x(p.x))} cy={px(y(p.y))} r={r}>
            {p.label && <title>{p.label}</title>}
          </circle>
        </g>
      ))}
    </g>
  );
}

/** Horizontal reference line with a label above (or below) one end. */
export function HLine({
  y: v,
  label,
  className,
  labelPosition = 'above-end',
}: {
  y: number;
  label?: string;
  className?: string;
  labelPosition?: 'above-end' | 'below-start';
}) {
  const { y, width } = usePlot();
  if (!Number.isFinite(v)) return null;
  const py = px(y(v));
  const above = labelPosition === 'above-end';
  return (
    <g className={['plot-ref', className].filter(Boolean).join(' ')}>
      <line x1={0} x2={width} y1={py} y2={py} />
      {label && (
        <text
          x={above ? width - 4 : 4}
          y={above ? py - 5 : py + 13}
          textAnchor={above ? 'end' : 'start'}
        >
          {label}
        </text>
      )}
    </g>
  );
}

/** Function curve sampled across the x domain. */
export function Curve({
  f,
  samples = 160,
  className,
}: {
  f: (x: number) => number;
  samples?: number;
  className?: string;
}) {
  const { x } = usePlot();
  const [a, b] = x.domain;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const v = x.log ? a * (b / a) ** t : a + (b - a) * t;
    xs.push(v);
    ys.push(f(v));
  }
  return <Line xs={xs} ys={ys} className={className} />;
}

/** Histogram bars: bin edges (length n + 1) and heights (length n). */
export function Bars({
  edges,
  heights,
  className,
}: {
  edges: ArrayLike<number>;
  heights: ArrayLike<number>;
  className?: string;
}) {
  const { x, y } = usePlot();
  // On a log axis the bars stand on the bottom of the plot (there is no zero).
  const base = y(y.log ? y.domain[0] : Math.max(y.domain[0], 0));
  let d = '';
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i]!;
    if (!Number.isFinite(h) || h <= 0) continue;
    const x0 = x(edges[i]!);
    const x1 = x(edges[i + 1]!);
    const top = y(h);
    d += `M${x0.toFixed(2)},${base.toFixed(2)}V${top.toFixed(2)}H${x1.toFixed(2)}V${base.toFixed(2)}Z`;
  }
  return <path className={['plot-bars', className].filter(Boolean).join(' ')} d={d} />;
}

/** Vertical reference line with a label at the top. */
export function VLine({
  x: v,
  label,
  className,
  row = 0,
}: {
  x: number;
  label?: string;
  className?: string;
  /** Label row (0 at the top), to keep neighbouring labels apart. */
  row?: number;
}) {
  const { x, height } = usePlot();
  if (!Number.isFinite(v)) return null;
  const px = x(v);
  return (
    <g className={['plot-ref', 'plot-vref', className].filter(Boolean).join(' ')}>
      <line x1={px} x2={px} y1={0} y2={height} />
      {label && (
        <text x={px + 4} y={12 + 13 * row} textAnchor="start">
          {label}
        </text>
      )}
    </g>
  );
}

/** Closed filled polygon through (xs, ys): the inside of a cycle on a P–V or T–S diagram. */
export function Area({
  xs,
  ys,
  className,
}: {
  xs: ArrayLike<number>;
  ys: ArrayLike<number>;
  className?: string;
}) {
  const { x, y } = usePlot();
  const pts: string[] = [];
  for (let i = 0; i < xs.length; i++) {
    if (!Number.isFinite(xs[i]) || !Number.isFinite(ys[i])) continue;
    pts.push(`${x(xs[i]!).toFixed(2)},${y(ys[i]!).toFixed(2)}`);
  }
  if (pts.length < 3) return null;
  return (
    <path className={['plot-area', className].filter(Boolean).join(' ')} d={`M${pts.join('L')}Z`} />
  );
}
