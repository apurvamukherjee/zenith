import type { CSSProperties, ReactNode } from "react";
import { burstPath, speedPath } from "../../lib/ink";
import "./manga.css";

const BURST = burstPath(12, 35, 3);
/** Inked star. Give it a `color`; the outline is the page's pen. */
export function Burst({ color = "var(--accent)", className = "" }: { color?: string; className?: string }) {
  return (
    <svg className={`burst ${className}`} viewBox="0 0 100 100" aria-hidden>
      <path d={BURST} transform="translate(2.5 4)" fill="var(--line)" stroke="var(--line)" strokeWidth="7" strokeLinejoin="round" />
      <path d={BURST} fill={color} stroke="var(--line)" strokeWidth="4.5" strokeLinejoin="round" />
    </svg>
  );
}

const LINES = speedPath(400, 400, 200, 200, 84, 96, 2);
/** Speed lines closing on the middle of the parent. Decoration, behind everything. */
export function SpeedLines({ color = "var(--ink)", opacity = 1, className = "" }: { color?: string; opacity?: number; className?: string }) {
  return <svg className={`speed ${className}`} viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden><path d={LINES} fill={color} opacity={opacity} /></svg>;
}

/** A drawn sound effect. Always decoration: say the same thing in words nearby. */
export function Sfx({ children, className = "", style }: { children: string; className?: string; style?: CSSProperties }) {
  return <span className={`sfx ${className}`} lang="ja" aria-hidden style={style} data-t={children}>{children}</span>;
}

export function Bubble({ children, tail = "right", className = "" }: { children: ReactNode; tail?: "right" | "left" | "down"; className?: string }) {
  return (
    <div className={`bub bub--${tail} ${className}`}>
      {children}
      <svg viewBox="0 0 34 26" aria-hidden><path d="M2 2Q18 6 32 24Q14 22 2 20" /></svg>
    </div>
  );
}

/** The red seal beside a page title. The title says it in words. */
export function Stamp({ children }: { children: string }) {
  return <span className="stamp" lang="ja" aria-hidden>{children}</span>;
}
