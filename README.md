<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/lawlean-logo-horizontal-dark.svg">
    <img src="docs/brand/lawlean-logo-horizontal.svg" alt="Lawlean" width="300">
  </picture>
</p>

# lawlean-viewer

Deployment repository of the public web viewer for [Lawlean](https://github.com/Isaac-Kwon/lawlean) results
(statute structure, citations and delegations, the path from statute text to Lean, word lookups, statistics).
Site: <https://isaack.dev/lawlean-viewer/>. The viewer reads its data at run time from the sibling site
[lawlean-data](https://isaack.dev/lawlean-data/).

## Where the source lives

The viewer source is `app/web` in the lawlean repository, with the shared data layer `app/data` (npm workspaces
in `app/`). Before 2026-12-13 this repository held that source; its history is part of lawlean (`git log --follow`
crosses the move). This repository now contains no application code.

## How the pin and the deploy work

- `.github/lawlean.ref` holds one full lawlean commit sha. It is the only input of the build.
- `.github/workflows/pages.yml` runs on every push to `main` and on manual dispatch. It checks out lawlean at the
  pinned commit, runs `npm ci`, the type checks, the unit tests and the Playwright tests of `app/data` and
  `app/web`, builds `app/web` with `BASE_PATH=/lawlean-viewer/`, and deploys the result with GitHub Pages
  (Pages source: GitHub Actions).
- lawlean does not push into this repository and holds no token for it.

To publish a newer viewer, move the pin and push:

```
python scripts/bump_pin.py              # TUI: current pin, lawlean origin/main, commits between, confirm
python scripts/bump_pin.py --plain      # same, line mode; add --yes to skip the question
python scripts/bump_pin.py --lawlean ../lawlean --ref <sha>
git commit -m "Pin lawlean <short sha>" .github/lawlean.ref && git push
```

The script only writes the pin file; it never commits or pushes. It needs a lawlean checkout (default: the
sibling `../lawlean`) and fetches `origin` there unless `--no-fetch` is given.

Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
