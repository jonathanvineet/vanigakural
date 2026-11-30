"use client";
// A React Bits–style dock (magnifying items with labels), built without extra dependencies.
// Items are links, buttons, or buttons that open a small menu (language, role, theme).
// Magnification only runs for a mouse; touch, keyboard and reduced motion get a still dock.
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface DockOption { id: string; label: string; lang?: string }
export interface DockItem {
  id: string;
  label: string;
  icon: ReactNode;
  href?: string;
  external?: boolean;
  menu?: { options: DockOption[]; selected: string; onSelect: (id: string) => void; disabled?: boolean };
  separatorBefore?: boolean;
  /** Left out on phones to keep the dock to the essentials. */
  phoneHidden?: boolean;
}

const BASE = 44;
const MAGNIFIED = 64;
const DISTANCE = 150;

export function Dock({ items, label }: { items: DockItem[]; label: string }) {
  const [pointerX, setPointerX] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [magnify, setMagnify] = useState(false);
  const centres = useRef(new Map<string, HTMLElement>());
  const dockRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const update = () => setMagnify(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !dockRef.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  function size(id: string) {
    const el = centres.current.get(id);
    if (!magnify || pointerX === null || !el) return BASE;
    const rect = el.getBoundingClientRect();
    const distance = Math.abs(pointerX - (rect.left + rect.width / 2));
    if (distance >= DISTANCE) return BASE;
    // Same curve as React Bits: full size at the pointer, back to base at DISTANCE.
    const t = 1 - distance / DISTANCE;
    return BASE + (MAGNIFIED - BASE) * (1 - Math.cos(t * Math.PI)) / 2;
  }

  return (
    <nav ref={dockRef} className="sg-dock" aria-label={label}
      onMouseMove={(e) => setPointerX(e.clientX)} onMouseLeave={() => setPointerX(null)}>
      {items.map((item) => {
        const s = size(item.id);
        const register = (el: HTMLElement | null) => { if (el) centres.current.set(item.id, el); };
        const style = { width: s, height: s };
        const body = <><span className="sg-dock-icon" aria-hidden="true">{item.icon}</span><span className="sg-dock-label">{item.label}</span></>;
        return (
          <div key={item.id} className={`sg-dock-slot${item.separatorBefore ? " sg-dock-sep" : ""}${item.phoneHidden ? " sg-dock-phone-hidden" : ""}`}>
            {item.href ? (
              item.external
                ? <Link ref={register} href={item.href} className="sg-dock-item" style={style} aria-label={item.label}>{body}</Link>
                : <a ref={register} href={item.href} className="sg-dock-item" style={style} aria-label={item.label}>{body}</a>
            ) : (
              <button ref={register} type="button" className="sg-dock-item" style={style} aria-label={item.label}
                aria-haspopup={item.menu ? "true" : undefined} aria-expanded={item.menu ? open === item.id : undefined}
                disabled={item.menu?.disabled} onClick={() => setOpen(open === item.id ? null : item.id)}>{body}</button>
            )}
            {item.menu && open === item.id && (
              <div className="sg-dock-menu" role="group" aria-label={item.label}>
                <p>{item.label}</p>
                {item.menu.options.map((option) => (
                  <button key={option.id} type="button" lang={option.lang} aria-pressed={item.menu!.selected === option.id}
                    onClick={() => { item.menu!.onSelect(option.id); setOpen(null); }}>{option.label}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
