# lawlean-viewer — agent guide

Deployment repository of the public web viewer (GitHub Pages, https://isaack.dev/lawlean-viewer/). It holds no
application code. The viewer source is `app/web` (with the data layer `app/data`) in the lawlean repository; this
repository pins one lawlean commit and builds and deploys that part.

## Layout
- `.github/lawlean.ref`: full sha of the lawlean commit to build. The only input of the build.
- `.github/workflows/pages.yml`: checks out lawlean at the pin (no token needed, the repository is public), `npm ci`
  in `app/`, check + unit tests + Playwright, build with `BASE_PATH=/lawlean-viewer/`, deploy through GitHub Actions
  Pages. Action references stay pinned to full shas with a version comment.
- `scripts/bump_pin.py`: moves the pin (TUI, `--plain` for non-terminals). Writes the file only; no commit, no push.
- `docs/brand`, `third_party/licenses/Poppins-OFL.txt`, `THIRD_PARTY_NOTICES.md`: logo for the README and its notice.

## Rules
- Do not add application code here; change the viewer in lawlean `app/web` and bump the pin.
- lawlean must not push here, and no deploy token exists. Do not reintroduce a gh-pages branch.
- Report every action version change in the workflow. No private material, no keys, no machine names or local paths.
- Push only on the maintainer's instruction. Agent docs in English.
