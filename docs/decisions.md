# Key decisions

Each decision has a recommended default. The ones marked **★ needs input** are
about audience, pedagogy or ownership, so the recommendation is only a starting
point. The rest are technical defaults that can be revisited. Once code exists,
each accepted decision becomes an ADR in `docs/adr/`.

| #   | Decision                           | Recommendation                                                                | Input               |
| --- | ---------------------------------- | ----------------------------------------------------------------------------- | ------------------- |
| D1  | Site framework                     | Astro + MDX                                                                   |                     |
| D2  | UI library for interactive islands | React                                                                         | optional preference |
| D3  | Repository structure               | pnpm monorepo: core / runtime / ui / site                                     |                     |
| D4  | Language                           | TypeScript everywhere; WASM only if a hot engine needs it                     |                     |
| D5  | Dimensionality of particle sims    | 2D, with formulas written for general _d_                                     |                     |
| D6  | Molecular dynamics method          | Soft disks, velocity Verlet, cell lists, reduced units                        |                     |
| D7  | Sign convention for work           | `ΔU = Q + W` (W = work done **on** the system)                                | ★ needs input       |
| D8  | Units                              | SI internally; display units chosen per quantity                              |                     |
| D9  | Math typesetting                   | KaTeX                                                                         |                     |
| D10 | Symbolic algebra                   | None at runtime; optional LaTeX check at test time                            |                     |
| D11 | Where computation runs             | Web Worker for heavy engines, main thread for analytic                        |                     |
| D12 | Hosting                            | Cloudflare Pages, deployed from CI ([ADR 0002](adr/0002-cloudflare-pages.md)) | decided             |
| D13 | Accounts and progress              | `localStorage` only at first; no backend                                      | ★ needs input       |
| D14 | Curriculum order                   | Brief microscopic unit first, then the laws                                   | ★ needs input       |
| D15 | Audience and assumed math          | Self-learners / early undergraduates; algebra + intro calculus                | ★ needs input       |
| D16 | Content source                     | MDX in the repo (git as the CMS)                                              |                     |
| D17 | Licensing                          | Code MIT; content CC BY 4.0                                                   | ★ needs input       |

---

### D1. Site framework

**Astro + MDX.** The site is mostly prose and equations with interactive
islands, which is the case Astro is built for. Pages are static HTML; a page
loads only the JS its simulations need. Content collections validate concept
frontmatter.
_Alternatives:_ Next.js (more app-like, ships more JS by default); SvelteKit
with mdsvex (excellent, smaller ecosystem for math/plot components);
Docusaurus (fast to start, harder to make highly interactive).

### D2. UI library for interactive islands

**React**, for its ecosystem and familiarity. Simulation rendering happens on
canvas outside React's render cycle, so React's overhead only touches controls.
_Alternatives:_ Svelte or Solid (less boilerplate, finer-grained reactivity);
Preact (React API with a smaller bundle; it could be swapped in later via
`preact/compat`).

### D3. Repository structure

**pnpm monorepo** with four packages. The split exists to enforce purity: if
`core` cannot import the DOM, every physics function is testable in Node by
construction.
_Alternative:_ a single package with lint-enforced folder boundaries. This is
simpler at first, but the boundaries are easier to erode.

### D4. Language

**TypeScript** (strict) everywhere. The engine interface uses plain typed
arrays, so a hot engine can be rewritten in Rust/WASM later without UI changes.
This should only be done if the Phase 0 benchmarks show a need.

### D5. Dimensionality of particle sims

**2D.** It is clearer to look at, cheaper to compute, and the interaction is
easy to grasp. The cost is that some numbers differ from the familiar 3D
results (`⟨KE⟩ = kT` instead of `3/2 kT`, and `γ = 2` for a monatomic 2D
gas). All formulas are written for dimension _d_, and the pages call this out
explicitly, which also teaches the role of degrees of freedom.

### D6. Molecular dynamics method

