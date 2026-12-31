import { blend, cel, flat, INK, joined, line, tone, type Piece, type Tone } from "./cel";
import { bow, flip, mix, pen, smooth, type BowPt, type Pt } from "./geometry";
import type { SkinTone } from "./head";

// The body stands on x = 300, shoulders at y 288, soles at y 948. Its size comes
// from training: every measure below grows with the part that was trained.
export type FrameId = "broad" | "slim";
export type TopId = "tank" | "tee" | "fitted" | "hoodie" | "track" | "gi" | "coat" | "haori" | "mantle" | "zenith";
export type BottomId = "shorts" | "joggers" | "tights" | "hakama";
export type PoseId = "stand" | "crossed" | "guard" | "curl" | "victory" | "power" | "rest" | "peace";
/** 0 to 1 for each part that shows. */
export interface Build { shoulders: number; chest: number; back: number; arms: number; core: number; legs: number }

export interface Dims { sx: number; neck: number; lat: number; waist: number; hip: number; upper: number; fore: number; thigh: number; calf: number; bust: number }
export function dims(frame: FrameId, b: Build): Dims {
  return frame === "broad"
    ? { sx: 90 + 24 * b.shoulders, neck: 25 + 7 * b.back, lat: 69 + 19 * b.back, waist: 57 + 6 * b.core, hip: 57 + 6 * b.legs, upper: 16.5 + 11 * b.arms, fore: 14.5 + 6.5 * b.arms, thigh: 33 + 13 * b.legs, calf: 22 + 9 * b.legs, bust: 0 }
    : { sx: 72 + 17 * b.shoulders, neck: 17 + 4 * b.back, lat: 55 + 12 * b.back, waist: 43 + 5 * b.core, hip: 61 + 7 * b.legs, upper: 12.5 + 7 * b.arms, fore: 11 + 4.5 * b.arms, thigh: 34 + 10 * b.legs, calf: 20 + 6 * b.legs, bust: 1 };
}

// ── Poses ────────────────────────────────────────────────────────────────────
type HandId = "fist" | "open" | "peace" | "grip" | "bottle" | "hip";
/** Angles in degrees from straight down, positive away from the body. */
interface Arm { up: number; fore: number; hand: HandId; upLen?: number; foreLen?: number; turn?: number; front?: boolean }
interface Pose { l: Arm; r: Arm; legs: "plain" | "wide" | "step"; tilt: number; rise?: number; order?: "lr" | "rl" }
export const POSES: Record<PoseId, Pose> = {
  stand: { l: { up: 40, fore: -46, hand: "hip", foreLen: 88 }, r: { up: 13, fore: 5, hand: "open" }, legs: "step", tilt: -2 },
  crossed: { l: { up: 20, fore: -94, hand: "open", upLen: 98, foreLen: 134, front: true, turn: -8 }, r: { up: 20, fore: -82, hand: "hip", upLen: 100, foreLen: 120, front: true }, legs: "plain", tilt: 0, order: "rl" },
  guard: { l: { up: 30, fore: -164, hand: "fist", upLen: 88, foreLen: 92, front: true }, r: { up: 24, fore: -158, hand: "fist", upLen: 98, foreLen: 84, front: true }, legs: "wide", tilt: 3 },
  curl: { l: { up: 15, fore: 4, hand: "grip" }, r: { up: 20, fore: 168, hand: "grip", foreLen: 92, front: true }, legs: "step", tilt: 3 },
  victory: { l: { up: 44, fore: -48, hand: "hip", foreLen: 88 }, r: { up: 158, fore: 176, hand: "fist" }, legs: "step", tilt: -4 },
  power: { l: { up: 46, fore: -24, hand: "fist", front: true }, r: { up: 46, fore: -24, hand: "fist", front: true }, legs: "wide", tilt: 0 },
  rest: { l: { up: 14, fore: 6, hand: "open" }, r: { up: 26, fore: -142, hand: "bottle", foreLen: 84, front: true }, legs: "step", tilt: 4 },
  peace: { l: { up: 40, fore: -46, hand: "hip", foreLen: 88 }, r: { up: 34, fore: 172, hand: "peace", foreLen: 92, front: true }, legs: "step", tilt: 5 },
};

const RAD = Math.PI / 180;
const go = (p: Pt, deg: number, len: number, side: 1 | -1): Pt => [p[0] + Math.sin(deg * RAD) * len * side, p[1] + Math.cos(deg * RAD) * len];
interface Joints { s: Pt; e: Pt; w: Pt; arm: Arm; side: 1 | -1 }
export function joints(d: Dims, pose: PoseId, side: 1 | -1): Joints {
  const arm = side === 1 ? POSES[pose].r : POSES[pose].l;
  const lift = arm.up > 90 ? -10 : 0;
  const s: Pt = [300 + side * (d.sx - d.upper * 0.6), 302 + lift];
  const e = go(s, arm.up, arm.upLen ?? 106, side);
  return { s, e, w: go(e, arm.fore, arm.foreLen ?? 98, side), arm, side };
}

