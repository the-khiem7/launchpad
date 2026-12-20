import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildManifest } from '../src/lib/manifest.ts';

const PUBLIC = join(import.meta.dirname, '..', 'public');

for (const [base, expected] of [['/launchpad/', '/launchpad/'], ['/', '/'], ['launchpad', '/launchpad/'], [undefined, '/']] as const) {
  test(`manifest for base ${String(base)}`, () => {
    const m = buildManifest(base);
    assert.equal(m.name, 'Launchpad');
    assert.equal(m.short_name, 'Launchpad');
    assert.equal(m.display, 'standalone');
    assert.equal(m.start_url, expected);
    assert.equal(m.scope, expected);
    assert.match(m.theme_color, /^#[0-9a-f]{6}$/);
    assert.match(m.background_color, /^#[0-9a-f]{6}$/);
    assert.deepEqual(m.icons.map((i) => i.sizes), ['192x192', '512x512', '512x512']);
    assert.equal(m.icons[2]!.purpose, 'maskable');
    for (const i of m.icons) {
      assert.ok(i.src.startsWith(expected + 'icons/'));
      assert.ok(existsSync(join(PUBLIC, i.src.slice(expected.length))), i.src);
    }
  });
}

test('apple touch icon file exists', () => {
  assert.ok(existsSync(join(PUBLIC, 'icons', 'apple-touch-icon.png')));
});
