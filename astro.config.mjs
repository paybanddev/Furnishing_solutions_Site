import { defineConfig } from 'astro/config';
// Canonical, hreflang and share-image URLs use `site`. On Vercel it follows the project's production domain,
// so after adding a custom domain a redeploy is enough.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'furnishing-solutions.vercel.app';
export default defineConfig({ site: `https://${host}`, build: { inlineStylesheets: 'always' } });
