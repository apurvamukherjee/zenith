import { blend, cel, clip, flat, INK, line, type Tone } from "./cel";
import { bow, flip, pen, smooth, type BowPt, type Pt } from "./geometry";

// The head faces us, centred on x = 300: crown at y 58, eyes at 154, chin at 228.
export type FaceId = "sharp" | "soft" | "square";
export type EyeId = "sharp" | "fierce" | "round" | "calm" | "sleepy";
export type BrowId = "straight" | "arched" | "heavy" | "thin";
export type Mood = "calm" | "grin" | "focus" | "fired" | "smirk" | "tired" | "shut" | "shock";

export interface SkinTone { base: string; shade: string; line: string; blush: string }

const FACE: Record<FaceId, BowPt[]> = {
  // left half, temple to chin
  sharp: [[238, 120], [236, 150], [241, 178], [254, 202], [276, 221], [294, 229]],
  soft: [[237, 120], [235, 152], [240, 181], [255, 206], [278, 222], [294, 227]],
  square: [[237, 120], [236, 152], [240, 184], [253, 209], [275, 226], [291, 231]],
};
export function facePath(id: FaceId): string {
  const l = FACE[id];
  return smooth([[300, 60], [262, 74], ...l, ...flip(l).reverse(), [338, 74]]);
}

function ear(skin: SkinTone, side: 1 | -1): string {
  const L: BowPt[] = [[240, 142], [229, 138], [223, 148], [226, 166], [234, 180], [242, 182]];
  const pts = side === -1 ? L : flip(L);
  const inner: Pt[] = [[236, 147], [229, 149], [231, 162], [237, 170]];
  return cel(smooth(pts), skin, { w: 3, dx: -2, dy: -1 }) + line(pen(side === -1 ? inner : flip(inner), 1.8), skin.line);
}

// ── Eyes ─────────────────────────────────────────────────────────────────────
// Drawn for the eye on our right, around (0,0): +x is outward.
interface EyeShape { white: BowPt[]; lash: Pt[]; w: number; crease: Pt[]; low: Pt[]; iris: [number, number, number, number]; flick?: Pt[][] }
const EYES: Record<EyeId, EyeShape> = {
  sharp: {
    white: [[-16, 3, 0], [-9, -6], [3, -10], [14, -6], [18, -1, 1], [13, 7], [3, 10], [-9, 8]],
    lash: [[-18, 4], [-10, -7], [3, -12], [15, -8], [23, -3]], w: 6.4, crease: [[-8, -13], [4, -17], [16, -13]],
    low: [[0, 11], [9, 10], [15, 6]], iris: [1, 0, 9.4, 12.2],
  },
  fierce: {
    white: [[-17, 4], [-8, -3], [5, -8], [17, -9, 1], [15, 3], [6, 8], [-7, 8]],
    lash: [[-20, 4], [-8, -5], [6, -10], [18, -11], [27, -14]], w: 7.4, crease: [[-4, -12], [8, -17], [20, -18]],
    low: [[2, 9], [10, 7], [16, 1]], iris: [2, -1, 8.6, 10.8],
  },
  round: {
    white: [[-15, 4], [-12, -8], [0, -15], [12, -10], [17, 1], [12, 11], [0, 14], [-11, 11]],
    lash: [[-18, 3], [-13, -10], [0, -17], [13, -13], [22, -2]], w: 6.8, crease: [[-10, -18], [2, -22], [15, -17]],
    low: [[-3, 15], [7, 14], [14, 9]], iris: [0, 0, 11, 14.6], flick: [[[15, -10], [21, -13], [26, -14]]],
  },
  calm: {
    white: [[-16, 1], [-8, -7], [3, -9], [14, -4], [19, 4, 1], [12, 9], [1, 10], [-10, 8]],
    lash: [[-18, 2], [-9, -9], [3, -11], [15, -6], [24, 4]], w: 5.8, crease: [[-8, -14], [4, -16], [17, -10]],
    low: [[-1, 11], [8, 11], [15, 8]], iris: [1, 0, 9.4, 12],
  },
  sleepy: {
    white: [[-16, 1], [-6, -4], [6, -5], [18, 0], [14, 7], [3, 10], [-9, 8]],
    lash: [[-19, 1], [-6, -6], [7, -7], [23, 1]], w: 6.4, crease: [[-10, -12], [4, -15], [18, -10]],
    low: [[-1, 11], [8, 10], [15, 6]], iris: [1, 1, 9.4, 11.4],
  },
};

