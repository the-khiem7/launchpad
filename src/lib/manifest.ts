import { normalizeBase } from './paths.ts';

export const SITE_NAME = 'Launchpad';
export const SITE_DESCRIPTION = 'A small launcher for my public repositories.';
/** Dark ink-blue (dark --bg0 token) and light pearl (light --bg0 token). */
export const THEME_COLOR = '#0b1130';
export const BACKGROUND_COLOR = '#f7f4ee';

/** Web app manifest for Add to Home screen. start_url and scope follow the base path. */
export function buildManifest(base: string | undefined | null) {
  const b = normalizeBase(base);
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    start_url: b,
    scope: b,
    display: 'standalone',
    theme_color: THEME_COLOR,
    background_color: BACKGROUND_COLOR,
    icons: [
      { src: `${b}icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `${b}icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `${b}icons/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
