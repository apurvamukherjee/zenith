import { hapticSuccess } from "./haptics";
import { fmtLoadKg } from "./workout.utils";

// Moments worth interrupting for. The overlay lives once in AppShell, so
// whoever has the news just calls this and doesn't care which screen is up.
export interface CelebrationPayload {
  kind: "pr" | "arc";
  title: string;
  /** The number itself, set big. */
  value?: string;
  detail?: string;
}
type Listener = (p: CelebrationPayload) => void;

const listeners = new Set<Listener>();

export function celebrate(payload: CelebrationPayload): void {
  hapticSuccess();
  listeners.forEach((l) => l(payload));
}

export function celebrateRecord(name: string, set: { weightKg: number; reps: number; e1rm: number }, o: { bodyweight: boolean; timed: boolean }): void {
  celebrate({
    kind: "pr",
    title: name,
    value: `${fmtLoadKg(set.weightKg, o.bodyweight)} × ${set.reps}${o.timed ? " s" : ""}`,
    detail: set.e1rm > 0 ? `Est. max ${Math.round(set.e1rm)} kg` : undefined,
  });
}

export function subscribeCelebrate(l: Listener): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
