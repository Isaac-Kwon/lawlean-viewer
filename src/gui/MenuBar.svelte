<script lang="ts">
  import { t } from "../lib/i18n.svelte";
  import { label, type Command } from "./commands";

  let { commands, mac }: { commands: Command[]; mac: boolean } = $props();
  const MENUS = ["File", "View", "Go", "Run", "Help"] as const;
  let open: string | null = $state(null);
  let bar: HTMLElement;
  const items = (menu: string) => commands.filter((c) => c.menu === menu);
  function run(c: Command) {
    open = null;
    c.run();
  }
  function onkey(e: KeyboardEvent) {
    if (e.key === "Escape") open = null;
    if (open && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      const at = MENUS.indexOf(open as (typeof MENUS)[number]);
      open = MENUS[(at + (e.key === "ArrowRight" ? 1 : MENUS.length - 1)) % MENUS.length]!;
    }
  }
</script>

<svelte:window onpointerdown={(e) => open && !bar.contains(e.target as Node) && (open = null)} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_element_to_interactive_role -->
<nav class="menubar" role="menubar" aria-label={t("Menu")} bind:this={bar} onkeydown={onkey}>
  {#each MENUS as menu (menu)}
    <div class="menu">
      <button role="menuitem" aria-haspopup="menu" aria-expanded={open === menu}
        onclick={() => (open = open === menu ? null : menu)} onpointerenter={() => open && (open = menu)}>{t(menu)}</button>
      {#if open === menu}
        <div class="dropdown" role="menu">
          {#each items(menu) as c (c.id)}
            <button role="menuitem" disabled={c.enabled ? !c.enabled() : false} onclick={() => run(c)}>
              <span>{t(c.title)}</span>{#if c.keys}<span class="keys">{label(c.keys, mac)}</span>{/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</nav>
