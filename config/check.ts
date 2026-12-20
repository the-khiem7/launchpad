import { existsSync } from "node:fs";
import { loadConfig, loadRules, validateAgainstRepos } from "./load.ts";
import { readRepos } from "./draft.ts";

// Usage: node config/check.ts [--repos src/data/repos.json]
// Checks launchpad.config.yaml and config/rules.yaml. If a repo list exists, also checks
// that pinned, hidden and overrides names are real repos.
const args = process.argv.slice(2);
const i = args.indexOf("--repos");
const reposPath = i >= 0 ? args[i + 1] : "src/data/repos.json";
try {
  const cfg = loadConfig("launchpad.config.yaml");
  const rules = loadRules("config/rules.yaml", cfg);
  let note = "repo list not found, name checks skipped";
  if (reposPath && existsSync(reposPath)) {
    const errs = validateAgainstRepos(cfg, readRepos(reposPath).map((r) => r.name));
    if (errs.length) throw new Error(`names do not match ${reposPath}:\n- ${errs.join("\n- ")}`);
    note = `names checked against ${reposPath}`;
  }
  console.log(`OK: ${cfg.categories.length} categories, ${rules.length} rules; ${note}.`);
} catch (e) {
  console.error(`Config check failed: ${(e as Error).message}`);
  process.exit(1);
}
