import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from 'yaml';
import { getToken, resolveOwner } from '../scripts/fetch-repos.ts';

const ROOT = join(import.meta.dirname, '..');

test('token lookup: env first, then gh CLI, then none', () => {
  let ghCalls = 0;
  const gh = () => { ghCalls++; return 'from-cli'; };
  assert.equal(getToken({ GITHUB_TOKEN: ' from-env ' }, gh), 'from-env');
  assert.equal(ghCalls, 0, 'gh is not consulted when the env token is set');
  assert.equal(getToken({}, gh), 'from-cli');
  assert.equal(getToken({ GITHUB_TOKEN: '  ' }, gh), 'from-cli');
  assert.equal(getToken({}, () => null), null);
});

test('owner: env LAUNCHPAD_OWNER, default the-khiem7', () => {
  assert.equal(resolveOwner({}), 'the-khiem7');
  assert.equal(resolveOwner({ LAUNCHPAD_OWNER: ' someone ' }), 'someone');
  assert.equal(resolveOwner({ LAUNCHPAD_OWNER: '' }), 'the-khiem7');
});

test('workflow: valid YAML with the intended triggers, permissions and jobs', () => {
  const wf = parse(readFileSync(join(ROOT, '.github', 'workflows', 'pages.yml'), 'utf8'));
  assert.deepEqual(Object.keys(wf.on).sort(), ['push', 'schedule', 'workflow_dispatch']);
  assert.deepEqual(wf.permissions, { contents: 'read', pages: 'write', 'id-token': 'write' });
  assert.ok(wf.concurrency.group);
  assert.equal(wf.jobs.deploy.needs, 'build');
  assert.equal(wf.jobs.deploy.environment.name, 'github-pages');
  assert.equal(wf.jobs.build.env.PUBLIC_BASE, '/launchpad/');
  const text = readFileSync(join(ROOT, '.github', 'workflows', 'pages.yml'), 'utf8');
  assert.ok(!/secrets\.(?!GITHUB_TOKEN)/.test(text), 'only the built-in token is used');
});

test('vercel.json: Astro preset, build runs the wrapper', () => {
  const v = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
  assert.equal(v.framework, 'astro');
  assert.equal(v.outputDirectory, undefined, 'the preset already outputs dist');
  assert.equal(v.buildCommand, 'node scripts/vercel-build.mjs');
  assert.equal(v.trailingSlash, true);
});

test('check-links: passes on a consistent tree and fails on a broken link', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lp-links-'));
  try {
    mkdirSync(join(dir, '_a'), { recursive: true });
    mkdirSync(join(dir, 'r', 'x'), { recursive: true });
    writeFileSync(join(dir, '_a', 's.css'), 'body{background:url("/app/_a/i.svg")}');
    writeFileSync(join(dir, '_a', 'i.svg'), '<svg/>');
    writeFileSync(join(dir, 'r', 'x', 'index.html'), '<a href="/app/">home</a><a href="https://example.org/">x</a>');
    writeFileSync(join(dir, 'index.html'), '<link href="/app/_a/s.css"><a href="/app/r/x/">x</a>');
    const run = (base: string) =>
      spawnSync(process.execPath, [join(ROOT, 'scripts', 'check-links.mjs'), dir], { env: { ...process.env, PUBLIC_BASE: base }, encoding: 'utf8' });
    assert.equal(run('/app/').status, 0);
    const bad = run('/other/');
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /outside base/);
    writeFileSync(join(dir, 'index.html'), '<a href="/app/r/missing/">x</a>');
    assert.equal(run('/app/').status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
