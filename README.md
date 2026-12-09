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

## Planning documents

| Document | Contents |
| --- | --- |
| [`docs/architecture.md`](docs/architecture.md) | Tech stack, package layout, domain model (quantities → equations → models → concepts), simulation runtime, visual system, testing strategy |
| [`docs/curriculum.md`](docs/curriculum.md) | Concept dependency graph and, for each concept, its equations, demo, simulation and the checks that verify it |
| [`docs/roadmap.md`](docs/roadmap.md) | Phases and milestones, the first vertical slice, and the definition of done for a concept |
| [`docs/decisions.md`](docs/decisions.md) | Key architectural decisions, with a recommended default for each and the ones that need input |

## Status

Planning. No code yet. The first milestone is listed in
[`docs/roadmap.md`](docs/roadmap.md#phase-0--foundations--vertical-slice).
