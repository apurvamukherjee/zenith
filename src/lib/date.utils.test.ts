import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { consecutiveStreak, fmtMinSec, lastNDates, sleepDurationMin, todayKey, weekKey } from "./date.utils.ts";

// Run with TZ=Asia/Kolkata too (CI does): half past midnight there is still
// yesterday in UTC, which is how a set logged late once landed on the wrong day.

test("a day key is the local day, even just after midnight", () => {
  const d = new Date(2026, 11, 24, 0, 30);
  assert.equal(todayKey(d), "2026-12-24");
  assert.equal(todayKey(new Date(2026, 11, 24, 23, 59)), "2026-12-24");
});

test("the week turns over between Sunday and Monday", () => {
  assert.equal(weekKey("2026-12-20"), "2026-W51"); // Sunday
  assert.equal(weekKey("2026-12-21"), "2026-W52"); // Monday
  // Early January can belong to the last week of the year before.
  assert.equal(weekKey("2027-01-01"), "2026-W53");
});

test("sleep crosses midnight, or doesn't", () => {
  assert.equal(sleepDurationMin("23:30", "07:00"), 450);
  assert.equal(sleepDurationMin("01:00", "08:15"), 435);
});

test("lastNDates ends today and steps one local day at a time", () => {
  mock.timers.enable({ apis: ["Date"], now: new Date(2026, 2, 1, 0, 10) });
  try {
    assert.deepEqual(lastNDates(3), ["2026-02-27", "2026-02-28", "2026-03-01"]);
  } finally { mock.timers.reset(); }
});

test("a streak survives today not being logged yet, but not a gap", () => {
  mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 24, 9) });
  try {
    assert.equal(consecutiveStreak([]), 0);
    assert.equal(consecutiveStreak(["2026-12-24", "2026-12-22", "2026-12-23"]), 3); // any order
    assert.equal(consecutiveStreak(["2026-12-22", "2026-12-23"]), 2);               // today still to come
    assert.equal(consecutiveStreak(["2026-12-24", "2026-12-22", "2026-12-21"]), 1);
    assert.equal(consecutiveStreak(["2026-12-20"]), 0);
  } finally { mock.timers.reset(); }
});

test("countdowns read m:ss", () => {
  assert.deepEqual([fmtMinSec(5), fmtMinSec(90), fmtMinSec(600)], ["0:05", "1:30", "10:00"]);
});
