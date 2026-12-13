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

// ---- V16: bundled fonts ------------------------------------------------------------------------------------------------
test("the bundled fonts load from the app bundle and cover Hangul and the Lean symbols", async ({ page }) => {
  const fontRequests: string[] = [];
  page.on("request", (r) => { if (/\.woff2?(\?|$)/.test(r.url())) fontRequests.push(r.url()); });
  await page.goto(`${GUI}/#/u/L011357.A15`);
  await page.evaluate(() => Promise.all([
    document.fonts.load('13px "Pretendard Variable"', "개인정보 보호법"),
    document.fonts.load('12px "D2Coding"', "∀ x, ⟨a, b⟩ ≤ ℕ"),
  ]));
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")));
  expect(loaded).toEqual(expect.arrayContaining(["Pretendard Variable", "D2Coding"]));
  const stacks = await page.evaluate(() => {
    const f = (el: Element) => getComputedStyle(el).fontFamily;
    const code = document.createElement("code"); document.body.append(code);
    const out = { body: f(document.body), code: f(code) }; code.remove(); return out;
  });
  expect(stacks.body).toMatch(/^"?Pretendard Variable"?/);
  expect(stacks.code).toMatch(/^"?D2Coding"?/);
  expect(fontRequests.length).toBeGreaterThan(0);
  expect(fontRequests.every((u) => u.startsWith(GUI + "/"))).toBe(true);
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

// ---- V15: every shared view in the workbench look, in three themes -----------------------------------------------------
type Low = { sel: string; text: string; ratio: number };
/** Contrast of every text-bearing element in the open pane against its effective background (alpha ignored). */
async function lowContrast(page: import("@playwright/test").Page): Promise<Low[]> {
  return page.evaluate(() => {
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 4).map(Number) as number[];
    const lum = (v: number[]) => v.slice(0, 3).map((x) => x / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i]!, 0);
    const bgOf = (el: Element | null): number[] => {
      for (; el; el = el.parentElement) {
        const c = rgb(getComputedStyle(el).backgroundColor);
        if (c.length >= 3 && (c[3] ?? 1) > 0.5) return c;
      }
      return [0, 0, 0];
    };
    const out: Low[] = [];
    for (const el of document.querySelectorAll(".pane *")) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || cs.opacity === "0" || (el as HTMLElement).offsetParent === null) continue;
      if ((el as HTMLButtonElement).disabled) continue;
      const [a, b] = [lum(rgb(cs.color)), lum(bgOf(el))].sort((x, y) => y - x);
      const ratio = (a! + 0.05) / (b! + 0.05);
      if (ratio < 4.5) out.push({ sel: `${el.tagName.toLowerCase()}.${(el.getAttribute("class") ?? "").split(" ")[0]}`, text: el.textContent!.trim().slice(0, 30), ratio: Math.round(ratio * 100) / 100 });
    }
    return out;
  });
}

test("every view in dark, light and high contrast: text stays readable; screenshots with GUI_SHOTS", async ({ page, problems }) => {
  test.setTimeout(240_000);
  const dir = process.env.GUI_SHOTS;
  if (dir) mkdirSync(dir, { recursive: true });
  const views: [string, string, string?][] = [
    ["home", "#/"], ["law", "#/law/L011357"], ["article", "#/u/L011357.A15"], ["search", "#/search/개인정보"],
    ["words", "#/words"], ["stats", "#/stats"], ["analysis", "#/analysis"], ["analysis-conflicts", "#/analysis/conflicts"],
    ["analysis-run", "#/analysis/run"], ["precedents", "#/precedents"], ["jobs", "#/jobs"],
  ];
  const low: string[] = [];
  const shoot = async (theme: string, name: string) => {
    await page.waitForTimeout(500);
    for (const l of await lowContrast(page)) low.push(`${theme}/${name}: ${l.sel} "${l.text}" ${l.ratio}`);
    if (dir) await page.screenshot({ path: `${dir}/view-${name}-${theme}.png` });
  };
  for (const theme of ["dark", "light", "hc"]) {
    await page.goto(`${GUI}/#/`);
    await page.evaluate((th) => (document.documentElement.dataset.guiTheme = th), theme);
    for (const [name, hash] of views) {
      await page.evaluate((h) => (location.hash = h), hash);
      await shoot(theme, name);
    }
    // Article sub-views (the tab strip beside the text) and the text marks.
    await page.evaluate(() => (location.hash = "#/u/L011357.A15"));
    await page.locator(".pane .tabs").first().waitFor();
    const tabs = page.locator(".pane .tabs > button");
    for (let i = 0; i < (await tabs.count()); i++) {
      await tabs.nth(i).click();
      await shoot(theme, `article-tab${i}-${(await tabs.nth(i).textContent())!.trim().toLowerCase().replace(/\W+/g, "-")}`);
    }
    for (const m of ["Underline", "Labels"]) {
      const b = page.locator(".pane .seg > button", { hasText: m }).first();
      if (await b.count()) { await b.click(); await shoot(theme, `article-marks-${m.toLowerCase()}`); }
    }
    for (const [name, selector] of [["conflict", "a[href*='#/conflict/']"], ["pair", "a[href*='#/pair/']"], ["precedent", "a[href*='#/precedents/']"], ["word", "a[href*='#/words/']"]] as const) {
      const start = name === "precedent" ? "#/precedents" : name === "word" ? "#/words" : "#/analysis/conflicts";
      await page.evaluate((h) => (location.hash = h), start);
      await page.waitForTimeout(500);
      const link = page.locator(`.pane ${selector}`).first();
      if (await link.count()) { await link.click(); await shoot(theme, name); }
    }
  }
  // The fixtures lack optional run files; the browser reports each miss as a console error.
  problems.splice(0, problems.length, ...problems.filter((p) => !p.startsWith("Failed to load resource")));
  expect([...new Set(low)]).toEqual([]);
});
