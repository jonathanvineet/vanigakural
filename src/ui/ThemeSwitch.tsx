"use client";
import { useEffect, useState } from "react";
import { applyTheme, isTheme, THEMES, type Theme } from "./theme";

/** Compact theme picker: System, Light, Dark, Night. */
export function ThemeSwitch({ className = "sg-theme" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (isTheme(current)) setTheme(current);
  }, []);
  return (
    <label className={className}>
      <span>Theme</span>
      <select value={theme} onChange={(event) => {
        const next = event.target.value;
        if (!isTheme(next)) return;
        setTheme(next);
        applyTheme(next);
      }}>
        {THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
    </label>
  );
}
