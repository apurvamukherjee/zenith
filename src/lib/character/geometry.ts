// Drawing primitives for the character: shapes go in as points, SVG path data
// comes out. Pure, no DOM.

export type Pt = readonly [number, number];
/** A point plus how far the edge arriving at it bows out, as a share of its length. */
export type BowPt = readonly [number, number, number?];

const r = (n: number) => Math.round(n * 10) / 10;
export const pt = (p: Pt) => `${r(p[0])} ${r(p[1])}`;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** Mirrored across the middle of the drawing. */
export function flip(pts: readonly Pt[]): Pt[];
export function flip(pts: readonly BowPt[]): BowPt[];
export function flip(pts: readonly BowPt[]): BowPt[] { return pts.map(([x, y, k]): BowPt => (k === undefined ? [600 - x, y] : [600 - x, y, k])); }

/** Corners stay sharp, edges bow: hair spikes, collars, cloth. Positive bows left of travel. */
export function bow(pts: BowPt[], close = true): string {
  let d = `M${pt([pts[0][0], pts[0][1]])}`;
  const n = pts.length;
  for (let i = 1; i <= (close ? n : n - 1); i++) {
    const a = pts[i - 1], b = pts[i % n];
    const k = b[2] ?? 0;
    if (i === n && !k) break;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    d += k ? `Q${pt([mx + dy * k, my - dx * k])} ${pt([b[0], b[1]])}` : `L${pt([b[0], b[1]])}`;
  }
  return close ? `${d}Z` : d;
}

/** Catmull-Rom through the points. A third value of 1 keeps that point a corner. */
export function smooth(pts: BowPt[], close = true): string {
  const n = pts.length;
  const at = (i: number) => (close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${pt([pts[0][0], pts[0][1]])}`;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const k = 1 / 6;
    const c1: Pt = p1[2] ? [p1[0], p1[1]] : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2: Pt = p2[2] ? [p2[0], p2[1]] : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${pt(c1)} ${pt(c2)} ${pt([p2[0], p2[1]])}`;
  }
  return close ? `${d}Z` : d;
}

function sample(pts: readonly Pt[], per = 4): Pt[] {
  if (pts.length === 2) return Array.from({ length: per + 1 }, (_, i) => mix(pts[0], pts[1], i / per));
  const out: Pt[] = [];
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      const f = (k: 0 | 1) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const normal = (a: Pt, b: Pt): Pt => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return [-dy / l, dx / l];
};

/** A pen stroke that swells and tapers. `from`/`to` are the width at each end as a share of `w`. */
export function pen(pts: readonly Pt[], w: number, from = 0, to = 0, peak = 0.45): string {
  const s = sample(pts);
  const n = s.length - 1;
  const left: Pt[] = [], right: Pt[] = [];
  s.forEach((p, i) => {
    const t = i / n;
    const e = t < peak ? lerp(from, 1, Math.sin((t / peak) * Math.PI / 2)) : lerp(1, to, 1 - Math.cos(((t - peak) / (1 - peak)) * Math.PI / 2));
    const nn = normal(s[Math.max(0, i - 1)], s[Math.min(n, i + 1)]);
    const h = (w * e) / 2;
    left.push([p[0] + nn[0] * h, p[1] + nn[1] * h]);
    right.push([p[0] - nn[0] * h, p[1] - nn[1] * h]);
  });
  return `M${left.map(pt).join("L")}L${right.reverse().map(pt).join("L")}Z`;
}

