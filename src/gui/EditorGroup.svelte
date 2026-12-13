<script lang="ts">
  import type { DataSource } from "../data/contract";
  import type { Source } from "../data/source";
  import { t } from "../lib/i18n.svelte";
  import Icon from "./Icon.svelte";
  import RouteView from "./RouteView.svelte";
  import { laws } from "./store.svelte";
  import { tabTitle } from "./titles";
  import type { Group } from "./workbench";

  let {
    source, group, index, focused, hasData, onactivate, onclose, onretry, onlink,
  }: {
    source: Source & DataSource; group: Group; index: number; focused: boolean; hasData: boolean | null;
    onactivate: (id: string) => void; onclose: (id: string) => void; onretry: () => void;
    onlink: (e: MouseEvent, index: number) => void;
  } = $props();

  // A tab is mounted when first shown and then kept, so a form or a scroll position survives a change of tab.
  let seen: Record<string, boolean> = $state({});
  $effect(() => {
    if (group.active) seen[group.active] = true;
  });
</script>

<div class="group" class:focus={focused} data-testid={`group-${index}`}>
  <div class="tabstrip" role="tablist" aria-label={t("Open editors")}>
    {#each group.tabs as tab (tab.id)}
      <div class="tab" role="tab" tabindex="0" aria-selected={tab.id === group.active} onclick={() => onactivate(tab.id)}
        onkeydown={(e) => (e.key === "Enter" || e.key === " ") && onactivate(tab.id)}
        onauxclick={(e) => e.button === 1 && onclose(tab.id)} title={tab.route}>
        <span class="name">{tabTitle(tab.route, laws.titles, t)}{tab.hint ? ` · ${t(tab.hint === "lean" ? "Lean" : tab.hint)}` : ""}</span>
        <button type="button" aria-label={t("Close")} tabindex="-1" onclick={(e) => { e.stopPropagation(); onclose(tab.id); }}><Icon name="close" /></button>
      </div>
    {/each}
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_interactive_supports_focus -->
  <div class="pane" role="tabpanel" onclick={(e) => onlink(e, index)} onkeydown={undefined}>
    {#each group.tabs as tab (tab.id)}
      {#if seen[tab.id] || tab.id === group.active}
        <div class="tabbody" hidden={tab.id !== group.active} data-route={tab.route}>
          <RouteView {source} route={tab.route} hint={tab.hint} {hasData} {onretry} />
        </div>
      {/if}
    {/each}
    {#if !group.tabs.length}<p class="empty">{t("Nothing open.")}</p>{/if}
  </div>
</div>

<style>
  .tabbody { min-height: 100%; height: 100%; }
  .tabbody[hidden] { display: none; }
  .tab :global(svg) { width: 14px; height: 14px; }
</style>
