import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import type { MuscleGroup } from "../../db/types";
import { useSetting, setSetting } from "../../hooks/useSettings";
import { parseLook, type Look } from "../../lib/character/look";
import { buildFrom, partStats, unlocksAt, type PartStat } from "../../lib/character/progress";
import { SCENES, type SceneId } from "../../lib/character/scenes";
import type { Build } from "../../lib/character/body";

/** Lifetime sets per muscle: a full one for the muscle a lift is for, half for each that helps. */
async function lifetimeTally(): Promise<Partial<Record<MuscleGroup, number>>> {
  const counts = new Map<number, number>();
  await db.workoutSets.orderBy("exerciseId").eachKey((k) => { counts.set(Number(k), (counts.get(Number(k)) ?? 0) + 1); });
  const lifts = await db.exercises.bulkGet([...counts.keys()]);
  const out: Partial<Record<MuscleGroup, number>> = {};
  for (const ex of lifts) {
    if (!ex) continue;
    const n = counts.get(ex.id!) ?? 0;
    out[ex.primaryMuscle] = (out[ex.primaryMuscle] ?? 0) + n;
    for (const m of ex.secondaryMuscles) out[m] = (out[m] ?? 0) + n / 2;
  }
  return out;
}

export interface CharacterState {
  look: Look;
  /** False until they've been in the maker once. */
  made: boolean;
  place: SceneId;
  stats: PartStat[];
  build: Build;
}

export function useCharacter(): CharacterState {
  const saved = String(useSetting("characterLook"));
  const place = String(useSetting("characterPlace"));
  const tally = useLiveQuery(lifetimeTally, []);
  return useMemo(() => {
    const stats = partStats(tally ?? {});
    return { look: parseLook(saved), made: saved !== "", place: SCENES.find((s) => s.id === place)?.id ?? "sky", stats, build: buildFrom(stats) };
  }, [saved, place, tally]);
}

/** How many unlocks have arrived since they last opened the maker. */
export function useNewUnlocks(level: number): number {
  const seen = Number(useSetting("characterLevelSeen"));
  return useMemo(() => { let n = 0; for (let l = seen + 1; l <= level; l++) n += unlocksAt(l).length; return n; }, [seen, level]);
}

export const saveLook = (look: Look) => setSetting("characterLook", JSON.stringify(look));
export const savePlace = (id: SceneId) => setSetting("characterPlace", id);
export const markLevelSeen = (level: number) => setSetting("characterLevelSeen", level);
