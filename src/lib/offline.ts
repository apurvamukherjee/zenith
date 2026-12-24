import { useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";

// Registers the service worker that keeps the web app opening without signal,
// and hands over to a new version only when the person says so: swapping files
// under a running page is how lazy-loaded screens go missing mid-workout.

let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();
const found = (sw: ServiceWorker | null) => { waiting = sw; listeners.forEach((l) => l()); };

export async function startOffline(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  if (Capacitor.isNativePlatform()) {
    // The native app ships its own files; a cached copy would outlive the next
    // store update. Older builds registered one, so clear it out.
    for (const reg of await sw.getRegistrations()) await reg.unregister();
    return;
  }
  const reg = await sw.register("/sw.js");
  // Nothing to announce on the very first install: there's no older version running.
  if (reg.waiting && sw.controller) found(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const next = reg.installing;
    next?.addEventListener("statechange", () => { if (next.state === "installed" && sw.controller) found(next); });
  });
  // An installed app can stay open for days, and browsers only look for a new
  // version when a page loads.
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void reg.update().catch(() => { /* offline */ }); });
}

export function applyUpdate(): void {
  if (!waiting) return;
  navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
  waiting.postMessage("update");
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => waiting !== null, () => false);
}
