// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import process from 'node:process';

// The production address: canonical links, the sitemap and social cards use it. A custom domain
// only needs this line (or SITE_URL at build time) changed; see docs/deploy.md.
const site = process.env.SITE_URL ?? 'https://thermo-explore.pages.dev';

export default defineConfig({
  site,
  integrations: [mdx(), react()],
  // Static output (decisions D12); hosting target configured at deploy time.
  output: 'static',
  vite: {
    // Engines run in module workers (packages/runtime/src/engine-worker.ts).
    worker: { format: 'es' },
  },
});
