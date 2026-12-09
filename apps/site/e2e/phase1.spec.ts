import { test, expect } from '@playwright/test';
import { hydrated, watchErrors } from './helpers';

const number = (s: string | null) =>
  Number(
    (s ?? '')
      .replace('−', '-')
      .replace(/,/g, '')
      .match(/-?[\d.]+/)?.[0],
  );

test.describe('Unit 0 toolkit', () => {
  test('the unit converter converts between compatible units and refuses others', async ({
    page,
  }) => {
    await page.goto('/concepts/quantities-and-units/');
    const conv = await hydrated(page, '.unit-converter');
    await conv.getByLabel('Quantity').fill('60 mph');
    await conv.getByLabel('Convert to').fill('km/h');
    await expect(page.getByTestId('converter-result')).toContainText('96.5');
    await conv.getByLabel('Convert to').fill('kg');
    await expect(page.getByTestId('converter-result')).toHaveClass(/field-error/);
  });

  test('the dimension game gives feedback and checks your own formula', async ({ page }) => {
    await page.goto('/concepts/quantities-and-units/');
    const game = await hydrated(page, '.dimension-game');
    await game.getByRole('button', { name: 'Dimensionally valid' }).click();
    await expect(page.getByTestId('puzzle-feedback')).toContainText(/Right\.|Not quite\./);
    await game.getByText('Check your own formula').click();
    const own = game.getByLabel(/Formula, using/);
    await own.fill('E = m * v');
    await expect(page.getByTestId('own-formula-check')).toContainText('Inconsistent');
    await own.fill('E = m * v^2');
    await expect(page.getByTestId('own-formula-check')).toContainText('Consistent');
  });

  test('the dice sampler builds a distribution', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/probability-and-distributions/');
    const summary = await hydrated(page, '[data-testid="dice-summary"]');
    const before = await summary.textContent();
    await page.getByRole('button', { name: /Roll/ }).first().click();
    await expect(summary).not.toHaveText(before!);
    expect(errors).toEqual([]);
  });
});

test.describe('Unit 1 simulations', () => {
  test('particles in a box: follow one particle', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/particles-in-a-box/');
    const sim = await hydrated(page, '[data-sim="box"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const follow = sim.getByRole('checkbox', { name: 'Follow one particle' });
    await follow.uncheck();
    await expect(follow).not.toBeChecked();
    await follow.check();
    expect(errors).toEqual([]);
  });

  test('temperature: thermal walls show their temperature and the bound equation uses it', async ({
    page,
  }) => {
    await page.goto('/concepts/temperature-kinetic-energy/');
    const sim = await hydrated(page, '[data-sim="lab"]');
    await expect(sim.getByRole('spinbutton', { name: /Wall temperature/ })).toHaveValue('600');
    const check = await hydrated(page, '[data-testid="equation-check"]');
    await expect(check).toContainText('meV', { timeout: 15_000 });
    // Switching to reflecting walls hides the wall temperature control.
    await sim.getByRole('combobox', { name: 'Walls' }).selectOption({ label: 'Reflecting' });
    await expect(sim.getByRole('spinbutton', { name: /Wall temperature/ })).toHaveCount(0);
  });

  test('Maxwell–Boltzmann: the histogram fills and survives a disturbance', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/maxwell-boltzmann/');
    await hydrated(page, '[data-sim="lab"]');
    const summary = await hydrated(page, '[data-testid="histogram-summary"]');
    await expect(summary).toContainText('speeds pooled', { timeout: 15_000 });
    // The theory curve is drawn at the histogram's scale (a peak, not a flat line on the axis).
    const curve = page.locator('.speed-histogram path.plot-line.theory');
    await expect
      .poll(async () => (await curve.boundingBox())?.height ?? 0, { timeout: 10_000 })
      .toBeGreaterThan(100);
    await page.getByRole('button', { name: 'Equal speeds' }).click();
    await expect(summary).toContainText('speeds pooled', { timeout: 15_000 });
    expect(errors).toEqual([]);
  });

  test('ideal gas law: the virial route reports a second pressure', async ({ page }) => {
    await page.goto('/concepts/ideal-gas-law/');
    await hydrated(page, '[data-sim="lab"]');
    await expect(page.getByTestId('virial-readout')).toContainText('mN/m', { timeout: 20_000 });
    const restart = page.getByRole('button', { name: 'Restart averages' });
    await expect(restart).toBeVisible();
    await restart.click();
  });
});

test.describe('progress', () => {
  test('marking a concept as understood shows on the concept map', async ({ page }) => {
    await page.goto('/concepts/systems-and-state/');
    const mark = await hydrated(page, '[data-testid="mark-understood"]');
    await mark.click();
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/map/');
    const count = await hydrated(page, '[data-testid="progress-count"]');
    await expect(count).toContainText(/^1 of \d+ concepts/);
    expect(number(await count.textContent())).toBe(1);
  });
});
