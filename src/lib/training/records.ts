import type { WorkoutSetDto } from "../../db/types.ts";
import type { PastSession } from "./coach.ts";
import { prScore, setLoad } from "../workout.utils.ts";

type SetLike = Pick<WorkoutSetDto, "date" | "setIndex" | "weightKg" | "bwKg" | "reps" | "e1rm" | "effort">;

/** One exercise's sets grouped into sessions, newest first. */
export function toSessions<T extends SetLike>(sets: readonly T[]): { date: string; sets: T[] }[] {
  const by = new Map<string, T[]>();
  for (const s of sets) by.set(s.date, [...(by.get(s.date) ?? []), s]);
  return [...by].map(([date, rows]) => ({ date, sets: rows.sort((a, b) => a.setIndex - b.setIndex) }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Sessions the coach may plan from. Bodyweight sets logged before the app knew
 * about added weight carry an ambiguous number (some people typed their own
 * bodyweight), so they can't be read as "kg on the belt".
 */
export function coachHistory(sets: readonly SetLike[], bodyweight: boolean): PastSession[] {
  return toSessions(bodyweight ? sets.filter((s) => s.bwKg !== undefined) : sets);
}

export const RECORD_REPS = [1, 3, 5, 8, 10, 12] as const;
export interface RepRecord { reps: number; set: SetLike }

/** Heaviest set for at least N reps. Rows a longer set already covers are dropped. */
export function repRecords(sets: readonly SetLike[]): RepRecord[] {
  const out: RepRecord[] = [];
  for (const reps of RECORD_REPS) {
    const best = sets.filter((s) => s.reps >= reps)
      .reduce<SetLike | null>((b, s) => (!b || setLoad(s) > setLoad(b) || (setLoad(s) === setLoad(b) && s.reps > b.reps) ? s : b), null);
    if (best) out.push({ reps, set: best });
  }
  return out.filter((r, i) => out[i + 1]?.set !== r.set);
}

export const topSet = <T extends { e1rm: number; reps: number }>(sets: readonly T[]): T | undefined =>
  sets.reduce<T | undefined>((b, s) => (!b || prScore(s) > prScore(b) ? s : b), undefined);
