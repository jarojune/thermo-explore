# Phase 1 spikes

Follow-ups to [Phase 0](phase0.md), measured on the same cloud container.

---

## 1. Virial pressure estimator (follow-up to Phase 0 spike 4)

**Question.** Do error bars become honest if pressure comes from the virial theorem instead of
from wall momentum?

**Estimator.** For particle centres confined to an area A by walls, or for periodic
boundaries, the virial theorem in two dimensions gives

P A = ⟨E_k⟩ + ½ ⟨Σ_pairs r_ij · F_ij⟩.

The engine integrates the right-hand side over time every step (trapezoid rule, observable
`virialIntegral`), so `measure` reports the time-averaged virial pressure `P2vir` for any
interval. It is the only pressure route with periodic boundaries.

**Method.** `pnpm exec tsx tools/spikes/error-bars.ts 32 120`: 32 replicas at default
settings. The spike compares all three estimators on the same runs. Reported σ is the
Recorder's block-averaged error; actual scatter is the spread of the replica means.

| run     | P2 (smoothed wall) reported / actual | P2wall (raw) | P2vir                  |
| ------- | ------------------------------------ | ------------ | ---------------------- |
| 0.02 ns | 4.4 % / 3.2 % (1.4×)                 | 1.4×         | 0.39 % / 0.36 % (1.1×) |
| 0.1 ns  | 1.7 % / 0.82 % (2.0×)                | 3.5×         | 0.17 % / 0.16 % (1.1×) |
| 0.5 ns  | 0.47 % / 0.16 % (2.9×)               | 3.1×         | 0.07 % / 0.05 % (1.3×) |

All three agree with the corrected theory to within 0.2 % at 0.5 ns.

**Findings.**

- The virial estimator's error bars are honest: reported/actual is 1.0–1.3.
- It is also about 10× more precise. This is less impressive than it looks: with reflecting
  walls the kinetic term is the (conserved) kinetic energy, so only the small collision term
  fluctuates. It is not independent of the temperature reading.
- The wall estimators stay conservative by 1.4–3×, never optimistic.

**Decision.**

- `P2`, the quantity the pages' manometers and equations use, stays the smoothed wall
  impulse with its own conservative error bar. Pressure on the walled pages is "the push on
  the walls", and its bar never overclaims.
- `P2vir` is reported alongside (the bulk route). Pages show it as a second route, through
  different physics, that must agree. With periodic boundaries `P2` _is_ the virial pressure.
- We do not attach the virial error bar to the wall mean: the two estimators fluctuate
  differently, so that would understate the wall measurement's error.
- Engine tests check that the two routes agree to 1 % (`Particle Lab: pressure, three ways`
  in `particle-lab.test.ts`).
