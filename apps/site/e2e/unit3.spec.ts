import { test, expect } from '@playwright/test';
import { hydrated, watchErrors } from './helpers';

test.describe('Unit 3: statistical mechanics', () => {
  test('Boltzmann: a small solid against a reservoir, and an atmosphere in a box', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/boltzmann-distribution/');
    const sim = await hydrated(page, '[data-sim="reservoir"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    await expect(sim.getByTestId('quanta-boltzmann')).toContainText('Reservoir: 1001 oscillators');
    await expect(sim.getByTestId('quanta-histogram')).toContainText('Dashed: the Boltzmann');

    const gas = await hydrated(page, '[data-sim="atmosphere"]');
    await expect(gas).toHaveAttribute('data-running', 'true');
    const summary = await hydrated(page, '[data-testid="density-summary"]');
    await expect(summary).toContainText('Scale height', { timeout: 15_000 });
    // The gas settles towards the floor: mean height well under half the 24 nm box (8.2 nm predicted, 11.9 nm without gravity).
    await expect
      .poll(
        async () =>
          Number(/Mean height ([\d.]+) nm/.exec((await summary.textContent()) ?? '')?.[1] ?? 99),
        { timeout: 30_000 },
      )
      .toBeLessThan(10.5);
    expect(errors).toEqual([]);
  });

  test('partition function: the level editor responds to presets and temperature', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/partition-function/');
    const editor = await hydrated(page, '.level-editor');
    const readout = editor.getByTestId('level-readout');
    await expect(readout).toContainText('1.368'); // Z = 1 + 1/e at k_BT = ε
    await editor.getByRole('button', { name: 'Add a level' }).click();
    await expect(editor.getByRole('slider', { name: /^Level/ })).toHaveCount(3);
    const level = editor.getByRole('slider', { name: /^Level 2/ });
    await level.focus();
    await level.press('ArrowUp');
    await expect(level).toHaveAttribute('aria-valuenow', '1.05');
    await editor.getByLabel('Start from').selectOption('ladder');
    await expect(editor.getByRole('slider', { name: /^Level/ })).toHaveCount(12);
    expect(errors).toEqual([]);
  });

  test('equipartition: molecules and elements change the curves', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/equipartition-and-freeze-out/');
    const gas = await hydrated(page, '[data-testid="cv-readout"]');
    await expect(gas).toContainText('short of the classical 7/2');
    const solids = await hydrated(page, '[data-testid="solid-readout"]');
    const before = await solids.textContent();
    await page.getByLabel('Element').selectOption('C');
    await expect(solids).toContainText('Diamond at 298 K');
    expect(await solids.textContent()).not.toBe(before);
    expect(errors).toEqual([]);
  });

  test('paramagnet: spins follow tanh; past the midpoint the temperature turns negative', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/paramagnet-and-negative-temperature/');
    const sim = await hydrated(page, '[data-sim="spins"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    await expect(page.getByTestId('spin-canvas').first()).toBeVisible();
    const readout = await hydrated(page, '[data-testid="paramagnet-readout"]');
    await expect(readout).toContainText('Positive temperature');
    const slider = page.getByTestId('paramagnet-up').locator('input');
    await slider.fill('30');
    await expect(readout).toContainText('Negative temperature');
    expect(errors).toEqual([]);
  });

  test('Ising: the lattice runs, and a temperature scan collapses the magnetization', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/ising-model/');
    const sim = await hydrated(page, '[data-sim="ising"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    await expect(sim.getByTestId('mc-readout')).toBeVisible();
    const scan = await hydrated(page, '.ising-scan');
    await scan.getByLabel('Lattice', { exact: true }).selectOption('16');
    await scan.getByRole('button', { name: 'Run the scan' }).click();
    const readout = scan.getByTestId('ising-scan-readout');
    await expect(readout).toContainText('31 of 31', { timeout: 60_000 });
    expect(errors).toEqual([]);
  });
});
