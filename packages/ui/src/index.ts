/**
 * @thermo/ui — React components (docs/architecture.md §6).
 *
 * Planned for Phase 0 M2 (docs/roadmap.md): design tokens and the visual grammar, live
 * <Equation>, generated parameter controls, plot primitives, and the content kit used by
 * concept pages (<Sim>, <Derivation>, <Exercise>, <Recall>, <Verified>).
 *
 * Layering: may import @thermo/core and @thermo/runtime, never the site.
 */

/** Site-wide visual grammar (architecture §6.1): one meaning, one encoding, everywhere. */
export const visualGrammar = {
  heat: { token: '--color-heat', arrow: 'wavy' },
  work: { token: '--color-work', arrow: 'straight' },
  internalEnergy: { token: '--color-energy' },
  entropy: { token: '--color-entropy' },
} as const;
