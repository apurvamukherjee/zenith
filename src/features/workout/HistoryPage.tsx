import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { App, Popconfirm } from "antd";
import dayjs from "dayjs";
import { TbChevronDown, TbHistory, TbNote, TbTrash, TbTrophyFilled } from "react-icons/tb";
import type { ExerciseDto, WorkoutSetDto } from "../../db/types";
import { PageTransition } from "../../components/PageTransition";
import { SectionTitle } from "../../components/SectionTitle";
import { EmptyState } from "../../components/EmptyState";
import { todayKey } from "../../lib/date.utils";
import { fmtLoad } from "../../lib/workout.utils";
import { isBodyweight } from "../../lib/training/exercise";
import { deleteSession, restoreSession } from "../gym/session";
import { SetSheet } from "../gym/SetSheet";
import { ExerciseSheet } from "../gym/ExerciseSheet";
import { usePastWorkouts, useWeekBars, type PastWorkout, type WeekBar } from "./useWorkoutHistory";
import "../gym/train.css";
import "./history.css";

const PAGE = 20;
const WEEKS = 10;

function weekStarts(): string[] {
  const monday = dayjs().startOf("isoWeek");
  return Array.from({ length: WEEKS }, (_, i) => todayKey(monday.subtract(WEEKS - 1 - i, "week").toDate()));
}

const tonnes = (kg: number) => (kg >= 10_000 ? `${(kg / 1000).toFixed(1)} t` : `${kg.toLocaleString()} kg`);

function Weeks({ bars }: { bars: WeekBar[] }) {
  const [at, setAt] = useState(bars.length - 1);
  const max = Math.max(1, ...bars.map((b) => b.volume));
  const b = bars[at];
  const label = at === bars.length - 1 ? "This week" : at === bars.length - 2 ? "Last week" : `Week of ${dayjs(b.weekStart).format("D MMM")}`;
  return (
    <section className="hw" aria-label="Weekly volume">
      <div className="hw-head"><b>{tonnes(b.volume)}</b><span>{label}, {b.days} {b.days === 1 ? "day" : "days"} trained</span></div>
      <div className="hw-bars">
        {bars.map((x, i) => (
          <button key={x.weekStart} type="button" aria-pressed={i === at} onClick={() => setAt(i)}
            aria-label={`Week of ${dayjs(x.weekStart).format("D MMM")}: ${tonnes(x.volume)}, ${x.days} days`}>
            <i style={{ height: `${x.volume ? 8 + (x.volume / max) * 92 : 3}%` }} />
          </button>
        ))}
      </div>
    </section>
  );
}

function Workout({ w, open, onToggle, onEdit, onExercise }: {
  w: PastWorkout; open: boolean; onToggle: () => void; onEdit: (s: WorkoutSetDto, ex?: ExerciseDto) => void; onExercise: (id: number) => void;
}) {
  const { message } = App.useApp();
  const d = dayjs(w.session.date);
  async function remove() {
    const snap = await deleteSession(w.session.id!);
    if (!snap) return;
    const key = `undo-session-${w.session.id}`;
    message.open({
      type: "info", duration: 8, key,
      content: <span>{w.title} deleted <button type="button" className="st-undo" onClick={() => { void restoreSession(snap); message.destroy(key); }}>Undo</button></span>,
    });
  }
  return (
    <li className={`hx${open ? " is-open" : ""}`}>
      <button type="button" className="hx-main" aria-expanded={open} onClick={onToggle}>
        <span className="hx-date"><b>{d.format("D")}</b><small>{d.format("ddd")}</small></span>
        <span className="hx-text">
          <span className="hx-title">{w.title}</span>
          <span className="hx-meta">{w.sets.length} sets · {w.volume.toLocaleString()} kg{w.session.durationMin ? ` · ${w.session.durationMin} min` : ""}</span>
        </span>
        {w.prs > 0 && <span className="hx-pr" aria-label={`${w.prs} records`}><TbTrophyFilled size={14} /> {w.prs}</span>}
        <TbChevronDown size={18} className="hx-chev" />
      </button>
      {open && (
        <div className="hx-body">
          {w.session.notes && <p className="hx-note"><TbNote size={15} /> {w.session.notes}</p>}
          {w.lifts.map((l) => (
            <div key={l.name} className="hx-lift">
              <button type="button" className="hx-lift__name" disabled={!l.ex} onClick={() => l.ex && onExercise(l.ex.id!)}>{l.name}</button>
              <div className="hx-sets">
                {l.sets.map((s) => (
                  <button key={s.id} type="button" className={s.isPR ? "is-pr" : ""} disabled={!l.ex} onClick={() => onEdit(s, l.ex)}
                    aria-label={`Set ${s.setIndex}, ${fmtLoad(s.weightKg, isBodyweight(l.ex))} for ${s.reps}${s.isPR ? ", record" : ""}. Edit`}>
                    {fmtLoad(s.weightKg, isBodyweight(l.ex))}<i>×</i>{s.reps}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <Popconfirm title="Delete this workout?" description={`All ${w.sets.length} sets go with it.`} okText="Delete" cancelText="Keep it" okButtonProps={{ danger: true }} onConfirm={() => void remove()}>
            <button type="button" className="hx-del"><TbTrash size={15} /> Delete workout</button>
          </Popconfirm>
        </div>
      )}
    </li>
  );
}

/** Every workout you've logged. Tap one to open it, tap a set to fix it. */
export function HistoryPage() {
  const nav = useNavigate();
  const [limit, setLimit] = useState(PAGE);
  const data = usePastWorkouts(limit);
  const starts = useMemo(weekStarts, []);
  const bars = useWeekBars(starts);
  const [open, setOpen] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ set: WorkoutSetDto; ex?: ExerciseDto } | null>(null);
  const [exercise, setExercise] = useState<number | null>(null);

  const months = useMemo(() => {
    const by = new Map<string, PastWorkout[]>();
    for (const w of data?.workouts ?? []) {
      const k = dayjs(w.session.date).format("MMMM YYYY");
      by.set(k, [...(by.get(k) ?? []), w]);
    }
    return [...by];
  }, [data]);

  return (
    <PageTransition>
      <SectionTitle eyebrow="Training log" title="Past workouts" />
      {data && data.workouts.length === 0 ? (
        <EmptyState icon={<TbHistory size={40} />} title="No workouts yet" hint="Finish your first one on Train and it lands here, set by set." actionLabel="Go train" onAction={() => nav("/workout")} />
      ) : (
        <>
          {bars && <Weeks bars={bars} />}
          {months.map(([month, list]) => (
            <section key={month}>
              <div className="z-list-title is-spaced"><span>{month}</span><span className="hx-count">{list.length}</span></div>
              <ul className="hx-list">
                {list.map((w) => (
                  <Workout key={w.session.id} w={w} open={open === w.session.id} onToggle={() => setOpen(open === w.session.id ? null : w.session.id!)}
                    onEdit={(set, ex) => setEditing({ set, ex })} onExercise={setExercise} />
                ))}
              </ul>
            </section>
          ))}
          {data?.more && <button type="button" className="z-btn z-btn--block hx-more" onClick={() => setLimit(limit + PAGE)}>Show older</button>}
        </>
      )}
      <SetSheet set={editing?.set ?? null} ex={editing?.ex} onClose={() => setEditing(null)} />
      <ExerciseSheet exerciseId={exercise} onClose={() => setExercise(null)} />
    </PageTransition>
  );
}
