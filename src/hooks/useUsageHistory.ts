import { db } from "../db/db";

// Predictive-input helper: remembers the last portion logged for a food.
// Keys use a "<kind>:<itemId>" convention so other domains can share the table.
type UsageKey = `grams:${number}`;

/** Fire-and-forget write. The table is off the mutation bus, so it never triggers a backup. */
export async function recordUsage(key: UsageKey, value: number): Promise<void> {
  if (!isFinite(value)) return;
  await db.usageHistory.put({ key, value, updatedAt: Date.now() });
}
