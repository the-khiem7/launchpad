import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { cacheKey, filterRepos, mapRepo, parseHidden, pickIcon, readmeStart, slugify, type RawRepo } from '../src/lib/repos.ts';
import { assertLiveAllowed, fixtureTransport, run } from '../scripts/fetch-repos.ts';

const FIX = join(import.meta.dirname, '..', 'fixtures', 'github');

async function loadAll(): Promise<RawRepo[]> {
  const t = fixtureTransport(FIX);
  const out: RawRepo[] = [];
  let c: string | null = null;
  do { const p = await t.listPage(c); out.push(...p.nodes); c = p.next; } while (c);
  return out;
}

test('filter: drops private, fork and empty description; counts each', async () => {
  const { kept, counts } = filterRepos(await loadAll());
  assert.equal(counts.seen, 12);
  assert.deepEqual([counts.private, counts.fork, counts.noDescription, counts.hidden], [1, 1, 2, 0]);
  assert.equal(counts.shown, 8);
  assert.ok(!kept.some((r) => ['forked-lib', 'secret-tool', 'no-description', 'blank-description'].includes(r.name)));
});

test('filter: hidden list is case-insensitive', async () => {
  const { counts } = filterRepos(await loadAll(), ['IRYS']);
  assert.equal(counts.hidden, 1);
  assert.equal(counts.shown, 7);
});

test('hidden list is read from config text', () => {
  assert.deepEqual(parseHidden('title: x\nhidden:\n  - a-repo\n  - "b-repo" # note\nother: 1\n'), ['a-repo', 'b-repo']);
  assert.deepEqual(parseHidden('title: x\n'), []);
  assert.deepEqual(parseHidden('hidden: [a-repo, "b-repo"] # note\nother: 1\n'), ['a-repo', 'b-repo']);
});

test('mapping: fields, nulls and clone url', async () => {
  const irys = mapRepo((await loadAll()).find((r) => r.name === 'irys')!);
  assert.equal(irys.slug, 'irys');
  assert.equal(irys.language, 'TypeScript');
  assert.equal(irys.languageColor, '#3178c6');
  assert.equal(irys.stars, 12);
  assert.equal(irys.homepage, 'https://example.org/irys');
  assert.match(irys.releaseUrl!, /releases\/tag\/v1\.0\.0$/);
  assert.equal(irys.cloneUrl, 'https://github.com/the-khiem7/irys.git');
  const shell = mapRepo((await loadAll()).find((r) => r.name === 'shell-bits')!);
  assert.equal(shell.language, null);
  assert.equal(shell.languageColor, null);
  assert.equal(shell.releaseUrl, null);
  assert.equal(shell.homepage, null);
  const empty = mapRepo((await loadAll()).find((r) => r.name === 'long-readme')!);
  assert.equal(empty.homepage, null);
});

test('readme: limited to 1500 characters, control characters removed, text kept', async () => {
  const all = await loadAll();
  assert.equal(mapRepo(all.find((r) => r.name === 'long-readme')!).readmeStart.length, 1500);
  const odd = mapRepo(all.find((r) => r.name === 'odd-readme')!).readmeStart;
  assert.ok(odd.includes('\u00e9') && odd.includes('\u4e2d'));
  assert.ok(!/[\u0000-\u0008]/.test(odd));
  assert.equal(readmeStart(null), '');
  assert.equal(mapRepo(all.find((r) => r.name === 'no-readme')!).readmeStart, '');
});

test('cache key follows pushedAt', () => {
  assert.notEqual(cacheKey('irys', '2026-12-01T08:00:00Z'), cacheKey('irys', '2026-12-02T08:00:00Z'));
  assert.equal(cacheKey('Irys', '2026-12-01T08:00:00Z'), cacheKey('irys', '2026-12-01T08:00:00Z'));
  assert.equal(slugify('My Repo_1'), 'my-repo-1');
});

test('icon fallback: file found, logo file, directory ignored, none', async () => {
  const all = await loadAll();
  const icon = (n: string) => mapRepo(all.find((r) => r.name === n)!).iconPath;
  assert.equal(icon('irys'), 'Icon.SVG');
  assert.equal(icon('icon-logo'), 'logo.png');
  assert.equal(icon('dir-named-icon'), null);
  assert.equal(icon('plain-notes'), null);
  assert.equal(pickIcon(undefined), null);
});

test('fixture run: second run reads details from cache', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lpd-'));
  try {
    const a = await run(fixtureTransport(FIX), { hidden: [], cacheDir: dir });
    assert.equal(a.repos.length, 8);
    assert.equal(a.fetched, 8);
    const b = await run(fixtureTransport(FIX), { hidden: [], cacheDir: dir });
    assert.equal(b.fetched, 0);
    assert.equal(b.cacheHits, 8);
    assert.deepEqual(b.repos, a.repos);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('live mode refuses without LAUNCHPAD_LIVE=yes', () => {
  assert.throws(() => assertLiveAllowed({}), /LAUNCHPAD_LIVE=yes/);
  assert.throws(() => assertLiveAllowed({ LAUNCHPAD_LIVE: 'true' }), /LAUNCHPAD_LIVE=yes/);
  assertLiveAllowed({ LAUNCHPAD_LIVE: 'yes' });
});

test('cli: no flags and no env exits non-zero before any network use', () => {
  const env = { ...process.env, LAUNCHPAD_LIVE: '' };
  const r = spawnSync('npx', ['tsx', 'scripts/fetch-repos.ts'], { cwd: join(import.meta.dirname, '..'), env, encoding: 'utf8', shell: true });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /LAUNCHPAD_LIVE=yes/);
});
