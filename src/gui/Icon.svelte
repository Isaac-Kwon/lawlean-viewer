<script lang="ts">
  const PATHS: Record<string, string> = {
    laws: "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10M9 8h5",
    jobs: "M5 4v16l13-8L5 4Z",
    review: "M6 21V4M6 5h11l-2 4 2 4H6",
    stats: "M5 20V10M12 20V4M19 20v-7",
    settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
    close: "M6 6l12 12M18 6L6 18",
    split: "M4 5h16v14H4ZM12 5v14",
    panel: "M4 5h16v14H4ZM4 14h16",
    side: "M4 5h16v14H4ZM9 5v14",
    search: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13ZM15.5 15.5L20 20",
  };
  let { name }: { name: string } = $props();
</script>

<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
