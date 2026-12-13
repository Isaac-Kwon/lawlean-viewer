<script lang="ts">
  import type { DatasetInfo } from "../data/contract";
  import { t } from "../lib/i18n.svelte";
  import { activeJobs, jobs, ui } from "./store.svelte";
  import { THEME_NAMES } from "./theme";

  let { port, pins, onjobs, onsettings }: {
    port: number; pins: DatasetInfo["corpus_pins"]; onjobs: () => void; onsettings: () => void;
  } = $props();
  const running = $derived(activeJobs());
  const runOf = $derived(running[0]?.run_id ?? jobs.runs.find((r) => r.current)?.run_id ?? "");
</script>

<footer class="status" data-testid="statusbar">
  <button class:off={!jobs.connected} onclick={onsettings} title={jobs.error} data-testid="status-daemon">
    <span class="dot" aria-hidden="true"></span>
    {jobs.connected ? `${t("Daemon")} 127.0.0.1:${port}` : t("Daemon not reachable")}
  </button>
  <span data-testid="status-pin" title={pins.map((p) => `${p.name} ${p.commit}`).join("\n")}>
    {t("Corpus")}: {pins.length ? pins.map((p) => `${p.name} ${p.commit.slice(0, 7)}`).join(", ") : t("not recorded")}
  </span>
  <button onclick={onjobs} data-testid="status-jobs">{t("Jobs")}: {running.length} {t("running")}</button>
  <span data-testid="status-run" title={runOf}>{t("Run")}: {runOf || t("none")}</span>
  <span class="sp"></span>
  <button onclick={onsettings}>{t(THEME_NAMES[ui.theme])}</button>
</footer>