// ── Limbs ────────────────────────────────────────────────────────────────────
/** Points down both sides of an arm. `out` is the side away from the body: the triceps, when it hangs. */
function sides(j: Joints, from: Pt, to: Pt, ws: readonly (readonly [number, number, number])[]): { out: BowPt[]; inn: BowPt[] } {
  const dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy) || 1;
  const n: Pt = [(dy / l) * j.side, (-dx / l) * j.side];
  const at = (t: number, k: number): BowPt => { const p = mix(from, to, t); return [p[0] + n[0] * k, p[1] + n[1] * k]; };
  return { out: ws.map(([t, o]) => at(t, o)), inn: ws.map(([t, , i]) => at(t, -i)) };
}
/** The upper arm grows out of the shoulder line, so there is no seam where it meets the body. */
function upperArm(d: Dims, j: Joints, ws: readonly (readonly [number, number, number])[], cap: boolean, lift = 0): Piece {
  const { out, inn } = sides(j, j.s, j.e, ws);
  const u = d.upper, x = (k: number) => 300 + j.side * k;
  const trap: BowPt = [x(d.sx * 0.6), 277 - lift];
  const end = ws[ws.length - 1][0];
  const past = mix(j.s, j.e, end + (cap ? 0.03 : 0.08));
  if (j.arm.up <= 90) {
    const top: BowPt[] = [trap, [j.s[0] + j.side * u * 0.2, j.s[1] - u * 0.98 - lift], [j.s[0] + j.side * u * 0.86, j.s[1] - u * 0.52 - lift * 0.6], ...out];
    return { fill: smooth([...top, [past[0], past[1]], ...[...inn].reverse(), [x(d.sx * 0.6), 300]]), ink: cap ? smooth([...top, [past[0], past[1]], ...[...inn].reverse()], false) : smooth(top, false) + smooth(inn, false) };
  }
  const pit: BowPt[] = [[x(d.sx - 22), 352], [x(d.sx - 2), 318], ...inn.slice(1)];
  // Raised, the triceps side is the one next to the head.
  const inner: BowPt[] = [trap, ...out.slice(1)];
  return { fill: smooth([...pit, [past[0], past[1]], ...[...inner].reverse(), [x(d.sx * 0.5), 310]]), ink: cap ? smooth([...pit, [past[0], past[1]], ...[...inner].reverse()], false) : smooth(pit, false) + smooth(inner, false) };
}
function armPieces(d: Dims, j: Joints): Piece[] {
  const u = d.upper, f = d.fore;
  const up = upperArm(d, j, [[0.16, u * 1.2, u * 1.0], [0.36, u * 1.1, u * 1.08], [0.62, u * 0.98, u * 1.04], [0.98, f * 0.95, f * 0.95]], false);
  const side = sides(j, j.e, j.w, [[0, f * 0.95, f * 0.95], [0.26, f * 1.16, f * 1.06], [0.62, f * 0.86, f * 0.88], [1.02, f * 0.64, f * 0.62]]);
  const past = mix(j.e, j.w, 1.1);
  return [up, { fill: smooth([...side.out, [past[0], past[1]], ...[...side.inn].reverse()]), ink: smooth(side.out, false) + smooth(side.inn, false) }, knob(j.e, f * 0.95)];
}
/** Rounds off an elbow or a knee. */
function knob([x, y]: Pt, r: number): Piece {
  const d = `M${(x - r).toFixed(1)} ${y.toFixed(1)}A${r} ${r} 0 1 1 ${(x + r).toFixed(1)} ${y.toFixed(1)}A${r} ${r} 0 1 1 ${(x - r).toFixed(1)} ${y.toFixed(1)}Z`;
  return { fill: d, ink: d };
}

function hand(kind: HandId, skin: SkinTone, j: Joints, glove?: Tone): string {
  const { w, side, arm } = j;
  // Local frame: the wrist is the origin and the fingers point down (+y).
  const deg = -arm.fore * side + (arm.turn ?? 0);
  const t = glove ?? skin;
  const l = (p: Pt[], n = 2) => line(pen(p, n, 0.4, 0.1), glove ? INK : skin.line);
  let art = "", under = "";
  if (kind === "open") {
    art = cel(smooth([[-9, -5], [9, -5], [13, 10], [13, 26], [9, 41], [3, 46], [-4, 45], [-9, 38], [-11, 22]]), t, { w: 3, dx: -3, dy: -2, inside: l([[5, 44], [6, 28]]) + l([[-1, 45], [0, 29]]) })
      + cel(smooth([[-9, 4], [-15, 12], [-16, 26], [-12, 31], [-8, 26], [-7, 14]]), t, { w: 3, dx: -2, dy: -2 });
  } else {
    if (kind === "grip") under = dumbbell();
    if (kind === "bottle") under = shaker();
    const fingers = kind === "peace"
      ? cel(smooth([[-9, 22], [-13, 58], [-9, 64], [-3, 62], [-1, 24]]), t, { w: 3, dx: -2, dy: -2 }) + cel(smooth([[0, 24], [6, 62], [11, 65], [15, 60], [9, 22]]), t, { w: 3, dx: -2, dy: -2 })
      : "";
    art = fingers + cel(smooth([[-11, -4], [11, -4], [16, 8], [17, 22], [13, 32], [0, 34], [-13, 32], [-17, 22], [-15, 8]]), t, { w: 3.2, dx: -3, dy: -2, inside: [-7, 1, 9].map((x) => l([[x, 33], [x - 0.5, 19]])).join("") })
      + cel(smooth([[-15, 6], [-6, 8], [7, 14], [9, 20], [4, 23], [-8, 20], [-16, 16]]), t, { w: 2.8, dx: -1, dy: -2 });
  }
  const s = 1.04;
  return `<g transform="translate(${w[0]} ${w[1]}) rotate(${deg}) scale(${side * s} ${s})">${under}${art}</g>`;
}
const STEEL = tone("#5b5f75"), IRON = tone("#34344a");
function dumbbell(): string {
  const head = (x: number) => cel(bow([[x - 13, -5], [x + 13, -5], [x + 17, 5], [x + 17, 27], [x + 13, 37], [x - 13, 37], [x - 17, 27], [x - 17, 5]]), IRON, { w: 3.4, dx: -5, dy: -3, inside: `<path d="M${x - 10} 2V29" stroke="#7d82a0" stroke-width="3"/>` });
  return cel("M-30 9H30V23H-30Z", STEEL, { w: 3 }) + head(-37) + head(37);
}
function shaker(): string {
  return cel(smooth([[-14, -30], [14, -30], [16, 40], [0, 44], [-16, 40]]), tone("#f2f6ff"), { w: 3.2, inside: `<path d="M-20 -4H20V50H-20Z" fill="#7fd0ff" opacity=".7"/>` }) + cel("M-17 -42H17V-26H-17Z", tone("#e0263a"), { w: 3.2 }) + cel("M-3 -54H12V-42H-3Z", tone("#e0263a"), { w: 3 });
}

