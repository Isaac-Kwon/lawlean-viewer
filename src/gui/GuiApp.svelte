<script lang="ts">
  import { onMount, untrack } from "svelte";
  import "./gui.css";
  import "./ko";
  import { DataSourceError, type DataSource, type DatasetInfo } from "../data/contract";
  import type { Source } from "../data/source";
  import { i18n, setLang, t } from "../lib/i18n.svelte";
  import { parseRoute, router } from "../lib/router.svelte";
  import BottomPanel from "./BottomPanel.svelte";
  import { matches, type Command } from "./commands";
  import EditorGroup from "./EditorGroup.svelte";
  import Icon from "./Icon.svelte";
  import MenuBar from "./MenuBar.svelte";
  import Palette from "./Palette.svelte";
  import SideBar from "./SideBar.svelte";
  import StatusBar from "./StatusBar.svelte";
  import { activeJobs, followJobs, jobs, laws, persist, setTheme, ui, type SideView } from "./store.svelte";
  import { GUI_THEMES, applyGuiTheme } from "./theme";
  import { tabTitle } from "./titles";
  import * as wb from "./workbench";

  let { source }: { source: Source & Extract<DataSource, { canRun: true }> } = $props();
  // svelte-ignore state_referenced_locally
  const control = source.run;
  const mac = /Mac/i.test(navigator.platform);
  const port = window.lawleanDaemon?.port ?? 0;

  // ---- data ---------------------------------------------------------------------------------------------
  let hasData: boolean | null = $state(null);
  let pins: DatasetInfo["corpus_pins"] = $state([]);
  let health: { version?: string; workspace?: string; commit?: string; port: number } | null = $state(null);
  async function checkData(): Promise<void> {
    try {
      pins = (await source.info()).corpus_pins;
      hasData = true;
      if (!laws.list.length) {
        laws.list = (await source.listLaws()).items;
        laws.titles = new Map(laws.list.map((l) => [l.law_uid, l.title]));
      }
    } catch (e) {
      hasData = !(e instanceof DataSourceError && e.code === "not_found");
    }
  }
  async function readHealth(): Promise<void> {
    try {
      const h = await (await fetch(`http://127.0.0.1:${port}/v1/health`)).json();
      health = { port, version: h.version, workspace: h.workspace, commit: h.commit };
    } catch {
      health = null;
    }
  }
  onMount(() => {
    applyGuiTheme(ui.theme);
    const start = location.hash;
    if (start.startsWith("#/") && start.length > 2) ui.layout = wb.open(ui.layout, start);
    void checkData();
    void readHealth();
    const stop = followJobs(control);
    const timer = setInterval(() => {
      void readHealth();
      if (hasData !== true) void checkData();
    }, 15000);
    return () => (stop(), clearInterval(timer));
  });
  // A link from outside the workbench (the shell, a pasted address) changes the hash: show it in the focused tab.
  function onhash() {
    if (location.hash.startsWith("#/") && location.hash !== wb.activeTab(ui.layout)?.route) {
      ui.layout = wb.open(ui.layout, location.hash, { reuse: true });
    }
  }
  // Adopting a run can make data appear.
  $effect(() => {
    void jobs.runs.length;
    if (untrack(() => hasData) !== true) void checkData();
  });

  // ---- layout -------------------------------------------------------------------------------------------
  const active = $derived(wb.activeTab(ui.layout));
  $effect(() => {
    void [JSON.stringify(ui.layout), ui.side, ui.panel, ui.theme, ui.sideWidth, ui.panelHeight];
    persist();
  });
  $effect(() => {
    router.route = parseRoute(active?.route ?? "#/");
    document.title = `${active ? tabTitle(active.route, laws.titles, t) + " - " : ""}Lawlean`;
  });

  const openRoute = (route: string, side = false, hint?: string) => {
    ui.layout = side ? wb.openToSide(ui.layout, route, hint) : wb.open(ui.layout, route, { hint });
  };
  const showSide = (view: SideView) => (ui.side = ui.side === view ? null : view);
  const showPanel = (view: "jobs" | "log" | "review") => (ui.panel = ui.panel === view ? null : view);
  function focusSearch() {
    ui.side = "laws";
    setTimeout(() => document.querySelector<HTMLInputElement>("[data-gui=law-filter]")?.focus(), 0);
  }

  /** Links inside a pane navigate that tab; with Ctrl they open beside it. Elsewhere they open a tab. */
  function onlink(e: MouseEvent, group: number | null) {
    const a = (e.target as Element).closest?.("a[href^='#/']");
    if (!a || e.button !== 0) return;
    e.preventDefault();
    const route = a.getAttribute("href")!;
    if (e.ctrlKey || e.metaKey) {
      ui.layout = wb.openToSide({ ...ui.layout, focus: group ?? ui.layout.focus }, route);
    } else if (group === null) {
      ui.layout = wb.open(ui.layout, route);
    } else {
      ui.layout = wb.open({ ...ui.layout, focus: group }, route, { reuse: true });
    }
  }

  // ---- commands -----------------------------------------------------------------------------------------
  const newest = (...status: string[]) => jobs.list.find((j) => status.includes(j.status));
  const external = (url: string) => window.open(url, "_blank", "noopener");
  const commands: Command[] = [
    { id: "file.goto", title: "Go to Law or Article…", menu: "File", keys: "Mod+P", run: () => (ui.palette = "laws") },
    { id: "file.newJob", title: "New Job…", menu: "File", keys: "Mod+Shift+N", run: () => openRoute("#/jobs") },
    { id: "file.close", title: "Close Tab", menu: "File", keys: "Mod+W", run: () => active && (ui.layout = wb.close(ui.layout, ui.layout.focus, active.id)) },
    { id: "view.palette", title: "Command Palette…", menu: "View", keys: "Mod+Shift+P", run: () => (ui.palette = "commands") },
    { id: "view.side", title: "Toggle Side Bar", menu: "View", keys: "Mod+B", run: () => (ui.side = ui.side ? null : "laws") },
    { id: "view.panel", title: "Toggle Panel", menu: "View", keys: "Mod+J", run: () => (ui.panel = ui.panel ? null : "jobs") },
    { id: "view.split", title: "Split Editor", menu: "View", keys: "Mod+\\", enabled: () => !!active, run: () => active && (ui.layout = wb.openToSide(ui.layout, active.route, active.hint)) },
    { id: "view.unsplit", title: "Join Editors", menu: "View", enabled: () => ui.layout.groups.length > 1, run: () => (ui.layout = wb.unsplit(ui.layout)) },
    { id: "view.laws", title: "Show Laws", menu: "View", keys: "Mod+Shift+E", run: () => (ui.side = "laws") },
    { id: "view.jobs", title: "Show Runs and Jobs", menu: "View", keys: "Mod+Shift+D", run: () => (ui.side = "jobs") },
    { id: "view.review", title: "Show Review Candidates", menu: "View", keys: "Mod+Shift+V", run: () => (ui.side = "review") },
    { id: "view.stats", title: "Show Statistics", menu: "View", keys: "Mod+Shift+Y", run: () => (ui.side = "stats") },
    { id: "view.settings", title: "Show Settings", menu: "View", keys: "Mod+,", run: () => (ui.side = "settings") },
    ...GUI_THEMES.map((name): Command => ({ id: `theme.${name}`, title: `Theme: ${name === "hc" ? "High contrast" : name === "dark" ? "Dark" : "Light"}`, menu: "View", run: () => setTheme(name) })),
    { id: "lang.en", title: "Language: English", menu: "", run: () => setLang("en") },
    { id: "lang.ko", title: "Language: Korean", menu: "", run: () => setLang("ko") },
    { id: "go.next", title: "Next Tab", menu: "Go", keys: "Ctrl+Tab", run: () => (ui.layout = wb.cycle(ui.layout, 1)) },
    { id: "go.prev", title: "Previous Tab", menu: "Go", keys: "Ctrl+Shift+Tab", run: () => (ui.layout = wb.cycle(ui.layout, -1)) },
    { id: "go.left", title: "Focus Left Editor", menu: "Go", keys: "Mod+1", run: () => (ui.layout = wb.focusGroup(ui.layout, 0)) },
    { id: "go.right", title: "Focus Right Editor", menu: "Go", keys: "Mod+2", enabled: () => ui.layout.groups.length > 1, run: () => (ui.layout = wb.focusGroup(ui.layout, 1)) },
    { id: "go.back", title: "Back", menu: "Go", keys: "Alt+ArrowLeft", run: () => (ui.layout = wb.go(ui.layout, -1)) },
    { id: "go.forward", title: "Forward", menu: "Go", keys: "Alt+ArrowRight", run: () => (ui.layout = wb.go(ui.layout, 1)) },
    { id: "go.search", title: "Filter Laws", menu: "Go", keys: "Mod+Shift+F", run: focusSearch },
    { id: "go.lean", title: "Open Lean Beside", menu: "Go", keys: "Mod+Alt+L", enabled: () => active ? parseRoute(active.route).view === "unit" : false, run: () => active && openRoute(active.route, true, "lean") },
    { id: "run.cancel", title: "Cancel Latest Job", menu: "Run", keys: "Mod+Alt+K", enabled: () => !!newest("queued", "running", "waiting_external"), run: () => void control.cancel(newest("queued", "running", "waiting_external")!.job_id) },
    { id: "run.pause", title: "Pause Running Job", menu: "Run", keys: "Mod+Alt+P", enabled: () => !!newest("running"), run: () => void control.pause(newest("running")!.job_id) },
    { id: "run.resume", title: "Resume Job", menu: "Run", keys: "Mod+Alt+R", enabled: () => !!newest("interrupted", "failed", "waiting_external"), run: () => void control.resume(newest("interrupted", "failed", "waiting_external")!.job_id) },
    { id: "run.log", title: "Show Job Log", menu: "Run", keys: "Mod+Alt+G", run: () => { if (jobs.list[0] && !ui.logJob) ui.logJob = jobs.list[0].job_id; ui.panel = "log"; } },
    { id: "run.panel", title: "Show Jobs Panel", menu: "Run", run: () => showPanel("jobs") },
    { id: "run.review", title: "Show Review Candidates Panel", menu: "Run", run: () => showPanel("review") },
    { id: "help.site", title: "Project Site", menu: "Help", run: () => external("https://isaack.dev/lawlean-website/") },
    { id: "help.source", title: "Source Code on GitHub", menu: "Help", run: () => external("https://github.com/Isaac-Kwon/lawlean") },
  ];
  function onkeydown(e: KeyboardEvent) {
    if (ui.palette) return;
    for (const c of commands) {
      if (c.keys && matches(e, c.keys, mac) && (!c.enabled || c.enabled())) {
        e.preventDefault();
        c.run();
        return;
      }
    }
  }

  // ---- resizing -----------------------------------------------------------------------------------------
  let dragging: "side" | "panel" | null = $state(null);
  function drag(kind: "side" | "panel") {
    return (e: PointerEvent) => {
      dragging = kind;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
  }
  function move(e: PointerEvent) {
    if (dragging === "side") ui.sideWidth = Math.min(Math.max(e.clientX - 44, 180), 600);
    else if (dragging === "panel") ui.panelHeight = Math.min(Math.max(window.innerHeight - e.clientY - 22, 100), window.innerHeight - 200);
  }
  const ACTIVITY: [SideView, string, string][] = [
    ["laws", "laws", "Laws"], ["jobs", "jobs", "Runs and jobs"], ["review", "review", "Review candidates"], ["stats", "stats", "Statistics and analysis"],
  ];
  const onlog = (jobId: string) => {
    ui.logJob = jobId;
    ui.panel = "log";
  };
</script>

<svelte:window {onkeydown} onhashchange={onhash} onpointermove={move} onpointerup={() => (dragging = null)} />

<div class="shell" data-testid="workbench">
  <header class="titlebar">
    <MenuBar {commands} {mac} />
    <span class="title">{active ? tabTitle(active.route, laws.titles, t) : ""}</span>
    <div class="menubar">
      <button class="plain" aria-label={t("Toggle Side Bar")} aria-pressed={!!ui.side} onclick={() => (ui.side = ui.side ? null : "laws")}><Icon name="side" /></button>
      <button class="plain" aria-label={t("Toggle Panel")} aria-pressed={!!ui.panel} onclick={() => (ui.panel = ui.panel ? null : "jobs")}><Icon name="panel" /></button>
      <button class="plain" aria-label={t("Split Editor")} onclick={() => commands.find((c) => c.id === "view.split")!.run()}><Icon name="split" /></button>
    </div>
  </header>
  <div class="notice" role="note" data-testid="disclaimer">
    <b aria-hidden="true">!</b>
    <p title={t("This analysis is not complete. It contains many inaccuracies. This material does not replace legal interpretation.")}>{t("This analysis is not complete. It contains many inaccuracies. This material does not replace legal interpretation.")}</p>
  </div>
  <div class="work">
    <nav class="activity" aria-label={t("Activity bar")}>
      <div class="cluster">
        {#each ACTIVITY as [id, icon, name] (id)}
          <button type="button" aria-pressed={ui.side === id} aria-label={t(name)} title={t(name)} data-testid={`activity-${id}`} onclick={() => showSide(id)}>
            <Icon name={icon} />{#if id === "jobs" && activeJobs().length}<span class="count">{activeJobs().length}</span>{/if}
          </button>
        {/each}
      </div>
      <div class="cluster">
        <button type="button" aria-pressed={ui.side === "settings"} aria-label={t("Settings")} title={t("Settings")} data-testid="activity-settings" onclick={() => showSide("settings")}><Icon name="settings" /></button>
      </div>
    </nav>
    {#if ui.side}
      <aside class="side" style:width={`${ui.sideWidth}px`} aria-label={t("Side bar")}>
        <SideBar view={ui.side} {control} onopen={openRoute} {onlog} {health} />
      </aside>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div class="grip v" class:drag={dragging === "side"} role="separator" aria-orientation="vertical" onpointerdown={drag("side")}></div>
    {/if}
    <div class="main">
      <div class="editors">
        {#each ui.layout.groups as group, i (i)}
          <EditorGroup {source} {group} index={i} focused={ui.layout.focus === i && ui.layout.groups.length > 1} {hasData} onretry={checkData}
            onactivate={(id) => (ui.layout = wb.activate(ui.layout, i, id))} onclose={(id) => (ui.layout = wb.close(ui.layout, i, id))}
            {onlink} />
        {/each}
      </div>
      {#if ui.panel}
        <div class="grip h" class:drag={dragging === "panel"} role="separator" aria-orientation="horizontal" onpointerdown={drag("panel")}></div>
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
        <section class="panel" style:height={`${ui.panelHeight}px`} aria-label={t("Panel")} onclick={(e) => onlink(e, null)}>
          <BottomPanel {control} onclose={() => (ui.panel = null)} />
        </section>
      {/if}
    </div>
  </div>
  <StatusBar {port} {pins} onjobs={() => showPanel("jobs")} onsettings={() => (ui.side = "settings")} />
</div>

{#if ui.palette}
  <Palette mode={ui.palette} {commands} laws={laws.list} {mac} onclose={() => (ui.palette = null)} onopen={openRoute} />
{/if}
