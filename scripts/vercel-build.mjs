// Build step for Vercel: live fetch when a token is set, otherwise the committed snapshot, then the site build with base "/".
// With GITHUB_TOKEN set (a read-only token on the Vercel project) the fetch runs live.
// Without it the GraphQL API usually refuses the call; the build then stops with a clear
// message, unless a repos.json is already present.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const run = (cmd, env = {}) =>
  spawnSync(cmd, { cwd: root, stdio: 'inherit', shell: true, env: { ...process.env, ...env } }).status ?? 1;

const hasToken = Boolean(process.env.GITHUB_TOKEN?.trim());
const snapshot = existsSync(join(root, 'src', 'data', 'repos.json'));
let fetched = false;
if (hasToken) {
  fetched = run('npm run fetch', { LAUNCHPAD_LIVE: 'yes' }) === 0;
} else if (snapshot) {
  console.log('GITHUB_TOKEN is not set: building from the committed snapshot src/data/repos.json.');
  fetched = true;
} else {
  console.log('GITHUB_TOKEN is not set and there is no snapshot: trying an unauthenticated fetch (the API may refuse it).');
  fetched = run('npm run fetch', { LAUNCHPAD_LIVE: 'yes' }) === 0;
}

if (!fetched && !existsSync(join(root, 'src', 'data', 'repos.json'))) {
  console.error(
    hasToken
      ? 'Fetch failed and there is no src/data/repos.json. See the error above.'
      : 'Fetch failed without a token (the API rate limit or auth rule blocked it) and there is no src/data/repos.json. ' +
        'Set GITHUB_TOKEN (read-only, public data) in the Vercel project settings and build again.',
  );
  process.exit(1);
}
if (!fetched) console.warn('Fetch failed; building with the existing src/data/repos.json.');

process.exit(run('npm run build', { PUBLIC_BASE: '/' }));