/** One arm: skin, then the sleeve over it, then the hand and whatever is on the wrist. */
export interface Sleeve { to: number; k: number; t: Tone; trim?: Tone; stripe?: Tone }
export function drawArm(d: Dims, skin: SkinTone, j: Joints, sleeve: Sleeve | null, wrist: string, glove?: Tone): string {
  const bent = Math.abs(j.arm.fore - j.arm.up) > 120;
  const shade = { ...skin };
  const inner = line(pen([mix(j.s, j.e, 0.42), mix(j.s, j.e, 0.62), mix(j.s, j.e, 0.74)].map((p, i): Pt => [p[0] - j.side * (d.upper * (0.5 - i * 0.16)), p[1]]), 2.2), skin.line, ' opacity=".7"');
  let out: string;
  const pieces = armPieces(d, j);
  const handArt = hand(j.arm.hand, skin, j, glove);
  if (bent) {
    out = joined([pieces[0], pieces[2]], shade, { inside: inner }) + (sleeve ? sleeveArt(d, j, sleeve, 0) : "") + handArt + joined([pieces[1]], shade) + (sleeve ? sleeveArt(d, j, sleeve, 1) : "");
  } else {
    out = handArt + joined(pieces, shade, { inside: inner }) + (sleeve ? sleeveArt(d, j, sleeve) : "");
  }
  return out + (sleeve && sleeve.to >= 1.9 ? "" : wristWrap(j, d, wrist));
}
function wristWrap(j: Joints, d: Dims, color: string): string {
  if (!color) return "";
  const a = mix(j.e, j.w, 0.72), b = mix(j.e, j.w, 0.97);
  const t = tone(color);
  return cel(smoothTube(a, b, d.fore * 0.86, d.fore * 0.74), t, { w: 3, inside: [0.3, 0.65].map((k) => { const m = mix(a, b, k), n = mix(a, b, k + 0.12); return line(pen([[m[0] - 16, m[1] + 2], [n[0] + 16, n[1] - 2]], 2), t.line); }).join("") });
}
/** A straight band around a limb. */
function smoothTube(a: Pt, b: Pt, wa: number, wb: number): string {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const n: Pt = [-dy / l, dx / l];
  return bow([[a[0] + n[0] * wa, a[1] + n[1] * wa], [b[0] + n[0] * wb, b[1] + n[1] * wb], [b[0] - n[0] * wb, b[1] - n[1] * wb, 0.12], [a[0] - n[0] * wa, a[1] - n[1] * wa]]);
}
function sleeveArt(d: Dims, j: Joints, s: Sleeve, only?: 0 | 1): string {
  const k = s.k, u = d.upper, f = d.fore, short = s.to < 1;
  const end1 = Math.min(1, s.to), wide = k > 1.4;
  const flare = short ? 1.1 : 1;
  const parts: Piece[] = [];
  if (only !== 1) parts.push(upperArm(d, j, [[0.16, u * 1.16 * k, u * 1.0 * k], [end1 * 0.62, u * 1.08 * k * flare, u * 1.06 * k * flare], [end1, (short ? u : f) * 1.06 * k * flare, (short ? u : f) * 1.06 * k * flare]], short, (k - 1) * 10));
  if (!short && only !== 0) {
    const t = s.to - 1, w = wide ? 1.25 : 1;
    const e = sides(j, j.e, j.w, [[0, f * 1.04 * k, f * 1.04 * k], [t * 0.5, f * 1.08 * k * w, f * 1.04 * k * w], [t, f * 0.9 * k * (wide ? 1.4 : 1), f * 0.9 * k * (wide ? 1.4 : 1)]]);
    const p = mix(j.e, j.w, t + 0.04);
    const d2 = [...e.out, [p[0], p[1]] as BowPt, ...[...e.inn].reverse()];
    parts.push({ fill: smooth(d2), ink: smooth(d2, false) }, knob(j.e, f * 1.04 * k));
  }
  if (!parts.length) return "";
  const at = (q: number) => (q > 1 ? mix(j.e, j.w, q - 1) : mix(j.s, j.e, q));
  const from = at(s.to - 0.15), past = mix(from, at(s.to), 2);
  const cuff = s.trim && !(only === 0 && !short) ? `<path d="M${from.join(" ")}L${past.join(" ")}" stroke="${s.trim.base}" stroke-width="130"/>` : "";
  const mid = s.stripe ? `<path d="M${j.s[0] + j.side * u * 0.7} ${j.s[1] - 30}L${j.e[0] + j.side * f * 0.4} ${j.e[1]}L${j.w[0] + j.side * f * 0.3} ${j.w[1]}" fill="none" stroke="${s.stripe.base}" stroke-width="7"/>` : "";
  const creases = [0.4, 0.84].map((q) => { const p = at(q); return line(pen([[p[0] - j.side * u * 1.2, p[1] + 6], [p[0] - j.side * u * 0.2, p[1] - 2], [p[0] + j.side * 4, p[1] + 1]], 2.6, 1, 0, 0.1), s.t.line); }).join("");
  return joined(parts, s.t, { inside: creases + mid + cuff });
}

