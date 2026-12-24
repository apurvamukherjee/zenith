import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import type { DropStageDto, Effort, WorkoutDayDto, WorkoutSessionDto, WorkoutSetDto } from "../../db/types";
import { bestScore, estimate1RM, prFlagChanges, prScore, setLoad, volumeLoad } from "../../lib/workout.utils";
import { bodyLoad } from "../../lib/training/exercise";
import { blockInfo, type BlockInfo } from "../../lib/training/block";
import { todayKey, weekKey } from "../../lib/date.utils";
import { hapticLight, hapticSuccess } from "../../lib/haptics";
import { DEFAULTS } from "../../hooks/useSettings";
import { withTodaysChanges } from "./groupExercises";
import { buildToday, openSets, type Slot, type TodayWorkout } from "./todayWorkout";

// Reads and writes for the workout in progress. Everything that touches a
// logged set goes through here so e1RM, PR flags and the session's own numbers
// can't drift apart.

// ---- Which session ----

/** A session belongs to the day it started: training past midnight stays on it this long. */
const CARRY_OVER_MS = 4 * 60 * 60 * 1000;

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayKey(d);
}

/** Yesterday's session for this day, if it's still being trained right now. */
async function carriedOver(dayId?: number): Promise<WorkoutSessionDto | undefined> {
  const rows = await db.workoutSessions.where("date").equals(yesterdayKey())
    .filter((s) => !s.finishedAt && (dayId === undefined || s.dayId === dayId)).toArray();
  for (const s of rows.reverse()) {
    const last = Math.max(0, ...(await db.workoutSets.where({ sessionId: s.id }).toArray()).map((x) => x.createdAt));
    if (Date.now() - last < CARRY_OVER_MS) return s;
  }
  return undefined;
}

async function sessionFor(dayId: number): Promise<WorkoutSessionDto | undefined> {
  return (await db.workoutSessions.where({ date: todayKey(), dayId }).first()) ?? carriedOver(dayId);
}

/**
 * The day to show: the one already being trained, whichever day of the plan it
 * is, else what the week has scheduled. Null means rest.
 */
export async function currentDayId(): Promise<number | null> {
  const today = await db.workoutSessions.where("date").equals(todayKey()).reverse().sortBy("createdAt");
  for (const s of today) {
    if (s.finishedAt || await db.workoutSets.where({ sessionId: s.id }).count()) return s.dayId;
  }
  const late = await carriedOver();
  if (late) return late.dayId;
  return (await db.weekSchedule.where({ weekday: new Date().getDay() }).first())?.dayId || null;
}

export async function ensureSession(dayId: number): Promise<number> {
  // One rw transaction so two fast first-set taps can't both miss the lookup
  // and create two sessions for the same day (sets would split between them).
  return db.transaction("rw", db.workoutSessions, db.workoutSets, db.workoutDays, async () => {
    const existing = await sessionFor(dayId);
    if (existing?.id) return existing.id;
    const dayName = (await db.workoutDays.get(dayId))?.name;
    return db.workoutSessions.add({ date: todayKey(), weekKey: weekKey(), dayId, dayName, createdAt: Date.now() });
  });
}

// ---- The whole picture ----

export interface LoadedWorkout extends TodayWorkout {
  day: WorkoutDayDto;
  session?: WorkoutSessionDto;
  sets: WorkoutSetDto[];
  /** What this day moved last time, or null the first time. */
  prevVolume: number | null;
  block: BlockInfo | null;
}

async function settingsFor<K extends keyof typeof DEFAULTS>(...keys: K[]): Promise<Pick<typeof DEFAULTS, K>> {
  const rows = await db.settings.bulkGet(keys);
  return Object.fromEntries(keys.map((k, i) => [k, rows[i]?.value ?? DEFAULTS[k]])) as Pick<typeof DEFAULTS, K>;
}

