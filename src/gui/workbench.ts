// Editor groups and tabs of the desktop window. Pure functions: no DOM, no framework.
// A tab holds a hash route ("#/law/L1"); the views render from it exactly as the web viewer does.

export interface Tab {
  id: string;
  route: string;
  /** Which panel of the view to show first (e.g. "lean" on an article); only a hint. */
  hint?: string;
  back?: string[];
  fwd?: string[];
}
export interface Group {
  tabs: Tab[];
  active: string | null;
}
export interface Layout {
  groups: Group[]; // one or two, left to right
  focus: number;
}

let counter = 0;
const newTab = (route: string, hint?: string): Tab => ({ id: `t${++counter}`, route, ...(hint ? { hint } : {}) });
const clone = (l: Layout): Layout => ({
  focus: l.focus, groups: l.groups.map((g) => ({ ...g, tabs: g.tabs.map((t) => ({ ...t })) })),
});

export const emptyLayout = (route = "#/"): Layout => {
  const tab = newTab(route);
  return { groups: [{ tabs: [tab], active: tab.id }], focus: 0 };
};

export const activeTab = (l: Layout, group = l.focus): Tab | undefined => {
  const g = l.groups[group];
  return g?.tabs.find((t) => t.id === g.active);
};

/** Shows a route in the focused group: the tab already showing it is chosen, else the active tab is reused when `reuse`. */
export function open(l: Layout, route: string, opts: { group?: number; reuse?: boolean; hint?: string } = {}): Layout {
  const out = clone(l);
  const gi = Math.min(opts.group ?? out.focus, out.groups.length - 1);
  const g = out.groups[gi]!;
  const same = g.tabs.find((t) => t.route === route && t.hint === opts.hint);
  const here = activeTab(out, gi);
  if (same) g.active = same.id;
  else if (opts.reuse && here) {
    if (here.route !== route) here.back = [...(here.back ?? []), here.route].slice(-50);
    here.route = route;
    here.fwd = [];
    delete here.hint;
  } else {
    const tab = newTab(route, opts.hint);
    const at = g.tabs.findIndex((t) => t.id === g.active);
    g.tabs.splice(at + 1, 0, tab);
    g.active = tab.id;
  }
  out.focus = gi;
  return out;
}

/** Opens a route in the other group, creating the second group when there is only one. */
export function openToSide(l: Layout, route: string, hint?: string): Layout {
  const out = clone(l);
  if (out.groups.length < 2) out.groups.push({ tabs: [], active: null });
  const side = out.focus === 0 ? 1 : 0;
  return open(out, route, { group: side, hint });
}

/** Back (-1) or forward (+1) in the history of the active tab. */
export function go(l: Layout, step: -1 | 1): Layout {
  const out = clone(l);
  const tab = activeTab(out);
  if (!tab) return l;
  const from = step < 0 ? (tab.back ??= []) : (tab.fwd ??= []);
  const to = step < 0 ? (tab.fwd ??= []) : (tab.back ??= []);
  const route = from.pop();
  if (!route) return l;
  to.push(tab.route);
  tab.route = route;
  delete tab.hint;
  return out;
}

export function close(l: Layout, group: number, id: string): Layout {
  const out = clone(l);
  const g = out.groups[group];
  if (!g) return l;
  const i = g.tabs.findIndex((t) => t.id === id);
  if (i < 0) return l;
  g.tabs.splice(i, 1);
  if (g.active === id) g.active = (g.tabs[i] ?? g.tabs[i - 1])?.id ?? null;
  if (!g.tabs.length && out.groups.length > 1) {
    out.groups.splice(group, 1);
    out.focus = Math.min(out.focus, out.groups.length - 1);
  }
  return out;
}

export function activate(l: Layout, group: number, id: string): Layout {
  const out = clone(l);
  const g = out.groups[group];
  if (!g?.tabs.some((t) => t.id === id)) return l;
  g.active = id;
  out.focus = group;
  return out;
}

export function cycle(l: Layout, step: 1 | -1): Layout {
  const g = l.groups[l.focus];
  if (!g || g.tabs.length < 2) return l;
  const i = g.tabs.findIndex((t) => t.id === g.active);
  return activate(l, l.focus, g.tabs[(i + step + g.tabs.length) % g.tabs.length]!.id);
}

export const focusGroup = (l: Layout, group: number): Layout =>
  group >= 0 && group < l.groups.length && l.groups[group]!.tabs.length ? { ...clone(l), focus: group } : l;

/** Merges the second group back into the first. */
export function unsplit(l: Layout): Layout {
  if (l.groups.length < 2) return l;
  const out = clone(l);
  const [a, b] = out.groups as [Group, Group];
  for (const t of b.tabs) if (!a.tabs.some((x) => x.route === t.route)) a.tabs.push(t);
  a.active ??= b.active;
  out.groups = [a];
  out.focus = 0;
  return out;
}

/** Layouts saved by an older run may hold nothing usable. */
export function restore(raw: unknown): Layout | null {
  try {
    const doc = raw as Layout;
    const groups = doc.groups.slice(0, 2).map((g) => ({
      tabs: g.tabs.filter((t) => typeof t.route === "string" && t.route.startsWith("#/")).map((t) => newTab(t.route)),
      active: null as string | null,
    }));
    doc.groups.slice(0, 2).forEach((g, i) => {
      const at = g.tabs.findIndex((t) => t.id === g.active);
      groups[i]!.active = groups[i]!.tabs[Math.max(at, 0)]?.id ?? null;
    });
    if (!groups.length || !groups[0]!.tabs.length) return null;
    const kept = groups.filter((g) => g.tabs.length);
    return { groups: kept, focus: Math.min(Math.max(doc.focus | 0, 0), kept.length - 1) };
  } catch {
    return null;
  }
}
