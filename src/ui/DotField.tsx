"use client";
// App background: a faint dot grid that parts around the pointer and springs back.
// It only animates while something is moving, then stops. Phones, touch screens, reduced motion
// and `paused` get one still frame.
import { useEffect, useRef } from "react";

interface Dot { hx: number; hy: number; x: number; y: number; vx: number; vy: number; glow: number }

const SPRING = 0.07;
const DAMPING = 0.8;
const RADIUS = 150;
const PUSH = 4.2;
const LEVELS = 6;

export function DotField({ paused = false }: { paused?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => { pausedRef.current = paused; wakeRef.current(); }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse), (max-width: 640px)");
    let width = 0, height = 0, dots: Dot[] = [], raf = 0, running = false, quietFrames = 0;
    const pointer = { x: -1e4, y: -1e4 };

    function build() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth; height = window.innerHeight;
      canvas!.width = Math.round(width * dpr); canvas!.height = Math.round(height * dpr);
      canvas!.style.width = `${width}px`; canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const gap = still.matches ? 30 : 26;
      const ox = (width % gap) / 2 + gap / 2, oy = (height % gap) / 2 + gap / 2;
      dots = [];
      for (let y = oy; y < height; y += gap) {
        for (let x = ox; x < width; x += gap) dots.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, glow: 0 });
      }
    }

    function draw() {
      ctx!.clearRect(0, 0, width, height);
      const buckets: Dot[][] = Array.from({ length: LEVELS }, () => []);
      for (const d of dots) buckets[Math.min(LEVELS - 1, Math.floor(d.glow * LEVELS))].push(d);
      buckets.forEach((group, level) => {
        if (!group.length) return;
        const g = level / (LEVELS - 1);
        // Faint warm white at rest; brightens toward a light Scaler blue near the pointer.
        const r = Math.round(237 - 94 * g), gr = Math.round(236 - 56 * g), b = Math.round(226 + 29 * g);
        ctx!.fillStyle = `rgba(${r}, ${gr}, ${b}, ${0.26 + 0.66 * g})`;
        const size = 1.8 + 1.3 * g;
        for (const d of group) ctx!.fillRect(d.x - size / 2, d.y - size / 2, size, size);
      });
    }

    function frame() {
      let energy = 0;
      for (const d of dots) {
        let ax = (d.hx - d.x) * SPRING, ay = (d.hy - d.y) * SPRING;
        const dx = d.x - pointer.x, dy = d.y - pointer.y;
        const dist2 = dx * dx + dy * dy;
        let target = 0;
        if (dist2 < RADIUS * RADIUS) {
          const dist = Math.sqrt(dist2) || 1;
          const f = 1 - dist / RADIUS;
          ax += (dx / dist) * f * f * PUSH; ay += (dy / dist) * f * f * PUSH;
          target = f;
        }
        d.vx = (d.vx + ax) * DAMPING; d.vy = (d.vy + ay) * DAMPING;
        d.x += d.vx; d.y += d.vy;
        d.glow += (target - d.glow) * 0.12;
        energy += Math.abs(d.vx) + Math.abs(d.vy) + Math.abs(target - d.glow);
      }
      draw();
      // Stop once everything has settled; the next pointer move wakes it.
      quietFrames = energy < 0.5 ? quietFrames + 1 : 0;
      if (quietFrames > 20) { running = false; return; }
      raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (running || still.matches || pausedRef.current || document.hidden) return;
      running = true; quietFrames = 0; raf = requestAnimationFrame(frame);
    }
    function settle() {
      running = false; cancelAnimationFrame(raf);
      for (const d of dots) { d.x = d.hx; d.y = d.hy; d.vx = d.vy = 0; d.glow = 0; }
      draw();
    }
    wakeRef.current = () => (pausedRef.current ? settle() : wake());

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      pointer.x = e.clientX; pointer.y = e.clientY; wake();
    };
    const onLeave = () => { pointer.x = -1e4; pointer.y = -1e4; wake(); };
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { build(); draw(); }, 150); };
    const onVisibility = () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } };
    const onMode = () => { build(); settle(); };

    build(); draw();
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    still.addEventListener("change", onMode);
    return () => {
      running = false; cancelAnimationFrame(raf); clearTimeout(resizeTimer);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      still.removeEventListener("change", onMode);
    };
  }, []);

  return <canvas ref={canvasRef} className="sg-dots" aria-hidden />;
}
