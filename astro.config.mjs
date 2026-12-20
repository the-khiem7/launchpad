import { defineConfig } from 'astro/config';
import { normalizeBase } from './src/lib/paths.ts';

// Base path comes from PUBLIC_BASE: /launchpad/ on GitHub Pages, / on Vercel and locally.
// normalizeBase makes it start and end with "/", the same rule the page links use.
export default defineConfig({
  base: normalizeBase(process.env.PUBLIC_BASE),
});
