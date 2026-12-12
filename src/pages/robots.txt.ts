import type { APIRoute } from 'astro';
import { SITE } from '../config/site';

/** Production: crawl everything and point at the sitemap. Staging: crawl nothing. */
export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL(SITE.siteUrl);
  const body = SITE.production
    ? `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', base).href}\n`
    : `# Staging build: not for search engines\nUser-agent: *\nDisallow: /\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
