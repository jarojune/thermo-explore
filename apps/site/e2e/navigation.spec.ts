import { test, expect } from '@playwright/test';

const FIRST = '/concepts/quantities-and-units/';

/** The concept number shown in the page's "Unit n: … · u.i" line. */
function numberOf(html: string): string {
  const m = /Unit \d+: [^<]*· (\d+\.\d+)/.exec(html);
  if (!m) throw new Error('no concept number on the page');
  return m[1]!;
}

function link(html: string, rel: 'next' | 'prev'): string | undefined {
  return new RegExp(`<a[^>]*rel="${rel}"[^>]*href="([^"]+)"`).exec(html)?.[1];
}

/** 0.3 → 1.1, 1.6 → 2.1, otherwise u.i → u.(i+1). */
function follows(a: string, b: string): boolean {
  const [au, ai] = a.split('.').map(Number);
  const [bu, bi] = b.split('.').map(Number);
  return (bu === au && bi === ai! + 1) || (bu === au! + 1 && bi === 1);
}

test.describe('Concept pager', () => {
  test('Next links visit every concept in order, and Previous links lead back', async ({
    request,
  }) => {
    const visited: { path: string; num: string }[] = [];
    let path: string | undefined = FIRST;
    while (path) {
      const html = await (await request.get(path)).text();
      const num = numberOf(html);
      const prev = link(html, 'prev');
      if (visited.length === 0) expect(prev, `${num} has no previous page`).toBeUndefined();
      else {
        const before = visited[visited.length - 1]!;
        expect(follows(before.num, num), `${before.num} → ${num}`).toBe(true);
        expect(prev, `Previous on ${num}`).toBe(before.path);
      }
      visited.push({ path, num });
      expect(visited.length).toBeLessThan(200);
      path = link(html, 'next');
    }
    expect(visited[0]!.num).toBe('0.1');
    // every concept page in the build is in the chain
    const map = await (await request.get('/map/')).text();
    const ids = new Set([...map.matchAll(/\/concepts\/([a-z0-9-]+)\//g)].map((m) => m[1]));
    expect(visited.length).toBe(ids.size);
  });

  test('1.3 links straight to 1.4', async ({ page }) => {
    await page.goto('/concepts/pressure-from-collisions/');
    const pager = page.getByRole('navigation', { name: 'Previous and next concept' });
    await pager.getByRole('link', { name: /Next.*1\.4/ }).click();
    await expect(page).toHaveURL(/\/concepts\/temperature-kinetic-energy\/$/);
    await expect(
      page.getByRole('navigation', { name: 'Previous and next concept' }).getByRole('link', {
        name: /Previous.*1\.3/,
      }),
    ).toBeVisible();
  });
});
