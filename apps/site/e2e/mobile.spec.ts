import { test, expect } from '@playwright/test';
import { hydrated, watchErrors } from './helpers';

// A phone-sized touch screen (iPhone 13 viewport).
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test.describe('controls on a phone', () => {
  test('sliders span the width and a number box can be cleared and retyped', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/concepts/ideal-gas-law/');
    const sim = await hydrated(page, '[data-sim="lab"]');
    const slider = sim.locator('.param-control input[type="range"]').nth(1);
    const box = await slider.boundingBox();
    expect(box!.width).toBeGreaterThan(250);
    expect(box!.height).toBeGreaterThanOrEqual(40);

    const T = sim.getByRole('spinbutton', { name: /Temperature/ });
    await T.tap();
    await T.fill('');
    await expect(T).toHaveValue('');
    await T.pressSequentially('5');
    // Below the 30 K minimum: kept as typed and explained, not rewritten.
    await expect(T).toHaveValue('5');
    await expect(sim.locator('.number-field__hint')).toHaveText('Enter a value from 30 to 1200 K.');
    await T.pressSequentially('00');
    await expect(T).toHaveValue('500');
    await expect(slider).toHaveAttribute('aria-valuetext', '500 K');
    expect(errors).toEqual([]);
  });

  test('widget sliders span the width too', async ({ page }) => {
    await page.goto('/concepts/phase-transitions/');
    const widget = await hydrated(page, '.vdw-explorer');
    const box = await widget.locator('input[type="range"]').first().boundingBox();
    expect(box!.width).toBeGreaterThan(250);
  });
});
