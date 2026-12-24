import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import type { MuscleGroup, TaskDto, TaskListDto, WorkoutDayDto } from "../../db/types";
import { muscleLoad } from "../gym/muscleLoad";
import { currentDayId, loadWorkout } from "../gym/session";
import { suggestSet } from "../gym/todayWorkout";
import { fmtLoadKg } from "../../lib/workout.utils";
import { computeTodayScore } from "../../lib/todayScore";
import { computeUnifiedStreak, isFreezeAvailable } from "../../lib/streak.utils";
import { computeScoresForMonth, type DayMetrics } from "../../lib/dayScore";
import { lastNDates, todayKey } from "../../lib/date.utils";

// Home stays mounted for hours on a phone; time-of-day copy, the agenda's
// "now" line and the pace math all need a tick, not just data changes.
export function useClock(ms = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export function useSetsTodayCount() {
  const date = todayKey();
  return useLiveQuery(() => db.workoutSets.where("date").equals(date).count(), [date]) ?? 0;
}

// computeTodayScore only reads Dexie, so wrapping it in a live query keeps the
// ring current on every meal/sleep/set write — not just the water writes the
// old effect-based version happened to depend on. Undefined while loading.
export function useTodayScore(waterGoal: number, proteinTarget: number) {
  return useLiveQuery(() => computeTodayScore(waterGoal, proteinTarget), [waterGoal, proteinTarget]);
}

export function useStreak() {
  return useLiveQuery(() => computeUnifiedStreak(), []) ?? 0;
}

export function useFreezeAvailable() {
  const today = todayKey();
  return useLiveQuery(() => isFreezeAvailable(today), [today]) ?? false;
}

export interface WeekDot extends DayMetrics { date: string; isToday: boolean }

export function useLast7(waterGoal: number, proteinTarget: number): WeekDot[] {
  const dates = lastNDates(7);
  const today = dates[dates.length - 1];
  return useLiveQuery(async () => {
    const map = await computeScoresForMonth(dates, waterGoal, proteinTarget);
    return dates.map((date) => {
      const m = map.get(date);
      return {
        date, isToday: date === today,
        score: m?.score ?? 0, hasAny: m?.hasAny ?? false, waterPct: m?.waterPct ?? 0,
        sessionDone: m?.sessionDone ?? false, sleepLogged: m?.sleepLogged ?? false, proteinPct: m?.proteinPct ?? 0,
      };
    });
  }, [today, waterGoal, proteinTarget]) ?? [];
}

export interface TrainingToday {
  day: WorkoutDayDto | null;
  /** The day's picked muscles plus whatever its exercises work. */
  muscles: MuscleGroup[];
  exercises: number;
  totalSets: number;
  doneSets: number;
  minutesLeft: number;
  finished: boolean;
  volume: number;
  /** What the next set asks for, e.g. "Bench Press, 62.5 kg × 8". */
  nextSet: { name: string; load: string } | null;
  /** Next scheduled training day when today is rest. */
  next: { name: string; weekday: number } | null;
}

const RESTING: Omit<TrainingToday, "next"> = {
  day: null, muscles: [], exercises: 0, totalSets: 0, doneSets: 0, minutesLeft: 0, finished: false, volume: 0, nextSet: null,
};

// The same workout Train shows, so the card can't disagree with the page:
// skips, swaps and a day picked off-schedule all count here too.
export function useTrainingToday(): TrainingToday | undefined {
  const date = todayKey();
  return useLiveQuery(async () => {
    const dayId = await currentDayId();
    const w = dayId ? await loadWorkout(dayId) : null;
    if (!w) {
      const wd = new Date().getDay();
      const schedule = await db.weekSchedule.toArray();
      for (let i = 1; i <= 7; i++) {
        const weekday = (wd + i) % 7;
        const id = schedule.find((s) => s.weekday === weekday)?.dayId;
        const d = id ? await db.workoutDays.get(id) : undefined;
        if (d) return { ...RESTING, next: { name: d.name, weekday } };
      }
      return { ...RESTING, next: null };
    }
    const slots = [...w.slots.values()];
    const n = w.next;
    const s = n && suggestSet(n.slot, n.setIndex);
    return {
      day: w.day, muscles: muscleLoad(w.day.muscles, slots.map((x) => x.plan), slots.map((x) => x.ex)).hot,
      exercises: slots.length, totalSets: w.totalSets, doneSets: w.doneSets, minutesLeft: w.minutesLeft, finished: w.finished, volume: w.volume,
      nextSet: n && s ? { name: n.slot.ex.name, load: `${fmtLoadKg(s.weightKg, n.slot.bodyweight)} × ${s.reps}` } : null,
      next: null,
    };
  }, [date]);
}

export function useTodayMacros() {
  const date = todayKey();
  return useLiveQuery(async () => {
    const meals = await db.meals.where({ date }).toArray();
    return meals.reduce(
      (a, m) => ({ protein: a.protein + m.protein, carbs: a.carbs + (m.carbsG ?? 0), fat: a.fat + (m.fatG ?? 0), kcal: a.kcal + m.calories }),
      { protein: 0, carbs: 0, fat: 0, kcal: 0 },
    );
  }, [date]) ?? { protein: 0, carbs: 0, fat: 0, kcal: 0 };
}

export function useLastSleep() {
  return useLiveQuery(() => db.sleep.orderBy("date").last(), []);
}

export function useStudyToday() {
  const date = todayKey();
  return useLiveQuery(async () => {
    const [sessions, items] = await Promise.all([
      db.studySessions.where("date").equals(date).toArray(),
      db.studyItems.where("status").notEqual("done").sortBy("order"),
    ]);
    return { minutes: sessions.reduce((s, x) => s + x.minutes, 0), next: items[0]?.title ?? null };
  }, [date]) ?? { minutes: 0, next: null };
}

export interface AgendaItem extends TaskDto { list?: TaskListDto }

export function useTodayAgenda() {
  const date = todayKey();
  return useLiveQuery(async () => {
    const [rows, lists] = await Promise.all([
      db.tasks.where("date").equals(date).toArray(),
      db.taskLists.toArray(),
    ]);
    const byId = new Map(lists.map((l) => [l.id, l]));
    return rows
      .filter((r) => r.status !== "cancelled")
      .map((r): AgendaItem => ({ ...r, list: byId.get(r.listId) }))
      .sort((a, b) => (a.allDay ? "" : a.time ?? "99:99").localeCompare(b.allDay ? "" : b.time ?? "99:99"));
  }, [date]);
}
