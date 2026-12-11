# Roadmap

The project is built in phases. Each phase ends with working concepts deployed
on the site, not just infrastructure. Phase 0 builds one concept end-to-end as
a **vertical slice**. The slice proves every part of the architecture on a real
page before the pattern is repeated across the curriculum.

Sizes are relative (S/M/L), not calendar estimates.

---

## Phase 0: Foundations and vertical slice

**Goal:** one complete concept page ("1.6 Ideal gas law") that shows every
architectural promise working, plus the tooling to repeat it.

### M0 Scaffold (S) ✅ done

_Deferred to M3: Playwright (no interactive page to test yet) and the preview deploy step
(add it once a hosting account is connected; CI already uploads the built site as an
artifact)._

- pnpm workspace: `packages/core`, `packages/runtime`, `packages/ui`, `apps/site`.
- TypeScript strict, ESLint + Prettier, dependency-cruiser layering rules.
- Vitest + fast-check in `core`; Playwright in `site`.
- GitHub Actions: lint → typecheck → test → build → preview deploy.
- Astro site skeleton: layout, a concept route, MDX content collection with
  its zod schema.

### M1 Core foundations (M) ✅ done

_Delivered beyond the plan:_

- _21 equations across Units 1, 2 and 5._
- _Analytic models: ideal-gas processes and cycles, thermal contact, Einstein solid,
  Maxwell–Boltzmann._
- _Property-based tests of the zeroth, first, second and third laws._
- _A meta-test showing that the contract checks catch deliberately broken equations._
- _Unit 1 concept stubs, an equations page and a glossary generated from the
  registries._
- _A content-integrity check._

- Quantity registry (initial set: T, P, V, A, n, N, U, Q, W, S, m, v, E).
- Dimensions and units: SI base dimensions, display units, conversions, and a
  unit-aware parser for answers ("2.3 bar").
- Constants: SI defining constants, with derived constants computed from them.
- Numerics:
  - seeded PRNG and Gaussian sampling,
  - Brent root finder, RK4/RK45,
  - adaptive quadrature,
  - running statistics with block averaging,
  - histogram and KS test.
- Equation registry and **auto-generated contract tests**: dimensional
  covariance, examples, round-trip.

### M2 UI foundations (M) ✅ done

