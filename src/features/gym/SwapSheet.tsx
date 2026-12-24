import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Input } from "antd";
import { TbArrowsExchange, TbSearch } from "react-icons/tb";
import { db } from "../../db/db";
import type { ExerciseDto, WorkoutSetDto } from "../../db/types";
import { Sheet } from "../../components/Sheet";
import { MuscleGlyph } from "../../components/BodyMap";
import { useBackClose } from "../../hooks/useBackClose";
import { MUSCLE_LABELS } from "../../config/exerciseLibrary";
import { prettyDate } from "../../lib/date.utils";
import { fmtLoad } from "../../lib/workout.utils";
import { alternatives, isBodyweight } from "../../lib/training/exercise";
import type { LoadedWorkout } from "./session";
import type { Slot } from "./todayWorkout";

/** Machine taken? Same-muscle stand-ins, the ones you already know first. */
export function SwapSheet({ slot, w, onPick, onClose }: { slot: Slot | null; w: LoadedWorkout; onPick: (ex: ExerciseDto) => void; onClose: () => void }) {
  useBackClose(slot !== null, onClose);
  const [q, setQ] = useState("");
  const data = useLiveQuery(async () => {
    if (!slot) return undefined;
    const library = await db.exercises.toArray();
    const last = new Map<number, WorkoutSetDto>();
    const peers = library.filter((e) => e.primaryMuscle === slot.ex.primaryMuscle).map((e) => e.id!);
    for (const s of await db.workoutSets.where("exerciseId").anyOf(peers).toArray()) {
      const old = last.get(s.exerciseId);
      if (!old || s.date > old.date || (s.date === old.date && s.e1rm > old.e1rm)) last.set(s.exerciseId, s);
    }
    return { library, last };
  }, [slot]);

  const inPlay = new Set([...w.slots.values()].map((s) => s.ex.id!));
  const query = q.trim().toLowerCase();
  const list = !slot || !data ? [] : query
    ? data.library.filter((e) => !inPlay.has(e.id!) && e.name.toLowerCase().includes(query))
    : alternatives(slot.ex, data.library, inPlay, new Map([...data.last].map(([id, s]) => [id, s.date])));

  return (
    <Sheet open={slot !== null} onCancel={onClose} footer={null} destroyOnHidden
      title={<div className="ss-title"><span className="ss-title__set">Swap</span>{slot?.ex.name}</div>}>
      <p className="sp-hint">Today only. Your plan keeps {slot?.ex.name ?? "the original"}, and sets you've already done stay logged.</p>
      <Input allowClear prefix={<TbSearch />} placeholder="Search all exercises" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="sp-list">
        {list.slice(0, 40).map((e) => {
          const s = data?.last.get(e.id!);
          return (
            <button key={e.id} type="button" className="sp-row" onClick={() => { setQ(""); onPick(e); }}>
              <MuscleGlyph muscle={e.primaryMuscle} size={30} />
              <span className="sp-row__name">{e.name}
                <small>{s ? `Last ${fmtLoad(s.weightKg, isBodyweight(e))} × ${s.reps}, ${prettyDate(s.date)}` : `${MUSCLE_LABELS[e.primaryMuscle]} · ${e.equipment}`}</small></span>
              <TbArrowsExchange size={17} />
            </button>
          );
        })}
        {data && list.length === 0 && <p className="sp-empty">No match. Try fewer letters.</p>}
      </div>
    </Sheet>
  );
}
