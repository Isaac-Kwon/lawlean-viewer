<script lang="ts">
  import type { DataSource } from "../data/contract";
  import type { Source } from "../data/source";
  import { t } from "../lib/i18n.svelte";
  import { parseRoute } from "../lib/router.svelte";
  import AnalysisView from "../views/AnalysisView.svelte";
  import ArticleView from "../views/ArticleView.svelte";
  import ConflictView from "../views/ConflictView.svelte";
  import Home from "../views/Home.svelte";
  import JobsView from "../views/JobsView.svelte";
  import LawView from "../views/LawView.svelte";
  import NoData from "../views/NoData.svelte";
  import PairView from "../views/PairView.svelte";
  import PrecedentsView from "../views/PrecedentsView.svelte";
  import SearchView from "../views/SearchView.svelte";
  import StatsView from "../views/StatsView.svelte";
  import WordsView from "../views/WordsView.svelte";

  // The run form is the Jobs view for now; the forms built from the command schema replace it here (one place).
  let { source, route, hint, hasData, onretry }: {
    source: Source & DataSource; route: string; hint?: string; hasData: boolean | null; onretry: () => void;
  } = $props();
  const r = $derived(parseRoute(route));
</script>

{#if r.view === "precedents"}
  <PrecedentsView id={r.id} />
{:else if r.view === "jobs" && source.canRun}
  <JobsView control={source.run} />
{:else if hasData === null}
  <p class="muted page" role="status">{t("Loading…")}</p>
{:else if !hasData}
  <NoData desktop={true} {onretry} />
{:else if r.view === "law"}
  <LawView {source} law={r.law} />
{:else if r.view === "unit"}
  <ArticleView {source} uid={r.uid} initialTab={hint} />
{:else if r.view === "search"}
  <SearchView {source} q={r.q} />
{:else if r.view === "conflict"}
  <ConflictView {source} id={r.id} />
{:else if r.view === "pair"}
  <PairView {source} a={r.a} b={r.b} />
{:else if r.view === "words"}
  <WordsView {source} word={r.word} />
{:else if r.view === "stats"}
  <StatsView {source} />
{:else if r.view === "analysis"}
  <AnalysisView {source} arg={r.arg} />
{:else}
  <Home {source} />
{/if}
