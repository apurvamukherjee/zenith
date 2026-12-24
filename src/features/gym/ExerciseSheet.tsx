import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Input } from "antd";
import { TbAlertTriangle, TbTrophy } from "react-icons/tb";
import { db } from "../../db/db";
import type { ExerciseDto, WorkoutSetDto } from "../../db/types";
import { Sheet } from "../../components/Sheet";
import { MuscleGlyph } from "../../components/BodyMap";
import { Stepper } from "../../components/ui/Stepper";
import { TrendLine } from "../../components/ui/TrendLine";
import { MUSCLE_LABELS } from "../../config/exerciseLibrary";
import { useBackClose } from "../../hooks/useBackClose";
import { useSetting } from "../../hooks/useSettings";
import { prettyDate } from "../../lib/date.utils";
import { fmtLoad, fmtLoadKg, volumeLoad } from "../../lib/workout.utils";
import { isBarbell, isBodyweight, isTimed, loadStep } from "../../lib/training/exercise";
import { isStalled } from "../../lib/training/coach";
import { loadBar, warmupRamp } from "../../lib/training/loading";
import { repRecords, toSessions, topSet } from "../../lib/training/records";
import { updateExercise } from "./useGym";
import { PlateBar, sayPlates } from "./PlateBar";

const BARS = [20, 15, 10, 7.5, 0];
const RECENT = 12;

function LoadTab({ ex, weightKg, cold }: { ex: ExerciseDto; weightKg: number; cold: boolean }) {
  const defaultBar = Number(useSetting("barKg"));
  const plates = String(useSetting("plates")).split(",").map(Number);
  const barKg = ex.barKg ?? defaultBar;
  const [kg, setKg] = useState(Math.max(weightKg, barKg));
  const step = loadStep(ex);
  const load = loadBar(kg, barKg, plates);
  const ramp = warmupRamp(kg, { barKg, step, fresh: cold });
  return (
    <div className="xs-load">
      <Stepper big label="Weight on the bar" value={kg} step={step} min={0} unit="kg total" onChange={setKg} />
      <div className="xs-plates">
        <PlateBar load={load} />
        <div><b>{sayPlates(load)}</b><small>{load.perSide.length ? "on each side" : `${barKg} kg bar`}{load.exact ? "" : `. Your plates reach ${load.totalKg} kg`}</small></div>
      </div>
      <div className="z-pick" role="radiogroup" aria-label="Bar weight">
        {BARS.map((b) => (
          <button key={b} type="button" role="radio" aria-checked={b === barKg} onClick={() => void updateExercise(ex.id!, { barKg: b === defaultBar ? undefined : b })}>
            {b === 0 ? "No bar" : `${b} kg`}
          </button>
        ))}
      </div>
      {ramp.length > 0 && (
        <>
          <h3>{cold ? "Warm up like this" : "Already warm. One feeler set is enough"}</h3>
          <ol className="xs-ramp">
            {ramp.map((r) => <li key={r.weightKg}><b>{r.weightKg} kg</b><span>× {r.reps}</span><small>{sayPlates(loadBar(r.weightKg, barKg, plates))}</small></li>)}
          </ol>
        </>
      )}
    </div>
  );
}

