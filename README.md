<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.webp">
    <img src="assets/banner.webp" alt="Launchpad: browse every public repository like apps on a phone. A glass panel shows a search box and a grid of app icons." width="100%">
  </picture>
</p>

Launchpad turns a GitHub account into a home screen. A visitor picks a category or types a few letters, taps an icon, and lands on a page with the actions they came for: download the latest release, open the repository, visit its website, copy the clone command. It works on a desktop and on a phone, with no sign-in and no server.

It is a static site. A build step reads the public repositories of one account through the GitHub API, merges them with a config file you edit by hand, and writes plain pages.

## Why

An account with many repositories is hard to browse. The repository tab filters by name, language and type, topics are rarely set, and a profile README is a wall of text. A portfolio tells the story of a few projects; it does not help a visitor find the one they need. Launchpad is the hub, not the portfolio.

## Two views

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/two-views-dark.webp">
    <img src="assets/two-views.webp" alt="Left, the drawer view: a search box over a grid of app icons. Right, the store view for one repository: icon, name, short description and the buttons Download, Open repo, Website and Copy clone." width="100%">
  </picture>
</p>

**Drawer.** Icons are grouped by category. Search filters while you type, and `/` focuses the search box. A Featured row holds the repositories you pin. Chips narrow the grid to repositories with a release, with a website, in one language, or updated in the last 30 days. On a phone the grid has four columns and the category tabs scroll sideways.

**Store.** Every shown repository has its own page at `r/<name>/`, so a link can be shared and indexed. Download appears only when a release exists, and Website only when the repository sets one. The page also shows the start of the README, the language, the stars and the last update. On a phone, tapping an icon opens a bottom sheet over the grid that expands to the full page, and the address changes so the link still works.

Both views come in a light and a dark theme.

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/how-it-works-dark.webp">
    <img src="assets/how-it-works.webp" alt="Four steps from left to right: your repositories (public, not a fork, with a description), build (reads GitHub and your config file), static site (plain pages, no server, no token), open (repository, release, clone)." width="100%">
  </picture>
</p>

A repository is shown when it is public, is not a fork, and has a description. The build keeps its name, description, language, stars, last update, homepage, latest release and the start of its README. If the repository holds an icon file, that file is the icon. Otherwise the build generates one: a rounded tile tinted by the language color, with a pictogram chosen from the name, the description and the category.

## Start

You need Node 24 or newer.

```sh
npm install
npm run fetch -- --fixture fixtures/github
npm run dev
```

The second line fills `src/data/repos.json` from recorded sample data and makes no network call, so you can try the site at once. To read the real account, run the live fetch. It refuses to run unless you ask for it:

```sh
LAUNCHPAD_LIVE=yes npm run fetch
```

The live fetch reads public data only. It takes a token from the `GITHUB_TOKEN` environment variable, then from a logged-in `gh` command, and never prints or stores it. The account name defaults to `the-khiem7`; set `LAUNCHPAD_OWNER` to list another account.

Build and check:

```sh
npm test
npm run build
npm run check:links
```

`check:links` verifies that every link and file reference in `dist` resolves under the chosen base path.

## Configure

Categories, the Featured row, display names and hidden repositories live in `launchpad.config.yaml`, which you edit by hand. Each key is explained in the file, and [docs/config.md](docs/config.md) walks through an example. To draft entries for new repositories, run `node config/draft.ts --repos src/data/repos.json`; it prints a proposed block and tells you which rule chose each category.

## Deploy

The same code builds for two targets. The base path comes from the `PUBLIC_BASE` environment variable.

| Target | Base path | Rebuilt |
| --- | --- | --- |
| GitHub Pages | `/launchpad/` | on every push to `main` and once a day |
| Vercel | `/` | on every commit |

The workflow is in `.github/workflows/pages.yml` and the Vercel settings in `vercel.json`. [docs/deploy.md](docs/deploy.md) lists the steps to switch each one on.

## Project layout

| Path | Holds |
| --- | --- |
| `scripts/` | the fetch script, the Vercel build wrapper, the link check |
| `config/` | the config loader, the category rules and the draft command |
| `src/` | pages, components, styles and the data merge |
| `fixtures/` | invented sample data for offline work |
| `design/` | the approved interface sketches |
| `assets/` | the brand pictures and their source page |
| `docs/` | the config and deploy guides, and the planning documents |

## Status

The drawer, the store view and the deploy files are built and tested locally. The site is not published yet.
