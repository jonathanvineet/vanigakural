import { expect, it } from "vitest";
import { isTheme, THEME_BOOT_SCRIPT, THEME_STORAGE_KEY } from "./theme";

function boot(saved: string | null, storageThrows = false) {
  const documentElement = { dataset: {} as Record<string, string> };
  const localStorage = { getItem: (key: string) => { if (storageThrows) throw new Error("blocked"); return key === THEME_STORAGE_KEY ? saved : null; } };
  new Function("document", "localStorage", THEME_BOOT_SCRIPT)({ documentElement }, localStorage);
  return documentElement.dataset.theme;
}

it("applies a saved theme before paint", () => {
  expect(boot("night")).toBe("night");
  expect(boot("dark")).toBe("dark");
  expect(boot("light")).toBe("light");
});

it("falls back to the device setting for missing, unknown or blocked storage", () => {
  expect(boot(null)).toBe("system");
  expect(boot("purple")).toBe("system");
  expect(boot("dark", true)).toBe("system");
});

it("only accepts the four themes", () => {
  expect(["system", "light", "dark", "night"].every(isTheme)).toBe(true);
  expect(isTheme("sepia")).toBe(false);
});
