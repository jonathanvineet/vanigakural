"use client";
// The landing page's one effect: a dot-matrix voice waveform.
// Desktop with a fine pointer: dots assemble once on load, breathe, scatter from the cursor on a spring,
// and pulse while the page is being read aloud. Phones, coarse pointers and reduced motion get one still frame.
import { useEffect, useRef } from "react";

interface Dot { hx: number; hy: number; x: number; y: number; vx: number; vy: number; col: number }

const SPRING = 0.045;
const DAMPING = 0.84;
const RADIUS = 120;
const PUSH = 7;

export function ParticleWave({ speaking }: { speaking: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const speakingRef = useRef(speaking);
  useEffect(() => { speakingRef.current = speaking; }, [speaking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const host = canvas.parentElement!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse), (max-width: 640px)");
    // Colours follow the theme tokens; re-read whenever the theme or the device scheme changes.
    let ink = "#1a1a1a", accent = "#0041ca";
    const readColours = () => {
      const css = getComputedStyle(host);
      ink = css.getPropertyValue("--ink").trim() || ink;
      accent = css.getPropertyValue("--blue").trim() || accent;
    };
    readColours();

    let width = 0, height = 0, centre = 0, gap = 9, dots: Dot[] = [];
    let raf = 0, running = false, onScreen = true, speak = 0;
    const pointer = { x: -1e4, y: -1e4 };
    const started = performance.now();

    function build(scatter: boolean) {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = rect.width; height = rect.height;
      canvas!.width = Math.round(width * dpr); canvas!.height = Math.round(height * dpr);
      canvas!.style.width = `${width}px`; canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Stacked layout (phones, tablets): the box is a short strip below the text.
      const narrow = height < 400;
      gap = narrow ? 7 : 9;
      const x0 = narrow ? gap * 2 : width * 0.47;
      const x1 = width - gap * 2;
      centre = narrow ? height * 0.5 : height * 0.5;
      const maxA = Math.min(height * (narrow ? 0.42 : 0.34), 230);
      const cols = Math.floor((x1 - x0) / gap);
      dots = [];
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        // Speech-like envelope: two interfering sines, tapered at both ends.
        const taper = Math.pow(Math.sin(Math.PI * u), 0.7);
        const env = (0.16 + 0.84 * Math.abs(Math.sin(c * 0.23) * 0.55 + Math.sin(c * 0.061 + 1.3) * 0.45)) * taper;
        const a = Math.max(gap, maxA * env);
        for (let y = -a; y <= a; y += gap) {
          const hx = x0 + c * gap, hy = centre + y;
          dots.push(scatter
            ? { hx, hy, x: hx + (Math.random() - 0.5) * width * 0.6, y: hy + (Math.random() - 0.5) * height * 0.9, vx: 0, vy: 0, col: c }
            : { hx, hy, x: hx, y: hy, vx: 0, vy: 0, col: c });
        }
      }
    }

    function draw(highlight: boolean) {
      ctx!.clearRect(0, 0, width, height);
      const size = gap < 8 ? 1.6 : 1.9;
      const near: Dot[] = [];
      ctx!.fillStyle = ink;
      ctx!.globalAlpha = 0.82;
      for (const d of dots) {
        if (highlight && Math.abs(d.x - pointer.x) < RADIUS && Math.abs(d.y - pointer.y) < RADIUS
          && (d.x - pointer.x) ** 2 + (d.y - pointer.y) ** 2 < RADIUS * RADIUS) { near.push(d); continue; }
        ctx!.fillRect(d.x, d.y, size, size);
      }
      if (near.length) {
        ctx!.fillStyle = accent;
        ctx!.globalAlpha = 1;
        for (const d of near) ctx!.fillRect(d.x, d.y, size + 0.4, size + 0.4);
      }
      ctx!.globalAlpha = 1;
    }

    function frame(now: number) {
      const t = (now - started) / 1000;
      speak += ((speakingRef.current ? 1 : 0) - speak) * 0.06;
      for (const d of dots) {
        const breathe = 1 + 0.05 * Math.sin(t * 1.4 + d.col * 0.16);
        const voice = 1 + speak * 0.5 * Math.sin(t * 8.5 + d.col * 0.55) * Math.sin(t * 2.1 + d.col * 0.13);
        const tx = d.hx;
        const ty = centre + (d.hy - centre) * breathe * voice;
        let ax = (tx - d.x) * SPRING, ay = (ty - d.y) * SPRING;
        const dx = d.x - pointer.x, dy = d.y - pointer.y;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < RADIUS * RADIUS && dist2 > 0.01) {
          const dist = Math.sqrt(dist2);
          const f = (1 - dist / RADIUS) ** 2 * PUSH;
          ax += (dx / dist) * f; ay += (dy / dist) * f;
        }
        d.vx = (d.vx + ax) * DAMPING; d.vy = (d.vy + ay) * DAMPING;
        d.x += d.vx; d.y += d.vy;
      }
      draw(true);
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (running || still.matches || !onScreen || document.hidden) return;
      running = true; raf = requestAnimationFrame(frame);
    }
    function stopLoop() { running = false; cancelAnimationFrame(raf); }

    function setup(first: boolean) {
      stopLoop();
      build(first && !still.matches);
      draw(false);
      start();
    }

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    };
    const onLeave = () => { pointer.x = -1e4; pointer.y = -1e4; };
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => setup(false), 150); };
    const onVisibility = () => (document.hidden ? stopLoop() : start());
    const onMode = () => setup(false);
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const onTheme = () => { readColours(); if (!running) draw(false); };
    const themeObserver = new MutationObserver(onTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    scheme.addEventListener("change", onTheme);
    const io = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) start(); else stopLoop(); });

    setup(true);
    io.observe(host);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    still.addEventListener("change", onMode);
    return () => {
      stopLoop(); io.disconnect(); clearTimeout(resizeTimer);
      themeObserver.disconnect(); scheme.removeEventListener("change", onTheme);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      still.removeEventListener("change", onMode);
    };
  }, []);

  return <div className="lp-wave" aria-hidden><canvas ref={canvasRef} /></div>;
}
