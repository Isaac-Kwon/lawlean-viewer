<script lang="ts">
  import { tick } from "svelte";
  import type { LawSummary } from "../data/contract";
  import { t } from "../lib/i18n.svelte";
  import { label, rank, type Command } from "./commands";

  let { mode, commands, laws, mac, onclose, onopen }: {
    mode: "commands" | "laws"; commands: Command[]; laws: LawSummary[]; mac: boolean;
    onclose: () => void; onopen: (route: string, side: boolean) => void;
  } = $props();

  let q = $state("");
  let at = $state(0);
  let input: HTMLInputElement;
  $effect(() => void tick().then(() => input?.focus()));

  type Item = { key: string; text: string; hint?: string; run: (side: boolean) => void };
  const items = $derived.by((): Item[] => {
    if (mode === "commands") {
      return rank(commands.filter((c) => !c.enabled || c.enabled()), q, (c) => t(c.title)).map((c) => ({
        key: c.id, text: t(c.title), hint: c.keys ? label(c.keys, mac) : "", run: () => c.run(),
      }));
    }
    const uid = q.trim();
    const direct: Item[] = /^L\d+(\.[A-Z]\d+(_\d+)?)*$/.test(uid)
      ? [{ key: "uid", text: uid, hint: t("Open ID"), run: (side) => onopen(uid.includes(".") ? `#/u/${encodeURIComponent(uid)}` : `#/law/${encodeURIComponent(uid)}`, side) }] : [];
    return [...direct, ...rank(laws, q, (l) => `${l.title} ${l.law_uid}`).map((l) => ({
      key: l.law_uid, text: l.title, hint: l.kind, run: (side: boolean) => onopen(`#/law/${encodeURIComponent(l.law_uid)}`, side),
    }))];
  });
  $effect(() => {
    void q;
    at = 0;
  });
  function key(e: KeyboardEvent) {
    if (e.key === "Escape") onclose();
    else if (e.key === "ArrowDown") (e.preventDefault(), (at = Math.min(at + 1, items.length - 1)));
    else if (e.key === "ArrowUp") (e.preventDefault(), (at = Math.max(at - 1, 0)));
    else if (e.key === "Enter") {
      e.preventDefault();
      const item = items[at];
      if (item) {
        onclose();
        item.run(e.ctrlKey || e.metaKey);
      }
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="palette" onclick={(e) => e.target === e.currentTarget && onclose()} data-testid="palette">
  <div class="box" role="dialog" aria-label={mode === "commands" ? t("Command palette") : t("Go to law")}>
    <input bind:this={input} bind:value={q} onkeydown={key} role="combobox" aria-expanded="true" aria-controls="palette-list"
      placeholder={mode === "commands" ? t("Type a command") : t("Law name or ID (Ctrl+Enter opens beside)")} />
    <ul id="palette-list" role="listbox">
      {#each items.slice(0, 60) as item, i (item.key)}
        <li role="option" aria-selected={i === at}>
          <button class="row" aria-current={i === at} tabindex="-1" onpointerenter={() => (at = i)}
            onclick={(e) => { onclose(); item.run(e.ctrlKey || e.metaKey); }}>
            <span class="grow">{item.text}</span><span class="dim">{item.hint}</span>
          </button>
        </li>
      {:else}
        <li class="hint">{t("No match")}</li>
      {/each}
    </ul>
  </div>
</div>
