import { useMemo } from "react";
import { App } from "antd";
import type { DayExerciseDto, DropStageDto } from "../../db/types";
import { unlockAudio } from "../../lib/audio";
import { celebrateRecord } from "../../lib/celebrate";
import { isTimed } from "../../lib/training/exercise";
import { skipRest, startRest } from "../../lib/restTimerStore";
import { completeSlots, ensureSession, logSet, patchSession, type LoadedWorkout } from "./session";
import { restAfter, type Slot } from "./todayWorkout";
import { doNextOrder, itemKey } from "./groupExercises";
import { validDrops } from "./DropStages";
import { hapticSuccess } from "../../lib/haptics";

export interface SetDraft { weightKg: number; reps: number; drops: DropStageDto[] }

export type WorkoutActions = ReturnType<typeof useWorkoutActions>;

// Everything you can do to the workout in progress. The full plan and Focus
// both call these, so a set logged in either one rests, celebrates and counts
// the same way.
export function useWorkoutActions(w: LoadedWorkout | null | undefined) {
  const { message } = App.useApp();
  return useMemo(() => {
    if (!w) return null;
    const { session } = w;
    const patch = async (p: Parameters<typeof patchSession>[1]) => patchSession(await ensureSession(w.day.id!), p);
    // More work on a workout you'd called done means it isn't done.
    const patchOpen = (p: Parameters<typeof patchSession>[1]) => patch({ ...p, finishedAt: undefined });

    async function log(slot: Slot, setIndex: number, d: SetDraft) {
      unlockAudio(); // on the tap itself, or the rest-over sound stays muted
      try {
        const set = await logSet(await ensureSession(w!.day.id!), {
          exerciseId: slot.plan.exerciseId, setIndex, weightKg: d.weightKg, reps: d.reps, dropStages: validDrops(d.drops),
        });
        if (set.isPR) {
          celebrateRecord(slot.ex.name, set, { bodyweight: slot.bodyweight, timed: isTimed(slot.ex) });
        }
        const rest = restAfter(w!, slot, setIndex);
        if (rest) startRest(rest, slot.ex.name); else if (rest === 0) skipRest();
      } catch (e) {
        message.error(`Couldn't log that set: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    return {
      log,
      async completeSlot(slot: Slot) { await completeSlots(await ensureSession(w.day.id!), [slot]); },
      async completeAll() {
        await completeSlots(await ensureSession(w.day.id!), [...w.slots.values()]);
        skipRest();
        hapticSuccess();
      },
      async setCount(slot: Slot, sets: number) {
        await patchOpen({ setCounts: { ...session?.setCounts, [slot.plan.id!]: Math.max(1, sets) } });
      },
      /** Another exercise in this slot, today only. Sets already done stay logged; the rest carry over. */
      async swap(slot: Slot, exerciseId: number) {
        const id = slot.plan.id!;
        await patchOpen({
          swaps: { ...session?.swaps, [id]: exerciseId },
          setCounts: { ...session?.setCounts, [id]: Math.max(1, slot.plan.sets - slot.done.length) },
        });
      },
      async unswap(slot: Slot) {
        const { [slot.plan.id!]: _swap, ...swaps } = session?.swaps ?? {};
        const { [slot.plan.id!]: _count, ...setCounts } = session?.setCounts ?? {};
        await patch({ swaps, setCounts });
      },
      async addForToday(exerciseId: number, plan: Pick<DayExerciseDto, "sets" | "repLow" | "repHigh" | "weightKg" | "restSec">) {
        const added = session?.added ?? [];
        const id = Math.min(0, ...added.map((a) => a.id ?? 0)) - 1;
        await patchOpen({ added: [...added, { ...plan, id, dayId: w.day.id!, exerciseId, order: 1000 - id }] });
      },
      async skip(key: number) { await patch({ skipped: [...(session?.skipped ?? []), key] }); },
      async restore(key: number) { await patchOpen({ skipped: (session?.skipped ?? []).filter((k) => k !== key) }); },
      async doNext(key: number) { await patch({ todayOrder: doNextOrder(w.items.map(itemKey), key, w.next?.key) }); },
      async finish() { await patch({ finishedAt: Date.now() }); skipRest(); hapticSuccess(); },
      async reopen() { await patch({ finishedAt: undefined }); },
      async note(notes: string) { await patch({ notes: notes.trim() || undefined }); },
    };
  }, [w, message]);
}
