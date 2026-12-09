# ADR 0001: Accept the default decisions D1–D17

- **Status:** accepted
- **Date:** 2026-12-09

## Context

[`docs/decisions.md`](../decisions.md) proposed a default for each of seventeen decisions,
marking six (D7, D12, D13, D14, D15, D17) as needing the project owner's input.

## Decision

The owner accepted every default:

| #   | Decision          | Accepted                                                        |
| --- | ----------------- | --------------------------------------------------------------- |
| D1  | Site framework    | Astro + MDX                                                     |
| D2  | Island UI library | React                                                           |
| D3  | Repository        | pnpm monorepo: core / runtime / ui / site                       |
| D4  | Language          | TypeScript (strict); WASM only if benchmarks demand it          |
| D5  | Particle sims     | 2D, formulas written for dimension _d_                          |
| D6  | MD method         | Soft disks, velocity Verlet, cell lists, reduced units          |
| D7  | Work sign         | `ΔU = Q + W`, W = work done **on** the system                   |
| D8  | Units             | SI internally; display units at the edges                       |
| D9  | Math typesetting  | KaTeX                                                           |
| D10 | Symbolic algebra  | None at runtime                                                 |
| D11 | Computation       | Web Worker for heavy engines                                    |
| D12 | Hosting           | Static build (Cloudflare Pages recommended; GitHub Pages works) |
| D13 | Progress          | `localStorage` only; no accounts                                |
| D14 | Curriculum order  | Short microscopic unit first, then the laws                     |
| D15 | Audience          | Self-learners / early undergraduates; algebra + intro calculus  |
| D16 | Content source    | MDX in the repository                                           |
| D17 | Licensing         | Code MIT (`LICENSE`); content CC BY 4.0 (`LICENSE-CONTENT.md`)  |

## Consequences

- D7 is encoded in the quantity registry (`W` is documented as work done on the system) and
  in the `first-law` equation; every page that uses W must follow it.
- D8 and D5 are encoded in core: units convert only at the edges, and the 2D forms of
  kinetic-theory equations exist alongside the 3D ones (`P2` is force per unit length).
- Implementation choices made while building the skeleton:
  - Astro 7 and Vitest 5 (current majors). TypeScript is pinned to 6.0 because
    typescript-eslint does not yet support TypeScript 7.
  - Equations are listed in the registry explicitly instead of registering themselves on
    import, so bundlers cannot tree-shake them and there is no global mutable state.
  - `@thermo/core` has no runtime dependencies (enforced by dependency-cruiser).
