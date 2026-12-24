import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import type { DayExerciseDto, ExerciseDto, MuscleGroup } from "../../db/types";
import { placeAfterGroup } from "./groupExercises";

// ---- Read hooks ----
export function useWorkoutDays() {
  return useLiveQuery(() => db.workoutDays.orderBy("order").toArray(), []) ?? [];
}

export function useExerciseLibrary() {
  return useLiveQuery(() => db.exercises.orderBy("name").toArray(), []) ?? [];
}

export function useDayExercises(dayId?: number) {
  return useLiveQuery(
    () => dayId ? db.dayExercises.where({ dayId }).sortBy("order") : Promise.resolve([] as DayExerciseDto[]),
    [dayId],
  ) ?? [];
}

export function useWeekSchedule() {
  return useLiveQuery(() => db.weekSchedule.orderBy("weekday").toArray(), []) ?? [];
}

export function useAllDayExercises() {
  return useLiveQuery(() => db.dayExercises.toArray(), []) ?? [];
}

// ---- Planner writes ----
export async function addWorkoutDay(name: string, muscles: MuscleGroup[]): Promise<number> {
  const count = await db.workoutDays.count();
  return db.workoutDays.add({ name, muscles, order: count });
}

export async function updateWorkoutDay(id: number, patch: { name: string; muscles: MuscleGroup[] }) {
  await db.workoutDays.update(id, patch);
}

export async function deleteWorkoutDay(id: number) {
  await db.transaction("rw", db.dayExercises, db.weekSchedule, db.workoutDays, async () => {
    await db.dayExercises.where({ dayId: id }).delete();
    await db.weekSchedule.where({ dayId: id }).delete();
    await db.workoutDays.delete(id);
  });
}

// User-authored exercise, added straight into the library (isCustom: 1) so it
// shows up alongside the pre-made list everywhere (planner picker, logger).
export async function addCustomExercise(data: {
  name: string; primaryMuscle: MuscleGroup; secondaryMuscles: MuscleGroup[]; equipment: string; cues?: string;
}): Promise<number> {
  return db.exercises.add({ ...data, isCustom: 1 });
}

export async function addDayExercise(dayId: number, exerciseId: number, plan: {
  sets: number; repLow: number; repHigh: number; weightKg: number; restSec: number;
}) {
  const count = await db.dayExercises.where({ dayId }).count();
  return db.dayExercises.add({ dayId, exerciseId, order: count, ...plan });
}

export async function updateDayExercise(id: number, data: Partial<DayExerciseDto>) {
  await db.dayExercises.update(id, data);
}

/** Saves a drag: `ids` is the whole day in its new order. */
export async function reorderDay(ids: readonly number[]) {
  await db.transaction("rw", db.dayExercises, async () => {
    await Promise.all(ids.map((id, order) => db.dayExercises.update(id, { order })));
  });
}

export async function removeDayExercise(id: number) { await db.dayExercises.delete(id); }

/** Undo for a removal: the row goes back with its id, so links to it still hold. */
export async function restoreDayExercise(row: DayExerciseDto) { await db.dayExercises.put(row); }

/** Your own details on a library exercise: a setup note, or the bar it uses. */
export async function updateExercise(id: number, patch: Partial<Pick<ExerciseDto, "note" | "barKg">>) {
  await db.exercises.update(id, patch);
}

// ---- Supersets (Phase 3) ---------------------------------------------------
// Two or more consecutive exercises within a day (by `order`) sharing the same
// non-null `supersetGroupId` are performed alternating. The group id itself is
// an opaque number — we use Date.now() at link time. Legacy rows without the
// field are just standalone exercises.
//
// `toggleSupersetLink(a, b)` links two exercises if neither is currently in a
// group, or breaks the pair apart if they already share a group. Small helper
// used by the Planner "Link" button on each row.
export async function toggleSupersetLink(aId: number, bId: number): Promise<void> {
  const [a, b] = await Promise.all([db.dayExercises.get(aId), db.dayExercises.get(bId)]);
  if (!a || !b) return;
  if (a.supersetGroupId && a.supersetGroupId === b.supersetGroupId) {
    // Already linked — unlink both ends of the pair. Also unlink any other
    // exercises that were transitively part of the same group so we don't
    // leave dangling links.
    const groupId = a.supersetGroupId;
    const group = await db.dayExercises.where({ dayId: a.dayId })
      .filter((e) => e.supersetGroupId === groupId).toArray();
    await Promise.all(group.map((e) => db.dayExercises.update(e.id!, { supersetGroupId: undefined })));
    return;
  }
  // Refuse to link across days (defensive — shouldn't happen from the UI).
  if (a.dayId !== b.dayId) return;
  const groupId = a.supersetGroupId ?? b.supersetGroupId ?? Date.now();
  await Promise.all([
    db.dayExercises.update(aId, { supersetGroupId: groupId }),
    db.dayExercises.update(bId, { supersetGroupId: groupId }),
  ]);
}

// Mid-workout linking: `partnerId` may sit anywhere in the day, so it's moved
// to directly after the anchor's group (grouping only folds consecutive rows)
// and the day's `order` is renumbered. Permanent — it edits the live plan.
export async function linkSuperset(anchorId: number, partnerId: number): Promise<void> {
  await db.transaction("rw", db.dayExercises, async () => {
    const [anchor, partner] = await Promise.all([db.dayExercises.get(anchorId), db.dayExercises.get(partnerId)]);
    if (!anchor || !partner || anchor.dayId !== partner.dayId || partner.supersetGroupId != null) return;
    const groupId = anchor.supersetGroupId ?? Date.now();
    const day = placeAfterGroup(await db.dayExercises.where({ dayId: anchor.dayId }).sortBy("order"), anchor, partner);
    await Promise.all(day.map((e, order) => db.dayExercises.update(e.id!, {
      order, ...(e.id === anchorId || e.id === partnerId ? { supersetGroupId: groupId } : {}),
    })));
  });
}

export async function setWeekday(weekday: number, dayId: number) {
  const existing = await db.weekSchedule.where({ weekday }).first();
  if (existing?.id) await db.weekSchedule.update(existing.id, { dayId });
  else await db.weekSchedule.add({ weekday, dayId });
}

export async function cloneDay(srcId: number, newName: string): Promise<number> {
  const src = await db.workoutDays.get(srcId);
  if (!src) throw new Error("Day not found");
  const count = await db.workoutDays.count();
  const newId = await db.workoutDays.add({ name: newName, muscles: src.muscles, order: count });
  const exs = await db.dayExercises.where({ dayId: srcId }).toArray();
  await db.dayExercises.bulkAdd(exs.map((e) => ({ ...e, id: undefined, dayId: newId })));
  return newId;
}
