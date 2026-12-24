import { test } from "node:test";
import assert from "node:assert/strict";
import { prescribe, planSet, isStalled, type CoachInput, type PastSession } from "./coach.ts";

const plan = { sets: 3, repLow: 8, repHigh: 12, weightKg: 20 };
const past = (date: string, weightKg: number, reps: number[], effort?: "easy" | "hard"): PastSession =>
  ({ date, sets: reps.map((r, i) => ({ setIndex: i + 1, weightKg, reps: r, effort })) });
const coach = (history: PastSession[], over: Partial<CoachInput> = {}) =>
  prescribe({ plan, history, step: 2.5, today: "2026-12-24", ...over });

test("no history: the plan's own numbers", () => {
  const t = coach([]);
  assert.deepEqual([t.move, t.weightKg, t.reps], ["start", 20, [8, 8, 8]]);
});

test("filling the rep range earns the smallest jump", () => {
  const t = coach([past("2026-12-20", 60, [12, 12, 12])]);
  assert.deepEqual([t.move, t.weightKg, t.reps], ["up", 62.5, [8, 8, 8]]);
});

test("it reads what was lifted, not the plan's stale weight", () => {
  assert.equal(coach([past("2026-12-20", 80, [12, 12, 12])]).weightKg, 82.5);
});

test("short of the top: same weight, one more rep on the first set with room", () => {
  const t = coach([past("2026-12-20", 60, [12, 10, 9])]);
  assert.deepEqual([t.move, t.weightKg, t.reps], ["reps", 60, [12, 11, 9]]);
});

test("ramp-up sets don't count against the working weight", () => {
  const ramp: PastSession = { date: "2026-12-20", sets: [
    { setIndex: 1, weightKg: 40, reps: 8 }, { setIndex: 2, weightKg: 60, reps: 12 }, { setIndex: 3, weightKg: 60, reps: 12 },
  ] };
  assert.deepEqual([coach([ramp]).move, coach([ramp]).weightKg], ["up", 62.5]);
});

test("one lonely top set doesn't earn a jump", () => {
  assert.equal(coach([past("2026-12-20", 60, [12])]).move, "hold");
});

test("every set marked easy moves the weight before the range is full", () => {
  assert.equal(coach([past("2026-12-20", 60, [9, 9, 9], "easy")]).move, "up");
  assert.equal(coach([past("2026-12-20", 60, [9, 9, 9], "hard")]).move, "reps");
});

test("two sessions under the range reset the weight; one doesn't", () => {
  const bad = past("2026-12-20", 60, [6, 5, 5]);
  assert.equal(coach([bad, past("2026-12-16", 57.5, [12, 12, 12])]).move, "reps");
  const t = coach([bad, past("2026-12-16", 60, [7, 6, 5])]);
  assert.deepEqual([t.move, t.weightKg], ["down", 52.5]);
});

test("a layoff comes back lighter, and lighter still after a month", () => {
  const done = (d: string) => [past(d, 60, [12, 12, 12])];
  assert.deepEqual([coach(done("2026-12-11")).move, coach(done("2026-12-10")).move], ["up", "return"]);
  assert.equal(coach(done("2026-12-10")).weightKg, 52.5);
  assert.equal(coach(done("2026-11-20")).weightKg, 47.5);
});

test("readiness: hold blocks the jump, ease drops a set and 10%", () => {
  const h = [past("2026-12-20", 60, [12, 12, 12])];
  assert.deepEqual([coach(h, { readiness: "hold" }).move, coach(h, { readiness: "hold" }).weightKg], ["hold", 60]);
  const e = coach(h, { readiness: "ease" });
  assert.deepEqual([e.move, e.sets, e.weightKg, e.reps], ["ease", 2, 52.5, [8, 8]]);
});

test("deload week wins over everything: half the sets, lighter", () => {
  const t = coach([past("2026-12-20", 60, [12, 12, 12])], { deload: true, readiness: "push" });
  assert.deepEqual([t.move, t.sets, t.weightKg, t.reps], ["deload", 2, 52.5, [8, 8]]);
});

test("bodyweight lifts progress in reps first, then add weight from zero", () => {
  const bw = { plan: { ...plan, weightKg: 0 }, bodyweight: true };
  assert.deepEqual([coach([past("2026-12-20", 0, [9, 8, 7])], bw).weightKg, coach([past("2026-12-20", 0, [9, 8, 7])], bw).reps], [0, [10, 8, 7]]);
  assert.equal(coach([past("2026-12-20", 0, [12, 12, 12])], bw).weightKg, 2.5);
  // Missing reps at bodyweight has nothing to take off the bar.
  assert.equal(coach([past("2026-12-20", 0, [5, 5]), past("2026-12-16", 0, [5, 5])], bw).weightKg, 0);
  // Assisted: less assistance is the jump.
  assert.equal(coach([past("2026-12-20", -20, [12, 12, 12])], bw).weightKg, -17.5);
});

test("always one rep target per set, inside a sane range", () => {
  for (const h of [[], [past("2026-12-20", 60, [30, 1])], [past("2026-10-01", 5, [3])]]) {
    for (const over of [{}, { deload: true }, { readiness: "ease" as const }]) {
      const t = coach(h, over);
      assert.equal(t.reps.length, t.sets);
      assert.ok(t.reps.every((r) => r >= 1 && r <= plan.repHigh), JSON.stringify(t));
      assert.ok(t.weightKg > 0);
    }
  }
});

test("stalled means no better max in the last four sessions", () => {
  assert.equal(isStalled([80, 81, 80, 79, 82]), true);
  assert.equal(isStalled([83, 81, 80, 79, 82]), false);
  assert.equal(isStalled([80, 80, 80]), false);
});

test("the next set follows the target, then today's own sets", () => {
  const target = { weightKg: 62.5, reps: [8, 8, 8] };
  assert.deepEqual(planSet(target, [], 1), { weightKg: 62.5, reps: 8 });
  // On plan: keep the plan.
  assert.deepEqual(planSet(target, [{ setIndex: 1, weightKg: 62.5, reps: 10 }], 2), { weightKg: 62.5, reps: 8 });
  // Came up short: don't ask for more than you just managed.
  assert.deepEqual(planSet(target, [{ setIndex: 1, weightKg: 62.5, reps: 6 }], 2), { weightKg: 62.5, reps: 6 });
  // Picked your own weight: follow it.
  assert.deepEqual(planSet(target, [{ setIndex: 1, weightKg: 60, reps: 10 }], 2), { weightKg: 60, reps: 10 });
  // An extra set past the plan repeats the last planned reps.
  assert.deepEqual(planSet(target, [{ setIndex: 3, weightKg: 62.5, reps: 8 }], 4), { weightKg: 62.5, reps: 8 });
});
