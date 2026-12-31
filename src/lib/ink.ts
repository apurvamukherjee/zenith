// The two marks every page of manga is built from: the starburst and speed
// lines. Fixed seeds, so a re-render never redraws them differently.

/** 0 to 1, the same every time for the same pair. */
const chance = (i: number, seed: number) => { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };

/** A shouting bubble or impact star in a 100 × 100 box. */
export function burstPath(points: number, inner: number, seed = 1): string {
  const out: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const tip = i % 2 === 0;
    const r = tip ? 50 - 7 * chance(i, seed) : inner + 4 * chance(i, seed);
    const a = ((i + (tip ? 0.35 * (chance(i, seed + 5) - 0.5) : 0)) / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    out.push(`${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${out.join("L")}Z`;
}

/** Wedges rushing in at a point from outside the frame, for a w × h box. */
export function speedPath(w: number, h: number, cx: number, cy: number, count: number, clear: number, seed = 1): string {
  const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.05;
  let d = "";
  for (let i = 0; i < count; i++) {
    const a = ((i + chance(i, seed) * 0.8) / count) * Math.PI * 2;
    const half = (0.0035 + 0.013 * chance(i, seed + 1) ** 2) * (90 / count + 0.4);
    const near = clear * (0.8 + 0.75 * chance(i, seed + 2));
    const at = (r: number, t: number) => `${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`;
    d += `M${at(near, a)}L${at(far, a - half)}L${at(far, a + half)}Z`;
  }
  return d;
}
