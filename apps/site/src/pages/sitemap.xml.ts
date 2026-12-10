import type { APIRoute } from 'astro';
import { concepts, href } from '../lib';

/** Every indexable page: the hubs and each published concept. */
export const GET: APIRoute = async ({ site }) => {
  const paths = [
    '/',
    '/map/',
    '/equations/',
    '/glossary/',
    ...(await concepts())
      .filter((c) => c.data.status === 'published')
      .map((c) => `/concepts/${c.id}/`),
  ];
  const urls = paths.map((p) => `  <url><loc>${new URL(href(p), site).href}</loc></url>`);
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
