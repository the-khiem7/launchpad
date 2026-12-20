import { buildManifest } from '../lib/manifest.ts';

export function GET() {
  return new Response(JSON.stringify(buildManifest(import.meta.env.BASE_URL), null, 2) + '\n', {
    headers: { 'Content-Type': 'application/manifest+json' },
  });
}
