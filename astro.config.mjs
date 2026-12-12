import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

// Deployment settings live in .env (see .env.example). PUBLIC_SITE_URL sets canonical URLs.
const env = loadEnv(process.env.NODE_ENV || 'production', process.cwd(), '');
const site = (env.PUBLIC_SITE_URL || 'https://example.com').replace(/\/+$/, '');

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site,
  trailingSlash: 'always',
  build: { format: 'directory', assets: 'assets' },
});
