import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseYaml } from "./yaml-lite.ts";
import { loadConfig, loadRules, validateConfig, validateAgainstRepos, validateRules } from "./load.ts";
import { classify } from "./rules.ts";
import { draft, readRepos } from "./draft.ts";

const cfg = loadConfig("launchpad.config.yaml");
const rules = loadRules("config/rules.yaml", cfg);
const base = () => parseYaml(readFileSync("launchpad.config.yaml", "utf8")) as Record<string, any>;

test("yaml subset: maps, lists, inline lists, comments", () => {
  const v = parseYaml("a: 1 # note\nb:\n  - x: \"q # not comment\"\n    y: [1, two]\n  - z\nc: true\n") as any;
  assert.deepEqual(v, { a: 1, b: [{ x: "q # not comment", y: [1, "two"] }, "z"], c: true });
});

test("the shipped config and rules are valid", () => {
  assert.deepEqual(validateConfig(base()), []);
  assert.equal(cfg.categories[0].id, "apps");
  assert.deepEqual(validateRules(parseYaml(readFileSync("config/rules.yaml", "utf8")), cfg), []);
});

test("unknown category in override and default is reported", () => {
  const c = base();
  c.overrides.irys.category = "nope";
  c.default_category = "missing";
  const e = validateConfig(c).join("\n");
  assert.match(e, /overrides\.irys: unknown category "nope"/);
  assert.match(e, /default_category "missing" is not a known category/);
});

test("duplicate category ids are reported", () => {
  const c = base();
  c.categories[1].id = "apps";
  assert.match(validateConfig(c).join("\n"), /Duplicate category id "apps"/);
});

test("pinned repo missing from the repo list is reported", () => {
  const errs = validateAgainstRepos(cfg, ["something-else"]);
  assert.match(errs.join("\n"), /pinned repo "irys" is not in the repository list/);
});

test("pinned and hidden together is reported", () => {
  const c = base();
  c.hidden = ["irys"];
  assert.match(validateConfig(c).join("\n"), /pinned repo "irys" is also hidden/);
});

test("rule with unknown category is reported", () => {
  const e = validateRules({ rules: [{ id: "r", category: "zzz", name: ["a"] }] }, cfg);
  assert.match(e.join("\n"), /unknown category "zzz"/);
});

test("classify: first matching rule wins and explains itself", () => {
  const m = classify({ name: "react-tutorial-steps", description: "x", language: "JavaScript" }, rules, cfg);
  assert.equal(m.category, "learning");
  assert.equal(m.rule, "learning-name");
  assert.equal(m.confidence, "high");
  assert.match(m.why, /name has "tutorial"/);
});

test("classify: whole words only, and default is low confidence", () => {
  const m = classify({ name: "misc-bits", description: "Odds and ends", language: "Lua" }, rules, cfg);
  assert.equal(m.category, "other");
  assert.equal(m.confidence, "low");
  assert.equal(classify({ name: "webhook-relay", description: "x", language: "Python" }, rules, cfg).category, "other");
});

test("draft on the fixture is stable and matches the stored report", () => {
  const repos = readRepos("config/fixtures/repos.sample.json");
  const a = draft(repos, cfg, rules);
  const b = draft(repos.slice().reverse(), cfg, rules);
  assert.equal(a.report, b.report);
  assert.equal(a.report + "\n", readFileSync("config/fixtures/draft.expected.txt", "utf8").replace(/\r\n/g, "\n"));
  assert.ok(!a.overridesBlock.includes("  irys:"), "owner-set repos are not re-proposed");
});
