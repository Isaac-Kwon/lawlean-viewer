# Lawlean desktop

Electron shell around this viewer (Windows, macOS, Linux). It attaches to the workspace's `lawleand` daemon, or
starts one detached, and serves the UI from `app://lawlean`. Closing the window never stops a job.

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
