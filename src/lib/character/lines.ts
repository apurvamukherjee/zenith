import type { PoseId } from "./body";
import type { Mood } from "./head";

// What the character says and how it stands, worked out from the day so far.
// One person talking to one friend: short, first person, never a scolding.

export interface Say { line: string; mood: Mood; pose: PoseId }

export interface HomeMoment {
  hour: number; streak: number; score: number; logged: boolean;
  /** Today's workout: its name, or null on a rest day, or undefined while loading. */
  day: string | null | undefined; doneSets: number; totalSets: number; finished: boolean;
  waterBehind: boolean;
  /** Changes once a day, so the line doesn't flicker between two on every visit. */
  seed: number;
}

const pick = <T,>(list: readonly T[], seed: number): T => list[Math.abs(seed) % list.length];
const sets = (n: number) => (n === 1 ? "1 set" : `${n} sets`);

export function homeLine(m: HomeMoment): Say {
  const night = m.hour >= 23 || m.hour < 5;
  if (m.score >= 100) return { line: "Everything's done. Take the win, you earned it.", mood: "grin", pose: "victory" };
  if (m.doneSets > 0 && !m.finished) return { line: `${sets(m.totalSets - m.doneSets)} to go. Don't leave me here mid-workout!`, mood: "fired", pose: "guard" };
  if (m.finished) return { line: pick([`${m.day} is done! Now eat. That's the other half.`, "That was a good one. I felt it too."], m.seed), mood: "grin", pose: night ? "stand" : "victory" };
  if (night) return { line: "Go to bed. I'll still be here in the morning.", mood: "tired", pose: "stand" };
  if (m.hour >= 18 && !m.logged && m.streak > 2) return { line: `${m.streak} days in a row. One small thing keeps it alive.`, mood: "focus", pose: "crossed" };
  if (m.day === null) return { line: pick(["Rest day. Growing counts as training.", "Nothing to lift today. Let's walk instead?"], m.seed), mood: "calm", pose: m.seed % 2 ? "peace" : "rest" };
  if (m.waterBehind && m.hour >= 12) return { line: "I'm parched. Drink some water with me?", mood: "tired", pose: "stand" };
  if (m.streak === 0 && !m.logged) return { line: "Day one. Everyone strong has had this day.", mood: "grin", pose: "peace" };
  if (m.day) {
    if (m.hour < 12) return { line: pick([`${m.day} today. I've already warmed up.`, `${m.day} day. Eat something first, okay?`], m.seed), mood: "smirk", pose: "crossed" };
    return { line: pick([`${m.day} is still waiting. A short one counts too.`, `Ready when you are. It's ${m.day} today.`], m.seed), mood: "focus", pose: m.seed % 2 ? "guard" : "curl" };
  }
  return { line: "Hey, you're back. What first?", mood: "grin", pose: "peace" };
}

/** On Train: arms folded before the first set, lifting during one, hands on knees between. */
export function trainStance(m: { doneSets: number; finished: boolean; resting: boolean; record: boolean }): Omit<Say, "line"> {
  if (m.finished) return { mood: "grin", pose: "victory" };
  if (m.record) return { mood: "fired", pose: "power" };
  if (m.resting) return { mood: "tired", pose: "rest" };
  if (m.doneSets === 0) return { mood: "smirk", pose: "crossed" };
  return { mood: "focus", pose: "curl" };
}
