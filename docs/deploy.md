# Deploy

**Status: not done yet.** Everything below is prepared in the repository and tested locally with fixtures. Nothing has been pushed, no repository exists on GitHub, and no workflow has run.

## How it is set up

| Target | Address | Rebuilt | Base path |
| --- | --- | --- | --- |
| GitHub Pages | `https://<owner>.github.io/launchpad/` | on every push to `main`, daily at 03:17 UTC, and by hand | `/launchpad/` |
| Vercel | the project's Vercel address | on every commit only | `/` |

One codebase serves both. The base path comes from the environment variable `PUBLIC_BASE`. `astro.config.mjs` and the page links normalize it the same way (leading and trailing slash), so `/launchpad` and `/launchpad/` behave alike.

Files: `.github/workflows/pages.yml`, `vercel.json`, `scripts/vercel-build.mjs`, `scripts/check-links.mjs`, `.nvmrc` (Node 24).

## Turn on GitHub Pages (owner steps)

1. Create a public repository named `launchpad` under your account and push this project to its `main` branch.
2. In the repository, open Settings, then Pages, and set **Source** to **GitHub Actions**.
3. Open the Actions tab and run the **Pages** workflow once with **Run workflow** (or push a commit). The first run fetches every repository, so it is the slowest.
4. The site appears at `https://<owner>.github.io/launchpad/`.

If the repository has another name, change `PUBLIC_BASE` in `.github/workflows/pages.yml` to `/<name>/`.

To list another account, set the repository variable or workflow env `LAUNCHPAD_OWNER`. The default is `the-khiem7`.

### What the workflow does

1. Checks out the code, sets up Node from `.nvmrc`, runs `npm ci` with the npm cache.
2. Restores `.cache/github`. Repository details are stored per repository and last push time, so unchanged repositories are not fetched again. The cache key changes every run and falls back to the newest earlier cache.
3. Runs `npm run fetch` live (`LAUNCHPAD_LIVE=yes`). It authenticates with the built-in `GITHUB_TOKEN`, read-only on public data. No other secret is used.
4. Runs `npm test`, `npm run build` with `PUBLIC_BASE=/launchpad/`, and `npm run check:links`.
5. Uploads `dist` and deploys it in a second job in the `github-pages` environment. Runs do not overlap (one concurrency group, queued, not cancelled).

Permissions are `contents: read`, `pages: write`, `id-token: write`.

Actions are referenced by major version tag (`@v4`). For stricter supply-chain control they can be pinned by commit SHA instead.

## Turn on Vercel (optional)

1. Import the repository in Vercel. Vercel detects Astro from `vercel.json` (framework preset: install from the lockfile, output `dist`). The only override is the build command `node scripts/vercel-build.mjs`, which runs the data fetch and then the build with base `/`.
2. Add one environment variable to the project: `GITHUB_TOKEN`, a read-only token that can read public repository data (a fine-grained token with no extra permissions is enough).
3. Deploy. Vercel rebuilds only when a commit arrives, so its data is as old as the last commit.

The build script runs the live fetch (with the token when present), then `npm run build` with `PUBLIC_BASE=/`. Without a token the fetch is still tried, but the GitHub GraphQL API normally refuses unauthenticated calls, and the build then stops with a message asking for the token.

The headers in `vercel.json` set `nosniff`, a strict referrer policy, `X-Frame-Options: DENY` and a minimal permissions policy, and give files under `/_astro/` a one-year immutable cache.

## Checks you can run locally

```
npm test
PUBLIC_BASE=/launchpad/ npm run build && PUBLIC_BASE=/launchpad/ npm run check:links
PUBLIC_BASE=/ npm run build && PUBLIC_BASE=/ npm run check:links
```

`check:links` reads `dist/` and fails if any local `href`, `src`, CSS `url()` or relative script import points outside the base or to a missing file.

## Open decisions for the owner

- Whether to give Vercel a `GITHUB_TOKEN`. Without it Vercel cannot fetch the repository list.
- Whether the repository will be named `launchpad` (the base path depends on it).
- Whether to pin the actions by SHA.
