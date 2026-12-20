// Fetch the public repository list of the owner and write src/data/repos.json.
//
// Usage:
//   npm run fetch -- --fixture fixtures/github   read recorded responses, no network
//   npm run fetch -- --fixture fixtures/github --dry-run   print counts only, write nothing
//   LAUNCHPAD_LIVE=yes npm run fetch             live read-only GitHub GraphQL calls
//
// Live mode refuses to run unless LAUNCHPAD_LIVE=yes. Auth order: env GITHUB_TOKEN,
// then `gh auth token` (read into memory at run time), then unauthenticated. The owner login
// comes from env LAUNCHPAD_OWNER (default the-khiem7). The token
// is never printed or written. Only public, non-fork repos with a description are kept
// (LPD-D4), minus the `hidden:` list in launchpad.config.yaml when that file exists.
// Details (README start, root listing) are cached in .cache/github/ keyed by pushedAt.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  cacheKey, filterRepos, mapRepo, parseHidden, README_LIMIT,
  type FilterCounts, type RawRepo,
} from '../src/lib/repos.ts';

export const DEFAULT_OWNER = 'the-khiem7';
export function resolveOwner(env: Record<string, string | undefined>): string {
  return env.LAUNCHPAD_OWNER?.trim() || DEFAULT_OWNER;
}
const OWNER = resolveOwner(process.env);
const ROOT = resolve(import.meta.dirname, '..');
const CACHE_DIR = join(ROOT, '.cache', 'github');
const OUT_FILE = join(ROOT, 'src', 'data', 'repos.json');
const CONFIG_FILE = join(ROOT, 'launchpad.config.yaml');

export interface Detail {
  readme: { text: string } | null;
  tree: { entries: { name: string; type: string }[] } | null;
}
export interface Transport {
  listPage(cursor: string | null): Promise<{ nodes: RawRepo[]; next: string | null }>;
  details(names: string[]): Promise<Record<string, Detail>>;
  rateLimit(): { remaining: number | null; cost: number };
}

export function assertLiveAllowed(env: Record<string, string | undefined>): void {
  if (env.LAUNCHPAD_LIVE !== 'yes') {
    throw new Error('Live mode is off. Set LAUNCHPAD_LIVE=yes to call the GitHub API, or pass --fixture <dir>.');
  }
}

// ---- fixture transport (no network) ----
export function fixtureTransport(dir: string): Transport {
  const files = readdirSync(dir).filter((f) => /^repositories-\d+\.json$/.test(f)).sort();
  const pages = files.map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')).data.repositoryOwner.repositories);
  const byName = new Map<string, RawRepo>();
  return {
    async listPage(cursor) {
      const i = cursor ? Number(cursor) : 0;
      const p = pages[i];
      for (const n of p.nodes as RawRepo[]) byName.set(n.name, n);
      return { nodes: p.nodes, next: p.pageInfo.hasNextPage ? String(i + 1) : null };
    },
    async details(names) {
      const out: Record<string, Detail> = {};
      for (const n of names) {
        const r = byName.get(n);
        out[n] = { readme: (r?.readme as Detail['readme']) ?? null, tree: (r?.tree as Detail['tree']) ?? null };
      }
      return out;
    },
    rateLimit: () => ({ remaining: null, cost: 0 }),
  };
}

// ---- live transport ----
function ghCliToken(): string | null {
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch { return null; /* gh missing or not logged in */ }
}

/** Token lookup order: env GITHUB_TOKEN, then the gh CLI, then none. The gh lookup is injectable for tests. */
export function getToken(env: Record<string, string | undefined> = process.env, gh: () => string | null = ghCliToken): string | null {
  return env.GITHUB_TOKEN?.trim() || gh() || null;
}

const LIST_FIELDS = `name description isFork isPrivate pushedAt homepageUrl url stargazerCount
  primaryLanguage { name color } latestRelease { url }`;

