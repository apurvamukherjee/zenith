// The morning check-in: two taps plus last night's logged sleep, turned into
// one number and one instruction the coach can act on.

export type Level = 0 | 1 | 2;
export interface ReadinessInput {
  /** 0 fresh, 1 a bit sore, 2 wrecked */
  soreness: Level;
  /** 0 flat, 1 normal, 2 charged */
  energy: Level;
  /** Last night, or null when it wasn't logged. */
  sleepMin: number | null;
  sleepTargetMin: number;
}
export type Band = "push" | "steady" | "hold" | "ease";
export interface Readiness { score: number; band: Band }

const SORE = [30, 18, 4];
const ENERGY = [6, 20, 30];

export function scoreReadiness(i: ReadinessInput): Readiness {
  // Unlogged sleep counts as an average night, not a bad one.
  const slept = i.sleepMin === null || i.sleepTargetMin <= 0 ? 0.7 : Math.min(1, i.sleepMin / i.sleepTargetMin);
  const score = Math.round(slept * 40 + SORE[i.soreness] + ENERGY[i.energy]);
  // Heavy soreness caps the day at "hold" however good the rest looks.
  const band: Band = score < 50 ? "ease" : i.soreness === 2 ? "hold" : score >= 80 ? "push" : "steady";
  return { score, band };
}

export const BAND_COPY: Record<Band, { label: string; line: string }> = {
  push: { label: "Push it", line: "Everything's on your side. Chase the top of every range." },
  steady: { label: "On plan", line: "Normal day. Run the plan as written." },
  hold: { label: "Hold", line: "Sore, so no weight jumps today. Match last time." },
  ease: { label: "Back off", line: "One set fewer and 10% lighter on everything." },
};
