import { TbArrowBarDown, TbPlus, TbX } from "react-icons/tb";
import type { DropStageDto } from "../../db/types";

const round = (n: number) => Math.max(0, Math.round(n * 100) / 100);

/** Only the stages worth saving. */
export const validDrops = (drops: readonly DropStageDto[]) => {
  const kept = drops.filter((s) => s.weightKg > 0 && s.reps > 0);
  return kept.length ? kept : undefined;
};

/** The weight-drop stages of one set: shared by the live set and the editor. */
export function DropStages({ top, drops, onChange, step }: {
  top: { weightKg: number; reps: number }; drops: DropStageDto[]; onChange: (d: DropStageDto[]) => void; step: number;
}) {
  const patch = (i: number, p: Partial<DropStageDto>) => onChange(drops.map((d, idx) => (idx === i ? { ...d, ...p } : d)));
  function add() {
    const last = drops[drops.length - 1] ?? top;
    onChange([...drops, { weightKg: round(Math.round((last.weightKg * 0.8) / step) * step), reps: last.reps }]);
  }
  return (
    <div className="dr">
      {drops.map((d, i) => (
        <div key={i} className="dr-row">
          <span className="dr-tag">↓{i + 1}</span>
          <button type="button" className="dr-mini" aria-label={`Drop ${i + 1}: less weight`} onClick={() => patch(i, { weightKg: round(d.weightKg - step) })}>−</button>
          <span className="dr-val">{d.weightKg}<small>kg</small></span>
          <button type="button" className="dr-mini" aria-label={`Drop ${i + 1}: more weight`} onClick={() => patch(i, { weightKg: round(d.weightKg + step) })}>+</button>
          <span className="dr-x">×</span>
          <button type="button" className="dr-mini" aria-label={`Drop ${i + 1}: fewer reps`} onClick={() => patch(i, { reps: Math.max(1, d.reps - 1) })}>−</button>
          <span className="dr-val">{d.reps}</span>
          <button type="button" className="dr-mini" aria-label={`Drop ${i + 1}: more reps`} onClick={() => patch(i, { reps: d.reps + 1 })}>+</button>
          <button type="button" className="dr-mini dr-mini--del" aria-label={`Remove drop ${i + 1}`} onClick={() => onChange(drops.filter((_, idx) => idx !== i))}><TbX /></button>
        </div>
      ))}
      <button type="button" className="dr-add" onClick={add}>
        {drops.length ? <><TbPlus size={14} /> Another drop</> : <><TbArrowBarDown size={14} /> Drop set</>}
      </button>
    </div>
  );
}
