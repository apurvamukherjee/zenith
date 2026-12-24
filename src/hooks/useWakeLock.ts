import { useEffect } from "react";

// Keeps the screen on while `on`. The browser drops the lock whenever the tab
// is hidden, so it's taken again each time the app comes back to the front.
// Quietly does nothing where unsupported (older iOS Safari).
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((l) => {
        if (gone) void l.release(); else lock = l;
      }).catch(() => { /* low battery, or denied */ });
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, [on]);
}
