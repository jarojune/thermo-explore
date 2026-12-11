/**
 * The CI test report (tools/build-test-report.ts), if this build has one. Local builds
 * without `pnpm report:tests` render the Verified panels with a note instead.
 */

import { existsSync, readFileSync } from 'node:fs';

export interface ReportedTest {
  name: string;
  file: string;
  status: 'passed' | 'failed' | 'skipped' | 'pending' | 'todo';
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

const PATH = new URL('./data/test-report.json', import.meta.url);

let cached: TestReport | null | undefined;

export function testReport(): TestReport | null {
  if (cached !== undefined) return cached;
  // During `astro build` the module is bundled; resolve against the project root instead.
  const candidates = [PATH.pathname, `${process.cwd()}/src/data/test-report.json`];
  const found = candidates.find((p) => existsSync(p));
  cached = found ? (JSON.parse(readFileSync(found, 'utf8')) as TestReport) : null;
  return cached;
}

export const REPO_URL = 'https://github.com/jarojune/thermo-explore';
