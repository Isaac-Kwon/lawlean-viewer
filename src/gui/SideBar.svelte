<script lang="ts">
  import type { RunControl } from "../data/contract";
  import { i18n, setLang, t } from "../lib/i18n.svelte";
  import { rank } from "./commands";
  import { activeJobs, jobs, laws, setTheme, ui, type SideView } from "./store.svelte";
  import { GUI_THEMES, THEME_NAMES, type GuiTheme } from "./theme";

  let { view, control, onopen, onlog, health }: {
    view: SideView; control: RunControl;
    onopen: (route: string, side: boolean, hint?: string) => void; onlog: (jobId: string) => void;
    health: { version?: string; workspace?: string; commit?: string; port: number } | null;
  } = $props();

  const TITLES: Record<SideView, string> = {
    laws: "Laws", jobs: "Runs and jobs", review: "Review candidates", stats: "Statistics and analysis", settings: "Settings",
  };
  let filter = $state("");
  let more = $state(0);
  const matches = $derived(rank(laws.list, filter, (l) => l.title + " " + l.law_uid, 300 + more));
  const side = (e: MouseEvent | KeyboardEvent) => e.ctrlKey || e.metaKey;

  /** Up and Down move between the rows of a list. */
  function arrows(e: KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const rows = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("button.row")];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const next = rows[Math.max(0, Math.min(rows.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  }
  const ENTRIES: [string, string][] = [
    ["Statistics", "#/stats"], ["Analyses", "#/analysis/"], ["Run outputs", "#/analysis/run"], ["Words", "#/words"],
    ["Decisions", "#/precedents"], ["Search", "#/search/"],
  ];
</script>

<h2>{t(TITLES[view])}</h2>
<div class="body" data-testid={`side-${view}`}>
  {#if view === "laws"}
    <div class="filter">
      <input type="search" bind:value={filter} oninput={() => (more = 0)} aria-label={t("Filter laws")} placeholder={t("Filter laws")} data-gui="law-filter" />
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <ul onkeydown={arrows}>
      {#each matches as law (law.law_uid)}
        <li><button class="row" onclick={(e) => onopen(`#/law/${encodeURIComponent(law.law_uid)}`, side(e))} title={law.law_uid}>
          <span class="grow">{law.title}</span><span class="dim">{law.kind}</span></button></li>
      {:else}
        <li class="pad muted">{laws.list.length ? t("None") : t("Loading…")}</li>
      {/each}
    </ul>
    {#if matches.length >= 300 + more}<div class="pad"><button onclick={() => (more += 500)}>{t("Show more")}</button></div>{/if}
  {:else if view === "jobs"}
    <ul>
      <li><button class="row" onclick={() => onopen("#/jobs", false)}><span class="grow">{t("New job…")}</span></button></li>
    </ul>
    <div class="heading">{t("Jobs")} ({activeJobs().length} {t("active")})</div>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <ul onkeydown={arrows}>
      {#each jobs.list.slice(0, 40) as job (job.job_id)}
        <li><button class="row" aria-current={ui.logJob === job.job_id} onclick={() => onlog(job.job_id)}>
          <span class="grow">{job.stage}</span><span class="dim">{job.status}</span></button></li>
      {:else}
        <li class="pad muted">{t("None")}</li>
      {/each}
    </ul>
    <div class="heading">{t("Runs")}</div>
    <ul>
      {#each jobs.runs.slice(0, 40) as run (run.run_id)}
        <li><button class="row" onclick={() => onopen("#/analysis/run", false)} title={run.run_id}>
          <span class="grow">{run.stage}</span><span class="dim">{run.current ? t("current") : run.status}</span></button></li>
      {/each}
    </ul>
  {:else if view === "review"}
    <ul>
      <li><button class="row" onclick={() => onopen("#/analysis/conflicts", false)}><span class="grow">{t("Conflict candidates")}</span></button></li>
      <li><button class="row" onclick={() => onopen("#/analysis/", false)}><span class="grow">{t("Other analyses")}</span></button></li>
    </ul>
    <p class="pad muted small">{t("Findings are candidates for review, not errors: legal discretion and interpretation may make them valid.")}</p>
  {:else if view === "stats"}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <ul onkeydown={arrows}>
      {#each ENTRIES as [name, route] (route)}
        <li><button class="row" onclick={(e) => onopen(route, side(e))}><span class="grow">{t(name)}</span></button></li>
      {/each}
    </ul>
  {:else}
    <label>{t("Theme")}
      <select value={ui.theme} onchange={(e) => setTheme(e.currentTarget.value as GuiTheme)} data-gui="theme">
        {#each GUI_THEMES as name (name)}<option value={name}>{t(THEME_NAMES[name])}</option>{/each}
      </select>
    </label>
    <label>{t("Language")}
      <select value={i18n.lang} onchange={(e) => setLang(e.currentTarget.value as "en" | "ko")}>
        <option value="en">English</option>
        <option value="ko">한국어</option>
      </select>
    </label>
    <div class="heading">{t("Daemon")}</div>
    <div class="pad small">
      {#if health}
        <div>127.0.0.1:{health.port}</div>
        {#if health.version}<div class="muted">lawleand {health.version}{health.commit ? ` · ${health.commit.slice(0, 7)}` : ""}</div>{/if}
        {#if health.workspace}<div class="muted" style="overflow-wrap:anywhere">{health.workspace}</div>{/if}
      {:else}<span class="muted">{t("Not connected")}</span>{/if}
    </div>
  {/if}
</div>