export async function loadWorkout(dayId: number): Promise<LoadedWorkout | null> {
  const [day, plan, session] = await Promise.all([
    db.workoutDays.get(dayId), db.dayExercises.where({ dayId }).sortBy("order"), sessionFor(dayId),
  ]);
  if (!day) return null;
  const date = session?.date ?? todayKey();
  const inPlay = [...new Set(withTodaysChanges(plan, session).map((p) => p.exerciseId))];
  const [library, rows, earlier, ready, s] = await Promise.all([
    db.exercises.bulkGet(inPlay),
    db.workoutSets.where("exerciseId").anyOf(inPlay).toArray(),
    db.workoutSessions.where({ dayId }).filter((x) => x.date < date).toArray(),
    db.readiness.get(date),
    settingsFor("dumbbellStepKg", "barKg", "blockStart", "blockWeeks"),
  ]);
  // Includes sets of exercises that were swapped out part-way: still work done.
  const sets = session?.id ? await db.workoutSets.where({ sessionId: session.id }).sortBy("setIndex") : [];
  const before = earlier.sort((a, b) => b.date.localeCompare(a.date))[0];
  const prevSets = before?.id ? await db.workoutSets.where({ sessionId: before.id }).toArray() : [];
  const block = blockInfo(String(s.blockStart), Number(s.blockWeeks), date);

  const built = buildToday({
    plan, session, sets,
    past: rows.filter((r) => r.sessionId !== session?.id && r.date <= date),
    library: library.filter((e) => e !== undefined),
    date, readiness: ready?.band, deload: block?.phase === "deload",
    dumbbellStep: Number(s.dumbbellStepKg), barKg: Number(s.barKg),
  });
  const loaded = { ...built, day, session, sets, block, prevVolume: prevSets.length ? volumeLoad(prevSets) : null };
  recent.set(dayId, { on: todayKey(), loaded });
  return loaded;
}

// The last answer for each day, so coming back to Train paints straight away and
// the query below only has to confirm it.
const recent = new Map<number, { on: string; loaded: LoadedWorkout }>();
let recentDay: { on: string; id: number | null } | undefined;

/** Undefined while loading, null for a rest day (or a day that no longer exists). */
export function useWorkout(dayId: number | null | undefined): LoadedWorkout | null | undefined {
  const date = todayKey(); // re-runs when the page is still open the next morning
  return useLiveQuery(
    async () => (dayId === undefined ? undefined : dayId === null ? null : loadWorkout(dayId)),
    [dayId, date],
    dayId && recent.get(dayId)?.on === date ? recent.get(dayId)!.loaded : undefined,
  );
}

/** What each exercise of a plan day asks for next time, by dayExercise id. Today's own changes don't count here. */
export function usePlanSlots(dayId: number): Map<number, Slot> | undefined {
  const date = todayKey();
  return useLiveQuery(async () => {
    const plan = await db.dayExercises.where({ dayId }).sortBy("order");
    const ids = [...new Set(plan.map((p) => p.exerciseId))];
    const [library, past, s] = await Promise.all([
      db.exercises.bulkGet(ids), db.workoutSets.where("exerciseId").anyOf(ids).toArray(), settingsFor("dumbbellStepKg", "barKg"),
    ]);
    return buildToday({
      plan, sets: [], past, library: library.filter((e) => e !== undefined), date,
      dumbbellStep: Number(s.dumbbellStepKg), barKg: Number(s.barKg),
    }).slots;
  }, [dayId, date]);
}

export function useCurrentDayId(): number | null | undefined {
  const date = todayKey();
  return useLiveQuery(async () => {
    const id = await currentDayId();
    recentDay = { on: date, id };
    return id;
  }, [date], recentDay?.on === date ? recentDay.id : undefined);
}

// ---- Sets ----

export interface SetInput {
  exerciseId: number; setIndex: number; weightKg: number; reps: number;
  effort?: Effort;
  // Drop set: additional weight-drop stages performed right after the primary
  // weightKg/reps above, no rest between. PR/e1RM are still computed off the
  // primary (top) weight, the number that matters for strength.
  dropStages?: DropStageDto[];
}

/** Kilos, or 0 if none was ever logged. */
export async function latestBodyweight(): Promise<number> {
  return (await db.bodyweight.orderBy("date").last())?.kg ?? 0;
}

async function toRow(session: WorkoutSessionDto, s: SetInput, bodyKg: number): Promise<WorkoutSetDto> {
  const ex = await db.exercises.get(s.exerciseId);
  const bwKg = bodyLoad(ex, bodyKg);
  return {
    ...s, ...(bwKg === undefined ? {} : { bwKg }),
    sessionId: session.id!, date: session.date, exerciseName: ex?.name ?? "Exercise",
    e1rm: estimate1RM(setLoad({ weightKg: s.weightKg, bwKg }), s.reps), isPR: false, createdAt: Date.now(),
  };
}

const MAX_SESSION_MIN = 300; // past this somebody forgot a set and logged it later

