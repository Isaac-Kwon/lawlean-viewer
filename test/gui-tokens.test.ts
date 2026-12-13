import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUI_THEMES } from "../src/gui/theme";

const css = readFileSync(new URL("../src/gui/styles/tokens.css", import.meta.url), "utf8");
function block(theme: string): Record<string, string> {
  const selector = `:root[data-shell="gui"][data-gui-theme="${theme}"] {`;
  const start = css.indexOf(selector);
  expect(start, theme).toBeGreaterThan(-1);
  const body = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]));
}
const luminance = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const themes = Object.fromEntries(GUI_THEMES.map((n) => [n, block(n)]));

describe("desktop tokens", () => {
  it("gives every theme the same names", () => {
    const names = Object.keys(themes.dark!).sort();
    for (const [name, t] of Object.entries(themes)) expect(Object.keys(t).sort(), name).toEqual(names);
  });
  it("keeps text readable in every theme (4.5:1)", () => {
    for (const [name, t] of Object.entries(themes)) {
      const pairs: [string, string][] = [];
      for (const f of ["text", "muted", "accent", "deleg", "warn", "danger", "syn-kw", "syn-comment", "syn-str", "syn-num"])
        for (const b of ["bg", "surface", "g-hover", "g-tab-off"]) pairs.push([f, b]);
      for (const f of ["text", "accent"]) for (const b of ["mark", "slot"]) pairs.push([f, b]);
      pairs.push(["accent-on", "accent"], ["bar-text", "bar"], ["g-activity-on", "g-activity"], ["g-activity-off", "g-activity"],
        ["g-select-text", "g-select"], ["g-status-text", "g-status"], ["g-status-text", "g-status-warn"], ["muted", "g-tab-off"]);
      for (const [f, b] of pairs) expect(contrast(t[f]!, t[b]!), `${name}: ${f} on ${b}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("draws borders in high contrast", () => {
    const hc = themes.hc!;
    expect(contrast(hc.border!, hc.bg!)).toBeGreaterThanOrEqual(7);
  });
});
