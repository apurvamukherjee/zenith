// Plates, bars and warm-ups: the arithmetic you'd otherwise do in your head
// between sets.

export interface PlateStack { kg: number; count: number }
export interface BarLoad {
  /** Heaviest first, per side of the bar. */
  perSide: PlateStack[];
  /** What the bar weighs once loaded. Under `targetKg` when the plates can't make it. */
  totalKg: number;
  exact: boolean;
}

const g = (kg: number) => Math.round(kg * 1000); // work in grams: 1.25 kg plates break float maths

/**
 * Greedy per-side loading. Standard plate sets are canonical (each plate is
 * covered by the ones below it), so greedy is also the fewest plates.
 */
export function loadBar(targetKg: number, barKg: number, plates: readonly number[]): BarLoad {
  let side = Math.max(0, (g(targetKg) - g(barKg)) / 2);
  const perSide: PlateStack[] = [];
  let used = 0;
  for (const kg of [...plates].filter((p) => p > 0).sort((a, b) => b - a)) {
    const count = Math.floor(side / g(kg));
    if (count === 0) continue;
    perSide.push({ kg, count });
    side -= count * g(kg);
    used += count * g(kg);
  }
  const totalKg = (g(barKg) + used * 2) / 1000;
  return { perSide, totalKg, exact: g(totalKg) === g(targetKg) };
}

export interface WarmupSet { weightKg: number; reps: number }

const roundTo = (kg: number, step: number) => Math.round((Math.round(kg / step) * step) * 100) / 100;

/**
 * Ramp up to a working weight. A barbell starts empty; everything else starts
 * around half. `fresh` is false once the muscle has already worked today, when
 * one feeler set is enough.
 */
export function warmupRamp(workKg: number, opts: { barKg?: number; step: number; fresh?: boolean }): WarmupSet[] {
  const { barKg, step, fresh = true } = opts;
  if (workKg <= 0) return [];
  const plan: [number, number][] = !fresh ? [[0.7, 4]]
    : barKg ? [[0, 10], [0.5, 6], [0.7, 4], [0.85, 2]]
    : [[0.5, 8], [0.75, 4]];
  const out: WarmupSet[] = [];
  for (const [pct, reps] of plan) {
    const weightKg = Math.max(barKg ?? step, roundTo(workKg * pct, step));
    // Too close to the working weight, or no heavier than the last one: skip.
    if (weightKg > workKg * 0.9 || weightKg <= (out[out.length - 1]?.weightKg ?? 0)) continue;
    out.push({ weightKg, reps });
  }
  return out;
}
