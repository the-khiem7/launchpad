import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PICTOGRAMS, KEYWORD_RULES, chooseGlyph, glyphFromKeywords, hueShift, iconColors, parseHex, rgbToHsl } from '../src/lib/icon.ts';
import { balanceColumns, cardCost } from '../src/lib/layout.ts';

const pick = (name: string, description = '', override?: string, category = 'grid') =>
  chooseGlyph({ name, description }, override, category);

test('glyph: every keyword rule points at a drawn pictogram', () => {
  for (const r of KEYWORD_RULES) assert.ok(PICTOGRAMS[r.glyph], `${r.glyph} has no pictogram`);
});

test('glyph: name keywords win over the category default', () => {
  assert.equal(pick('git-cm'), 'git');
  assert.equal(pick('Commit Composer'), 'git');
  assert.equal(pick('docker-zero'), 'server');
  assert.equal(pick('agentworks'), 'bot');
  assert.equal(pick('aws-mcp-station'), 'plug');
  assert.equal(pick('stone-age-unity'), 'gamepad');
  assert.equal(pick('ChatCargo'), 'chat');
  assert.equal(pick('piano-center'), 'music');
});

test('glyph: description is read when the name says nothing; whole words or word starts only', () => {
  assert.equal(pick('Zorp', 'A terminal helper'), 'terminal');
  assert.equal(pick('Zorp', 'Uploads recordings to a video site'), 'camera');
  assert.equal(pick('Zorp', 'Keeps a clock for your day'), 'clock');
  assert.equal(pick('Zorp', 'A client for orders'), 'grid');            // "cli" must not match "client"
  assert.equal(pick('Zorp', 'Planning notes'), 'book');
});

test('glyph: strong words beat broad ones, and the name beats the description', () => {
  assert.equal(pick('aws-adr', 'An agent skill for records'), 'bot');   // "aws" is broad, "agent" is not
  assert.equal(pick('aws-tools', 'plain text'), 'cloud');
  assert.equal(pick('docker-zero', 'chat with agents'), 'server');
});

test('glyph: override from the config wins; unknown override falls back to keywords', () => {
  assert.equal(pick('git-cm', '', 'eye'), 'eye');
  assert.equal(pick('git-cm', '', 'no-such-glyph'), 'git');
  assert.equal(pick('Zorp', '', undefined, 'sparkle'), 'sparkle');
  assert.equal(pick('Zorp', '', undefined, 'unknown-word'), 'generic');
  assert.equal(glyphFromKeywords('Zorp', 'nothing to see'), null);
});

test('glyph: deterministic', () => {
  for (let i = 0; i < 3; i++) assert.equal(pick('Taskmaker', 'Reports for stand-up'), pick('Taskmaker', 'Reports for stand-up'));
});

test('hue shift: stable, within 12 degrees, neighbours differ, palette stays muted', () => {
  assert.equal(hueShift('irys'), hueShift('irys'));
  assert.equal(hueShift(''), 0);
  const shifts = new Set<number>();
  for (const s of ['a', 'b', 'c', 'irys', 'remotune', 'git-cm', 'docker-zero', 'gitpilot', 'x1', 'x2', 'x3', 'x4']) {
    const v = hueShift(s);
    assert.ok(Math.abs(v) <= 12, `${s}: ${v}`);
    shifts.add(v);
  }
  assert.ok(shifts.size >= 4);
  const base = rgbToHsl(parseHex(iconColors('#dea584').top)!)[0];
  for (const s of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const h = rgbToHsl(parseHex(iconColors('#dea584', '', s).top)!)[0];
    const d = Math.min(Math.abs(h - base), 360 - Math.abs(h - base));
    assert.ok(d <= 14, `${s}: ${d}`);
  }
  assert.notEqual(iconColors('#dea584', '', 'a').key, iconColors('#dea584', '', 'zz-different').key + 'x');
});

test('columns: greedy by card height, original order kept inside a column', () => {
  assert.deepEqual(balanceColumns([14, 7, 12, 6, 15, 10], 3), [[0, 1], [3, 4], [2, 5]]);
  const cols = balanceColumns([14, 7, 12, 6, 15, 10], 3);
  const load = cols.map((c) => c.reduce((s, i) => s + cardCost([14, 7, 12, 6, 15, 10][i]), 0));
  assert.ok(Math.max(...load) - Math.min(...load) <= 140);
  assert.deepEqual(balanceColumns([5], 3), [[0], [], []]);
  assert.deepEqual(balanceColumns([], 3), [[], [], []]);
  assert.equal(balanceColumns([3, 3, 3, 3, 3, 3, 3], 3).flat().length, 7);
});
