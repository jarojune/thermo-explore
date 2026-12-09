# Phase 0 spikes

The four questions the roadmap left open for Phase 0, with what was measured and what was
decided. Every number below can be reproduced with the scripts named in each section.

**Machine.** All runs used a cloud container (4 vCPU Xeon @ 2.1 GHz, Node 22.23, headless
Chromium 1243), not a laptop or phone. Treat the browser numbers as a lower bound for a
mid-range laptop. Phone numbers are still to be measured (see [open items](#open-items)).

---

## 1. Particle count and frame rate

**Question.** How many particles can run at 60 fps, and is Canvas 2D enough or is WebGL needed?

**Engine cost** (`pnpm exec tsx tools/spikes/engine-cost.ts`), at the lab's default density:

| N     | µs/step | ns per particle·step | steps in an 8 ms budget |
| ----- | ------- | -------------------- | ----------------------- |
| 150   | 11.5    | 77                   | 694                     |
| 500   | 29.8    | 60                   | 268                     |
| 1 000 | 61.4    | 61                   | 130                     |
| 2 000 | 144     | 72                   | 55                      |
| 4 000 | 265     | 66                   | 30                      |
| 8 000 | 646     | 81                   | 12                      |

Cost is linear in N (about 65 ns per particle per step), as cell lists promise.

**Drawing cost** (`apps/site/spikes/browser.ts`), Canvas 2D at DPR 2, particles batched into
8 colour paths:

| N     | ms per frame |
| ----- | ------------ |
| 150   | 0.15         |
| 500   | 0.31         |
| 2 000 | 0.88         |
| 8 000 | 3.2          |

**The real page**, ideal gas law, engine in a worker:

| Setup          | fps | steps/frame | µs/step |
| -------------- | --- | ----------- | ------- |
| N = 150 normal | 60  | 120         | 11      |
| N = 500 normal | 60  | 120         | 36      |
| N = 500 fast   | 60  | 225 (cap)   | 35      |

**Decision.**

- **Canvas 2D is enough** through Phase 2. Even 8,000 particles draw in about 3 ms, and the
  engine, not the renderer, sets the limit.
- The architecture's target of 2,000 particles at 60 fps holds: drawing takes under 1 ms, and
  the worker can do about 55 steps per frame.
- The adaptive step budget (8 ms per frame) works as designed. A heavy setting slows
  simulated time instead of dropping frames ("Fast" at N = 500 is capped at 225 steps).
- WebGL stays deferred until a page needs more than ~10,000 particles.
- Default speed is now 120 steps per frame. That is about 1.4 s of wall time per box
  crossing at the default settings, so error bars shrink within a few seconds. It is still
  slow enough to watch individual atoms.

## 2. Worker transfer overhead

**Question.** What does sending a snapshot from the worker each frame cost?

Mean round trip (main → worker → main) of a snapshot-sized `Float32Array` (3 + 3N floats):

| N     | transferred | structured-clone copy |
| ----- | ----------- | --------------------- |
| 150   | 0.08 ms     | 0.07 ms               |
| 500   | 0.07 ms     | 0.07 ms               |
| 2 000 | 0.07 ms     | 0.10 ms               |
| 8 000 | 0.05 ms     | 0.27 ms               |

Building the snapshot in the engine costs 25 µs at N = 150 and 100 µs at N = 2,000.

**Decision.** Transfer overhead is negligible, so keep the design:

- one transferable snapshot per frame,
- at most one tick in flight (back-pressure),
- no `SharedArrayBuffer`, which would need cross-origin isolation headers.

The in-process worker double used in tests (`packages/runtime/src/test-utils.ts`) clones with
transfer too, so tests exercise the same detach semantics.

## 3. LaTeX ↔ code check

**Question.** Can an independent LaTeX evaluator check that the equation shown on a page is the
equation the code solves?

**What was tried.** CortexJS Compute Engine parses each registry equation's LaTeX. Both sides
are then evaluated at 10 random consistent assignments from the TypeScript solvers, and the
sides must agree to 1e-9.

**Findings.**

- **All 21 equations pass.** The whole check takes about 0.6 s.
- **Taken literally, notation is ambiguous.** `\gamma` parses as the Euler–Mascheroni
  constant, `N` as a built-in function, `\Delta U` as a product, and `C_{P,m}` as a
  subscripted tuple.
  - The fix is to give the evaluator the registry's own meaning of each symbol. A
    token-aware rewrite (`rewriteSymbols` in `packages/core/src/equations/latex.ts`)
    replaces each symbol with an opaque placeholder before parsing.
  - The same rewrite annotates symbols for the live `<Equation>` tooltips, so display and
    test share one symbol map.
- **A meta-test shows the check bites.** Changing `PV = nRT` to `PV = nRT^2` or to
  `PV = ½nRT` fails it.

**Decision.** Adopted as contract check 4 in `equations/latex.test.ts`.

- It runs on every equation automatically.
- The evaluator is a dev dependency of `@thermo/core`, used by tests only. The runtime
  package still has no dependencies.

## 4. Block-averaged error bars

**Question.** Are the error bars on simulation readouts honest enough to put next to theory?

**Method** (`pnpm exec tsx tools/spikes/error-bars.ts 24 120`):

- 24 independent replicas at default settings, recorded exactly as the page does: frames of
  120 steps, with the Recorder's 10 growing blocks.
- At several run lengths, the mean reported standard error is compared with the actual
  scatter of the replica means, and with how often ±1σ covers the reference value.
- The reference value is the grand mean at 0.5 ns. It agrees with the corrected theory to
  0.1 %.

**Finding 1: wall pressure is not a normal time series.** Each atom delivers momentum in
discrete wall hits, one box crossing apart.

- So the impulse over a window carries an end effect that shrinks as 1/T, not 1/√T.
- Adjacent blocks share their boundary errors with opposite signs.
- Block averaging assumes independent blocks, so it overstates the error by about
  √(number of blocks).

Raw wall impulse:

| run     | reported σ | actual scatter | reported / actual | ±1σ coverage |
| ------- | ---------- | -------------- | ----------------- | ------------ |
| 0.02 ns | 15.8 %     | 10.3 %         | 1.5               | 92 %         |
| 0.1 ns  | 6.3 %      | 2.3 %          | 2.8               | 100 %        |
| 0.5 ns  | 1.5 %      | 0.31 %         | 4.7               | 100 %        |

**Change made.** Pressure now comes from a _smoothed_ impulse (`smoothedImpulse` in
`particle-lab.ts`):

- Each atom's momentum in flight counts in proportion to how far it is along its
  wall-to-wall path.
- It grows continuously between hits, at the kinetic-pressure rate.
- It differs from the raw impulse by a bounded amount, so the long-run pressure is unchanged.
  A test checks the bound.
- The raw estimate is still recorded as `P2wall`.

Smoothed impulse:

| run     | reported σ | actual scatter | reported / actual | ±1σ coverage |
| ------- | ---------- | -------------- | ----------------- | ------------ |
| 0.02 ns | 4.4 %      | 3.5 %          | 1.3               | 79 %         |
| 0.1 ns  | 1.7 %      | 0.73 %         | 2.3               | 96 %         |
| 0.5 ns  | 0.47 %     | 0.14 %         | 3.3               | 100 %        |

**Finding 2: the remaining excess comes from collisions.** A collision that reverses an atom's
direction moves its "next wall". That carries the same kind of anti-correlation, so error bars
are still 2–3× conservative on long runs.

**Decision.**

- Ship the smoothed estimator. Its bars are 3× tighter than before and never optimistic, which
  is the safe direction for a page that says "the measurement disagrees with the ideal gas law
  by N σ". After 0.5 ns, about 13 s at default speed, the 4.5 % excluded-area excess is about
  10 reported σ.
- Note the overestimate in the Recorder's documentation.
- **Follow-up (Phase 1):** a virial (bulk) pressure estimator, P·A = N k_B T + ½⟨Σ r·F⟩. It is
  an instantaneous, smooth observable, so block averaging should be honest for it. It could
  provide the error bar while the manometer keeps the wall-momentum story. Validate it with
  this spike script.
- The core statistical tests avoid the problem altogether: they use independent replicas
  (`packages/core/src/engines/particle-lab.test.ts`).

---

## Open items

- Measure frame rate on a real mid-range laptop and a phone (the container has no GPU and no
  thermal limits), and set the automatic particle-count drop for low-power devices.
- Virial pressure estimator and a re-run of spike 4 (see above).
- JS budget. The concept page ships about 175 KB gzipped of JavaScript:
  - React, about 66 KB;
  - the components chunk, about 107 KB, which includes KaTeX and `@thermo/core`;
  - the engine worker, 5 KB.

  Next step: set a budget and split KaTeX out of islands that don't render math.
