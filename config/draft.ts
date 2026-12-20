import { readFileSync } from "node:fs";
import { loadConfig, loadRules, type Config, type Rule } from "./load.ts";
import { classify, type RepoInput } from "./rules.ts";

export type Row = { repo: string; category: string; why: string; confidence: string };
export type Draft = { rows: Row[]; overridesBlock: string; report: string };

/** Pure and deterministic: same input gives the same text. Rows are sorted by repo name. */
export function draft(repos: RepoInput[], cfg: Config, rules: Rule[]): Draft {
  const sorted = repos.slice().sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const rows: Row[] = [];
  const block: string[] = ["overrides:"];
  for (const r of sorted) {
    const own = cfg.overrides[r.name];
    if (own?.category) {
      rows.push({ repo: r.name, category: own.category, why: "set by owner in overrides", confidence: "high" });
      continue;
    }
    const m = classify(r, rules, cfg);
    rows.push({ repo: r.name, category: m.category, why: m.why, confidence: m.confidence });
    block.push(`  ${r.name}:`);
    block.push(`    category: ${m.category}${m.confidence === "low" ? "   # check: no rule matched" : ""}`);
  }
  const w = (k: keyof Row) => Math.max(k.length, ...rows.map((x) => x[k].length));
  const widths = { repo: w("repo"), category: w("category"), confidence: w("confidence") };
  const line = (x: Row) => `${x.repo.padEnd(widths.repo)}  ${x.category.padEnd(widths.category)}  ${x.confidence.padEnd(widths.confidence)}  ${x.why}`;
  const head = line({ repo: "repo", category: "category", confidence: "confidence", why: "why" });
  const low = rows.filter((x) => x.confidence === "low").length;
  const report = [head, ...rows.map(line), "", `${rows.length} repos, ${low} with low confidence (please check these).`].join("\n");
  return { rows, overridesBlock: block.join("\n"), report };
}

export function readRepos(path: string): RepoInput[] {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const list = Array.isArray(data) ? data : data?.repos;
  if (!Array.isArray(list)) throw new Error(`${path}: expected a list of repos (or {"repos": [...]})`);
  list.forEach((r, i) => { if (typeof r?.name !== "string") throw new Error(`${path}: item ${i + 1} has no "name"`); });
  return list;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const opt = (flag: string, dflt: string) => { const i = args.indexOf(flag); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
  try {
    const cfg = loadConfig(opt("--config", "launchpad.config.yaml"));
    const rules = loadRules(opt("--rules", "config/rules.yaml"), cfg);
    const d = draft(readRepos(opt("--repos", "src/data/repos.json")), cfg, rules);
    console.log("# Proposed overrides (paste into launchpad.config.yaml after review)\n");
    console.log(d.overridesBlock);
    console.log("\n# Report\n");
    console.log(d.report);
  } catch (e) {
    console.error(`Draft failed: ${(e as Error).message}`);
    process.exit(1);
  }
}
