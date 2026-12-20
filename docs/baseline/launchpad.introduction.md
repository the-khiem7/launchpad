---
baseline_schema: "3.1.0"
pack: "launchpad"
document: "introduction"
status: "active"
updated: "2026-12-20"
code_ref: "unknown"
---

# Launchpad - Introduction

Name: **Launchpad** (LPD-D7 in `launchpad.hallucination.md`). Public address: `the-khiem7.github.io/launchpad`.

## Pain points

- The GitHub account `the-khiem7` has 184 repositories, 112 of them public and not forks (counted 2026-12-20). The profile README is plain text, so a visitor cannot easily find the repository they need.
- GitHub's repository tab filters by name, language and type only, with no categories; GitHub Lists only group starred repositories.
- Topics are almost unused (5 repositories) and 36 repositories have no detected language, so GitHub metadata alone cannot group them.
- A portfolio tells the story of projects; it is not a hub to find and open a repository quickly.

## Problem

There is no home page where a visitor picks a repository the way they pick an app: browse by category, type a few letters, tap, and get the actions they need, on desktop and on a phone.

## Example situation

1. A visitor follows the link in the profile README to `the-khiem7.github.io/launchpad`.
2. They type "eye"; the IRYS icon appears at once.
3. They tap it; a detail page opens with a short description, Download (latest release), Open repo, Website, Copy clone and the start of the README.
4. On a phone the page looks like an app drawer: a 4-column icon grid, a pinned search box, category tabs that scroll sideways.

## Core feature (selling point)

Two views (LPD-D1):

1. **Drawer view:** icon grid grouped by category, instant search, quick filters.
2. **Store view:** one detail page per repository with actions, like an app store page.

Simplest setup the core must work on: a phone browser with the public site, no sign-in, no server.

## Current truth

- No code exists. Everything below is planned.

## Target

### Drawer view

- Search box at the top, filtering while typing; `/` focuses it.
- "Featured" row with repositories the owner pins, like a phone dock.
- Category tabs and quick filter chips: has a release, has a website, language, recently updated.
- Each icon shows a short name and a language color dot.

### Store view

- One URL per repository (for example `/launchpad/r/irys`), shareable and indexable.
- Actions: Download (only when a release exists; 9 repositories have one on 2026-12-20), Open repo, Website, Copy clone; start of the README, language, stars, last update.
- On a phone, tapping an icon opens a bottom sheet that expands to the full page; transitions between views are animated.

### Data and build

- `launchpad.config.yaml`, edited by hand by the owner: categories, pinned repositories, display names, hidden repositories (LPD-D2). Its first draft is written by a worker from names, descriptions and languages, then reviewed by the owner (LPD-D3).
- Shown repositories: public, not a fork, with a description (LPD-D4).
- At build time, the site reads the GitHub API and the config to produce `repos.json` and one page per repository.
- Icons: an icon file found in the repository, otherwise an SVG generated at build time from the first letter and the language color (LPD-D5).
- Web manifest so a visitor can "Add to Home screen".

### Deploy

- GitHub Pages under `/launchpad`, rebuilt daily and on every commit by a GitHub Action.
- Vercel through `vercel.json`, rebuilt only on commit (LPD-D8).
- The base path differs (`/launchpad` on GitHub Pages, `/` on Vercel); Astro reads `base` from an environment variable so one codebase builds both.

## Constraints

- Static site only: no server, no token in the browser.
- Works well on desktop and phone (owner's brief).
- The three sketches (drawer view on desktop, drawer view on phone, store view including the bottom sheet) need owner approval before any UI code (LPD-D9).
- Never push or create the GitHub repository without the owner's go.
- Brand, README and landing are the orchestrator's work.
