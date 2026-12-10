import { test, expect } from '@playwright/test';
import { hydrated, watchErrors } from './helpers';

test.describe('Unit 6: frontiers', () => {
  test('entropy production: the slab settles to Q̇(1/T_c − 1/T_h)', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/entropy-production/');
    const sim = await hydrated(page, '[data-sim="bar"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const entropy = sim.getByTestId('heat-entropy');
    await expect(entropy).toContainText('Steady', { timeout: 30_000 });
    // 2857 W/m × (1/273.15 − 1/373.15) K⁻¹ = 2.80 W/(K·m).
    const m = /produced inside the plate ([\d.]+) W\/K/.exec((await entropy.textContent()) ?? '')!;
    expect(Number(m[1])).toBeCloseTo(2.8, 1);
    await sim.getByLabel('Temperature', { exact: true }).check();
    await expect(sim.getByTestId('heat-canvas')).toHaveAttribute('aria-label', /Heat map/);
    expect(errors).toEqual([]);
  });

  test('fluctuation theorems: few-molecule chambers run; Jarzynski recovers ΔF', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/fluctuation-theorems/');
    const sim = await hydrated(page, '[data-sim="few"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const lab = await hydrated(page, '[data-testid="jarzynski-readout"]');
    await expect(lab).toContainText('ΔF = 0.693 kT');
    const estimate = Number(
      /Jarzynski: .*?= ([\d.]+)\s*kT/.exec((await lab.textContent()) ?? '')![1],
    );
    expect(Math.abs(estimate - 0.693)).toBeLessThan(0.1);
    await page.getByRole('radio', { name: /Drag the trap/ }).check();
    await expect(lab).toContainText('ΔF = 0 kT');
    expect(errors).toEqual([]);
  });

  test('information: the demon sorts; Szilard gives ln 2; erasure costs at least ln 2', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/information-and-thermodynamics/');
    const sim = await hydrated(page, '[data-sim="demon"]');
    await expect(sim).toHaveAttribute('data-running', 'true');
    const ledger = sim.getByTestId('demon-ledger');
    await expect(ledger).toBeVisible();
    await expect
      .poll(
        async () => Number(/recorded\)\s*(\d+)/.exec((await ledger.textContent()) ?? '')?.[1] ?? 0),
        { timeout: 20_000 },
      )
      .toBeGreaterThan(20);
    const szilard = await hydrated(page, '[data-testid="szilard-readout"]');
    await page.getByRole('button', { name: '100 cycles' }).click();
    await expect(szilard).toContainText('Average over 100 cycles: 0.693 kT');
    const erasure = await hydrated(page, '[data-testid="erasure-readout"]');
    await page.getByRole('button', { name: /^Erase \d+ bits$/ }).click();
    await expect(erasure).toContainText('reset correctly', { timeout: 30_000 });
    const mean = Number(/⟨W⟩ = ([\d.]+)/.exec((await erasure.textContent()) ?? '')![1]);
    expect(mean).toBeGreaterThan(0.69);
    expect(errors).toEqual([]);
  });

  test('engineering cycles: Rankine and refrigerator respond to their controls', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/engineering-cycles/');
    const rankine = await hydrated(page, '[data-testid="rankine-readout"]');
    const eff = async () =>
      Number(/Thermal efficiency.*?= ([\d.]+) %/.exec((await rankine.textContent()) ?? '')![1]);
    const ideal = await eff();
    expect(ideal).toBeGreaterThan(35);
    expect(ideal).toBeLessThan(45);
    await page.getByTestId('rankine-eta-t').locator('input[type="range"]').fill('0.8');
    await expect.poll(eff).toBeLessThan(ideal);
    const fridge = await hydrated(page, '[data-testid="fridge-readout"]');
    await expect(fridge).toContainText('COP');
    await expect(page.getByTestId('fridge-states').locator('tbody tr')).toHaveCount(4);
    expect(errors).toEqual([]);
  });

  test('sandbox: switch labs, plot an observable, and restore the setup from the link', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/sandbox/');
    const box = page.getByTestId('sandbox');
    await box.scrollIntoViewIfNeeded();
    await expect(box.locator('[data-sim="piston-lab"]')).toHaveAttribute('data-running', 'true');
    await box.getByTestId('sandbox-lab').selectOption('heat-grid');
    const grid = box.locator('[data-sim="heat-grid"]');
    await expect(grid).toHaveAttribute('data-running', 'true');
    await box.getByLabel('Entropy production', { exact: true }).first().check();
    await expect(grid.getByTestId('heat-entropy')).toBeVisible();
    await box.getByTestId('sandbox-observables').getByLabel('Sgen', { exact: true }).check();
    await expect(box.getByRole('region', { name: /Sgen against time|Entropy/ })).toHaveCount(1);
    await expect(page).toHaveURL(/lab=heat-grid/);
    await expect(page).toHaveURL(/view=entropy/);
    await expect(page).toHaveURL(/plot=Tmean%2CSgen|plot=Tmean,Sgen/);
    // A fresh visit to the same link rebuilds the same setup.
    const url = page.url();
    await page.goto('about:blank');
    await page.goto(url);
    await page.getByTestId('sandbox').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-sim="heat-grid"]')).toBeVisible();
    await expect(page.getByTestId('heat-entropy')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
