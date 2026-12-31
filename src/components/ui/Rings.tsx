import { useId, type ReactNode } from "react";
import { motion } from "framer-motion";

interface RingSpec {
  key: string;
  pct: number;
  /** Any CSS color (CSS vars included) or a two-stop gradient. Applied via
   *  `style`, where vars resolve inside SVG — unlike presentation attributes. */
  color: string | [string, string];
}

interface Props {
  rings: RingSpec[];
  size?: number;
  stroke?: number;
  gap?: number;
  reduced?: boolean;
  /** Seconds before the first ring starts drawing. */
  delay?: number;
  children?: ReactNode;
}

// Concentric rings, inked and painted: one per input, so a composite score never
// hides what it's made of. Also used single-ring as a generic progress dial.
export function Rings({ rings, size = 152, stroke = 10, gap = 3.5, reduced, delay = 0.15, children }: Props) {
  const uid = useId().replace(/:/g, "");
  const c = size / 2;
  const inner = stroke - Math.min(4, stroke * 0.4); // what's left inside the ink
  return (
    <div className="z-rings" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden style={{ overflow: "visible", display: "block" }}>
        <defs>
          {rings.map((ring) => Array.isArray(ring.color) && (
            <linearGradient key={ring.key} id={`${uid}-${ring.key}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" style={{ stopColor: ring.color[0] }} />
              <stop offset="100%" style={{ stopColor: ring.color[1] }} />
            </linearGradient>
          ))}
        </defs>
        <g transform={`rotate(-90 ${c} ${c})`}>
          {rings.map((ring, i) => {
            const r = c - stroke / 2 - i * (stroke + gap);
            const p = Math.max(0, Math.min(100, ring.pct)) / 100;
            const t = delay + i * 0.12;
            const draw = {
              initial: reduced ? false as const : { pathLength: 0, opacity: 0 },
              animate: { pathLength: p, opacity: p > 0 ? 1 : 0 },
              transition: reduced
                ? { duration: 0 }
                : { pathLength: { type: "spring" as const, stiffness: 42, damping: 14, delay: t }, opacity: { duration: 0.2, delay: t } },
            };
            return (
              <g key={ring.key}>
                <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} style={{ stroke: "var(--line)" }} />
                <circle cx={c} cy={c} r={r} fill="none" strokeWidth={inner} style={{ stroke: "var(--surface-3)" }} />
                <motion.circle cx={c} cy={c} r={r} fill="none" strokeWidth={inner} strokeLinecap="round"
                  style={{ stroke: Array.isArray(ring.color) ? `url(#${uid}-${ring.key})` : ring.color }} {...draw} />
                {inner > 5 && <motion.circle cx={c} cy={c} r={r + inner * 0.22} fill="none" strokeWidth={inner * 0.17} strokeLinecap="round" stroke="rgba(255,255,255,.7)" {...draw} />}
              </g>
            );
          })}
        </g>
      </svg>
      {children && <div className="z-rings__center">{children}</div>}
    </div>
  );
}
