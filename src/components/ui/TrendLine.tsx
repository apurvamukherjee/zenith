import { useId } from "react";
import { useTokens } from "../../hooks/useTokens";

export interface TrendPoint { label: string; value: number }

const W = 320;
const H = 96;
const PAD = 8;

// A small line for "is it going up?". Hand-drawn SVG so the Train screen
// doesn't have to load the charting library for one curve.
export function TrendLine({ points, unit = "", label }: { points: TrendPoint[]; unit?: string; label: string }) {
  const t = useTokens();
  const id = useId().replace(/:/g, "");
  if (points.length < 2) return null;
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const x = (i: number) => PAD + (i / (points.length - 1)) * (W - PAD * 2);
  const y = (v: number) => H - PAD - ((v - lo) / span) * (H - PAD * 2 - 6);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <figure className="z-trend" role="img" aria-label={`${label}: from ${points[0].value}${unit} on ${points[0].label} to ${last.value}${unit} on ${last.label}, best ${hi}${unit}`}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={t.accent} stopOpacity="0.35" /><stop offset="100%" stopColor={t.accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${x(points.length - 1)} ${H} L${x(0)} ${H} Z`} fill={`url(#${id})`} />
        <path d={line} fill="none" stroke={t.accent} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(points.length - 1)} cy={y(last.value)} r="4.5" fill={t.accent} stroke="var(--surface)" strokeWidth="2" />
      </svg>
      <figcaption aria-hidden><span>{points[0].label}</span><span>{last.label}</span></figcaption>
    </figure>
  );
}
