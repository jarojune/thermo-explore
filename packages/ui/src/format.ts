/** Number and quantity formatting for readouts (SI in, display units out). */

import { fromSI, getQuantity, parseUnit } from '@thermo/core';

const SUP: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

/** `sig` significant figures; scientific notation (× 10ⁿ) outside [1e-3, 1e6). */
export function formatNumber(x: number, sig = 4): string {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : x < 0 ? '−∞' : '—';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs >= 1e-3 && abs < 1e6) {
    return String(Number(x.toPrecision(sig))).replace('-', '−');
  }
  const [m, e] = x.toExponential(sig - 1).split('e');
  const mant = String(Number(m)).replace('-', '−');
  const exp = String(Number(e))
    .split('')
    .map((c) => SUP[c] ?? c)
    .join('');
  return `${mant} × 10${exp}`;
}

const PREFIXES = ['', 'k', 'M', 'G', 'm', 'µ', 'n', 'p'];

function candidateUnits(quantityId: string): string[] {
  const q = getQuantity(quantityId);
  if (!q) return [];
  const out = [...q.displayUnits];
  for (const p of PREFIXES) {
    const u = `${p}${q.siUnit}`;
    if (out.includes(u)) continue;
    try {
      parseUnit(u);
      out.push(u);
    } catch {
      // not a valid prefixed form (e.g. "kK" is fine, "k1" is not)
    }
  }
  return out.filter((u) => !u.includes('°') && u !== '%');
}

/** A display unit in which |value| reads between 1 and 1000, preferring listed units. */
export function autoUnit(si: number, quantityId: string): string {
  const q = getQuantity(quantityId);
  if (!q) return '';
  if (q.siUnit === '1') return '1';
  const cands = candidateUnits(quantityId);
  const abs = Math.abs(si);
  if (!Number.isFinite(abs) || abs === 0) return q.displayUnits[0] ?? q.siUnit;
  for (const u of cands) {
    const v = Math.abs(fromSI(si, u));
    if (v >= 1 && v < 1000) return u;
  }
  return q.displayUnits[0] ?? q.siUnit;
}

const withUnit = (text: string, unit: string) => (unit && unit !== '1' ? `${text} ${unit}` : text);

/** "4.142 mN/m": the value in `unit` (or an automatic one). */
export function formatQuantity(si: number, quantityId: string, unit?: string, sig = 4): string {
  const u = unit ?? autoUnit(si, quantityId);
  return withUnit(formatNumber(u && u !== '1' ? fromSI(si, u) : si, sig), u);
}

/**
 * "4.142 ± 0.012 mN/m": the error rounded to two significant figures and the mean to the same
 * decimal place.
 */
export function formatMeasurement(
  mean: number,
  stderr: number,
  quantityId: string,
  unit?: string,
): string {
  const u = unit ?? autoUnit(mean, quantityId);
  const conv = (x: number) => (u && u !== '1' ? fromSI(x, u) : x);
  const m = conv(mean);
  const e = Math.abs(conv(mean + stderr) - m);
  if (!Number.isFinite(e) || e === 0) return withUnit(formatNumber(m), u);
  const decimals = Math.max(0, 1 - Math.floor(Math.log10(e)));
  if (decimals > 8 || Math.abs(m) >= 1e6) {
    return withUnit(`${formatNumber(m)} ± ${formatNumber(e, 2)}`, u);
  }
  const f = (x: number) => x.toFixed(decimals).replace('-', '−');
  return withUnit(`${f(m)} ± ${f(e)}`, u);
}
