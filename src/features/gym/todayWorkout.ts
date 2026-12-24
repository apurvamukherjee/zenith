import type { DayExerciseDto, ExerciseDto, WorkoutSessionDto, WorkoutSetDto } from "../../db/types.ts";
import { planSet, prescribe, type Target } from "../../lib/training/coach.ts";
import { coachHistory, toSessions } from "../../lib/training/records.ts";
import { isBarbell, isBodyweight, loadStep } from "../../lib/training/exercise.ts";
import { volumeLoad } from "../../lib/workout.utils.ts";
import type { Band } from "../../lib/training/readiness.ts";
import {
  arrangeForToday, buildItems, findNextSet, flattenItems, itemKey, withSetCounts, withTodaysChanges, type Item,
} from "./groupExercises.ts";

// Today's workout, worked out once. The plan, today's own changes, the coach's
// targets and what's already logged go in; every screen that shows the session
// (Train, Focus, Home, voice) reads the same answer out, so they can't disagree
// about what's next or how far along you are.

export interface TodayInput {
  plan: DayExerciseDto[];
  session?: WorkoutSessionDto;
  /** Logged in this session. */
  sets: WorkoutSetDto[];
  /** Earlier sets of any exercise in play. */
  past: WorkoutSetDto[];
  library: readonly ExerciseDto[];
  date: string;
  readiness?: Band;
  deload?: boolean;
  dumbbellStep?: number;
  barKg?: number;
}

/** One exercise in today's workout, with everything its card needs. */
export interface Slot {
  /** `sets` is today's count, not necessarily the plan's. */
  plan: DayExerciseDto;
  ex: ExerciseDto;
  target: Target;
  step: number;
  bodyweight: boolean;
  /** Only for barbell lifts. */
  barKg?: number;
  done: WorkoutSetDto[];
  /** The most recent earlier session of this exercise. */
  last: WorkoutSetDto[];
  /** True until this muscle has done a set today: warm up properly. */
  cold: boolean;
}

export interface TodayWorkout {
  items: Item[];
  skipped: Item[];
  /** By dayExercise id. */
  slots: Map<number, Slot>;
  next: { slot: Slot; setIndex: number; key: number } | null;
  doneSets: number;
  totalSets: number;
  volume: number;
  /** Minutes of work left at the planned rest. */
  minutesLeft: number;
  finished: boolean;
}

const SEC_UNDER_LOAD = 40;

function byExercise(sets: readonly WorkoutSetDto[]): Map<number, WorkoutSetDto[]> {
  const out = new Map<number, WorkoutSetDto[]>();
  for (const s of sets) {
    const row = out.get(s.exerciseId);
    if (row) row.push(s); else out.set(s.exerciseId, [s]);
  }
  return out;
}

