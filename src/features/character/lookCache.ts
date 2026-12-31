import { CLOTH, EYE_COLORS, HAIR_COLORS, SKINS } from "../../lib/character/catalog";
import type { Look } from "../../lib/character/look";
import { runnerColors } from "../../lib/character/runner";

// A copy of the look for the first frame, before the database has opened: the
// opening draws from it, and index.html colours the loader with it. Dexie stays
// the source of truth.
const LOOK = "zenith:look";
const RUNNER = "zenith:runner";

export function cacheLook(look: Look): void {
  const hex = (list: readonly { id: string; hex: string }[], id: string) => list.find((c) => c.id === id)?.hex ?? list[0].hex;
  const hair = hex(HAIR_COLORS, look.hairColor);
  const colors = runnerColors({
    hair, tip: look.hairTip === "none" ? hair : hex(HAIR_COLORS, look.hairTip), eye: hex(EYE_COLORS, look.eyeColor),
    skin: (SKINS.find((s) => s.id === look.skin) ?? SKINS[0]).base, top: hex(CLOTH, look.topColor), low: hex(CLOTH, look.bottomColor),
  });
  try {
    localStorage.setItem(LOOK, JSON.stringify(look));
    localStorage.setItem(RUNNER, colors);
  } catch { /* storage blocked: the first frame uses the default look */ }
  for (const pair of colors.split(";")) { const [k, v] = pair.split(":"); document.documentElement.style.setProperty(k, v); }
}

export function cachedLook(): string {
  try { return localStorage.getItem(LOOK) ?? ""; } catch { return ""; }
}
