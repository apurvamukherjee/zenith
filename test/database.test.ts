import "fake-indexeddb/auto";
import { test, before } from "node:test";
import assert from "node:assert/strict";
import Dexie from "dexie";

// People's whole training history lives in one browser database. These open it
// the way the last released version left it (schema 16) and check that nothing
// goes missing on the way to the current one.

// The tables of schema 16 as main shipped them. Frozen: don't update this when
// the schema changes, that's what it's here to catch.
const V16: Record<string, string> = {
  bodyweight: "++id, &date", water: "++id, date, timestamp", sleep: "++id, &date",
  studyPaths: "++id, createdAt", studyItems: "++id, pathId, order, status", studySessions: "++id, pathId, date",
  fuel: "++id, date, odometer", settings: "&key", schedules: "++id, time, active",
  scheduleLogs: "++id, scheduleId, date, [scheduleId+date]", meals: "++id, date",
  exercises: "++id, name, primaryMuscle, isCustom", workoutDays: "++id, order",
  dayExercises: "++id, dayId, exerciseId, order", weekSchedule: "++id, &weekday, dayId",
  workoutSets: "++id, sessionId, date, exerciseId, exerciseName, [exerciseName+date]",
  goalDays: "++id, date", dayPhotos: "++id, &date", streakFreezes: "++id, &date, weekKey",
  quotes: "++id, category, isFavorite, createdAt", bodyMeasurements: "++id, date, metric, [metric+date]",
  mealTemplates: "++id, name, createdAt", achievements: "&id, unlockedAt, seen",
  workoutSessions: "++id, date, weekKey, dayId, [date+dayId]",
  foods: "++id, name, category, favorite, isCustom, createdAt", mealTemplateItems: "++id, templateId, order",
  usageHistory: "&key, updatedAt", xpEvents: "++id, action, weekKey, createdAt",
  tasks: "++id, listId, status, date, priority, recurringRuleId, createdAt, googleEventId",
  taskLists: "&id, order", recurringRules: "++id, active", cosmeticUnlocks: "&id, unlockedAt, seen",
  googleSyncOutbox: "++id, googleEventId", workoutPlans: "++id, isBuiltIn, updatedAt",
  expenseCategories: "&id, order", expenseItems: "++id, categoryId, favorite",
  expenses: "++id, date, categoryId, createdAt", categoryBudgets: "&categoryId",
  habits: "++id, active, order", habitLogs: "++id, habitId, date, [habitId+date]", arcDays: "&date",
};

const T0 = new Date("2026-12-20T18:00:00").getTime();
const ROWS: Record<string, object[]> = {
  exercises: [
    { id: 1, name: "Flat Barbell Bench Press", primaryMuscle: "chest", secondaryMuscles: ["triceps"], equipment: "barbell", isCustom: 0 },
    { id: 2, name: "Pull-Up", primaryMuscle: "back", secondaryMuscles: ["biceps"], equipment: "bodyweight", isCustom: 0 },
  ],
  workoutDays: [{ id: 1, name: "Push", muscles: ["chest"], order: 0 }],
  dayExercises: [
    { id: 1, dayId: 1, exerciseId: 1, order: 0, sets: 3, repLow: 8, repHigh: 12, weightKg: 40, restSec: 90 },
    { id: 2, dayId: 1, exerciseId: 2, order: 1, sets: 3, repLow: 6, repHigh: 10, weightKg: 0, restSec: 90 },
  ],
  weekSchedule: [{ id: 1, weekday: 0, dayId: 1 }],
  workoutSessions: [{ id: 7, date: "2026-12-20", weekKey: "2026-W51", dayId: 1, createdAt: T0, notes: "felt strong", skipped: [2] }],
  workoutSets: [1, 2, 3].map((i) => ({
    id: i, sessionId: 7, date: "2026-12-20", exerciseId: 1, exerciseName: "Flat Barbell Bench Press", setIndex: i,
    weightKg: 60, reps: 12, e1rm: 84, isPR: i === 1, createdAt: T0 + i * 1000, ...(i === 3 ? { dropStages: [{ weightKg: 40, reps: 10 }] } : {}),
  })),
  bodyweight: [{ id: 1, date: "2026-12-19", kg: 71.5 }],
  // The Winter Arc is out of the app, but what was logged in it has to stay.
  arcDays: [{ date: "2026-12-19", kind: "done", at: T0, drill: "burpees", reps: 40 }, { date: "2026-12-20", kind: "reserve", at: T0 }],
  settings: [{ key: "arcJoined", value: "2026-11-02" }, { key: "gymFocusMode", value: 0 }, { key: "name", value: "Test lifter" }],
  usageHistory: [{ key: "weight:1", value: 60, updatedAt: T0 }],
  meals: [{ id: 1, date: "2026-12-20", time: "13:00", name: "Rice", mealType: "lunch", protein: 10, calories: 400 }],
};

let app: typeof import("../src/db/db.ts");
let session: typeof import("../src/features/gym/session.ts");

