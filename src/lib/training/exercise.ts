import type { ExerciseDto, MuscleGroup } from "../../db/types.ts";

// What kind of lift this is, and what that means for the numbers.

type Lift = Pick<ExerciseDto, "name" | "equipment" | "primaryMuscle">;

export const LEG_MUSCLES: ReadonlySet<MuscleGroup> = new Set(["quads", "hamstrings", "glutes", "calves"]);

export const isBodyweight = (e?: Pick<ExerciseDto, "equipment">) => e?.equipment === "bodyweight";
export const isBarbell = (e?: Pick<ExerciseDto, "equipment">) => e?.equipment === "barbell";

/** Held for seconds, not counted in reps. */
export const isTimed = (e?: Pick<ExerciseDto, "name">) => /\b(plank|hold|dead hang|wall sit|l-?sit)\b/i.test(e?.name ?? "");
export const repUnit = (e?: Pick<ExerciseDto, "name">) => (isTimed(e) ? "sec" : "reps");

/** The smallest jump worth making. Big leg lifts on a bar or machine take 5 kg. */
export function loadStep(e: Lift, dumbbellStep = 2.5): number {
  if (e.equipment === "dumbbell") return dumbbellStep;
  if (e.equipment === "kettlebell") return 4;
  if (LEG_MUSCLES.has(e.primaryMuscle) && (e.equipment === "barbell" || e.equipment === "machine")) return 5;
  return 2.5;
}

/**
 * What the lifter adds to the load. Undefined for anything that isn't a
 * bodyweight lift. Holds get 0: seconds times bodyweight isn't tonnage.
 */
export function bodyLoad(e: Pick<ExerciseDto, "name" | "equipment"> | undefined, bodyKg: number): number | undefined {
  if (!isBodyweight(e)) return undefined;
  return isTimed(e) ? 0 : bodyKg;
}

/** Same-muscle stand-ins for a taken machine, closest match first. */
export function alternatives<T extends Lift & Pick<ExerciseDto, "id" | "secondaryMuscles">>(
  of: T, library: readonly T[], exclude: ReadonlySet<number>, lastUsed: ReadonlyMap<number, string>,
): T[] {
  const overlap = (e: T) => e.secondaryMuscles.filter((m) => of.secondaryMuscles.includes(m)).length;
  const known = (e: T) => (e.id !== undefined && lastUsed.has(e.id) ? 1 : 0);
  return library
    .filter((e) => e.id !== undefined && e.id !== of.id && !exclude.has(e.id) && e.primaryMuscle === of.primaryMuscle)
    .sort((a, b) => known(b) - known(a) || overlap(b) - overlap(a) || a.name.localeCompare(b.name));
}
