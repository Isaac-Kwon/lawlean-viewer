// State of the desktop window: layout, panels, theme, and the daemon's jobs. Persisted in localStorage.
import type { Job, LawSummary, Progress, RunControl, RunSummary } from "../data/contract";
import { i18n } from "../lib/i18n.svelte";
import { parseRoute } from "../lib/router.svelte";
import { applyGuiTheme, GUI_THEMES, type GuiTheme } from "./theme";
import * as wb from "./workbench";

const KEY = "lawlean-gui:state";
export type SideView = "laws" | "jobs" | "review" | "stats" | "settings";
export type PanelView = "jobs" | "log" | "review";

interface Saved {
  layout?: unknown;
  side?: SideView | null;
  panel?: PanelView | null;
  theme?: GuiTheme;
  sideWidth?: number;
  panelHeight?: number;
}
function load(): Saved {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Saved;
  } catch {
    return {};
  }
}
const saved = load();

export const ui = $state({
  layout: wb.restore(saved.layout) ?? wb.emptyLayout(location.hash.startsWith("#/") && location.hash.length > 2 ? location.hash : "#/"),
  side: (saved.side === undefined ? "laws" : saved.side) as SideView | null,
  panel: (saved.panel ?? null) as PanelView | null,
  theme: (GUI_THEMES.includes(saved.theme as GuiTheme) ? saved.theme : "dark") as GuiTheme,
  sideWidth: Math.min(Math.max(saved.sideWidth ?? 280, 180), 600),
  panelHeight: Math.min(Math.max(saved.panelHeight ?? 240, 100), 600),
  palette: null as null | "commands" | "laws",
  logJob: "",
});

export function persist(): void {
  try {
    const { layout, side, panel, theme, sideWidth, panelHeight } = ui;
    localStorage.setItem(KEY, JSON.stringify({ layout, side, panel, theme, sideWidth, panelHeight }));
  } catch {
    // storage may be blocked
  }
}

export function setTheme(theme: GuiTheme): void {
  ui.theme = theme;
  applyGuiTheme(theme);
  persist();
}

export const routeOf = (hash: string) => parseRoute(hash);

/** Law titles for tab names and the law list. */
export const laws = $state({ list: [] as LawSummary[], titles: new Map<string, string>() });

// ---- jobs ----------------------------------------------------------------------------------------------------

export const jobs = $state({
  list: [] as Job[], runs: [] as RunSummary[], logs: {} as Record<string, string[]>, connected: false, error: "",
});

const LIVE = ["queued", "running", "waiting_external"];
export const activeJobs = () => jobs.list.filter((j) => LIVE.includes(j.status));
export const currentRuns = () => jobs.runs.filter((r) => r.current);

function merge(job: Job): void {
  const i = jobs.list.findIndex((j) => j.job_id === job.job_id);
  if (i >= 0) jobs.list[i] = { ...jobs.list[i], ...job };
  else jobs.list.unshift(job);
}

/** Loads the lists and follows the event stream; returns the stop function. */
export function followJobs(control: RunControl): () => void {
  const reload = async () => {
    try {
      [jobs.list, jobs.runs] = await Promise.all([control.jobs({ limit: 100 }), control.runs({ limit: 100 })]);
      jobs.connected = true;
      jobs.error = "";
    } catch (e) {
      jobs.connected = false;
      jobs.error = e instanceof Error ? e.message : String(e);
    }
  };
  void reload();
  const stop = control.subscribe((ev) => {
    if (ev.type === "job") merge(ev.job);
    else if (ev.type === "progress") {
      const job = jobs.list.find((j) => j.job_id === ev.job_id);
      if (job) job.progress = ev.progress as Progress;
    } else if (ev.type === "log") {
      const lines = (jobs.logs[ev.job_id] ??= []);
      lines.push(ev.line);
      if (lines.length > 2000) lines.splice(0, lines.length - 2000);
    } else if (ev.type === "run" || ev.type === "current" || ev.type === "reset") void reload();
  });
  return () => stop();
}

/** Text of a job's log: live lines, else the run's stage.log. */
export async function storedLog(control: RunControl, job: Job): Promise<string> {
  try {
    return (await control.runFile(job.run_id, "logs/stage.log")).text;
  } catch {
    return "";
  }
}

export const lang = () => i18n.lang;
