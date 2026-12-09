/**
 * Spike (Phase 0): browser-side costs, measured in headless Chromium.
 *   1. Worker transfer: round trip of a snapshot-sized Float32Array, transferred vs copied.
 *   2. Canvas 2D drawing cost against particle count (same batched-by-colour method as
 *      ParticleCanvas).
 *   3. The real page: frame rate, steps per frame and µs per step at N = 150 and 500.
 *
 * Needs a built site: pnpm build && pnpm --filter @thermo/site exec tsx spikes/browser.ts
 */

import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';

const PORT = 4339;
const server = spawn(
  'pnpm',
  ['exec', 'astro', 'preview', '--port', String(PORT), '--ignore-lock'],
  {
    stdio: 'ignore',
  },
);
await new Promise((r) => setTimeout(r, 3000));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
// tsx keeps function names with an injected __name helper that the page does not have.
await page.addInitScript('globalThis.__name = (f) => f;');
await page.goto(`http://localhost:${PORT}/glossary/`);

const transfer = await page.evaluate(async () => {
  const src = 'onmessage = (e) => postMessage(e.data, e.data.buffer ? [e.data.buffer] : []);';
  const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  const roundTrip = (data: Float32Array, transfer: boolean) =>
    new Promise<number>((resolve) => {
      const t0 = performance.now();
      w.onmessage = () => resolve(performance.now() - t0);
      w.postMessage(data, transfer ? [data.buffer] : []);
    });
  const out: { n: number; transferMs: number; copyMs: number }[] = [];
  for (const n of [150, 500, 2000, 8000]) {
    // The page clock is coarsened (0.1 ms), so time many round trips together.
    const med = async (transfer: boolean) => {
      const bufs = Array.from({ length: 300 }, () => new Float32Array(3 + 3 * n));
      const t0 = performance.now();
      for (const b of bufs) await roundTrip(b, transfer);
      return (performance.now() - t0) / bufs.length;
    };
    out.push({ n, transferMs: await med(true), copyMs: await med(false) });
  }
  w.terminate();
  return out;
});

const render = await page.evaluate(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1040; // 520 CSS px at DPR 2
  document.body.append(canvas);
  const ctx = canvas.getContext('2d')!;
  const out: { n: number; drawMs: number }[] = [];
  for (const n of [150, 500, 2000, 8000]) {
    const L = Math.sqrt(n / (150 / 4900));
    const pts = Array.from({ length: n }, () => [
      Math.random() * L,
      Math.random() * L,
      Math.random() * 3,
    ]);
    const draw = () => {
      ctx.clearRect(0, 0, 1040, 1040);
      const scale = 1000 / (L + 1);
      const paths = Array.from({ length: 8 }, () => new Path2D());
      for (const [x, y, v] of pts) {
        const b = Math.min(7, Math.floor((v! / 3) * 8));
        paths[b]!.moveTo(x! * scale + scale, y! * scale);
        paths[b]!.arc(x! * scale + scale / 2, y! * scale, scale / 2, 0, 2 * Math.PI);
      }
      paths.forEach((p, i) => {
        ctx.fillStyle = `hsl(${i * 40},70%,50%)`;
        ctx.fill(p);
      });
    };
    for (let i = 0; i < 10; i++) draw();
    const t0 = performance.now();
    for (let i = 0; i < 60; i++) draw();
    ctx.getImageData(0, 0, 1, 1); // flush
    out.push({ n, drawMs: (performance.now() - t0) / 60 });
  }
  return out;
});

const real: { query: string; stats: string }[] = [];
for (const [query, speed] of [
  ['', 'Normal'],
  ['?lab.N=500', 'Normal'],
  ['?lab.N=500', 'Fast'],
] as const) {
  await page.goto(`http://localhost:${PORT}/concepts/ideal-gas-law/${query}`);
  const sim = page.locator('[data-sim="lab"]');
  await sim.scrollIntoViewIfNeeded();
  await page.waitForSelector('astro-island:has([data-sim="lab"]):not([ssr])');
  await sim.getByRole('combobox').selectOption({ label: speed });
  await page.waitForTimeout(6000);
  real.push({
    query: `${query || '(default)'} ${speed}`,
    stats: (await page.getByTestId('sim-stats').textContent()) ?? '',
  });
}

await browser.close();
server.kill();

console.log('Worker round trip (mean ms):');
console.table(transfer);
console.log('Canvas draw per frame (ms):');
console.table(render);
console.log('Real page:');
console.table(real);
process.exit(0);
