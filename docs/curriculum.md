# Curriculum and concept graph

The curriculum starts with the basic laws and the physics behind them, then
builds outward. Each concept lists:

- its **key equations** (all entered in the equation registry),
- its **visual demo**,
- its **simulation** (which engine, and what it adds),
- its **checks**: the automated tests that verify its claims.

Assumed starting level: algebra and an introductory exposure to derivatives and
integrals. Unit 0 fills gaps just in time; it does not gate the rest (see
[`decisions.md`](decisions.md#d15-audience-and-assumed-math)).

**Ordering principle: microscopic first, briefly.** Unit 1 builds the
Particle Lab and gives temperature and pressure a concrete, mechanical meaning.
The laws in Unit 2 then have something physical to stand on. Unit 1 is kept
short, so the laws start early. Each law is then presented twice: as a
macroscopic statement, and as the mechanism that produces it.

---

## Unit-level map

```mermaid
flowchart LR
  U0["Unit 0<br/>Toolkit<br/><small>(just-in-time)</small>"] -.-> U1
  U1["Unit 1<br/>Matter in motion"] --> U2["Unit 2<br/>The laws"]
  U2 --> U3["Unit 3<br/>Statistical mechanics"]
  U2 --> U4["Unit 4<br/>Potentials & phases"]
  U3 --> U4
  U2 --> U5["Unit 5<br/>Heat transfer & radiation"]
  U3 --> U6["Unit 6<br/>Frontiers"]
  U4 --> U6
  U5 --> U6
```

## Concept-level map for Units 1–2 (first build target)

```mermaid
flowchart TD
  sys["1.1 Systems & state"] --> box["1.2 Particles in a box"]
  box --> pres["1.3 Pressure from collisions"]
  box --> temp["1.4 Temperature as kinetic energy"]
  temp --> mb["1.5 Maxwell–Boltzmann"]
  pres --> igl["1.6 Ideal gas law"]
  temp --> igl
  temp --> z["2.1 Zeroth law"]
  igl --> uqw["2.2 Internal energy, heat & work"]
  z --> uqw
  uqw --> first["2.3 First law"]
  first --> proc["2.4 Processes & heat capacities"]
  proc --> s2a["2.5 Second law I: entropy (macro)"]
  mb --> s2b["2.6 Second law II: entropy as counting"]
  s2a --> s2b
  s2a --> eng["2.7 Engines, refrigerators, heat pumps"]
  proc --> eng
  s2b --> third["2.8 Third law"]
```

---

## Unit 0: Toolkit (just-in-time)

Short pages that are linked as soft prerequisites where they are first needed.
They do not block progress.

| #   | Concept                                    | Contents                                                                                     | Interactive                                                                                                      |
| --- | ------------------------------------------ | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 0.1 | Quantities, units and dimensional analysis | SI base units, dimensions, conversion, sanity-checking formulas                              | Unit converter; "is this formula dimensionally valid?" game, powered by the same dimension checker the tests use |
| 0.2 | Mechanics refresher                        | Force, momentum, impulse, work `W = ∫F·dx`, kinetic and potential energy, elastic collisions | Two-ball collision sandbox (the seed of the Particle Lab)                                                        |
| 0.3 | Probability and distributions              | Mean, variance, histograms, probability density, the Gaussian                                | Dice/coin sampler that builds a histogram live                                                                   |
| 0.4 | Calculus for thermodynamics                | Partial derivatives, exact vs inexact differentials, path integrals                          | 3D surface `f(x,y)` with slices; path integral of an inexact differential depends on the path                    |

---

## Unit 1: Matter in motion (the microscopic picture)

| #   | Concept                         | Key equations                                                                      | Visual demo                                                                                   | Simulation                                                                                                         | Checks                                                                                                 |
| --- | ------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| 1.1 | Systems, surroundings and state | — (vocabulary: system, boundary, state variable, equilibrium, extensive/intensive) | Boundary types drawn in the site's visual grammar: open/closed/isolated, adiabatic/diathermal | Toggle boundary types on a box and see what can cross                                                              | Content checks only                                                                                    |
| 1.2 | Particles in a box              | Elastic collision rules; conservation of momentum and energy                       | A few disks bouncing, with velocity arrows                                                    | **Particle Lab v1**: N, size, initial speeds; reflecting walls                                                     | Total energy conserved (drift bound); momentum conserved in a periodic box                             |
| 1.3 | Pressure from collisions        | `P·A = N m⟨v_x²⟩` (2D); `P = F/L`                                                  | Wall flashes on each hit; impulse tally per second                                            | Particle Lab + **manometer** (wall momentum flux)                                                                  | Measured P matches `N m⟨v_x²⟩/A` within the standard error                                             |
| 1.4 | Temperature as kinetic energy   | `⟨KE⟩ = (d/2)kT` (d = 2 → `kT`); equipartition                                     | Particles colored by speed; mean KE gauge                                                     | Particle Lab + **thermometer** (from KE). "Heat" by scaling velocities                                             | Defined T agrees with the thermal-wall T at equilibrium                                                |
| 1.5 | Maxwell–Boltzmann distribution  | 2D: `f(v) = (mv/kT)·e^{−mv²/2kT}`; `v_mp`, `⟨v⟩`, `v_rms`                          | Start with all particles at one speed and watch the histogram relax                           | Particle Lab + **speed histogram** with theory curve; mass and T sliders                                           | KS test passes after equilibration (fixed seed); relaxation from several initial distributions         |
| 1.6 | Ideal gas law                   | `PV = NkT = nRT`; isotherms; `R = N_A k`                                           | Interactive isotherm family on a P–V diagram                                                  | Particle Lab with a theory overlay. Vary N, T, A; measured points fall on the theory line. Analytic **calculator** | Registry contract tests; MD pressure vs `NkT/A` (excluded-area corrected); molar volume at STP example |

## Unit 2: The laws of thermodynamics

| #   | Concept                                           | Key equations                                                                                                    | Visual demo                                                                    | Simulation                                                                                                                                                        | Checks                                                                                                                               |
| --- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 2.1 | Zeroth law: thermal equilibrium                   | `C_i dT_i/dt = Σ G_ij(T_j − T_i)`; `T_f = ΣC_iT_i/ΣC_i`                                                          | Two bodies touching; color equalizes; a third body as thermometer              | **Thermal Network v1** (bodies, conductances). **Particle Lab**: two chambers with a diathermal partition                                                         | Network converges to `T_f` for random networks; transitivity; equal T is the only fixed point                                        |
| 2.2 | Internal energy, heat and work                    | `W = −∫P dV` (work on the gas); Q as energy transfer driven by ΔT                                                | Piston compressing gas; area under the curve shaded as work                    | Particle Lab + **piston** + **thermal walls** + **energy ledger**. Process Explorer introduced (P–V with draggable states)                                        | Ledger: piston energy exchange = `−∫P dV` (measured P) within tolerance                                                              |
| 2.3 | First law                                         | `ΔU = Q + W`; U is a state function, Q and W depend on the path                                                  | Two different paths between the same states: same ΔU, different Q and W        | **Process Explorer**: build paths between two states and compare the Q, W, ΔU bars. Particle Lab ledger closes live                                               | Property: `ΔU = Q + W` on every leg; `∮dU = 0`, `∮δQ ≠ 0` in general; MD ledger closure                                              |
| 2.4 | Processes and heat capacities                     | Isochoric, isobaric, isothermal (`W = −nRT ln(V₂/V₁)`), adiabatic (`PV^γ = const`); `C_V`, `C_P = C_V + nR`; `γ` | Four process curves through one state; adiabat steeper than isotherm           | Process Explorer with typed legs; choose gas (monatomic/diatomic `γ`); Particle Lab adiabatic vs isothermal compression                                           | Closed forms vs numerical integration of each leg; Mayer relation; MD adiabatic compression follows `PV^γ` with 2D `γ = 2`           |
| 2.5 | Second law I: irreversibility and entropy (macro) | Clausius and Kelvin–Planck statements; `dS = δQ_rev/T`; `ΔS_univ ≥ 0`; Clausius inequality `∮δQ/T ≤ 0`           | Heat flowing hot→cold with an entropy meter for each body and the total        | Thermal Network with **entropy production** readout; Process Explorer **T–S view**; reversible vs fast (irreversible) compression                                 | Property: `ΔS_univ ≥ 0` for all generated processes; = 0 only in the reversible limit; ΔS is path-independent                        |
| 2.6 | Second law II: entropy as counting                | `Ω`, `S = k ln Ω`; Einstein solid `Ω(N,q) = C(q+N−1, q)`; free expansion `ΔS = Nk ln(V₂/V₁)`; mixing entropy     | Two Einstein solids sharing quanta; multiplicity histogram sharpens as N grows | **Quanta Exchange**: exact counts plus a stochastic exchange animation. **Particle Lab**: free expansion (remove partition), mixing of two species. Ehrenfest urn | Exact multiplicities vs combinatorics; most probable macrostate = equal temperatures (`∂S/∂U` equal); `ΔS` free expansion vs formula |
| 2.7 | Heat engines, refrigerators and heat pumps        | `η = W_out/Q_h ≤ 1 − T_c/T_h`; `COP_R = Q_c/W_in`; Carnot, Otto (`η = 1 − r^{1−γ}`), Diesel, Stirling, Brayton   | Animated cycle with an energy Sankey diagram                                   | **Cycle Builder** (Process Explorer): pick or build cycles, see η vs the Carnot bound. Particle Lab microscopic engine (piston + two thermal walls)               | Property: no buildable cycle beats Carnot; closed forms for η of standard cycles vs numerical cycle integration                      |
| 2.8 | Third law                                         | `S → S₀` as `T → 0`; Einstein solid `C_V` and `S` → 0; unattainability of absolute zero                          | `C_V(T)` and `S(T)` curves for the Einstein solid with an adjustable quantum ε | Quanta Exchange at low q; successive cooling steps that never reach 0                                                                                             | Limits `C_V → 0`, `S → 0`; high-T limit `C_V → Nk` for N oscillators (Dulong–Petit)                                                  |

## Unit 3: Statistical mechanics

| #   | Concept                                       | Key equations                                                              | Simulation                                                                                                                 | Checks                                                                                                            |
| --- | --------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 3.1 | Boltzmann distribution                        | `P(E) ∝ g(E)e^{−E/kT}`; barometric formula                                 | Small system + large Einstein solid reservoir → exponential emerges; Particle Lab with gravity → density falls with height | Emergent distribution vs exponential (χ²); barometric profile                                                     |
| 3.2 | Partition function                            | `Z = Σe^{−βE}`, `⟨E⟩ = −∂ln Z/∂β`, `F = −kT ln Z`, `S = −∂F/∂T`            | Level-diagram editor: draw energy levels, see Z, ⟨E⟩, C(T)                                                                 | Two-level and harmonic oscillator closed forms; finite-difference derivatives of `ln Z` match the direct averages |
| 3.3 | Equipartition and its failure                 | `⟨E⟩ = ½kT` per quadratic DOF; quantum freeze-out; Einstein & Debye solids | `C_V(T)` for H₂-like diatomic (translation/rotation/vibration steps); Einstein vs Debye vs data                            | Classical limits; low-T Debye `T³` law                                                                            |
| 3.4 | Two-state paramagnet and negative temperature | `M = Nμ tanh(μB/kT)`; `1/T = ∂S/∂U`                                        | Spin lattice with field B; S(U) curve with negative-slope region                                                           | Exact Ω; Curie law at high T                                                                                      |
| 3.5 | Ising model and phase transitions             | `H = −JΣs_is_j − hΣs_i`; Metropolis                                        | **Monte Carlo** lattice with T and h sliders; magnetization and susceptibility plots                                       | Detailed balance in Metropolis; magnetization collapse near Onsager `T_c ≈ 2.269 J/k` (2D)                        |

## Unit 4: Thermodynamic potentials and phases

| #   | Concept                                  | Key equations                                                                                                | Simulation                                                                                         | Checks                                                                            |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 4.1 | Legendre transforms and potentials       | `U, H = U+PV, F = U−TS, G = H−TS`; natural variables; which potential is minimized under which constraints   | Interactive Legendre transform (tangent-line construction); "which potential?" chooser             | Transform round-trip; minimum principles on toy systems                           |
| 4.2 | Maxwell relations                        | e.g. `(∂S/∂V)_T = (∂P/∂T)_V`                                                                                 | Thermodynamic square; numerical verification widget                                                | Mixed partials by finite differences on ideal and vdW models                      |
| 4.3 | Real gases                               | van der Waals `(P + an²/V²)(V − nb) = nRT`; compressibility `Z = PV/nRT`; critical constants `T_c = 8a/27Rb` | vdW isotherms vs ideal; **Particle Lab with Lennard-Jones attraction**: measured Z deviates from 1 | vdW critical point closed forms; MD second virial coefficient sign vs T           |
| 4.4 | Phase transitions                        | Maxwell equal-area construction; latent heat; critical point                                                 | vdW isotherm with an equal-area slider; LJ Particle Lab condensing into droplets on cooling        | Equal areas at the computed coexistence pressure; coexistence curve ends at `T_c` |
| 4.5 | Chemical potential and phase equilibrium | `μ = (∂G/∂N)_{T,P}`; Clausius–Clapeyron `dP/dT = L/(TΔv)`; Gibbs phase rule                                  | Interactive P–T phase diagram; G(T) curves crossing                                                | Clausius–Clapeyron slope vs the vdW coexistence curve (numerical)                 |

## Unit 5: Heat transfer and radiation

| #   | Concept                       | Key equations                                                                  | Simulation                                                                 | Checks                                                                                 |
| --- | ----------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 5.1 | Conduction                    | Fourier `q = −k∇T`; heat equation `∂T/∂t = α∇²T`; thermal resistance           | **Heat Grid**: paint hot/cold regions and materials; series/parallel walls | Analytic solutions (Gaussian spreading, steady linear profile); grid-convergence order |
| 5.2 | Convection and lumped cooling | Newton cooling `dT/dt = −(hA/C)(T − T_∞)`; Biot number                         | Coffee-cup cooling with an adjustable h                                    | Exponential solution; Biot-number regime switch                                        |
| 5.3 | Radiation                     | Planck spectrum; Stefan–Boltzmann `j = σT⁴`; Wien `λ_max T = b`                | Spectrum explorer; blackbody color; two-body radiative exchange            | Numerical integral of Planck = `σT⁴`; Wien peak                                        |
| 5.4 | Diffusion and Brownian motion | Fick's law; `⟨r²⟩ = 2dDt`; Einstein relation `D = kT/ζ` (ζ = drag coefficient) | Tracer particle in the Particle Lab; random-walk ensemble                  | MSD grows linearly; diffusion coefficient vs Einstein relation                         |

## Unit 6: Frontiers (optional)

| #   | Concept                                              | Highlights                                                                                           |
| --- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 6.1 | Entropy production and non-equilibrium steady states | Bar between two reservoirs: constant entropy production rate                                         |
| 6.2 | Fluctuations and fluctuation theorems                | Small-N Particle Lab: the second law holds on average, not every time. Jarzynski equality demo.      |
| 6.3 | Information and thermodynamics                       | Maxwell's demon, Szilard engine, Landauer bound `kT ln 2` per erased bit                             |
| 6.4 | Engineering cycles with real fluids                  | Rankine and vapor-compression cycles using real property data (e.g. CoolProp-derived tables)         |
| 6.5 | **Sandbox (capstone)**                               | Free-form lab combining every unlocked component: chambers, pistons, partitions, reservoirs, species |

---

## How later concepts reuse earlier ones (examples)

- **2.7 Engines** derives the Carnot efficiency from the isothermal work
  (2.4), the adiabatic relation (2.4) and `ΔS_univ ≥ 0` (2.5). Its derivation
  links to those registry entries. The Cycle Builder is the Process Explorer
  from 2.3 with a "close the loop" constraint.
- **2.6 Entropy as counting** reuses the 1.2 Particle Lab (adding a removable
  partition), and introduces the Quanta Exchange engine that 2.8, 3.1 and 3.4
  reuse.
- **4.3 Real gases** enables Lennard-Jones attraction in the same Particle
  Lab and reuses the 1.6 theory overlay (now showing ideal vs vdW vs
  measured).
- **Instruments** (thermometer, manometer, energy ledger, histogram, state
  trace) are introduced once and reused on every later page.