// First set to last set, kept on the row so history doesn't have to recompute it.
async function stampDuration(sessionId: number) {
  const at = (await db.workoutSets.where({ sessionId }).toArray()).map((s) => s.createdAt);
  const durationMin = at.length > 1 ? Math.round((Math.max(...at) - Math.min(...at)) / 60_000) : 0;
  await db.workoutSessions.update(sessionId, { durationMin: durationMin > 0 && durationMin < MAX_SESSION_MIN ? durationMin : undefined });
}

/** Under half a bodyweight can only be what was added. Nearer a whole one, people were typing their own weight in. */
const ADDED_AT_MOST = 0.5;

/**
 * Bodyweight sets logged before Zenith counted the lifter only hold the added
 * kilos. Give them the bodyweight from around that day, so old and new sets sit
 * on one scale. What was typed never changes, and rows that could mean either
 * thing are left alone. Safe to run any number of times.
 */
export async function weighOldSets(): Promise<number> {
  return db.transaction("rw", SET_TABLES, async () => {
    const weights = await db.bodyweight.orderBy("date").toArray();
    if (!weights.length) return 0;
    const lifts = (await db.exercises.toArray()).filter((e) => bodyLoad(e, 1) === 1);
    const old = await db.workoutSets.where("exerciseId").anyOf(lifts.map((e) => e.id!)).filter((s) => !s.bwKg).toArray();
    const changes = old.flatMap((s) => {
      const bwKg = (weights.filter((w) => w.date <= s.date).pop() ?? weights[0]).kg;
      return s.weightKg >= bwKg * ADDED_AT_MOST ? []
        : [{ key: s.id!, changes: { bwKg, e1rm: estimate1RM(setLoad({ weightKg: s.weightKg, bwKg }), s.reps) } }];
    });
    if (!changes.length) return 0;
    await db.workoutSets.bulkUpdate(changes);
    await refreshAfter(old);
    return changes.length;
  });
}

const SET_TABLES = [db.workoutSets, db.workoutSessions, db.exercises, db.bodyweight];

export async function logSet(sessionId: number, input: SetInput): Promise<WorkoutSetDto> {
  const set = await db.transaction("rw", SET_TABLES, async () => {
    const session = await db.workoutSessions.get(sessionId);
    if (!session) throw new Error("That workout no longer exists");
    const exSets = await db.workoutSets.where({ exerciseId: input.exerciseId }).toArray();
    // A double tap lands here twice with the same index: one set, not two.
    const twin = exSets.find((s) => s.sessionId === sessionId && s.setIndex === input.setIndex);
    if (twin) return twin;
    const row = await toRow(session, input, await latestBodyweight());
    row.isPR = prScore(row) > bestScore(exSets);
    row.id = await db.workoutSets.add(row);
    await stampDuration(sessionId);
    return row;
  });
  if (set.isPR) hapticSuccess(); else hapticLight();
  return set;
}

/** Log every open set of these slots at its suggested numbers, in one write. */
export async function completeSlots(sessionId: number, slots: readonly Slot[]): Promise<number> {
  return db.transaction("rw", SET_TABLES, async () => {
    const session = await db.workoutSessions.get(sessionId);
    if (!session) return 0;
    const bodyKg = await latestBodyweight();
    const rows: WorkoutSetDto[] = [];
    for (const slot of slots) {
      // Not counted as PRs: nobody watched these happen.
      for (const s of openSets(slot)) rows.push(await toRow(session, { ...s, exerciseId: slot.plan.exerciseId }, bodyKg));
    }
    if (rows.length) await db.workoutSets.bulkAdd(rows);
    return rows.length;
  });
}

// Re-derive PR flags for one exercise's sets logged at/after `from`, in the
// same transaction as the write that invalidated them (see prFlagChanges).
async function refreshPRFlags(exerciseId: number, from: number) {
  const sets = await db.workoutSets.where({ exerciseId }).toArray();
  const changes = prFlagChanges(sets, from);
  if (changes.length) await db.workoutSets.bulkUpdate(changes.map(({ id, isPR }) => ({ key: id, changes: { isPR } })));
}

// Deleting a PR set hands the record back to whichever later set now beats
// everything before it; deleting a big set can make a later one a PR.
export async function deleteSet(id: number) {
  await db.transaction("rw", SET_TABLES, async () => {
    const set = await db.workoutSets.get(id);
    if (!set) return;
    await db.workoutSets.delete(id);
    await refreshPRFlags(set.exerciseId, set.createdAt);
    await stampDuration(set.sessionId);
  });
}

