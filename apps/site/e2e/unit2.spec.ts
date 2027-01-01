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

  test('heat and work: pushing the piston does work on the gas and heats it', async ({ page }) => {
    // The piston's four moves take about 26 s of real time, close to the default limit of 30 s.
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await page.goto('/concepts/heat-and-work/');
    const sim = await hydrated(page, '[data-sim="push"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const canvas = sim.getByTestId('piston-canvas');
    const height = async () =>
      Number(/([\d.]+) nm high/.exec((await canvas.getAttribute('aria-label')) ?? '')?.[1] ?? NaN);
    const press = (name: string) => sim.getByRole('button', { name, exact: true }).click();
    // Starts at the top (34.05 nm), not clamped to the bottom.
    await expect.poll(height).toBeGreaterThan(33);
    await press('Push the piston in');
    await expect.poll(height, { timeout: 20_000 }).toBeLessThan(18);
    // Pull while it is still moving in: it turns round and goes out.
    await press('Pull it out');
    await expect.poll(height, { timeout: 20_000 }).toBeGreaterThan(25);
    await press('Pull it out');
    await expect.poll(height, { timeout: 20_000 }).toBeGreaterThan(33);
    // Push, then stop it part-way with the hot walls: it stays where it was.
    await press('Push the piston in');
    await expect.poll(height, { timeout: 20_000 }).toBeLessThan(28);
    await press('Hot walls, piston still');
    const stopped = await height();
    await page.waitForTimeout(1500);
    expect(Math.abs((await height()) - stopped)).toBeLessThan(0.5);
    expect(errors).toEqual([]);
  });

  test('process explorer: presets change the path and the first-law totals', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/processes-and-heat-capacities/');
    const explorer = await hydrated(page, '.process-explorer');
    const readout = explorer.getByTestId('process-readout');
    await expect(readout).toContainText('From 300 K');
    const before = await readout.textContent();
    await explorer.locator('.choice-row .chip').nth(1).click();
    await expect.poll(async () => readout.textContent()).not.toBe(before);
    await expect(explorer.getByTestId('leg-table')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('cycle builder: Carnot meets its bound; Otto falls short; backwards gives a COP', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/heat-engines/');
    const builder = await hydrated(page, '.cycle-builder');
    const readout = builder.getByTestId('cycle-readout');
    const pct = (text: string | null, re: RegExp) => Number((text ?? '').match(re)?.[1]);
    let text = await readout.textContent();
    expect(pct(text, /= ([\d.]+)%\./)).toBeCloseTo(pct(text, /can beat .*= ([\d.]+)%/), 1);
    await builder.getByRole('radio', { name: 'Otto' }).check();
    await expect(readout).not.toHaveText(text ?? '');
    text = await readout.textContent();
    expect(pct(text, /= ([\d.]+)%\./)).toBeLessThan(pct(text, /can beat .*= ([\d.]+)%/));
    await builder.getByRole('radio', { name: 'Carnot' }).check();
    await builder.getByLabel('Run it backwards').check();
    await expect(readout).toContainText('Refrigerator');
    await expect(builder.getByTestId('sankey')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('entropy as counting: quanta spread from A into B', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/entropy-as-counting/');
    const sim = await hydrated(page, '[data-sim="qx"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const label = sim.getByTestId('quanta-stage').locator('.quanta__label').first();
    const inA = async () => Number((await label.textContent())?.match(/A: (\d+) quanta/)?.[1]);
    await expect.poll(inA, { timeout: 20_000 }).toBeLessThan(65);
    await expect(sim.getByTestId('quanta-readout')).toContainText('ln Ω');
    await expect(sim.getByTestId('quanta-histogram')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('third law: Einstein curves respond to temperature; cooling by halves never reaches zero', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/third-law/');
    const curves = await hydrated(page, '.einstein-curves');
    const readout = curves.getByTestId('einstein-readout');
    await expect(readout).toContainText('At 150 K');
    await curves.getByRole('slider', { name: /^Temperature/ }).fill('20');
    await expect(readout).toContainText('At 20 K');
    const rows = curves.getByTestId('halvings').locator('tbody tr');
    await expect(rows).toHaveCount(7);
    // Six halvings from 20 K: the entropy is tiny (shown as a power of ten) but not zero.
    const lastS = (await rows.nth(6).locator('td').nth(1).textContent())?.trim();
    expect(lastS).toMatch(/^\d[\d.]* × 10⁻/);
    expect(errors).toEqual([]);
  });
});
