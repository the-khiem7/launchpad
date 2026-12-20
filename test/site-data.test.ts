import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Config, Rule } from '../config/load.ts';
import type { Repo } from '../src/lib/repos.ts';
import { buildSiteData, loadSiteData, shortTitle } from '../src/lib/site-data.ts';
import { iconColors, rawIconUrl, resolveGlyph, PICTOGRAMS } from '../src/lib/icon.ts';
import { normalizeBase, repoHref } from '../src/lib/paths.ts';
import { activeFilterCount, createSearch, emptyState, visibleSlugs, type Item } from '../src/lib/drawer.ts';

const repo = (name: string, extra: Partial<Repo> = {}): Repo => ({
  name, slug: name.toLowerCase(), description: `About ${name}`, language: null, languageColor: null, stars: 0,
  pushedAt: '2026-01-01T00:00:00Z', homepage: null, releaseUrl: null, readmeStart: '', iconPath: null,
  url: `https://github.com/someone/${name}`, cloneUrl: `https://github.com/someone/${name}.git`, ...extra,
});

const cfg: Config = {
  default_category: 'other',
  categories: [
    { id: 'apps', title: 'Apps and extensions', blurb: '', icon: 'grid', order: 1 },
    { id: 'tools', title: 'Tools', blurb: '', icon: 'terminal', order: 2, short: 'Utils' },
    { id: 'other', title: 'Other', blurb: '', icon: 'dots', order: 3 },
  ],
  pinned: ['zeta', 'alpha', 'ghost', 'secret'],
  hidden: ['secret'],
  overrides: {
    alpha: { name: 'Alpha App', category: 'apps' },
    beta: { category: 'tools', icon: 'key' },
    gamma: { category: 'nowhere' },
    zeta: { category: 'tools' },
    quiet: { hidden: true },
  },
};
const rules: Rule[] = [{ id: 'cli', category: 'tools', name: ['cli'], description: [], language: [] }];
const all = [repo('Alpha'), repo('Beta'), repo('Gamma'), repo('Zeta'), repo('Secret'), repo('Quiet'), repo('my-cli'), repo('Plain')];

test('merge: display name, category, hidden removed (list and override)', () => {
  const d = buildSiteData(all, cfg, rules);
  const slugs = d.repos.map((r) => r.slug);
  assert.ok(!slugs.includes('secret') && !slugs.includes('quiet'));
  assert.equal(d.repos.find((r) => r.slug === 'alpha')!.name, 'Alpha App');
  assert.equal(d.repos.find((r) => r.slug === 'beta')!.name, 'Beta');
  assert.equal(d.repos.find((r) => r.slug === 'my-cli')!.category, 'tools');
  assert.equal(d.repos.find((r) => r.slug === 'plain')!.category, 'other');
});

test('merge: unknown category falls back to the default category', () => {
  const d = buildSiteData(all, cfg, rules);
  assert.equal(d.repos.find((r) => r.slug === 'gamma')!.category, 'other');
});

test('pinned: config order, missing and hidden names skipped', () => {
  const d = buildSiteData(all, cfg, rules);
  assert.deepEqual(d.pinned.map((r) => r.slug), ['zeta', 'alpha']);
  assert.ok(d.repos.find((r) => r.slug === 'zeta')!.pinned);
  assert.ok(!d.repos.find((r) => r.slug === 'beta')!.pinned);
});

test('order: by category order, then display name; counts and short labels', () => {
  const d = buildSiteData(all, cfg, rules);
  assert.deepEqual(d.repos.map((r) => r.slug), ['alpha', 'beta', 'my-cli', 'zeta', 'gamma', 'plain']);
  assert.deepEqual(d.categories.map((c) => [c.id, c.count, c.short]), [['apps', 1, 'Apps'], ['tools', 3, 'Utils'], ['other', 2, 'Other']]);
  assert.equal(shortTitle('Cloud, data and homelab'), 'Cloud');
});

test('glyph: override beats category glyph; icon url from repo address', () => {
  const d = buildSiteData([repo('Beta', { iconPath: 'Icon.SVG' }), repo('Alpha')], cfg, rules);
  const beta = d.repos.find((r) => r.slug === 'beta')!;
  assert.equal(beta.glyph, 'key');
  assert.equal(beta.iconUrl, 'https://raw.githubusercontent.com/someone/Beta/HEAD/Icon.SVG');
  assert.equal(d.repos.find((r) => r.slug === 'alpha')!.glyph, 'grid');
  assert.equal(d.repos.find((r) => r.slug === 'alpha')!.iconUrl, null);
});

