import type { APIRoute } from 'astro';
import { SITE } from '../config/site';
import { pages } from '../data/pages';

/** Lists the public pages; staging builds publish an empty sitemap. */
export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL(SITE.siteUrl);
  const urls = SITE.production
    ? pages.map((p) => `  <url><loc>${new URL(p.path, base).href}</loc><changefreq>${p.freq}</changefreq><priority>${p.priority}</priority></url>`).join('\n')
    : '';
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
