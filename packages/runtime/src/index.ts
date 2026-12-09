/**
 * @thermo/runtime — browser execution layer (docs/architecture.md §7).
 *
 * Planned for Phase 0 M2–M3 (docs/roadmap.md):
 *   - SimHost: play / pause / step / reset(seed) / setParams / dispatch / subscribe,
 *     running an engine from @thermo/core on the main thread or in a Web Worker
 *   - Recorder: ring buffers, block-averaged running statistics, CSV export
 *   - Shared stores between Astro islands, and URL serialisation of parameters
 *
 * Layering: may import @thermo/core only.
 */

export type { Engine, Observables, ParamSchema, ParamSpec } from '@thermo/core';
