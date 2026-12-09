/** Parameter display helpers shared by controls, URL state and readouts. */

import { type ParamSpec, fromSI, getQuantity, toSI } from '@thermo/core';

/** The unit a parameter is shown and typed in. */
export function paramUnit(spec: ParamSpec): string {
  const q = getQuantity(spec.quantity);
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