// ── Legs ─────────────────────────────────────────────────────────────────────
export function legJoints(pose: PoseId, side: 1 | -1, d: Dims): { h: Pt; k: Pt; a: Pt } {
  const st = POSES[pose].legs;
  const h: Pt = [300 + side * (d.hip * 0.5), 516];
  if (st === "wide") return { h, k: [300 + side * 82, 700], a: [300 + side * 104, 892] };
  if (st === "step") return side === 1 ? { h, k: [354, 706], a: [366, 894] } : { h, k: [266, 712], a: [258, 902] };
  return { h, k: [300 + side * 40, 708], a: [300 + side * 46, 900] };
}
type Ws = [number, number, number][];
function legPieces(d: Dims, pose: PoseId, side: 1 | -1, k = 1, flare = 1): Piece[] {
  const { h, k: kn, a } = legJoints(pose, side, d);
  const j = { side } as Joints;
  const T = d.thigh * k, C = d.calf * k;
  const piece = (from: Pt, to: Pt, ws: Ws): Piece => { const e = sides(j, from, to, ws); const p = mix(from, to, 1.05); return { fill: smooth([...e.out, [p[0], p[1]], ...[...e.inn].reverse()]), ink: smooth(e.out, false) + smooth(e.inn, false) }; };
  return [
    piece(h, kn, [[-0.06, T * 0.94, T * 0.5], [0.2, T * 1.06, T * 0.86], [0.55, T * 0.92, T * 0.84], [0.98, C * 1.04, C * 1.04]]),
    piece(kn, a, [[0, C * 1.04, C * 1.04], [0.26, C * 1.16, C * 1.18], [0.62, C * 0.86 * flare, C * 0.9 * flare], [1, C * 0.62 * flare, C * 0.64 * flare]]),
    knob(kn, C * 1.03),
  ];
}
function shoe(p: Pt, side: 1 | -1, t: Tone, sole: Tone): string {
  const d = smooth([[-19, -22], [19, -22], [21, 0], [33, 20], [36, 38], [30, 44], [-20, 44], [-24, 34], [-21, 8]]);
  return `<g transform="translate(${p[0]} ${p[1] + 4}) scale(${side} 1)">${cel(d, t, { dx: -4 * side, inside: `<path d="M-30 32H44V50H-30Z" fill="${sole.base}"/><path d="M-30 31H44" stroke="${INK}" stroke-width="2"/>` + [-2, 8, 18].map((y, i) => `<path d="M${-9 + i * 3} ${y}L${11 + i * 4} ${y - 3}" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>`).join("") })}</g>`;
}
export function drawLegs(d: Dims, skin: SkinTone, pose: PoseId, bottom: BottomId, t: Tone, trim: Tone): string {
  let out = "";
  for (const side of [-1, 1] as const) {
    const { k, a, h } = legJoints(pose, side, d);
    const knee = line(pen([[k[0] - 9, k[1] + 4], [k[0], k[1] + 9], [k[0] + 9, k[1] + 3]], 2.2), skin.line);
    const calf = line(pen([[k[0] + side * d.calf * 0.5, k[1] + 34], [k[0] + side * d.calf * 0.66, k[1] + 62], [k[0] + side * d.calf * 0.4, k[1] + 92]], 2), skin.line, ' opacity=".6"');
    const bare = bottom === "shorts";
    if (bare || bottom === "hakama") {
      out += joined(legPieces(d, pose, side), skin, { inside: knee + calf });
      out += cel(smooth([[a[0] - 17, a[1] - 34], [a[0] + 17, a[1] - 34], [a[0] + 18, a[1] + 6], [a[0] - 18, a[1] + 6]]), tone("#ffffff"), { w: 3, inside: `<path d="M${a[0] - 30} ${a[1] - 26}h60" stroke="${trim.base}" stroke-width="4"/>` });
    }
    out += shoe(a, side, bottom === "hakama" ? tone("#2a2738") : trim, tone("#ffffff"));
    if (bottom === "joggers" || bottom === "tights") {
      const loose = bottom === "joggers";
      const folds = [0.5, 0.86].map((q) => { const p = mix(h, k, q); return line(pen([[p[0] + side * d.thigh * 0.8, p[1] - 4], [p[0], p[1] + 4], [p[0] - side * 8, p[1] + 1]], 2.6, 1, 0, 0.1), t.line); }).join("")
        + [0.2, 0.9].map((q) => { const p = mix(k, a, q); return line(pen([[p[0] - side * d.calf * 0.9, p[1] - 3], [p[0], p[1] + 3], [p[0] + side * 7, p[1]]], 2.4, 1, 0, 0.1), t.line); }).join("");
      const stripe = `<path d="M${h[0] + side * d.thigh * 0.86} ${h[1]}L${k[0] + side * d.calf * 0.86} ${k[1]}L${a[0] + side * d.calf * 0.6} ${a[1]}" fill="none" stroke="${trim.base}" stroke-width="6"/>`;
      out += joined(legPieces(d, pose, side, loose ? 1.12 : 1.02, loose ? 1.24 : 1), t, { inside: (loose ? folds : knee) + stripe })
        + (loose ? cel(smooth([[a[0] - d.calf * 0.84, a[1] - 26], [a[0] + d.calf * 0.84, a[1] - 26], [a[0] + d.calf * 0.76, a[1] - 6], [a[0] - d.calf * 0.76, a[1] - 6]]), t, { w: 3 }) : "");
    }
    if (bare) {
      const T = d.thigh, j = { side } as Joints;
      const e = sides(j, h, k, [[-0.1, T * 0.9, T * 0.5], [0.2, T * 1.14, T * 0.92], [0.6, T * 1.28, T * 1.02]]);
      const q = mix(h, k, 0.63);
      const p = mix(h, k, 0.42);
      out += cel(bow([[300, 500], [300 + side * d.waist, 470], ...e.out.map((x): BowPt => [x[0], x[1]]), [q[0], q[1] + 5, 0.03], [e.inn[2][0], e.inn[2][1], 0.03], [300 + side * 2, 572]]), t, { inside: line(pen([[p[0] + side * T, p[1] - 26], [p[0] + side * 4, p[1] - 8], [p[0] - side * 10, p[1] - 10]], 3, 1, 0, 0.1), t.line)
        + `<path d="M${300 + side * (d.waist - 2)} 466L${e.out[1][0]} ${e.out[1][1]}L${e.out[2][0]} ${e.out[2][1]}" fill="none" stroke="${trim.base}" stroke-width="15"/>` });
    }
  }
  if (bottom === "hakama") {
    const L = legJoints(pose, -1, d), R = legJoints(pose, 1, d);
    const x0 = 300 - d.waist - 2, x1 = 300 + d.waist + 2;
    const half = (x: number, a: Pt, side: 1 | -1) => cel(bow([[x, 466], [300 - side * 4, 470], [300 - side * 8, 600, 0], [300 - side * 2, 838, 0.02 * side], [a[0] + side * 50, 846, -0.04 * side], [x + side * 26, 600, 0.04 * side]]), t, { inside: [0.25, 0.5, 0.75].map((q) => line(pen([[x + (300 - x) * q, 476], [a[0] + side * 50 + (300 - a[0] - side * 50) * q, 850]], 3, 0.3, 0.9), t.line)).join("") });
    out += half(x0, L.a, -1) + half(x1, R.a, 1);
  }
  return out;
}
/** The waist and seat, one shape across both legs. Goes over the bare torso. */
export function drawWaist(d: Dims, bottom: BottomId, t: Tone): string {
  if (bottom === "hakama") return "";
  const l: BowPt[] = [[300 - d.waist - 3, 466], [300 - d.hip - 3, 494], [300 - d.hip - 8, 520]];
  const shape = smooth([...l, [300 - 18, 566], [300, 574], [300 + 18, 566], ...flip(l).reverse(), [300, 471]]);
  return `<path d="${smooth(l, false)}${smooth(flip(l), false)}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` + cel(shape, t, { w: 0, dx: -3, dy: 0 })
    + line(pen([[300, 514], [301, 546], [300, 576]], 3, 0.1, 0.9), t.line)
    + (bottom === "tights" ? "" : line(pen([[293, 480], [289, 512]], 4.2, 0.8, 0.6, 0.2), "#fff") + line(pen([[307, 480], [312, 506]], 4.2, 0.8, 0.6, 0.2), "#fff"));
}

