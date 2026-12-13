<script lang="ts">
  import type { Job, RunControl } from "../data/contract";
  import { t } from "../lib/i18n.svelte";
  import ConflictList from "../views/ConflictList.svelte";
  import Icon from "./Icon.svelte";
  import { jobs, storedLog, ui, type PanelView } from "./store.svelte";

  let { control, onclose }: { control: RunControl; onclose: () => void } = $props();

  const TABS: [PanelView, string][] = [["jobs", "Jobs"], ["log", "Log"], ["review", "Review candidates"]];
  let error = $state("");
  let stored: Record<string, string> = $state({});
  const logJob = $derived(jobs.list.find((j) => j.job_id === ui.logJob) ?? jobs.list[0]);
  const lines = $derived(logJob ? (jobs.logs[logJob.job_id]?.join("\n") || stored[logJob.job_id] || "") : "");
  $effect(() => {
    const job = logJob;
    if (job && ui.panel === "log" && !jobs.logs[job.job_id]?.length) void storedLog(control, job).then((s) => (stored[job.job_id] = s));
  });
  const live = (j: Job) => ["queued", "running", "waiting_external"].includes(j.status);
  async function act(fn: () => Promise<unknown>) {
    error = "";
    try {
      await fn();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
  const pct = (j: Job) => (j.progress?.total ? Math.round((100 * j.progress.done) / j.progress.total) : null);
  function showLog(job: Job) {
    ui.logJob = job.job_id;
    ui.panel = "log";
  }
</script>

<div class="panelbar" role="tablist">
  {#each TABS as [id, name] (id)}
    <button role="tab" aria-selected={ui.panel === id} onclick={() => (ui.panel = id)}>{t(name)}</button>
  {/each}
  <span class="sp"></span>
  {#if error}<span class="error small" role="alert">{error}</span>{/if}
  <button type="button" aria-label={t("Close panel")} onclick={onclose}><Icon name="close" /></button>
</div>
<div class="panelbody" data-testid={`panel-${ui.panel}`}>
  {#if ui.panel === "jobs"}
    <table>
      <thead><tr><th>{t("Stage")}</th><th>{t("Status")}</th><th>{t("Progress")}</th><th>{t("Run")}</th><th></th></tr></thead>
      <tbody>
        {#each jobs.list.slice(0, 50) as job (job.job_id)}
          <tr>
            <td>{job.stage}</td>
            <td><span class="badge" class:warn={job.status === "failed" || job.status === "interrupted"}>{job.status}</span></td>
            <td>
              {#if job.progress}
                <progress class="progressbar" value={job.progress.total ? job.progress.done : undefined} max={job.progress.total ?? undefined}></progress>
                <span class="small muted">{job.progress.done}/{job.progress.total ?? "?"}{pct(job) !== null ? ` · ${pct(job)}%` : ""}</span>
              {/if}
            </td>
            <td><code>{job.run_id}</code></td>
            <td class="nowrap">
              {#if live(job)}<button onclick={() => act(() => control.cancel(job.job_id))}>{t("Cancel")}</button>{/if}
              {#if job.status === "running"}<button onclick={() => act(() => control.pause(job.job_id))}>{t("Pause")}</button>{/if}
              {#if ["interrupted", "waiting_external", "failed"].includes(job.status)}<button onclick={() => act(() => control.resume(job.job_id))}>{t("Resume")}</button>{/if}
              <button onclick={() => showLog(job)}>{t("Log")}</button>
            </td>
          </tr>
        {:else}
          <tr><td colspan="5" class="muted">{t("None")}</td></tr>
        {/each}
      </tbody>
    </table>
  {:else if ui.panel === "log"}
    <pre class="loglines" data-testid="panel-log-text">{logJob ? `${logJob.stage} ${logJob.run_id}\n` : ""}{lines || t("No log lines yet.")}</pre>
  {:else if ui.panel === "review"}
    <div style="padding: var(--sp-2) var(--sp-3)"><ConflictList {control} /></div>
  {/if}
</div>
