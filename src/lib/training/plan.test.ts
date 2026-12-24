import { test } from "node:test";
import assert from "node:assert/strict";
import { blockInfo } from "./block.ts";
import { scoreReadiness } from "./readiness.ts";
import { coachHistory, repRecords, toSessions } from "./records.ts";

test("a five-week block builds for four and deloads the fifth", () => {
  const at = (d: string) => blockInfo("2026-12-21", 5, d);
  assert.deepEqual(at("2026-12-21"), { week: 1, weeks: 5, phase: "build", rir: 3 });
  assert.deepEqual(at("2027-01-17"), { week: 4, weeks: 5, phase: "build", rir: 1 });
  assert.equal(at("2027-01-18")?.phase, "deload");
  assert.equal(at("2027-01-24")?.phase, "deload");
  assert.equal(at("2027-01-25")?.phase, "done");
});

test("no block, or one that hasn't started, is null", () => {
  assert.equal(blockInfo("", 5, "2026-12-24"), null);
  assert.equal(blockInfo("2026-12-28", 5, "2026-12-24"), null);
});

test("readiness bands", () => {
  const at = (soreness: 0 | 1 | 2, energy: 0 | 1 | 2, sleepMin: number | null) =>
    scoreReadiness({ soreness, energy, sleepMin, sleepTargetMin: 480 });
  assert.deepEqual(at(0, 2, 480), { score: 100, band: "push" });
  assert.equal(at(1, 1, 420).band, "steady");
  assert.equal(at(2, 2, 480).band, "hold");
  assert.equal(at(2, 0, 240).band, "ease");
  // Not logging sleep shouldn't read as not sleeping.
  assert.equal(at(1, 1, null).band, "steady");
});

const set = (date: string, setIndex: number, weightKg: number, reps: number, bwKg?: number) =>
  ({ date, setIndex, weightKg, reps, bwKg, e1rm: weightKg * (1 + reps / 30) });

test("sets group into sessions, newest first, in set order", () => {
  const s = toSessions([set("2026-12-01", 2, 60, 8), set("2026-12-08", 1, 62.5, 8), set("2026-12-01", 1, 60, 9)]);
  assert.deepEqual(s.map((x) => [x.date, x.sets.map((y) => y.reps)]), [["2026-12-08", [8]], ["2026-12-01", [9, 8]]]);
});

test("old bodyweight sets with an ambiguous weight are kept out of the coach", () => {
  const sets = [set("2026-12-01", 1, 52, 8), set("2026-12-08", 1, 0, 8, 52)];
  assert.deepEqual(coachHistory(sets, true).map((s) => s.date), ["2026-12-08"]);
  assert.equal(coachHistory(sets, false).length, 2);
});

test("rep records keep the heaviest set per rep count and drop covered rows", () => {
  const sets = [set("2026-12-01", 1, 60, 12), set("2026-12-08", 1, 80, 5), set("2026-12-15", 1, 90, 1)];
  assert.deepEqual(repRecords(sets).map((r) => [r.reps, r.set.weightKg]), [[1, 90], [5, 80], [12, 60]]);
});
