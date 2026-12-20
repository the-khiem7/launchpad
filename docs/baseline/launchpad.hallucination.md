---
baseline_schema: "3.1.0"
pack: "launchpad"
document: "hallucination"
status: "active"
updated: "2026-12-20"
code_ref: "unknown"
---

# Launchpad - Hallucination

## Entry index

| ID | About | Status | Related |
|---|---|---|---|
| LPD-D1 | Core feature: two views | closed | - |
| LPD-D2 | Categories from a hand-edited config | closed | LPD-D3 |
| LPD-D3 | First config draft by a worker | closed | LPD-D2 |
| LPD-D4 | Which repositories are shown | closed | - |
| LPD-D5 | Icons | closed | - |
| LPD-D6 | Tech stack | closed | - |
| LPD-D7 | Name and address | closed | - |
| LPD-D8 | Deploy targets and refresh | closed | - |
| LPD-D9 | Sketch approval before UI code | closed | - |
| LPD-D10 | Visual direction: glassmorphism | closed | LPD-D9 |
| LPD-D11 | Generated icons use a pictogram | closed | LPD-D5 |
| LPD-Q1 | GitHub API limits and caching | open | LPD-D8 |

## Closed decisions

### LPD-D1: Core feature: two views

- Decision: The site has two views: a drawer view (icon grid by category with instant search) and a store view (one detail page per repository). Decided by the owner, 2026-12-20.
- Why: the owner said both are needed, as two views [user].
- Rejected: drawer view with search as the only core - the owner wants both [user]. Store-style detail page as the only core - the owner wants both [user].

### LPD-D2: Categories from a hand-edited config

- Decision: Categories come from one config file that the owner edits by hand. Decided by the owner, 2026-12-20.
- Why: the owner chose the config file [user]; only 5 repositories have GitHub topics [agent].
- Rejected: GitHub topics - the owner chose the config file [user]. Topics with a config override - the owner chose the config file [user].

### LPD-D3: First config draft by a worker

- Decision: A worker drafts the first config from repository names, descriptions and languages; the owner reviews it. Decided by the owner, 2026-12-20.
- Why: the owner chose the worker draft [user].
- Rejected: the owner writes it alone - the owner chose the worker draft [user].

### LPD-D4: Which repositories are shown

- Decision: Show repositories that are public, not forks, and have a description. Decided by the owner, 2026-12-20.
- Why: the owner chose this filter [user].
- What breaks if ignored: public repositories without a description (23 on 2026-12-20) stay hidden until a description is added.
- Rejected: every public repository - the owner chose the filter [user].

### LPD-D5: Icons

- Decision: Use an icon file found in the repository; otherwise generate one. Decided by the owner, 2026-12-20.
- Why: the owner chose repository icons with a generated fallback [user].
- Rejected: generated icons only - the owner chose repository icons first [user].

### LPD-D6: Tech stack

- Decision: Plain Astro with TypeScript `<script>` blocks and MiniSearch; no UI framework island. Decided by the owner, 2026-12-20.
- Why: the page is mostly static; search, chips and tabs are small scripts; Astro View Transitions give app-like transitions without an SPA router; no framework runtime ships to the browser [agent]. An island can be added later for one part if filtering grows complex [agent].
- Rejected: Astro with a Svelte island - the owner asked why it was needed and chose plain Astro [user]. SvelteKit static - the owner chose Astro [user]. Plain HTML and JS - the owner chose Astro [user].

### LPD-D7: Name and address

- Decision: The name is `Launchpad`; the site lives at `the-khiem7.github.io/launchpad`. Decided by the owner, 2026-12-20.
- Why: the owner chose the name and the address [user].
- Rejected: RepoDrawer, RepoShelf, RepoDock - the owner chose Launchpad [user]. The root address `the-khiem7.github.io` - the owner chose `/launchpad` [user].

### LPD-D8: Deploy targets and refresh

- Decision: Deploy to GitHub Pages (rebuilt daily and on commit by a GitHub Action) and to Vercel through `vercel.json` (rebuilt only on commit). Decided by the owner, 2026-12-20.
- Why: the owner asked for `vercel.json` so the site can deploy to Vercel [user], and chose rebuild on commit only for Vercel [user].
- What breaks if ignored: without an environment-driven `base`, links break on one of the two targets (`/launchpad` versus `/`).
- Rejected: a daily GitHub Action calling a Vercel Deploy Hook - the owner chose rebuild on commit only [user].

### LPD-D9: Sketch approval before UI code

- Decision: Drawer view on desktop, drawer view on phone and store view (with the bottom sheet) each get a plain-word description, a sketch and measurable acceptance criteria; the owner approves each sketch before any code for it. Owner standing rule for all projects; recorded for this pack 2026-12-20.
- Why: text alone drifted between owner, analyst, orchestrator and workers on an earlier project [user].

### LPD-D10: Visual direction: glassmorphism

- Decision: The interface uses a serious, polished glassmorphism look (frosted translucent panels, blur, subtle borders, light and dark themes, realistic generated icons, no playful elements). Decided by the owner, 2026-12-20; the glass sketches are approved under LPD-D9.
- Why: the owner rejected the first sketches as cartoon-like and not serious [user].
- Rejected: hand-drawn wireframe look with letter tiles - rejected by the owner [user].

### LPD-D11: Generated icons use a pictogram

- Decision: When a repository has no icon file, the build generates a squircle icon tinted from the language color with a pictogram chosen from the name, description and category; a letter is the last fallback. This refines LPD-D5. Recorded by the orchestrator after the approved sketches showed pictogram icons [agent].
- Why: the approved sketches use pictogram icons, and first-letter tiles were part of the rejected look [agent].

## Open questions

### LPD-Q1: GitHub API limits and caching

How should the build fetch READMEs and icons for about 90 repositories without hitting API limits?

- Recommendation: use the Action's token, fetch through GraphQL where possible, and cache READMEs and icons between builds keyed by the repository's last push.
