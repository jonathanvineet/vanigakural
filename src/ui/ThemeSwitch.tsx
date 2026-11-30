"use client";
import { useEffect, useState } from "react";
import { applyTheme, isTheme, THEMES, type Theme } from "./theme";

/** Compact theme picker: System, Light, Dark, Night. */
export function ThemeSwitch({ className = "sg-theme", label = "Theme", names }: {
  className?: string; label?: string; names?: Partial<Record<Theme, string>>;
}) {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (isTheme(current)) setTheme(current);
  }, []);
  return (
    <label className={className}>
      <span>{label}</span>
      <select value={theme} onChange={(event) => {
        const next = event.target.value;
        if (!isTheme(next)) return;
        setTheme(next);
        applyTheme(next);
      }}>
        {THEMES.map((t) => <option key={t.id} value={t.id}>{names?.[t.id] ?? t.label}</option>)}
      </select>
    </label>
  );
}
