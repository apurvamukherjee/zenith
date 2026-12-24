import type { Effort } from "../../db/types";
import { hapticLight } from "../../lib/haptics";

export const EFFORTS: { key: Effort; label: string; hint: string }[] = [
  { key: "easy", label: "Easy", hint: "4 or more left" },
  { key: "good", label: "Good", hint: "2 or 3 left" },
  { key: "hard", label: "Hard", hint: "1 left" },
  { key: "failed", label: "Failed", hint: "Missed the last rep" },
];

// How many reps were left. The coach reads it: a workout of easy sets earns
// more weight even before the rep range is full.
export function EffortPick({ value, onPick }: { value?: Effort; onPick: (e: Effort | undefined) => void }) {
  return (
    <div className="z-pick ef" role="group" aria-label="How hard was that set?">
      {EFFORTS.map((e) => (
        <button key={e.key} type="button" data-effort={e.key} aria-pressed={value === e.key} title={e.hint}
          onClick={() => { hapticLight(); onPick(value === e.key ? undefined : e.key); }}>{e.label}</button>
      ))}
    </div>
  );
}
