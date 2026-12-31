import { db } from "../db/db";
import type { XpEventDto } from "../db/types";
import { weekKey } from "./date.utils";

// ─────────────────────────────────────────────────────────────────────────────
// XP RATES  (researched against Zenith mutation bus events)
// Every rate is a named constant so it's easy to balance-tune later.
// ─────────────────────────────────────────────────────────────────────────────
const XP = {
  set:           2,   // complete one set
  pr:            25,  // new e1RM personal record
  session_done:  5,   // any session with ≥1 set completed
  discipline_80: 10,  // discipline ring crosses 80% for the day
  discipline_100:15,  // perfect day
  perfect_week:  50,  // 7 consecutive days ≥80% discipline
  streak_day:    5,   // streak ticked over (once per calendar day)
  water_goal:    3,   // daily water goal hit
  sleep:         2,   // any sleep entry logged (once per day)
  meal:          1,   // meal logged (capped 5 per day to prevent farming)
  badge_bronze:  10,
  badge_silver:  20,
  badge_gold:    40,
  badge_iron:    60,   // "platinum" renamed to iron
  badge_mythic:  100,
} as const;
type XpAction = keyof typeof XP;

// ─────────────────────────────────────────────────────────────────────────────
// LEVELS  (level = floor(sqrt(totalXP / 50)), soft cap at 20)
// Formula mirrors an RPG curve: early levels are fast, later ones grind.
// ─────────────────────────────────────────────────────────────────────────────
export interface LevelDef { level: number; name: string; xpRequired: number; }
export const LEVELS: LevelDef[] = [
  { level: 0,  name: "Unranked",   xpRequired: 0      },
  { level: 1,  name: "Recruit",    xpRequired: 50     },
  { level: 2,  name: "Initiate",   xpRequired: 200    },
  { level: 3,  name: "Grinder",    xpRequired: 450    },
  { level: 4,  name: "Iron",       xpRequired: 800    },
  { level: 5,  name: "Bronze",     xpRequired: 1_250  },
  { level: 6,  name: "Tempered",   xpRequired: 1_800  },
  { level: 7,  name: "Steel",      xpRequired: 2_450  },
  { level: 8,  name: "Forged",     xpRequired: 3_200  },
  { level: 9,  name: "Hardened",   xpRequired: 4_050  },
  { level: 10, name: "Silver",     xpRequired: 5_000  },
  { level: 11, name: "Adamant",    xpRequired: 6_050  },
  { level: 12, name: "Obsidian",   xpRequired: 7_200  },
  { level: 13, name: "Gold",       xpRequired: 8_450  },
  { level: 14, name: "Sovereign",  xpRequired: 9_800  },
  { level: 15, name: "Warlord",    xpRequired: 11_250 },
  { level: 16, name: "Mythic",     xpRequired: 12_800 },
  { level: 17, name: "Legend",     xpRequired: 14_450 },
  { level: 18, name: "Apex",       xpRequired: 16_200 },
  { level: 19, name: "Eternal",    xpRequired: 18_050 },
  { level: 20, name: "Zenith",     xpRequired: 20_000 },
];

export function xpToLevel(totalXP: number): LevelDef {
  // Walk backwards to find the highest level threshold met.
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (totalXP >= LEVELS[i].xpRequired) return LEVELS[i];
  }
  return LEVELS[0];
}

export function nextLevel(current: LevelDef): LevelDef | null {
  const next = LEVELS.find((l) => l.level === current.level + 1);
  return next ?? null;
}

// Fraction 0–1 progress from current level threshold to next.
export function levelProgress(totalXP: number): number {
  const cur = xpToLevel(totalXP);
  const nxt = nextLevel(cur);
  if (!nxt) return 1; // max level
  const range = nxt.xpRequired - cur.xpRequired;
  const earned = totalXP - cur.xpRequired;
  return Math.min(1, earned / range);
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/** Grant XP `count` times and persist to the xpEvents table. Returns the last XpEventDto id. */
export async function grantXP(action: XpAction, count = 1): Promise<number> {
  const xp = XP[action];
  // One transaction, so two grants racing (XP engine + badge unlocks) can't
  // both read the same prior total and drop one grant from the cache — see
  // getTotalXP()'s comment for why this cache exists at all. `count` batches
  // into one settings write: every settings write re-runs every useSetting
  // live query in the app, so granting 25 sets one by one meant 25 of those.
  return db.transaction("rw", db.xpEvents, db.settings, async () => {
    const priorTotal = await getTotalXP();
    const event: Omit<XpEventDto, "id"> = {
      action,
      xp,
      weekKey: weekKey(),
      createdAt: Date.now(),
    };
    const id = await db.xpEvents.bulkAdd(Array.from({ length: count }, () => ({ ...event }) as XpEventDto));
    await db.settings.put({ key: "xpTotalCache", value: priorTotal + xp * count });
    return id;
  });
}

/**
 * Total XP across all time. Backed by a cached running total (`settings`
 * key "xpTotalCache") instead of re-scanning the whole `xpEvents` table —
 * that table only ever grows (every set/PR/meal/etc. adds a row), and this
 * used to be called from useXPEngine's onMutation listener, i.e. on EVERY
 * Dexie write anywhere in the app, forever. `grantXP()` keeps the cache in
 * lockstep on every write it makes; if the cache is missing (an install from
 * before this existed, or a restored backup from one) this lazily rebuilds
 * it once via the real scan and persists it, so it's always self-healing.
 */
export async function getTotalXP(): Promise<number> {
  const cached = await db.settings.get("xpTotalCache");
  if (cached && typeof cached.value === "number") return cached.value;
  const all = await db.xpEvents.toArray();
  const total = all.reduce((s, e) => s + e.xp, 0);
  await db.settings.put({ key: "xpTotalCache", value: total });
  return total;
}
