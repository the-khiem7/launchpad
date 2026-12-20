import { readFileSync } from "node:fs";
import { parseYaml } from "./yaml-lite.ts";

export type Category = { id: string; title: string; blurb: string; icon: string; order: number; short?: string };
export type Override = { name?: string; category?: string; hidden?: boolean; icon?: string };
export type Config = {
  default_category: string;
  categories: Category[];
  pinned: string[];
  hidden: string[];
  overrides: Record<string, Override>;
};
export type Rule = { id: string; category: string; name: string[]; description: string[]; language: string[] };
export type Rules = { rules: Rule[] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : v == null ? [] : [String(v)]);

export function readConfig(path: string): unknown {
  return parseYaml(readFileSync(path, "utf8"));
}

/** Check the config; returns a list of plain-language problems (empty list = valid). */
export function validateConfig(raw: unknown): string[] {
  const errs: string[] = [];
  if (!isObj(raw)) return ["The config file must be a set of keys (categories, pinned, ...)."];
  const known = ["default_category", "categories", "pinned", "hidden", "overrides"];
  for (const k of Object.keys(raw)) if (!known.includes(k)) errs.push(`Unknown top-level key "${k}". Allowed: ${known.join(", ")}.`);

  const cats = Array.isArray(raw.categories) ? raw.categories : [];
  if (!Array.isArray(raw.categories) || cats.length === 0) errs.push('"categories" must be a list with at least one category.');
  const ids = new Set<string>();
  const orders = new Set<number>();
  cats.forEach((c, i) => {
    const where = `categories item ${i + 1}`;
    if (!isObj(c)) return void errs.push(`${where} must have keys id, title, blurb, icon, order.`);
    for (const k of ["id", "title", "blurb", "icon", "order"]) if (c[k] == null || c[k] === "") errs.push(`${where}: missing "${k}".`);
    if (typeof c.id === "string") {
      if (!/^[a-z0-9-]+$/.test(c.id)) errs.push(`${where}: id "${c.id}" must use lowercase letters, digits and dashes only.`);
      if (ids.has(c.id)) errs.push(`Duplicate category id "${c.id}".`);
      ids.add(c.id);
    }
    if (c.order != null) {
      if (typeof c.order !== "number") errs.push(`${where}: "order" must be a number.`);
      else if (orders.has(c.order)) errs.push(`Duplicate category order ${c.order} (category "${String(c.id)}").`);
      else orders.add(c.order);
    }
    if (typeof c.icon === "string" && !/^[a-z0-9-]+$/.test(c.icon)) errs.push(`${where}: icon "${c.icon}" must be a glyph name such as "grid" or "file-text".`);
  });

  const defCat = raw.default_category;
  if (typeof defCat !== "string" || !defCat) errs.push('"default_category" is required.');
  else if (!ids.has(defCat)) errs.push(`default_category "${defCat}" is not a known category. Known: ${[...ids].join(", ")}.`);

  const hiddenSet = new Set(strList(raw.hidden));
  const overrides = isObj(raw.overrides) ? raw.overrides : {};
  if (raw.overrides != null && !isObj(raw.overrides)) errs.push('"overrides" must be a set of repo-name entries.');
  for (const [slug, o] of Object.entries(overrides)) {
    if (o == null) continue;
    if (!isObj(o)) { errs.push(`overrides.${slug} must have keys such as name, category, hidden, icon.`); continue; }
    for (const k of Object.keys(o)) if (!["name", "category", "hidden", "icon"].includes(k)) errs.push(`overrides.${slug}: unknown key "${k}". Allowed: name, category, hidden, icon.`);
    if (o.category != null && !ids.has(String(o.category))) errs.push(`overrides.${slug}: unknown category "${String(o.category)}". Known: ${[...ids].join(", ")}.`);
    if (o.hidden != null && typeof o.hidden !== "boolean") errs.push(`overrides.${slug}: "hidden" must be true or false.`);
    if (o.hidden === true) hiddenSet.add(slug);
  }

  const pinned = strList(raw.pinned);
  const seen = new Set<string>();
  for (const p of pinned) {
    if (seen.has(p)) errs.push(`pinned lists "${p}" more than once.`);
    seen.add(p);
    if (hiddenSet.has(p)) errs.push(`pinned repo "${p}" is also hidden.`);
  }
  return errs;
}

/** Check pinned/override/hidden names against the real repo list (call once repos.json exists). */
export function validateAgainstRepos(cfg: Config, slugs: string[]): string[] {
  const have = new Set(slugs);
  const errs: string[] = [];
  for (const p of cfg.pinned) if (!have.has(p)) errs.push(`pinned repo "${p}" is not in the repository list.`);
  // Hidden names are already removed from the fetched list, so they are not checked against it.
  for (const s of Object.keys(cfg.overrides)) if (!have.has(s) && !cfg.hidden.includes(s)) errs.push(`overrides entry "${s}" is not in the repository list.`);
  return errs;
}

export function validateRules(raw: unknown, cfg: Config): string[] {
  const errs: string[] = [];
  if (!isObj(raw) || !Array.isArray(raw.rules)) return ['rules file must have a "rules" list.'];
  const ids = new Set<string>();
  const cats = new Set(cfg.categories.map((c) => c.id));
  raw.rules.forEach((r, i) => {
    const where = `rules item ${i + 1}`;
    if (!isObj(r)) return void errs.push(`${where} must be a set of keys.`);
    if (typeof r.id !== "string" || !r.id) errs.push(`${where}: missing "id".`);
    else if (ids.has(r.id)) errs.push(`Duplicate rule id "${r.id}".`);
    else ids.add(r.id);
    if (typeof r.category !== "string" || !cats.has(r.category)) errs.push(`${where} (${String(r.id)}): unknown category "${String(r.category)}".`);
    const fields = ["name", "description", "language"].filter((f) => strList(r[f]).length > 0);
    if (fields.length === 0) errs.push(`${where} (${String(r.id)}): needs at least one of name, description, language.`);
    for (const k of Object.keys(r)) if (!["id", "category", "name", "description", "language"].includes(k)) errs.push(`${where} (${String(r.id)}): unknown key "${k}".`);
  });
  return errs;
}

function throwIf(errs: string[], file: string): void {
  if (errs.length) throw new Error(`${file} has ${errs.length} problem(s):\n- ${errs.join("\n- ")}`);
}

export function loadConfig(path: string): Config {
  const raw = readConfig(path);
  throwIf(validateConfig(raw), path);
  const r = raw as Record<string, unknown>;
  return {
    default_category: String(r.default_category),
    categories: (r.categories as Category[]).slice().sort((a, b) => a.order - b.order),
    pinned: strList(r.pinned),
    hidden: strList(r.hidden),
    overrides: (isObj(r.overrides) ? r.overrides : {}) as Record<string, Override>,
  };
}

export function loadRules(path: string, cfg: Config): Rule[] {
  const raw = parseYaml(readFileSync(path, "utf8"));
  throwIf(validateRules(raw, cfg), path);
  return (raw as { rules: Record<string, unknown>[] }).rules.map((r) => ({
    id: String(r.id), category: String(r.category),
    name: strList(r.name), description: strList(r.description), language: strList(r.language),
  }));
}
