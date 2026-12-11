/**
 * @thermo/core — pure physics and math. No DOM, no timers, no unseeded randomness.
 * See docs/architecture.md §2–§4.
 *
 * The shared foundation lives in the @simengr packages (simulation-engine-repository);
 * this package re-exports it, then adds the site's engines, exercises and teaching toys.
 */

export * from '@simengr/kernel';
export * from '@simengr/equations';

export * as dice from './models/dice';
export * as boundary from './models/boundary';
export * from './engines/index';
export * from './exercises/index';
