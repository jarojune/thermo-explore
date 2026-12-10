import { test, expect } from '@playwright/test';
import { hydrated, watchErrors } from './helpers';

test.describe('Unit 4: potentials and phases', () => {
  test('Legendre: the slider moves the tangent; the chooser names the potential', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/legendre-transforms-and-potentials/');
    const readout = await hydrated(page, '[data-testid="legendre-readout"]');
    await expect(readout).toContainText('3.718 kJ');
    await page.getByTestId('legendre-T').locator('input').fill('200');
    await expect(readout).toContainText('negative');
    const chooser = await hydrated(page, '[data-testid="potential-readout"]');
    await page.getByLabel(/T and V/).check();
    await expect(chooser).toContainText('Helmholtz');
    expect(errors).toEqual([]);
  });

  test('Maxwell relations: both sides agree for every fluid', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/maxwell-relations/');
    const readout = await hydrated(page, '[data-testid="maxwell-readout"]');
    await expect(readout).toContainText('better than 1 part in a million');
    await page.getByLabel('Fluid').selectOption('CO2');
    await expect(readout).toContainText('better than 1 part in a million');
    expect(errors).toEqual([]);
  });

  test('real gases: attracting atoms push less than an ideal gas when cool', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/real-gases/');
    const sim = await hydrated(page, '[data-sim="attract"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const z = sim.getByTestId('compressibility-readout');
    await expect(z).toContainText('second-virial prediction', { timeout: 15_000 });
    // At 100 K, Z is below 1 (prediction about 0.95).
    await expect
      .poll(
        async () => {
          const m = /Z = PA\/\(NkBT\):\s*([\d.]+)/.exec((await z.textContent()) ?? '');
          return m ? Number(m[1]) : 9;
        },
        { timeout: 30_000 },
      )
      .toBeLessThan(1);
    const vdw = await hydrated(page, '[data-testid="vdw-readout"]');
    await expect(vdw).toContainText('no liquid');
    expect(errors).toEqual([]);
  });

  test('phase transitions: equal areas give the vapour pressure; cold walls condense the gas', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/phase-transitions/');
    const sim = await hydrated(page, '[data-sim="condense"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    await sim.getByRole('button', { name: 'Cool the walls: 40 K' }).click();
    const areas = await hydrated(page, '[data-testid="vdw-areas"]');
    await expect(areas).toContainText('too high');
    await areas.getByRole('button', { name: 'Equalize the areas' }).click();
    await expect(areas).toContainText('equal');
    expect(errors).toEqual([]);
  });

  test('phase equilibrium: the isobar slider moves the boiling point', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/chemical-potential-and-phase-equilibrium/');
    const readout = await hydrated(page, '[data-testid="phase-readout"]');
    const before = await readout.textContent();
    await page.getByTestId('phase-p').locator('input').fill('180');
    await expect(readout).not.toHaveText(before ?? '');
    await expect(page.getByTestId('phase-clapeyron')).toHaveText(
      (await page.getByTestId('phase-numeric').textContent()) ?? '',
    );
    expect(errors).toEqual([]);
  });
});
