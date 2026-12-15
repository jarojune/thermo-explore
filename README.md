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

Phases 0 to 6 are complete: Unit 0 (the toolkit), Unit 1 (matter in motion), Unit 2 (the
laws of thermodynamics), Unit 3 (statistical mechanics), Unit 4 (potentials and phases),
Unit 5 (heat transfer and radiation) and Unit 6 (frontiers) are published, thirty-six concept
pages from "what is a system?" to Maxwell's demon, steam plants and a free-form Sandbox.

- **Particle Lab v1.** A 2D molecular-dynamics gas runs in a Web Worker: reflecting, thermal
  or periodic walls; adjustable mass and size (helium to xenon); actions that disturb the gas;
  velocity arrows, a tracked particle and wall-hit flashes. Instruments: a thermometer, a
  manometer with a second (virial) pressure route, a speed histogram against the
  Maxwell–Boltzmann curve, and live time series. The URL reproduces a run.
- **The laws, macro and micro.** A Piston Lab (a gas under a piston, with partitions, two
  species and an energy ledger that closes), a Thermal Network of bodies exchanging heat with
  an entropy meter, a Quanta Exchange of Einstein solids and the Ehrenfest urn, a Process
  Explorer on P–V and T–S diagrams, and a Cycle Builder with Sankey diagrams and the Carnot
  bound.
- **Statistical mechanics.** A Monte Carlo spin lattice (Ising model and paramagnet) checked
  against Onsager's exact solution, the Boltzmann distribution emerging from a reservoir and in
  an atmosphere under gravity, a level-diagram editor for the partition function, heat-capacity
  curves (diatomic gases, Einstein and Debye solids) and a paramagnet explorer that reaches
  negative temperatures.
- **Potentials and phases.** A tangent-line Legendre transform from U to F, the four Maxwell
  relations checked numerically, Lennard-Jones attraction in the Particle Lab (the gas falls
  below the ideal gas law when cool and condenses at cold walls), van der Waals isotherms with
  Maxwell's equal-area construction, and a phase diagram with the Clausius–Clapeyron slope.
- **Heat transfer and radiation.** A Heat Grid to paint heaters, coolers and materials on,
  converging at second order and matching series and parallel thermal resistances; exact slab
  cooling against Newton's lumped model and the Biot number; a Planck spectrum explorer with
  blackbody colours and σT⁴ checked by integration; radiative exchange between grey plates;
  and diffusion three ways: a tracer in the Particle Lab, a random-walk ensemble and Langevin
  particles checked against Einstein's D = k_BT/ζ.
- **Frontiers.** Entropy production mapped on the Heat Grid, a few-molecule second law,
  Jarzynski's equality and Crooks's theorem with a bead in an optical trap, Maxwell's demon in
  the Piston Lab, a Szilard engine and bit erasure against Landauer's k_BT ln 2, and Rankine and
  refrigeration cycles from CoolProp-derived tables of water and R-134a.
- **Sandbox.** Every engine with every control, view option and action, any observable
  plotted against time, and the whole setup in a shareable link.
- **Theory against measurement.** Live equations compare their prediction with the
  simulation's measurement: pressure from ⟨v_x²⟩, equipartition against the wall temperature,
  the ideal gas law with its excluded-area correction.
- **Toolkit.** A unit converter, a dimension game backed by a dimensional formula checker, a
  collision sandbox and a dice sampler; analytic calculators generated from the equation
  registry; parametrized exercises with unit-aware answer checking.
- **Learning aids.** Recall questions, Verified panels listing the CI tests behind each page's
  claims, and a concept map that tracks what you have marked as understood.
- **Tests.** About 1,290 unit, property, statistical and component tests, including a property
  test for each law, χ² and Onsager checks on the simulations, plus Playwright and axe checks
  on every page.

Measurements and decisions are in [`docs/spikes/phase0.md`](docs/spikes/phase0.md) and
[`docs/spikes/phase1.md`](docs/spikes/phase1.md). Next is Phase 6: frontiers and the Sandbox. See
[`docs/roadmap.md`](docs/roadmap.md).

