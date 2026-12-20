# Editing launchpad.config.yaml

`launchpad.config.yaml` is the one file you edit by hand. It controls how repositories are grouped and shown. It is plain text; lines that start with `#` are notes. Keep the two-space indentation.

## What you can change

| Key | What it does |
| --- | --- |
| `categories` | The groups in the drawer: `id`, `title`, `blurb`, `icon` (a glyph name), `order` (position). |
| `default_category` | Where a repo goes when no rule matches and you set nothing. |
| `pinned` | Repos in the Featured row, in the order written. |
| `hidden` | Repos left out of the site. |
| `overrides` | Per-repo changes: `name`, `category`, `hidden`, `icon`. Your entry always beats the automatic rules. |

The automatic rules live in `config/rules.yaml`. They are tried top to bottom and the first match wins. A rule looks for whole words in the repo name (strong), the description or the main language (medium). No match means the default category and a "low" confidence mark in the draft report.

## Example

To show the repo `irys-desktop` as "IRYS", put it in Apps and tools, give it the eye icon and feature it:

```yaml
pinned: [irys-desktop]

overrides:
  irys-desktop:
    name: IRYS
    category: apps
    icon: eye
```

## Checking your edits

```
node config/check.ts
```

It prints `OK` or a plain list of problems, for example an unknown category, a repeated category id, or a pinned repo that is also hidden. When `src/data/repos.json` exists it also checks that every name you wrote is a real repository.

## Getting a first draft

```
node config/draft.ts --repos src/data/repos.json
```

This prints a proposed `overrides:` block and a table (repo, category, confidence, and which rule matched). To see what the rules alone would choose, ignoring your overrides, add `--rules-only`. Review the rows marked `low`, copy what you want into the config, and re-run the check. It works offline. To try it on made-up data use `--repos config/fixtures/repos.sample.json`.

## Tests

```
node --test config/config.test.ts
```

Needs Node 24 or newer (it runs the TypeScript files directly). No packages are installed.


