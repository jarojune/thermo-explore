import { expect, test } from '@playwright/test';
import { expectNoAxeViolations, watchErrors } from './helpers';

const PROD = 'https://thermo-explore.pages.dev';

test.describe('Site furniture', () => {
  test('an unknown address gets the 404 page, which passes axe and links back in', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    const res = await page.goto('/concepts/no-such-page/');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await page.getByRole('link', { name: /^1\.1 Systems/ }).click();
    await expect(page).toHaveURL(/\/concepts\/systems-and-state\/$/);
    // The browser logs the page's own 404 status; nothing else may fail.
    expect(errors.filter((e) => !/status of 404/.test(e))).toEqual([]);
    expect(errors.length).toBeLessThanOrEqual(1);
    await page.goto('/concepts/no-such-page/');
    await expectNoAxeViolations(page);
  });

  test('pages carry a canonical URL, a description and a social card', async ({ page }) => {
    await page.goto('/concepts/heat-engines/');
    const head = page.locator('head');
    await expect(head.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${PROD}/concepts/heat-engines/`,
    );
    await expect(head.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      `${PROD}/concepts/heat-engines/`,
    );
    await expect(head.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      /· Thermo Explore$/,
    );
    const description = await head.locator('meta[name="description"]').getAttribute('content');
    expect(description?.length).toBeGreaterThan(20);
    await expect(head.locator('meta[property="og:description"]')).toHaveAttribute(
      'content',
      description!,
    );
    await expect(head.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      `${PROD}/og.png`,
    );
    await expect(head.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
  });

  test('the icons and the social image are served', async ({ request }) => {
    for (const [path, type] of [
      ['/favicon.svg', 'image/svg+xml'],
      ['/favicon.ico', 'image/'],
      ['/favicon-32.png', 'image/png'],
      ['/apple-touch-icon.png', 'image/png'],
      ['/og.png', 'image/png'],
    ] as const) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      expect(res.headers()['content-type'], path).toContain(type);
    }
  });

  test('the sitemap lists every concept and robots.txt points to it', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
    expect(locs).toContain(`${PROD}/`);
    expect(locs).toContain(`${PROD}/concepts/systems-and-state/`);
    expect(locs).toContain(`${PROD}/concepts/sandbox/`);
    expect(locs.filter((l) => l.includes('/concepts/'))).toHaveLength(36);
    expect(new Set(locs).size).toBe(locs.length);
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain(`Sitemap: ${PROD}/sitemap.xml`);
  });
});

test('concept pages list their references, with working DOI links @concept:fluctuation-theorems', async ({
  page,
}) => {
  await page.goto('/concepts/fluctuation-theorems/');
  const refs = page.locator('section.references');
  await expect(refs.getByRole('heading', { name: 'References and further reading' })).toBeVisible();
  expect(await refs.locator('li').count()).toBeGreaterThanOrEqual(2);
  await expect(refs.getByRole('link', { name: 'doi:10.1103/PhysRevLett.78.2690' })).toHaveAttribute(
    'href',
    'https://doi.org/10.1103/PhysRevLett.78.2690',
  );
  await expect(refs).toContainText('Jarzynski (1997)');
});
