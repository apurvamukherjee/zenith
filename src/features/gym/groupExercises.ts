import type { DayExerciseDto, WorkoutSessionDto, WorkoutSetDto } from "../../db/types.ts";

export type Item = { type: "single"; ex: DayExerciseDto } | { type: "group"; exs: DayExerciseDto[] };

// Folds consecutive same-supersetGroupId exercises (by `order`) into one group
// item. Shared between the Train page's list and
// Focus (walks the same order to decide what's next) so the two views
// can never disagree about grouping.
export function buildItems(exercises: DayExerciseDto[]): Item[] {
  const items: Item[] = [];
  let i = 0;
  while (i < exercises.length) {
    const cur = exercises[i];
    const gid = cur.supersetGroupId;
    if (gid == null) {
      items.push({ type: "single", ex: cur });
      i++;
      continue;
    }
    const grp: DayExerciseDto[] = [cur];
    let j = i + 1;
    while (j < exercises.length && exercises[j].supersetGroupId === gid) {
      grp.push(exercises[j]);
      j++;
    }
    // A group of one is really just a single (user unlinked one side).
    if (grp.length >= 2) items.push({ type: "group", exs: grp });
    else items.push({ type: "single", ex: cur });
    i = j;
  }
  return items;
}

// Within a group, the next set to log is whichever partner has the FEWEST
// sets logged so far (ties broken by group order). Since every completed set
// increments that partner's count by exactly one, this greedy rule reproduces
// the real A1 → B1 → A2 → B2 alternation without needing an explicit "round"
// counter, and degrades gracefully if partners have different set targets.
export function findNextInGroup(group: DayExerciseDto[], sets: WorkoutSetDto[]): { ex: DayExerciseDto; setIndex: number } | null {
  let best: { ex: DayExerciseDto; setIndex: number; done: number } | null = null;
  for (const g of group) {
    const done = sets.filter((s) => s.exerciseId === g.exerciseId).length;
    if (done >= g.sets) continue;
    if (!best || done < best.done) best = { ex: g, setIndex: done + 1, done };
  }
  return best ? { ex: best.ex, setIndex: best.setIndex } : null;
}

// First unfinished set across the whole day, walking items in plan order.
export function findNextSet(items: Item[], sets: WorkoutSetDto[]): { ex: DayExerciseDto; setIndex: number } | null {
  for (const item of items) {
    if (item.type === "group") {
      const next = findNextInGroup(item.exs, sets);
      if (next) return next;
      continue;
    }
    const done = sets.filter((s) => s.exerciseId === item.ex.exerciseId).length;
    if (done < item.ex.sets) return { ex: item.ex, setIndex: done + 1 };
  }
  return null;
}

// Day order with `partner` moved to sit right after `anchor`'s superset group
// (or right after `anchor` if it isn't grouped yet).
export function placeAfterGroup(day: DayExerciseDto[], anchor: DayExerciseDto, partner: DayExerciseDto): DayExerciseDto[] {
  const rest = day.filter((e) => e.id !== partner.id);
  let at = rest.findIndex((e) => e.id === anchor.id);
  while (anchor.supersetGroupId != null && rest[at + 1]?.supersetGroupId === anchor.supersetGroupId) at++;
  return [...rest.slice(0, at + 1), partner, ...rest.slice(at + 1)];
}

// The plan with today's own changes on top: swapped exercises and anything
// added for this workout alone. Set counts are applied later (withSetCounts),
// once the coach has had its say about how many sets today calls for.
export function withTodaysChanges(plan: DayExerciseDto[], session?: Pick<WorkoutSessionDto, "swaps" | "added">): DayExerciseDto[] {
  const swaps = session?.swaps ?? {};
  return [
    ...plan.map((e) => (e.id !== undefined && swaps[e.id] !== undefined ? { ...e, exerciseId: swaps[e.id] } : e)),
    ...(session?.added ?? []),
  ];
}

/** Your own set count for today wins over the coach's, which wins over the plan's. */
export function withSetCounts(
  exs: DayExerciseDto[], coached: ReadonlyMap<number, number>, mine: WorkoutSessionDto["setCounts"],
): DayExerciseDto[] {
  return exs.map((e) => ({ ...e, sets: (e.id !== undefined ? mine?.[e.id] ?? coached.get(e.id) : undefined) ?? e.sets }));
}

// Stable identity for a block: its first exercise's row id.
export const itemKey = (item: Item): number => (item.type === "single" ? item.ex.id : item.exs[0].id) ?? -1;

// Applies today's skip list and custom order. Ordered keys come first in that
// order; anything not in it (e.g. added mid-session) keeps plan order after.
export function arrangeForToday(items: Item[], order?: number[], skipped?: number[]): { active: Item[]; skipped: Item[] } {
  const skip = new Set(skipped ?? []);
  const rank = (i: Item) => {
    const r = order?.indexOf(itemKey(i)) ?? -1;
    return r === -1 ? Number.MAX_SAFE_INTEGER : r;
  };
  const active = items.filter((i) => !skip.has(itemKey(i)))
    .map((item, planIdx) => ({ item, planIdx }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.planIdx - b.planIdx)
    .map((x) => x.item);
  return { active, skipped: items.filter((i) => skip.has(itemKey(i))) };
}

// "Do this next": `key` moves to just before the first unfinished block.
export function doNextOrder(keys: number[], key: number, firstPendingKey: number | undefined): number[] {
  if (firstPendingKey === undefined || firstPendingKey === key) return keys;
  const rest = keys.filter((k) => k !== key);
  const at = rest.indexOf(firstPendingKey);
  return [...rest.slice(0, at), key, ...rest.slice(at)];
}

export const flattenItems = (items: Item[]): DayExerciseDto[] => items.flatMap((i) => (i.type === "single" ? [i.ex] : i.exs));
