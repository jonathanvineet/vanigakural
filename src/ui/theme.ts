// Colour themes. The choice lives on <html data-theme> and in localStorage.
// "system" follows the device's light/dark setting; "night" is a dim, warm theme with no blue light for night shifts.

export const THEMES = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "night", label: "Night" },
] as const;

export type Theme = (typeof THEMES)[number]["id"];
export const THEME_STORAGE_KEY = "supplyguard.theme";

export const isTheme = (value: unknown): value is Theme => THEMES.some((t) => t.id === value);

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try { window.localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* storage is optional */ }
}

/** Runs in <head> before first paint so a saved theme never flashes the wrong colours. */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});`
  + `document.documentElement.dataset.theme=(t==="light"||t==="dark"||t==="night")?t:"system";}`
  + `catch(e){document.documentElement.dataset.theme="system";}})();`;