before(async () => {
  const old = new Dexie("zenith");
  old.version(16).stores(V16);
  await old.open();
  for (const [table, rows] of Object.entries(ROWS)) await old.table(table).bulkAdd(rows);
  old.close();
  app = await import("../src/db/db.ts");
  session = await import("../src/features/gym/session.ts");
});

test("a database from the last release opens with every row as it was", async () => {
  await app.db.open();
  assert.equal(app.db.verno, app.SCHEMA_VERSION);
  assert.deepEqual(new Set(app.db.tables.map((t) => t.name)), new Set([...Object.keys(V16), "readiness"]));
  for (const [table, rows] of Object.entries(ROWS)) assert.deepEqual(await app.db.table(table).toArray(), rows, table);
});

test("its history drives today's targets", async () => {
  const w = await session.loadWorkout(1);
  assert.equal(w?.day.name, "Push");
  assert.equal(w?.slots.get(1)?.last.length, 3);
  assert.equal(w?.prevVolume, 60 * 12 * 3 + 40 * 10);
});

test("a pull-up at 0 kg logs, counts the lifter, and can be a record", async () => {
  const id = await session.ensureSession(1);
  const first = await session.logSet(id, { exerciseId: 2, setIndex: 1, weightKg: 0, reps: 8 });
  assert.deepEqual([first.bwKg, first.isPR], [71.5, true]);
  // A double tap is one set.
  assert.equal((await session.logSet(id, { exerciseId: 2, setIndex: 1, weightKg: 0, reps: 8 })).id, first.id);
  assert.equal(await app.db.workoutSets.where({ sessionId: id }).count(), 1);
  assert.equal((await session.loadWorkout(1))?.volume, 572);
});

test("deleting a record hands it to the next best, and undo gives it back", async () => {
  const id = await session.ensureSession(1);
  const second = await session.logSet(id, { exerciseId: 2, setIndex: 2, weightKg: 0, reps: 8 });
  assert.equal(second.isPR, false);
  const first = (await app.db.workoutSets.where({ sessionId: id }).sortBy("setIndex"))[0];
  await session.deleteSet(first.id!);
  assert.equal((await app.db.workoutSets.get(second.id!))?.isPR, true);
  await session.restoreSet(first);
  assert.equal((await app.db.workoutSets.get(second.id!))?.isPR, false);
});

test("old bodyweight sets get the lifter's weight once, and only where it's clear", async () => {
  const at = T0 - 7 * 864e5;
  const old = (id: number, weightKg: number, e1rm: number) => ({ id, sessionId: 6, date: "2026-12-13", exerciseId: 2, exerciseName: "Pull-Up", setIndex: id - 90, weightKg, reps: 6, e1rm, isPR: true, createdAt: at + id });
  await app.db.workoutSets.bulkAdd([old(91, 5, 6), old(92, 72, 86.4)]); // 5 kg on the belt; own bodyweight typed in
  assert.equal(await session.weighOldSets(), 1);
  assert.equal(await session.weighOldSets(), 0);
  const [added, typed] = await app.db.workoutSets.bulkGet([91, 92]);
  assert.deepEqual([added?.weightKg, added?.reps, added?.bwKg, added?.e1rm], [5, 6, 71.5, 91.8]);
  assert.deepEqual([typed?.weightKg, typed?.bwKg, typed?.e1rm], [72, undefined, 86.4]);
  await app.db.workoutSets.bulkDelete([91, 92]);
});

test("a deleted workout comes back whole", async () => {
  const before = await app.db.workoutSets.where({ sessionId: 7 }).toArray();
  const snap = await session.deleteSession(7);
  assert.equal(await app.db.workoutSets.where({ sessionId: 7 }).count(), 0);
  await session.restoreSession(snap!);
  assert.deepEqual(await app.db.workoutSets.where({ sessionId: 7 }).toArray(), before);
  assert.equal((await app.db.workoutSessions.get(7))?.notes, "felt strong");
});

test("a backup made by the last release still restores", async () => {
  const backup = JSON.stringify({ version: 16, exportedAt: "2026-12-20T20:00:00.000Z", ...Object.fromEntries(Object.keys(V16).map((t) => [t, ROWS[t] ?? []])) });
  assert.equal(app.peekBackup(backup)?.exportedAt, "2026-12-20T20:00:00.000Z");
  await app.importAll(backup);
  for (const [table, rows] of Object.entries(ROWS)) assert.deepEqual(await app.db.table(table).toArray(), rows, table);
  assert.equal(await app.db.readiness.count(), 0);
});

test("a new backup carries everything, new tables included", async () => {
  await app.db.readiness.put({ date: "2026-12-24", soreness: 1, energy: 2, score: 81, band: "push", at: 1 });
  const json = await app.exportAll();
  await app.db.readiness.clear();
  await app.importAll(json);
  assert.equal((await app.db.readiness.get("2026-12-24"))?.score, 81);
});

test("a file that isn't a backup changes nothing", async () => {
  await assert.rejects(app.importAll(JSON.stringify({ days: [] })));
  assert.equal(await app.db.workoutSets.count(), 3);
});