test('missing repos.json: clear message with the fetch command', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lpd-site-'));
  try {
    assert.throws(() => loadSiteData(dir), (e: Error) => /npm run fetch/.test(e.message) && /--fixture fixtures\/github/.test(e.message));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('icon colors: muted, light top and dark bottom, stable key, fallback by text', () => {
  const a = iconColors('#3178c6');
  assert.match(a.top, /^#[0-9a-f]{6}$/);
  assert.notEqual(a.top, a.bottom);
  assert.equal(iconColors('#3178c6').key, a.key);
  assert.equal(iconColors(null, 'apps').key, iconColors(undefined, 'apps').key);
  assert.notEqual(iconColors(null, 'apps').key, iconColors(null, 'docs').key);
  const lum = (h: string) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
  assert.ok(lum(a.top) > lum(a.bottom));
});

test('glyph resolution and icon url', () => {
  assert.equal(resolveGlyph('terminal'), 'terminal');
  assert.equal(resolveGlyph(undefined, 'file-text'), 'file-text');
  assert.equal(resolveGlyph('nonsense', null), 'generic');
  assert.equal(resolveGlyph('letter'), 'letter');
  assert.ok(PICTOGRAMS.generic);
  assert.equal(rawIconUrl('https://example.org/x', 'icon.svg'), null);
  assert.equal(rawIconUrl('https://github.com/a/b', null), null);
});

test('paths: base always has slashes; repo link is <base>r/<slug>/', () => {
  assert.equal(normalizeBase(undefined), '/');
  assert.equal(normalizeBase('/launchpad'), '/launchpad/');
  assert.equal(repoHref('/launchpad', 'irys'), '/launchpad/r/irys/');
  assert.equal(repoHref('/', 'irys'), '/r/irys/');
});

const DAY = 86_400_000;
const NOW = Date.parse('2026-06-30T00:00:00Z');
const item = (i: string, o: Partial<Item> = {}): Item => ({ i, n: i, r: i, d: '', l: '', c: 'Apps', g: 'apps', a: 0, w: 0, t: NOW - 100 * DAY, ...o });
const items: Item[] = [
  item('irys', { n: 'IRYS', d: 'Shows what the eye of a viewer sees', l: 'TypeScript', a: 1, t: NOW - 2 * DAY }),
  item('agentmindstudio', { n: 'AgentMindStudio', d: 'Desktop control plane', l: 'Rust', w: 1, g: 'tools', c: 'Tools', t: NOW - 40 * DAY }),
  item('notes', { n: 'Notes', d: 'Small notebook', l: 'Rust', t: NOW - 10 * DAY }),
];
const search = createSearch(items);
const vis = (s: Partial<ReturnType<typeof emptyState>>) => [...visibleSlugs(items, { ...emptyState(), ...s }, search, NOW)].sort();

test('search: name, description, prefix, small typo, inner part of a name', () => {
  assert.deepEqual(vis({ q: 'irys' }), ['irys']);
  assert.deepEqual(vis({ q: 'ir' }), ['irys']);
  assert.deepEqual(vis({ q: 'viewer' }), ['irys']);
  assert.deepEqual(vis({ q: 'notebok' }), ['notes']);
  assert.deepEqual(vis({ q: 'mind' }), ['agentmindstudio']);
  assert.deepEqual(vis({ q: 'rust' }), ['agentmindstudio', 'notes']);
  assert.deepEqual(vis({ q: 'zzzz' }), []);
  assert.deepEqual(vis({ q: '   ' }), ['agentmindstudio', 'irys', 'notes']);
});

test('filters combine with each other and with the search', () => {
  assert.deepEqual(vis({ rel: true }), ['irys']);
  assert.deepEqual(vis({ web: true }), ['agentmindstudio']);
  assert.deepEqual(vis({ recent: true }), ['irys', 'notes']);
  assert.deepEqual(vis({ lang: 'Rust', recent: true }), ['notes']);
  assert.deepEqual(vis({ cat: 'tools' }), ['agentmindstudio']);
  assert.deepEqual(vis({ q: 'rust', web: true }), ['agentmindstudio']);
  assert.deepEqual(vis({ q: 'irys', web: true }), []);
  assert.equal(activeFilterCount({ ...emptyState(), rel: true, lang: 'Go' }), 2);
});
