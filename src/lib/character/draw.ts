import { drawArm, drawLegs, drawTop, drawTorsoSkin, drawWaist, dims, joints, POSES, type Build, type PoseId } from "./body";
import { CLOTH, EYE_COLORS, HAIR_COLORS, SKINS, type Swatch } from "./catalog";
import { blend, INK, tone } from "./cel";
import { drawAura, drawHeadGear, drawNeckGear } from "./gear";
import { drawHairBack, drawHairFront, drawHairOver, fringePath } from "./hair";
import { drawFace, type Mood } from "./head";
import type { Look } from "./look";

/** Which part of the drawing to frame. */
export type Crop = "full" | "half" | "bust" | "face" | "eyes" | "torso" | "legs";
const VIEW: Record<Crop, string> = { full: "20 -70 560 1040", half: "60 -60 480 600", bust: "150 -30 300 330", face: "190 26 220 224", eyes: "214 124 172 72", torso: "130 196 340 340", legs: "150 440 300 530" };

export interface DrawOptions { pose?: PoseId; mood?: Mood; build?: Build; crop?: Crop; aura?: boolean; align?: string }
export const STARTER: Build = { shoulders: 0.3, chest: 0.3, back: 0.3, arms: 0.3, core: 0.3, legs: 0.3 };

const color = (list: readonly Swatch[], id: string) => (list.find((c) => c.id === id) ?? list[0]).hex;

/** The whole character as one SVG string: same input, same picture. */
export function drawCharacter(look: Look, o: DrawOptions = {}): string {
  const { pose = "stand", mood = look.mood, build = STARTER, crop = "full" } = o;
  const p = POSES[pose];
  const d = dims(look.frame, build);
  const skin = SKINS.find((s) => s.id === look.skin) ?? SKINS[0];
  const hair = tone(color(HAIR_COLORS, look.hairColor));
  const tip = look.hairTip === "none" ? undefined : color(HAIR_COLORS, look.hairTip);
  const main = tone(color(CLOTH, look.topColor)), trim = tone(color(CLOTH, look.topTrim)), low = tone(color(CLOTH, look.bottomColor)), gear = tone(color(CLOTH, look.gearColor));
  const top = drawTop(look.top, d, main, trim);
  const head = drawHeadGear(look.head, gear);
  const aura = o.aura === false ? { behind: "", front: "" } : drawAura(look.aura);
  const wrap = look.wrist === "wraps" ? color(CLOTH, look.gearColor) : "";
  const arms = ([-1, 1] as const).map((s) => { const j = joints(d, pose, s); return { front: Boolean(j.arm.front), art: drawArm(d, skin, j, top.sleeve, wrap), s }; });
  if (p.order === "rl") arms.reverse();
  const muscle = (build.chest + build.core) / 2;
  // Heads are drawn a little large and low: it reads better at phone size.
  const tilt = `transform="translate(300 244) rotate(${p.tilt}) scale(1.07) translate(-300 -234)"`;
  const face = drawFace({ face: look.face, eyes: look.eyes, brows: look.brows, mark: look.mark, mood, skin, eye: tone(color(EYE_COLORS, look.eyeColor)), brow: blend(hair.shade, INK, 0.35), lashes: look.frame === "slim", fringe: fringePath(look.hair) });
  const headArt = (cls: string, art: string) => (art ? `<g ${tilt}><g class="${cls}">${art}</g></g>` : "");
  // Leave out what the frame cuts off: a wall of thumbnails draws much faster.
  const close = crop === "eyes" || crop === "face", noHead = crop === "legs" || crop === "torso", noLegs = close || crop === "bust";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW[crop]}" preserveAspectRatio="${o.align ?? "xMidYMid meet"}" class="ch">`
    + aura.behind
    + `<g class="ch-body">`
    + (noHead ? "" : headArt("ch-head", head.behind + drawHairBack(look.hair, hair, tip)))
    + (close ? "" : top.back) + (noLegs ? "" : drawLegs(d, skin, pose, look.bottom, low, trim))
    + drawTorsoSkin(d, skin, build, muscle)
    + (noLegs ? "" : drawWaist(d, look.bottom, low))
    + top.torso
    + (close ? "" : arms.filter((a) => !a.front).map((a) => a.art).join(""))
    + (look.neck === "towel" ? "" : top.neck) + drawNeckGear(look.neck, d, gear)
    + (noHead ? "" : headArt("ch-head", head.over + face + drawHairFront(look.hair, hair, tip) + head.top + drawHairOver(look.hair, hair, tip)))
    + (close ? "" : arms.filter((a) => a.front).map((a) => a.art).join(""))
    + `</g>` + aura.front + `</svg>`;
}
