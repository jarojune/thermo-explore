/**
 * Parameters in the URL, so a link reproduces a setup exactly (architecture §7). Keys are
 * prefixed with the sim id (`lab.T=450&lab.seed=7`). Values are written in each parameter's
 * display unit, so links stay readable; only values that differ from the defaults are written.
 */

import { type ParamSchema, type ParamSpec, clampParams } from '@thermo/core';
import { compactNumber, fromDisplay, toDisplay } from './params';

type Params = Record<string, number>;

export interface UrlSimState {
  params: Partial<Params>;
  seed?: number;
}

export function decodeSimState(
  id: string,
  schema: ParamSchema<Params>,
  search: URLSearchParams | string,
): UrlSimState {
  const q = typeof search === 'string' ? new URLSearchParams(search) : search;
  const params: Partial<Params> = {};
  for (const [key, spec] of Object.entries(schema) as [string, ParamSpec][]) {
    const raw = q.get(`${id}.${key}`);
    if (raw === null) continue;
    const shown = Number(raw);
    if (!Number.isFinite(shown)) continue;
    params[key] = clampParams(schema, { [key]: fromDisplay(spec, shown) })[key]!;
  }
  const seedRaw = q.get(`${id}.seed`);
  const seed = seedRaw !== null && /^\d+$/.test(seedRaw) ? Number(seedRaw) >>> 0 : undefined;
  return seed === undefined ? { params } : { params, seed };
}

/** Write this sim's keys into `search` (other keys are left alone). */
export function encodeSimState(
  id: string,
  schema: ParamSchema<Params>,
  state: { params: Params; seed?: number; defaultSeed?: number },
  search: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  for (const [key, spec] of Object.entries(schema) as [string, ParamSpec][]) {
    const name = `${id}.${key}`;
    const v = state.params[key];
    const same =
      v === undefined ||
      compactNumber(toDisplay(spec, v)) === compactNumber(toDisplay(spec, spec.default));
    if (same) search.delete(name);
    else search.set(name, compactNumber(toDisplay(spec, v)));
  }
  const name = `${id}.seed`;
  if (state.seed === undefined || state.seed === (state.defaultSeed ?? 1)) search.delete(name);
  else search.set(name, String(state.seed));
  return search;
}

/** Replace the current URL's query without adding history entries (browser only). */
export function replaceQuery(search: URLSearchParams): void {
  if (typeof window === 'undefined') return;
  const s = search.toString();
  const url = `${window.location.pathname}${s ? `?${s}` : ''}${window.location.hash}`;
  window.history.replaceState(window.history.state, '', url);
}
