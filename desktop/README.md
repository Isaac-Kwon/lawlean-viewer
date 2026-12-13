# Lawlean desktop

Electron shell around this viewer (Windows, macOS, Linux). It attaches to the workspace's `lawleand` daemon, or
starts one detached, and serves the UI from `app://lawlean`. Closing the window never stops a job.

## Starting it

`lawlean-gui` (installed with the lawlean Python package) finds the workspace's `lawleand` daemon or starts one detached, then opens this app. Closing the window never stops a job. It looks for the app in this order: `--shell` or `LAWLEAN_GUI_BIN`, a packaged build in `desktop/dist/<os>-unpacked` of a viewer checkout (`--viewer`, `LAWLEAN_VIEWER`, `[gui] viewer` in `lawlean.toml`, else `<workspace>/lawlean-viewer`), an installed copy, then the development build here (`npm ci`, `npm run build:ui`). `lawlean-gui --check` prints what it would use.

`npm run real` drives the shell against a real daemon (start a job, close the window, reopen, pause, resume, cancel, logs); see the variables at the top of `scripts/real-daemon.mjs`.

## What must be installed

The app contains the UI only. It does not bundle Python, the daemon or any analysis results.

- Python and the `lawlean` package from the [lawlean repository](https://github.com/Isaac-Kwon/lawlean)
  (`pip install -e .`), which provides the `lawleand` command.
- A workspace folder: one with `lawlean.toml` or `data/legalize-kr`. The app asks for it if it cannot find one.
- The daemon command is `LAWLEAN_DAEMON_CMD` (JSON array), else `lawleand` in the workspace's `lawlean/.venv` or
  `.venv`, else on `PATH`. A macOS app started from Finder has a short `PATH`, so use a venv there.

Until the workspace has adopted runs, the app says there is no data yet. Statistics, analyses and text search
need the query catalog: run `lawlean-cli index build` in the workspace (the app cannot build it).

## Unsigned builds

- Windows: SmartScreen shows "Windows protected your PC". Choose "More info", then "Run anyway".
- macOS: Gatekeeper blocks the first start. Open System Settings, Privacy & Security, and choose "Open Anyway".
- Linux: make the AppImage executable; it needs `libfuse2`. On distributions that restrict unprivileged user
  namespaces (Ubuntu 23.10 and later), Chromium's sandbox can stop it from starting.

## Build

Run `npm ci` in the repository root first.

```
npm ci
npm test                # routing and daemon attach
npm run build:ui        # builds the viewer (LAWLEAN_TARGET=gui) into renderer/
npm start
npm run package         # installer for the current system, in dist/
npm run smoke           # the shell against the mock daemon; LAWLEAN_GUI_BIN=<executable> checks a package
```

The `Desktop` workflow builds all three systems on a manual run or a `v*` tag; only a tag creates a release.
