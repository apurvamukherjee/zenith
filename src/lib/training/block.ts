// A training block: a few weeks of building, then a planned light week. The
// whole state is a start date and a length, so nothing can drift out of sync.

export interface BlockInfo {
  week: number;
  weeks: number;
  phase: "build" | "deload" | "done";
  /** Reps to leave in the tank on working sets this week. */
  rir: number;
}

export const BLOCK_LENGTHS = [4, 5, 6, 8] as const;

const dayMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));

/** null when no block is running, or it starts in the future. */
export function blockInfo(start: string, weeks: number, today: string): BlockInfo | null {
  if (!start || weeks < 2) return null;
  const days = Math.round((dayMs(today) - dayMs(start)) / 86_400_000);
  if (days < 0) return null;
  const week = Math.floor(days / 7) + 1;
  if (week > weeks) return { week: weeks, weeks, phase: "done", rir: 2 };
  if (week === weeks) return { week, weeks, phase: "deload", rir: 4 };
  // 3 in reserve in week one, down to 1 in the last hard week.
  const build = weeks - 1;
  const rir = build === 1 ? 2 : Math.round(3 - (2 * (week - 1)) / (build - 1));
  return { week, weeks, phase: "build", rir };
}
