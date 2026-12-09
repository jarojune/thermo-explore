import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The JSON report feeds the site's Verified panels (tools/build-test-report.ts).
    reporters: ['default', 'json'],
    outputFile: { json: '../../reports/vitest-runtime.json' },
    include: ['src/**/*.test.ts'],
  },
});
