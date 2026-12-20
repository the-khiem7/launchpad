import { defineConfig } from 'astro/config';

// Base path comes from PUBLIC_BASE (for project pages); default is the site root.
export default defineConfig({
  base: process.env.PUBLIC_BASE ?? '/',
});
