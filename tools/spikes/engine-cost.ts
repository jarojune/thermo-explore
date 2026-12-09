/**
 * Spike (Phase 0): Particle Lab step cost against particle count, at the default density.
 * Run: pnpm exec tsx tools/spikes/engine-cost.ts
 */

import { PARTICLE_LAB_UNITS, DIM, createRng, particleLab } from '@thermo/core';

const DEFAULT_DENSITY = 150 / 70 ** 2; // particles per σ², the lab's default

function cost(n: number) {
  const Lstar = Math.sqrt(n / DEFAULT_DENSITY);
  const p = { N: n, T: 300, L: PARTICLE_LAB_UNITS.toSI(Lstar, DIM.length) };
  const rng = createRng(1);
  const s = particleLab.init(p, rng);
  const dt = particleLab.timestep(p);
  for (let i = 0; i < 2000; i++) particleLab.step(s, p, dt, rng); // warm up the JIT
  const steps = Math.max(2000, Math.round(4e6 / n));
  const t0 = performance.now();
  for (let i = 0; i < steps; i++) particleLab.step(s, p, dt, rng);
  const ms = (performance.now() - t0) / steps;
  const snapT0 = performance.now();
  for (let i = 0; i < 200; i++) particleLab.snapshot!(s);
  const snapMs = (performance.now() - snapT0) / 200;
  return { n, usPerStep: ms * 1000, nsPerParticleStep: (ms * 1e6) / n, snapshotUs: snapMs * 1000 };
}

console.log('N\tµs/step\tns/(particle·step)\tsnapshot µs\tsteps in an 8 ms budget');
for (const n of [150, 500, 1000, 2000, 4000, 8000]) {
  const r = cost(n);
  console.log(
    `${r.n}\t${r.usPerStep.toFixed(1)}\t${r.nsPerParticleStep.toFixed(1)}\t\t\t${r.snapshotUs.toFixed(1)}\t\t${Math.floor(8000 / r.usPerStep)}`,
  );
}