function openEye(shape: EyeShape, color: Tone, side: 1 | -1, o: { squint: number; tiny: boolean; lashes: boolean; look: Pt }): string {
  const s = 1 - o.squint;
  const sq = (pts: readonly Pt[]) => pts.map(([x, y]): Pt => [x, y * s]);
  const white = smooth(shape.white.map(([x, y, k]): BowPt => [x, y * s, k]));
  const [ix, iy, rx0, ry0] = shape.iris;
  const k = o.tiny ? 0.55 : 1;
  const rx = rx0 * k, ry = ry0 * k * (o.squint > 0.3 ? 0.9 : 1);
  // Gaze is in screen space, so it flips with the mirrored eye.
  const cx = ix * 0.4 + o.look[0] * side, cy = iy + o.look[1];
  const deep = blend(color.shade, INK, 0.5);
  const iris = `<g transform="translate(${cx} ${cy})">`
    + `<ellipse rx="${rx + 1.3}" ry="${ry + 1.3}" fill="${deep}"/>`
    + `<ellipse rx="${rx}" ry="${ry}" fill="${color.shade}"/>`
    + `<ellipse cy="${ry * 0.42}" rx="${rx * 0.8}" ry="${ry * 0.56}" fill="${color.base}"/>`
    + `<path d="M${-rx * 0.62} ${ry * 0.5}Q0 ${ry * 1.12} ${rx * 0.62} ${ry * 0.5}Q0 ${ry * 0.72} ${-rx * 0.62} ${ry * 0.5}" fill="${color.light}"/>`
    + `<ellipse cy="${-ry * 0.06}" rx="${rx * 0.4}" ry="${ry * 0.44}" fill="${blend(deep, "#0a0612", 0.6)}"/>`
    + `</g>`;
  // The light sits on the same side of both eyes.
  const hx = cx - rx * 0.42 * side, hy = cy - ry * 0.42;
  const glint = `<ellipse cx="${hx}" cy="${hy}" rx="${rx * 0.36}" ry="${ry * 0.27}" fill="#fff"/><circle cx="${cx + rx * 0.42 * side}" cy="${cy + ry * 0.44}" r="${rx * 0.17}" fill="#fff" opacity=".9"/>`;
  return `<path d="${white}" fill="#fff"/>`
    + clip(white, `${iris}<path d="${pen(sq(shape.lash).map((p): Pt => [p[0], p[1] + 5]), 9, 0.6, 0.4)}" fill="#6d5d96" opacity=".42"/>${glint}`)
    + line(pen(sq(shape.lash), shape.w, 0.25, 0.05, 0.58))
    + (shape.flick ?? []).map((f) => line(pen(f, 4, 1, 0, 0.1))).join("")
    + (o.lashes ? line(pen(sq([[14, -8], [21, -11], [27, -16]]), 3.4, 1, 0, 0.1)) + line(pen(sq([[17, -4], [24, -5], [30, -8]]), 3, 1, 0, 0.1)) : "")
    + line(pen(sq(shape.low), 1.8, 0, 0.2, 0.7))
    + line(pen(shape.crease.map(([x, y]): Pt => [x, y * (0.55 + 0.45 * s)]), 1.5));
}

const shutEye = (up: boolean) => up
  ? line(pen([[-17, 3], [-8, -6], [3, -8], [14, -3], [20, 4]], 5.4, 0.2, 0.1))
  : line(pen([[-17, -1], [-7, 5], [4, 6], [15, 2], [22, -3]], 5, 0.2, 0.05)) + line(pen([[13, 4], [18, 8], [21, 8]], 2.6, 1, 0, 0.1));

