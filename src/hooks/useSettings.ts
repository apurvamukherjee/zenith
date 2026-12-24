import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";

export const DEFAULTS = {
  waterGoalMl: 3500,
  wakeHour: 9,
  wakingWindowH: 16,
  workoutBumpMl: 750,
  sleepTargetMin: 480,     // 8h
  calorieTargetKcal: 2600, // surplus for lean gain at ~50kg
  proteinTargetG: 100,     // ~2 g/kg
  carbTargetG: 320,        // ~55% of a 2600 kcal surplus
  fatTargetG: 75,          // ~25% of 2600 kcal
  name: "Apurva",
  themeMode: "dark",       // gothic by default
  profilePic: "",          // dataURL
  bgImage: "",             // dataURL
  bgBlur: 10,              // px
  bgOpacity: 35,           // 0-100
  // Cloud
  autoBackup: 0,           // 1 = push to cloud on change
  backupCount: 0,          // lifetime successful cloud backups (for achievements)
  lastBackupAt: 0,         // epoch ms of the last file export, or the restored backup's date
  shareCode: "",           // cached ZN-XXXX leaderboard code, mirrors Convex profiles.shareCode
  onboarded: 0,            // 1 = onboarding completed
  firstSeenAt: 0,          // epoch ms of first launch — drives 7-day review nudge
  reviewNudgeDone: 0,      // 1 = nudge shown/dismissed, never show again
  // CoachMark first-visit flags (1 = shown)
  coachLogger: 0,
  coachPlanner: 0,
  coachNutrition: 0,
  activeWorkoutPlanId: 0, // db.workoutPlans row id currently live in workoutDays/weekSchedule; 0 = not yet seeded
  gymFocusMode: 0,        // 1 = fullscreen one-set-at-a-time view is open on /workout
  // Training
  barKg: 20,              // the bar used unless an exercise says otherwise
  plates: "25,20,15,10,5,2.5,1.25", // plates your gym has, kg, comma-separated
  dumbbellStepKg: 2.5,    // gap between dumbbells on the rack
  restSound: 1,           // 1 = tick the last 3 seconds of a rest and ring at zero
  keepAwake: 1,           // 1 = hold the screen on while a workout is running
  readinessAsk: 1,        // 1 = ask how you feel before the first set
  blockStart: "",         // YYYY-MM-DD the current training block began, "" = none
  blockWeeks: 5,          // its length, last week included (that one is the deload)
  // Reminders (times are HH:mm)
  remWater: 1,
  remWaterEveryH: 2,
  remBedtime: 1,
  remBedtimeAt: "23:30",
  remSupps: 1,
  remSession: 1,
  remSessionAt: "18:00",
  remEvents: 1,         // 1 = fire per-event reminders set via the calendar's "Remind me" toggle
  // Phase-3 accessibility + motion
  highContrast: 0,        // 1 = WCAG-AAA gradient-free skin
  reduceMotion: 0,        // 1 = user-forced motion reduction on top of OS preference
  // Phase-3 easter eggs + observability
  birthday: "",           // MM-DD (empty = not set)
  eggKonami: 0,
  eggSisyphus: 0,
  eggReflective: "",      // last YYYY collected (one per year)
  eggIddqd: 0,
  eggDramatic: 0,         // 1 = seen the "System overload…" intro (once per lifetime)
  hardcoreUntil: 0,       // epoch ms — Hardcore Mode active until
  sabbathUntil: 0,        // epoch ms — Sabbath Mode active until (Sunday-only)
  mountainPeaks: 0,       // count of mythic badges ever unlocked (drives Settings→About)
  // Reward Vault (cosmetics) — equipped selections. Unlock state itself lives
  // in db.cosmeticUnlocks; these three keys are just "which one is worn".
  equippedAccent: "gothic-red", // accent theme id from lib/rewardVault.ts — always unlocked
  equippedFrame: "",            // avatar frame id, "" = no ring
  equippedTitle: "",            // level name, "" = derive from current level
  arcJoined: "",          // YYYY-MM-DD you joined the Winter Arc, "" = not in
  arcReserves: 3,         // Emergency Reserves for the whole arc; 0 = Black Ice mode
  remArc: 1,              // 1 = Winter Arc drill pushes (escalate through the day)
  arcTone: 3,             // tone ceiling 0 Coach · 1 Nag · 2 Roast · 3 Savage
  arcProfanity: 0,        // 1 = last push of the day is the unhinged, swearing one
  arcGateLater: "",       // "YYYY-MM-DD|H" — Arc Gate dismissed with "Later today" at hour H
  arcSkipped: "",         // YYYY-MM-DD skipped via the gate (still a miss; silences that day's pushes)
  arcIfThen: "",          // if-then plan typed when skipping, quoted back the next morning
  arcVow: "",             // JSON Vow (lib/arcChecklist) — goal, when, where, if-then, signedAt
  arcVowRuleId: 0,        // recurringRules row that blocks the drill on the calendar at the vowed time
  arcRules: "",           // comma-separated Cold Rule ids (max 3)
  arcTicks: "",           // JSON { date: ruleId[] } for manual Cold Rules
  arcExamUntil: "",       // YYYY-MM-DD Exam Mode runs through (armed a week at a time)
  arcMilestones: "",      // comma-separated kept-day milestones already celebrated
  arcTrials: "",          // JSON { "1" | "2" | "3": TrialScore } — Day 1 / 31 / 60 battery
  arcBossScores: "",      // JSON { bossId: score }
  arcMurph: "",           // Murph tier finished on Dec 31 ("half" | "intermediate" | "full")
  arcWager: "",           // JSON Wager on the current chapter, "" = none running
  arcWagerLog: "",        // comma-separated "chapter:won|lost"
  arcAfter: "",           // Jan 1 handoff: "keep" (5-min drill habit) | "off", "" = not chosen yet
  arcReadiness: "",       // "YYYY-MM-DD|fine|sore|wrecked" — today's readiness tap
};
export type SettingKey = keyof typeof DEFAULTS;

export function useSetting<K extends SettingKey>(key: K): (typeof DEFAULTS)[K] {
  const value = useLiveQuery(() => db.settings.get(key), [key]);
  return (value?.value ?? DEFAULTS[key]) as (typeof DEFAULTS)[K];
}

export async function setSetting(key: SettingKey, value: number | string) {
  await db.settings.put({ key, value });
}
