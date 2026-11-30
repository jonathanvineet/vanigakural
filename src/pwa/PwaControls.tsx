"use client";

import { useEffect, useRef, useState } from "react";

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaControls({ online, updateLocked }: { online: boolean; updateLocked: boolean }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState(false);
  const [applying, setApplying] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const reloadRequested = useRef(false);
  const updateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !window.isSecureContext || !("serviceWorker" in navigator)) return;
    const serviceWorker = navigator.serviceWorker;
    const display = window.matchMedia("(display-mode: standalone)");
    const installedMode = () => display.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const iosMode = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    let mounted = true;
    let hadController = Boolean(serviceWorker.controller);
    let lastUpdateCheck = 0;
    let unsubscribeWorker: (() => void) | undefined;

    const installable = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); };
    const appInstalled = () => { setInstalled(true); setPrompt(null); setShowHelp(false); };
    const displayChanged = () => setInstalled(installedMode());
    const onControllerChange = () => {
      if (!serviceWorker.controller) return;
      setReady(true);
      if (reloadRequested.current) {
        window.location.reload();
        return;
      }
      // A different tab may have accepted the update. Keep this tab's input in place.
      if (hadController) setPendingUpdate(true);
      hadController = true;
    };
    const watchWorker = () => {
      unsubscribeWorker?.();
      const worker = registration.current?.installing;
      if (!worker) return;
      const stateChanged = () => {
        if (worker.state === "installed" && serviceWorker.controller) setPendingUpdate(true);
        if (worker.state === "redundant" && !serviceWorker.controller) setFailed(true);
      };
      worker.addEventListener("statechange", stateChanged);
      unsubscribeWorker = () => worker.removeEventListener("statechange", stateChanged);
      stateChanged();
    };
    const checkForUpdates = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine || Date.now() - lastUpdateCheck < 60_000) return;
      lastUpdateCheck = Date.now();
      void registration.current?.update().catch(() => {});
    };

    setInstalled(installedMode());
    setIos(iosMode);
    window.addEventListener("beforeinstallprompt", installable);
    window.addEventListener("appinstalled", appInstalled);
    display.addEventListener("change", displayChanged);
    serviceWorker.addEventListener("controllerchange", onControllerChange);
    window.addEventListener("online", checkForUpdates);
    document.addEventListener("visibilitychange", checkForUpdates);
    void serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then((entry) => {
      if (!mounted) return;
      registration.current = entry;
      if (entry.active && serviceWorker.controller) setReady(true);
      if (entry.waiting) setPendingUpdate(true);
      entry.addEventListener("updatefound", watchWorker);
      watchWorker();
    }).catch(() => { if (mounted && !serviceWorker.controller) setFailed(true); });

    return () => {
      mounted = false;
      registration.current?.removeEventListener("updatefound", watchWorker);
      unsubscribeWorker?.();
      if (updateTimer.current) clearTimeout(updateTimer.current);
      window.removeEventListener("beforeinstallprompt", installable);
      window.removeEventListener("appinstalled", appInstalled);
      display.removeEventListener("change", displayChanged);
      serviceWorker.removeEventListener("controllerchange", onControllerChange);
      window.removeEventListener("online", checkForUpdates);
      document.removeEventListener("visibilitychange", checkForUpdates);
    };
  }, []);

  async function install() {
    if (!prompt) { setShowHelp((visible) => !visible); return; }
    setPrompt(null);
    try { if ((await prompt.prompt()).outcome === "accepted") setInstalled(true); }
    catch { /* The browser can still offer installation from its menu. */ }
  }

  function applyUpdate() {
    if (updateLocked || applying) return;
    const waiting = registration.current?.waiting;
    if (!waiting) { window.location.reload(); return; }
    reloadRequested.current = true;
    setApplying(true);
    waiting.postMessage("ACTIVATE_UPDATE");
    updateTimer.current = setTimeout(() => {
      reloadRequested.current = false;
      setApplying(false);
    }, 10_000);
  }

  const showInstall = !installed && Boolean(prompt || ios);
  if (online && !ready && !failed && !pendingUpdate && !showInstall) return null;
  return (
    <section className="sg-pwa" aria-label="App status">
      <div role="status">
        {!online && <p><strong>Offline.</strong> Type updates to keep working. Voice services and live ERP reads need a connection.</p>}
        {online && ready && <p>Available offline</p>}
        {online && failed && !ready && <p>Offline setup couldn’t finish. Reload while connected to try again.</p>}
        {pendingUpdate && <p><strong>Update available.</strong> {updateLocked ? "Finish your current work before updating." : "Your saved workspace data will stay."}</p>}
      </div>
      <div className="sg-actions">
        {showInstall && <button type="button" onClick={() => void install()}
          aria-expanded={!prompt && ios ? showHelp : undefined}>Install SUPPLYGUARD</button>}
        {pendingUpdate && <button type="button" disabled={updateLocked || applying} onClick={applyUpdate}>
          {applying ? "Updating…" : "Update and reload"}
        </button>}
      </div>
      {showHelp && <p>In Safari, open <strong>Share</strong>, then choose <strong>Add to Home Screen</strong>.</p>}
    </section>
  );
}
