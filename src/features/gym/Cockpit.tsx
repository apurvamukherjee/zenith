import { useRef, useState, type ReactNode } from "react";
import {
  TbArrowsRightLeft, TbCheck, TbEqual, TbFlag, TbFlame, TbHistory, TbInfoCircle, TbNote, TbTrendingDown, TbTrendingUp,
} from "react-icons/tb";
import type { IconType } from "react-icons";
import type { WorkoutSetDto } from "../../db/types";
import type { Move } from "../../lib/training/coach";
import { loadBar, warmupRamp } from "../../lib/training/loading";
import { repUnit } from "../../lib/training/exercise";
import { useSetting } from "../../hooks/useSettings";
import { Stepper } from "../../components/ui/Stepper";
import { DropStages } from "./DropStages";
import { PlateBar, sayPlates } from "./PlateBar";
import { SetLane } from "./SetLane";
import { MIN_ASSIST, weightUnit } from "./SetSheet";
import { firstOpenSet, suggestSet, type Slot } from "./todayWorkout";
import type { SetDraft, WorkoutActions } from "./useWorkoutActions";

const MOVES: Record<Move, { label: (s: Slot) => string; icon: IconType; tone: "up" | "flat" | "down" }> = {
  start: { label: () => "First time", icon: TbFlag, tone: "flat" },
  up: { label: (s) => `+${s.step} kg`, icon: TbTrendingUp, tone: "up" },
  reps: { label: (s) => (repUnit(s.ex) === "sec" ? "+1 sec" : "+1 rep"), icon: TbTrendingUp, tone: "up" },
  hold: { label: () => "Hold", icon: TbEqual, tone: "flat" },
  down: { label: () => "Reset", icon: TbTrendingDown, tone: "down" },
  return: { label: () => "Coming back", icon: TbHistory, tone: "down" },
  ease: { label: () => "Easier day", icon: TbTrendingDown, tone: "down" },
  deload: { label: () => "Deload", icon: TbTrendingDown, tone: "down" },
};

export function MoveTag({ slot }: { slot: Slot }) {
  const m = MOVES[slot.target.move];
  return <span className="mv" data-tone={m.tone}><m.icon size={12} />{m.label(slot)}</span>;
}

/** The numbers for one set: the coach's suggestion until you touch them. */
export function useSetDraft(slot: Slot, setIndex: number | null) {
  const key = `${slot.plan.id}:${slot.ex.id}:${setIndex}`;
  const [edit, setEdit] = useState<{ key: string; draft: SetDraft } | null>(null);
  const draft = edit?.key === key ? edit.draft : { ...suggestSet(slot, setIndex ?? 1), drops: [] };
  return [draft, (d: SetDraft) => setEdit({ key, draft: d })] as const;
}

/** Zero is a real load for a push-up or a band, and a missing number for a barbell. */
export const needsWeight = (slot: Slot, d: SetDraft) =>
  d.weightKg <= 0 && !slot.bodyweight && slot.ex.equipment !== "band" && slot.ex.equipment !== "other";