// ── Torso ────────────────────────────────────────────────────────────────────
const both = (l: BowPt[], mid: BowPt[] = []): BowPt[] => [...l, ...mid, ...flip(l).reverse()];
export function drawTorsoSkin(d: Dims, skin: SkinTone, b: Build, lineK: number): string {
  const l: BowPt[] = [[300 - d.neck, 196], [300 - d.neck - 1, 244], [300 - d.neck - 14, 264], [300 - d.sx * 0.66, 277], [300 - d.sx + 20, 291], [300 - d.sx + 15, 312], [300 - d.sx + 22, 342], [300 - d.lat, 366], [300 - d.waist, 440], [300 - d.waist, 478]];
  const n = skin.line;
  const o = ` opacity="${(0.35 + 0.65 * lineK).toFixed(2)}"`;
  const pecY = 356 + 8 * b.chest;
  const marks = line(pen([[300 - d.neck + 4, 262], [286, 270], [296, 284]], 2.6), n) + line(pen([[300 + d.neck - 4, 262], [314, 270], [304, 284]], 2.6), n)
    + line(pen([[298 - d.neck, 280], [262, 286], [236, 282]], 2.2), n) + line(pen([[302 + d.neck, 280], [338, 286], [364, 282]], 2.2), n)
    + (d.bust ? "" : line(pen([[300 - d.sx + 26, pecY - 22], [262, pecY], [296, pecY - 5]], 3), n, o) + line(pen([[300 + d.sx - 26, pecY - 22], [338, pecY], [304, pecY - 5]], 3), n, o)
      + line(pen([[300, 300], [301, 340], [300, 452]], 2.4), n, o)
      + [388, 414, 438].map((y) => line(pen([[276, y - 2], [288, y + 2], [298, y - 1]], 2), n, o) + line(pen([[324, y - 2], [312, y + 2], [302, y - 1]], 2), n, o)).join("")
      + line(pen([[258, 384], [266, 420], [272, 462]], 2.4), n, o) + line(pen([[342, 384], [334, 420], [328, 462]], 2.4), n, o))
    + line(pen([[299, 466], [301, 474]], 3, 0.6, 0.6), n);
  const chin = smooth([[268, 200], [332, 200], [330, 240], [318, 258], [300, 252], [284, 244]]);
  return cel(smooth(both(l)), skin, { inside: flat(chin, skin.shade) + marks });
}

