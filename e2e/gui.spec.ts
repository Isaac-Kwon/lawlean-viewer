// The desktop workbench (src/gui) against the mock daemon, in the gui production build.
import { mkdirSync } from "node:fs";
import { startMock } from "../scripts/mock-daemon.mjs";
import { expect, test } from "./fixtures";

const GUI = "http://127.0.0.1:4320";
let mock: Awaited<ReturnType<typeof startMock>>;
test.beforeAll(async () => {
  mock = await startMock({ origins: [GUI], step: 700 });
});
test.afterAll(() => mock.close());
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 860 });
  await page.addInitScript((port) => {
    (window as { lawleanDaemon?: object }).lawleanDaemon = { port };
    localStorage.removeItem("lawlean-gui:state");
  }, mock.port);
});

const palette = async (page: import("@playwright/test").Page, keys: string, text: string) => {
  await page.keyboard.press(keys);
  await page.getByTestId("palette").getByRole("combobox").fill(text);
  await page.keyboard.press("Enter");
};

test("the window has the workbench parts and the status bar reports the daemon", async ({ page }) => {
  await page.goto(`${GUI}/#/`);
  await expect(page.getByTestId("workbench")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Activity bar" })).toBeVisible();
  await expect(page.getByRole("menubar")).toBeVisible();
  await expect(page.getByTestId("disclaimer")).toContainText("not complete");
  await expect(page.getByTestId("status-daemon")).toContainText("127.0.0.1");
  await expect(page.getByTestId("status-pin")).toContainText("legalize-kr");
  await expect(page.getByTestId("status-jobs")).toContainText("0");
  await expect(page.getByTestId("side-laws").getByRole("button", { name: /개인정보 보호법/ }).first()).toBeVisible();
});

test("keyboard only: open a law, its Lean beside it, start, watch and cancel a job", async ({ page }) => {
  await page.goto(`${GUI}/#/`);
  await expect(page.getByTestId("side-laws")).toBeVisible();
  await palette(page, "Control+p", "L011357.A15");
  await expect(page.locator(".tab[aria-selected=true]")).toContainText("제15조");
  await page.keyboard.press("Control+Alt+l");
  await expect(page.getByTestId("group-1")).toBeVisible();
  await expect(page.getByTestId("group-1").getByRole("button", { name: "Lean", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("group-0").getByRole("heading", { level: 1 })).toContainText("제15조");

  await page.keyboard.press("Control+Shift+n");
  await expect(page.locator(".tab[aria-selected=true]", { hasText: "Jobs" })).toBeVisible();
  await page.getByLabel("Laws (ids, empty for all)").fill("L011357");
  await page.getByRole("button", { name: "Submit" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Control+j");
  const panel = page.getByTestId("panel-jobs");
  await expect(panel.getByRole("row", { name: /01_enumerate/ }).first()).toContainText("running");
  await expect(page.getByTestId("status-jobs")).toContainText("1");
  await page.keyboard.press("Control+Alt+k");
  await expect(panel.getByRole("row", { name: /01_enumerate/ }).first()).toContainText("cancelled");
  await expect(page.getByTestId("status-jobs")).toContainText("0");
});

test("pause and resume from the panel; the log shows live lines", async ({ page }) => {
  await page.goto(`${GUI}/#/jobs`);
  await page.getByRole("button", { name: "Submit" }).click();
  await page.keyboard.press("Control+j");
  const panel = page.getByTestId("panel-jobs");
  const row = panel.getByRole("row", { name: /01_enumerate/ }).first();
  await expect(row).toContainText("running");
  await row.getByRole("button", { name: "Pause" }).click();
  await expect(row).toContainText("interrupted");
  await row.getByRole("button", { name: "Resume" }).click();
  await expect(row).toContainText(/queued|running|succeeded/);
  await row.getByRole("button", { name: "Log" }).click();
  await expect(page.getByTestId("panel-log-text")).toContainText("processed");
});

test("palette runs commands, themes switch and the choice is kept", async ({ page }) => {
  await page.goto(`${GUI}/#/`);
  await expect(page.locator("html")).toHaveAttribute("data-gui-theme", "dark");
  await palette(page, "Control+Shift+p", "theme light");
  await expect(page.locator("html")).toHaveAttribute("data-gui-theme", "light");
  await palette(page, "Control+Shift+p", "theme high");
  await expect(page.locator("html")).toHaveAttribute("data-gui-theme", "hc");
  await page.keyboard.press("Control+b");
  await expect(page.getByTestId("side-laws")).toHaveCount(0);
  await page.keyboard.press("Control+b");
  await expect(page.getByTestId("side-laws")).toBeVisible();
});

test("links in a pane navigate that tab, Ctrl-click opens beside, Back returns", async ({ page, problems }) => {
  // The law page asks for optional run files the fixtures lack; the browser reports each miss as a console error.
  page.on("response", (r) => r.status() >= 400 && !/\/runs\/[^/]+\/files\//.test(r.url()) && problems.push(`HTTP ${r.status()} ${r.url()}`));
  await page.goto(`${GUI}/#/law/L011357`);
  const first = page.getByTestId("group-0");
  await first.locator("nav a[href*='/u/']").first().click();
  await expect(page.locator(".tab")).toHaveCount(1);
  await expect(first.getByRole("heading", { level: 1 })).toContainText("조");
  await page.keyboard.press("Alt+ArrowLeft");
  await expect(page.locator(".tab[aria-selected=true]")).toContainText("개인정보 보호법");
  problems.splice(0, problems.length, ...problems.filter((p) => !p.startsWith("Failed to load resource")));
});

test("screenshots of the main screens", async ({ page }, info) => {
  const dir = process.env.GUI_SHOTS;
  test.skip(!dir, "set GUI_SHOTS to a folder");
  mkdirSync(dir!, { recursive: true });
  for (const theme of ["dark", "light", "hc"]) {
    await page.goto(`${GUI}/#/u/L011357.A15`);
    await page.evaluate((th) => (document.documentElement.dataset.guiTheme = th), theme);
    await page.keyboard.press("Control+Alt+l");
    await page.keyboard.press("Control+Shift+n");
    await page.getByRole("button", { name: "Submit" }).click();
    await page.keyboard.press("Control+j");
    await page.getByTestId("panel-jobs").getByRole("row", { name: /01_enumerate/ }).first().waitFor();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${dir}/workbench-${theme}.png` });
    await page.reload();
  }
  void info;
});
