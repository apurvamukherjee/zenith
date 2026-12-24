import { useState } from "react";
import { App } from "antd";
import { TbTrash } from "react-icons/tb";
import { Sheet } from "../../components/Sheet";
import { Stepper } from "../../components/ui/Stepper";
import { useBackClose } from "../../hooks/useBackClose";
import { hapticLight, hapticMedium } from "../../lib/haptics";
import { isBodyweight, loadStep, repUnit } from "../../lib/training/exercise";
import type { ExerciseDto, WorkoutSetDto } from "../../db/types";
import { deleteSet, restoreSet, updateSet } from "./session";
import { DropStages, validDrops } from "./DropStages";
import { EffortPick } from "./EffortPick";

/** What sits under a weight field: plain kg, or how a bodyweight lift is loaded. */
export function weightUnit(bodyweight: boolean, kg: number): string {
  if (!bodyweight) return "kg";
  return kg === 0 ? "bodyweight" : kg > 0 ? "kg added" : "kg assist";
}
export const MIN_ASSIST = -150;

function Editor({ set, ex, onClose }: { set: WorkoutSetDto; ex: ExerciseDto; onClose: () => void }) {
  const { message } = App.useApp();
  const [draft, setDraft] = useState({ weightKg: set.weightKg, reps: set.reps, drops: set.dropStages ?? [], effort: set.effort });
  const bodyweight = isBodyweight(ex);
  const step = loadStep(ex);

  async function save() {
    await updateSet(set.id!, {
      weightKg: draft.weightKg, reps: draft.reps, dropStages: validDrops(draft.drops), effort: draft.effort,
    });
    hapticLight();
    onClose();
  }

  async function remove() {
    await deleteSet(set.id!);
    hapticMedium();
    onClose();
    const key = `undo-${set.id}`;
    message.open({
      type: "info", duration: 6, key,
      content: (
        <span>Set {set.setIndex} deleted{" "}
          <button type="button" className="st-undo" onClick={() => { void restoreSet(set); message.destroy(key); }}>Undo</button>
        </span>
      ),
    });
  }

  return (
    <div className="ss">
      <div className="ss-pair">
        <Stepper big label="Weight" value={draft.weightKg} step={step} min={bodyweight ? MIN_ASSIST : 0}
          unit={weightUnit(bodyweight, draft.weightKg)} onChange={(weightKg) => setDraft((d) => ({ ...d, weightKg }))} />
        <Stepper big label={repUnit(ex)} value={draft.reps} step={repUnit(ex) === "sec" ? 5 : 1} min={1}
          unit={repUnit(ex)} onChange={(reps) => setDraft((d) => ({ ...d, reps: Math.round(reps) }))} />
      </div>
      <EffortPick value={draft.effort} onPick={(effort) => setDraft((d) => ({ ...d, effort }))} />
      {!bodyweight && <DropStages top={draft} drops={draft.drops} step={step} onChange={(drops) => setDraft((d) => ({ ...d, drops }))} />}
      <div className="ss-actions">
        <button type="button" className="ss-del" aria-label={`Delete set ${set.setIndex}`} onClick={() => void remove()}><TbTrash size={19} /></button>
        <button type="button" className="z-go" onClick={() => void save()}>Save set</button>
      </div>
    </div>
  );
}

/** Fix a set that's already logged: today's, or one from any past workout. */
export function SetSheet({ set, ex, onClose }: { set: WorkoutSetDto | null; ex?: ExerciseDto; onClose: () => void }) {
  useBackClose(set !== null, onClose);
  return (
    <Sheet open={set !== null} onCancel={onClose} footer={null} destroyOnHidden
      title={set && <div className="ss-title"><span className="ss-title__set">Set {set.setIndex}</span>{set.exerciseName}</div>}>
      {set && ex && <Editor key={set.id} set={set} ex={ex} onClose={onClose} />}
    </Sheet>
  );
}
