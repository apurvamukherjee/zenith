import { blend, cel, INK, line, tone, type Tone } from "./cel";
import { bow, pen, smooth, type BowPt, type Pt } from "./geometry";
import type { Dims } from "./body";

export type HeadGearId = "none" | "headband" | "headphones" | "glasses" | "shades" | "earrings" | "fox" | "crown";
export type NeckGearId = "none" | "towel" | "scarf" | "tags";
export type AuraId = "none" | "ember" | "tide" | "bolt" | "petal" | "void" | "sun";

export interface GearArt { behind: string; over: string; top: string }

/** `behind` goes under the hair at the back, `over` on the face under the fringe, `top` over everything. */
export function drawHeadGear(id: HeadGearId, c: Tone): GearArt {
  const none: GearArt = { behind: "", over: "", top: "" };
  switch (id) {
    case "headband": {
      const tail = (pts: BowPt[]) => cel(bow(pts), c, { w: 3.4 });
      return {
        ...none,
        behind: `<g class="ch-tails">${tail([[362, 118], [410, 128, 0.2], [446, 108, -0.14], [476, 128, 0.14], [462, 138], [444, 128, -0.1], [408, 148, 0.14], [360, 134, -0.2]])}${tail([[362, 124], [396, 156, 0.16], [418, 196, -0.1], [450, 214, 0.1], [440, 228], [404, 208, -0.1], [380, 166, 0.12], [358, 138, -0.12]])}</g>`,
        top: cel(bow([[236, 112], [300, 92, 0.12], [364, 112, 0.12], [365, 132], [300, 112, -0.12], [235, 132, -0.12]]), c, { w: 3.4, dy: -3 })
          + `<circle cx="300" cy="103" r="7.4" fill="#fff"/><path d="M291 107L297 99L300 103L303 100L309 107Z" fill="${c.base}"/>`,
      };
    }
    case "headphones":
      return {
        behind: cel(bow([[224, 146], [228, 40, 0.3], [300, 14, 0.16], [372, 40, 0.16], [376, 146, 0.3], [366, 146], [360, 50, -0.28], [300, 28, -0.14], [240, 50, -0.14], [234, 146, -0.28]]), tone("#2c2840"), { w: 3.4 }),
        over: "",
        top: [-1, 1].map((s) => cel(smooth([[300 + s * 62, 134], [300 + s * 78, 132], [300 + s * 84, 156], [300 + s * 78, 182], [300 + s * 62, 180]]), c, { w: 3.6 }) + cel(smooth([[300 + s * 76, 140], [300 + s * 86, 144], [300 + s * 87, 168], [300 + s * 76, 174]]), tone("#2c2840"), { w: 3 })).join(""),
      };
    case "glasses": case "shades": {
      const dark = id === "shades";
      const lens = (s: 1 | -1) => { const d = smooth([[300 + s * 9, 146], [300 + s * 34, 142], [300 + s * 58, 147], [300 + s * 56, 170], [300 + s * 34, 180], [300 + s * 12, 173]]); return `<path d="${d}" fill="${dark ? "#241c38" : "#dff3ff"}" fill-opacity="${dark ? 0.92 : 0.28}" stroke="${dark ? INK : c.base}" stroke-width="4.4"/>` + `<path d="M${300 + s * 34 - 14} 172L${300 + s * 34 + 4} 146" stroke="#fff" stroke-width="5" opacity="${dark ? 0.5 : 0.7}"/>`; };
      return { ...none, top: lens(-1) + lens(1) + `<path d="M291 154Q300 148 309 154M242 150L232 146M358 150L368 146" fill="none" stroke="${dark ? INK : c.base}" stroke-width="4.4" stroke-linecap="round"/>` };
    }
    case "earrings":
      return { ...none, over: [-1, 1].map((s) => cel(bow([[300 + s * 71, 184], [300 + s * 76, 198], [300 + s * 71, 214], [300 + s * 66, 198]]), c, { w: 2.6 }) + `<circle cx="${300 + s * 71}" cy="183" r="3.4" fill="#f6d36b" stroke="${INK}" stroke-width="1.8"/>`).join("") };
    case "fox": {
      // A festival mask worn pushed up on the side of the head.
      const m = cel(bow([[-34, -8], [-38, -42, 0.06], [-14, -24, 0.05], [14, -24, -0.06], [38, -42, 0.05], [34, -8, 0.06], [18, 26, 0.1], [0, 40, 0.05], [-18, 26, 0.05], [-34, -8, 0.1]]), tone("#fbf7f2"), { w: 3.6,
        inside: `<path d="M-32 -34L-18 -22L-30 -14ZM32 -34L18 -22L30 -14Z" fill="${c.base}"/>` + line(pen([[-24, -2], [-14, -8], [-5, 0]], 4.6, 0.2, 0.4)) + line(pen([[24, -2], [14, -8], [5, 0]], 4.6, 0.2, 0.4)) + `<path d="M-4 24H4L0 31Z" fill="${INK}"/>` + [[-26, 12, -10, 16], [-22, 20, -9, 22], [26, 12, 10, 16], [22, 20, 9, 22]].map(([a, b, x, y]) => line(pen([[a, b], [(a + x) / 2, (b + y) / 2 + 1], [x, y]] as Pt[], 2.6, 0.6, 0), c.base)).join("") });
      return { ...none, top: `<g transform="translate(364 84) rotate(24) scale(1.06)">${m}</g>` };
    }
    case "crown":
      return { ...none, behind: `<g class="ch-halo"><circle cx="300" cy="96" r="104" fill="none" stroke="#f6c945" stroke-width="7"/>${Array.from({ length: 16 }, (_, i) => `<path d="M297 -26L300 -48L303 -26Z" fill="#f6c945" transform="rotate(${i * 22.5} 300 96)"/>`).join("")}<circle cx="300" cy="96" r="104" fill="none" stroke="${INK}" stroke-width="1.6"/></g>` };
    default: return none;
  }
}

