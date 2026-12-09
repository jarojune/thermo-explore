/**
 * System boundaries (curriculum 1.1): what a wall lets through decides what can happen.
 * Three independent properties: whether matter can cross, whether heat can (diathermal vs
 * adiabatic), and whether the wall can move so that work is done.
 */

export interface Boundary {
  /** Matter can cross (permeable). */
  permeable: boolean;
  /** Heat can cross (diathermal); otherwise adiabatic. */
  diathermal: boolean;
  /** The wall can move, so work can be done; otherwise rigid. */
  movable: boolean;
}

export type Exchange = 'matter' | 'heat' | 'work';
export type SystemKind = 'isolated' | 'closed' | 'open';

/** What can cross the boundary. */
export function exchanges(b: Boundary): Exchange[] {
  const out: Exchange[] = [];
  if (b.permeable) out.push('matter');
  if (b.diathermal) out.push('heat');
  if (b.movable) out.push('work');
  return out;
}

/**
 * Open systems exchange matter; closed systems exchange energy (heat or work) but not matter;
 * isolated systems exchange nothing.
 */
export function classifySystem(b: Boundary): SystemKind {
  if (b.permeable) return 'open';
  if (b.diathermal || b.movable) return 'closed';
  return 'isolated';
}

/** Which of the system's totals can change, given what crosses the boundary. */
export function canChange(b: Boundary): { energy: boolean; particles: boolean; volume: boolean } {
  return {
    energy: b.permeable || b.diathermal || b.movable,
    particles: b.permeable,
    volume: b.movable,
  };
}

/** Examples for the boundary explorer: everyday systems and the boundary that models them. */
export const BOUNDARY_EXAMPLES: readonly { name: string; boundary: Boundary }[] = [
  {
    name: 'Sealed vacuum flask',
    boundary: { permeable: false, diathermal: false, movable: false },
  },
  {
    name: 'Sealed steel cylinder',
    boundary: { permeable: false, diathermal: true, movable: false },
  },
  { name: 'Gas under a piston', boundary: { permeable: false, diathermal: true, movable: true } },
  {
    name: 'Insulated piston (fast compression)',
    boundary: { permeable: false, diathermal: false, movable: true },
  },
  { name: 'Open cup of coffee', boundary: { permeable: true, diathermal: true, movable: false } },
];