function WarmUp({ slot, weightKg }: { slot: Slot; weightKg: number }) {
  const [open, setOpen] = useState(false);
  const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set());
  if (slot.done.length > 0 || slot.bodyweight) return null;
  const ramp = warmupRamp(weightKg, { barKg: slot.barKg, step: slot.step, fresh: slot.cold });
  if (ramp.length === 0) return null;
  const toggle = (i: number) => setTicked((t) => { const n = new Set(t); if (!n.delete(i)) n.add(i); return n; });
  return (
    <div className="wu">
      <button type="button" className="wu-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <TbFlame size={14} /> Warm up <span>{ramp.map((r) => r.weightKg).join(" · ")} kg</span>
      </button>
      {open && (
        <div className="wu-sets">
          {ramp.map((r, i) => (
            <button key={i} type="button" aria-pressed={ticked.has(i)} onClick={() => toggle(i)}>
              {ticked.has(i) ? <TbCheck size={14} /> : null}<b>{r.weightKg}</b><span>× {r.reps}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Plates({ barKg, weightKg, onOpen }: { barKg: number; weightKg: number; onOpen: () => void }) {
  const plates = String(useSetting("plates")).split(",").map(Number);
  if (weightKg < barKg) return null;
  const load = loadBar(weightKg, barKg, plates);
  return (
    <button type="button" className="pl-line" onClick={onOpen}
      aria-label={`Each side: ${sayPlates(load)}. ${barKg} kg bar${load.exact ? "" : `, closest your plates make is ${load.totalKg} kg`}`}>
      <PlateBar load={load} />
      <span><b>{sayPlates(load)}</b>{load.exact ? (load.perSide.length ? " each side" : `, ${barKg} kg`) : ` makes ${load.totalKg} kg`}</span>
    </button>
  );
}

// The set you're about to do: what to lift and why, two numbers to adjust, one
// button to press. Everything else on Train is a tap away from here.
export function Cockpit({ slot, group, actions, order, total, menu, onDetails, onEdit, onPartner }: {
  slot: Slot;
  /** All partners when this is a superset; `slot` is the one being shown. */
  group?: Slot[];
  actions: WorkoutActions & object;
  order: number; total: number;
  menu?: ReactNode;
  onDetails: (slot: Slot) => void;
  onEdit: (set: WorkoutSetDto) => void;
  onPartner?: (slot: Slot) => void;
}) {
  const [pick, setPick] = useState<{ slotKey: string; setIndex: number } | null>(null);
  const slotKey = `${slot.plan.id}:${slot.ex.id}`;
  const picked = pick?.slotKey === slotKey && !slot.done.some((s) => s.setIndex === pick.setIndex) ? pick.setIndex : null;
  const setIndex = picked ?? firstOpenSet(slot);
  const [draft, setDraft] = useSetDraft(slot, setIndex);
  const weightRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const { ex, target, bodyweight, step } = slot;
  const unit = repUnit(ex);
  const missing = needsWeight(slot, draft);
  const rounds = group && Math.max(...group.map((g) => g.plan.sets));
  const round = group && Math.min(...group.map((g) => g.done.length)) + 1;

  async function press() {
    if (setIndex === null) return;
    // Nothing to log yet: take them to the number that's missing.
    if (missing) { weightRef.current?.querySelector("input")?.focus(); return; }
    setBusy(true);
    try { await actions.log(slot, setIndex, draft); } finally { setBusy(false); }
  }

  return (
    <section className="ck" aria-label={group ? "Superset, up now" : `${ex.name}, up now`}>
      <header className="ck-head">
        <span className="ck-no">{String(order).padStart(2, "0")}<small>/{String(total).padStart(2, "0")}</small></span>
        {group && <span className="ck-ss"><TbArrowsRightLeft size={13} /> Superset <b>{Math.min(round!, rounds!)}/{rounds}</b></span>}
        <span className="ck-tools">
          <button type="button" className="z-iconbtn" aria-label={`${ex.name}: history, plates and notes`} onClick={() => onDetails(slot)}><TbInfoCircle size={20} /></button>
          {menu}
        </span>
      </header>

      {group ? (
        <div className="ck-partners" role="tablist" aria-label="Superset exercises">
          {group.map((g, i) => (
            <button key={g.plan.id} type="button" role="tab" aria-selected={g === slot} onClick={() => onPartner?.(g)}>
              <i>{String.fromCharCode(65 + i)}</i><span>{g.ex.name}</span><small>{g.done.length}/{g.plan.sets}</small>
            </button>
          ))}
        </div>
      ) : <h2 className="ck-name">{ex.name}</h2>}

      <p className="ck-why"><MoveTag slot={slot} /> {target.why}</p>
      {ex.note && <p className="ck-note"><TbNote size={14} /> {ex.note}</p>}

      <SetLane slot={slot} current={setIndex} draft={draft} onEdit={onEdit}
        onPick={(n) => setPick({ slotKey, setIndex: n })} onAdd={() => void actions.setCount(slot, slot.plan.sets + 1)} />

      {setIndex === null ? (
        <p className="ck-clear"><TbCheck size={16} /> Every set is in. Tap one to fix it, or add another.</p>
      ) : (
        <>
          <WarmUp key={slotKey} slot={slot} weightKg={draft.weightKg} />
          <div className="ck-pair">
            <Stepper big label="Weight" value={draft.weightKg} step={step} min={bodyweight ? MIN_ASSIST : 0} inputRef={weightRef}
              unit={weightUnit(bodyweight, draft.weightKg)} onChange={(weightKg) => setDraft({ ...draft, weightKg })} />
            <Stepper big label={unit === "sec" ? "Seconds" : "Reps"} value={draft.reps} step={unit === "sec" ? 5 : 1} min={1}
              unit={unit} onChange={(reps) => setDraft({ ...draft, reps: Math.max(1, Math.round(reps)) })} />
          </div>
          {slot.barKg !== undefined && !missing && <Plates barKg={slot.barKg} weightKg={draft.weightKg} onOpen={() => onDetails(slot)} />}
          <button type="button" className="z-go ck-go" disabled={busy} onClick={() => void press()}>
            {missing ? "Set the weight" : <><TbCheck size={21} /> Log set {setIndex}</>}
          </button>
          {!bodyweight && !missing && (
            <DropStages top={draft} drops={draft.drops} step={step} onChange={(drops) => setDraft({ ...draft, drops })} />
          )}
        </>
      )}
    </section>
  );
}
