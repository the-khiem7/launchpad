// Check that every local href/src in dist/ HTML, every url() in CSS and every relative
// import in JS points to a file that exists inside dist/ under the base path.
// Usage: PUBLIC_BASE=/launchpad/ npm run check:links   (default base "/")
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

const root = join(import.meta.dirname, '..');
const dist = resolve(root, process.argv[2] ?? 'dist');
let base = (process.env.PUBLIC_BASE ?? '/').trim();
if (!base.startsWith('/')) base = '/' + base;
if (!base.endsWith('/')) base += '/';

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** Map a URL path (already without the base) to a file in dist, or null. */
function target(path) {
  const clean = decodeURIComponent(path.split('#')[0].split('?')[0]);
  const p = resolve(dist, '.' + (clean.startsWith('/') ? clean : '/' + clean));
  if (p !== dist && !p.startsWith(dist + sep)) return null;
  for (const c of [p, join(p, 'index.html')]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

const problems = [];
let checked = 0;
function check(from, ref) {
  ref = ref.trim();
  if (!ref || ref.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref)) return; // external, data:, mailto:
  checked++;
  const name = from.slice(dist.length + 1).split(sep).join('/');
  let url = ref;
  if (!url.startsWith('/')) {
    // Relative reference: resolve against the URL of the referring file, as a browser would.
    const dir = name.replace(/[^/]*$/, '');
    url = new URL(url, 'http://x' + base + dir).pathname;
  }
  if (!url.startsWith(base)) { problems.push(name + ': ' + ref + ' is outside base ' + base); return; }
  if (!target('/' + url.slice(base.length))) problems.push(name + ': ' + ref + ' -> missing file');
}

if (!existsSync(dist)) { console.error('No ' + dist + '. Run the build first.'); process.exit(1); }
const files = walk(dist);
for (const f of files) {
  if (f.endsWith('.html')) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) check(f, m[1] ?? m[2]);
    for (const m of text.matchAll(/\ssrcset\s*=\s*"([^"]*)"/gi)) for (const part of m[1].split(',')) check(f, part.trim().split(/\s+/)[0]);
  } else if (f.endsWith('.css')) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) check(f, m[2]);
  } else if (f.endsWith('.js') || f.endsWith('.mjs')) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g)) check(f, m[1]);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error('check:links FAILED: ' + problems.length + ' problem(s) in ' + checked + ' local references (base ' + base + ').');
  process.exit(1);
}
console.log('check:links ok: ' + checked + ' local references in ' + files.length + ' files resolve (base ' + base + ').');
