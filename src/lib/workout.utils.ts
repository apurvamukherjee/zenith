import type { WorkoutSetDto } from "../db/types";

type Loaded = Pick<WorkoutSetDto, "weightKg" | "bwKg">;

// What a set actually moved. On bodyweight lifts `weightKg` is only the plate
// on the belt (0 = none, negative = assistance) and `bwKg` is the lifter, so
// volume, e1RM and PRs all have to go through here to agree with each other.
export function setLoad(s: Loaded): number {
  return Math.max(0, s.weightKg + (s.bwKg ?? 0));
}

// Drop stages are real work too, done at the same bodyweight as the top set.
export function setVolume(s: Loaded & Pick<WorkoutSetDto, "reps" | "dropStages">): number {
  const drops = s.dropStages?.reduce((v, d) => v + setLoad({ weightKg: d.weightKg, bwKg: s.bwKg }) * d.reps, 0) ?? 0;
  return setLoad(s) * s.reps + drops;
}

/** "62.5", or for bodyweight lifts "BW", "BW+10", "BW−20". */
export function fmtLoad(weightKg: number, bodyweight: boolean): string {
  if (!bodyweight) return String(weightKg);
  if (weightKg === 0) return "BW";
  return weightKg > 0 ? `BW+${weightKg}` : `BW−${Math.abs(weightKg)}`;
}

/** Load with its unit: "62.5 kg", "BW", "BW+10 kg". */
export function fmtLoadKg(weightKg: number, bodyweight: boolean): string {
  return bodyweight && weightKg === 0 ? "BW" : `${fmtLoad(weightKg, bodyweight)} kg`;
}

// Epley estimated 1RM. Captures BOTH weight and reps in one number, so beating
// last week on either lever moves the progression curve up.
export function estimate1RM(loadKg: number, reps: number): number {
  if (loadKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return loadKg;
  return Math.round(loadKg * (1 + reps / 30) * 10) / 10;
}

// The number a PR is judged on. Sets with no load to speak of (a plank, or
// push-ups before any bodyweight is logged) have no e1RM, so they compete on
// reps alone, scaled so that any loaded set still outranks them.
export function prScore(s: { e1rm: number; reps?: number }): number {
  return s.e1rm > 0 ? s.e1rm : (s.reps ?? 0) / 10_000;
}

export function bestScore(sets: readonly { e1rm: number; reps?: number }[]): number {
  return sets.reduce((max, s) => Math.max(max, prScore(s)), 0);
}

/**
 * PR flags that are wrong for one exercise's sets, replayed in log order: a
 * set is a PR when its score (see prScore) beats every set logged before it — the same rule
 * logSet applies live. Deleting or editing a set changes what came "before"
 * for everything after it, so those later flags go stale.
 *
 * Only sets logged at/after `fromCreatedAt` are corrected; older rows keep
 * whatever they were stored with (bulk "complete" rows are stored isPR:false
 * on purpose and shouldn't flip just because an unrelated set was deleted).
 */
export function prFlagChanges(
  sets: readonly (Pick<WorkoutSetDto, "id" | "e1rm" | "isPR" | "createdAt"> & { reps?: number })[],
  fromCreatedAt = -Infinity,
): { id: number; isPR: boolean }[] {
  const ordered = [...sets].sort((a, b) => a.createdAt - b.createdAt || (a.id ?? 0) - (b.id ?? 0));
  const out: { id: number; isPR: boolean }[] = [];
  let best = 0;
  for (const s of ordered) {
    const score = prScore(s);
    const isPR = score > best;
    if (s.createdAt >= fromCreatedAt && s.id != null && s.isPR !== isPR) out.push({ id: s.id, isPR });
    best = Math.max(best, score);
  }
  return out;
}

// Group a flat set list into one point per date: the top e1RM that day.
interface ProgressPoint {
  date: string;
  topE1rm: number;
  topWeight: number;
  topReps: number;
  volume: number;
}

export function progressionByDate(sets: WorkoutSetDto[]): ProgressPoint[] {
  const byDate = new Map<string, WorkoutSetDto[]>();
  for (const s of sets) {
    const arr = byDate.get(s.date) ?? [];
    arr.push(s);
    byDate.set(s.date, arr);
  }
  return [...byDate.entries()]
    .map(([date, daySets]) => {
      const top = daySets.reduce((a, b) => (prScore(b) > prScore(a) ? b : a));
      return { date, topE1rm: top.e1rm, topWeight: top.weightKg, topReps: top.reps, volume: volumeLoad(daySets) };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Total volume load (kg lifted), drop stages and bodyweight included.
export function volumeLoad(sets: readonly WorkoutSetDto[]): number {
  return Math.round(sets.reduce((sum, s) => sum + setVolume(s), 0));
}