// ── Brows ────────────────────────────────────────────────────────────────────
const BROWS: Record<BrowId, { p: Pt[]; w: number }> = {
  straight: { p: [[-19, 2], [-4, -2], [12, -3], [25, 3]], w: 6 },
  arched: { p: [[-18, 3], [-3, -5], [12, -7], [26, 2]], w: 4.8 },
  heavy: { p: [[-20, 2], [-4, -3], [12, -4], [27, 4]], w: 9 },
  thin: { p: [[-17, 1], [-2, -4], [12, -5], [25, 1]], w: 3.2 },
};
interface MoodDef { brow: [number, number]; squint: number; look?: Pt; tiny?: boolean; shut?: "up" | "down"; mouth: (skin: SkinTone) => string; blush?: boolean }

const TEETH = "#fff9f4", MAW = "#7a1f35", TONGUE = "#e8707c";
const mouthOpen = (d: string, teeth: string, tongue: string) => cel(d, { base: MAW, shade: MAW }, { w: 3.2, dx: 0, dy: 0, inside: flat(tongue, TONGUE) + flat(teeth, TEETH) });
const MOODS: Record<Mood, MoodDef> = {
  calm: { brow: [0, 0], squint: 0, mouth: (s) => line(pen([[290, 207], [299, 209], [310, 206]], 3)) + line(pen([[296, 214], [303, 214]], 1.6), s.line) },
  grin: { brow: [-4, -3], squint: 0.06, blush: true, mouth: () => mouthOpen(bow([[280, 199], [320, 198, 0.07], [300, 217, 0.28], [280, 199, 0.28]]), "M276 194H324V204Q300 207.5 276 204Z", "M286 224Q300 207.5 315 223V228H286Z") },
  focus: { brow: [9, 5], squint: 0.12, mouth: (s) => line(pen([[288, 209], [300, 206], [312, 209]], 3.2, 0.3, 0.3)) + line(pen([[295, 214], [305, 214]], 1.7), s.line) },
  fired: { brow: [14, 7], squint: 0.1, mouth: () => mouthOpen(bow([[280, 199], [300, 197, 0.05], [320, 199, 0.05], [316, 217, -0.16], [300, 222, -0.12], [284, 217, -0.12], [280, 199, -0.16]]), "M276 194H324V204.5Q300 207.5 276 204.5ZM284 219Q300 212 316 219V224H284Z", "M288 217Q300 207 312 217V220H288Z") },
  smirk: { brow: [6, 2], squint: 0.12, mouth: (s) => line(pen([[286, 208], [298, 210], [312, 206], [318, 200]], 3.4, 0.2, 0.35)) + line(pen([[317, 198], [321, 201]], 2.2, 0.5, 0.2)) + line(pen([[296, 215], [305, 214]], 1.6), s.line) },
  tired: { brow: [-9, 0], squint: 0.42, look: [0, 2], mouth: () => cel(smooth([[293, 206], [300, 203], [308, 206], [306, 213], [300, 215], [294, 213]]), { base: MAW, shade: MAW }, { w: 2.8, dx: 0, dy: 0 }) },
  shut: { brow: [-3, -4], squint: 0, shut: "down", mouth: () => line(pen([[290, 206], [300, 210], [310, 206]], 3)) },
  shock: { brow: [-7, -8], squint: -0.12, tiny: true, mouth: () => mouthOpen(smooth([[292, 203], [300, 200], [308, 203], [310, 213], [300, 220], [290, 213]]), "M284 196H316V204H284Z", "M292 219Q300 210 308 219Z") },
};
export const MOOD_IDS = Object.keys(MOODS) as Mood[];

export interface FaceSpec {
  face: FaceId; eyes: EyeId; brows: BrowId; mood: Mood; skin: SkinTone; eye: Tone; brow: string; lashes: boolean;
  mark: "none" | "plaster" | "scar" | "freckles" | "stubble" | "warpaint";
  /** Drawn on the face before the fringe: its shadow. */
  fringe: string;
}

