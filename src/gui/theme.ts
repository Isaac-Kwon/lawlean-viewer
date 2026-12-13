export type GuiTheme = "dark" | "light" | "hc";
export const GUI_THEMES: GuiTheme[] = ["dark", "light", "hc"];
export const THEME_NAMES: Record<GuiTheme, string> = { dark: "Dark", light: "Light", hc: "High contrast" };

export function applyGuiTheme(theme: GuiTheme): void {
  document.documentElement.dataset.shell = "gui";
  document.documentElement.dataset.guiTheme = theme;
}