export function buildToday(input: TodayInput): TodayWorkout {
  const { plan, session, sets, past, library, date } = input;
  const byId = new Map(library.map((e) => [e.id, e]));
  // An exercise deleted from the library can't be trained; drop it here once.
  const today = withTodaysChanges(plan, session).filter((p) => p.id !== undefined && byId.has(p.exerciseId));

  const pastBy = byExercise(past);
  const doneBy = byExercise(sets);
  const targets = new Map(today.map((p) => {
    const ex = byId.get(p.exerciseId)!;
    const swapped = session?.swaps?.[p.id!] !== undefined;
    return [p.id!, prescribe({
      // The plan's weight was written for the exercise that got swapped out.
      plan: swapped ? { ...p, weightKg: 0 } : p,
      history: coachHistory(pastBy.get(p.exerciseId) ?? [], isBodyweight(ex)),
      step: loadStep(ex, input.dumbbellStep),
      today: date, deload: input.deload, readiness: input.readiness, bodyweight: isBodyweight(ex),
    })];
  }));

  const counted = withSetCounts(today, new Map([...targets].map(([id, t]) => [id, t.sets])), session?.setCounts);
  const { active: items, skipped } = arrangeForToday(buildItems(counted), session?.todayOrder, session?.skipped);
  const active = flattenItems(items);

  const worked = new Set(sets.map((s) => byId.get(s.exerciseId)?.primaryMuscle));
  const slots = new Map(active.map((p): [number, Slot] => {
    const ex = byId.get(p.exerciseId)!;
    const done = [...(doneBy.get(p.exerciseId) ?? [])].sort((a, b) => a.setIndex - b.setIndex);
    return [p.id!, {
      plan: p, ex, done,
      target: targets.get(p.id!)!,
      step: loadStep(ex, input.dumbbellStep),
      bodyweight: isBodyweight(ex),
      barKg: isBarbell(ex) ? ex.barKg ?? input.barKg ?? 20 : undefined,
      last: toSessions(pastBy.get(p.exerciseId) ?? [])[0]?.sets ?? [],
      cold: !worked.has(ex.primaryMuscle),
    }];
  }));

  const totalSets = active.reduce((n, p) => n + p.sets, 0);
  const doneOf = (p: DayExerciseDto) => Math.min(p.sets, doneBy.get(p.exerciseId)?.length ?? 0);
  const doneSets = active.reduce((n, p) => n + doneOf(p), 0);
  const next = findNextSet(items, sets);
  return {
    items, skipped, slots, doneSets, totalSets,
    next: next && {
      slot: slots.get(next.ex.id!)!, setIndex: next.setIndex,
      key: itemKey(items.find((i) => flattenItems([i]).includes(next.ex))!),
    },
    volume: volumeLoad(sets),
    minutesLeft: Math.round(active.reduce((s, p) => s + (p.sets - doneOf(p)) * (SEC_UNDER_LOAD + p.restSec), 0) / 60),
    finished: session?.finishedAt !== undefined || (totalSets > 0 && doneSets >= totalSets),
  };
}

/** The numbers a set row opens with. */
export const suggestSet = (slot: Slot, setIndex: number) => planSet(slot.target, slot.done, setIndex);

/** The first set of this exercise that isn't logged, by index (sets can be logged out of order). */
export function firstOpenSet(slot: Slot): number | null {
  for (let i = 1; i <= slot.plan.sets; i++) if (!slot.done.some((s) => s.setIndex === i)) return i;
  return null;
}

/** Every open set of a slot filled with what it was going to suggest, for "complete all". */
export function openSets(slot: Slot): { setIndex: number; weightKg: number; reps: number }[] {
  const done = slot.done.map((s) => ({ setIndex: s.setIndex, weightKg: s.weightKg, reps: s.reps }));
  const out: typeof done = [];
  for (let setIndex = 1; setIndex <= slot.plan.sets; setIndex++) {
    if (done.some((s) => s.setIndex === setIndex)) continue;
    const row = { setIndex, ...planSet(slot.target, done, setIndex) };
    done.push(row);
    out.push(row);
  }
  return out;
}

/**
 * Seconds to rest after logging `setIndex` of `slot`. Zero means none: the
 * workout is done. Null means don't touch the timer: a superset partner is up,
 * so walk straight over.
 */
export function restAfter(w: Pick<TodayWorkout, "items" | "slots" | "doneSets" | "totalSets">, slot: Slot, setIndex: number): number | null {
  const counts = setIndex <= slot.plan.sets && !slot.done.some((s) => s.setIndex === setIndex) ? 1 : 0;
  if (w.doneSets + counts >= w.totalSets) return 0;
  const item = w.items.find((i) => flattenItems([i]).some((e) => e.id === slot.plan.id));
  if (item?.type !== "group") return slot.plan.restSec;
  const round = slot.done.length + counts;
  const partnerOwes = item.exs.some((e) => {
    const p = w.slots.get(e.id!);
    return p !== undefined && p !== slot && p.done.length < Math.min(round, p.plan.sets);
  });
  return partnerOwes ? null : item.exs[item.exs.length - 1].restSec;
}
