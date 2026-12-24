import { test } from "node:test";
import assert from "node:assert/strict";
import { buildToday, firstOpenSet, openSets, restAfter, suggestSet, type TodayInput } from "./todayWorkout.ts";
import type { DayExerciseDto, ExerciseDto, WorkoutSetDto } from "../../db/types.ts";

const library: ExerciseDto[] = [
  { id: 1, name: "Bench Press", primaryMuscle: "chest", secondaryMuscles: ["triceps"], equipment: "barbell", isCustom: 0 },
  { id: 2, name: "Pull-Up", primaryMuscle: "back", secondaryMuscles: ["biceps"], equipment: "bodyweight", isCustom: 0 },
  { id: 3, name: "Machine Press", primaryMuscle: "chest", secondaryMuscles: ["triceps"], equipment: "machine", isCustom: 0 },
];
const row = (id: number, exerciseId: number, weightKg = 60): DayExerciseDto =>
  ({ id, dayId: 1, exerciseId, order: id, sets: 3, repLow: 8, repHigh: 12, weightKg, restSec: 80 });
let stamp = 0;
const set = (exerciseId: number, setIndex: number, weightKg: number, reps: number, over: Partial<WorkoutSetDto> = {}): WorkoutSetDto => ({
  id: ++stamp, sessionId: 9, date: "2026-12-24", exerciseId, exerciseName: "x", setIndex, weightKg, reps, e1rm: 0, isPR: false, createdAt: ++stamp, ...over,
});
const past = (exerciseId: number, weightKg: number, reps: number[], over: Partial<WorkoutSetDto> = {}) =>
  reps.map((r, i) => set(exerciseId, i + 1, weightKg, r, { sessionId: 1, date: "2026-12-21", ...over }));
const session = { id: 9, date: "2026-12-24", weekKey: "2026-W52", dayId: 1, createdAt: 0 };
const build = (over: Partial<TodayInput> = {}) =>
  buildToday({ plan: [row(11, 1), row(12, 2, 0)], sets: [], past: [], library, date: "2026-12-24", ...over });

test("an earned jump reaches the first set of the day", () => {
  const t = build({ past: past(1, 60, [12, 12, 12]) });
  const bench = t.slots.get(11)!;
  assert.equal(bench.target.move, "up");
  assert.deepEqual(suggestSet(bench, 1), { weightKg: 62.5, reps: 8 });
  assert.equal(bench.last.length, 3);
  assert.equal(bench.barKg, 20);
});

test("progress counts what's planned: skips don't hold the day open, extra sets don't overflow it", () => {
  const sets = [1, 2, 3, 4].map((i) => set(1, i, 60, 8));
  const t = build({ sets, session: { ...session, skipped: [12] } });
  assert.deepEqual([t.doneSets, t.totalSets, t.finished, t.next], [3, 3, true, null]);
});

test("a swap plans the new lift from its own history, never the old lift's weight", () => {
  const swapped = { ...session, swaps: { 11: 3 } };
  assert.equal(build({ session: swapped }).slots.get(11)!.target.weightKg, 0);
  const known = build({ session: swapped, past: past(3, 40, [10, 9, 8]) }).slots.get(11)!;
  assert.equal(known.ex.name, "Machine Press");
  assert.deepEqual([known.target.weightKg, known.target.reps[0]], [40, 11]);
});

test("today's set count: yours beats the coach's, the coach's beats the plan's", () => {
  assert.equal(build({ deload: true, past: past(1, 60, [12, 12, 12]) }).slots.get(11)!.plan.sets, 2);
  assert.equal(build({ deload: true, past: past(1, 60, [12, 12, 12]), session: { ...session, setCounts: { 11: 4 } } }).slots.get(11)!.plan.sets, 4);
});

test("an exercise added for today joins the end and counts", () => {
  const t = build({ session: { ...session, added: [row(-1, 3, 0)] } });
  assert.deepEqual([...t.slots.keys()], [11, 12, -1]);
  assert.equal(t.totalSets, 9);
});

test("bodyweight work is planned as added weight, and old ambiguous rows are ignored", () => {
  assert.equal(build({ past: past(2, 70, [8, 8, 8]) }).slots.get(12)!.target.move, "start");
  const t = build({ past: past(2, 0, [8, 7, 6], { bwKg: 70 }) }).slots.get(12)!;
  assert.deepEqual([t.target.weightKg, t.target.reps], [0, [9, 7, 6]]);
});

test("complete-all fills only the open sets, following the last logged one", () => {
  const t = build({ sets: [set(1, 2, 65, 7)], past: past(1, 60, [10, 9, 8]) }).slots.get(11)!;
  assert.equal(firstOpenSet(t), 1);
  assert.deepEqual(openSets(t), [{ setIndex: 1, weightKg: 60, reps: 11 }, { setIndex: 3, weightKg: 65, reps: 7 }]);
});

test("the first lift for a muscle is cold until it has done a set", () => {
  assert.equal(build().slots.get(11)!.cold, true);
  assert.equal(build({ sets: [set(1, 1, 60, 8)] }).slots.get(11)!.cold, false);
});

test("rest follows the round in a superset and stops with the last set", () => {
  const plan = [{ ...row(11, 1), supersetGroupId: 5, restSec: 30 }, { ...row(12, 2, 0), supersetGroupId: 5, restSec: 90 }];
  const a1 = build({ plan });
  assert.equal(restAfter(a1, a1.slots.get(11)!, 1), null); // A1 done, B1 is up
  const b1 = build({ plan, sets: [set(1, 1, 60, 8)] });
  assert.equal(restAfter(b1, b1.slots.get(12)!, 1), 90);   // round over
  const single = build();
  assert.equal(restAfter(single, single.slots.get(11)!, 1), 80);
  const last = build({ plan: [row(11, 1)], sets: [set(1, 1, 60, 8), set(1, 2, 60, 8)] });
  assert.equal(restAfter(last, last.slots.get(11)!, 3), 0);
});
