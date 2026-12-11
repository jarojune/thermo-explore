# Authoring guide

How to add physics and content so it is rendered, reused and tested automatically.

## Add a quantity

Quantities live in `packages/core/src/quantities/quantities.ts`. Each one has an id, a LaTeX
symbol, an SI dimension and unit, display units, a description and a `typical` range (used
to sample random test inputs). Check the glossary first: reuse an existing quantity rather
than adding a near-duplicate.

## Add an equation

1. Define it with `defineEquation` in the unit module it belongs to
   (`packages/core/src/equations/unitN-*.ts`), then add it to that module's ordered
   `UNITN_EQUATIONS` list. A test fails if you forget.
2. Give:
   - `symbols`: local name → quantity id. Use the long form for a role-specific LaTeX or
     name (`T_h`, "Hot reservoir temperature") or for quantities that can be negative
     (`signed: true`).
   - `constants`: ids from `constants.ts`. Solvers receive constants as their second
     argument. **Never import constants inside a solver**: the dimensional test rescales
     the injected values.
   - `solve`: closed forms for whichever symbols have them. Symbols without one are solved
     numerically.
   - `validity`, `derivedFrom`, and at least one worked `example` whose expected value comes
     from an independent source (a reference, a hand calculation, or a separate script).
   - `sample` if random inputs need constraints (e.g. `T_c < T_h`).
3. Run `pnpm test`. The contract suite checks the new equation automatically:
   - **examples:** the worked examples reproduce,
   - **round trip:** solving for any symbol from the others recovers it,
   - **dimensions:** rescaling the SI base units rescales every solver's output correctly.

## Add a concept page

1. Create `apps/site/src/content/concepts/<n>-<m>-<slug>/index.mdx` with frontmatter:
   `id`, `number`, `title`, `unit`, `summary`, `status`, `prerequisites`, `equations`,
   `engines`, `objectives`, and optionally `toolkit` (Unit 0 pages the reader may want to
   refresh; they are linked at the top of the page and drawn on the concept map). The schema
   lives in `apps/site/src/content.config.ts`.
2. Write the narrative in MDX. Use `<Tex tex="..." />` for inline math and
   `<Tex display tex="..." />` for displayed math. Do not put LaTeX in frontmatter, which is
   plain text.
3. Equations listed in `equations` are rendered at the end of the page from the registry,
   with their symbols, validity and worked examples. To show one in the middle of the text,
   use `<EquationCard id="..." />`.
