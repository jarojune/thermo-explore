# Thermo Explore

An interactive website for learning thermodynamics from the ground up: first the
basic laws, then the physics behind them, then the ideas built on top of them.

Every concept page has three parts:

1. **Math you can see and test.** Equations are rendered in full and wired to
   the code that runs them. The worked examples on the page also run as
   automated tests.
2. **A visual demonstration.** Each concept is shown before it is explained.
3. **A simulation module.** You can change the variables in a concept and watch
   what happens. The simulation's measurements are drawn next to the theory's
   prediction.

Concepts build on each other. Later pages reuse earlier equations, simulation
engines and instruments, so the site grows as one connected whole.

## Status

Phase 0, milestones **M0 (scaffold)** and **M1 (core foundations)** are done:

- `@thermo/core`: quantities, units, constants, numerics, an equation registry of 21
  equations, analytic models, and 145 tests. These include auto-generated contract tests
  for every equation and property-based tests of the laws of thermodynamics.
- `apps/site`: an Astro site with Unit 1 concept stubs, an equation registry page and a
  glossary, all rendered at build time from `@thermo/core`.

Next: M2 (UI foundations) and M3 (the "Ideal gas law" vertical slice with the Particle
Lab). See [`docs/roadmap.md`](docs/roadmap.md).

## Quick start

Requires Node ≥ 22.23 and pnpm 10 (`corepack enable` provides the pinned version).

```sh
pnpm install
pnpm dev            # site at http://localhost:4321
pnpm test           # all tests
pnpm verify           # everything CI runs
```

| Command              | What it does                                                        |
| -------------------- | ------------------------------------------------------------------- |
| `pnpm test`          | Unit, property-based and equation contract tests (Vitest)           |
| `pnpm typecheck`     | `tsc` for every package, `astro check` for the site                 |
| `pnpm lint`          | ESLint, including purity rules for `@thermo/core`                   |
| `pnpm check:deps`    | Layering rules: core → nothing, runtime → core, ui → core + runtime |
| `pnpm check:content` | Concept graph integrity: prerequisites, cycles, equation/engine ids |
| `pnpm build`         | Static site build to `apps/site/dist`                               |

## Repository layout

```
packages/core      pure TypeScript physics and math (no DOM, no runtime dependencies)
  src/units          dimensions, units, conversion, unit-aware answer parsing
  src/constants      SI defining constants and constants derived from them
  src/quantities     the quantity registry (one definition per physical quantity)
  src/numerics       seeded RNG, root finding, ODEs, quadrature, statistics, special functions
  src/equations      equation definitions and the registry
  src/models         analytic models: ideal-gas processes, thermal contact, Einstein solid, Maxwell–Boltzmann
  src/engines        contracts for time-stepped simulation engines
  src/testing        equation contract checks (examples, round trip, dimensions)
  src/laws.test.ts   the laws of thermodynamics as property-based tests
packages/runtime   browser execution layer (placeholder, M2–M3)
packages/ui        React components and design tokens (placeholder, M2)
apps/site          Astro site: concept pages (MDX), equations page, glossary
tools              build-time checks (content integrity)
docs               plan, architecture, curriculum, roadmap, decisions, ADRs, authoring guide
```

## Documentation

| Document                                       | Contents                                                                                                    |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](docs/architecture.md) | Stack, package layout, domain model, simulation engines, UI, testing strategy                               |
| [`docs/curriculum.md`](docs/curriculum.md)     | Concept dependency graph with equations, demos, simulations and checks                                      |
| [`docs/roadmap.md`](docs/roadmap.md)           | Phases, milestones and the definition of done for a concept                                                 |
| [`docs/decisions.md`](docs/decisions.md)       | Key decisions and their rationale ([ADR 0001](docs/adr/0001-accepted-defaults.md) records them as accepted) |
| [`docs/authoring.md`](docs/authoring.md)       | How to add quantities, equations and concept pages                                                          |

## Licence

Code: MIT ([`LICENSE`](LICENSE)). Written content and figures: CC BY 4.0
([`LICENSE-CONTENT.md`](LICENSE-CONTENT.md)).
