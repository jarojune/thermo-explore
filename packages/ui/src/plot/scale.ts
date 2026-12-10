/** Minimal scales and tick generation for SVG plots (no dependencies). */

export interface Scale {
  (x: number): number;
  domain: readonly [number, number];
  range: readonly [number, number];
  ticks(count?: number): number[];
  log: boolean;
}

export function linearScale(
  domain: readonly [number, number],
  range: readonly [number, number],
): Scale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  const s = ((x: number) => r0 + (x - d0) * k) as Scale;
  s.domain = domain;
  s.range = range;
  s.ticks = (count = 5) => niceTicks(d0, d1, count);
  s.log = false;
  return s;
}

export function logScale(
  domain: readonly [number, number],
  range: readonly [number, number],
): Scale {
  const [d0, d1] = domain.map(Math.log10) as [number, number];
  const lin = linearScale([d0, d1], range);
  const s = ((x: number) => lin(Math.log10(x))) as Scale;
  s.domain = domain;
  s.range = range;
  s.ticks = () => {
    const out: number[] = [];
    // 1, 2, 5 in each decade; past three decades the labels would collide, so decades only.
    const mantissas = d1 - d0 > 3 ? [1] : [1, 2, 5];
    for (let e = Math.floor(d0); e <= Math.ceil(d1); e++) {
      for (const m of mantissas) {
        const v = m * 10 ** e;
        if (v >= domain[0] * (1 - 1e-9) && v <= domain[1] * (1 + 1e-9)) out.push(v);
      }
    }
    return out;
  };
  s.log = true;
  return s;
}

/** Round tick values (1, 2, 5 × 10ⁿ steps) covering [lo, hi]. */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return Number.isFinite(lo) ? [lo] : [];
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  // Index-based so a step too small to change v (a span tiny next to |lo|) cannot loop forever.
  const first = Math.ceil(lo / step - 1e-9);
  const out: number[] = [];
  for (let i = 0; i <= 4 * Math.max(1, count) + 2; i++) {
    const v = (first + i) * step;
    if (v > hi + step * 1e-9) break;
    out.push(Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(12)));
  }
  return out.length > 0 ? out : [lo];
}

/** Extend [lo, hi] to round numbers, optionally from zero, with some headroom. */
export function niceDomain(
  values: Iterable<number>,
  opts: { zero?: boolean; pad?: number } = {},
): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!Number.isFinite(lo)) return [0, 1];
  if (opts.zero) lo = Math.min(0, lo);
  // A span that is only rounding noise (an isotherm's T) counts as zero.
  const span = hi - lo > 1e-9 * Math.max(Math.abs(hi), Math.abs(lo)) ? hi - lo : 0;
  const pad = (span || Math.abs(hi) || 1) * (opts.pad ?? 0.08);
  hi += pad;
  if (!opts.zero) lo -= pad;
  const ticks = niceTicks(lo, hi, 5);
  const step = ticks.length > 1 ? ticks[1]! - ticks[0]! : 1;
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}