## Quick start

Requires Node ≥ 22.23 and pnpm 10 (`corepack enable` provides the pinned version).

```sh
pnpm install
pnpm dev            # site at http://localhost:4321
pnpm test           # all tests
pnpm verify         # everything CI runs except browser tests
```

| Command              | What it does                                                        |
| -------------------- | ------------------------------------------------------------------- |
| `pnpm test`          | Unit, property-based and equation contract tests (Vitest)           |
| `pnpm typecheck`     | `tsc` for every package, `astro check` for the site                 |
| `pnpm lint`          | ESLint, including purity rules for `@thermo/core`                   |
| `pnpm check:deps`    | Layering rules: core → nothing, runtime → core, ui → core + runtime |
| `pnpm check:content` | Concept graph integrity: prerequisites, cycles, equation/engine ids |
| `pnpm report:tests`  | Test report for the site's Verified panels (run after `pnpm test`)  |
| `pnpm build`         | Static site build to `apps/site/dist`                               |
| `pnpm test:e2e`      | Playwright smoke, interaction and axe tests (after `pnpm build`)    |

## Deployment

The site is hosted on Cloudflare Pages. CI deploys every branch that passes all checks: `main`
goes to production, other branches get preview URLs. One-time setup is two repository
secrets; see [`docs/deploy.md`](docs/deploy.md).

## Repository layout

```
packages/core      pure TypeScript physics and math (no DOM, no runtime dependencies)
  src/units          dimensions, units, conversion, unit-aware answer parsing
  src/constants      SI defining constants and constants derived from them
  src/quantities     the quantity registry (one definition per physical quantity)
  src/numerics       seeded RNG, root finding, ODEs, quadrature, statistics, special functions
  src/equations      equation definitions and the registry
  src/models         analytic models: ideal-gas processes, thermal contact, Einstein solid, Maxwell–Boltzmann
  src/engines        time-stepped engines, from the @simengr packages
  src/exercises      parametrized exercises with answers computed through the registry
  src/testing        equation contract checks (examples, round trip, dimensions)
  src/laws.test.ts   the laws of thermodynamics as property-based tests
packages/runtime   browser execution: SimHost and the driver (from @simengr/runtime), recorder, stores, URL state
packages/ui        React components and design tokens: Sim, live Equation, plots, calculator, exercise
apps/site          Astro site: concept pages (MDX), equations page, glossary; Playwright tests in e2e/
tools              build-time checks (content integrity, test report) and spike scripts
docs               plan, architecture, curriculum, roadmap, decisions, ADRs, authoring guide
```

## Documentation

| Document                                         | Contents                                                                                                    |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](docs/architecture.md)   | Stack, package layout, domain model, simulation engines, UI, testing strategy                               |
| [`docs/curriculum.md`](docs/curriculum.md)       | Concept dependency graph with equations, demos, simulations and checks                                      |
| [`docs/roadmap.md`](docs/roadmap.md)             | Phases, milestones and the definition of done for a concept                                                 |
| [`docs/decisions.md`](docs/decisions.md)         | Key decisions and their rationale ([ADR 0001](docs/adr/0001-accepted-defaults.md) records them as accepted) |
| [`docs/authoring.md`](docs/authoring.md)         | How to add quantities, equations, exercises and concept pages, and embed interactive components             |
| [`docs/deploy.md`](docs/deploy.md)               | Hosting on Cloudflare Pages: how deploys work, one-time setup                                               |
| [`docs/spikes/phase0.md`](docs/spikes/phase0.md) | Phase 0 measurements and decisions                                                                          |
| [`docs/spikes/phase1.md`](docs/spikes/phase1.md) | Phase 1 measurements and decisions (virial pressure estimator)                                              |

## Licence

Code: MIT ([`LICENSE`](LICENSE)). Written content and figures: CC BY 4.0
([`LICENSE-CONTENT.md`](LICENSE-CONTENT.md)).
