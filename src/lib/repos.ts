// Pure helpers for the repository fetch. No network, no file access.

export interface RawRepo {
  name: string;
  description: string | null;
  isFork: boolean;
  isPrivate: boolean;
  pushedAt: string;
  homepageUrl: string | null;
  url: string;
  stargazerCount: number;
  primaryLanguage: { name: string; color: string | null } | null;
  latestRelease: { url: string } | null;
  readme?: { text?: string } | null;
  tree?: { entries?: { name: string; type: string }[] } | null;
}

export interface Repo {
  name: string;
  slug: string;
  description: string;
  language: string | null;
  languageColor: string | null;
  stars: number;
  pushedAt: string;
  homepage: string | null;
  releaseUrl: string | null;
  readmeStart: string;
  iconPath: string | null;
  url: string;
  cloneUrl: string;
}

export interface FilterCounts {
  seen: number;
  private: number;
  fork: number;
  noDescription: number;
  hidden: number;
  shown: number;
}

export const README_LIMIT = 1500;

const ICON_NAMES = [
  'icon.svg', 'icon.png', 'icon.webp',
  'logo.svg', 'logo.png', 'logo.webp',
  'favicon.svg', 'favicon.png',
];

export function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Cache key: a repository is unchanged while its name and pushedAt are the same. */
export function cacheKey(name: string, pushedAt: string): string {
  return `${slugify(name)}__${pushedAt.replace(/[^0-9A-Za-z]/g, '')}`;
}

/** Pick an icon file from the root listing; null means "generate one". */
export function pickIcon(entries: { name: string; type: string }[] | undefined | null): string | null {
  if (!entries) return null;
  const files = new Map(entries.filter((e) => e.type === 'blob').map((e) => [e.name.toLowerCase(), e.name]));
  for (const n of ICON_NAMES) {
    const hit = files.get(n);
    if (hit) return hit;
  }
  return null;
}

/** Plain-text start of a README: strips control characters, keeps the first README_LIMIT characters. */
export function readmeStart(text: string | null | undefined): string {
  if (!text) return '';
  const clean = text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  return Array.from(clean).slice(0, README_LIMIT).join('');
}

/** Apply LPD-D4 plus the hidden list. Returns kept repos and per-rule counts. */
export function filterRepos(raw: RawRepo[], hidden: string[] = []): { kept: RawRepo[]; counts: FilterCounts } {
  const hide = new Set(hidden.map((h) => h.toLowerCase()));
  const counts: FilterCounts = { seen: raw.length, private: 0, fork: 0, noDescription: 0, hidden: 0, shown: 0 };
  const kept: RawRepo[] = [];
  for (const r of raw) {
    if (r.isPrivate) counts.private++;
    else if (r.isFork) counts.fork++;
    else if (!r.description || !r.description.trim()) counts.noDescription++;
    else if (hide.has(r.name.toLowerCase())) counts.hidden++;
    else kept.push(r);
  }
  counts.shown = kept.length;
  return { kept, counts };
}

export function mapRepo(r: RawRepo): Repo {
  return {
    name: r.name,
    slug: slugify(r.name),
    description: (r.description ?? '').trim(),
    language: r.primaryLanguage?.name ?? null,
    languageColor: r.primaryLanguage?.color ?? null,
    stars: r.stargazerCount ?? 0,
    pushedAt: r.pushedAt,
    homepage: r.homepageUrl && r.homepageUrl.trim() ? r.homepageUrl.trim() : null,
    releaseUrl: r.latestRelease?.url ?? null,
    readmeStart: readmeStart(r.readme?.text),
    iconPath: pickIcon(r.tree?.entries),
    url: r.url,
    cloneUrl: `${r.url}.git`,
  };
}

/** Minimal reader for a `hidden:` list in the config file (lines like `  - name`). */
export function parseHidden(yaml: string): string[] {
  const out: string[] = [];
  let inside = false;
  for (const line of yaml.split(/\r?\n/)) {
    const inl = line.match(/^hidden\s*:\s*\[(.*)\]\s*(#.*)?$/);
    if (inl) { for (const p of inl[1].split(',')) { const v = p.trim().replace(/^["']|["']$/g, ''); if (v) out.push(v); } continue; }
    if (/^hidden\s*:\s*$/.test(line)) { inside = true; continue; }
    if (inside) {
      const m = line.match(/^\s+-\s*["']?([^"'#]+?)["']?\s*(#.*)?$/);
      if (m) out.push(m[1]);
      else if (line.trim() !== '' && !/^\s*#/.test(line)) inside = false;
    }
  }
  return out;
}
