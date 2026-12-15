# Architecture

This document proposes the technical architecture for Thermo Explore. The
design is driven by three requirements:

1. **The math is embedded and testable.** Each equation is defined once and
   used everywhere: rendered on the page, evaluated in calculators and
   simulations, and checked by automated tests. A learner can check it too.
2. **Each concept is visible and manipulable.** Every concept has a visual demo
   and, where possible, a simulation whose variables can be changed.
3. **Concepts build on each other.** Later concepts reuse earlier equations,
   engines, instruments and visuals instead of starting over.

Recommended defaults for the open choices are collected in
[`decisions.md`](decisions.md).

---

## 1. System overview

```mermaid
flowchart TB
  subgraph site["apps/site — Astro (static)"]
    pages["Concept pages (MDX)"]
    shell["Concept map · progress · search · glossary"]
  end
  subgraph ui["packages/ui — React components"]
    content["Content kit: Equation, Derivation, Sim, Exercise, Recall, Verified"]
    viz["Viz: plots, particle renderer, PV/TS diagrams, instruments"]
  end
  subgraph runtime["packages/runtime — browser execution"]
    host["Sim host: loop, Web Worker bridge, recorder, shared stores, URL state"]
  end
  subgraph core["packages/core — pure TypeScript, no DOM"]
    quantities["Quantities, units, constants"]
    equations["Equation registry"]
    models["Analytic models"]
    engines["Time-stepped engines"]
    numerics["Numerics: RNG, ODE, roots, quadrature, stats"]
  end
  pages --> content
  shell --> content
  content --> viz
  content --> host
  viz --> host
  host --> engines
  content --> equations
  engines --> models
  engines --> numerics
  models --> equations
  equations --> quantities
  models --> numerics
```

The most important boundary is **purity**. Everything that computes physics
lives in `packages/core`: no DOM, no React, no timers. It can run in Node, in a
test runner, or in a Web Worker without changes, which is what makes the math
testable. Browser code only schedules and displays that computation.

### Tech stack (recommended)

| Concern             | Choice                                                                          | Why                                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site framework      | **Astro** with MDX content collections                                          | Built for content-heavy sites. Pages ship as static HTML, and only the interactive parts ("islands") load JavaScript. Frontmatter is validated by schema. |
| Interactive islands | **React**                                                                       | Largest ecosystem for math and plotting components. React handles controls only; hot render loops draw to canvas outside React.                           |
| Language            | **TypeScript** (strict) everywhere                                              | One language from physics core to UI. Types catch mismatched units and parameters early.                                                                  |
| Math typesetting    | **KaTeX**                                                                       | Fast. Renders at build time for static equations and in the browser for live ones. Outputs MathML for screen readers.                                     |
| Plots               | SVG via `d3-scale`/`d3-shape` for diagrams; **uPlot** for streaming time series | Full styling control for teaching diagrams. uPlot keeps up with simulation data rates.                                                                    |
| Particle rendering  | Canvas 2D first, with a WebGL renderer behind the same interface                | Canvas 2D is simple and enough for a few thousand particles. WebGL can be added without touching the engines.                                             |
| Cross-island state  | **nanostores**                                                                  | Astro islands are separate React roots, and nanostores lets an `<Equation>` island and a `<Sim>` island share live values.                                |
| Tests               | **Vitest**, **fast-check** (property-based), **Playwright** (+ axe)             | Unit, property, statistical, end-to-end and accessibility tests.                                                                                          |
| Monorepo            | **pnpm workspaces**                                                             | Enforces the core/runtime/ui/site boundaries. Each package builds and tests on its own.                                                                   |
| Hosting             | Static build (Cloudflare Pages, Netlify or GitHub Pages)                        | No server needed. Preview deploys for each PR.                                                                                                            |

---

## 2. Repository layout

```
thermo-explore/
├─ apps/
│  └─ site/                          # Astro site
│     ├─ src/content/concepts/       # one folder per concept (see §5)
│     ├─ src/components/             # site shell: layout, nav, concept map
│     └─ src/pages/                  # routes: /, /map, /concepts/[id], /glossary, /lab
├─ packages/
│  ├─ core/                          # PURE: physics + math, runs anywhere
│  │  └─ src/
│  │     ├─ quantities/              # quantity registry: T, P, V, U, S, Q, W, n, N …
│  │     ├─ units/                   # dimensions, SI + display units (°C, atm, L, kJ)
│  │     ├─ constants/               # SI defining constants (exact) + CODATA values
│  │     ├─ numerics/                # rng, ode, roots, quadrature, interpolation, stats
│  │     ├─ equations/               # equation definitions, grouped by curriculum unit
│  │     ├─ models/                  # analytic: ideal gas, processes, cycles, Einstein solid, vdW …
│  │     ├─ engines/                 # time-stepped: the six engines, from the @simengr packages
│  │     └─ testing/                 # shared test helpers (dimension checker, KS test, generators)
│  ├─ runtime/                       # BROWSER: sim host, worker bridge, recorder, stores, URL state
│  └─ ui/                            # REACT: content kit + viz components + design tokens
├─ tools/                            # build-time checks: concept graph, registry integrity, test report
└─ docs/                             # planning docs, ADRs, authoring guide
```

Dependency rules, enforced in CI with `dependency-cruiser`:

- `core` imports nothing from the other packages and uses no DOM APIs.
- `runtime` imports `core` only.
- `ui` imports `core` and `runtime`.
- `site` imports `ui` (and reads `core` registries at build time).

---

## 3. Domain model

Five building blocks, from the bottom up. Each one references the one below it
by id, and that chain of references is what lets later concepts build on
earlier ones.

