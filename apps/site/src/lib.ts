import { getCollection, type CollectionEntry } from 'astro:content';

export type Concept = CollectionEntry<'concepts'>;

export const UNIT_TITLES: Record<number, string> = {
  0: 'Toolkit',
  1: 'Matter in motion',
  2: 'The laws of thermodynamics',
  3: 'Statistical mechanics',
  4: 'Potentials and phases',
  5: 'Heat transfer and radiation',
  6: 'Frontiers',
};

const byNumber = (a: Concept, b: Concept) => {
  const [au, ai] = a.data.number.split('.').map(Number);
  const [bu, bi] = b.data.number.split('.').map(Number);
  return au! - bu! || ai! - bi!;
};

export async function concepts(): Promise<Concept[]> {
  return (await getCollection('concepts')).sort(byNumber);
}

/** Base-aware internal link. */
export function href(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path}`;
}

/** Format an SI value for display: 6 significant figures, scientific notation when large/small. */
export function formatNumber(x: number): string {
  if (x === 0) return '0';
  const ax = Math.abs(x);
  if (ax >= 1e-3 && ax < 1e6) return String(Number(x.toPrecision(6)));
  const [mant, exp] = x.toExponential(5).split('e');
  return `${Number(mant)} × 10${superscript(Number(exp))}`;
}

function superscript(n: number): string {
  const map: Record<string, string> = {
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
  return String(n)
    .split('')
    .map((c) => map[c] ?? c)
    .join('');
}
