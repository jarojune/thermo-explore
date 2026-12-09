/**
 * Builds the test report the site's <Verified> panels render (architecture §8.6).
 *
 * Input: Vitest JSON reports in reports/ (written by `pnpm test`).
 * Output: apps/site/src/data/test-report.json, grouping test results by the tags in their
 * names: `@concept:<id>` and `@eq:<id>`. Tags in a describe block apply to every test in it.
 *
 * Run with `pnpm report:tests` after `pnpm test`.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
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
}

export interface TestReport {
  generatedAt: string;
  commit: string | null;
  totals: { tests: number; passed: number; failed: number; files: number };
  concepts: Record<string, ReportedTest[]>;
  equations: Record<string, ReportedTest[]>;
}

const TAG = /@(concept|eq):([a-z0-9-]+)/g;

function commit(): string | null {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();
  } catch {
    return null;
  }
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
  for (const f of files) {
    const data = JSON.parse(readFileSync(join(REPORTS, f), 'utf8')) as VitestReport;
    for (const file of data.testResults) {
      report.totals.files++;
      for (const a of file.assertionResults) {
        report.totals.tests++;
        if (a.status === 'passed') report.totals.passed++;
        if (a.status === 'failed') report.totals.failed++;
        const full = [...a.ancestorTitles, a.title].join(' › ');
        const name = full
          .replace(TAG, '')
          .replace(/\s{2,}/g, ' ')
          .replace(/ › $/, '')
          .trim();
        const test: ReportedTest = {
          name,
          file: relative(ROOT, file.name),
          status: a.status,
          durationMs: Math.round(a.duration ?? 0),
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
  }
  mkdirSync(join(OUT, '..'), { recursive: true });
  writeFileSync(OUT, JSON.stringify(report, null, 1) + '\n');
  console.log(
    `Test report: ${report.totals.passed}/${report.totals.tests} passed from ${files.length} suites; ` +
      `${Object.keys(report.concepts).length} concepts, ${Object.keys(report.equations).length} equations tagged → ${relative(ROOT, OUT)}`,
  );
  if (report.totals.failed > 0) process.exitCode = 1;
}

main();
