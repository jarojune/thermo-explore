// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  integrations: [mdx()],
  // Static output (decisions D12); hosting target configured at deploy time.
  output: 'static',
});
