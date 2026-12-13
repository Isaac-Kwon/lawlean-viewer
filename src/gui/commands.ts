// The command registry behind the menubar, the palette and the shortcuts: each command is declared once.

export interface Command {
  id: string;
  /** English label; shown through t(). */
  title: string;
  /** Menubar group, or "" for the palette only. */
  menu?: "File" | "View" | "Go" | "Run" | "Help" | "";
  /** "Ctrl+Shift+P"; "Mod" stands for Ctrl (Cmd on macOS). */
  keys?: string;
  run: () => void;
  enabled?: () => boolean;
}

export function matches(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">, keys: string, mac = false): boolean {
  const parts = keys.split("+");
  const key = parts.pop()!;
  const want = new Set(parts);
  const mod = want.has("Mod");
  const ctrl = want.has("Ctrl") || (mod && !mac);
  const meta = want.has("Meta") || (mod && mac);
  if (e.ctrlKey !== ctrl || e.metaKey !== meta || e.shiftKey !== want.has("Shift") || e.altKey !== want.has("Alt")) return false;
  return e.key.length === 1 ? e.key.toLowerCase() === key.toLowerCase() : e.key === key;
}

export function label(keys: string, mac = false): string {
  return keys.replace(/Mod/g, mac ? "Cmd" : "Ctrl");
}

/** Subsequence match, best first: consecutive and word-start hits score higher; null when the query does not fit. */
export function score(query: string, text: string): number | null {
  const q = query.toLowerCase().replace(/\s+/g, "");
  const s = text.toLowerCase();
  if (!q) return 0;
  let at = 0;
  let total = 0;
  let run = 0;
  for (const ch of q) {
    const found = s.indexOf(ch, at);
    if (found < 0) return null;
    run = found === at && at > 0 ? run + 1 : 0;
    total += 1 + run * 2 + (found === 0 || /[\s._/-]/.test(s[found - 1] ?? "") ? 3 : 0) - Math.min(found - at, 5) * 0.1;
    at = found + 1;
  }
  return total - s.length * 0.01;
}

export function rank<T>(items: T[], query: string, text: (t: T) => string, limit = 50): T[] {
  return items
    .map((item) => ({ item, s: score(query, text(item)) }))
    .filter((x): x is { item: T; s: number } => x.s !== null)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.item);
}
