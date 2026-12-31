import { useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { TbArrowsRightLeft, TbCheck, TbFlameFilled, TbLock, TbPlayerPauseFilled, TbPlayerPlayFilled, TbX } from "react-icons/tb";
import { useBackClose } from "../../hooks/useBackClose";
import { useLockScroll } from "../../hooks/useLockScroll";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { addRest, pauseRest, resumeRest, skipRest, useRestTimer } from "../../lib/restTimerStore";
import { hapticLight, hapticMedium } from "../../lib/haptics";
import { fmtMinSec } from "../../lib/date.utils";
import { fmtLoadKg } from "../../lib/workout.utils";
import { repUnit } from "../../lib/training/exercise";
import { Stepper } from "../../components/ui/Stepper";
import { Tach } from "../../components/ui/Tach";
import { deleteSet, updateSet, type LoadedWorkout } from "./session";
import type { WorkoutActions } from "./useWorkoutActions";
import { suggestSet } from "./todayWorkout";
import { MIN_ASSIST, weightUnit } from "./SetSheet";
import { MoveTag, needsWeight, useSetDraft } from "./Cockpit";
import { EffortPick } from "./EffortPick";
import { lastLogged, ShiftLights } from "./RestDock";
import { SpeedLines } from "../../components/ui/Manga";
import { Character } from "../character/Character";
import { useCharacter } from "../character/useCharacter";

// Shown once, full-screen, every time focus mode is entered: a deliberate
// "sign the contract" tap before anything else is reachable. Random pick per
// entry so it doesn't go stale on repeat.
const LOCK_IN_QUOTES = [
  "Lock in now, or admit you were never serious.",
  "No turning back. Quit after this and you prove everyone right about you.",
  "This is the part where cowards find a reason to stop scrolling and back out.",
  "You don't get to half-ass this. Lock in or get out.",
  "Every excuse you're building right now — save it. Nobody's buying it.",
  "Once you lock in, the soft version of you doesn't get a vote anymore.",
  "You talk about discipline. Here's where you prove it or shut up about it.",
  "Lock in. Or close the app and admit that's who you are.",
];

// Shown only if they try to exit AFTER locking in AND after logging at
// least one set: bailing before you've even started isn't quitting, it's
// just changing your mind, and doesn't deserve the insult.
const QUIT_SHAME_QUOTES = [
  "Go ahead, quit. It's the only thing you've ever been consistent at.",
  "Yeah, tap it. Weak, pathetic, and proud of it, apparently.",
  "Quitting again? At this point it's basically your personality.",
  "Leave now and let's be honest — you were never going to finish anyway.",
  "This is why nothing ever changes for you. This exact moment, right here.",
  "Go cry to the couch. It's the only thing that'll still respect you.",
  "Tap 'exit anyway' and confirm what everyone already suspects about you.",
  "Quit. Again. Shocking absolutely no one.",
];
const pickRandom = (arr: readonly string[]) => arr[Math.floor(Math.random() * arr.length)];

function Gate({ icon, eyebrow, quote, note, action, secondary }: {
  icon?: ReactNode; eyebrow: string; quote: string; note?: string; action: ReactNode; secondary?: ReactNode;
}) {
  return (
    <div className="fm-gate">
      {icon}
      <span className="gothic-eyebrow">{eyebrow}</span>
      <p>{quote}</p>
      {note && <small>{note}</small>}
      {action}
      {secondary}
    </div>
  );
}

/** Your character, staring you down. */
function Eyes() {
  const { look } = useCharacter();
  return <div className="fm-eyes" aria-hidden><SpeedLines color="#fff" opacity={0.35} /><Character look={look} crop="eyes" mood="fired" aura={false} align="xMidYMid slice" /></div>;
}

function SetView({ w, actions }: { w: LoadedWorkout; actions: WorkoutActions & object }) {
  const { slot, setIndex, key } = w.next!;
  const [draft, setDraft] = useSetDraft(slot, setIndex);
  const weightRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const item = w.items.find((i) => i.type === "group" && i.exs[0].id === key);
  const partners = item?.type === "group" ? item.exs.filter((e) => e.id !== slot.plan.id).map((e) => w.slots.get(e.id!)!.ex.name) : [];
  const before = slot.last.find((s) => s.setIndex === setIndex);
  const missing = needsWeight(slot, draft);
  const unit = repUnit(slot.ex);

  async function press() {
    if (missing) { weightRef.current?.querySelector("input")?.focus(); return; }
    setBusy(true);
    try { await actions.log(slot, setIndex, draft); } finally { setBusy(false); }
  }

  return (
    <div className="fm-set">
      <div className="fm-title">
        {partners.length > 0 && <span className="fm-ss"><TbArrowsRightLeft size={13} /> Superset, then {partners.join(", ")}</span>}
        <h1>{slot.ex.name}</h1>
        <div className="fm-dots" role="img" aria-label={`Set ${setIndex} of ${slot.plan.sets}`}>
          {Array.from({ length: slot.plan.sets }, (_, i) => <i key={i} className={i + 1 < setIndex ? "is-done" : i + 1 === setIndex ? "is-now" : ""} />)}
          <span>Set {setIndex} of {slot.plan.sets}</span>
        </div>
        <p className="ck-why"><MoveTag slot={slot} /> {slot.target.why}</p>
      </div>
      <div className="fm-nums">
        <Stepper big label="Weight" value={draft.weightKg} step={slot.step} min={slot.bodyweight ? MIN_ASSIST : 0} inputRef={weightRef}
          unit={weightUnit(slot.bodyweight, draft.weightKg)} onChange={(weightKg) => setDraft({ ...draft, weightKg })} />
        <Stepper big label={unit === "sec" ? "Seconds" : "Reps"} value={draft.reps} step={unit === "sec" ? 5 : 1} min={1}
          unit={unit} onChange={(reps) => setDraft({ ...draft, reps: Math.max(1, Math.round(reps)) })} />
        <span className="fm-last">{before ? `Last time ${fmtLoadKg(before.weightKg, slot.bodyweight)} × ${before.reps}` : "\u00a0"}</span>
      </div>
      <button type="button" className="z-go fm-go" disabled={busy} onClick={() => void press()}>
        {missing ? "Set the weight" : <><TbCheck size={24} /> Log set</>}
      </button>
    </div>
  );
}

function RestView({ w }: { w: LoadedWorkout }) {
  const rest = useRestTimer();
  const last = lastLogged(w);
  const next = w.next;
  const s = next && suggestSet(next.slot, next.setIndex);
  return (
    <div className="fm-rest">
      <ShiftLights done={rest.totalSec > 0 ? 1 - rest.remaining / rest.totalSec : 0} />
      <button type="button" className={`fm-clock${!rest.paused && rest.remaining <= 5 ? " is-urgent" : ""}`} onClick={rest.paused ? resumeRest : pauseRest}
        aria-label={`${rest.paused ? "Resume" : "Pause"} rest, ${fmtMinSec(rest.remaining)} left`}>
        {fmtMinSec(rest.remaining)}
        <span>{rest.paused ? <><TbPlayerPlayFilled size={13} /> Paused</> : <><TbPlayerPauseFilled size={13} /> Rest</>}</span>
      </button>
      {last && <div className="fm-effort"><span>How was that set?</span><EffortPick value={last.effort} onPick={(effort) => void updateSet(last.id!, { effort })} /></div>}
      <div className="fm-restbtns">
        <button type="button" className="z-btn" onClick={() => addRest(-15)}>−15 s</button>
        <button type="button" className="z-btn" onClick={() => addRest(15)}>+15 s</button>
        <button type="button" className="z-btn z-btn--solid" onClick={skipRest}>Skip rest</button>
      </div>
      {next && s && (
        <div className="fm-next"><small>Next, set {next.setIndex} of {next.slot.plan.sets}</small><b>{next.slot.ex.name}</b>
          <span>{fmtLoadKg(s.weightKg, next.slot.bodyweight)} × {s.reps}</span></div>
      )}
    </div>
  );
}

// Fullscreen "one set at a time" view over Train. Same workout, same log()
// and same rest timer as the page underneath: only the skin is different.
export function FocusMode({ w, actions, onClose }: { w: LoadedWorkout; actions: WorkoutActions & object; onClose: () => void }) {
  const reduced = useReducedMotion();
  useLockScroll(true);
  const rest = useRestTimer();
  const [locked, setLocked] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const lockInQuote = useMemo(() => pickRandom(LOCK_IN_QUOTES), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new insult per attempt
  const quitQuote = useMemo(() => pickRandom(QUIT_SHAME_QUOTES), [quitting]);
  const last = lastLogged(w);
  const [armed, setArmed] = useState<number | null>(null);

  function leave() {
    if (!locked || w.sets.length === 0) { onClose(); return; }
    setQuitting(true);
    hapticLight();
  }
  useBackClose(true, leave);

  // Two taps, the second on a label that says what goes. A Popconfirm would
  // open behind this overlay.
  function undo() {
    if (!last?.id) return;
    if (armed !== last.id) { setArmed(last.id); hapticLight(); return; }
    setArmed(null);
    void deleteSet(last.id);
    skipRest(); // the rest it started goes with it
  }

  return (
    <motion.div className="fm" role="dialog" aria-modal="true" aria-label="Focus mode"
      initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
      <header className="fm-head">
        <span>{w.day.name}</span>
        <button type="button" className="z-iconbtn" onClick={leave} aria-label="Exit focus mode"><TbX size={24} /></button>
      </header>
      {!locked ? (
        <Gate icon={<Eyes />} eyebrow={`Focus mode · ${w.day.name}`} quote={lockInQuote}
          action={<button type="button" className="z-go" onClick={() => { setLocked(true); hapticMedium(); }}><TbLock size={19} /> Lock in</button>} />
      ) : quitting ? (
        <Gate eyebrow="Wait." quote={quitQuote} note={`${w.totalSets - w.doneSets} sets left. Still leaving?`}
          action={<button type="button" className="z-go" onClick={() => { setQuitting(false); hapticMedium(); }}><TbFlameFilled size={19} /> Keep going</button>}
          secondary={<button type="button" className="fm-quit" onClick={onClose}>Exit anyway</button>} />
      ) : (
        <>
          <motion.div key={rest.active ? "rest" : `${w.next?.slot.plan.id}-${w.next?.setIndex}`} className="fm-body"
            initial={reduced ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 380, damping: 34 }}>
            {rest.active ? <RestView w={w} /> : w.next ? <SetView w={w} actions={actions} /> : null}
          </motion.div>
          <footer className="fm-foot">
            <Tach done={w.doneSets} total={w.totalSets} size={64} stroke={6} label={`${w.doneSets} of ${w.totalSets} sets done`}><b>{w.doneSets}</b></Tach>
            <div><b>{w.volume.toLocaleString()} kg</b><span>~{w.minutesLeft} min left</span></div>
            {last && <button type="button" className={armed === last.id ? "is-armed" : ""} onClick={undo}>{armed === last.id ? "Tap again to undo" : "Undo last set"}</button>}
          </footer>
        </>
      )}
    </motion.div>
  );
}