```mermaid
flowchart LR
  Q[Quantity<br/><small>T, P, V, S …</small>] --> E[Equation<br/><small>PV = nRT</small>]
  C[Constant<br/><small>k_B, R, σ …</small>] --> E
  E --> M[Model / Engine<br/><small>ideal gas, Particle Lab</small>]
  Q --> M
  E --> K[Concept<br/><small>page + demo + sim</small>]
  M --> K
  K -- prerequisites --> K
```

### 3.1 Quantities

There is one registry of every physical quantity used on the site, so notation
stays consistent across 30+ pages.

```ts
export const T = defineQuantity({
  id: 'T',
  symbol: 'T', // LaTeX
  name: 'Temperature',
  dim: { K: 1 }, // exponents of SI base dimensions
  siUnit: 'K',
  displayUnits: ['K', '°C', '°F'],
  kind: 'intensive',
  description: 'Measure of the average kinetic energy per degree of freedom.',
});
```

The glossary page, the symbol tooltips and the axis labels are all generated
from this registry.

### 3.2 Constants

The SI defining constants are exact by definition since 2019:
`k_B = 1.380649e-23 J/K`, `N_A = 6.02214076e23 /mol`, `h`, `c`, `e`.
Derived constants are computed from them, not typed in: `R = k_B·N_A`, and
`σ_SB` from `k_B`, `h` and `c`. Each constant records its dimension and source.

### 3.3 Equations: one definition, used everywhere

An equation is a **relation** among quantities. It is not just a formula for
one of them. Each definition carries its LaTeX, a solver for each unknown, its
range of validity, worked examples and its derivation lineage.

```ts
export const idealGasLaw = defineEquation({
  id: 'ideal-gas-law',
  name: 'Ideal gas law',
  latex: 'PV = nRT',
  symbols: { P: 'P', V: 'V', n: 'n', T: 'T' }, // → quantity ids
  constants: ['R'],
  solve: {
    // constants are injected (see §8.1)
    P: ({ V, n, T }, { R }) => (n * R * T) / V,
    V: ({ P, n, T }, { R }) => (n * R * T) / P,
    n: ({ P, V, T }, { R }) => (P * V) / (R * T),
    T: ({ P, V, n }, { R }) => (P * V) / (n * R),
  },
  domain: { P: positive, V: positive, n: positive, T: positive },
  validity: 'Dilute gases: particle size and intermolecular forces negligible.',
  derivedFrom: ['kinetic-pressure', 'equipartition'], // links to earlier equations
  examples: [
    {
      given: { n: 1, T: 273.15, P: 101325 },
      expect: { V: 0.022413969 },
      rtol: 1e-6,
      note: 'Molar volume at 0 °C, 1 atm',
    },
  ],
});
```

The same definition is used by:

- `<Equation id="ideal-gas-law" />`, which renders the LaTeX, makes each symbol
  hoverable and shows live values when bound to a simulation.
- Calculators ("solve for V") generated from the `solve` map.
- Simulation **theory overlays**, which compute the predicted value from the
  sim's other observables.
- Exercises, whose answers are computed through the registry (§6.4).
- **Auto-generated contract tests**: dimensions, examples, round-trip
  consistency, and agreement between the LaTeX and the code (§8.1).

