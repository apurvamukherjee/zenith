import { TbPlus, TbTrophyFilled } from "react-icons/tb";
import type { WorkoutSetDto } from "../../db/types";
import { fmtLoad } from "../../lib/workout.utils";
import { repUnit } from "../../lib/training/exercise";
import { suggestSet, type Slot } from "./todayWorkout";
import type { SetDraft } from "./useWorkoutActions";

// Every set of one exercise on a single strip: what's done, what's next, and
// what you did last time underneath each one.
export function SetLane({ slot, current, draft, onPick, onEdit, onAdd }: {
  slot: Slot;
  /** The set being logged now, if this exercise is up. */
  current: number | null;
  draft?: Pick<SetDraft, "weightKg" | "reps">;
  onPick: (setIndex: number) => void;
  onEdit: (set: WorkoutSetDto) => void;
  onAdd: () => void;
}) {
  const { plan, done, last, bodyweight, ex } = slot;
  const count = Math.max(plan.sets, ...done.map((s) => s.setIndex));
  const unit = repUnit(ex);
  const show = (s: { weightKg: number; reps: number }) => <>{fmtLoad(s.weightKg, bodyweight)}<i>×</i>{s.reps}</>;
  const say = (s: { weightKg: number; reps: number }) => `${fmtLoad(s.weightKg, bodyweight)}${bodyweight ? "" : " kg"} for ${s.reps} ${unit}`;

  return (
    <div className="ln" role="group" aria-label={`${ex.name} sets`}>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
        const logged = done.find((s) => s.setIndex === n);
        const before = last.find((s) => s.setIndex === n);
        if (logged) {
          return (
            <button key={n} type="button" className={`ln-cell is-done${logged.isPR ? " is-pr" : ""}`} onClick={() => onEdit(logged)}
              aria-label={`Set ${n} done, ${say(logged)}${logged.isPR ? ", personal record" : ""}. Edit`}>
              <span className="ln-top">{logged.isPR ? <TbTrophyFilled size={11} /> : n}{logged.effort && <em data-effort={logged.effort} />}</span>
              <span className="ln-val">{show(logged)}{logged.dropStages?.length ? <sup>↓{logged.dropStages.length}</sup> : null}</span>
              <span className="ln-last">{before ? show(before) : "\u00a0"}</span>
            </button>
          );
        }
        const now = n === current;
        const next = now && draft ? draft : suggestSet(slot, n);
        return (
          <button key={n} type="button" className={`ln-cell${now ? " is-now" : ""}`} onClick={() => onPick(n)} aria-current={now || undefined}
            aria-label={`Set ${n}${now ? ", up now" : ""}, ${say(next)}`}>
            <span className="ln-top">{n}</span>
            <span className="ln-val">{show(next)}</span>
            <span className="ln-last">{before ? show(before) : "\u00a0"}</span>
          </button>
        );
      })}
      <button type="button" className="ln-add" onClick={onAdd} aria-label={`Add a set of ${ex.name}`}><TbPlus size={16} /></button>
    </div>
  );
}
