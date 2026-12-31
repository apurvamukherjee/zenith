import type { MuscleGroup } from "../../db/types";
import type { Build } from "./body";
import { SCENES } from "./scenes";
import { AURAS, BOTTOMS, CLOTH, EYE_COLORS, HAIRS, HEADGEAR, MARKS, NECKGEAR, TOPS } from "./catalog";

// How training turns into the character: the body part you train is the one
// that grows, and every level opens something to wear.

export type Part = keyof Build;
export const PARTS: { id: Part; name: string; muscles: readonly MuscleGroup[] }[] = [
  { id: "chest", name: "Chest", muscles: ["chest"] },
  { id: "shoulders", name: "Shoulders", muscles: ["shoulders"] },
  { id: "arms", name: "Arms", muscles: ["biceps", "triceps", "forearms"] },
  { id: "legs", name: "Legs", muscles: ["quads", "hamstrings", "glutes", "calves"] },
  { id: "core", name: "Core", muscles: ["abs"] },
  { id: "back", name: "Back", muscles: ["back", "traps"] },
];

export type Grade = "E" | "D" | "C" | "B" | "A" | "S";
const GRADES: { grade: Grade; sets: number }[] = [{ grade: "E", sets: 0 }, { grade: "D", sets: 40 }, { grade: "C", sets: 120 }, { grade: "B", sets: 300 }, { grade: "A", sets: 700 }, { grade: "S", sets: 1500 }];

export interface PartStat { id: Part; name: string; sets: number; grade: Grade; next: { grade: Grade; sets: number } | null; /** 0 to 1, for the body and the chart. */ size: number }

/** Lifetime sets per muscle (an assist counts half) into six parts. */
export function partStats(tally: Partial<Record<MuscleGroup, number>>): PartStat[] {
  return PARTS.map(({ id, name, muscles }) => {
    const sets = muscles.reduce((n, m) => n + (tally[m] ?? 0), 0);
    const i = GRADES.filter((g) => sets >= g.sets).length - 1;
    const up = GRADES[i + 1];
    // Quick at first, then slower, and never quite finished: about half way at 250 sets.
    return { id, name, sets, grade: GRADES[i].grade, next: up ? { grade: up.grade, sets: Math.ceil(up.sets - sets) } : null, size: sets / (sets + 250) };
  });
}

/** Everyone starts lean, not empty. */
export function buildFrom(stats: PartStat[]): Build {
  const b = {} as Build;
  for (const s of stats) b[s.id] = 0.12 + 0.88 * s.size;
  return b;
}

export interface Unlock { kind: string; name: string; id: string }
const SOURCES: [string, readonly { id: string; name: string; level: number }[]][] = [
  ["Outfit", TOPS], ["Bottoms", BOTTOMS], ["Hair", HAIRS], ["Headgear", HEADGEAR], ["Around the neck", NECKGEAR], ["Aura", AURAS], ["Place", SCENES], ["Mark", MARKS], ["Cloth", CLOTH], ["Eyes", EYE_COLORS],
];
/** What a level opens. */
export const unlocksAt = (level: number): Unlock[] => SOURCES.flatMap(([kind, items]) => items.filter((i) => i.level === level && level > 0).map((i) => ({ kind, name: i.name, id: i.id })));
