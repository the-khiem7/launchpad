---
baseline_schema: "3.1.0"
pack: "launchpad"
document: "roadmap"
status: "active"
updated: "2026-12-20"
code_ref: "unknown"
---

# Launchpad - Roadmap

## Status

| Phase | Scope | Depends on | Status |
|---|---|---|---|
| Phase 1 | Data: GitHub fetch, config draft | - | done |
| Phase 2 | Drawer view | Phase 1, sketches approved | done |
| Phase 3 | Store view | Phase 1, sketch approved | done |
| Phase 4 | Deploy: GitHub Pages and Vercel | Phase 2, Phase 3 | files written, not run |
| Phase 5 | Polish: manifest, profile README link | Phase 4 | planned |

## Phase 1: Data

- Build-time fetch of public, non-fork repositories with a description (LPD-D4 in `launchpad.hallucination.md`): name, description, language, stars, last update, homepage, latest release, README start, icon file.
- Worker drafts `launchpad.config.yaml` from names, descriptions and languages (LPD-D3); the owner reviews it before Phase 2 ships.
- Answer LPD-Q1 (API limits and caching).

Acceptance:
- `repos.json` lists every shown repository with all fields above.
- The owner approved the config draft.

## Phase 2: Drawer view

Blocked until the owner approves the desktop and phone drawer sketches (LPD-D9).

- Icon grid by category, Featured row, search with MiniSearch, `/` shortcut, filter chips.
- Icons per LPD-D5.

Acceptance:
- Typing a word from a repository's name or description shows it within one keystroke on a mid-range phone.
- 4 columns on a phone width of 360 px; no horizontal page scroll.

## Phase 3: Store view

Blocked until the owner approves the store view sketch (LPD-D9).

- One page per repository at `<base>/r/<slug>` with actions, README start and metadata.
- Bottom sheet on phones; View Transitions between views.

Acceptance: every shown repository has a page; Download appears only when a release exists.

## Phase 4: Deploy

- GitHub Action builds and deploys to GitHub Pages under `/launchpad` daily and on commit.
- `vercel.json` with build command and output directory; Vercel builds on commit only (LPD-D8).
- `base` from an environment variable.

Acceptance: both deployments load the home page and a detail page with working links and assets.

## Phase 5: Polish

- Web manifest for "Add to Home screen".
- Link from the profile README, only with the owner's go.

## Risks

- API rate limits and build time (LPD-Q1).
- 23 public repositories lack a description and stay hidden (LPD-D4).
- Two base paths can break links (LPD-D8).

## Next action

- Owner go needed to create the GitHub repository named launchpad, push, and switch on Pages. Leak audit of the tracked files and commit history was run 2026-12-20 before any push.
- Vercel needs a read-only token in its project settings (the GitHub API refuses unauthenticated GraphQL).
- Phase 5: web manifest for Add to Home screen; profile README link only with the owner's go.
