// Today's target for one exercise: how much, how many, and why. Double
// progression (fill the rep range, then add weight) with the exceptions a good
// training partner would make: a layoff, a run of missed reps, a sore morning,
// a deload week. Pure, so the rules live in the tests.

export interface PastSet { setIndex: number; weightKg: number; reps: number; effort?: "easy" | "good" | "hard" | "failed" }
export interface PastSession { date: string; sets: PastSet[] }

export type Move =
  | "start"   // never logged: the plan's own numbers
  | "up"      // earned more weight
  | "reps"    // same weight, one more rep
  | "hold"    // repeat last time on purpose
  | "down"    // missed twice, reset
  | "return"  // coming back from a layoff
  | "ease"    // readiness said back off
  | "deload"; // planned light week

export interface Target {
  sets: number;
  weightKg: number;
  /** One entry per set. */
  reps: number[];
  move: Move;
  why: string;
}

export interface CoachInput {
  plan: { sets: number; repLow: number; repHigh: number; weightKg: number };
  /** This exercise only, newest first, today excluded. */
  history: readonly PastSession[];
  /** Smallest sensible jump for the equipment. */
  step: number;
  /** YYYY-MM-DD */
  today: string;
  deload?: boolean;
  /** From the readiness check-in: hold = no jumps today, ease = back off. */
  readiness?: "push" | "steady" | "hold" | "ease";
  /** Bodyweight lifts may sit at or below 0 added kg. */
  bodyweight?: boolean;
}

const LAYOFF_DAYS = 14;
const LONG_LAYOFF_DAYS = 28;

const dayMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const daysBetween = (a: string, b: string) => Math.round((dayMs(b) - dayMs(a)) / 86_400_000);
const clean = (kg: number) => Math.round(kg * 100) / 100;
const fill = (n: number, v: (i: number) => number) => Array.from({ length: Math.max(1, n) }, (_, i) => v(i));

/** The session's working weight and the sets done at (about) it. Ramp-up sets don't count. */
function working(s: PastSession): { kg: number; sets: PastSet[] } {
  const kg = Math.max(...s.sets.map((x) => x.weightKg));
  return { kg, sets: s.sets.filter((x) => x.weightKg >= kg - Math.abs(kg) * 0.1).sort((a, b) => a.setIndex - b.setIndex) };
}

// "12, 12, 11", the way you'd say it out loud.
const say = (sets: readonly PastSet[]) => sets.map((s) => s.reps).join(", ");

export function prescribe(input: CoachInput): Target {
  const { plan, step, today, bodyweight, readiness } = input;
  const history = input.history.filter((s) => s.sets.length > 0);
  const last = history[0];
  const lighter = (kg: number, pct: number) => {
    if (bodyweight && kg <= 0) return kg;
    // Always at least one real step down, never below one step.
    const cut = Math.min(kg - step, Math.floor((kg * pct) / step) * step);
    return clean(Math.max(bodyweight ? 0 : Math.min(step, kg), cut));
  };

  if (!last) {
    return {
      sets: plan.sets, weightKg: plan.weightKg, reps: fill(plan.sets, () => plan.repLow), move: "start",
      why: `First time: find a weight you can move for ${plan.repLow} to ${plan.repHigh}.`,
    };
  }

  const w = working(last);
  const lastReps = (i: number) => (w.sets[i] ?? w.sets[w.sets.length - 1]).reps;
  const clamp = (r: number) => Math.min(plan.repHigh, Math.max(1, r));

  if (input.deload) {
    return {
      sets: Math.max(1, Math.ceil(plan.sets / 2)), weightKg: lighter(w.kg, 0.9),
      reps: fill(Math.ceil(plan.sets / 2), () => plan.repLow), move: "deload",
      why: "Deload week: half the sets, lighter, nothing near failure.",
    };
  }

  const gap = daysBetween(last.date, today);
  if (gap >= LAYOFF_DAYS) {
    const long = gap >= LONG_LAYOFF_DAYS;
    return {
      sets: plan.sets, weightKg: lighter(w.kg, long ? 0.8 : 0.9), reps: fill(plan.sets, () => plan.repLow), move: "return",
      why: `${gap} days since the last one. Start ${long ? 20 : 10}% lighter and climb back.`,
    };
  }

  if (readiness === "ease") {
    return {
      sets: Math.max(1, plan.sets - 1), weightKg: lighter(w.kg, 0.9), reps: fill(plan.sets - 1, () => plan.repLow), move: "ease",
      why: "Low readiness: one set fewer and 10% lighter today.",
    };
  }

  // Same weight, first set under the range, two sessions running.
  const prev = history[1] && working(history[1]);
  const missed = (x: { kg: number; sets: PastSet[] }) => x.sets[0].reps < plan.repLow;
  if (missed(w) && prev && missed(prev) && prev.kg <= w.kg && (!bodyweight || w.kg > 0)) {
    return {
      sets: plan.sets, weightKg: lighter(w.kg, 0.9), reps: fill(plan.sets, () => clamp(plan.repLow + 1)), move: "down",
      why: `Under ${plan.repLow} reps twice in a row. Reset 10% and build back.`,
    };
  }

  // One lonely top set doesn't earn a jump when the plan asks for more.
  const enough = w.sets.length >= Math.min(2, plan.sets);
  const topped = enough && w.sets.every((s) => s.reps >= plan.repHigh);
  const cruised = enough && w.sets.every((s) => s.effort === "easy" && s.reps >= plan.repLow);
  if (topped || cruised) {
    if (readiness === "hold") {
      return {
        sets: plan.sets, weightKg: w.kg, reps: fill(plan.sets, () => plan.repHigh), move: "hold",
        why: "You've earned more weight. Take it when you're less sore.",
      };
    }
    return {
      sets: plan.sets, weightKg: clean(w.kg + step), reps: fill(plan.sets, () => plan.repLow), move: "up",
      why: topped ? `Last time ${say(w.sets)}. That's the top of the range, so add ${step} kg.`
        : `Every set felt easy last time. Add ${step} kg.`,
    };
  }

  // One more rep, on the first set that still has room.
  const room = readiness === "hold" ? -1 : fill(plan.sets, lastReps).findIndex((r) => r < plan.repHigh);
  return {
    sets: plan.sets, weightKg: w.kg,
    reps: fill(plan.sets, (i) => clamp(lastReps(i) + (i === room ? 1 : 0))),
    move: room === -1 ? "hold" : "reps",
    why: room === -1 ? "Match last time and keep it clean." : `Last time ${say(w.sets)}. Beat it by one rep.`,
  };
}

/**
 * What to load for one set. The target until today's own sets say otherwise:
 * once you've picked a different weight, or come up short, the next set follows
 * what actually happened.
 */
export function planSet(target: Pick<Target, "weightKg" | "reps">, done: readonly PastSet[], setIndex: number): { weightKg: number; reps: number } {
  const planned = target.reps[Math.min(setIndex, target.reps.length) - 1] ?? 1;
  const last = done.filter((s) => s.setIndex < setIndex).sort((a, b) => b.setIndex - a.setIndex)[0];
  if (!last) return { weightKg: target.weightKg, reps: planned };
  if (last.weightKg !== target.weightKg) return { weightKg: last.weightKg, reps: last.reps };
  return { weightKg: last.weightKg, reps: Math.min(planned, last.reps) };
}

/** True when the best estimated max hasn't moved for `window` sessions. `best` is newest first. */
export function isStalled(best: readonly number[], window = 4): boolean {
  if (best.length <= window) return false;
  return Math.max(...best.slice(0, window)) <= Math.max(...best.slice(window));
}
