import { describe, expect, it } from "vitest";
import { label, matches, rank, score } from "../src/gui/commands";
import { tabTitle } from "../src/gui/titles";
import * as wb from "../src/gui/workbench";

const ev = (key: string, m: Partial<Record<"ctrlKey" | "metaKey" | "shiftKey" | "altKey", boolean>> = {}) =>
  ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...m });

describe("workbench layout", () => {
  it("opens, reuses and closes tabs", () => {
    let l = wb.emptyLayout("#/");
    l = wb.open(l, "#/law/L1");
    expect(l.groups[0]!.tabs.map((t) => t.route)).toEqual(["#/", "#/law/L1"]);
    expect(wb.activeTab(l)!.route).toBe("#/law/L1");
    l = wb.open(l, "#/");
    expect(wb.activeTab(l)!.route).toBe("#/");
    l = wb.open(l, "#/stats", { reuse: true });
    expect(l.groups[0]!.tabs.map((t) => t.route)).toEqual(["#/stats", "#/law/L1"]);
    l = wb.close(l, 0, wb.activeTab(l)!.id);
    expect(wb.activeTab(l)!.route).toBe("#/law/L1");
  });
  it("splits to the side and closes the empty group", () => {
    let l = wb.open(wb.emptyLayout("#/"), "#/law/L1");
    l = wb.openToSide(l, "#/u/L1.A1", "lean");
    expect(l.groups).toHaveLength(2);
    expect(l.focus).toBe(1);
    expect(wb.activeTab(l)).toMatchObject({ route: "#/u/L1.A1", hint: "lean" });
    l = wb.close(l, 1, wb.activeTab(l)!.id);
    expect(l.groups).toHaveLength(1);
    expect(l.focus).toBe(0);
  });
  it("walks the history of a tab", () => {
    let l = wb.emptyLayout("#/a");
    l = wb.open(l, "#/b", { reuse: true });
    l = wb.open(l, "#/c", { reuse: true });
    l = wb.go(l, -1);
    expect(wb.activeTab(l)!.route).toBe("#/b");
    l = wb.go(l, -1);
    l = wb.go(l, -1);
    expect(wb.activeTab(l)!.route).toBe("#/a");
    l = wb.go(l, 1);
    expect(wb.activeTab(l)!.route).toBe("#/b");
  });
  it("cycles tabs and joins the groups", () => {
    let l = wb.open(wb.open(wb.emptyLayout("#/"), "#/x"), "#/y");
    l = wb.cycle(l, 1);
    expect(wb.activeTab(l)!.route).toBe("#/");
    l = wb.cycle(l, -1);
    expect(wb.activeTab(l)!.route).toBe("#/y");
    l = wb.unsplit(wb.openToSide(l, "#/z"));
    expect(l.groups).toHaveLength(1);
    expect(l.groups[0]!.tabs.map((t) => t.route)).toContain("#/z");
  });
  it("restores a saved layout and refuses rubbish", () => {
    const l = wb.open(wb.emptyLayout("#/"), "#/law/L1");
    const back = wb.restore(JSON.parse(JSON.stringify(l)))!;
    expect(back.groups[0]!.tabs.map((t) => t.route)).toEqual(["#/", "#/law/L1"]);
    expect(wb.activeTab(back)!.route).toBe("#/law/L1");
    expect(wb.restore({ groups: [] })).toBeNull();
    expect(wb.restore("x")).toBeNull();
    expect(wb.restore({ groups: [{ tabs: [{ route: "javascript:1" }], active: null }], focus: 0 })).toBeNull();
  });
});

describe("commands", () => {
  it("matches key chords", () => {
    expect(matches(ev("p", { ctrlKey: true }), "Mod+P")).toBe(true);
    expect(matches(ev("P", { ctrlKey: true, shiftKey: true }), "Mod+Shift+P")).toBe(true);
    expect(matches(ev("p", { ctrlKey: true, shiftKey: true }), "Mod+P")).toBe(false);
    expect(matches(ev("p", { metaKey: true }), "Mod+P", true)).toBe(true);
    expect(matches(ev("Tab", { ctrlKey: true }), "Ctrl+Tab")).toBe(true);
    expect(matches(ev("ArrowLeft", { altKey: true }), "Alt+ArrowLeft")).toBe(true);
    expect(matches(ev("p"), "Mod+P")).toBe(false);
    expect(label("Mod+Shift+P", true)).toBe("Cmd+Shift+P");
  });
  it("ranks by subsequence, best first", () => {
    expect(score("xyz", "abc")).toBeNull();
    expect(rank(["Toggle Panel", "Command Palette", "Split Editor"], "pal", (s) => s)[0]).toBe("Command Palette");
    expect(rank(["민법", "형법", "민사소송법"], "민법", (s) => s)[0]).toBe("민법");
    expect(rank(["a", "b"], "", (s) => s)).toEqual(["a", "b"]);
  });
  it("titles tabs", () => {
    const names = new Map([["L1", "민법"]]);
    expect(tabTitle("#/law/L1", names)).toBe("민법");
    expect(tabTitle("#/u/L1.A15", names)).toBe("민법 제15조");
    expect(tabTitle("#/jobs", names)).toBe("Jobs");
    expect(tabTitle("#/search/abc", names, (s) => s.toUpperCase())).toBe("SEARCH: abc");
  });
});
