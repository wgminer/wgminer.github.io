# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal site for Will Miner (williamminer.com), hosted on GitHub Pages. Plain static HTML and CSS, no build process or frameworks.

## Architecture

- **Pages**: `index.html` (homepage). Blog posts go in one folder each under `blog/`; none are published right now. The three earlier posts were taken down in December 2026 and can be restored from commit `f2de912`
- **Styling**: Single `style.css` shared by every page. Colors are CSS variables on `:root` with a dark-mode override. Type is Newsreader from Google Fonts.
- **JavaScript**: A small inline script in `index.html` that reveals the page once fonts load (avoids layout shift), and `smoke.js`, the WebGL smoke in the footer. Smoke colors are the `--smoke-*` variables in `style.css`
- **Deployment**: Static files served directly via GitHub Pages; custom domain set in `CNAME`

## Development

```bash
# Local server with live reload on port 8000
npm run dev
```

In the Claude desktop app, start the `site` config from `.claude/launch.json` with `preview_start` and check changes in the Browser pane. Harness, Sentence, Coats of Arms, World Clock, and Sounds 404 locally since they live in other repos.

No build, lint, or test setup.

## Key Files

- `index.html` - Homepage: intro, Speaking and writing, Projects
- `blog/<slug>/index.html` - Published posts (currently none); `blog/<slug>.md` is the source draft
- `run-and-bass/index.html` - Run and Bass case study, with its images and clips beside it
- `style.css` - All styling, light and dark themes
- `smoke.js` - Footer smoke: noise shader carried by a small CPU fluid simulation; pauses off screen, holds still for reduced motion, and falls back to the CSS gradient without WebGL 2
- `img/share/` - 1200x630 social share cards (`og:image` / `twitter:image`), one per page
- `sitemap.xml`, `robots.txt` - Keep the sitemap updated when adding a post

## Adding a blog post

1. Create `blog/<slug>/index.html` by copying an earlier post from commit `f2de912` (it links `../../style.css`)
2. Fill in title, description, canonical, and Open Graph / Twitter meta
3. Make a share card in `img/share/<slug>.jpg` at 1200x630 matching the existing ones
4. Link it from the Speaking and writing list in `index.html`
5. Add it to `sitemap.xml`

## Notes

- Projects (Harness, Sentence, Coats of Arms, World Clock, Sounds) live in separate repos served under the same domain, so they're linked with relative paths in the same tab.
- `run-and-bass/` is a case study page in this repo. The app itself is private; its screens were captured in a simulator.
- `art-generator.js`, `experiments/`, `img/backgrounds/`, and the unused images in `img/` are leftovers not referenced by any page
- `config.js` is gitignored and unused