function HistoryTab({ ex, sets }: { ex: ExerciseDto; sets: WorkoutSetDto[] }) {
  const bodyweight = isBodyweight(ex);
  const sessions = useMemo(() => toSessions(sets), [sets]);
  const score = (s: WorkoutSetDto[]) => topSet(s)?.e1rm ?? 0;
  const loaded = sessions.filter((s) => score(s.sets) > 0);
  if (sessions.length === 0) return <p className="sp-empty">Nothing logged yet. Your first set starts the record.</p>;
  return (
    <>
      <TrendLine label="Estimated max" unit=" kg" points={[...loaded].reverse().slice(-RECENT).map((s) => ({ label: prettyDate(s.date), value: score(s.sets) }))} />
      {isStalled(loaded.map((s) => score(s.sets))) && (
        <p className="xs-stall"><TbAlertTriangle size={16} /> No new best in 4 sessions. Try a lighter week, a different rep range, or swap it for a month.</p>
      )}
      <ul className="xs-days">
        {sessions.slice(0, RECENT).map((s) => (
          <li key={s.date}>
            <div><b>{prettyDate(s.date)}</b><small>{isTimed(ex) ? `${s.sets.length} sets` : `${volumeLoad(s.sets).toLocaleString()} kg`}</small></div>
            <p>{s.sets.map((x) => <span key={x.id} className={x.isPR ? "is-pr" : ""}>{fmtLoad(x.weightKg, bodyweight)}×{x.reps}</span>)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Best weight at each rep count, and the estimated max. */
export function Records({ ex, sets: all }: { ex: ExerciseDto; sets: WorkoutSetDto[] }) {
  const bodyweight = isBodyweight(ex);
  // Old bodyweight rows mixed "added" and "total" kilos; once there are clear ones, only they count.
  const sets = bodyweight && all.some((s) => s.bwKg !== undefined) ? all.filter((s) => s.bwKg !== undefined) : all;
  const top = topSet(sets);
  if (!top) return <p className="sp-empty">No records yet.</p>;
  if (isTimed(ex)) {
    const longest = sets.reduce((a, b) => (b.reps > a.reps ? b : a));
    return <div className="xs-best"><TbTrophy size={18} /><b>{longest.reps}<small>sec</small></b><span>Longest hold, {prettyDate(longest.date)}</span></div>;
  }
  return (
    <>
      <div className="xs-best"><TbTrophy size={18} /><b>{top.e1rm > 0 ? <>{Math.round(top.e1rm)}<small>kg</small></> : <>{top.reps}<small>reps</small></>}</b>
        <span>{top.e1rm > 0 ? "Estimated one-rep max" : "Most reps"}, {fmtLoadKg(top.weightKg, bodyweight)} × {top.reps} on {prettyDate(top.date)}</span></div>
      <table className="xs-table">
        <thead><tr><th>At least</th><th>Best weight</th><th>When</th></tr></thead>
        <tbody>
          {repRecords(sets).map((r) => (
            <tr key={r.reps}><td>{r.reps} {r.reps === 1 ? "rep" : "reps"}</td><td><b>{fmtLoadKg(r.set.weightKg, bodyweight)}</b> × {r.set.reps}</td><td>{prettyDate(r.set.date)}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

type Tab = "load" | "history" | "records";

function Body({ ex, weightKg, cold }: { ex: ExerciseDto; weightKg: number; cold: boolean }) {
  const sets = useLiveQuery(() => db.workoutSets.where({ exerciseId: ex.id }).toArray(), [ex.id]);
  const [tab, setTab] = useState<Tab>(isBarbell(ex) ? "load" : "history");
  const [note, setNote] = useState(ex.note ?? "");
  const tabs: [Tab, string][] = [...(isBarbell(ex) ? [["load", "Plates"] as [Tab, string]] : []), ["history", "History"], ["records", "Records"]];
  const save = () => { const v = note.trim(); if (v !== (ex.note ?? "")) void updateExercise(ex.id!, { note: v || undefined }); };
  return (
    <div className="xs">
      <div className="xs-meta"><MuscleGlyph muscle={ex.primaryMuscle} size={34} />
        <span>{MUSCLE_LABELS[ex.primaryMuscle]}{ex.secondaryMuscles.length ? `, with ${ex.secondaryMuscles.map((m) => MUSCLE_LABELS[m].toLowerCase()).join(" and ")}` : ""}{ex.cues ? <small>{ex.cues}</small> : null}</span></div>
      <Input value={note} maxLength={140} placeholder="Your setup note: seat 4, narrow grip…" aria-label="Setup note"
        onChange={(e) => setNote(e.target.value)} onBlur={save} onPressEnter={(e) => e.currentTarget.blur()} />
      <div className="z-pick" role="tablist">
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <div className="xs-body">
        {tab === "load" ? <LoadTab ex={ex} weightKg={weightKg} cold={cold} />
          : !sets ? null
          : tab === "history" ? <HistoryTab ex={ex} sets={sets} />
          : <Records ex={ex} sets={sets} />}
      </div>
    </div>
  );
}

/** Everything about one exercise: plates and warm-up, your history, your records, your note. */
export function ExerciseSheet({ exerciseId, weightKg = 0, cold = true, onClose }: {
  exerciseId: number | null; weightKg?: number; cold?: boolean; onClose: () => void;
}) {
  useBackClose(exerciseId !== null, onClose);
  const ex = useLiveQuery(() => (exerciseId === null ? undefined : db.exercises.get(exerciseId)), [exerciseId]);
  return (
    <Sheet open={exerciseId !== null} onCancel={onClose} footer={null} destroyOnHidden title={<div className="ss-title">{ex?.name}</div>}>
      {ex && <Body key={ex.id} ex={ex} weightKg={weightKg} cold={cold} />}
    </Sheet>
  );
}
