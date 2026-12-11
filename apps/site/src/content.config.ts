/**
 * Concept collection (architecture §3.5). Frontmatter is validated at build time; equation
 * and engine ids are checked against @thermo/core so a page cannot cite something that does
 * not exist. Cross-entry checks (prerequisites, cycles) run in tools/check-content.ts.
 */

import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { ENGINE_IDS, getEquation } from '@thermo/core';
import { getReference } from './references';

const concepts = defineCollection({
  loader: glob({
    pattern: '**/index.mdx',
    base: './src/content/concepts',
    generateId: ({ data }) => String(data.id),
  }),
  schema: z.object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'kebab-case'),
    number: z.string().regex(/^\d+\.\d+$/, 'e.g. "1.6"'),
    title: z.string(),
    unit: z.number().int().min(0).max(6),
    summary: z.string(),
    status: z.enum(['draft', 'published']),
    level: z.enum(['core', 'deeper', 'optional']).default('core'),
    prerequisites: z.array(z.string()).default([]),
    /** Soft prerequisites: Unit 0 toolkit pages to refresh first if needed (never gating). */
    toolkit: z.array(z.string()).default([]),
    equations: z
      .array(
        z
          .string()
          .refine((id) => getEquation(id) !== undefined, { message: 'unknown equation id' }),
      )
      .default([]),
    engines: z.array(z.enum(ENGINE_IDS)).default([]),
    objectives: z.array(z.string()).default([]),
    /** Sources from the bibliography (src/references.ts), most approachable first. */
    references: z
      .array(
        z.object({
          ref: z
            .string()
            .refine((key) => getReference(key) !== undefined, { message: 'unknown reference' }),
          /** The chapter or section that applies, e.g. '§1.2' or 'ch. 39'. */
          where: z.string().optional(),
          /** Why it is cited, in a few words, when the title doesn't say. */
          why: z.string().optional(),
          /** A deeper link than the entry's own (a single chapter of a free book). */
          url: z.url().optional(),
        }),
      )
      .default([]),
  }),
});

export const collections = { concepts };
