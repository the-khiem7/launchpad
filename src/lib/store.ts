// Store view: pure helpers shared by the page (build time) and the phone sheet (browser).
// No DOM, no network. Everything here returns plain text; the page escapes it when rendering.
import type { SiteRepo } from './site-data.ts';
import { normalizeBase } from './paths.ts';
import { README_LIMIT } from './repos.ts';

const DAY_MS = 86_400_000;

/** Only http(s) links are shown; anything else (javascript:, data:, ...) is dropped. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (!/^https?:\/\/[^\s<>"'`]+$/i.test(v)) return null;
  try { return new URL(v).href === '' ? null : v; } catch { return null; }
}

/** "https://github.com/o/r/releases/tag/v1.4" -> "v1.4"; null when no release or no tag in the link. */
export function releaseTag(url: string | null | undefined): string | null {
  const safe = safeHttpUrl(url);
  if (!safe) return null;
  const m = safe.match(/\/releases\/tag\/([^/?#]+)/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

/** The command that is shown and copied; null when the address holds anything a shell could misread. */
export function cloneCommand(cloneUrl: string | null | undefined): string | null {
  if (!cloneUrl) return null;
  const v = cloneUrl.trim();
  if (!/^https?:\/\/[^\s'"`$;&|<>\\()*{}!#]+$/i.test(v)) return null;
  return `git clone ${v}`;
}

/** "today", "yesterday", "12 days ago", "3 months ago", "2 years ago". */
export function agoText(iso: string | number, now: number = Date.now()): string {
  const t = typeof iso === 'number' ? iso : Date.parse(iso);
  if (!Number.isFinite(t)) return 'unknown';
  const days = Math.floor((now - t) / DAY_MS);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 60) return `${days} days ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  const y = Math.floor(days / 365);
  return `${y} ${y === 1 ? 'year' : 'years'} ago`;
}

/** "3 Nov 2025", always in UTC so the build machine's zone never changes the text. */
export function dateText(iso: string | number): string {
  const t = typeof iso === 'number' ? iso : Date.parse(iso);
  if (!Number.isFinite(t)) return 'unknown';
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function starsText(n: number): string {
  return `${n} ${n === 1 ? 'star' : 'stars'}`;
}

export interface ReadmeBlock { kind: 'h' | 'p' | 'pre'; text: string; level?: number }

/** Drop HTML tags, comments and Markdown image/link syntax from the text outside code fences (text stays, markup goes). */
function stripMarkup(text: string): string {
  const clean = (s: string) => s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/<!--[\s\S]*$/, '')
    .replace(/<\/?[a-zA-Z][^>]*$/, '') // a tag cut off by the length limit
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n');
  const out: string[] = [];
  let chunk: string[] = [];
  let inCode = false;
  const flush = () => { if (chunk.length) out.push(clean(chunk.join('\n'))); chunk = []; };
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) { if (!inCode) flush(); out.push(line); inCode = !inCode; continue; }
    if (inCode) out.push(line); else chunk.push(line);
  }
  flush();
  return out.join('\n');
}
/**
 * The stored README start is plain text (usually Markdown source). It is shown as text only:
 * headings (# ...), paragraphs and fenced code become blocks; no Markdown is turned into HTML,
 * so nothing in it can add markup. Line breaks inside a paragraph are kept by the CSS.
 */
export function readmeBlocks(text: string | null | undefined): ReadmeBlock[] {
  if (!text) return [];
  const lines = stripMarkup(text.replace(/\r\n?/g, '\n')).split('\n');
  const out: ReadmeBlock[] = [];
  let para: string[] = [];
  let code: string[] | null = null;
  const flush = () => {
    const t = para.join('\n').trim();
    if (t) out.push({ kind: 'p', text: t });
    para = [];
  };
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      if (code) { out.push({ kind: 'pre', text: code.join('\n') }); code = null; }
      else { flush(); code = []; }
      continue;
    }
    if (code) { code.push(line); continue; }
    const h = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) { flush(); if (h[2]) out.push({ kind: 'h', text: h[2], level: h[1].length }); continue; }
    if (line.trim() === '') { flush(); continue; }
    para.push(line.replace(/\s+$/, ''));
  }
  if (code && code.length) out.push({ kind: 'pre', text: code.join('\n') });
  flush();
  return out.filter((b) => b.text.trim() !== '');
}

/** One static page per shown repository. Throws on an empty or repeated slug (the build would overwrite a page). */
export function storePaths(repos: Array<Pick<SiteRepo, 'slug'>>): Array<{ params: { slug: string } }> {
  const seen = new Set<string>();
  for (const r of repos) {
    if (!r.slug || !/^[a-z0-9-]+$/.test(r.slug)) throw new Error(`Launchpad: repository "${r.slug}" has no usable page address.`);
    if (seen.has(r.slug)) throw new Error(`Launchpad: two repositories share the page address "${r.slug}".`);
    seen.add(r.slug);
  }
  return repos.map((r) => ({ params: { slug: r.slug } }));
}

export interface StoreFacts {
  name: string;
  description: string;
  language: string | null;
  stars: number;
  updatedDate: string;
  updatedAgo: string;
  release: { tag: string | null; url: string } | null;
  homepage: string | null;
  repoUrl: string | null;
  clone: string | null;
  readme: ReadmeBlock[];
  /** True when the stored start was cut at the limit, so a "read the rest" link makes sense. */
  readmeCut: boolean;
}

/** Everything the page shows, decided in one place so it can be tested. */
export function storeFacts(r: SiteRepo, now: number = Date.now()): StoreFacts {
  const releaseUrl = safeHttpUrl(r.releaseUrl);
  return {
    name: r.name,
    description: r.description,
    language: r.language,
    stars: r.stars,
    updatedDate: dateText(r.pushedAt),
    updatedAgo: agoText(r.pushedAt, now),
    release: releaseUrl ? { tag: releaseTag(releaseUrl), url: releaseUrl } : null,
    homepage: safeHttpUrl(r.homepage),
    repoUrl: safeHttpUrl(r.url),
    clone: cloneCommand(r.cloneUrl),
    readme: readmeBlocks(r.readmeStart),
    readmeCut: Array.from(r.readmeStart ?? '').length >= README_LIMIT,
  };
}

/** Title, description and address data for the <head> of one store page. */
export function storeMeta(r: SiteRepo, base: string | undefined | null, site?: string | URL | null) {
  const path = `${normalizeBase(base)}r/${r.slug}/`;
  let lead = r.description.trim();
  if (lead && !/[.!?]$/.test(lead)) lead += '.';
  const bits = [lead];
  if (r.language) bits.push(`Written in ${r.language}.`);
  let description = bits.filter(Boolean).join(' ').replace(/\s+/g, ' ');
  if (Array.from(description).length > 200) description = Array.from(description).slice(0, 197).join('').trimEnd() + '...';
  return {
    title: `${r.name} · Launchpad`,
    description,
    path,
    canonical: site ? new URL(path, site).href : path,
  };
}
