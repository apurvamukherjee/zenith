import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import type { WorkoutSetDto } from "../../db/types";

export function useExerciseHistory(exerciseName?: string) {
  return useLiveQuery(
    () => (exerciseName ? db.workoutSets.where("exerciseName").equals(exerciseName).sortBy("date") : Promise.resolve([] as WorkoutSetDto[])),
    [exerciseName],
  ) ?? [];
}

/** Every exercise with a logged set, most recently trained first. Undefined while loading. */
export function useLoggedExercises(): { name: string; exerciseId: number }[] | undefined {
  return useLiveQuery(async () => {
    const last = new Map<string, { exerciseId: number; at: number }>();
    await db.workoutSets.each((s) => {
      if (s.createdAt > (last.get(s.exerciseName)?.at ?? 0)) last.set(s.exerciseName, { exerciseId: s.exerciseId, at: s.createdAt });
    });
    return [...last].sort((a, b) => b[1].at - a[1].at).map(([name, v]) => ({ name, exerciseId: v.exerciseId }));
  }, []);
}

export function useRecentPRs(limit = 8) {
  return useLiveQuery(async () => {
    const prs = await db.workoutSets.filter((s) => s.isPR).toArray();
    return prs.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
  }, [limit]) ?? [];
}

// Logged sets from `since` (YYYY-MM-DD) on, or every set when null.
export function useLoggedSetsSince(since: string | null) {
  return useLiveQuery(
    () => (since ? db.workoutSets.where("date").aboveOrEqual(since).toArray() : db.workoutSets.toArray()),
    [since],
  );
}
