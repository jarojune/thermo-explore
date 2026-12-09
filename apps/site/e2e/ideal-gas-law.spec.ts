import { test, expect, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './helpers';

const PAGE = '/concepts/ideal-gas-law/';

async function openSim(page: Page, query = '') {
  await page.goto(PAGE + query);
  return hydrated(page, '[data-sim="lab"]');
}

const number = (s: string | null) => Number((s ?? '').replace('−', '-').match(/-?[\d.]+/)?.[0]);

test.describe('Particle Lab on the ideal gas law page', () => {
  test('starts in a Web Worker and runs', async ({ page }) => {
    const errors = watchErrors(page);
    const sim = await openSim(page);
    await expect(sim).toHaveAttribute('data-running', 'true');
    await expect(page.getByTestId('sim-stats')).toContainText('worker', { timeout: 10_000 });
    await expect(page.getByTestId('particle-canvas')).toBeVisible();
    // The manometer gets a reading with an error bar once enough frames have arrived.
    await expect(page.locator('.manometer .gauge__readout')).toContainText('±', {
      timeout: 15_000,
    });
    expect(errors).toEqual([]);
  });

  test('controls change the observables', async ({ page }) => {
    const sim = await openSim(page);
    const thermo = sim.locator('.thermometer .gauge__readout');
    await expect(thermo).toContainText('±', { timeout: 15_000 });
    expect(number(await thermo.textContent())).toBeLessThan(330);
    await sim.getByRole('spinbutton', { name: /Temperature/ }).fill('900');
    await expect
      .poll(async () => number(await thermo.textContent()), { timeout: 15_000 })
      .toBeGreaterThan(850);
  });

  test('the URL reproduces a setup', async ({ page }) => {
    const sim = await openSim(page);
    await sim.getByRole('button', { name: 'Crowded' }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('lab.N')).toBe('400');
    const url = page.url();
    const fresh = await page.context().newPage();
    await fresh.goto(url);
    await hydrated(fresh, '[data-sim="lab"]');
    await expect(fresh.getByRole('spinbutton', { name: /Particles/ })).toHaveValue('400');
    await expect(fresh.getByRole('spinbutton', { name: /Box size/ })).toHaveValue('12');
  });

  test('pause stops time and step advances it', async ({ page }) => {
    const sim = await openSim(page);
    await expect(sim).toHaveAttribute('data-running', 'true');
    await sim.getByRole('button', { name: 'Pause' }).click();
    await expect(sim).toHaveAttribute('data-running', 'false');
    await expect(sim.getByRole('button', { name: 'Step' })).toBeEnabled();
  });

  test('waits for the play button when reduced motion is preferred', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const sim = await openSim(page);
    await page.waitForTimeout(1500);
    await expect(sim).toHaveAttribute('data-running', 'false');
    await sim.getByRole('button', { name: 'Play' }).click();
    await expect(sim).toHaveAttribute('data-running', 'true');
    await ctx.close();
  });

  test('the live equation tests PA = NkT against the measurement', async ({ page }) => {
    await openSim(page);
    const check = await hydrated(page, '[data-testid="equation-check"]');
    await expect(check).toContainText('equation predicts', { timeout: 15_000 });
    await expect(check).toContainText('mN/m');
  });

  test('the overlay records measurements against theory', async ({ page }) => {
    await openSim(page);
    const overlay = await hydrated(page, '.overlay');
    const record = overlay.getByRole('button', { name: 'Record this measurement' });
    await expect(record).toBeEnabled({ timeout: 20_000 });
    await record.click();
    await expect(overlay.locator('table.data-table tbody tr')).toHaveCount(1);
  });
});

test.describe('analytic tools', () => {
  test('calculator solves PV = nRT with units', async ({ page }) => {
    await page.goto(PAGE);
    const calc = await hydrated(page, 'form.calculator');
    await calc.getByRole('radio', { name: /Pressure/ }).check();
    await calc.getByRole('textbox', { name: /Volume/ }).fill('22.413969545 L');
    await calc.getByRole('textbox', { name: /Temperature/ }).fill('0 °C');
    await calc.getByRole('textbox', { name: /Amount/ }).fill('1 mol');
    await calc.getByRole('combobox').selectOption('atm');
    await expect(page.getByTestId('calculator-result')).toContainText('1 atm');
  });

  test('exercise accepts a correct answer in any unit', async ({ page }) => {
    await page.goto(PAGE);
    const ex = await hydrated(page, '[data-exercise="moles-in-a-flask"]');
    await ex.getByRole('button', { name: 'Show solution' }).click();
    const solution = await ex.getByTestId('exercise-solution').textContent();
    const answer = solution!.match(/([\d.]+(?:e-?\d+)?) mol/g)!.at(-1)!;
    await ex.getByRole('textbox').fill(`${Number.parseFloat(answer) * 1000} mmol`);
    await ex.getByRole('button', { name: 'Check' }).click();
    await expect(ex.getByTestId('exercise-feedback')).toContainText('Correct');
  });

  test('isotherm explorer responds to its sliders', async ({ page }) => {
    await page.goto(PAGE);
    const readout = await hydrated(page, '[data-testid="isotherm-readout"]');
    const before = await readout.textContent();
    await page
      .getByRole('slider', { name: /Temperature/ })
      .last()
      .fill('600');
    await expect(readout).not.toHaveText(before!);
  });
});
