import { useMemo } from "react";
import { useSetting } from "../hooks/useSettings";

// Egg #15 — the Zenith mountain range. Every mythic-tier badge ever unlocked
// adds one distant peak. Starts as a lone silhouette; ends as a full range.
// Zero UI clutter — only ever seen on the Settings → About screen.
export function MountainGrows() {
  const peaks = Math.max(1, Number(useSetting("mountainPeaks") ?? 0) + 1);

  // Deterministic layout: each peak gets a fixed slot along X so the range
  // is stable across renders. `peaks` clamps to a comfortable maximum of 10.
  const slots = useMemo(() => {
    const N = Math.min(10, peaks);
    const arr: Array<{ cx: number; h: number; w: number; fill: string }> = [];
    for (let i = 0; i < N; i++) {
      const cx = N === 1 ? 128 : 30 + (i * 240) / Math.max(1, N - 0.4);
      const rand = seed(i * 137.5); // deterministic
      const h = 55 + rand * 30;                       // 55–85
      const w = 45 + rand * 25;                       // 45–70
      arr.push({
        cx, h, w,
        fill: ["#7a86c9", "#5b67b4", "#8f7bc4"][i % 3],
      });
    }
    // Sort so back peaks paint first.
    return arr.sort((a, b) => a.h - b.h);
  }, [peaks]);

  return (
    <div style={{ background: "linear-gradient(180deg, #2f8fe8, #bfe3ff)", borderRadius: "var(--panel-r)", overflow: "hidden", border: "var(--panel)", boxShadow: "var(--drop)" }}>
      <svg viewBox="0 0 300 112" width="100%" height="140" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <circle cx={250} cy={26} r={13} fill="#fff3b8" stroke="#17122b" strokeWidth={2} />
        {slots.map((s, i) => {
          const top = 110 - s.h, cap = s.h * 0.3, half = (s.w / 2) * 0.3;
          return (
            <g key={i} stroke="#17122b" strokeWidth={2} strokeLinejoin="round">
              <path d={`M${s.cx - s.w / 2} 112L${s.cx} ${top}L${s.cx + s.w / 2} 112Z`} fill={s.fill} />
              <path d={`M${s.cx} ${top}L${s.cx + s.w / 2} 112H${s.cx + s.w * 0.12}Z`} fill="#17122b" fillOpacity={0.24} stroke="none" />
              <path d={`M${s.cx - half} ${top + cap}L${s.cx} ${top}L${s.cx + half} ${top + cap}L${s.cx + half * 0.3} ${top + cap * 0.75}L${s.cx - half * 0.2} ${top + cap * 1.15}Z`} fill="#fff" />
            </g>
          );
        })}
      </svg>
      <div style={{ padding: "7px 10px 9px", borderTop: "2px solid var(--line)", background: "var(--surface)", color: "var(--ink)", fontSize: 12.5, fontWeight: 700, textAlign: "center" }}>
        Mythic peaks earned: {Math.max(0, peaks - 1)} · own the peak
      </div>
    </div>
  );
}

function seed(n: number): number {
  // Simple deterministic pseudo-random in [0, 1).
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