When there is no closed form for an unknown, `solve` can omit it and the
registry falls back to a bracketed root finder (Brent's method) on the
residual.

### 3.4 Models and engines

There are two kinds of computation, both in `core` and both pure.

**Analytic models** evaluate closed forms and small numerical procedures: the
state of an ideal gas along a process, the efficiency of a cycle, the
multiplicity of an Einstein solid, a van der Waals isotherm with Maxwell
construction, a blackbody spectrum. They are cheap, so they run on the main
thread and are fully deterministic.

**Engines** step a state forward in time:

```ts
// packages/core/src/engines/engine.ts (abridged)
export interface Engine<P extends Record<string, number>, S, O extends Observables> {
  id: string;
  title: string;
  params: ParamSchema<P>; // drives auto-generated controls (§6.2)
  init(p: P, rng: Rng): S; // seeded → reproducible
  timestep(p: P): number; // s, for these parameters
  step(s: S, p: P, dt: number, rng: Rng): void; // mutates in place (hot loop, no allocation)
  observe(s: S, p: P): O; // SI, keyed by quantity id: { T, P, U, Q, W … }
  measure?(prev: O, next: O): Observables; // over an interval, e.g. pressure from impulse
  reconfigure?(s: S, prev: P, next: P, rng: Rng): boolean; // false → re-init
  cumulative?: readonly string[]; // running totals: recorded, never averaged
  actions?: Record<string, (s: S, p: P, rng: Rng, args?: readonly number[]) => void>;
  snapshot?(s: S): Float32Array; // render data; the buffer is transferred to the main thread
}
```

Observables are keyed by **quantity id**. That is what lets the UI line up
"what the simulation measured" with "what the equation predicts" without any
code specific to a concept.

### 3.5 Concepts

A concept is a unit of content with metadata that is checked at build time:

```ts
// frontmatter schema (Astro content collection, zod)
{
  id: 'ideal-gas-law',
  title: 'The ideal gas law',
  unit: 1,
  order: 6,
  prerequisites: ['pressure-from-collisions', 'temperature-kinetic-energy'],
  equations: ['ideal-gas-law'],
  engines: ['particle-lab'],
  objectives: ['Predict how P responds to changes in V, T, N', '…'],
  level: 'core' | 'deeper' | 'optional',
}
```

The build fails if:

- a prerequisite is missing,
- the concept graph has a cycle, or
- a page references an equation or engine that does not exist.

---

## 4. Simulation engines

Rather than one simulation per concept, there are **a few engines that grow**.
Each engine has extension points, so a new concept usually adds a component or
a preset to an existing engine instead of building a new simulation.

| Engine                            | Technique                                                                                                    | Introduced in           | Reused / extended in                                                                                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Particle Lab**                  | 2D molecular dynamics: soft disks (WCA → Lennard-Jones), velocity Verlet, cell lists, reduced units          | Kinetic theory (Unit 1) | Zeroth law (two chambers, diathermal wall), first law (piston + heat-bath walls), second law (free expansion, mixing), engines (microscopic cycle), real gases and condensation (LJ attraction), diffusion |
| **Process Explorer**              | Analytic ideal-gas state machine over P–V–T, legs of chosen process type                                     | First law               | Processes and heat capacities, entropy (T–S view), engines (cycle builder), real gases (vdW states)                                                                                                        |
| **Thermal Network**               | Lumped bodies and reservoirs joined by conductances. ODE `C_i dT_i/dt = Σ G_ij (T_j − T_i)`, solved with RK4 | Zeroth law              | Entropy production, Newton cooling, heat engines between finite reservoirs                                                                                                                                 |
| **Quanta Exchange / Monte Carlo** | Random exchange of quanta, exact multiplicities from log-gamma. Metropolis Monte Carlo for spins (Phase 3).  | Second law (counting)   | Boltzmann distribution, third law, paramagnet, Ising model                                                                                                                                                 |
| **Heat Grid**                     | 2D heat equation by finite differences (explicit with sub-stepping, or ADI/Crank–Nicolson)                   | Conduction (Unit 5)     | Thermal resistance, fins, transient cooling                                                                                                                                                                |
| **Radiation**                     | Planck spectrum, view factors (analytic)                                                                     | Radiation (Unit 5)      | Greenhouse toy model                                                                                                                                                                                       |

### 4.1 Particle Lab in detail

This is the backbone of the microscopic picture. The engine (`particle-lab`) comes from the
`@simengr/particle-lab` package since phase 3 of the engine move.

- **Dimension: 2D.** It is clearer to see, cheaper to compute, and the physics
  carries over as long as formulas are written for dimension _d_. Theory
  overlays always use the _d_ = 2 forms. The site says so explicitly: in 2D,
  `⟨KE⟩ = kT` per particle, and the speed distribution is
  `f(v) = (mv/kT)·exp(−mv²/2kT)`. An optional 3D view can come later.
- **Interactions.** WCA (purely repulsive, cut-off Lennard-Jones) for gases,
  full Lennard-Jones for real gases and phase separation. Velocity Verlet is
  symplectic, so energy drift stays bounded and is tested (§8). Cell lists keep
  force evaluation O(N).
- **Reduced units internally** (σ = ε = m = k_B = 1) for numerical stability,
  mapped to SI for display using argon parameters
  (σ ≈ 3.4 Å, ε/k_B ≈ 120 K, m ≈ 39.95 u).
- **Composable boundary components:**
  - `Wall.reflecting`: adiabatic, elastic.
  - `Wall.thermal(T)`: a heat bath. On collision, a particle's outgoing
    velocity is resampled from the wall's temperature, using the flux-weighted
    normal component and a Gaussian tangential component. The energy exchanged
    is tallied as **Q**.
  - `Piston(mass | prescribed motion)`: a moving wall. Collisions reflect in the
    wall's frame. The energy exchanged is tallied as **W**.
  - `Partition(removable | diathermal | permeable-to-species)`.
  - `Species` with different masses and colors, for mixing.
- **Energy ledger.** Because Q and W are tallied at the boundaries, the sim can
  show the first law _closing_. U changes by exactly what crossed the
  boundary, up to integrator error, and that is tested.
- **Measurement.** Pressure comes from wall momentum transfer. Averages are
  reported with error bars from block averaging, because successive samples are
  correlated. The wall impulse is smoothed by counting momentum in flight, which
  keeps the long-run value and makes the error bars about 3× tighter; they remain
  conservative ([spike 4](spikes/phase0.md#4-block-averaged-error-bars)).
- **Virial route.** The engine also integrates E_k + ½Σ r_ij·F_ij over time
  (trapezoid rule, observable `virialIntegral`), so `measure` reports `P2vir`,
  the bulk pressure, beside the wall pressure `P2` (and the raw `P2wall`). Its
  error bars are honest; the pages show it as a second route that must agree
  ([Phase 1 spike 1](spikes/phase1.md)). With periodic boundaries there are no
  walls and `P2` is the virial pressure.
- **What v1 implements** (Phase 1): reflecting, thermal (at `Tw`, heat tally
  `Q`) and periodic walls (minimum-image cell lists), one species with
  adjustable mass and diameter, and engine actions (`equalSpeeds`, `hotLeft`,
  `reverse`). Pistons, partitions and mixtures came with Unit 2, in a separate Piston Lab
  engine (§4.3). The timestep
  scales as `0.004·d·√m / √max(1, T*, T_w*)`; the runtime keeps simulated time
  per frame constant (`timeScale`, capped at 8× the steps), so a light, hot gas
  visibly moves faster than a heavy, cold one.
- **Snapshot format** (worker → main thread, one transferable `Float32Array`, like every
  engine's): a header `[L, n, T*, walls, d, m, hits, T_w*, g*, attraction]`
  (`SNAPSHOT_HEADER = 10`; Unit 4 added the last entry, §4.5), then
  `(x, y, vx, vy)` per particle, then `(x, y, Δp)` per wall hit since the last
  snapshot. Taking a snapshot consumes the hits. Decode it with
  `decodeParticleSnapshot`; the canvas turns hits into fading flashes.

### 4.2 Performance plan

- Engines that cost more than ~2 ms per frame run in a **Web Worker**. Each
  frame, the worker sends a compact `Float32Array` snapshot of positions and
  per-particle data to the main thread as a transferable buffer.
  `SharedArrayBuffer` is avoided, because it requires cross-origin isolation
  headers.
- A fixed physics timestep runs separately from the render rate, and the
  worker does several sub-steps per frame.
- Targets, to be checked in the Phase 0 spike: about 2,000 particles at 60 fps
  in Canvas 2D on a mid-range laptop. The particle count drops automatically
  on low-power devices.
- Simulations pause when off-screen (IntersectionObserver), when the tab is
  hidden, and when `prefers-reduced-motion` is set (with a play button).
- The engine interface is plain TS and typed arrays, so a hot engine can later
  be replaced by a Rust/WASM build without changing the UI.

---

### 4.3 Unit 2 engines (Phase 2)

- **Piston Lab** (`piston-lab`, from the `@simengr/piston-lab` package since phase 3 of the
  engine move). The Particle Lab's physics in a cylinder of fixed width
  (60σ) whose top is a piston. Setting the height `H` (20σ–100σ) makes the piston glide there
  at speed `u`; a particle reflects in the piston's frame, so the work is tallied collision by
  collision as **W**. The fixed walls are reflecting or thermal (`Tw`, heat tally **Q**). A
  `partition` at mid-width is none, adiabatic or diathermal; a diathermal partition has a small
  heat capacity of its own and passes heat by resampling velocities at its temperature. The
  `removePartition` action gives free expansion and mixing; `leftOnly` starts the gas in the
  left chamber; `species` puts a second gas (mass `mB`) on the right. The ledger closes:
  E_gas + E_partition changes by Q + W up to integrator error, and that is tested. It is a
  separate engine so Unit 1's tested pressure measurements (square box, fixed walls) stay
  unchanged. Snapshot: `Float32Array` header `[W, Y, n, walls, partition, hits, Tw, Hmax, T,
target, Tp, U]` (`PISTON_SNAPSHOT_HEADER = 12`), then `(x, y, √m·vx, √m·vy, species)` per
  particle, then `(x, y, Δp)` per wall hit; decode with `decodePistonSnapshot`.
- **Thermal Network** (`thermal-network`, from the `@simengr/thermal-network` package since
  phase 2 of the engine move). Bodies A, B and an optional C with constant heat
  capacities, joined by contacts of conductance `G`, in four layouts: pair, chain, thermometer
  (C touches A or B; action `moveThermometer`) and triangle. Classical RK4 moves heat between
  pairs at every stage, so Σ C_i T_i is conserved to rounding and the heat through each contact
  is tallied with the same weights. Entropy needs no tally: ΔS_i = C_i ln(T_i/T_i0). Snapshot:
  `[layout, thermoAt, T_A, T_B, T_C, C_A, C_B, C_C, flow_AB, flow_BC, flow_AC, T0_A, T0_B,
T0_C]`; decode with `decodeNetworkSnapshot`.
- **Quanta Exchange** (`quanta-exchange`, from the `@simengr/quanta-exchange` package since
  phase 3 of the engine move). Two modes. _Solids_: Einstein solids A and B (`NA`,
  `NB` oscillators) sharing `q` quanta of size `eps`. Each step picks an oscillator at random;
  if it holds a quantum, one hops to a random oscillator, in the same solid or, with `contact`,
  in either. Hops and their reverses are equally likely, so every microstate is equally likely
  in the long run. `startA` is the share of quanta that starts in A; the `gather` action puts
  them all back. _Urn_: the Ehrenfest urn, `balls` balls with a share `startL` starting on the
  left; each step moves a random ball. Time counts steps. Observables include
  ln Ω for each part and the whole (from log-gamma, exact for any size), the deficit from the
  most probable macrostate, and each solid's temperature from its energy. Snapshot: header
  `[mode, NA, NB, q, qA, NL, mostProbable, 0]`, then the quanta per oscillator (or each ball's
  urn, 0 = left); decode with `decodeQuantaSnapshot`. With a small A against a big B (up to
  1000 oscillators) the histogram of q_A is the canonical distribution of 3.1, which the view
  overlays with `boltzmann` (and plots on a log axis with `log`).
- **Process Explorer and Cycle Builder** are not stepped engines: they evaluate the analytic
  ideal-gas model (`models/ideal-gas-process.ts`) in the browser. A path is a list of legs
  (isochoric, isobaric, isothermal, adiabatic) given by their final T or V; `applyStep` and
  `buildPath` turn them into states with Q, W, ΔU and ΔS per leg. The cycles (Carnot, Otto,
  Diesel, Brayton, Stirling with optional regenerator) are built the same way, and
  `reverseCycle` runs one backwards as a refrigerator or heat pump.

### 4.4 Unit 3 engines and widgets (Phase 3)

- **Monte Carlo** (`monte-carlo`, from the `@simengr/monte-carlo` package since phase 3 of
  the engine move). An L × L square lattice (8–128, periodic edges) of spins
  s = ±1 with energy E = −J Σ⟨ij⟩ s_i s_j − h Σ s_i (`model` ising) or −h Σ s_i alone
  (`model` paramagnet), at temperature `kT` (in units of J). One step is one sweep: N
  attempts, each picking a random site and flipping it with the Metropolis probability
  min(1, e^{−ΔE/k_BT}), read from a table of the ten possible (spin, neighbour-sum) cases.
  E and M are updated incrementally. `start` is random or all up; actions `allUp`,
  `randomize`, `flipAll`. Observables: m, |m|, m², e, e², the acceptance rate and the share of
  up spins, so running averages give C = N(⟨e²⟩ − ⟨e⟩²)/(k_BT)² and
  χ = N(⟨m²⟩ − ⟨|m|⟩²)/k_BT. Changing `L` or `start` restarts; `kT` and `h` change live.
  Snapshot: header `[L, J, kT, h, m, e, t, acceptRate]` (`MC_SNAPSHOT_HEADER = 8`), then the
  spins; decode with `decodeMonteCarloSnapshot`. `measureAt` (equilibrate, then measure at one
  temperature) drives the `IsingScan` widget and the Onsager tests.
- **Particle Lab gravity.** Parameter `g` (m/s², with walls only) adds −mg to each disk's
  acceleration and m g y to the potential energy, so the energy ledger still closes with
  reflecting walls. The timestep treats m g L as an extra temperature so a disk falling the
  whole box stays stable. Observable `yMean`; `DensityProfile` pools heights from snapshots.
- **Analytic models** (`models/stat-mech.ts`, exported as `statMech`): the canonical ensemble
  over any list of levels, two-level, oscillator, rotor, diatomic, Einstein and Debye solids,
  the paramagnet (canonical and by exact counting), Onsager's energy and Yang's magnetization,
  exact Ising enumeration for small lattices, and the barometric and reservoir distributions.
  The widgets `LevelDiagramEditor`, `DiatomicCurves`, `SolidCurves` and
  `ParamagnetExplorer` evaluate them in the browser.
- **Statistics:** `chiSquaredTest` (Pearson, merging sparse bins) with the regularized
  incomplete gamma function `gammaQ` for its p-value.

### 4.5 Unit 4 models and widgets (Phase 4)

- **Particle Lab attraction.** Parameter `attraction` (0 or 1, default 0 so Unit 1 is
  unchanged) replaces the WCA pair potential with Lennard-Jones truncated at `LJ_CUTOFF` = 2.5 d
  and shifted to zero there. The cell list is sized from the cutoff, so each step stays O(N).
  Switching it mid-run keeps the velocities and recomputes forces. It is carried in the
  observables and as the tenth snapshot header entry (`SNAPSHOT_HEADER = 10`).
  `particleLabPressureTheory({ …, attraction: true })` uses the truncated-LJ B₂, and the view's
  `compressibility` option shows Z = PA/(Nk_BT) beside that prediction.
- **Real-gas models** (`models/real-gas.ts`, exported as `realGas`). Reduced van der Waals:
  `reducedPressure`, `reducedVolumes` (the three roots are bracketed between the spinodal
  points, because the cubic is badly conditioned at low pressure), `spinodal`, `coexistence`
  (Brent on the equal-area condition, cached), `saturationTemperature`, `reducedGibbs`,
  `reducedEntropy`, `isobarPhases`. SI: `SUBSTANCES` (CRC a and b, NIST critical points),
  `vdwPressure`, `vdwCritical`, `vdwMolarVolumes`, `vdwSecondVirial`. Lennard-Jones:
  `ljPotential`, `ljSecondVirial` (2D or 3D, optionally truncated), `ljBoyleTemperature`. A
  one-mole fluid model `{ a, b, c_V }` with `potentials` (U, H, F, G) and `maxwellRelations`
  (each side by independent finite differences), and `legendre` (golden-section minimization
  of f(x) − px). `numerics/roots` gained `cubicRealRoots`.
- **Widgets:** `LegendreExplorer`, `PotentialChooser`, `MaxwellRelations` (with
  `ThermodynamicSquare`), `VdwExplorer`, `PhaseDiagram`. All evaluate the models in the
  browser; component tests check their readouts against the models.

### 4.6 Unit 5 engines and widgets (Phase 5)

- **Heat Grid** (`heat-grid`, from the `@simengr/heat-grid` package since phase 2 of the
  engine move). A finite-volume grid of nx × ny cells (ny = 5nx/8)
  across a plate `size` wide, per metre of depth. Each cell has a material (`HEAT_MATERIALS`:
  air, foam, wood, water, brick, glass, steel, aluminium, copper) and a kind (free, held hot,
  held cold). Faces conduct with the harmonic mean of the two cells' conductivities; edges are
  insulated, held at T₀ or cooled by convection with `hconv`. A step is explicit in flux form,
  subcycled so each substep stays below the stability limit; the nominal timestep is
  0.15 h²/α_max of the scene's materials, so `timeScale` speeds up the slower scenes. Scenes:
  pulse, slab, series, parallel, block, blank. Observables include the heat flows through
  heaters, coolers and edges, their running totals and an energy balance that closes to
  rounding, plus the spread ⟨r²⟩ of the excess temperature. Actions: `paint` and `equalize`.
  The snapshot carries an eight-number header, the temperatures and a code per cell
  (`decodeHeatGridSnapshot`). `HeatGridView` draws the heat map, brushes, a probe, the energy
  ledger and the middle-row profile against the steady resistance-network profile.
- **Action arguments.** Engine actions take an optional `args: readonly number[]`; the worker
  protocol, `SimHost`, stores and the driver pass them through. Painting sends
  `[i, j, radius, tool, value]`.
- **Particle Lab tracer.** Each particle keeps an unwrapped displacement (periodic jumps are
  undone), giving the observables `msd` and `tMsd`; the action `markOrigin` (also run on
  reconfigure) restarts the measurement.
- **Heat-transfer models** (`models/heat-transfer.ts`, exported as `heatTransfer`): conduction
  resistances and the heat kernel; `slabSolution` (Brent on ζ sin ζ − Bi cos ζ) for exact slab
  cooling beside `newtonCooling`; `planckExitance`, `bandFraction` (series for large x, Gauss–
  Legendre otherwise), `peakWavelength`, `smallBodyExchange`, `parallelPlatesFlux`,
  `blackbodyColor` (CIE fit to sRGB); `einsteinD`, `stokesDrag`, `ornsteinFurthMsd`,
  `langevinMsd` (BAOAB).
- **Widgets:** `CoolingExplorer`, `PlanckExplorer`, `RadiativeExchange`, `RandomWalk`,
  `BrownianMsd`. Component tests check their readouts against the models.

### 4.7 Unit 6 models, engine additions and the Sandbox (Phase 6)

- **Fluid property tables** (`models/data/fluid-tables.ts`, generated by
  `tools/fluid-tables/generate.py` with CoolProp; do not edit by hand). For water and R-134a:
  saturation knots uniform in u = √(1 − T/T_c) (h and s interpolated against u; ln P and ln v
  against 1/T, where they are nearly linear), and a superheated-vapour grid of pressures (log-
  spaced, then linear towards P_c) by superheat ΔT = ΔT_max·w³. Values are stored to six
  significant figures (about 36 KB gzipped, loaded only by pages that use them).
  `fluid-reference.ts` holds CoolProp states and cycles the tests compare against.
- **Real fluids** (`models/real-fluids.ts`, a separate entry `@thermo/core/real-fluids` kept out
  of the main barrel; the UI's `RankineCycle` and `RefrigerationCycle` load it lazily): `saturation`,
  `saturationTemperature`, `vapourState`, `liquidState` (first order in P − P_sat with the
  expansivity of the saturated liquid), `mixtureState`, `stateFromPH`/`stateFromPS`, `dome`,
  `isobar`, `rankineCycle` and `vaporCompressionCycle`. Interpolation is cubic Hermite with
  three-point slopes (`numerics/interp.ts`).
- **Fluctuations** (`models/fluctuations.ts`): `trapWork` (stiffness or drag protocols, exact
  relaxation between jumps, work as the energy jump at fixed position), `jarzynskiEstimate`,
  `workStats`, `dragWorkStats`, `quenchWorkDensity`, `density`.
- **Information** (`models/information.ts`): binary entropy, `landauerBound`, Szilard work and
  cycles, and `eraseBits`, overdamped Langevin erasure in a double well (lower, tilt, raise,
  untilt).
- **Heat Grid entropy.** Each face's flow F adds F(1/T_b − 1/T_a) to S_gen; flows through held
  cells and edges count towards S_export. Observables `Sgen`, `Sexport`, their totals and
  `entropyBalance`; `entropyProductionMap(snapshot)` gives the local rate per unit volume. The
  snapshot is unchanged.
- **Maxwell's demon** (Piston Lab `partition = PARTITION.demon`, threshold `Td`). Each arrival at
  the door costs the demon one bit; the door opens for fast particles going right and slow ones
  going left, if the particle overlaps no one on either side. Observables `bits`, `passes`,
  `dSgas` (from the chambers' ideal-gas entropies) and `Sdemon` = bits·k_B ln 2.
- **Sandbox** (`ui/src/sim/Sandbox.tsx`): an engine picker over every engine, its view options
  as checkboxes, its button actions, and any observable plotted with `TimeSeries`. The URL holds
  `lab`, `view`/`hide`, `plot` and the sim's own `<engine>.<param>` keys, so a link rebuilds the
  setup and the run.
- **Widgets:** `RankineCycle`, `RefrigerationCycle`, `JarzynskiLab`, `SzilardEngine`,
  `ErasureLab` (chunked between frames). Component tests compare their readouts with the models.

## 5. Concept page anatomy

Each concept lives in a folder:

```
apps/site/src/content/concepts/1-6-ideal-gas-law/
├─ index.mdx           # narrative + embedded components (frontmatter = concept metadata)
├─ demos/              # concept-specific compositions of shared viz components
├─ exercises.ts        # parametrized exercises (§6.4)
└─ concept.test.ts     # concept-level checks, e.g. the guided experiments' claims hold
```

Reusable physics (equations, models, engines) goes in `packages/core`. A
concept folder only _composes_ them, so the next concept can reuse them too.

Pages follow a predict → observe → explain rhythm:

1. **Header.** Title, prerequisite chips (each with a hover recap), objectives,
   estimated time.
2. **Phenomenon first.** A short demo that raises a question before any math.
3. **Explanation with live equations.** Symbols are linked to the demo:
   hovering _V_ in the equation highlights the _V_ slider and the _V_ axis.
4. **Derivation.** Step by step and collapsible, with a short reason for each
   step. It links to earlier equations it uses (`derivedFrom`).
5. **Simulation lab.** Controls, instruments and a **theory overlay**
   (measured vs predicted), plus guided experiments: "Predict what happens to
   P if you halve V at constant T. Now try it."
6. **Exercises.** Parametrized and checked automatically, with unit-aware
   answers and hints.
7. **Verified.** A panel listing the automated checks behind this page, with
   links to the test source and their pass status from the last build.
8. **Summary card.** This card is reused as the `<Recall>` widget on later
   pages.
9. **Onward.** "Leads to" chips for the concepts that list this one as a
   prerequisite, then a Previous / Next pager in reading order (by concept
   number, crossing into the next unit), so every page links to the one after
   it whatever the prerequisite graph says. Both come from the page template.

Example authoring:

```mdx
---
id: ideal-gas-law
title: The ideal gas law
unit: 1
prerequisites: [pressure-from-collisions, temperature-kinetic-energy]
equations: [ideal-gas-law]
engines: [particle-lab]
---

import { Equation, Sim, Derivation, Exercise, Recall, Verified } from '@thermo/ui/content';

<Recall concept="pressure-from-collisions" />

<Sim
  id="lab"
  engine="particle-lab"
  preset="ideal-gas/box"
  controls={['N', 'T', 'A']}
  instruments={['manometer', 'thermometer', 'speed-histogram']}
  overlay="ideal-gas-law"
/>

Combining the two results, the pressure is fixed by just N, T and the area:

<Equation id="ideal-gas-law" bind="lab" />

<Derivation from={['kinetic-pressure', 'equipartition']} />
<Exercise id="tire-on-a-cold-morning" />
<Verified concept="ideal-gas-law" />
```

---

## 6. UI layer (`packages/ui`)

### 6.1 Visual grammar

Concepts build on each other visually as well, so the visual encoding is fixed
site-wide and defined as design tokens:

| Meaning               | Encoding                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Temperature           | One perceptually uniform, colorblind-safe sequential colormap (cold → hot) on particles, bodies, grids and isotherms |
| Heat **Q**            | One accent color and a wavy arrow, always                                                                            |
| Work **W**            | A second accent color and a straight arrow, always                                                                   |
| Internal energy **U** | A third color, drawn as a "tank" bar in the energy ledger                                                            |
| Entropy **S**         | A fourth color, used on T–S diagrams and entropy meters                                                              |
| Boundaries            | Adiabatic = thick hatched; diathermal = thin solid; permeable = dashed; movable = with a handle                      |
| Theory vs measurement | Theory = smooth line; measurement = points with error bars                                                           |

### 6.2 Parameters and controls

Engines and models declare a `ParamSchema`:

```ts
{ key: 'T', quantity: 'T', min: 50, max: 2000, default: 300, scale: 'log', step: 1 }
```

A spec may also give `options` (a select, e.g. wall modes), `relevantWhen` (a control shown
only when another parameter has one of some values, e.g. the wall temperature for thermal
walls), `symbol` (LaTeX, when it differs from the quantity's) and `label`. `quantity` is
optional for parameters that are not physical quantities.

From this schema the UI generates:

- labelled, unit-aware sliders and number inputs, with keyboard support,
- reset-to-default buttons,
- **URL serialization** (`?T=600&V=2.0&seed=42`), so any experiment state can be
  shared and reproduced exactly,
- **presets** ("isothermal compression", "free expansion").

### 6.3 Components

| Group       | Components                                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Math        | `Equation` (static or live-bound), `Derivation`, `SymbolTip`, `Calculator` (generated from `solve`)                                    |
| Simulation  | `Sim` (host + controls + canvas + instruments), `ParticleCanvas`, `GridCanvas`, `NetworkView`                                          |
| Instruments | `Thermometer`, `Manometer`, `EnergyLedger`, `Histogram` (with theory curve), `TimeSeries`, `StateTrace` (live path on a PV/TS diagram) |
| Diagrams    | `PVDiagram` (draggable state points, shaded work area), `TSDiagram`, `PhaseDiagram`, `CycleBuilder`, `SankeyEnergy`                    |
| Learning    | `Recall`, `Exercise`, `Predict` (commit a prediction before revealing), `Verified`, `ConceptMap`                                       |

Built so far (Phase 1): `Equation`, `Calculator`, `Sim`, `ParticleCanvas`, the thermometer and
manometer, `SpeedHistogram`, `TimeSeries`, `PressureOverlay`, `IsothermExplorer`, `Recall`,
`Exercise`, `Verified`, `ConceptMap` and `MarkUnderstood`, plus Unit 0 toolkit widgets
(`UnitConverter`, `DimensionGame`, `CollisionSandbox`, `DiceSampler`, `BoundaryExplorer`).
Phase 2 added the views for its engines (`PistonLabView` with `EnergyLedger`, `NetworkView`
with an entropy meter, `QuantaExchangeView` with a macrostate histogram), `ProcessExplorer`
and `ProcessDiagrams` (P–V and T–S), `CycleBuilder`, `EnergySankey` and `EinsteinCurves`.

### 6.4 Exercises

Exercises are parametrized, and their answers come from the registry. An answer
key can never disagree with the equations, because it _is_ the equations:

```ts
export const tireOnAColdMorning = defineExercise({
  id: 'tire-on-a-cold-morning',
  params: { P1: range(200e3, 260e3, 'Pa'), T1: range(288, 303, 'K'), T2: range(258, 278, 'K') },
  prompt: ({ P1, T1, T2 }) => md`A tire at ${P1} and ${T1} cools overnight to ${T2} …`,
  answer: ({ P1, T1, T2 }) => idealGasLaw.solve.P({ V: 1, n: (P1 * 1) / (R * T1), T: T2 }, { R }),
  unit: 'kPa',
  tolerance: { rel: 0.01 },
  hints: ['Which quantities stay fixed?', 'Write PV = nRT for both states and divide.'],
});
```

Answers are parsed with units ("233 kPa", "2.33 bar"), converted, and checked
within the tolerance.

---

## 7. Runtime layer (`packages/runtime`)

- **From `@simengr/runtime`** since phase 3 of the engine move: the driver, `SimHost`, the
  worker protocol and `Estimator`. `@thermo/runtime` re-exports them, names engines by id, and
  serves the six engines from its worker entry.
- **SimHost** wraps an engine:
  `play / pause / step / reset(seed) / setParams / dispatch(action) / subscribe(frame)`.
  It runs the engine on the main thread or in a worker, as configured; the API
  is the same either way.
- **Recorder.** Ring buffers of observables for time-series plots. Running
  statistics (mean, standard error by block averaging, from `Estimator`). **Export to CSV**, so
  learners can analyze the data themselves.
- **Stores.** Nanostores keyed by sim id. `<Equation bind="lab">` subscribes to
  the same store as `<Sim id="lab">`. Each channel carries params, status, the
  latest readout (observables and running averages), the recorded series and the
  latest snapshot; commands include `action` and `resetAverages` ("Restart
  averages", so a warm-up does not bias the means).
- **Determinism.** Each sim gets a seeded PRNG (e.g. xoshiro128**) and a fixed
  `dt`, so a URL with a seed reproduces a run exactly. Tests rely on this.

---

## 8. Testing strategy: the laws as executable checks

"Testable" here means two things: the project's code is tested, and the
learner can test the math on the page. Both use the same machinery.

### 8.1 Equation contract tests (generated for every registry entry)

1. **Dimensional covariance.** Pick random scale factors for the SI base units.
   Rescale every input and injected constant according to its dimension. The
   output must then rescale according to _its_ declared dimension. Any
   dimensionally inconsistent formula fails this test, with no symbolic
   algebra needed. This is why constants are injected rather than imported.
2. **Worked examples.** Every `examples` entry is asserted. These are the same
   examples shown on the page.
3. **Round-trip consistency.** For random inputs in the domain, solve for X,
   then substitute back and solve for Y. The original Y must come back.
4. **LaTeX ↔ code agreement.** Optional; feasibility is checked in Phase 0.
   Parse the displayed LaTeX with a LaTeX→expression evaluator (e.g. CortexJS
   Compute Engine), evaluate it at random points, and compare with the TS
   solver. This guarantees the math shown on screen is the math that runs.

### 8.2 The laws as property-based tests

Each law is written as an invariant and checked by fast-check over random
systems and processes:

| Law / principle   | Property                                                                                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zeroth law        | Any connected thermal network converges to one temperature, `T_f = ΣC_iT_i / ΣC_i`. Equilibrium is transitive.                                                                                                    |
| First law         | For every Process Explorer leg, `ΔU = Q + W` (to machine precision). In the Particle Lab, the energy ledger closes within the integrator tolerance.                                                               |
| Second law        | Total entropy change ≥ 0 for every irreversible process the explorers can generate. No cycle the Cycle Builder can produce beats `1 − T_c/T_h`. Heat never flows unaided from cold to hot in the Thermal Network. |
| Third law         | Einstein solid `C_V → 0` and `S → 0` as `T → 0`.                                                                                                                                                                  |
| State functions   | ΔU and ΔS around any closed cycle are 0. Q and W generally are not.                                                                                                                                               |
| Maxwell relations | Mixed partial derivatives agree, checked by finite differences on the ideal and van der Waals models.                                                                                                             |

Sign convention shown here: W is the work done _on_ the system (see
[`decisions.md`](decisions.md#d7-sign-convention-for-work)).

### 8.3 Numerical and statistical tests

- **Integrators.** Measured convergence order (RK4 → 4, Verlet → 2). Bounded
  energy drift over long runs.
- **PDE solvers.** The heat grid matches analytic solutions (a Gaussian
  spreading, separable modes), and the error shrinks as the grid is refined.
- **Emergent statistics with fixed seeds:**
  - Particle Lab speeds pass a Kolmogorov–Smirnov test against the 2D
    Maxwell–Boltzmann distribution.
  - Measured pressure agrees with `NkT/A` (plus the excluded-area correction)
    within the standard error.
  - Metropolis Ising magnetization collapses near the Onsager
    `T_c = 2J / (k ln(1+√2)) ≈ 2.269 J/k`.
- **Seeds.** Fixed seeds in CI keep the tests deterministic. A nightly job
  repeats them with random seeds and tracks the failure rate, to catch
  tolerances set too tight.

### 8.4 Reference data

Model outputs are compared with published values: van der Waals critical
constants, gas heat capacities, NIST data for real gases (later), and blackbody
spectral peaks. Each reference is cited in the test.

### 8.5 Content and UI

- **Content integrity** (`tools/`): concept graph is a DAG, all ids resolve,
  every page builds, every equation used on a page is registered.
- **Playwright:** every concept page loads, sims start, controls change
  observables, there are no console errors, and **axe** reports no
  accessibility violations.
- **Visual regression** on core diagrams.

### 8.6 Surfacing tests to learners

CI writes a test report (per concept: the checks it covers, pass/fail, links
to source) into the build. The `<Verified>` panel renders it, so a learner can
see that, for example, "this page's ideal gas law is checked by 9 tests,
including a molecular-dynamics run that reproduces it to within 1.2 %". The
worked examples, the exercise answers and the theory overlays all go through
the same tested registry.

---

## 9. Cross-cutting concerns

- **Accessibility.**
  - All controls are reachable by keyboard.
  - Colormaps are safe for colorblind readers, and a second encoding (shape,
    pattern) backs up color where it matters.
  - Sims can be paused, and they announce key state changes in text
    (`aria-live`).
  - KaTeX outputs MathML.
  - Reduced motion is respected.
- **Performance budgets.**
  - About 50 KB of JS on a text-only page.
  - Sims are lazy-loaded (`client:visible`), with a per-engine bundle budget
    checked in CI.
  - Lighthouse runs in CI on representative pages.
- **Progress.** Concept completion and exercise state are kept in
  `localStorage`, with no accounts at first. The concept map shows progress
  and suggests the next concept whose prerequisites are done.
- **Physics review.** Each concept PR cites references (e.g. Schroeder,
  _An Introduction to Thermal Physics_; Callen; Kittel & Kroemer; Çengel &
  Boles for engineering cycles). Changes to equations and engines need their
  tests to pass and a reviewer to sign off on the physics.
- **CI (GitHub Actions).** Lint → typecheck → unit/property tests →
  content-integrity → site build → Playwright smoke + axe → deploy preview.
  Then a nightly job with random seeds.
