/** Parameter display helpers shared by controls, URL state and readouts. */

import { type ParamSpec, defaultParams, fromSI, getQuantity, toSI } from '@thermo/core';
import type { AnyEngine } from './driver';

/** The unit a parameter is shown and typed in. */
export function paramUnit(spec: ParamSpec): string {
  const q = spec.quantity ? getQuantity(spec.quantity) : undefined;
  return spec.unit ?? q?.displayUnits[0] ?? q?.siUnit ?? '1';
}

export function toDisplay(spec: ParamSpec, si: number): number {
  const u = paramUnit(spec);
  return u === '1' ? si : fromSI(si, u);
}

export function fromDisplay(spec: ParamSpec, shown: number): number {
  const u = paramUnit(spec);
  return u === '1' ? shown : toSI(shown, u);
}

/** Shortest decimal that survives a round trip at 6 significant figures. */
export function compactNumber(x: number): string {
  if (!Number.isFinite(x)) return String(x);
  return String(Number(x.toPrecision(6)));
}

/** Most a sim speeds up to keep simulated time per frame constant (CPU cost grows with it). */
export const MAX_TIME_SCALE = 8;

/**
 * Steps per frame relative to the engine's defaults that keep simulated time per frame
 * constant. Engines shrink the timestep for hot, light or small particles; without this the
 * picture would move at the same rate whatever the temperature or mass, hiding exactly what
 * the pages ask readers to look for. Capped at MAX_TIME_SCALE.
 */
export function timeScale(engine: AnyEngine, params: Readonly<Record<string, number>>): number {
  const ref = engine.timestep(defaultParams(engine.params));
  const dt = engine.timestep({ ...defaultParams(engine.params), ...params });
  if (!(dt > 0) || !(ref > 0)) return 1;
  return Math.min(MAX_TIME_SCALE, Math.max(1 / MAX_TIME_SCALE, ref / dt));
}
