/**
 * @thermo/core — pure physics and math. No DOM, no timers, no unseeded randomness.
 * See docs/architecture.md §2–§4.
 */

export * from './units/dimension';
export * from './units/units';
export * from './units/unit-system';
export * from './units/formula';

export { type Constant, type ConstantId, CONSTANTS, getConstant } from './constants/constants';
/** Individual constants: `constants.k_B`, `constants.R`, … */
export * as constants from './constants/constants';

export {
  type Quantity,
  defineQuantity,
  getQuantity,
  requireQuantity,
  allQuantities,
} from './quantities/quantities';
/** Individual quantities: `quantities.T`, `quantities.P`, … */
export * as quantities from './quantities/quantities';

export * from './numerics/index';
export * from './equations/index';
export * from './models/index';
export * from './engines/index';
export * from './exercises/index';
