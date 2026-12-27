import { defineConfig } from 'astro/config';
// Change `site` to the real domain before launch: canonical and hreflang URLs use it.
export default defineConfig({ site: 'https://fs-eg.org', build: { inlineStylesheets: 'always' } });
