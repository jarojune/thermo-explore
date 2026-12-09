/**
 * Resolving equation symbols to live values from a sim channel. A binding names where a
 * symbol's value comes from: `avg:<key>` (running average with error bar), `obs:<key>`
 * (instantaneous observable), `param:<key>` (the set value), or a literal SI number.
 * By default a symbol binds by its quantity id: averages, then observables, then parameters.
 */

import type { Readout, Params } from '@thermo/runtime';

export type Binding = `avg:${string}` | `obs:${string}` | `param:${string}` | number;

export interface BoundValue {
  value: number;
  stderr?: number;
  source: 'measured' | 'instant' | 'set' | 'fixed';
}

export function resolveBinding(
  binding: Binding | undefined,
  quantityId: string,
  params: Params,
  readout: Readout | null,
): BoundValue | null {
  if (typeof binding === 'number') return { value: binding, source: 'fixed' };
  if (binding) {
    const [kind, key] = binding.split(':') as [string, string];
    if (kind === 'avg') {
      const a = readout?.averages[key];
      return a ? { value: a.mean, stderr: a.stderr, source: 'measured' } : null;
    }
    if (kind === 'obs') {
      const v = readout?.obs[key] ?? readout?.measured[key];
      return v === undefined ? null : { value: v, source: 'instant' };
    }
    if (kind === 'param') {
      const v = params[key];
      return v === undefined ? null : { value: v, source: 'set' };
    }
    return null;
  }
  const a = readout?.averages[quantityId];
  if (a && Number.isFinite(a.mean)) return { value: a.mean, stderr: a.stderr, source: 'measured' };
  const o = readout?.obs[quantityId];
  if (o !== undefined) return { value: o, source: 'instant' };
  const p = params[quantityId];
  if (p !== undefined) return { value: p, source: 'set' };
  return null;
}
