import { test } from "node:test";
import assert from "node:assert/strict";
import { loadBar, warmupRamp } from "./loading.ts";

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const stack = (kg: number, bar = 20, plates = PLATES) => {
  const r = loadBar(kg, bar, plates);
  return { side: r.perSide.flatMap((p) => Array<number>(p.count).fill(p.kg)), total: r.totalKg, exact: r.exact };
};

test("loads a bar with the fewest plates, heaviest first", () => {
  assert.deepEqual(stack(100), { side: [25, 15], total: 100, exact: true });
  assert.deepEqual(stack(62.5), { side: [20, 1.25], total: 62.5, exact: true });
  assert.deepEqual(stack(20), { side: [], total: 20, exact: true });
});

test("says what the plates can actually make when they can't hit the target", () => {
  assert.deepEqual(stack(61), { side: [20], total: 60, exact: false });
  assert.deepEqual(stack(62.5, 20, [20, 10, 5, 2.5]), { side: [20], total: 60, exact: false });
});

test("a target under the bar leaves the bar empty", () => {
  assert.deepEqual(stack(15), { side: [], total: 20, exact: false });
});

test("barbell warm-up starts empty and stops short of the working weight", () => {
  assert.deepEqual(warmupRamp(100, { barKg: 20, step: 2.5 }), [
    { weightKg: 20, reps: 10 }, { weightKg: 50, reps: 6 }, { weightKg: 70, reps: 4 }, { weightKg: 85, reps: 2 },
  ]);
});

test("light bars collapse the ramp instead of repeating the empty bar", () => {
  assert.deepEqual(warmupRamp(30, { barKg: 20, step: 2.5 }), [{ weightKg: 20, reps: 10 }, { weightKg: 25, reps: 2 }]);
  assert.deepEqual(warmupRamp(20, { barKg: 20, step: 2.5 }), []);
});

test("dumbbells and machines get two feelers, one if the muscle is already warm", () => {
  assert.deepEqual(warmupRamp(20, { step: 2 }), [{ weightKg: 10, reps: 8 }, { weightKg: 16, reps: 4 }]);
  assert.deepEqual(warmupRamp(20, { step: 2, fresh: false }), [{ weightKg: 14, reps: 4 }]);
  assert.deepEqual(warmupRamp(0, { step: 2 }), []);
});
