/**
 * Spike (Phase 0): are the error bars the UI shows honest?
 *
 * Runs independent replicas exactly as the page does (EngineDriver ticks of `STEPS` steps,
 * Recorder with 10 growing blocks) and, at several run lengths, compares the reported standard
 * error of the pressure with the actual scatter of the replica means.
 *
 * Phase 1 rerun: compares the three pressure estimators the engine reports (P2 = smoothed
 * wall impulse, P2wall = raw wall impulse, P2vir = virial theorem).
 *
 * Run: pnpm exec tsx tools/spikes/error-bars.ts [replicas] [stepsPerFrame]
 */

import { particleLabPressureTheory } from '@thermo/core';
import { EngineDriver, Recorder } from '@thermo/runtime';

const REPLICAS = Number(process.argv[2] ?? 24);
const STEPS = Number(process.argv[3] ?? 120);
const CHECKPOINTS_NS = [0.02, 0.05, 0.1, 0.2, 0.5];

interface Row {
  mean: number;
  stderr: number;
}
const KEYS = ['P2', 'P2wall', 'P2vir'] as const;
const at: Record<string, Row[][]> = Object.fromEntries(
  KEYS.map((k) => [k, CHECKPOINTS_NS.map(() => [] as Row[])]),
);
let theory = NaN;

for (let r = 0; r < REPLICAS; r++) {
  const d = new EngineDriver('particle-lab', {}, 1000 + r);
  const rec = new Recorder({
    exclude: ['impulse', 'impulseSmooth', 'virialIntegral', 'Q', 'perimeter'],
  });
  d.tick(4000, false); // equilibrate from the lattice start
  rec.push(d.tick(0, false));
  let k = 0;
  while (k < CHECKPOINTS_NS.length) {
    const f = d.tick(STEPS, false);
    rec.push(f);
    if (f.obs.t! - rec.getSeries('T').t[0]! >= CHECKPOINTS_NS[k]! * 1e-9) {
      for (const key of KEYS) {
        const a = rec.average(key)!;
        at[key]![k]!.push({ mean: a.mean, stderr: a.stderr });
      }
      if (k === CHECKPOINTS_NS.length - 1 && r === 0) {
        const T = rec.average('T')!.mean;
        theory = particleLabPressureTheory({ N: f.obs.N!, T, A: f.obs.A! }).corrected;
      }
      k++;
    }
  }
  process.stdout.write('.');
}
console.log('\n');

for (const key of KEYS) {
  const longest = at[key]!.at(-1)!;
  const truth = longest.reduce((s, x) => s + x.mean, 0) / longest.length;
  console.log(
    `${key}: replicas ${REPLICAS}, ${STEPS} steps/frame; reference = grand mean at ` +
      `${CHECKPOINTS_NS.at(-1)} ns = ${(truth * 1e3).toFixed(4)} mN/m (corrected theory ` +
      `${(theory * 1e3).toFixed(4)} mN/m, ${(((truth - theory) / theory) * 100).toFixed(2)} %)`,
  );
  console.log(
    'run (ns)\tmean reported σ (%)\tactual scatter (%)\treported/actual\tcoverage of ±1σ',
  );
  CHECKPOINTS_NS.forEach((ns, k) => {
    const rows = at[key]![k]!;
    const means = rows.map((x) => x.mean);
    const m = means.reduce((a, b) => a + b, 0) / means.length;
    const sd = Math.sqrt(means.reduce((a, b) => a + (b - m) ** 2, 0) / (means.length - 1));
    const rep = rows.reduce((a, x) => a + x.stderr, 0) / rows.length;
    const cover = rows.filter((x) => Math.abs(x.mean - truth) <= x.stderr).length / rows.length;
    console.log(
      `${ns}\t\t${((rep / truth) * 100).toFixed(2)}\t\t\t${((sd / truth) * 100).toFixed(2)}\t\t\t${(rep / sd).toFixed(2)}\t\t${(cover * 100).toFixed(0)} %`,
    );
  });
  console.log();
}