export function drawFace(s: FaceSpec): string {
  const { skin } = s;
  const d = facePath(s.face);
  const m = MOODS[s.mood];
  const shape = EYES[s.eyes];
  const eye = (side: 1 | -1) => {
    const x = 300 + side * 31.5;
    const inner = m.shut ? shutEye(m.shut === "up") : openEye(shape, s.eye, side, { squint: m.squint, tiny: Boolean(m.tiny), lashes: s.lashes, look: m.look ?? [0, 0] });
    return `<g transform="translate(${x} 160) scale(${side * 1.16} 1.16)">${m.shut ? inner : `<g class="ch-eye">${inner}</g>`}</g>`;
  };
  const b = BROWS[s.brows];
  const brow = (side: 1 | -1) => `<g transform="translate(${300 + side * 32} ${133 + m.brow[1] - (s.eyes === "round" ? 5 : 0)}) scale(${side} 1) rotate(${-m.brow[0]})">${line(pen(b.p, b.w, 0.7, 0.05, 0.35), s.brow)}</g>`;
  const blush = m.blush || s.lashes
    ? `<g opacity=".5" fill="${skin.blush}"><ellipse cx="262" cy="184" rx="13" ry="6"/><ellipse cx="338" cy="184" rx="13" ry="6"/></g>` + [256, 262, 268, 332, 338, 344].map((x) => line(pen([[x + 2, 180], [x - 2, 188]], 1.5), skin.line, ' opacity=".55"')).join("")
    : "";
  const marks: Record<FaceSpec["mark"], string> = {
    none: "",
    plaster: `<g transform="rotate(-7 300 180)">${cel(smooth([[282, 175], [318, 175], [320, 180], [318, 186], [282, 186], [280, 180]]), { base: "#fbe9cf", shade: "#e2c6a4" }, { w: 2.6, dx: -1, dy: -2 })}<path d="M294 177v8M306 177v8" stroke="#c9a37e" stroke-width="1.4"/></g>`,
    scar: line(pen([[336, 130], [333, 152], [337, 184]], 3.4), blend(skin.shade, "#8a2f3a", 0.45)) + line(pen([[330, 176], [342, 173]], 1.8), blend(skin.shade, "#8a2f3a", 0.45)),
    freckles: ([[256, 178], [264, 182], [272, 178], [328, 178], [336, 182], [344, 178], [268, 187], [332, 187]] as Pt[]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="${skin.line}" opacity=".7"/>`).join(""),
    stubble: `<path d="${smooth([[247, 190], [262, 208], [286, 218], [300, 220], [314, 218], [338, 208], [353, 190], [346, 212], [322, 232], [300, 236], [278, 232], [254, 212]])}" fill="${blend(skin.shade, "#3b2f4a", 0.35)}" opacity=".5"/>`,
    warpaint: [0, 1].map((i) => line(pen([[246, 176 + i * 9], [262, 178 + i * 9], [274, 176 + i * 9]], 5, 0.5, 0), "#d8202f") + line(pen([[354, 176 + i * 9], [338, 178 + i * 9], [326, 176 + i * 9]], 5, 0.5, 0), "#d8202f")).join(""),
  };
  // Shadow: under the fringe, and down the far side of the face.
  const side = smooth([[352, 120], [364, 118], [366, 190], [330, 232], [300, 236], [322, 222], [343, 200], [352, 176]]);
  const inside = flat(side, skin.shade) + `<path d="${s.fringe}" fill="${skin.shade}" transform="translate(3 10)"/>` + (s.mark === "stubble" ? marks.stubble : "") + blush;
  return ear(skin, -1) + ear(skin, 1)
    + cel(d, skin, { dx: 0, dy: 0, inside })
    + (s.mark !== "stubble" ? marks[s.mark] : "")
    + (s.mark === "plaster" ? "" : line(pen([[301, 176], [305, 187], [299, 190]], 2.6, 0.1, 0.4, 0.7), skin.line))
    + m.mouth(skin)
    + eye(-1) + eye(1)
    + brow(-1) + brow(1);
}
