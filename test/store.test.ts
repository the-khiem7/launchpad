import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Config } from '../config/load.ts';
import type { Repo } from '../src/lib/repos.ts';
import { buildSiteData } from '../src/lib/site-data.ts';
import { agoText, cloneCommand, dateText, readmeBlocks, releaseTag, safeHttpUrl, starsText, storeFacts, storeMeta, storePaths } from '../src/lib/store.ts';
import { parseState, emptyState } from '../src/lib/drawer.ts';

const repo = (name: string, extra: Partial<Repo> = {}): Repo => ({
  name, slug: name.toLowerCase(), description: `About ${name}`, language: 'Rust', languageColor: '#dea584', stars: 3,
  pushedAt: '2026-01-10T00:00:00Z', homepage: null, releaseUrl: null, readmeStart: '', iconPath: null,
  url: `https://github.com/someone/${name}`, cloneUrl: `https://github.com/someone/${name}.git`, ...extra,
});
const cfg: Config = {
  default_category: 'other',
  categories: [{ id: 'other', title: 'Other', blurb: '', icon: 'dots', order: 1 }],
  pinned: [], hidden: ['secret'], overrides: { quiet: { hidden: true } },
};
const site = (list: Repo[]) => buildSiteData(list, cfg, []);
const NOW = Date.parse('2026-01-22T12:00:00Z');

test('download only with a release, website only when set', () => {
  const d = site([
    repo('Plain'),
    repo('Shipped', { releaseUrl: 'https://github.com/someone/Shipped/releases/tag/v1.4' }),
    repo('Hosted', { homepage: 'https://example.org/hosted/' }),
  ]);
  const by = (s: string) => storeFacts(d.repos.find((r) => r.slug === s)!, NOW);
  assert.equal(by('plain').release, null);
  assert.equal(by('plain').homepage, null);
  assert.equal(by('shipped').release?.tag, 'v1.4');
  assert.equal(by('shipped').release?.url, 'https://github.com/someone/Shipped/releases/tag/v1.4');
  assert.equal(by('hosted').homepage, 'https://example.org/hosted/');
  assert.equal(by('hosted').release, null);
});

test('links that are not http(s) are dropped', () => {
  assert.equal(safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpUrl('data:text/html,x'), null);
  assert.equal(safeHttpUrl('https://a.b/c d'), null);
  assert.equal(safeHttpUrl(' https://a.b/c '), 'https://a.b/c');
  const d = site([repo('Evil', { homepage: 'javascript:alert(1)', releaseUrl: 'javascript:alert(2)' })]);
  const f = storeFacts(d.repos[0], NOW);
  assert.equal(f.homepage, null);
  assert.equal(f.release, null);
});

test('release tag comes from the link', () => {
  assert.equal(releaseTag('https://github.com/o/r/releases/tag/v0.1.2'), 'v0.1.2');
  assert.equal(releaseTag('https://github.com/o/r/releases/tag/0.6.3'), '0.6.3');
  assert.equal(releaseTag('https://github.com/o/r/releases/tag/v1%2B2'), 'v1+2');
  assert.equal(releaseTag('https://github.com/o/r/releases/latest'), null);
  assert.equal(releaseTag(null), null);
});

test('clone command only for a plain address', () => {
  assert.equal(cloneCommand('https://example.org/irys.git'), 'git clone https://example.org/irys.git');
  assert.equal(cloneCommand('https://example.org/x.git; rm -rf /'), null);
  assert.equal(cloneCommand('https://example.org/$(id).git'), null);
  assert.equal(cloneCommand("https://example.org/x'.git"), null);
  assert.equal(cloneCommand('ssh://example.org/x.git'), null);
  assert.equal(cloneCommand(''), null);
});