export function drawNeckGear(id: NeckGearId, d: Dims, c: Tone): string {
  switch (id) {
    case "towel": {
      const w = tone("#fdfbff");
      const side = (s: 1 | -1) => cel(bow([[300 + s * (d.neck + 1), 240], [300 + s * (d.neck + 32), 256, -0.1 * s], [300 + s * (d.neck + 36), 402, -0.03 * s], [300 + s * (d.neck + 6), 408], [300 + s * (d.neck - 4), 290, 0.04 * s]]), w, { w: 3.6, inside: `<path d="M200 370H400V380H200ZM200 386H400V390H200Z" fill="${c.base}"/>` });
      return side(-1) + side(1);
    }
    case "scarf":
      return `<g class="ch-tails">${cel(bow([[324, 262], [372, 296, 0.14], [430, 290, -0.12], [482, 316, 0.12], [470, 338], [426, 320, -0.12], [364, 330, 0.14], [312, 284, -0.14]]), c, { w: 3.6 })}</g>`
        + cel(smooth([[300 - d.neck - 18, 242], [300 - d.neck - 4, 224], [300, 238], [300 + d.neck + 4, 224], [300 + d.neck + 18, 242], [300 + d.neck + 12, 270], [300, 286], [300 - d.neck - 12, 270]]), c, { w: 3.6, inside: line(pen([[270, 246], [298, 262], [328, 252]], 3.4, 0.3, 0), c.line) + line(pen([[276, 262], [300, 274], [322, 268]], 3, 0.3, 0), c.line) });
    case "tags":
      return `<path d="M${300 - d.neck} 256Q300 372 ${300 + d.neck} 256" fill="none" stroke="${INK}" stroke-width="5"/><path d="M${300 - d.neck} 256Q300 372 ${300 + d.neck} 256" fill="none" stroke="#c9cfe6" stroke-width="2.6"/>`
        + cel(smooth([[290, 310], [301, 309], [303, 334], [291, 335]]), tone("#c9cfe6"), { w: 2.6 }) + cel(smooth([[299, 312], [310, 314], [307, 338], [296, 336]]), c, { w: 2.6 });
    default: return "";
  }
}

// ── Aura ─────────────────────────────────────────────────────────────────────
const AURA: Record<Exclude<AuraId, "none">, [string, string, string]> = {
  ember: ["#ff3b2f", "#ff9a3c", "#ffe08a"], tide: ["#1f6bff", "#4fc3ff", "#d6f6ff"], bolt: ["#ffb300", "#ffe14a", "#fffbd6"],
  petal: ["#ff5d9e", "#ffa9cb", "#ffe6f0"], void: ["#5b2bd6", "#a06bff", "#e6d5ff"], sun: ["#ff8a00", "#ffd23f", "#fff6cf"],
};
export const auraColor = (id: AuraId) => (id === "none" ? "" : AURA[id][1]);

