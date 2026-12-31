import { PARTS, type PartStat } from "../../lib/character/progress";

const C = 150, CY = 124, R = 86;
const at = (i: number, r: number) => { const a = (i / PARTS.length) * Math.PI * 2 - Math.PI / 2; return [C + r * Math.cos(a), CY + r * Math.sin(a)] as const; };
const ring = (k: number | ((i: number) => number)) => PARTS.map((_, i) => at(i, R * (typeof k === "number" ? k : k(i))).map((n) => n.toFixed(1)).join(" ")).join("L");

// The stats page out of a character book: six parts, a grade each, all from
// sets that were really logged.
export function PowerPanel({ stats }: { stats: PartStat[] }) {
  const strongest = [...stats].sort((a, b) => b.sets - a.sets)[0];
  const shown = (i: number) => 0.12 + 0.88 * stats[i].size;
  return (
    <div className="pw">
      <figure className="pw-chart">
        <svg viewBox="0 0 300 250" role="img" aria-label={stats.map((s) => `${s.name} ${s.grade}`).join(", ")}>
          <path d={`M${ring(1)}Z`} className="pw-back" />
          {[0.75, 0.5, 0.25].map((k) => <path key={k} d={`M${ring(k)}Z`} className="pw-ring" />)}
          {PARTS.map((p, i) => <path key={p.id} d={`M${C} ${CY}L${at(i, R).join(" ")}`} className="pw-ring" />)}
          <path d={`M${ring(shown)}Z`} className="pw-shape" />
          {PARTS.map((p, i) => { const [x, y] = at(i, R * shown(i)); return <circle key={p.id} cx={x} cy={y} r="4.5" className="pw-dot" />; })}
          {PARTS.map((p, i) => { const [x, y] = at(i, R + (i % 3 === 0 ? 20 : 10)); return <text key={p.id} x={x} y={y + 5} className="pw-label" textAnchor={i % 3 === 0 ? "middle" : i < 3 ? "start" : "end"}>{p.name}</text>; })}
        </svg>
      </figure>
      <p className="mk-note">{strongest.sets > 0 ? `Most of your work went into ${strongest.name.toLowerCase()}: ${Math.round(strongest.sets).toLocaleString()} sets. What you train is what grows on the drawing.` : "Log your first set and the drawing starts to fill out. What you train is what grows."}</p>
      <ul className="pw-list">
        {stats.map((s) => (
          <li key={s.id}>
            <b className="pw-grade" data-grade={s.grade}>{s.grade}</b>
            <div>
              <span>{s.name}<small>{Math.round(s.sets).toLocaleString()} sets</small></span>
              <span className="pw-bar"><i style={{ width: `${s.next ? (s.sets / (s.sets + s.next.sets)) * 100 : 100}%` }} /></span>
              <small>{s.next ? `${s.next.sets.toLocaleString()} more for ${s.next.grade}` : "Top grade"}</small>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
