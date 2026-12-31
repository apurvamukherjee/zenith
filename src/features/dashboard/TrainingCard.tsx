import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { TbPlayerPlayFilled, TbStarFilled, TbClock, TbStack2, TbCalendarEvent, TbZzz, TbBarbell, TbCheck } from "react-icons/tb";
import { TrainingHeroBg, SetsBar } from "./TrainingHeroArt";
import type { TrainingToday } from "./useHomeData";
import { MUSCLE_LABELS } from "../../config/exerciseLibrary";

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function TrainingCard({ t, rocky }: { t: TrainingToday | undefined; rocky: boolean }) {
  if (!t) return <div className="hb-train hb-train--loading" />;

  if (!t.day) {
    const tomorrow = t.next && t.next.weekday === (new Date().getDay() + 1) % 7;
    return (
      <Link to="/planner" className="hb-train hb-train--rest">
        <TrainingHeroBg rest />
        <div className="hb-train__content">
          <span className="gothic-eyebrow"><TbZzz size={13} /> Rest day</span>
          <div className="hb-train__title display">Recovery</div>
          <p className="hb-train__copy">Muscle is built between sessions. Eat, hydrate, sleep.</p>
          {t.next && (
            <div className="hb-train__chips">
              <span className="hb-chip"><TbCalendarEvent size={13} /> Next: {t.next.name} · {tomorrow ? "Tomorrow" : WEEKDAY[t.next.weekday]}</span>
            </div>
          )}
        </div>
      </Link>
    );
  }

  const done = t.finished;
  const started = t.doneSets > 0;

  return (
    <Link to="/workout" className={`hb-train${done ? " is-done" : ""}`}>
      <TrainingHeroBg />
      <div className="hb-train__content">
        <span className="gothic-eyebrow">{done ? "Today's training: complete" : started ? "Continued" : "Today's training"}</span>
        <div className="hb-train__title display">
          {t.day.name}
          {rocky && <span title="Rocky Mode — 40+ sets today" aria-label="Rocky Mode" className="hb-train__rocky"><TbStarFilled size={16} /></span>}
        </div>
        {t.muscles.length > 0 && (
          <div className="hb-train__chips">
            {t.muscles.slice(0, 4).map((m) => <span key={m} className="hb-chip">{MUSCLE_LABELS[m]}</span>)}
            {t.muscles.length > 4 && <span className="hb-chip">+{t.muscles.length - 4}</span>}
          </div>
        )}
        <div className="hb-train__stats">
          <span><TbStack2 size={14} /> {t.exercises} exercises · {t.totalSets} sets</span>
          {!done && t.minutesLeft > 0 && <span><TbClock size={14} /> ~{t.minutesLeft} min{started ? " left" : ""}</span>}
          {done && t.volume > 0 && <span><TbBarbell size={14} /> {t.volume.toLocaleString()} kg moved</span>}
        </div>
        {t.totalSets > 0 && (done ? (
          <div className="hb-train__done"><TbCheck size={18} strokeWidth={3.5} /> All {t.totalSets} sets done</div>
        ) : (
          <div className="hb-train__progress">
            <div style={{ flex: 1 }}>
              <SetsBar done={t.doneSets} total={t.totalSets} />
              <div className="hb-train__count">{t.nextSet ? <><b>{t.nextSet.name}</b> {t.nextSet.load}</> : `${t.doneSets}/${t.totalSets} sets`}</div>
            </div>
            <motion.span className="hb-train__cta" whileTap={{ scale: 0.92 }}>
              <TbPlayerPlayFilled size={14} /> {started ? "Resume" : "Start"}
            </motion.span>
          </div>
        ))}
      </div>
    </Link>
  );
}