/** Tongues of flame standing around the body, tallest in the middle, leaning outward. */
function flame(w: number, h: number, seed: number): string {
  const n = 5, base = 975, step = w / n;
  const half: BowPt[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const out = (i + 0.5) * step, env = 1 - (i / n) ** 1.6 * 0.72, j = ((i * 5 + seed * 3) % 7) / 7;
    half.push([out + step * (0.5 + i * 0.16), base - h * env * (0.8 + 0.22 * j), i === n - 1 ? 0.12 : 0.2]);
    half.push([i * step * 0.98, base - h * env * (0.5 + 0.1 * j), -0.22]);
  }
  half.pop();
  const L: BowPt[] = [[300 - w, base], ...half.map(([x, y, k]): BowPt => [300 - x, y, k])];
  const R: BowPt[] = [];
  const rev = [...half].reverse();
  rev.forEach(([x, y], i) => R.push([300 + x + (i % 2 ? 6 : -4), y + (i % 2 ? 14 : -10), i % 2 ? -0.22 : 0.2]));
  return bow([...L, [300, base - h * 0.62, -0.2], ...R, [300 + w, base, 0.14]]);
}
export function drawAura(id: AuraId): { behind: string; front: string } {
  if (id === "none") return { behind: "", front: "" };
  const [a, b, c] = AURA[id];
  if (id === "petal") {
    const petal = (x: number, y: number, r: number, s: number, i: number) => `<g class="ch-petal" style="animation-delay:${-i * 0.7}s"><path d="M0 -12C9 -10 11 3 2 13L0 9L-2 13C-11 3 -9 -10 0 -12Z" transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="${i % 3 ? b : c}" stroke="${a}" stroke-width="1.6"/></g>`;
    const all = Array.from({ length: 22 }, (_, i) => petal(70 + ((i * 173) % 460), 40 + ((i * 97) % 820), (i * 53) % 360, 1 + ((i * 7) % 5) / 5, i));
    return { behind: `<ellipse cx="300" cy="460" rx="220" ry="470" fill="${b}" opacity=".22"/>` + all.slice(0, 14).join(""), front: all.slice(14).join("") };
  }
  if (id === "sun") {
    const rays = Array.from({ length: 24 }, (_, i) => `<path d="M286 -220L300 -${i % 2 ? 340 : 440}L314 -220Z" transform="translate(0 420) rotate(${i * 15} 300 0)" fill="${i % 2 ? b : a}"/>`).join("");
    return { behind: `<g class="ch-halo">${rays}</g><circle cx="300" cy="420" r="218" fill="${b}"/><circle cx="300" cy="420" r="192" fill="${c}"/>`, front: "" };
  }
  const bolts = id === "bolt" || id === "void"
    ? [[96, 200, 1, 0], [494, 300, -1, 1], [120, 620, 1, 2], [476, 660, -1, 3]].map(([x, y, s, i]) => `<g class="ch-bolt" style="animation-delay:${i * 0.37}s"><path d="M0 0L34 -46L22 -8L58 -20L8 60L18 14L-10 24Z" transform="translate(${x} ${y}) scale(${s * 1.25} 1.25)" fill="${c}" stroke="${a}" stroke-width="3" stroke-linejoin="round"/></g>`).join("") : "";
  const sparks = Array.from({ length: 12 }, (_, i) => `<g class="ch-spark" style="animation-delay:${-i * 0.31}s"><path d="M0 -10L3 0L0 10L-3 0Z" transform="translate(${90 + ((i * 131) % 420)} ${300 + ((i * 89) % 520)})" fill="${c}"/></g>`).join("");
  return {
    behind: `<g class="ch-aura"><path d="${flame(214, 960, 3)}" fill="${a}"/></g><g class="ch-aura ch-aura--b"><path d="${flame(184, 820, 5)}" fill="${b}"/></g><g class="ch-aura"><path d="${flame(150, 660, 2)}" fill="${c}"/></g>`,
    front: bolts + sparks,
  };
}
export const softShade = (c: string) => blend(c, INK, 0.3);
