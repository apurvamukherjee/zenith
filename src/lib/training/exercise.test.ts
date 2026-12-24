import { test } from "node:test";
import assert from "node:assert/strict";
import { alternatives, bodyLoad, isTimed, loadStep } from "./exercise.ts";
import type { ExerciseDto } from "../../db/types.ts";

const ex = (id: number, name: string, primaryMuscle: ExerciseDto["primaryMuscle"], equipment: string, secondaryMuscles: ExerciseDto["secondaryMuscles"] = []): ExerciseDto =>
  ({ id, name, primaryMuscle, equipment, secondaryMuscles, isCustom: 0 });

test("holds are timed, hanging raises are not", () => {
  for (const n of ["Plank", "Side Plank", "Dead Hang", "Hollow Body Hold", "Wall Sit"]) assert.ok(isTimed({ name: n }), n);
  for (const n of ["Hanging Leg Raise", "Bench Press", "Seated Calf Raise"]) assert.ok(!isTimed({ name: n }), n);
});

test("jumps follow the equipment", () => {
  assert.equal(loadStep(ex(1, "Barbell Squat", "quads", "barbell")), 5);
  assert.equal(loadStep(ex(1, "Bench Press", "chest", "barbell")), 2.5);
  assert.equal(loadStep(ex(1, "Walking Lunge", "quads", "dumbbell"), 2), 2);
  assert.equal(loadStep(ex(1, "Swing", "glutes", "kettlebell")), 4);
});

test("only counted bodyweight lifts carry the lifter", () => {
  assert.equal(bodyLoad(ex(1, "Pull-Up", "back", "bodyweight"), 70), 70);
  assert.equal(bodyLoad(ex(1, "Plank", "abs", "bodyweight"), 70), 0);
  assert.equal(bodyLoad(ex(1, "Bench Press", "chest", "barbell"), 70), undefined);
});

test("swaps stay on the muscle, prefer what you've done before, and skip today's plan", () => {
  const bench = ex(1, "Bench", "chest", "barbell", ["triceps"]);
  const lib = [
    bench,
    ex(2, "Cable Fly", "chest", "cable"),
    ex(3, "Machine Press", "chest", "machine", ["triceps"]),
    ex(4, "Dumbbell Press", "chest", "dumbbell", ["triceps"]),
    ex(5, "Row", "back", "cable"),
  ];
  assert.deepEqual(alternatives(bench, lib, new Set([3]), new Map([[2, "2026-12-01"]])).map((e) => e.id), [2, 4]);
});
