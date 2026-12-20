import type { Config, Rule } from "./load.ts";

export type RepoInput = { name: string; slug?: string; description?: string | null; language?: string | null };
export type Match = {
  category: string;
  rule: string | null;      // id of the rule that matched, or null for the default
  why: string;
  confidence: "high" | "medium" | "low";
};

const tokens = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9+#]+/g, " ").trim()} `;

/**
 * Rules run in file order. The first rule with a hit wins. A hit is a whole-word match
 * (case-insensitive, "-", "_" and "." count as spaces) in name or description, or an exact
 * language match. Within a rule the order checked is name, then description, then language.
 */
export function classify(repo: RepoInput, rules: Rule[], cfg: Config): Match {
  const fields: Array<["name" | "description" | "language", string, Match["confidence"]]> = [
    ["name", tokens(repo.name), "high"],
    ["description", tokens(repo.description ?? ""), "medium"],
    ["language", tokens(repo.language ?? ""), "medium"],
  ];
  for (const rule of rules) {
    for (const [field, text, conf] of fields) {
      const hit = rule[field].find((kw) => text.includes(tokens(kw)));
      if (hit !== undefined && text.trim() !== "") {
        return { category: rule.category, rule: rule.id, why: `rule "${rule.id}": ${field} has "${hit}"`, confidence: conf };
      }
    }
  }
  return { category: cfg.default_category, rule: null, why: "no rule matched; used the default category", confidence: "low" };
}