interface TopParts { back: string; torso: string; front: string; sleeve: Sleeve | null; neck: string }
/** The torso of a garment: shoulder line to hem. */
function shell(d: Dims, o: { loose?: number; hem?: number; shoulder?: number; neck?: BowPt[] }): string {
  const g = o.loose ?? 0, hem = o.hem ?? 498, sh = o.shoulder ?? 0;
  const l: BowPt[] = [[300 - d.neck - 13, 263], [300 - d.sx * 0.66, 275 - g * 0.3], [300 - d.sx + 20, 290 - g * 0.3], [300 - d.sx + 14 - sh, 312], [300 - d.sx + 22 - g, 346], [300 - d.lat - 2 - g, 372], [300 - d.waist - 3 - g * 1.6, 440], [300 - d.hip - 3 - g, hem - 8], [300 - d.hip - 2 - g, hem, 1]];
  return smooth([...l, [300, hem + 5], ...flip(l).reverse(), ...(o.neck ?? [[318, 286], [300, 292], [282, 286]])]);
}
const folds = (d: Dims, t: Tone) => line(pen([[300 - d.waist - 4, 452], [278, 444], [292, 448]], 3, 1, 0, 0.1), t.line) + line(pen([[300 + d.waist + 4, 442], [326, 438], [312, 444]], 3, 1, 0, 0.1), t.line) + line(pen([[300 + d.hip, 484], [330, 476], [318, 480]], 2.6, 1, 0, 0.1), t.line)
  + line(pen([[300 - d.sx + 26, 346], [262, 362], [250, 372]], 2.8, 1, 0, 0.1), t.line) + line(pen([[300 + d.sx - 26, 346], [338, 362], [350, 372]], 2.8, 1, 0, 0.1), t.line);
const bustShade = (d: Dims, t: Tone) => d.bust ? line(pen([[252, 352], [272, 372], [298, 366]], 7, 0.1, 0, 0.5), t.shade) + line(pen([[302, 366], [328, 372], [348, 352]], 7, 0, 0.1, 0.5), t.shade) : line(pen([[246, 354], [270, 364], [297, 358]], 5, 0.1, 0, 0.5), t.shade) + line(pen([[303, 358], [330, 364], [354, 354]], 5, 0, 0.1, 0.5), t.shade);