test('README start: text blocks only, markup stays text', () => {
  const b = readmeBlocks('# Title <b>x</b>\r\n\r\nFirst line\nsecond <script>alert(1)</script>\n\n```\n<img src=x onerror=1>\nline2\n```\n\n## Install\n\n- a\n- b\n');
  assert.deepEqual(b.map((x) => x.kind), ['h', 'p', 'pre', 'h', 'p']);
  assert.equal(b[0].text, 'Title x');
  assert.equal(b[1].text, 'First line\nsecond alert(1)');
  assert.equal(b[2].text, '<img src=x onerror=1>\nline2');
  assert.equal(b[4].text, '- a\n- b');
  assert.deepEqual(readmeBlocks(''), []);
  assert.deepEqual(readmeBlocks(null), []);
  assert.deepEqual(readmeBlocks('\n\n   \n'), []);
  // an unclosed fence still yields its text
  assert.deepEqual(readmeBlocks('```\ncode').map((x) => x.kind), ['pre']);
});

test('README start: markup and link syntax are dropped, stray angle brackets stay as text', () => {
  const b = readmeBlocks('<p align="center">\n<a href="x"><img src="y"></a>\n</p>\n\nSee [the docs](https://e.org/d) and ![logo](a.png) if 1 < 2 & "ok".\n\n<!-- hidden -->');
  assert.deepEqual(b, [{ kind: 'p', text: 'See the docs and logo if 1 < 2 & "ok".' }]);
});

test('README start: a tag cut off at the end is dropped', () => {
  assert.deepEqual(readmeBlocks('Intro text.\n\n<picture>\n<source media="(prefers'), [{ kind: 'p', text: 'Intro text.' }]);
});

test('time text: relative and absolute', () => {
  assert.equal(agoText('2026-01-22T01:00:00Z', NOW), 'today');
  assert.equal(agoText('2026-01-21T01:00:00Z', NOW), 'yesterday');
  assert.equal(agoText('2026-01-10T00:00:00Z', NOW), '12 days ago');
  assert.equal(agoText('2025-09-01T00:00:00Z', NOW), '4 months ago');
  assert.equal(agoText('2024-01-01T00:00:00Z', NOW), '2 years ago');
  assert.equal(agoText('nonsense', NOW), 'unknown');
  assert.equal(dateText('2025-11-03T23:59:00Z'), '3 Nov 2025');
  assert.equal(starsText(1), '1 star');
  assert.equal(starsText(0), '0 stars');
});

test('static paths: one per shown repository, hidden ones left out, slugs unique', () => {
  const d = site([repo('Alpha'), repo('Beta'), repo('Secret'), repo('Quiet'), repo('Gamma')]);
  const paths = storePaths(d.repos);
  assert.equal(paths.length, d.repos.length);
  assert.deepEqual(paths.map((p) => p.params.slug).sort(), ['alpha', 'beta', 'gamma']);
  assert.equal(new Set(paths.map((p) => p.params.slug)).size, paths.length);
  assert.throws(() => storePaths([{ slug: 'a' }, { slug: 'a' }]), /share the page address/);
  assert.throws(() => storePaths([{ slug: '' }]), /usable page address/);
  assert.throws(() => storePaths([{ slug: '../x' }]), /usable page address/);
});

test('page meta: title, description, canonical', () => {
  const r = site([repo('Alpha', { description: 'A  small   tool.' })]).repos[0];
  const m = storeMeta(r, '/launchpad', 'https://me.github.io');
  assert.equal(m.title, 'Alpha · Launchpad');
  assert.equal(m.description, 'A small tool. Written in Rust.');
  assert.equal(m.path, '/launchpad/r/alpha/');
  assert.equal(m.canonical, 'https://me.github.io/launchpad/r/alpha/');
  assert.equal(storeMeta(r, '/', null).canonical, '/r/alpha/');
  const long = site([repo('Long', { description: 'x'.repeat(400) })]).repos[0];
  assert.ok(Array.from(storeMeta(long, '/').description).length <= 200);
});

test('saved drawer state is read defensively', () => {
  assert.equal(parseState(null), null);
  assert.equal(parseState('{bad'), null);
  assert.equal(parseState('5'), null);
  const s = parseState(JSON.stringify({ q: 'eye', cat: 'apps', rel: true, web: 'yes', lang: 7 }));
  assert.deepEqual(s, { ...emptyState(), q: 'eye', cat: 'apps', rel: true });
});
