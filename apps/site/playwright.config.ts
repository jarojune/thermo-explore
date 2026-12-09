import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end checks on the built site (architecture §8.5): every page loads without console
 * errors and passes axe; simulations start, controls change observables, URLs reproduce runs.
 * Run `pnpm build` first; the tests serve dist/ with `astro preview`.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:4329',
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm exec astro preview --port 4329 --ignore-lock',
    url: 'http://localhost:4329',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