**Soft disks (WCA, later full Lennard-Jones) with velocity Verlet and cell
lists**, in reduced units mapped to argon for display. One engine covers ideal
gases, real gases and condensation, and it handles moving pistons and thermal
walls without special cases.
_Alternative:_ event-driven hard disks. Energy is conserved exactly, but
attraction, massive pistons and thermostats are much harder to add.

### D7. Sign convention for work

**Recommendation: `ΔU = Q + W`, where W is the work done _on_ the system.**
This is the IUPAC convention, used in many modern physics texts (e.g.
Schroeder). It treats Q and W symmetrically as energy flowing _into_ the
system, which matches the energy-ledger visual. On engine pages, `W_out = −W`
is named explicitly.
_Alternative:_ `ΔU = Q − W` (W = work done _by_ the system), common in
engineering and older physics texts. It feels natural for engines.
**Why it needs input:** if the site is meant to accompany a particular course
or textbook, it should use that convention. Either way, one convention is used
site-wide and stated on every page that uses it.

### D8. Units

**SI internally**, in all computation and in the registry. A global display
preference (K / °C / °F, Pa / kPa / atm / bar, m³ / L) applies only at the
edges: labels, inputs and answer checking.

### D9. Math typesetting

**KaTeX.** It is fast, can render at build time, and covers the LaTeX this
curriculum needs.
_Alternative:_ MathJax (broader LaTeX coverage and very good accessibility,
but heavier and slower for live-updating equations).

### D10. Symbolic algebra

**No computer algebra system in the browser.** Equations carry hand-written
solvers. The registry falls back to numerical root finding when a solver is
missing. At test time, a LaTeX evaluator (CortexJS Compute Engine, a dev
dependency only) cross-checks the displayed LaTeX of every equation against the
code; the Phase 0 spike adopted it ([spike 3](spikes/phase0.md#3-latex--code-check)).
A symbolic "derivation checker" could come later.

### D11. Where computation runs

Analytic models (cheap, synchronous) run on the main thread. Time-stepped
engines run in a Web Worker behind the same `SimHost` API. Each frame's data
is sent as a transferable buffer; `SharedArrayBuffer` is avoided because it
needs cross-origin isolation headers.

### D12. Hosting

**Decided: Cloudflare Pages** ([ADR 0002](adr/0002-cloudflare-pages.md)). CI
deploys the build that passed every check: `main` goes to production, other
branches get preview URLs. It offers header control, useful if cross-origin
isolation is ever needed. Setup is described in [`deploy.md`](deploy.md).

### D13. Accounts and progress

**`localStorage` only to start.** Progress, exercise state and preferences stay
on the device. There is no backend, no personal data and no login. Accounts or
cross-device sync can be added later if wanted. The progress store sits behind
an interface so a backend can be added without changing pages.

### D14. Curriculum order

**A short microscopic unit first (particles → pressure → temperature → ideal
gas), then the four laws.** Each law is then shown both macroscopically and
microscopically. This gives T and P a concrete meaning before the laws use
them.
_Alternative:_ the classical order, laws first, using macroscopic definitions,
with microscopic explanations as sidebars. Closer to many engineering courses.

### D15. Audience and assumed math

**Motivated self-learners and early undergraduates**, assuming algebra and
first contact with derivatives and integrals. Unit 0 toolkit pages fill gaps
just in time. Each page can carry "deeper" sections (full derivations,
statistical-mechanics links) that are collapsed by default.
**Why it needs input:** a high-school audience would need gentler math and
more Unit 0 material. A graduate audience could go faster to potentials and
statistical mechanics.

### D16. Content source

**MDX files in the repository.** Content is versioned with the code it
depends on, and content changes go through the same CI checks (graph
integrity, equation ids, page builds).

### D17. Licensing

**Suggested:** MIT for code and CC BY 4.0 for written content and figures, so
others can reuse the material with attribution. This is entirely your call; it
can also stay unlicensed (all rights reserved) for now.
