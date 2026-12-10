import { test, expect } from '@playwright/test';
import { expectNoAxeViolations, scrollThrough, watchErrors } from './helpers';

const PAGES = [
  '/',
  '/equations/',
  '/glossary/',
  '/map/',
  '/concepts/quantities-and-units/',
  '/concepts/mechanics-refresher/',
  '/concepts/probability-and-distributions/',
  '/concepts/systems-and-state/',
  '/concepts/particles-in-a-box/',
  '/concepts/pressure-from-collisions/',
  '/concepts/temperature-kinetic-energy/',
  '/concepts/maxwell-boltzmann/',
  '/concepts/ideal-gas-law/',
  '/concepts/zeroth-law/',
  '/concepts/heat-and-work/',
  '/concepts/first-law/',
  '/concepts/processes-and-heat-capacities/',
  '/concepts/entropy-and-irreversibility/',
  '/concepts/entropy-as-counting/',
  '/concepts/heat-engines/',
  '/concepts/third-law/',
  '/concepts/boltzmann-distribution/',
  '/concepts/partition-function/',
  '/concepts/equipartition-and-freeze-out/',
  '/concepts/paramagnet-and-negative-temperature/',
  '/concepts/ising-model/',
  '/concepts/legendre-transforms-and-potentials/',
  '/concepts/maxwell-relations/',
  '/concepts/real-gases/',
  '/concepts/phase-transitions/',
  '/concepts/chemical-potential-and-phase-equilibrium/',
  '/concepts/conduction/',
  '/concepts/convection-and-lumped-cooling/',
  '/concepts/radiation/',
  '/concepts/diffusion-and-brownian-motion/',
  '/concepts/entropy-production/',
  '/concepts/fluctuation-theorems/',
  '/concepts/information-and-thermodynamics/',
  '/concepts/engineering-cycles/',
  '/concepts/sandbox/',
];

for (const path of PAGES) {
  test(`${path} loads cleanly and passes axe`, async ({ page }) => {
    const errors = watchErrors(page);
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toBeVisible();
    await scrollThrough(page);
    await page.waitForTimeout(300);
    await expectNoAxeViolations(page);
    expect(errors).toEqual([]);
  });
}

test('every concept on the home page links to a working page', async ({ page }) => {
  await page.goto('/');
  const links = await page
    .locator('a[href*="/concepts/"]')
    .evaluateAll((as) => [...new Set(as.map((a) => (a as HTMLAnchorElement).pathname))]);
  expect(links.length).toBeGreaterThanOrEqual(9);
  for (const href of links) {
    const res = await page.request.get(href);
    expect(res.status(), href).toBe(200);
  }
});
