import { defineConfig } from 'astro/config';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // TODO: replace with the real domain once registered
  site: 'https://example.com',
  trailingSlash: 'always',
  build: { format: 'directory', assets: 'assets' },
});
