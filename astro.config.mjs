// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://maximelubrano.fr',
  output: 'static',
  trailingSlash: 'never',
  build: { inlineStylesheets: 'never', format: 'file' },
  devToolbar: { enabled: false },
  vite: { build: { assetsInlineLimit: 0 } },
});
