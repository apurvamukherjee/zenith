import type { BottomId, FrameId, TopId } from "./body";
import type { AuraId, HeadGearId, NeckGearId } from "./gear";
import type { HairId } from "./hair";
import type { BrowId, EyeId, FaceId, FaceSpec, SkinTone } from "./head";

// Everything the character can wear, and the level that opens it. Level 0 is
// free from the start.
export interface Item<T extends string = string> { id: T; name: string; level: number }
export interface Swatch { id: string; name: string; hex: string; level: number }

export const FRAMES: Item<FrameId>[] = [{ id: "broad", name: "Broad", level: 0 }, { id: "slim", name: "Slim", level: 0 }];
export const FACES: Item<FaceId>[] = [{ id: "sharp", name: "Sharp", level: 0 }, { id: "soft", name: "Soft", level: 0 }, { id: "square", name: "Square", level: 0 }];
export const EYES: Item<EyeId>[] = [
  { id: "sharp", name: "Sharp", level: 0 }, { id: "fierce", name: "Fierce", level: 0 }, { id: "round", name: "Bright", level: 0 }, { id: "calm", name: "Gentle", level: 0 }, { id: "sleepy", name: "Half-awake", level: 0 },
];
export const BROWS: Item<BrowId>[] = [{ id: "straight", name: "Straight", level: 0 }, { id: "arched", name: "Arched", level: 0 }, { id: "heavy", name: "Heavy", level: 0 }, { id: "thin", name: "Thin", level: 0 }];
export const MARKS: Item<FaceSpec["mark"]>[] = [
  { id: "none", name: "None", level: 0 }, { id: "plaster", name: "Plaster", level: 0 }, { id: "freckles", name: "Freckles", level: 0 }, { id: "stubble", name: "Stubble", level: 0 }, { id: "scar", name: "Scar", level: 3 }, { id: "warpaint", name: "War paint", level: 6 },
];
export const HAIRS: Item<HairId>[] = [
  { id: "gale", name: "Gale", level: 0 }, { id: "crop", name: "Crop", level: 0 }, { id: "curtain", name: "Curtain", level: 0 }, { id: "bob", name: "Bob", level: 0 }, { id: "buzz", name: "Buzz", level: 0 }, { id: "curls", name: "Curls", level: 0 },
  { id: "tied", name: "Tied high", level: 0 }, { id: "long", name: "Long", level: 0 }, { id: "wolf", name: "Wolf", level: 2 }, { id: "braid", name: "Braid", level: 2 }, { id: "quiff", name: "Quiff", level: 4 }, { id: "twin", name: "Twin tails", level: 4 },
];
export const TOPS: Item<TopId>[] = [
  { id: "tank", name: "Gym tank", level: 0 }, { id: "tee", name: "Big tee", level: 0 }, { id: "fitted", name: "Second skin", level: 1 }, { id: "hoodie", name: "Cut-off hoodie", level: 3 }, { id: "track", name: "Track jacket", level: 5 },
  { id: "gi", name: "Dojo gi", level: 7 }, { id: "coat", name: "Captain's coat", level: 10 }, { id: "haori", name: "Wave haori", level: 13 }, { id: "mantle", name: "Snow mantle", level: 16 }, { id: "zenith", name: "Zenith coat", level: 20 },
];
export const BOTTOMS: Item<BottomId>[] = [{ id: "shorts", name: "Shorts", level: 0 }, { id: "joggers", name: "Joggers", level: 0 }, { id: "tights", name: "Tights", level: 1 }, { id: "hakama", name: "Hakama", level: 8 }];
export const HEADGEAR: Item<HeadGearId>[] = [
  { id: "none", name: "None", level: 0 }, { id: "headband", name: "Headband", level: 0 }, { id: "glasses", name: "Glasses", level: 0 }, { id: "headphones", name: "Headphones", level: 2 }, { id: "earrings", name: "Earrings", level: 4 },
  { id: "shades", name: "Shades", level: 6 }, { id: "fox", name: "Fox mask", level: 11 }, { id: "crown", name: "Sun halo", level: 18 },
];
export const NECKGEAR: Item<NeckGearId>[] = [{ id: "none", name: "None", level: 0 }, { id: "towel", name: "Towel", level: 0 }, { id: "tags", name: "Tags", level: 3 }, { id: "scarf", name: "Long scarf", level: 9 }];
export const WRISTS: Item<"none" | "wraps">[] = [{ id: "none", name: "Bare", level: 0 }, { id: "wraps", name: "Wraps", level: 0 }];
export const AURAS: Item<AuraId>[] = [
  { id: "none", name: "None", level: 0 }, { id: "ember", name: "Ember", level: 5 }, { id: "tide", name: "Tide", level: 8 }, { id: "petal", name: "Petals", level: 11 }, { id: "bolt", name: "Thunder", level: 14 }, { id: "void", name: "Void", level: 17 }, { id: "sun", name: "Rising sun", level: 20 },
];

