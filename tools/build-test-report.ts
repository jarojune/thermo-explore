/**
 * Builds the test report the site's <Verified> panels render (architecture §8.6).
 *
 * Input: Vitest JSON reports in reports/ (written by `pnpm test`), and the reports the
 * installed @simengr packages ship in their verification/ folders. Tests from a package link
 * to its repository at the release tag of the installed version.
 * Output: apps/site/src/data/test-report.json, grouping test results by the tags in their
 * names: `@concept:<id>` and `@eq:<id>`. Tags in a describe block apply to every test in it.
 *
 * Run with `pnpm report:tests` after `pnpm test`.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname;
const REPORTS = join(ROOT, 'reports');
const OUT = join(ROOT, 'apps/site/src/data/test-report.json');

interface VitestAssertion {
  ancestorTitles: string[];
  title: string;
  status: 'passed' | 'failed' | 'skipped' | 'pending' | 'todo';
  duration?: number;
}
interface VitestFile {
  name: string;
  assertionResults: VitestAssertion[];
}
interface VitestReport {
  testResults: VitestFile[];
}

export interface ReportedTest {
  name: string;
  file: string;
  status: VitestAssertion['status'];
  durationMs: number;
  /** Source link, for tests that ran in another repository (an installed @simengr package). */
  url?: string;
}

export interface TestReport {
  generatedAt: string;
  commit: string | null;
  totals: { tests: number; passed: number; failed: number; files: number };
  concepts: Record<string, ReportedTest[]>;
  equations: Record<string, ReportedTest[]>;
}

const TAG = /@(concept|eq):([a-z0-9-]+)/g;
const CLAIM = /@claim:[a-z0-9-]+\/[a-z0-9-]+/g;

function commit(): string | null {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();
  } catch {
    return null;
  }
}

interface PackageManifest {
  name: string;
  version: string;
  repository?: { url?: string };
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/** The Vitest reports shipped by the @simengr packages @thermo/core and @thermo/runtime use. */
function simengrReports(): { data: VitestReport; repoUrl: string; tag: string }[] {
  const owners = new Map<string, string>();
  for (const dir of ['packages/core', 'packages/runtime']) {
    const manifest = join(ROOT, dir, 'package.json');
    const pkg = JSON.parse(readFileSync(manifest, 'utf8')) as PackageManifest;
    for (const n of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }))
      if (n.startsWith('@simengr/') && !owners.has(n)) owners.set(n, manifest);
  }
  const names = [...owners.keys()].sort();
  return names.flatMap((name) => {
    const manifestPath = createRequire(owners.get(name)!).resolve(`${name}/package.json`);
    const pkg = JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest;
    const repoUrl = (pkg.repository?.url ?? '').replace(/^git\+/, '').replace(/\.git$/, '');
    const dir = join(dirname(manifestPath), 'verification');
    if (!existsSync(dir)) {
      console.error(`${name}@${pkg.version} ships no verification/ reports.`);
      process.exit(1);
    }
    return readdirSync(dir)
      .filter((f) => /^vitest-.*\.json$/.test(f))
      .map((f) => ({
        data: JSON.parse(readFileSync(join(dir, f), 'utf8')) as VitestReport,
        repoUrl,
        tag: `${name}@${pkg.version}`,
      }));
  });
}

function main() {
  if (!existsSync(REPORTS)) {
    console.error('No reports/ directory: run `pnpm test` first.');
    process.exit(1);
  }
  const files = readdirSync(REPORTS).filter((f) => /^vitest-.*\.json$/.test(f));
  const report: TestReport = {
    generatedAt: new Date().toISOString(),
    commit: commit(),
    totals: { tests: 0, passed: 0, failed: 0, files: 0 },
    concepts: {},
    equations: {},
  };
  const add = (
    data: VitestReport,
    fileOf: (name: string) => string,
    urlOf?: (file: string) => string,
  ) => {
    for (const file of data.testResults) {
      report.totals.files++;
      const path = fileOf(file.name);
      for (const a of file.assertionResults) {
        report.totals.tests++;
        if (a.status === 'passed') report.totals.passed++;
        if (a.status === 'failed') report.totals.failed++;
        const full = [...a.ancestorTitles, a.title].join(' › ');
        const name = full
          .replace(TAG, '')
          // Engine tests also name the claims they check (@claim:<engine>/<id>); not shown here.
          .replace(CLAIM, '')
          .replace(/\s{2,}/g, ' ')
          .replace(/ › $/, '')
          .trim();
        const test: ReportedTest = {
          name,
          file: path,
          status: a.status,
          durationMs: Math.round(a.duration ?? 0),
          ...(urlOf ? { url: urlOf(path) } : {}),
        };
        const seen = new Set<string>();
        for (const [, kind, id] of full.matchAll(TAG)) {
          const key = `${kind}:${id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const bucket = kind === 'concept' ? report.concepts : report.equations;
          (bucket[id!] ??= []).push(test);
        }
      }
    }
  };

  for (const f of files) {
    const data = JSON.parse(readFileSync(join(REPORTS, f), 'utf8')) as VitestReport;
    add(data, (name) => relative(ROOT, name));
  }

  const packages = simengrReports();
  for (const { data, repoUrl, tag } of packages) {
    add(
      data,
      // The report holds the absolute path the tests ran at; keep the part inside the repository.
      (name) => name.match(/(?:^|\/)((?:packages|engines)\/[^/]+\/src\/.+)$/)?.[1] ?? name,
      (file) => `${repoUrl}/blob/${encodeURIComponent(tag)}/${file}`,
    );
  }
  mkdirSync(join(OUT, '..'), { recursive: true });
  writeFileSync(OUT, JSON.stringify(report, null, 1) + '\n');
  console.log(
    `Test report: ${report.totals.passed}/${report.totals.tests} passed from ${files.length} suites; ` +
      `${Object.keys(report.concepts).length} concepts, ${Object.keys(report.equations).length} equations tagged → ${relative(ROOT, OUT)}` +
      (packages.length ? ` (including ${packages.length} reports from @simengr packages)` : ''),
  );
  if (report.totals.failed > 0) process.exitCode = 1;
}

main();
