import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import type { ExerciseDto, MuscleGroup, WorkoutSessionDto, WorkoutSetDto } from "../../db/types";
import { MUSCLE_LABELS } from "../../config/exerciseLibrary";
import { volumeLoad } from "../../lib/workout.utils";
import { topSet } from "../../lib/training/records";

export interface PastLift { ex: ExerciseDto | undefined; name: string; sets: WorkoutSetDto[]; best: WorkoutSetDto }
export interface PastWorkout {
  session: WorkoutSessionDto;
  title: string;
  lifts: PastLift[];
  sets: WorkoutSetDto[];
  volume: number;
  prs: number;
}

// Workouts logged before the day's name was stored on them, whose day has since
// been deleted or replaced by another plan: name them after what they trained.
function nameFromMuscles(lifts: readonly PastLift[]): string {
  const n = new Map<MuscleGroup, number>();
  for (const l of lifts) if (l.ex) n.set(l.ex.primaryMuscle, (n.get(l.ex.primaryMuscle) ?? 0) + l.sets.length);
  const top = [...n].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m]) => MUSCLE_LABELS[m]);
  return top.length ? top.join(" + ") : "Workout";
}

/** Newest first. Days that were opened but never trained are left out. */
export function usePastWorkouts(limit: number): { workouts: PastWorkout[]; more: boolean } | undefined {
  return useLiveQuery(async () => {
    const [sessions, days, library] = await Promise.all([
      db.workoutSessions.orderBy("date").reverse().toArray(), db.workoutDays.toArray(), db.exercises.toArray(),
    ]);
    const names = new Map(days.map((d) => [d.id, d.name]));
    const byId = new Map(library.map((e) => [e.id, e]));
    const workouts: PastWorkout[] = [];
    let i = 0;
    for (; i < sessions.length && workouts.length < limit; i++) {
      const session = sessions[i];
      const sets = await db.workoutSets.where({ sessionId: session.id }).toArray();
      if (sets.length === 0) continue;
      const by = new Map<number, WorkoutSetDto[]>();
      for (const s of sets.sort((a, b) => a.createdAt - b.createdAt || (a.id ?? 0) - (b.id ?? 0))) by.set(s.exerciseId, [...(by.get(s.exerciseId) ?? []), s]);
      const lifts = [...by].map(([id, rows]): PastLift => {
        rows.sort((a, b) => a.setIndex - b.setIndex);
        return { ex: byId.get(id), name: byId.get(id)?.name ?? rows[0].exerciseName, sets: rows, best: topSet(rows)! };
      });
      workouts.push({
        session, lifts, sets, title: session.dayName ?? names.get(session.dayId) ?? nameFromMuscles(lifts),
        volume: volumeLoad(sets), prs: sets.filter((s) => s.isPR).length,
      });
    }
    return { workouts, more: i < sessions.length };
  }, [limit]);
}

export interface WeekBar { weekStart: string; volume: number; days: number }

/** The last `n` training weeks, Monday to Sunday, oldest first. */
export function useWeekBars(starts: readonly string[]): WeekBar[] | undefined {
  return useLiveQuery(async () => {
    const sets = await db.workoutSets.where("date").aboveOrEqual(starts[0]).toArray();
    return starts.map((weekStart, i) => {
      const end = starts[i + 1] ?? "9999";
      const rows = sets.filter((s) => s.date >= weekStart && s.date < end);
      return { weekStart, volume: volumeLoad(rows), days: new Set(rows.map((r) => r.date)).size };
    });
  }, [starts.join()]);
}
