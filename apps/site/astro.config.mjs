// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';

export default defineConfig({
  integrations: [mdx(), react()],
  // Static output (decisions D12); hosting target configured at deploy time.
  output: 'static',
  vite: {
    // Engines run in module workers (packages/runtime/src/engine-worker.ts).
    worker: { format: 'es' },
  },
});
