/**
 * Content integrity (architecture §8.5, roadmap "Definition of done"):
 *   - every concept has a unique id and number
 *   - every prerequisite exists, and the concept graph has no cycles
 *   - prerequisites come earlier in the curriculum than the concepts that need them
 *   - toolkit (soft prerequisite) links point at Unit 0 pages
 *   - every equation id exists in the registry, every engine id is a planned engine
 *   - every registry cross-reference (derivedFrom) resolves
 *   - every published concept cites at least two sources from the bibliography, none twice,
 *     and every bibliography entry is cited by some concept
 *   - docs/architecture.md agrees with the engines on snapshots: every `*_HEADER = n` it quotes
 *     equals the exported constant, and it names no array type but the `Float32Array` every
 *     engine's snapshot returns
 *
 * Frontmatter *shape* is validated by the Astro content schema at build time; this script
 * checks the relationships between entries. Run with `pnpm check:content`.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'yaml';
import * as core from '@thermo/core';
import {
  ENGINES,
  ENGINE_IDS,
  createRng,
  defaultParams,
  getEquation,
  validateRegistry,
} from '@thermo/core';
import { REFERENCE_KEYS, getReference } from '../apps/site/src/references';

const ROOT = new URL('..', import.meta.url).pathname;
const CONTENT = join(ROOT, 'apps/site/src/content/concepts');

interface Frontmatter {
  id: string;
  number: string;
  title: string;
  prerequisites?: string[];
  toolkit?: string[];
  unit?: number;
  equations?: string[];
  engines?: string[];
  status?: string;
  references?: { ref: string }[];
}

function findConceptFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return findConceptFiles(p);
    return name === 'index.mdx' ? [p] : [];
  });
}

function readFrontmatter(file: string): Frontmatter {
  const m = /^---\n([\s\S]*?)\n---/.exec(readFileSync(file, 'utf8'));
  if (!m) throw new Error(`${file}: missing frontmatter`);
  return parse(m[1]!) as Frontmatter;
}

const order = (n: string) => n.split('.').map(Number) as [number, number];
const before = (a: string, b: string) => {
  const [au, ai] = order(a);
  const [bu, bi] = order(b);
  return au < bu || (au === bu && ai < bi);
};

const problems: string[] = [];
const files = findConceptFiles(CONTENT);
const concepts = new Map<string, Frontmatter & { file: string }>();
const numbers = new Map<string, string>();

for (const file of files) {
  const fm = { ...readFrontmatter(file), file: relative(ROOT, file) };
  if (concepts.has(fm.id)) problems.push(`${fm.file}: duplicate concept id "${fm.id}"`);
  if (numbers.has(fm.number))
    problems.push(`${fm.file}: number ${fm.number} already used by "${numbers.get(fm.number)}"`);
  concepts.set(fm.id, fm);
  numbers.set(fm.number, fm.id);
}

for (const c of concepts.values()) {
  for (const p of c.prerequisites ?? []) {
    const pre = concepts.get(p);
    if (!pre) problems.push(`${c.file}: unknown prerequisite "${p}"`);
    else if (!before(pre.number, c.number))
      problems.push(
        `${c.file}: prerequisite "${p}" (${pre.number}) does not come before ${c.number}`,
      );
  }
  for (const t of c.toolkit ?? []) {
    const tk = concepts.get(t);
    if (!tk) problems.push(`${c.file}: unknown toolkit page "${t}"`);
    else if (tk.unit !== 0) problems.push(`${c.file}: toolkit page "${t}" is not in Unit 0`);
  }
  for (const e of c.equations ?? []) {
    if (!getEquation(e)) problems.push(`${c.file}: unknown equation "${e}"`);
  }
  for (const e of c.engines ?? []) {
    if (!(ENGINE_IDS as readonly string[]).includes(e))
      problems.push(`${c.file}: unknown engine "${e}"`);
  }
}

// cycle detection (depth-first search)
const state = new Map<string, 'visiting' | 'done'>();
function visit(id: string, path: string[]): void {
  if (state.get(id) === 'done') return;
  if (state.get(id) === 'visiting') {
    problems.push(`prerequisite cycle: ${[...path, id].join(' → ')}`);
    return;
  }
  state.set(id, 'visiting');
  for (const p of concepts.get(id)?.prerequisites ?? [])
    if (concepts.has(p)) visit(p, [...path, id]);
  state.set(id, 'done');
}
for (const id of concepts.keys()) visit(id, []);

problems.push(...validateRegistry());

// References: the schema rejects unknown keys at build time; this checks coverage.
const MIN_REFERENCES = 2;
const cited = new Set<string>();
for (const c of concepts.values()) {
  const refs = (c.references ?? []).map((r) => r.ref);
  if (c.status === 'published' && refs.length < MIN_REFERENCES)
    problems.push(`${c.file}: cites ${refs.length} reference(s), needs at least ${MIN_REFERENCES}`);
  const seen = new Set<string>();
  for (const r of refs) {
    if (!getReference(r)) problems.push(`${c.file}: unknown reference "${r}"`);
    if (seen.has(r)) problems.push(`${c.file}: cites "${r}" twice`);
    seen.add(r);
    cited.add(r);
  }
}
for (const key of REFERENCE_KEYS)
  if (!cited.has(key))
    problems.push(`apps/site/src/references.ts: "${key}" is not cited by any concept`);

// The architecture doc against the engines' snapshot contract.
const ARCHITECTURE = 'docs/architecture.md';
const doc = readFileSync(join(ROOT, ARCHITECTURE), 'utf8');
const exported = core as unknown as Record<string, unknown>;
for (const [, name, quoted] of doc.matchAll(/`(\w+_HEADER) = (\d+)`/g)) {
  const actual = exported[name!];
  if (typeof actual !== 'number') problems.push(`${ARCHITECTURE}: ${name} is not exported by core`);
  else if (actual !== Number(quoted))
    problems.push(`${ARCHITECTURE}: says ${name} = ${quoted}, the code has ${actual}`);
}
for (const line of doc.split('\n')) {
  const other = /\b(Float64|Int\d+|Uint\d+)Array\b/.exec(line);
  if (other && /snapshot/i.test(line))
    problems.push(`${ARCHITECTURE}: snapshots are Float32Array, not ${other[0]}: "${line.trim()}"`);
}
for (const [id, engine] of Object.entries(ENGINES)) {
  const e = engine as unknown as {
    params: Parameters<typeof defaultParams>[0];
    init(p: unknown, rng: ReturnType<typeof createRng>): unknown;
    snapshot?(s: unknown): unknown;
  };
  if (!e.snapshot) continue;
  const snap = e.snapshot(e.init(defaultParams(e.params), createRng(1)));
  if (!(snap instanceof Float32Array))
    problems.push(`engine ${id}: snapshot is not a Float32Array`);
}

if (problems.length) {
  console.error(
    `Content check failed (${problems.length} problem${problems.length > 1 ? 's' : ''}):`,
  );
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log(
  `Content check passed: ${concepts.size} concepts, prerequisite graph is acyclic and ordered, all ids resolve.`,
);