export const SKINS: (Item & SkinTone)[] = [
  { id: "porcelain", name: "Porcelain", level: 0, base: "#fbe3d3", shade: "#e3b3a2", line: "#a4605a", blush: "#f59a94" },
  { id: "peach", name: "Peach", level: 0, base: "#f6cfae", shade: "#dba083", line: "#9a5548", blush: "#f0857a" },
  { id: "honey", name: "Honey", level: 0, base: "#e8b285", shade: "#c5825d", line: "#864a36", blush: "#e5705f" },
  { id: "wheat", name: "Wheat", level: 0, base: "#d79c6c", shade: "#b06f49", line: "#733d2b", blush: "#dc6350" },
  { id: "bronze", name: "Bronze", level: 0, base: "#bd7d51", shade: "#935636", line: "#5b2f24", blush: "#c9523f" },
  { id: "umber", name: "Umber", level: 0, base: "#94593a", shade: "#6d3b2a", line: "#43201c", blush: "#ad4335" },
  { id: "cocoa", name: "Cocoa", level: 0, base: "#6f4030", shade: "#4f2a26", line: "#2d1517", blush: "#8e3830" },
];

const sw = (id: string, name: string, hex: string, level = 0): Swatch => ({ id, name, hex, level });
export const HAIR_COLORS: Swatch[] = [
  sw("night", "Night", "#2b2540"), sw("umber", "Umber", "#5a3527"), sw("rust", "Rust", "#a3472c"), sw("wheat", "Wheat", "#e2b261"), sw("ash", "Ash", "#8f8ba6"), sw("snow", "Snow", "#ece9f7"),
  sw("crimson", "Crimson", "#cf2e3c"), sw("sakura", "Sakura", "#f493b8"), sw("violet", "Violet", "#7a55c9"), sw("deep", "Deep blue", "#3458b8"), sw("sky", "Sky", "#5cb4e6"), sw("moss", "Moss", "#4d8a5b"),
];
export const EYE_COLORS: Swatch[] = [
  sw("amber", "Amber", "#e79a22"), sw("brown", "Brown", "#8a5330"), sw("blue", "Blue", "#2f8be0"), sw("green", "Green", "#36ad72"), sw("red", "Red", "#e0394a"), sw("violet", "Violet", "#8a5be0"), sw("teal", "Teal", "#1fb3b0"), sw("grey", "Grey", "#8792ad"), sw("pink", "Pink", "#f0669b"), sw("gold", "Gold", "#f2c53a", 9),
];
export const CLOTH: Swatch[] = [
  sw("ink", "Ink", "#2a2540"), sw("paper", "Paper", "#f3f0fa"), sw("red", "Sun red", "#e0263a"), sw("orange", "Orange", "#f27a2b"), sw("yellow", "Yellow", "#f7c531"), sw("leaf", "Leaf", "#3f9d63"),
  sw("sky", "Sky", "#4aa8e8"), sw("navy", "Navy", "#2b4a9b"), sw("violet", "Violet", "#7450c4"), sw("pink", "Pink", "#f07aa6"), sw("stone", "Stone", "#7d7a92"), sw("gold", "Gold", "#e8b23a", 12),
];
