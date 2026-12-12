import { startMock } from "../scripts/mock-daemon.mjs";
import { expect, test } from "./fixtures";

const GUI = "http://127.0.0.1:4320";
let mock: Awaited<ReturnType<typeof startMock>>;

test.beforeAll(async () => {
  mock = await startMock({ origins: [GUI], step: 50 });
});
test.afterAll(() => mock.close());

test.beforeEach(async ({ page }) => {
  await page.addInitScript((port) => ((window as { lawleanDaemon?: object }).lawleanDaemon = { port }), mock.port);
});

test("run controls are absent on the web build", async ({ page }) => {
  await page.addInitScript(() => delete (window as { lawleanDaemon?: object }).lawleanDaemon);
  await page.goto("./");
  await expect(page.getByRole("link", { name: "Jobs" })).toHaveCount(0);
});

test("submit a job, watch it finish, confirm a model job, adopt the run", async ({ page }) => {
  await page.goto(`${GUI}/#/jobs`);
  await page.getByLabel("Stage").selectOption("01_enumerate");
  await page.getByLabel("Laws (ids, empty for all)").fill("L011357");
  await page.getByRole("button", { name: "Submit" }).click();
  const jobs = page.getByTestId("jobs");
  await expect(jobs.getByRole("row", { name: /01_enumerate/ }).first()).toContainText("succeeded");
  await jobs.getByRole("button", { name: "Log" }).first().click();
  await expect(page.getByTestId("log")).toContainText("processed 3/3");

  await page.getByLabel("Stage").selectOption("13_sym_run");
  await page.getByRole("button", { name: "Submit" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("example-model");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(jobs.getByRole("row", { name: /13_sym_run/ })).toHaveCount(0);

  await page.getByTestId("runs").getByRole("button", { name: "Adopt" }).first().click();
  await expect(page.getByTestId("runs").getByText("current")).toBeVisible();
});