// Undo for a delete: re-adds the exact row (same setIndex/e1rm/createdAt),
// then replays PR flags so the ones deleteSet moved go back.
export async function restoreSet(set: WorkoutSetDto) {
  const { id: _id, ...row } = set;
  await db.transaction("rw", SET_TABLES, async () => {
    await db.workoutSets.add(row);
    await refreshPRFlags(row.exerciseId, row.createdAt);
    await stampDuration(row.sessionId);
  });
}

// Correct an already-logged set (wrong weight/reps entered in the moment).
// Recomputes e1RM, then replays PR flags from this set onward so editing can
// create or revoke a PR here AND on every set logged after it.
export async function updateSet(
  id: number, patch: Partial<Pick<WorkoutSetDto, "weightKg" | "reps" | "dropStages" | "effort">>,
): Promise<void> {
  await db.transaction("rw", db.workoutSets, async () => {
    const old = await db.workoutSets.get(id);
    if (!old) return;
    const next = { ...old, ...patch };
    await db.workoutSets.update(id, { ...patch, e1rm: estimate1RM(setLoad(next), next.reps) });
    if (patch.weightKg !== undefined || patch.reps !== undefined) await refreshPRFlags(old.exerciseId, old.createdAt);
  });
}

// ---- The session row ----

/** Today-only changes: order, skips, swaps, set counts, extras. Never written back to the plan. */
export async function patchSession(
  sessionId: number, patch: Partial<Pick<WorkoutSessionDto, "todayOrder" | "skipped" | "swaps" | "setCounts" | "added" | "notes" | "finishedAt">>,
): Promise<void> {
  await db.workoutSessions.update(sessionId, patch);
}

/** A whole workout, kept so its delete can be undone. */
export interface SessionSnapshot { session: WorkoutSessionDto; sets: WorkoutSetDto[] }

export async function deleteSession(sessionId: number): Promise<SessionSnapshot | null> {
  return db.transaction("rw", SET_TABLES, async () => {
    const session = await db.workoutSessions.get(sessionId);
    if (!session) return null;
    const sets = await db.workoutSets.where({ sessionId }).toArray();
    await db.workoutSets.bulkDelete(sets.map((s) => s.id!));
    await db.workoutSessions.delete(sessionId);
    await refreshAfter(sets);
    return { session, sets };
  });
}

export async function restoreSession({ session, sets }: SessionSnapshot): Promise<void> {
  await db.transaction("rw", SET_TABLES, async () => {
    await db.workoutSessions.put(session);
    await db.workoutSets.bulkPut(sets);
    await refreshAfter(sets);
  });
}

async function refreshAfter(sets: readonly WorkoutSetDto[]) {
  const from = new Map<number, number>();
  for (const s of sets) from.set(s.exerciseId, Math.min(from.get(s.exerciseId) ?? Infinity, s.createdAt));
  for (const [exerciseId, at] of from) await refreshPRFlags(exerciseId, at);
}

// Backfill: log an entire missed session for a past date, using the day's
// planned sets/reps/weight as the recorded values (quick one-tap recovery
// for "I trained but forgot to log it").
export async function backfillSession(date: string, dayId: number): Promise<number> {
  return db.transaction("rw", [...SET_TABLES, db.dayExercises, db.workoutDays], async () => {
    const plan = await db.dayExercises.where({ dayId }).sortBy("order");
    // Stamped on the day it happened, not the minute it was filled in: PR
    // replay and the night-owl badge both read createdAt.
    const at = new Date(`${date}T18:00:00`).getTime();
    const dayName = (await db.workoutDays.get(dayId))?.name;
    const session: WorkoutSessionDto = { date, weekKey: weekKey(date), dayId, dayName, createdAt: at, notes: "Backfilled", finishedAt: at };
    session.id = await db.workoutSessions.add(session);
    const bodyKg = await latestBodyweight();
    const rows: WorkoutSetDto[] = [];
    for (const p of plan) {
      const reps = Math.round((p.repLow + p.repHigh) / 2);
      for (let setIndex = 1; setIndex <= p.sets; setIndex++) {
        rows.push({ ...await toRow(session, { exerciseId: p.exerciseId, setIndex, weightKg: p.weightKg, reps }, bodyKg), createdAt: at });
      }
    }
    await db.workoutSets.bulkAdd(rows);
    return session.id;
  });
}
