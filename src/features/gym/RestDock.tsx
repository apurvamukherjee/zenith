import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TbPlayerPauseFilled, TbPlayerPlayFilled, TbPlayerTrackNextFilled } from "react-icons/tb";
import { addRest, pauseRest, resumeRest, skipRest, useRestTimer } from "../../lib/restTimerStore";
import { fmtMinSec } from "../../lib/date.utils";
import { fmtLoad } from "../../lib/workout.utils";
import { updateSet, type LoadedWorkout } from "./session";
import { EffortPick } from "./EffortPick";

const LIGHTS = 16;

// Shift lights: they fill as the rest runs out and go red for the last stretch,
// so you know when to get back under the bar without reading a number.
export function ShiftLights({ done }: { done: number }) {
  const lit = Math.round(done * LIGHTS);
  return (
    <div className="sl" aria-hidden>
      {Array.from({ length: LIGHTS }, (_, i) => <i key={i} data-zone={i < 8 ? "a" : i < 12 ? "b" : "c"} className={i < lit ? "is-on" : ""} />)}
    </div>
  );
}

/** The set you just finished, so its effort can be rated while you rest. */
export function lastLogged(w: LoadedWorkout | null | undefined) {
  return w?.sets.reduce<LoadedWorkout["sets"][number] | undefined>((b, s) => (!b || s.createdAt > b.createdAt ? s : b), undefined);
}

export function nextUp(w: LoadedWorkout | null | undefined): string | undefined {
  if (!w?.next) return undefined;
  const { slot, setIndex } = w.next;
  return lastLogged(w)?.exerciseId === slot.ex.id ? `Set ${setIndex} next` : `Next: ${slot.ex.name}`;
}

// Rest countdown pinned above the bottom nav on /workout. Off /workout,
// AppShell's GlobalRestChip takes over.
export function RestDock({ w }: { w: LoadedWorkout | null }) {
  const rest = useRestTimer();
  const last = lastLogged(w);
  const slot = w && last ? [...w.slots.values()].find((s) => s.ex.id === last.exerciseId) : undefined;
  const urgent = !rest.paused && rest.remaining <= 5;

  // Room for the page's last row above the dock.
  useEffect(() => {
    if (!rest.active) return;
    document.documentElement.style.setProperty("--float-pad", "150px");
    return () => { document.documentElement.style.removeProperty("--float-pad"); };
  }, [rest.active]);

  return (
    <AnimatePresence>
      {rest.active && (
        <motion.div className={`rd${urgent ? " is-urgent" : ""}`} role="timer" aria-live="off"
          initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}>
          <ShiftLights done={rest.totalSec > 0 ? 1 - rest.remaining / rest.totalSec : 0} />
          <div className="rd-row">
            <div className="rd-time" aria-label={`Rest, ${fmtMinSec(rest.remaining)} left`}>{fmtMinSec(rest.remaining)}</div>
            <div className="rd-info">
              <span className="rd-next">{rest.paused ? "Paused" : nextUp(w) ?? "Rest"}</span>
            </div>
            <div className="rd-ctrls">
              <button type="button" onClick={() => addRest(-15)} aria-label="15 seconds less">−15</button>
              <button type="button" onClick={() => addRest(15)} aria-label="15 seconds more">+15</button>
              <button type="button" onClick={rest.paused ? resumeRest : pauseRest} aria-label={rest.paused ? "Resume rest" : "Pause rest"}>
                {rest.paused ? <TbPlayerPlayFilled size={16} /> : <TbPlayerPauseFilled size={16} />}
              </button>
              <button type="button" className="rd-skip" onClick={skipRest} aria-label="Skip rest"><TbPlayerTrackNextFilled size={16} /></button>
            </div>
          </div>
          {last && slot && (
            <div className="rd-effort">
              <span>{fmtLoad(last.weightKg, slot.bodyweight)}×{last.reps} was</span>
              <EffortPick value={last.effort} onPick={(effort) => void updateSet(last.id!, { effort })} />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
