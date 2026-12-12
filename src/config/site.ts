/**
 * Company facts and deployment settings in one place.
 *
 * Deployment settings come from environment variables (see .env.example), so the same code
 * builds the staging preview and the production site:
 *
 *   PUBLIC_SITE_URL            https://www.your-domain.com   (canonical URLs, sitemap, OG)
 *   PUBLIC_PRODUCTION          true only for the live site   (removes noindex, enables sitemap)
 *   PUBLIC_CONTACT_EMAIL       hello@your-domain.com         (shown and used as fallback)
 *   PUBLIC_FORM_ENDPOINT       https://…                     (POST target for the contact form)
 *   PUBLIC_TURNSTILE_SITE_KEY  0x…                           (optional Cloudflare Turnstile)
 *   PUBLIC_MAP_TILES           https://tile.example/{z}/{x}/{y}.png (AOI map tiles)
 *   PUBLIC_MAP_ATTRIBUTION     © OpenStreetMap contributors
 *
 * Company facts that are still unknown stay empty: empty fields are hidden on the site,
 * never shown as placeholders.
 */
const env = import.meta.env;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

const siteUrl = str(env.PUBLIC_SITE_URL) || 'https://example.com';
const production = str(env.PUBLIC_PRODUCTION) === 'true';

export const SITE = {
  name: 'SARV',
  nameFa: 'سرو',
  /** Registered company name and number: fill in once incorporated; empty = hidden */
  legalName: '',
  registration: '',
  siteUrl,
  /** true only for the live site: robots index, sitemap.xml lists pages */
  production,
  email: str(env.PUBLIC_CONTACT_EMAIL),
  phone: '',
  address: '',
  /** Company social profiles. Empty href = not shown. */
  social: [
    { id: 'linkedin', label: 'LinkedIn', href: str(env.PUBLIC_SOCIAL_LINKEDIN) },
    { id: 'x', label: 'X', href: str(env.PUBLIC_SOCIAL_X) },
  ],
  /** Contact form backend. Empty = the form says it is not connected and offers email. */
  formEndpoint: str(env.PUBLIC_FORM_ENDPOINT),
  turnstileSiteKey: str(env.PUBLIC_TURNSTILE_SITE_KEY),
  /** Upload limits for area-of-interest files */
  upload: { maxMB: 10, types: ['.kml', '.kmz', '.geojson', '.json', '.zip'] },
  /** Raster tiles for the AOI map (any XYZ provider your licence allows) */
  mapTiles: str(env.PUBLIC_MAP_TILES) || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  mapAttribution: str(env.PUBLIC_MAP_ATTRIBUTION) || '© OpenStreetMap contributors',
  /**
   * Persian (فارسی) version. Off for now: no /fa/ pages and no language switch.
   * To bring it back: set true and rename src/pages/_fa to src/pages/fa. Missing Persian
   * strings fall back to English, so translate src/i18n/fa.ts before launch.
   */
  persian: false,
  /** true = any remaining [[placeholder]] text is highlighted (staging only) */
  draft: !production,
  year: 2026,
} as const;
