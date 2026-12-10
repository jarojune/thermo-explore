import { test, expect } from '@playwright/test';
import { hydrated, watchErrors } from './helpers';

test.describe('Unit 5: heat transfer, radiation and diffusion', () => {
  test('conduction: the slab reaches a steady state; painting a heater changes the plate', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/conduction/');
    const sim = await hydrated(page, '[data-sim="grid"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const ledger = sim.getByTestId('heat-ledger');
    await expect(ledger).toContainText('(steady)', { timeout: 30_000 });
    // ΔT/Q̇ for 64 × 40 steel cells: 63/(45 × 40) = 0.035 K·m/W.
    await expect(ledger).toContainText('0.035 K·m/W');
    await expect(ledger).toContainText('Energy check');
    // Series preset: the foam dominates the resistance.
    await sim.getByRole('button', { name: 'Brick and foam' }).click();
    await expect(ledger).toContainText('K·m/W');
    // Paint a heater in the middle of a blank plate.
    await sim.getByRole('button', { name: 'Blank plate' }).click();
    await sim.getByRole('button', { name: 'Pause' }).click();
    await sim.getByLabel('Heater').check();
    const canvas = sim.getByTestId('heat-canvas');
    // Islands above the sim can still be hydrating and change height, so point at the canvas
    // itself (hover re-reads its position) rather than at page coordinates read once.
    const { width, height } = (await canvas.boundingBox())!;
    const at = (dx: number) => ({ position: { x: width / 2 + dx, y: height / 2 } });
    await canvas.hover(at(0));
    await page.mouse.down();
    await canvas.hover(at(20));
    await page.mouse.up();
    await sim.getByLabel('Look').check();
    await expect(async () => {
      await canvas.hover(at(10));
      await expect(sim.getByTestId('heat-probe')).toContainText('(heater)', { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    expect(errors).toEqual([]);
  });

  test('cooling: the Biot number switches the regime', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/convection-and-lumped-cooling/');
    const readout = await hydrated(page, '[data-testid="cooling-readout"]');
    await expect(readout).toContainText('lumped model works');
    await page.getByTestId('cooling-h').locator('input[type="range"]').fill('200');
    await expect(readout).toContainText('centre lags');
    const sim = await hydrated(page, '[data-sim="block"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    expect(errors).toEqual([]);
  });

  test('radiation: the spectrum integrates to σT⁴; a shield cuts the exchange', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/radiation/');
    const planck = await hydrated(page, '[data-testid="planck-readout"]');
    await expect(planck).toContainText('0.502 µm');
    await page.getByRole('button', { name: 'Filament bulb (2800 K)' }).click();
    await expect(planck).toContainText('1.03 µm');
    const rx = await hydrated(page, '[data-testid="rx-readout"]');
    await expect(rx).toContainText('of what black plates would exchange');
    await page.getByTestId('rx-shield').check();
    await expect(rx).toContainText('shield sits at');
    expect(errors).toEqual([]);
  });

  test('diffusion: the tracer sim runs and random walkers spread as ⟨r²⟩ = n', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/diffusion-and-brownian-motion/');
    const sim = await hydrated(page, '[data-sim="tracer"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    await sim.getByRole('button', { name: 'Start measuring from here' }).click();
    const walk = await hydrated(page, '[data-testid="walk-readout"]');
    for (let k = 0; k < 3; k++) await page.getByRole('button', { name: '100 steps' }).click();
    await expect(walk).toContainText('After 300 steps');
    const msd = Number(/⟨r²⟩ = ([\d.]+)/.exec((await walk.textContent()) ?? '')![1]);
    expect(msd).toBeGreaterThan(250);
    expect(msd).toBeLessThan(350);
    await expect(page.getByTestId('brownian-readout')).toContainText('Einstein');
    expect(errors).toEqual([]);
  });
});
