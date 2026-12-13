// Drives the real shell against a REAL lawleand (no mock): start a job in the window, close the window, reopen it,
// then pause, resume, cancel and read logs. Uses Playwright's Electron support from the viewer's dev dependencies.
//
//   LAWLEAN_REAL_WORKSPACE   workspace holding data/ (read only)         [required]
//   LAWLEAN_REAL_OUT         out directory for this test's runs and queue [required, keep it out of the workspace's own out/]
//   LAWLEAN_REAL_PYTHON      python with the lawlean dependencies          [required]
//   LAWLEAN_REAL_REPO        lawlean checkout to put on PYTHONPATH         [required]
//   LAWLEAN_GUI_BIN          packaged Lawlean executable (default: the dev build in this folder)
//   LAWLEAN_REAL_LAWS        how many laws the long job enumerates (default 800; the command line limits the list on Windows)
// The daemon is stopped at the end (POST /v1/shutdown), after the window is gone.
import { createRequire } from "node:module";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { gui, viewerPath } from "./viewer-path.mjs";

const need = (name) => process.env[name] ?? (console.error(`${name} is required`), process.exit(2));
const workspace = resolve(need("LAWLEAN_REAL_WORKSPACE"));
const out = resolve(need("LAWLEAN_REAL_OUT"));
const python = need("LAWLEAN_REAL_PYTHON");
const repo = resolve(need("LAWLEAN_REAL_REPO"));
const count = Number(process.env.LAWLEAN_REAL_LAWS ?? 800);
const packaged = process.env.LAWLEAN_GUI_BIN;

const require = createRequire(join(viewerPath(), "package.json"));
const { _electron: electron } = require("@playwright/test");
const electronBin = packaged ? resolve(packaged) : createRequire(import.meta.url)("electron");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const profile = join(out, "..", `${out.split(/[\\/]/).pop()}-profile`);
const laws = readdirSync(join(workspace, "data", "legalize-kr", "kr")).sort().slice(0, count);
const env = {
  ...process.env, LAWLEAN_WORKSPACE: workspace, LAWLEAN_OUT: out, PYTHONUTF8: "1",
  LAWLEAN_DAEMON_CMD: JSON.stringify([python, "-m", "lawlean.daemon.main"]),
  PYTHONPATH: repo,
};
delete env.ELECTRON_RUN_AS_NODE;