/** A peak with a rising sun: the mark on everything Zenith makes. */
export const crest = (x: number, y: number, s: number, sun: string, peak: string) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="-2" r="14" fill="${sun}"/><path d="M-22 13L-6 -8L1 2L6 -4L22 13Z" fill="${peak}"/><path d="M-10.5 -2L-6 -8L-1.6 -1.7L-4 0L-6 -2L-8 0Z" fill="${sun}"/></g>`;

export function drawTop(id: TopId, d: Dims, m: Tone, c: Tone): TopParts {
  const none: TopParts = { back: "", torso: "", front: "", sleeve: null, neck: "" };
  const tankBody = (t: Tone, trim: Tone, scoop = 312) => {
    const l: BowPt[] = [[300 - d.neck - 6, 262], [300 - d.neck - 30, 268], [300 - d.sx + 31, 300], [300 - d.sx + 27, 344], [300 - d.lat - 2, 372], [300 - d.waist - 3, 440], [300 - d.hip - 3, 490], [300 - d.hip - 2, 498, 1]];
    const p = smooth([...l, [300, 503], ...flip(l).reverse(), [300 + d.neck + 2, 288], [300, scoop], [300 - d.neck - 2, 288]]);
    return cel(p, t, { inside: bustShade(d, t) + folds(d, t) + `<path d="${p}" fill="none" stroke="${trim.base}" stroke-width="9"/>` });
  };
  switch (id) {
    case "tank":
      return { ...none, torso: tankBody(m, c) + crest(300, 400, 1.35, c.base, m.line) };
    case "tee":
      return { ...none, torso: cel(shell(d, { loose: 7, hem: 506 }), m, { inside: bustShade(d, m) + folds(d, m) + `<path d="M${300 - d.neck - 13} 262Q300 316 ${300 + d.neck + 13} 262" fill="none" stroke="${c.base}" stroke-width="13"/>` }) + crest(300, 380, 1.9, c.base, m.line), sleeve: { to: 0.66, k: 1.24, t: m, trim: c } };
    case "fitted":
      return { ...none, torso: cel(shell(d, { neck: [[322, 254], [300, 260], [278, 254]] }), m, { inside: bustShade(d, m) + line(pen([[300, 268], [300, 350], [300, 496]], 2.4), m.line) + `<path d="M${300 - d.sx} 300L${300 - d.waist + 6} 440L${300 - d.hip} 500H200V300ZM${300 + d.sx} 300L${300 + d.waist - 6} 440L${300 + d.hip} 500H400V300Z" fill="${c.base}"/>` + [388, 414, 440].map((y) => line(pen([[278, y - 2], [290, y + 2], [298, y - 1]], 2.2), m.line) + line(pen([[322, y - 2], [310, y + 2], [302, y - 1]], 2.2), m.line)).join("") }), sleeve: { to: 1.96, k: 1.05, t: m, trim: c } };
    case "hoodie":
      return { ...none,
        back: cel(smooth([[238, 240], [262, 208], [338, 208], [362, 240], [366, 282], [300, 296], [234, 282]]), m),
        torso: cel(shell(d, { loose: 9, hem: 510 }), m, { inside: bustShade(d, m) + folds(d, m) + line(pen([[252, 480], [262, 440], [300, 432]], 3, 0.4, 0.4), m.line) + line(pen([[348, 480], [338, 440], [300, 432]], 3, 0.4, 0.4), m.line) + `<path d="M180 494H420V530H180Z" fill="${m.shade}"/>` + `<path d="M${300 - d.sx - 10} 344Q${300 - d.sx + 34} 306 ${300 - d.sx + 26} 270M${300 + d.sx + 10} 344Q${300 + d.sx - 34} 306 ${300 + d.sx - 26} 270" fill="none" stroke="${c.base}" stroke-width="10"/>` }) + crest(300, 398, 1.4, c.base, m.line),
        neck: cel(bow([[300 - d.neck - 22, 256], [300 - d.neck + 2, 244, 0.1], [300, 292, 0.1], [300 + d.neck - 2, 244, 0.1], [300 + d.neck + 22, 256, 0.1], [306, 314, -0.18], [294, 314], [300 - d.neck - 22, 256, -0.18]]), m, { w: 3.4 }) + line(pen([[288, 300], [285, 326], [287, 346]], 4.4, 1, 0.8, 0.3), "#fff") + line(pen([[312, 300], [316, 322], [313, 338]], 4.4, 1, 0.8, 0.3), "#fff") };
    case "track": {
      const inner = tankBody(tone("#f6f6fb"), tone("#f6f6fb"), 300);
      const flap = (s: 1 | -1) => { const p = (x: number, y: number, k?: number): BowPt => [300 + s * x, y, k]; return cel(smooth([p(d.neck + 4, 246), p(d.neck + 22, 260), p(d.sx * 0.7, 274), p(d.sx - 10, 285), p(d.sx + 1, 306), p(d.sx - 14, 346), p(d.lat + 10, 374), p(d.waist + 18, 444), p(d.hip + 14, 508, 1), p(30, 514, 1), p(24, 420), p(16, 330), p(d.neck - 6, 262)]), m, { inside: `<path d="M${300 + s * 120} 300L${300 + s * (d.waist + 4)} 300L${300 + s * (d.waist + 6)} 520L${300 + s * 120} 520Z" fill="${c.base}"/>` + `<path d="M${300 + s * 34} 500H${300 + s * 130}V530H${300 + s * 34}Z" fill="${m.shade}"/>` + line(pen([[300 + s * 26, 440], [300 + s * 46, 432], [300 + s * 56, 436]], 2.6, 1, 0, 0.1), m.line) }); };
      return { ...none, torso: inner + flap(-1) + flap(1), neck: cel(bow([[300 - d.neck - 16, 264], [300 - d.neck - 4, 228, 0.1], [300 - d.neck + 14, 250, -0.1], [288, 284, 0.05], [300 - d.neck - 16, 264, -0.1]]), c, { w: 3.2 }) + cel(bow([[300 + d.neck + 16, 264], [300 + d.neck + 4, 228, -0.1], [300 + d.neck - 14, 250, 0.1], [312, 284, -0.05], [300 + d.neck + 16, 264, 0.1]]), c, { w: 3.2 }), sleeve: { to: 1.94, k: 1.28, t: m, trim: c, stripe: c } };
    }
    case "gi": {
      const p = shell(d, { loose: 8, hem: 540, neck: [[322, 268], [304, 372, 1], [278, 268]] });
      return { ...none, torso: cel(p, m, { inside: folds(d, m) + line(pen([[304, 370], [296, 430], [272, 540]], 3.4, 0.6, 0.8), m.line) })
        + cel(bow([[300 + d.neck - 2, 250], [300 + d.neck + 18, 262], [312, 384, 0.04], [262, 470, 0.02], [250, 452], [298, 370, -0.02], [300 + d.neck - 2, 250, -0.05]]), c, { w: 3.2 })
        + cel(bow([[300 - d.neck + 2, 250], [300 - d.neck - 18, 262], [292, 366, -0.05], [304, 360], [300 - d.neck + 2, 250, 0.05]]), c, { w: 3.2 })
        + belt(d, tone("#1d1a2a"), 458),
        sleeve: { to: 0.92, k: 1.5, t: m } };
    }
    case "coat": case "zenith": {
      const gold = tone("#e8b23a");
      const trim = id === "zenith" ? gold : c;
      const base = tankBody(id === "zenith" ? tone("#1f1b30") : tone("#f4f2fb"), trim, 304);
      const back = `<g class="ch-cape">${cel(bow([[300 - d.sx + 4, 288], [300 - d.sx - 34, 480, -0.05], [300 - d.sx - 62, 770, 0.05], [246, 742, 0.12], [300, 790, 0.08], [364, 748, 0.1], [300 + d.sx + 84, 754, -0.1], [300 + d.sx + 42, 480, 0.06], [300 + d.sx - 4, 288, -0.05]]), { base: m.shade, shade: blend(m.shade, INK, 0.35) }, { w: 4.4, dx: 0, dy: -10, inside: `<path d="M180 700Q300 830 430 700V800H180Z" fill="${trim.base}" opacity=".9" transform="translate(0 34)"/>` + [[250, 330, 236, 720], [350, 330, 372, 720], [300, 340, 302, 740]].map(([a, b, x, y]) => line(pen([[a, b], [(a + x) / 2, (b + y) / 2], [x, y]], 4, 0.2, 0.5), blend(m.shade, INK, 0.5))).join("") })}</g>`;
      const flap = (s: 1 | -1) => { const p = (x: number, y: number, k = 0): BowPt => [300 + s * x, y, k * s]; return cel(bow([p(d.neck + 6, 258), p(d.sx * 0.72, 268, -0.05), p(d.sx + 8, 284, -0.08), p(d.sx + 20, 330, -0.14), p(d.sx + 22, 480, -0.04), p(d.sx - 6, 540, -0.02), p(d.waist + 8, 520, 0.02), p(d.waist - 6, 420, 0.04), p(d.neck + 12, 310, 0.06)]), m, { w: 4, inside: `<path d="M${300 + s * (d.waist - 6)} 540V420L${300 + s * (d.neck + 10)} 300" fill="none" stroke="${trim.base}" stroke-width="13"/>` + line(pen([[300 + s * (d.sx - 6), 300], [300 + s * (d.sx + 2), 380], [300 + s * (d.sx - 6), 470]], 4, 0.1, 0.3), m.line) }); };
      const col = (s: 1 | -1) => cel(bow([[300 + s * (d.neck + 2), 218], [300 + s * (d.neck + 26), 232, -0.05 * s], [300 + s * (d.neck + 24), 274, -0.1 * s], [300 + s * 8, 300, -0.08 * s], [300 + s * (d.neck - 2), 262, 0.05 * s]]), m, { w: 3.6, inside: `<path d="M${300 + s * (d.neck + 2)} 218L${300 + s * (d.neck + 26)} 232" stroke="${trim.base}" stroke-width="11"/>` });
      const pad = id === "zenith" ? ([-1, 1] as const).map((s) => cel(bow([[300 + s * (d.sx - 26), 270], [300 + s * (d.sx + 26), 282, -0.2 * s], [300 + s * (d.sx + 32), 322, -0.12 * s], [300 + s * (d.sx - 10), 312, 0.14 * s]]), gold, { w: 3.6 })).join("") : "";
      return { ...none, back, torso: base + crest(300, 400, 1.4, trim.base, "#3a3357") + flap(-1) + flap(1) + pad, neck: col(-1) + col(1), sleeve: null };
    }
    case "haori": {
      const base = cel(shell(d, { neck: [[320, 266], [302, 352, 1], [280, 266]] }), tone("#221d33"), { inside: folds(d, tone("#221d33")) }) + belt(d, c, 456);
      const wave = (y: number) => `<path d="M100 ${y}q14 -18 28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0V${y + 14}H100Z" fill="${c.base}"/>`;
      const flap = (s: 1 | -1) => { const p = (x: number, y: number, k = 0): BowPt => [300 + s * x, y, k * s]; return cel(bow([p(d.neck + 2, 252), p(d.sx * 0.72, 268, -0.05), p(d.sx + 2, 288, -0.08), p(d.sx + 2, 350, -0.05), p(d.hip + 26, 500, -0.03), p(d.hip + 40, 640, 0.02), p(34, 654, -0.06), p(26, 420, 0.03), p(d.neck - 4, 268, 0.03)]), m, { w: 4, inside: wave(616) + wave(640) + `<path d="M${300 + s * 34} 660L${300 + s * 27} 420L${300 + s * (d.neck - 2)} 262" fill="none" stroke="${c.base}" stroke-width="18"/>` + line(pen([[300 + s * (d.sx - 20), 350], [300 + s * (d.waist + 16), 470], [300 + s * (d.hip + 20), 620]], 3.4, 0.1, 0.4), m.line) }); };
      return { ...none, back: `<g class="ch-cape">${cel(bow([[300 - d.sx + 10, 300], [300 - d.hip - 44, 640], [300 + d.hip + 44, 640, 0.05], [300 + d.sx - 10, 300]]), { base: m.shade, shade: blend(m.shade, INK, 0.4) })}</g>`, torso: base + flap(-1) + flap(1), sleeve: { to: 1.6, k: 1.86, t: m, trim: c } };
    }
    case "mantle": {
      const steel = tone("#8f97b8");
      const base = cel(shell(d, { neck: [[322, 254], [300, 260], [278, 254]] }), m, { inside: bustShade(d, m) + folds(d, m) }) + cel(bow([[300 - d.sx + 30, 292], [300 + d.sx - 30, 292, 0.1], [300 + d.lat + 1, 372, -0.06], [330, 398, 0.06], [300, 424, 0.04], [270, 398, 0.04], [300 - d.lat - 1, 372, 0.06], [300 - d.sx + 30, 292, -0.06]]), steel, { dx: -6, dy: -7, inside: line(pen([[300, 360], [300, 424]], 3, 0.4, 0.8), steel.line) + `<path d="M${300 - d.lat - 4} 366L268 390L300 416L332 390L${300 + d.lat + 4} 366" fill="none" stroke="${c.base}" stroke-width="7"/>` }) + crest(300, 352, 1.5, c.base, INK) + belt(d, c, 462);
      const fur = "M" + Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (1 - i / 14); return `${(300 + Math.cos(a) * (d.sx + 14)).toFixed(1)} ${(258 + Math.sin(a) * 58).toFixed(1)}L${(300 + Math.cos(a - 0.1) * (d.sx - 6)).toFixed(1)} ${(256 + Math.sin(a - 0.1) * 44).toFixed(1)}`; }).join("L") + `L${300 + d.neck + 6} 236Q300 286 ${300 - d.neck - 6} 236Z`;
      const cape = `<g class="ch-cape">${cel(bow([[300 - d.sx + 6, 284], [300 - d.sx - 40, 500, -0.05], [300 - d.sx - 54, 800, 0.04], [270, 770, 0.12], [340, 812, 0.1], [300 + d.sx + 70, 780, 0.08], [300 + d.sx + 44, 500, 0.05], [300 + d.sx - 6, 284, -0.05]]), { base: c.base, shade: c.shade }, { w: 4.4, dx: 0, dy: -8, inside: [[256, 330, 236, 760], [344, 330, 368, 760]].map(([a, b, x, y]) => line(pen([[a, b], [(a + x) / 2, (b + y) / 2], [x, y]], 4, 0.2, 0.5), c.line)).join("") })}</g>`;
      return { ...none, back: cape, torso: base, neck: cel(fur, tone("#f1ecff"), { w: 3.6 }), sleeve: { to: 1.96, k: 1.06, t: m, trim: steel } };
    }
  }
}
function belt(d: Dims, t: Tone, y: number): string {
  return cel(smooth([[300 - d.waist - 9, y], [300, y + 7], [300 + d.waist + 9, y], [300 + d.waist + 10, y + 21, 1], [300, y + 29], [300 - d.waist - 10, y + 21, 1]]), t, { w: 3.2 })
    + cel(bow([[296, y + 18], [272, y + 84, -0.05], [288, y + 90], [306, y + 24, 0.05]]), t, { w: 3.2 }) + cel(bow([[302, y + 18], [322, y + 76, 0.05], [308, y + 84], [294, y + 24, -0.05]]), t, { w: 3.2 }) + cel(smooth([[288, y + 6], [312, y + 6], [314, y + 26], [286, y + 26]]), t, { w: 3.2 });
}