export function liveTransport(token: string | null): Transport {
  let remaining: number | null = null;
  let cost = 0;
  async function gql(query: string, variables: Record<string, unknown> = {}): Promise<any> {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'launchpad-fetch', ...(token ? { authorization: `bearer ${token}` } : {}) },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) throw new Error(`GitHub GraphQL HTTP ${res.status}`);
    const body: any = await res.json();
    if (body.errors?.length) throw new Error(`GitHub GraphQL error: ${body.errors.map((e: any) => e.message).join('; ')}`);
    if (body.data?.rateLimit) { remaining = body.data.rateLimit.remaining; cost += body.data.rateLimit.cost; }
    return body.data;
  }
  return {
    async listPage(cursor) {
      const q = `query($owner:String!,$after:String){ rateLimit{cost remaining}
        repositoryOwner(login:$owner){ repositories(first:100, after:$after, privacy:PUBLIC, ownerAffiliations:OWNER, orderBy:{field:PUSHED_AT,direction:DESC}){
          pageInfo{hasNextPage endCursor} nodes{ ${LIST_FIELDS} } } } }`;
      const d = await gql(q, { owner: OWNER, after: cursor });
      const r = d.repositoryOwner.repositories;
      return { nodes: r.nodes, next: r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null };
    },
    async details(names) {
      const out: Record<string, Detail> = {};
      for (let i = 0; i < names.length; i += 20) {
        const chunk = names.slice(i, i + 20);
        const body = chunk.map((n, k) => `r${k}: repository(owner:"${OWNER}", name:${JSON.stringify(n)}){
          readme: object(expression:"HEAD:README.md"){ ... on Blob{ text } }
          tree: object(expression:"HEAD:"){ ... on Tree{ entries{ name type } } } }`).join('\n');
        const d = await gql(`query{ rateLimit{cost remaining} ${body} }`);
        chunk.forEach((n, k) => {
          const r = d[`r${k}`];
          out[n] = {
            readme: r?.readme?.text != null ? { text: String(r.readme.text).slice(0, README_LIMIT * 2) } : null,
            tree: r?.tree?.entries ? { entries: r.tree.entries } : null,
          };
        });
      }
      return out;
    },
    rateLimit: () => ({ remaining, cost }),
  };
}

// ---- main flow ----
export async function run(transport: Transport, opts: { hidden: string[]; cacheDir: string }) {
  const all: RawRepo[] = [];
  let cursor: string | null = null;
  do {
    const page = await transport.listPage(cursor);
    all.push(...page.nodes.filter(Boolean));
    cursor = page.next;
  } while (cursor);

  const { kept, counts } = filterRepos(all, opts.hidden);
  mkdirSync(opts.cacheDir, { recursive: true });
  const details = new Map<string, Detail>();
  const stale: string[] = [];
  let cacheHits = 0;
  for (const r of kept) {
    const f = join(opts.cacheDir, `${cacheKey(r.name, r.pushedAt)}.json`);
    if (existsSync(f)) { details.set(r.name, JSON.parse(readFileSync(f, 'utf8'))); cacheHits++; }
    else stale.push(r.name);
  }
  if (stale.length) {
    const fresh = await transport.details(stale);
    for (const r of kept) {
      const d = fresh[r.name];
      if (!d) continue;
      details.set(r.name, d);
      writeFileSync(join(opts.cacheDir, `${cacheKey(r.name, r.pushedAt)}.json`), JSON.stringify(d));
    }
  }
  const repos = kept.map((r) => mapRepo({ ...r, ...(details.get(r.name) ?? {}) } as RawRepo));
  repos.sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
  return { repos, counts, cacheHits, fetched: stale.length };
}

function report(counts: FilterCounts, extra: string) {
  console.log(`seen ${counts.seen}, shown ${counts.shown}; hidden by filter: private ${counts.private}, fork ${counts.fork}, no description ${counts.noDescription}, hidden list ${counts.hidden}${extra}`);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const fi = args.indexOf('--fixture');
  const fixtureDir = fi >= 0 ? args[fi + 1] : null;
  if (fi >= 0 && !fixtureDir) throw new Error('--fixture needs a directory');

  let transport: Transport;
  if (fixtureDir) transport = fixtureTransport(resolve(fixtureDir));
  else {
    assertLiveAllowed(process.env);
    transport = liveTransport(getToken());
  }
  const hidden = existsSync(CONFIG_FILE) ? parseHidden(readFileSync(CONFIG_FILE, 'utf8')) : [];
  // Fixture runs use their own cache folder so they never mix with live data.
  const cacheDir = fixtureDir ? join(ROOT, '.cache', 'github-fixture') : CACHE_DIR;
  const { repos, counts, cacheHits, fetched } = await run(transport, { hidden, cacheDir });
  const rl = transport.rateLimit();
  const extra = `; details fetched ${fetched}, from cache ${cacheHits}` +
    (fixtureDir ? '' : `; rate limit remaining ${rl.remaining}, query cost ${rl.cost}`);
  report(counts, extra);
  if (dryRun) return;
  mkdirSync(join(ROOT, 'src', 'data'), { recursive: true });
  writeFileSync(OUT_FILE, JSON.stringify(repos, null, 2) + '\n');
  console.log(`wrote ${repos.length} repos to src/data/repos.json`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(String(e.message ?? e)); process.exit(1); });
}
