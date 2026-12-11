/**
 * Fails if the lockfile holds more than one version of any @simengr package.
 *
 * @simengr/equations and @simengr/verify take @simengr/kernel as a peer dependency so the
 * site never holds two copies of the quantity registry (simulation-engine-repository,
 * P1-D6). An install that resolved two kernels would still build, so this checks the
 * lockfile directly.
 *
 * Run with `pnpm check:simengr`.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

const ROOT = new URL('..', import.meta.url).pathname;
const lock = parse(readFileSync(join(ROOT, 'pnpm-lock.yaml'), 'utf8')) as {
  packages?: Record<string, unknown>;
};

const versions = new Map<string, Set<string>>();
for (const key of Object.keys(lock.packages ?? {})) {
  const m = key.match(/^(@simengr\/[^@]+)@([^(]+)/);
  if (!m) continue;
  const [, name, version] = m;
  if (!versions.has(name!)) versions.set(name!, new Set());
  versions.get(name!)!.add(version!);
}

if (versions.size === 0) {
  console.error('No @simengr packages in pnpm-lock.yaml.');
  process.exit(1);
}
let ok = true;
for (const [name, set] of [...versions].sort()) {
  const list = [...set].sort().join(', ');
  if (set.size > 1) {
    ok = false;
    console.error(`${name}: ${set.size} versions installed (${list}); expected one.`);
  } else {
    console.log(`${name}: ${list}`);
  }
}
if (!ok) process.exit(1);
