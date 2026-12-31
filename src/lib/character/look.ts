import type { BottomId, FrameId, TopId } from "./body";
import { AURAS, BOTTOMS, BROWS, CLOTH, EYES, EYE_COLORS, FACES, FRAMES, HAIRS, HAIR_COLORS, HEADGEAR, MARKS, NECKGEAR, SKINS, TOPS, WRISTS, type Item, type Swatch } from "./catalog";
import type { AuraId, HeadGearId, NeckGearId } from "./gear";
import type { HairId } from "./hair";
import type { BrowId, EyeId, FaceId, FaceSpec, Mood } from "./head";

/** What the person chose. Ids only: every colour and shape comes from the catalogue. */
export interface Look {
  frame: FrameId; skin: string; face: FaceId; eyes: EyeId; eyeColor: string; brows: BrowId; mark: FaceSpec["mark"]; mood: Mood;
  hair: HairId; hairColor: string; hairTip: string;
  top: TopId; topColor: string; topTrim: string; bottom: BottomId; bottomColor: string;
  head: HeadGearId; neck: NeckGearId; wrist: "none" | "wraps"; gearColor: string; aura: AuraId;
}

export const DEFAULT_LOOK: Look = {
  frame: "broad", skin: "wheat", face: "sharp", eyes: "sharp", eyeColor: "amber", brows: "straight", mark: "none", mood: "calm",
  hair: "gale", hairColor: "night", hairTip: "crimson",
  top: "tank", topColor: "red", topTrim: "paper", bottom: "joggers", bottomColor: "ink",
  head: "none", neck: "none", wrist: "wraps", gearColor: "red", aura: "none",
};

export const RESTING_MOODS: Item<Mood>[] = [{ id: "calm", name: "Calm", level: 0 }, { id: "grin", name: "Grin", level: 0 }, { id: "focus", name: "Focused", level: 0 }, { id: "smirk", name: "Smirk", level: 0 }, { id: "fired", name: "Fired up", level: 0 }];
const NO_TIP: Swatch = { id: "none", name: "No tips", hex: "", level: 0 };

type Pool = readonly { id: string; name: string; level: number }[];
/** Where each choice comes from. The maker's tabs and the check on saved looks both read this. */
export const POOLS: { [K in keyof Look]: Pool } = {
  frame: FRAMES, skin: SKINS, face: FACES, eyes: EYES, eyeColor: EYE_COLORS, brows: BROWS, mark: MARKS, mood: RESTING_MOODS,
  hair: HAIRS, hairColor: HAIR_COLORS, hairTip: [NO_TIP, ...HAIR_COLORS],
  top: TOPS, topColor: CLOTH, topTrim: CLOTH, bottom: BOTTOMS, bottomColor: CLOTH,
  head: HEADGEAR, neck: NECKGEAR, wrist: WRISTS, gearColor: CLOTH, aura: AURAS,
};
const KEYS = Object.keys(DEFAULT_LOOK) as (keyof Look)[];

/** A saved look, or whatever an old backup holds. Anything unknown falls back to the default. */
export function parseLook(json: string): Look {
  let raw: Record<string, unknown> = {};
  try { const v: unknown = JSON.parse(json); if (v && typeof v === "object") raw = v as Record<string, unknown>; } catch { /* nothing saved yet */ }
  const out = { ...DEFAULT_LOOK } as Record<keyof Look, string>;
  for (const k of KEYS) if (POOLS[k].some((o) => o.id === raw[k])) out[k] = raw[k] as string;
  return out as unknown as Look;
}

/** Six people to start from, all wearing what level 0 has open. */
export const STARTERS: Look[] = [
  DEFAULT_LOOK,
  { ...DEFAULT_LOOK, frame: "slim", skin: "peach", face: "soft", eyes: "round", eyeColor: "green", brows: "thin", mood: "grin", hair: "bob", hairColor: "rust", hairTip: "none", top: "tank", topColor: "leaf", bottom: "shorts", bottomColor: "ink", neck: "towel", gearColor: "paper" },
  { ...DEFAULT_LOOK, skin: "cocoa", face: "square", eyes: "calm", eyeColor: "brown", brows: "heavy", mark: "stubble", mood: "calm", hair: "buzz", hairColor: "night", hairTip: "none", top: "tee", topColor: "yellow", topTrim: "ink", bottom: "shorts", bottomColor: "navy", gearColor: "ink" },
  { ...DEFAULT_LOOK, frame: "slim", skin: "honey", eyes: "fierce", eyeColor: "violet", mood: "smirk", hair: "tied", hairColor: "night", hairTip: "violet", topColor: "violet", topTrim: "paper", bottomColor: "ink", head: "headband", gearColor: "violet" },
  { ...DEFAULT_LOOK, skin: "bronze", face: "soft", eyes: "sleepy", eyeColor: "teal", mood: "calm", hair: "curls", hairColor: "umber", hairTip: "wheat", top: "tee", topColor: "sky", bottom: "joggers", bottomColor: "stone", head: "glasses", gearColor: "ink" },
  { ...DEFAULT_LOOK, frame: "slim", skin: "umber", face: "soft", eyes: "round", eyeColor: "amber", mood: "grin", hair: "long", hairColor: "deep", hairTip: "none", topColor: "orange", topTrim: "paper", bottom: "joggers", bottomColor: "navy", gearColor: "orange" },
];

/** A surprise, from what this level has open. `rnd` is injectable for tests. */
export function randomLook(level: number, rnd: () => number = Math.random): Look {
  const out = {} as Record<keyof Look, string>;
  for (const k of KEYS) { const open = POOLS[k].filter((o) => o.level <= level); out[k] = open[Math.floor(rnd() * open.length)].id; }
  return out as unknown as Look;
}
