import { TbCheck, TbLock } from "react-icons/tb";
import { unlocksAt } from "../../lib/character/progress";
import { LEVELS } from "../../lib/xp";

/** Every level and what it opens, the next one first. */
export function UnlockLadder({ level }: { level: number }) {
  const rows = LEVELS.filter((l) => l.level > 0).map((l) => ({ ...l, items: unlocksAt(l.level) }));
  const ahead = rows.filter((r) => r.level > level), behind = rows.filter((r) => r.level <= level).reverse();
  const row = (r: (typeof rows)[number], next = false) => (
    <li key={r.level} className={`ul-row${r.level <= level ? " is-open" : ""}${next ? " is-next" : ""}`}>
      <b>{r.level}</b>
      <div>
        <span>{r.name}{r.level <= level ? <TbCheck size={14} strokeWidth={3} /> : <small>{next ? "Next up · " : ""}{r.xpRequired.toLocaleString()} XP</small>}</span>
        <p>{r.items.map((i) => <em key={i.kind + i.id}>{r.level > level && <TbLock size={11} />}{i.name}</em>)}</p>
      </div>
    </li>
  );
  return (
    <div className="ul">
      {ahead.length > 0 && <ol className="ul-list">{ahead.map((r, i) => row(r, i === 0))}</ol>}
      {behind.length > 0 && <><h3 className="z-list-title">Already yours</h3><ol className="ul-list">{behind.map((r) => row(r))}</ol></>}
    </div>
  );
}
