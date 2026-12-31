// Cel paint: flat colour, one hard-edged shadow, an ink outline that is heavier
// on the side away from the light. The light is always up and to the left.

export const INK = "#1b1426";

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const hex = (c: Rgb) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
export const blend = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as Rgb); };
const luma = (c: string) => { const [r, g, b] = rgb(c); return (r * 299 + g * 587 + b * 114) / 255000; };

export interface Tone { base: string; shade: string; light: string; line: string }

/** Cloth, hair and metal: shadows lean violet, as painted cels do. */
export function tone(base: string): Tone {
  const l = luma(base);
  const [r, g, b] = rgb(base);
  const k = l > 0.85 ? [0.74, 0.76, 0.9] : [0.6, 0.55, 0.72];
  const shade = hex([r * k[0], g * k[1], b * k[2] + 8]);
  return { base, shade, light: blend(base, "#ffffff", l > 0.7 ? 0.7 : 0.32), line: blend(shade, INK, 0.55) };
}

let seq = 0;
export interface CelOptions {
  /** Outline width. 0 leaves it off. */
  w?: number;
  /** How far the lit area slides toward the light; the strip it uncovers is the shadow. */
  dx?: number; dy?: number;
  /** Extra marks, clipped to the shape. */
  inside?: string;
  ink?: string;
}

/** One closed shape. */
export function cel(d: string, t: Pick<Tone, "base" | "shade">, o: CelOptions = {}): string {
  const { w = 3.6, dx = -5, dy = -4, inside = "", ink = INK } = o;
  const id = `z${(seq = (seq + 1) % 1e6).toString(36)}`;
  return `${w ? `<path d="${d}" fill="${ink}" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" transform="translate(.5 .7)"/>` : ""}`
    + `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${t.shade}"/>`
    + `<g clip-path="url(#${id})"><path d="${d}" fill="${t.base}" transform="translate(${dx} ${dy})"/>${inside}</g>`;
}

export interface Piece { fill: string; ink: string }

/** Several pieces that share one outline, so no line shows where they join. */
export function joined(pieces: Piece[], t: Pick<Tone, "base" | "shade">, o: CelOptions = {}): string {
  const { w = 3.6, dx = -5, dy = -3, inside = "", ink = INK } = o;
  const id = `z${(seq = (seq + 1) % 1e6).toString(36)}`;
  const all = (fill: string, shift = "") => pieces.map((p) => `<path d="${p.fill}" fill="${fill}"${shift}/>`).join("");
  return (w ? `<path d="${pieces.map((p) => p.ink).join("")}" fill="none" stroke="${ink}" stroke-width="${(w * 1.12).toFixed(2)}" stroke-linejoin="round" stroke-linecap="round" transform="translate(.5 .7)"/>` : "")
    + `<clipPath id="${id}">${pieces.map((p) => `<path d="${p.fill}"/>`).join("")}</clipPath>${all(t.shade)}`
    + `<g clip-path="url(#${id})">${all(t.base, ` transform="translate(${dx} ${dy})"`)}${inside}</g>`;
}

export const line = (d: string, fill = INK, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
export const flat = line;
export const clip = (d: string, inner: string) => { const id = `z${(seq = (seq + 1) % 1e6).toString(36)}`; return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; };
