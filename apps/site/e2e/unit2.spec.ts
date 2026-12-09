import { test, expect } from '@playwright/test';
import { hydrated, watchErrors } from './helpers';

const kelvin = (s: string | null) => Number((s ?? '').match(/([\d.]+) K/)?.[1]);

test.describe('Unit 2: the laws', () => {
  test('zeroth law: heat flows until temperatures meet; the thermometer moves', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/zeroth-law/');
    const sim = await hydrated(page, '[data-sim="net"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const stage = page.getByTestId('network-stage');
    await expect(stage).toHaveAttribute('aria-label', /Heat flows from A to B/);
    // The gap between A and B closes.
    const a = stage.locator('[data-body="A"] .network-body__temp');
    const b = stage.locator('[data-body="B"] .network-body__temp');
    await expect
      .poll(async () => kelvin(await a.textContent()) - kelvin(await b.textContent()), {
        timeout: 20_000,
      })
      .toBeLessThan(20);
    await sim.getByRole('button', { name: 'Thermometer', exact: true }).click();
    await expect(stage.locator('[data-body="C"]')).toBeVisible();
    await sim.getByRole('button', { name: 'Move the thermometer' }).click();
    await expect(stage).toHaveAttribute('aria-label', /C at/);
    const check = await hydrated(page, '[data-testid="equation-check"]');
    await expect(check).toContainText('equation predicts');
    expect(errors).toEqual([]);
  });

  test('zeroth law, inside: a conducting partition brings two gases together', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/zeroth-law/');
    const sim = await hydrated(page, '[data-sim="chambers"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    await expect(page.getByTestId('piston-canvas')).toBeVisible();
    const temps = page.getByTestId('chamber-temperatures').locator('.gauge__readout');
    await expect(temps.first()).toContainText('K', { timeout: 10_000 });
    await expect
      .poll(
        async () =>
          kelvin(await temps.nth(0).textContent()) - kelvin(await temps.nth(1).textContent()),
        {
          timeout: 20_000,
        },
      )
      .toBeLessThan(200);
    expect(errors).toEqual([]);
  });
});