_Deviations: plots are hand-rolled SVG primitives (`packages/ui/src/plot`); `d3-scale`/`d3-shape`
were not needed, and uPlot is deferred until a page streams more data than SVG handles
comfortably (the slice's live plots update about 7 times a second). Symbol tooltips also work
from the keyboard, through the symbol table under each live equation._

- Design tokens and the visual grammar (temperature colormap; Q, W, U and S
  colors; boundary styles).
- `<Equation>`, static (rendered at build time) and live-bound, with symbol
  tooltips from the quantity registry.
- `ParamSchema` → generated controls, URL state, presets.
- Plot primitives (SVG axes, lines, points with error bars) and a uPlot time
  series.
- Shared nanostores between islands.

### M3 Vertical slice: "Ideal gas law" (L) ✅ done

_Delivered beyond the plan: two exercises; a live `<Equation>` that tests PA = NkT against
the measurement; recorded measurements plotted against their own predictions; CSV export;
pause when off-screen (including when only bound readouts are visible); reduced-motion
support; URLs that reproduce a run (parameters and seed). Preview and production deploys to
Cloudflare Pages are wired into CI ([`deploy.md`](deploy.md)) and go live once the two
Cloudflare secrets are added. Still open: visual regression tests on core diagrams._

- **Particle Lab v0** in a Web Worker: WCA disks, velocity Verlet, cell
  lists, reflecting walls, manometer and thermometer, Canvas 2D renderer.
- Theory overlay: measured P (with error bars) vs `NkT/A`.
- Analytic isotherm explorer and a calculator generated from `solve`.
- One parametrized exercise; `<Recall>` and `<Verified>` panels (the test
  report generated in CI).
- Playwright smoke test and axe check for the page.

### Spikes to resolve inside Phase 0

| Question                                                                                    | How we'll decide                                                                                           |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| How many particles at 60 fps (Canvas 2D vs WebGL)?                                          | Benchmark 500 / 2k / 5k / 10k on a laptop and a phone                                                      |
| Worker transfer overhead per frame                                                          | Measure transferable `Float32Array` round trips at 2k particles                                            |
| Can a LaTeX evaluator (e.g. CortexJS Compute Engine) check registry LaTeX against the code? | Try it on 10 representative equations; adopt it if coverage is good, otherwise keep hand-written residuals |
| Block-averaged error bars stable enough for overlays?                                       | Compare against long reference runs                                                                        |

**Answered** in [`docs/spikes/phase0.md`](spikes/phase0.md): Canvas 2D is enough (2,000
particles draw in under 1 ms; the engine sets the limit), transfer overhead is negligible, the
LaTeX check is adopted for every equation, and wall-pressure error bars are conservative by
2–3× (the virial estimator followed in [Phase 1](spikes/phase1.md)). Phone measurements are still to do.

**Exit criteria:** the ideal gas law page meets the full
[definition of done](#definition-of-done-for-a-concept), and a new contributor
can add a registry equation and see its contract tests appear automatically.

---

## Phase 1: Unit 1, matter in motion ✅ done

- Particle Lab v1 ✅:
  - speed histogram with the Maxwell–Boltzmann curve and v_p, ⟨v⟩, v_rms marks;
  - wall modes: reflecting, thermal (at T_w, with a heat tally, the start of heat baths) and
    periodic (no walls);
  - particle mass and diameter as parameters (helium to xenon, "big atoms");
  - actions that disturb the gas (equal speeds, hot left half, reverse time);
  - velocity arrows, a tracked particle with a trail, wall-hit flashes;
  - virial pressure estimator, measured in [spike 1 of Phase 1](spikes/phase1.md): honest
    error bars, shown as a second pressure route; the manometer stays wall-based;
  - constant simulated time per frame (heavier or colder gases no longer look as fast as
    light, hot ones), "Restart averages", and a slow-device notice that suggests a smaller
    particle count. The _automatic_ particle-count drop still waits for phone measurements.
  - _Delivered in Phase 0: speed colouring, pause when off-screen, CSV export._
- Concepts 1.1–1.5 published, 1.6 upgraded to v1 (mass, diameter, virial route) ✅.
- Unit 0 toolkit pages 0.1–0.3 ✅: unit converter, dimension game backed by a dimensional
  formula checker, collision sandbox, dice sampler. Unit 1 pages link to them in a
  "toolkit" frontmatter field.
- Concept map page with progress kept in `localStorage` ("Mark as understood" on every page) ✅.

**Exit:** a learner can go from "what is a system?" to "the ideal gas law
emerges from particle collisions", with every claim checked. ✅ Every published page has a
Verified panel; engine tests cover momentum and energy conservation, relaxation to
Maxwell–Boltzmann for two masses, equipartition with thermal walls, the first-law heat
tally, and three independent pressure routes.

## Phase 2: Unit 2, the laws ✅ done

This is the largest phase and the heart of the project.

- **Thermal Network** engine (2.1, 2.5) ✅: two or three bodies in pair, chain, thermometer
  and triangle layouts; RK4 that conserves energy to rounding; heat flow arrows, a movable
  thermometer and an entropy meter.
- Particle Lab: piston, removable/diathermal partitions, species, **energy
  ledger** (2.1–2.6) ✅, as a separate Piston Lab engine so Unit 1's pressure tests stay
  untouched. The ledger closes: ΔE = Q + W up to integrator error.
- **Process Explorer** (2.2–2.5) ✅: typed legs, P–V and T–S views, a per-leg Q/W/ΔU/ΔS
  table, the whole-path ledger, and a side-by-side mode for two paths between the same states.
- **Quanta Exchange** engine (2.6, 2.8) ✅: Einstein solids with a macrostate histogram
  against exact counting, and the Ehrenfest urn. Einstein-solid C and S against T for the
  third law (`EinsteinCurves`).
- **Cycle Builder** (2.7) ✅: Carnot, Otto, Diesel, Brayton and Stirling (with regenerator),
  Sankey diagram, efficiency against the Carnot bound, refrigerator and heat-pump COPs.
- Property tests for every law in
  [architecture §8.2](architecture.md#82-the-laws-as-property-based-tests) ✅: equilibrium
  temperature and transitivity; ΔU = Q + W for every leg and closed Particle Lab ledgers;
  entropy never falls in the Thermal Network, cycles never beat Carnot, and a reversed cycle's
  COP is 1/η; ΔU = ΔS = 0 around every cycle; C and S → 0 as T → 0 and Ω(N, 0) = 1.
- Concepts 2.1–2.8 published, with 22 registry equations and 18 exercises for Unit 2.

**Exit:** all four laws are presented both macroscopically and microscopically,
each backed by passing property tests shown in `<Verified>`. ✅ Zeroth: Thermal Network and
two gas chambers through a conducting partition. First: the Process Explorer and the
Particle Lab's ledger. Second: entropy production in the network and reversible versus fast
piston strokes; counting microstates, free expansion and mixing. Third: Einstein-solid
freeze-out and the low-q Quanta Exchange.

## Phase 3: Unit 3, statistical mechanics ✅ done

- **Monte Carlo** engine (3.4, 3.5) ✅: Metropolis sweeps of an Ising lattice or independent
  spins, with a spin canvas, a magnetization gauge against the exact answer, and C and χ from
  fluctuations. Detailed balance is a property test; a 4 × 4 lattice matches exact
  enumeration; a 32 × 32 temperature scan matches Yang's magnetization and Onsager's energy,
  with the peaks of C and χ within 0.2 J/k_B of `T_c`. The `IsingScan` widget repeats the scan
  in the browser.
- **Boltzmann distribution** (3.1) ✅: Quanta Exchange with a small solid against a large
  reservoir, its q_A histogram tested by χ² against g(q) e^{−qε/kT}; Particle Lab gravity with a
  density profile tested against the barometric formula.
- **Level-diagram editor** (3.2) ✅: Z, populations, ⟨E⟩ (checked against −∂ln Z/∂β), C, S
  and F for any levels, with two-level and oscillator closed forms.
- **Heat-capacity curves** (3.3) ✅: diatomic gases with translation, rotation and vibration
  switching on; Einstein against Debye with Kittel's Debye temperatures and the T³ law.
- **Paramagnet explorer** (3.4) ✅: exact S(U) and T(U) with negative temperatures; tanh
  against Curie's law.
- Concepts 3.1–3.5 published, with 14 registry equations and 10 exercises for Unit 3.

**Exit:** the Boltzmann factor is derived from counting and seen emerging in two simulations;
Z gives every thermodynamic quantity; the Ising model's phase transition is reproduced by
sampling and checked against Onsager. ✅

## Phase 4: Unit 4, potentials and phases ✅ done

- **Lennard-Jones attraction in the Particle Lab** (4.3, 4.4) ✅: parameter `attraction`
  switches WCA for the full Lennard-Jones potential truncated and shifted at 2.5 d. Tests:
  energy conservation; the measured Z = PA/(Nk_BT) below 1 under the Boyle temperature of the
  truncated potential (≈ 170 K for argon in 2D) and above 1 over it, matching 1 + B₂N/A within
  2 %; cold thermal walls condense the gas into clusters, which repulsion alone never does.
- **van der Waals model** (`models/real-gas.ts`) ✅: reduced isotherms, spinodal, Maxwell's
  equal-area construction checked against a 40-digit solution and against equal Gibbs free
  energies, latent heat two ways, the exponent β = ½, Clausius–Clapeyron against the slope of
  the coexistence curve; SI constants for six gases; the Lennard-Jones B₂ in 2D and 3D against
  mpmath; a van der Waals fluid with all four potentials and numerical Maxwell relations
  (property-tested); a numerical Legendre transform.
- **Widgets** ✅: `LegendreExplorer` and `PotentialChooser` (4.1), `MaxwellRelations` with the
  thermodynamic square (4.2), `VdwExplorer` with the equal-area slider (4.3, 4.4),
  `PhaseDiagram` with the P–T curve, the Clausius–Clapeyron tangent and crossing G(T) (4.5).
- Concepts 4.1–4.5 published, with 12 registry equations and 10 exercises for Unit 4.

**Exit:** the potentials are reached by Legendre transforms and the Maxwell relations checked
numerically; a simulated gas with attraction deviates from ideal with the sign B₂ predicts and
condenses when cooled; the liquid–vapour transition follows from equal Gibbs free energies. ✅

## Phase 5: Unit 5, heat transfer and radiation ✅ done

- **Heat Grid engine** (5.1, 5.2) ✅: a 2D finite-volume conduction grid with nine materials
  (air to copper), harmonic-mean face conductances, held heaters and coolers, insulated, held or
  convective edges, and painting by pointer (heaters, coolers, hot spots, materials). Explicit
  steps subcycle to stay stable. Tests: energy closes to rounding; second-order convergence
  under grid refinement; a point pulse spreads with ⟨r²⟩ = 4αt; steady slab, series and
  parallel walls match the thermal-resistance formulas; a copper plate in air cools as the
  lumped model predicts.
- **Heat-transfer models** (`models/heat-transfer.ts`) ✅: thermal resistances, the heat kernel,
  the exact cooling of a slab with convection (eigenvalues ζ tan ζ = Bi) against the lumped
  model, Planck's law with band fractions, Stefan–Boltzmann and Wien checked by integrating
  Planck, grey-plate exchange with a shield, blackbody colour, and the random-walk, Einstein,
  Stokes–Einstein and Langevin (Ornstein–Fürth) results, all against mpmath.
- **Diffusion** (5.4) ✅: the Particle Lab tracks unwrapped displacements for a mean squared
  displacement (ballistic, then linear in t); a lattice random-walk ensemble and a Langevin
  ensemble checked against D = k_BT/ζ.
- **Widgets** ✅: `CoolingExplorer` (5.2), `PlanckExplorer` and `RadiativeExchange` (5.3),
  `RandomWalk` and `BrownianMsd` (5.4). Engine actions can now carry numeric arguments (used by
  painting).
- Concepts 5.1–5.4 published, with 14 registry equations and 12 exercises for Unit 5.

**Exit:** conduction is simulated on a grid that converges at the expected order and reproduces
the resistance network; lumped cooling holds when Bi is small and visibly fails when it is not;
Planck's law integrates to σT⁴ and peaks at Wien's λ; a simulated tracer's mean squared
displacement grows linearly with the slope Einstein predicts. ✅

## Phase 6: Frontiers and Sandbox ✅ done

- **Entropy production** (6.1) ✅: the Heat Grid tallies the entropy produced inside the plate
  and exported to heaters, coolers and edges, with a ledger ΔS = S_gen − S_export (exact in a
  steady slab; first-order in the substep while temperatures change) and a local
  `entropyProductionMap`. `HeatGridView` gains an entropy map and ledger (`entropy` option).
- **Fluctuation theorems** (6.2) ✅: `models/fluctuations.ts` drives a bead in a harmonic trap
  (stiffened or dragged) with exact Ornstein–Uhlenbeck relaxation between protocol jumps.
  Tests: Jarzynski recovers ΔF, Crooks's crossing, the exact Gaussian drag statistics, the
  quench work density. The Piston Lab now runs with as few as four particles.
- **Information** (6.3) ✅: Maxwell's demon as a Piston Lab partition (one bit per particle at
  the door; the gas's entropy falls by less than the bits' Landauer cost); Szilard engine and
  double-well erasure (`models/information.ts`) with the work approaching k_BT ln 2 from above.
- **Real fluids** (6.4) ✅: water and R-134a tables generated with CoolProp
  (`tools/fluid-tables`), interpolated with cubic Hermite in √(1 − T/T_c), 1/T and
  a superheat coordinate (`models/real-fluids.ts`); Rankine and vapour-compression cycles
  checked against CoolProp's own cycle states.
- **Widgets** ✅: `RankineCycle` (T–s), `RefrigerationCycle` (log P–h), `JarzynskiLab`,
  `SzilardEngine`, `ErasureLab`; the demon's ledger in `PistonLabView`.
- **Sandbox** (6.5) ✅: every engine with every parameter, view option and action, any
  observable plotted against time, and the whole setup in the URL.
- Concepts 6.1–6.5 published, with 9 registry equations and 10 exercises for Unit 6.

**Exit:** a steady slab produces entropy at exactly Q̇(1/T_c − 1/T_h); irreversible work
measurements recover ΔF through Jarzynski; erasing a simulated bit never costs less than
k_BT ln 2 on average; cycle states from the interpolated tables match CoolProp. ✅

## Continuous (every phase)

- Accessibility (axe in CI, keyboard paths, reduced motion).
- Performance budgets (per-page JS, per-engine bundle, Lighthouse).
- Physics review with cited references for each concept. _References: every page cites at
  least two sources from a shared bibliography, and every DOI is checked against Crossref
  (`pnpm check:references`). Still open: a reviewer's sign-off on the physics._
- Nightly random-seed statistical runs.

---

## Definition of done for a concept

A concept is done when:

- [ ] **Metadata.** Frontmatter is complete: id, unit, prerequisites,
      equations, engines, objectives. It passes the concept-graph checks.
- [ ] **Equations.** Every equation on the page is in the registry, with
      symbols from the quantity registry, a validity statement, worked
      examples, and `derivedFrom` links where they apply.
- [ ] **Contract tests pass.** Dimensional covariance, examples, round-trip,
      and LaTeX ↔ code where adopted.
- [ ] **Demo.** At least one visual demonstration, shown before the
      explanation.
- [ ] **Simulation.** Where applicable, a lab with generated controls, at
      least one instrument, a theory overlay, and 2–3 guided predict → observe
      experiments.
- [ ] **Physics tests.** Model/engine tests, plus property or statistical
      tests for every claim the page makes ("doubling T doubles P" is
      asserted, not just stated).
- [ ] **Exercises.** At least two parametrized exercises with answers computed
      through the registry, and hints.
- [ ] **Reuse.** New capability is added to a shared engine, model or
      component rather than written specially for the page. Earlier concepts
      are referenced with `<Recall>`.
- [ ] **Quality gates.** Playwright smoke and axe pass. The page is within its
      JS budget. Simulations pause when off-screen.
- [ ] **Review.** References are cited, and a reviewer has signed off on the
      physics.
