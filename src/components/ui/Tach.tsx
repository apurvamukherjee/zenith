import type { ReactNode } from "react";

// Rev counter: one lit segment per unit of work, the last stretch in the
// redline. Progress you can read from across the gym floor.

const SWEEP = 250;             // degrees, open at the bottom
const START = -SWEEP / 2;      // 0° points up
const REDLINE = 0.75;          // the last quarter runs hot
const MAX_SEGMENTS = 30;

const polar = (c: number, r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [c + r * Math.cos(a), c + r * Math.sin(a)];
};

function arc(c: number, r: number, from: number, to: number): string {
  const [x1, y1] = polar(c, r, from);
  const [x2, y2] = polar(c, r, to);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function Tach({ done, total, size = 104, stroke = 9, label, children }: {
  done: number; total: number; size?: number; stroke?: number; label: string; children?: ReactNode;
}) {
  // Past the cap segments stop meaning "one set" and become plain percentages.
  const n = Math.min(Math.max(total, 1), MAX_SEGMENTS);
  const lit = total > 0 ? Math.floor((Math.min(done, total) / total) * n + 1e-9) : 0;
  const c = size / 2;
  const r = c - stroke / 2 - 1;
  const gap = n > 20 ? 2.4 : 3.6;
  const seg = SWEEP / n;
  const full = total > 0 && done >= total;
  return (
    <div className={`z-tach${full ? " is-full" : ""}`} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {Array.from({ length: n }, (_, i) => {
          const from = START + i * seg + gap / 2;
          return (
            <path key={i} d={arc(c, r, from, from + seg - gap)} fill="none" strokeWidth={stroke}
              className={`z-tach__seg${i < lit ? " is-on" : ""}${(i + 1) / n > REDLINE ? " is-hot" : ""}${i === lit - 1 ? " is-tip" : ""}`} />
          );
        })}
        <path d={arc(c, r - stroke / 2 - 3.5, START + REDLINE * SWEEP, START + SWEEP)} fill="none" strokeWidth={1.5} className="z-tach__red" />
      </svg>
      <div className="z-tach__center">{children}</div>
    </div>
  );
}
