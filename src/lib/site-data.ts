// Build-time data for both views: repos.json merged with launchpad.config.yaml.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, loadRules, type Config, type Rule } from '../../config/load.ts';
import { classify } from '../../config/rules.ts';
import type { Repo } from './repos.ts';
import { chooseGlyph, rawIconUrl } from './icon.ts';

export interface SiteCategory {
  id: string;
  title: string;
  /** Short label for the tab row. */
  short: string;
  blurb: string;
  icon: string;
  order: number;
  count: number;
}

export interface SiteRepo {
  slug: string;
  /** Name from the config override, else the repository name. */
  name: string;
  repoName: string;
  description: string;
  category: string;
  pinned: boolean;
  language: string | null;
  languageColor: string | null;
  stars: number;
  pushedAt: string;
  homepage: string | null;
  releaseUrl: string | null;
  url: string;
  cloneUrl: string;
  readmeStart: string;
  /** Raw file URL of the repo's own icon, or null when one is generated. */
  iconUrl: string | null;
  /** Pictogram name for a generated icon (from the override, else the category glyph). */
  glyph: string;
}

export interface SiteData {
  categories: SiteCategory[];
  /** Ordered by category order, then display name. Hidden repos are not in it. */
  repos: SiteRepo[];
  /** In the order of `pinned` in the config. */
  pinned: SiteRepo[];
  languages: string[];
}

/** "Apps and extensions" -> "Apps"; "Cloud, data and homelab" -> "Cloud". */
export function shortTitle(title: string): string {
  const first = title.split(/,| and /)[0].trim();
  return first || title;
}

const byName = (a: SiteRepo, b: SiteRepo) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.slug.localeCompare(b.slug);

export function buildSiteData(repos: Repo[], cfg: Config, rules: Rule[] = []): SiteData {
  const cats = new Map(cfg.categories.map((c) => [c.id, c]));
  const hide = new Set(cfg.hidden.map((h) => h.toLowerCase()));
  for (const [slug, o] of Object.entries(cfg.overrides)) if (o?.hidden === true) hide.add(slug.toLowerCase());
  const pinIndex = new Map(cfg.pinned.map((p, i) => [p.toLowerCase(), i]));

  const merged: SiteRepo[] = [];
  for (const r of repos) {
    const key = r.slug.toLowerCase();
    if (hide.has(key)) continue;
    const o = cfg.overrides[key] ?? cfg.overrides[r.slug] ?? {};
    let category = o.category ?? classify({ name: r.name, description: r.description, language: r.language }, rules, cfg).category;
    if (!cats.has(category)) category = cfg.default_category;
    const cat = cats.get(category);
    merged.push({
      slug: r.slug,
      name: o.name?.trim() || r.name,
      repoName: r.name,
      description: r.description,
      category,
      pinned: pinIndex.has(key),
      language: r.language,
      languageColor: r.languageColor,
      stars: r.stars,
      pushedAt: r.pushedAt,
      homepage: r.homepage,
      releaseUrl: r.releaseUrl,
      url: r.url,
      cloneUrl: r.cloneUrl,
      readmeStart: r.readmeStart,
      iconUrl: rawIconUrl(r.url, r.iconPath),
      glyph: chooseGlyph({ name: `${r.name} ${o.name ?? ''}`, description: r.description }, o.icon, cat?.icon, category),
    });
  }

  const order = new Map(cfg.categories.map((c) => [c.id, c.order]));
  merged.sort((a, b) => (order.get(a.category)! - order.get(b.category)!) || byName(a, b));

  const categories: SiteCategory[] = cfg.categories
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((c) => ({
      id: c.id, title: c.title, short: c.short?.trim() || shortTitle(c.title), blurb: c.blurb, icon: c.icon, order: c.order,
      count: merged.filter((r) => r.category === c.id).length,
    }));

  const pinned = merged
    .filter((r) => r.pinned)
    .sort((a, b) => pinIndex.get(a.slug.toLowerCase())! - pinIndex.get(b.slug.toLowerCase())!);

  const languages = [...new Set(merged.map((r) => r.language).filter((l): l is string => !!l))].sort((a, b) => a.localeCompare(b));
  return { categories, repos: merged, pinned, languages };
}

export function readRepos(path: string): Repo[] {
  if (!existsSync(path)) {
    throw new Error(
      `Launchpad: ${path} is missing, so there is nothing to build.\n` +
      `Run "npm run fetch" first (needs LAUNCHPAD_LIVE=yes and a token), or for development use the sample data:\n` +
      `  npm run fetch -- --fixture fixtures/github`,
    );
  }
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(path, 'utf8')); }
  catch (e) { throw new Error(`Launchpad: ${path} is not valid JSON (${(e as Error).message}). Run "npm run fetch" again.`); }
  if (!Array.isArray(parsed)) throw new Error(`Launchpad: ${path} must hold a list of repositories. Run "npm run fetch" again.`);
  return parsed as Repo[];
}

/** Read src/data/repos.json and launchpad.config.yaml (and config/rules.yaml) from the project root. */
export function loadSiteData(root: string = process.cwd()): SiteData {
  const repos = readRepos(join(root, 'src', 'data', 'repos.json'));
  const cfg = loadConfig(join(root, 'launchpad.config.yaml'));
  const rulesPath = join(root, 'config', 'rules.yaml');
  const rules = existsSync(rulesPath) ? loadRules(rulesPath, cfg) : [];
  return buildSiteData(repos, cfg, rules);
}