4. Add interactive components from `@thermo/ui` (see below).
5. Cite your sources in `references` (see [References](#references) below). A published page
   needs at least two.
6. Run `pnpm check:content`. It checks that prerequisites exist, come earlier in the
   curriculum and form no cycles, that every equation and engine id resolves, that
   `toolkit` ids are Unit 0 concepts, and that references are complete (see below).

## Interactive components

React components from `@thermo/ui` are islands. Give each one a `client:visible` directive so
it hydrates when scrolled into view. All values in props are SI unless a prop says otherwise.
[`1-6-ideal-gas-law/index.mdx`](../apps/site/src/content/concepts/1-6-ideal-gas-law/index.mdx)
uses all of them.

```mdx
import { Sim, Equation, PressureOverlay, Calculator, Exercise } from '@thermo/ui';

<Sim
  client:visible
  id="lab"
  engine="particle-lab"
  presets={[{ label: 'Hot', values: { T: 900 } }]}
/>
<Equation client:visible id="ideal-gas-law-2d" bind="lab" check="P" />
<PressureOverlay client:visible bind="lab" />
<Calculator client:visible id="ideal-gas-law" solveFor="V" />
<Exercise client:visible id="heated-cylinder" />
```

| Component              | What it does                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<Sim>`                | Runs an engine (in a Web Worker when available) with its view, instruments, transport buttons, generated controls and CSV export. `id` names the sim's channel and its URL keys (`lab.T=450`). `params` and `presets` use each control's display unit (nm, K …).                                                                                                 |
| `<Equation>`           | A registry equation with symbol tooltips and a symbol table. With `bind`, symbols show live values from that sim; with `check`, the measured value of that symbol is compared with the equation's prediction.                                                                                                                                                    |
| `<PressureOverlay>`    | Measured pressure with error bars against the ideal gas law and the excluded-area correction; records measurements.                                                                                                                                                                                                                                              |
| `<IsothermExplorer>`   | Analytic P–V isotherms from the registry's ideal gas law.                                                                                                                                                                                                                                                                                                        |
| `<Calculator>`         | A calculator generated from any registry equation, with unit-aware inputs.                                                                                                                                                                                                                                                                                       |
| `<Exercise>`           | A parametrized exercise from the exercise registry (`packages/core/src/exercises`).                                                                                                                                                                                                                                                                              |
| `<SpeedHistogram>`     | Particle Lab speeds pooled over recent snapshots against the 2D Maxwell–Boltzmann curve at the measured temperature, with v_p, ⟨v⟩ and v_rms marked.                                                                                                                                                                                                             |
| `<TimeSeries>`         | Live plot of observables or running averages: `series={[{ key: 'T', label: 'gas' }]}`, `unit` (`'1'` for a pure number), optional `refs` (horizontal reference lines) and `zero`. `timeUnit` sets the time axis (default ns; s for the Thermal Network and Quanta Exchange) and `timeLabel` replaces its label (e.g. `"exchanges"`).                             |
| `<ProcessExplorer>`    | Ideal-gas paths built from legs (constant volume, pressure or temperature, or no heat), on P–V and T–S, with a per-leg Q/W/ΔU/ΔS table and the whole-path ledger. Props: `presets` (`{ label, steps: [{ kind: 'isothermal', to: 40 }] }`, `to` in K or L), `start` (`{ T, V, n }`), `gas`, and `compare` to show two presets side by side instead of the editor. |
| `<CycleBuilder>`       | Carnot, Otto, Diesel, Brayton and Stirling cycles with sliders, P–V and T–S loops, a Sankey diagram and the efficiency against the Carnot bound; Carnot and Stirling can run backwards (refrigerator and heat pump COPs). Props: `cycles`, `initial`, `gas`, `allowReverse`.                                                                                     |
| `<EinsteinCurves>`     | Einstein-solid heat capacity and entropy against T, with sliders for T and the quantum size and a table of successive halvings of T (third law). Props: `epsMeV`, `T`.                                                                                                                                                                                           |
| `<DensityProfile>`     | Particle Lab density against height, pooled over snapshots, against the barometric formula at the measured temperature (use with `g` > 0). Props: `bind`, `bins`, `pool`.                                                                                                                                                                                        |
| `<LevelDiagramEditor>` | Draw energy levels (drag, arrow keys or the table) and see Z, populations, ⟨E⟩ (with −∂ln Z/∂β), C, S and F, plus ⟨E⟩(T) and C(T). Props: `initial` (`two-level`, `three-level`, `ladder`, `degenerate`, `rotor`), `kT`.                                                                                                                                         |
| `<DiatomicCurves>`     | C_V of a diatomic gas against T with translation, rotation and vibration bands. Props: `gas` (`H2`, `HCl`, `N2`, `O2`), `T`.                                                                                                                                                                                                                                     |
| `<SolidCurves>`        | Einstein against Debye heat capacity for an element, linear and log–log with the T³ law. Prop: `element` (`Pb`, `Au`, `Ag`, `Cu`, `Al`, `Fe`, `C`).                                                                                                                                                                                                              |
| `<ParamagnetExplorer>` | Exact S(U) and T(U) for N spins (negative temperatures past the midpoint), and tanh against Curie's law. Props: `N`, `Nup`.                                                                                                                                                                                                                                      |
| `<IsingScan>`          | Heats one Ising lattice from k_BT = J to 4J on a button press, plotting ⟨\|m\|⟩ and C against Yang and Onsager. Props: `L` (16, 32, 64), `equilibrate`, `measure`.                                                                                                                                                                                               |
| `<LegendreExplorer>`   | U(S) of a mole of ideal gas with the tangent of slope T; its intercept is F = U − TS, found by numerical minimization. Prop: `T`.                                                                                                                                                                                                                                |
| `<PotentialChooser>`   | Pick what is held fixed (S,V / S,P / T,V / T,P) and see which potential is a minimum and its differential.                                                                                                                                                                                                                                                       |
| `<MaxwellRelations>`   | The thermodynamic square and the four Maxwell relations, both sides by finite differences, for an ideal or van der Waals fluid. Props: `model` (`ideal`, `Ar`, `CO2`), `T`, `V` (L/mol).                                                                                                                                                                         |
| `<VdwExplorer>`        | Reduced van der Waals isotherms against the ideal gas, with the equal-area trial-pressure slider, Z at a state point and SI values for six gases. Props: `t`, `substance`.                                                                                                                                                                                       |
| `<PhaseDiagram>`       | The van der Waals P–T coexistence curve with the Clausius–Clapeyron tangent, and liquid and gas G(T) crossing on an isobar. Prop: `p`.                                                                                                                                                                                                                           |
| `<CoolingExplorer>`    | Exact slab cooling (centre and mean) against the lumped model, with the Biot number. Props: `material` (Heat Grid id), `L` (half-thickness, m), `h` (W/(m²·K)).                                                                                                                                                                                                  |
| `<PlanckExplorer>`     | Planck spectrum on a log wavelength axis with Rayleigh–Jeans, the visible band, Wien's peak, the blackbody colour and the integral against σT⁴. Prop: `T`.                                                                                                                                                                                                       |
| `<RadiativeExchange>`  | Net flux between two grey plates, with an optional shield, against black plates. Props: `T1`, `T2`.                                                                                                                                                                                                                                                              |
| `<RandomWalk>`         | A lattice random-walk ensemble with ⟨r²⟩ against 4Dn and the spread against a Gaussian. Props: `walkers`, `speed`, `maxSteps`, `seed`.                                                                                                                                                                                                                           |
| `<BrownianMsd>`        | Langevin particles: ballistic then diffusive ⟨r²⟩ on log–log axes, D against k_BT/ζ. Prop: `seed`.                                                                                                                                                                                                                                                               |
| `<RankineCycle>`       | Water's Rankine cycle on a T–s diagram under the dome, with the state table and efficiency against Carnot. Props: `Pboiler`, `Pcondenser` (Pa), `turbineC` (°C), `etaTurbine`, `etaPump`.                                                                                                                                                                        |
| `<RefrigerationCycle>` | R-134a vapour-compression cycle on a log P–h chart with COP against Carnot. Props: `evaporatorC`, `condenserC` (°C), `etaCompressor`, `superheat`, `subcool` (K).                                                                                                                                                                                                |
| `<JarzynskiLab>`       | Work histograms of a bead in a stiffened or dragged trap, forward and reverse (Crooks), and the running Jarzynski estimate. Props: `runs`, `steps`, `seed`, `kind`, `duration`.                                                                                                                                                                                  |
| `<SzilardEngine>`      | One-molecule engine: partition position f, cycles run one or a hundred at a time, average work against kT·H(f). Props: `seed`, `fraction`.                                                                                                                                                                                                                       |
| `<ErasureLab>`         | Double-well bit erasure in chunks between frames: mean work against protocol time and kT ln 2, a trajectory, the potential by stage. Props: `seed`, `runs`, `chunk`, `duration`.                                                                                                                                                                                 |
| `<Sandbox>`            | Every engine with all its controls, view options and actions; plots any observable; the URL holds the setup. Use `client:only="react"`. Prop: `initial` (engine id).                                                                                                                                                                                             |
| `<EnergySankey>`       | A Sankey diagram of energy in and out of a device: `inputs`/`outputs` as `{ label, value, kind }` (`kind`: heat, cold, work), `device`, `title`.                                                                                                                                                                                                                 |
| `<EnergyLedger>`       | Bars for Q, W and ΔU with the first-law check (W is work done on the system): `Q`, `W`, `dU` in J, optional `unit`, `title`, `scale`, `reference` (total energy, J).                                                                                                                                                                                             |
| `<MarkUnderstood>`     | Already on every concept page; `<ConceptMap>` on `/map/` shows the result.                                                                                                                                                                                                                                                                                       |
| Toolkit widgets        | `UnitConverter`, `DimensionGame`, `CollisionSandbox`, `DiceSampler`, `BoundaryExplorer`: self-contained, no sim needed.                                                                                                                                                                                                                                          |
| `<Recall>`             | (Astro, from `src/components`) retrieval questions on earlier concepts, each linked to its source.                                                                                                                                                                                                                                                               |

More `<Sim>` props:

- `params` and `presets` are in each control's **display unit** (`H: 34.05` for 34.05 nm, not
  `3.405e-8`). A value outside the control's range would be clamped silently, so `<Sim>` logs a
  console error naming it, and the smoke tests fail on the page.
- A preset can `hold` a parameter at the sim's latest measurement (SI):
  `{ label: 'Hot walls, piston still', values: { walls: 1, Tw: 600 }, hold: { H: 'Y' } }` sets
  the Piston Lab's target height to where the piston is, so it stops.
- `stepsPerFrame` sets the pace: the Piston Lab pages use 480 so a push at 20 m/s takes about
  ten seconds rather than forty.
- `controls={['N', 'T', 'walls']}` picks and orders the generated controls (default: all).
  Controls with `relevantWhen` hide themselves when irrelevant.
- `actions={[{ name: 'equalSpeeds', label: 'Equal speeds' }]}` adds buttons that run engine
  actions (Particle Lab: `equalSpeeds`, `hotLeft`, `reverse`; others below).
- `view={{ arrows: true, track: true, flashes: false, toggles: false, virial: true }}`
  sets the view's options (Particle Lab: velocity arrows, a tracked particle, wall-hit
  flashes, the checkboxes for arrows and tracking, the virial pressure readout).
  Piston Lab: `ledger` (energy ledger, default on), `chambers` (one thermometer per chamber,
  automatic with a partition). Thermal Network: `entropy` (entropy meter), `ledger` (heat
  tally note). Quanta Exchange: `entropy` (ln Ω readout, default on), `histogram`
  (macrostate histogram against exact counting, default on), `boltzmann` (overlay the
  canonical distribution for a small solid against a big reservoir), `log` (log probability
  axis). Monte Carlo: `exact` (exact answers on the gauge and readout, default on),
  `fluctuations` (C and χ from fluctuations, default on). Heat Grid: `profile` (the
  middle-row profile against the steady resistance-network line, default on), `brushes` (the
  painting tools, default on), `entropy` (`true` offers an entropy-production map and an
  entropy ledger; `'map'` also starts on the map). The Piston Lab's partition option
  `PARTITION.demon` (3, with threshold `Td`) shows the demon's ledger automatically.
- Engines: `particle-lab` (`markOrigin` restarts the tracer's ⟨r²⟩), `piston-lab` (actions
  `removePartition`), `thermal-network` (`moveThermometer`), `quanta-exchange` (`gather`),
  `monte-carlo` (`allUp`, `randomize`, `flipAll`; one step is one sweep of the lattice) and
  `heat-grid` (`equalize`; `paint` is driven by the view's brushes). `stepsPerFrame` slows or
  speeds a stepped engine such as the Quanta Exchange, where one step is one exchange.

`<Equation bind>` matches each symbol to the sim by quantity id (running averages first, then
observables, then parameters). Override a match with `bindings`, e.g.
`bindings={{ T: 'param:Tw' }}` compares the gas with the wall temperature; prefixes are
`avg:`, `obs:` and `param:`.

Every component bound to the same `id` shares state, wherever it sits on the page. A sim keeps
running while it, or anything bound to it, is on screen.

Published pages (`status: published`) get a **Verified** panel. It lists the tests tagged
`@concept:<id>` or `@eq:<equation-id>` in their names (or in an enclosing `describe`). To
surface a test on a page, tag it. To see the panel locally, run `pnpm test && pnpm report:tests`
before `pnpm build`.

## References

Every concept page ends with "References and further reading". Sources live once, in the
bibliography `apps/site/src/references.ts`; a page cites them by key in its frontmatter, most
approachable first (a free or introductory text), then the original and research papers:

```yaml
references:
  - { ref: schroeder, where: '§6.4, the Maxwell speed distribution' }
  - {
      ref: feynman,
      where: 'ch. 40, “The principles of statistical mechanics”',
      url: 'https://www.feynmanlectures.caltech.edu/I_40.html',
    }
  - { ref: maxwell-1860, why: 'The original derivation of the speed distribution' }
```

- `where`: the chapter or section that applies (lower case; it is capitalised on the page).
- `why`: a few words on why the source is cited, when its title doesn't make it obvious.
- `url`: a deeper link than the entry's own, such as one chapter of a free book.

To add a source, add an entry to `REFERENCES` with `kind` `article`, `book` or `web`. Give
articles their DOI and mark free sources `free: true`. Then run
`pnpm check:references`, which looks up every DOI on Crossref and checks the title, year,
volume and first page against the entry. It needs network access to `api.crossref.org`
(behind a proxy, Node also needs `NODE_USE_ENV_PROXY=1`), so it is not part of
`pnpm verify`.

The content schema rejects unknown keys, and `pnpm check:content` fails if a published page
cites fewer than two sources, cites one twice, or if a bibliography entry is cited nowhere.

## Add an exercise

Define it with `defineExercise` in `packages/core/src/exercises/`. The answer's `compute` must
go through registry equations (`someEquation.solveFor(...)`), so the answer key cannot drift
from the equations. Add it to the unit's list (e.g. `UNIT1_EXERCISES`). Tests are generated
for every exercise: answers check, units convert, and wrong answers are rejected.

## Before pushing

`pnpm verify` runs everything CI runs except the browser tests: lint, formatting, typecheck,
layering rules, tests, the test report, content check and the site build. Then run
`pnpm test:e2e` (Playwright smoke, interaction and axe accessibility tests against the built
site).