const readFileSafe = (f) => {
  try {
    return readFileSync(f, "utf8");
  } catch {
    return null;
  }
};
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " - " + detail : ""}`);
  if (!ok) throw new Error(name);
};
const launch = () => electron.launch({
  executablePath: electronBin, args: [...(packaged ? [] : [gui]), `--user-data-dir=${profile}`], env,
});
const daemonPort = async () => JSON.parse(await (await import("node:fs/promises")).readFile(join(out, "daemon.json"), "utf8")).port;
const api = async (path, init) => (await fetch(`http://127.0.0.1:${await daemonPort()}/v1${path}`, init)).json();
const rowOf = (page, text) => page.getByTestId("jobs").getByRole("row", { name: new RegExp(text) });
const until = async (fn, what, ms = 90000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timeout: ${what}`);
    await new Promise((r) => setTimeout(r, 250));
  }
};
const openJobs = async (app) => {
  const page = await app.firstWindow();
  await page.waitForLoadState("domcontentloaded");
  await page.evaluate(() => (location.hash = "#/jobs"));
  await page.getByTestId("jobs").waitFor();
  return page;
};

let app;
try {
  // 1. open, start a long job
  app = await launch();
  let page = await openJobs(app);
  check("window opens on app://lawlean", (await page.evaluate(() => location.origin)) === "app://lawlean");
  await page.getByLabel("Stage").selectOption("01_enumerate");
  await page.getByLabel("Parameters (JSON)").fill(JSON.stringify({ only: laws }));
  await page.getByRole("button", { name: "Submit" }).click();
  const running = await until(async () => (await api("/jobs")).items.find((j) => j.stage === "01_enumerate" && j.status === "running"), "job running");
  const jobId = running.job_id;
  check("job started in the GUI is running on the daemon", true, `${jobId}, ${laws.length} laws`);
  // 01_enumerate reports no structured progress; its progress bar is in the stage log
  const stageLog = async () => (await api(`/jobs/${jobId}`)).run_id && readFileSafe(join(out, "runs", (await api(`/jobs/${jobId}`)).run_id, "logs", "stage.log"));
  await until(async () => /\d+\/\d+/.test((await stageLog()) ?? ""), "progress lines in the stage log");

  // 2. close the window; the daemon and job continue
  await app.close();
  app = null;
  const after = await api(`/jobs/${jobId}`);
  check("job survives closing the GUI", ["running", "succeeded"].includes(after.status), `status ${after.status}, done ${after.progress?.done}`);

  // 3. reopen; the job is listed with progress
  app = await launch();
  page = await openJobs(app);
  const row = rowOf(page, "01_enumerate").first();
  await row.waitFor();
  const text = await row.innerText();
  check("reopened GUI lists the job", /01_enumerate/.test(text), text.replace(/\s+/g, " "));
  check("reopened GUI shows the job as running or finished", /running|queued|succeeded/.test(text), "");
  await row.getByRole("button", { name: "Log" }).click();
  const shown = await until(async () => (await page.getByTestId("log").innerText()).trim(), "log of the reopened job");
  check("reopened GUI shows the job's progress lines", /\d+\/\d+/.test(shown), shown.slice(-60).replace(/\s+/g, " "));
  await row.getByRole("button", { name: "Log" }).click();

  // 4. pause then resume then cancel (when the job is still running); otherwise a second job is started
  let target = jobId;
  if ((await api(`/jobs/${jobId}`)).status !== "running") {
    await page.getByRole("button", { name: "Submit" }).click();
    target = (await until(async () => (await api("/jobs")).items.find((j) => j.job_id !== jobId && j.status === "running"), "second job running")).job_id;
  }
  const targetRun = (await api(`/jobs/${target}`)).run_id;
  const targetRow = () => page.getByTestId("jobs").getByRole("row").filter({ hasText: targetRun });
  await targetRow().getByRole("button", { name: "Pause" }).click();
  await until(async () => (await api(`/jobs/${target}`)).status === "interrupted", "interrupted after pause");
  check("pause stops the running job (interrupted)", true);
  await until(async () => /interrupted/.test(await targetRow().innerText()), "GUI shows interrupted");
  await targetRow().getByRole("button", { name: "Resume" }).click();
  await until(async () => ["queued", "running"].includes((await api(`/jobs/${target}`)).status), "requeued after resume");
  check("resume continues the job", true);
  await until(async () => (await api(`/jobs/${target}`)).status === "running", "running again");
  await targetRow().getByRole("button", { name: "Cancel" }).click();
  await until(async () => (await api(`/jobs/${target}`)).status === "cancelled", "cancelled");
  check("cancel ends the job (cancelled)", true);
  await until(async () => /cancelled/.test(await targetRow().innerText()), "GUI shows cancelled");

  // 5. a small job runs to the end and its log is visible
  await page.getByLabel("Parameters (JSON)").fill(JSON.stringify({ only: laws.slice(0, 2) }));
  await page.getByRole("button", { name: "Submit" }).click();
  const small = await until(async () => (await api("/jobs")).items.find((j) => j.status === "succeeded" && j.job_id !== target && j.job_id !== jobId), "small job succeeded");
  await until(async () => (await rowOf(page, "succeeded").count()) > 0, "GUI shows succeeded");
  await rowOf(page, "succeeded").first().getByRole("button", { name: "Log" }).click();
  const log = await until(async () => (await page.getByTestId("log").innerText()).trim(), "log text");
  check("log is visible in the GUI", log.length > 10, log.split("\n").slice(-1)[0]);
  void small;
} catch (e) {
  console.error(String(e?.stack ?? e));
  process.exitCode = 1;
} finally {
  await app?.close().catch(() => {});
  try {
    await fetch(`http://127.0.0.1:${await daemonPort()}/v1/shutdown`, { method: "POST", headers: { "Lawlean-Client": "real-daemon-test", "content-type": "application/json" }, body: "{}" });
  } catch {
    // no daemon to stop
  }
  console.log(JSON.stringify({ passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length }));
}
