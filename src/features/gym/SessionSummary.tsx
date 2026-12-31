import { useEffect, useMemo, useState } from "react";
import { App, Input } from "antd";
import { motion } from "framer-motion";
import { TbArrowBackUp, TbShare2, TbTrophyFilled } from "react-icons/tb";
import type { WorkoutSetDto } from "../../db/types";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useTokens } from "../../hooks/useTokens";
import { prettyDate } from "../../lib/date.utils";
import { shareImage } from "../../lib/saveFile";
import { fmtLoadKg, prScore } from "../../lib/workout.utils";
import { Sfx } from "../../components/ui/Manga";
import { drawCharacter } from "../../lib/character/draw";
import { drawScene } from "../../lib/character/scenes";
import { useCharacter } from "../character/useCharacter";
import type { LoadedWorkout } from "./session";
import type { WorkoutActions } from "./useWorkoutActions";
import { drawShareCard } from "./shareCard";

const PLATE_KG = 20;

// The end of a workout: what you moved against last time, what fell, a line to
// remember it by, and a picture to send.
export function SessionSummary({ w, minutes, setsLeft, actions, onEdit }: {
  w: LoadedWorkout; minutes: number; setsLeft: number; actions: WorkoutActions & object; onEdit: (s: WorkoutSetDto) => void;
}) {
  const { message } = App.useApp();
  const reduced = useReducedMotion();
  const t = useTokens();
  const me = useCharacter();
  const [note, setNote] = useState(w.session?.notes ?? "");
  const [sharing, setSharing] = useState(false);
  // "Finish early" sits far down the page; the ending is at the top.
  useEffect(() => { document.querySelector("main")?.scrollTo({ top: 0 }); }, []);
  const bw = useMemo(() => new Map([...w.slots.values()].map((s) => [s.ex.id, s.bodyweight])), [w.slots]);
  const say = (s: WorkoutSetDto) => `${fmtLoadKg(s.weightKg, bw.get(s.exerciseId) ?? s.bwKg !== undefined)} × ${s.reps}`;

  // The last PR per lift is the one that stands; earlier ones today were steps to it.
  const prs = useMemo(() => {
    const by = new Map<number, WorkoutSetDto>();
    for (const s of w.sets.filter((x) => x.isPR)) if (prScore(s) >= prScore(by.get(s.exerciseId) ?? { e1rm: 0 })) by.set(s.exerciseId, s);
    return [...by.values()];
  }, [w.sets]);
  const tops = useMemo(() => {
    const by = new Map<number, WorkoutSetDto>();
    for (const s of w.sets) if (prScore(s) > prScore(by.get(s.exerciseId) ?? { e1rm: 0 })) by.set(s.exerciseId, s);
    return [...by.values()].sort((a, b) => b.e1rm - a.e1rm);
  }, [w.sets]);

  const delta = w.prevVolume ? Math.round(((w.volume - w.prevVolume) / w.prevVolume) * 100) : null;
  const done = setsLeft <= 0;

  async function share() {
    setSharing(true);
    try {
      const png = await drawShareCard({
        title: w.day.name, date: prettyDate(w.session!.date), accent: t.accent,
        figure: drawCharacter(me.look, { build: me.build, pose: "victory", mood: "grin", crop: "half" }), scene: drawScene(me.place, new Date().getHours()),
        stats: [
          { value: w.volume.toLocaleString(), label: "kg moved" },
          { value: String(w.sets.length), label: "sets" },
          ...(minutes > 0 ? [{ value: String(minutes), label: "minutes" }] : []),
        ],
        prs: prs.map((s) => ({ name: s.exerciseName, value: say(s) })),
        tops: tops.map((s) => ({ name: s.exerciseName, value: say(s) })),
      });
      await shareImage(`zenith-${w.session!.date}.png`, png, `${w.day.name}, ${prettyDate(w.session!.date)}`);
    } catch (e) {
      message.error(`Couldn't make the picture: ${e instanceof Error ? e.message : String(e)}`);
    } finally { setSharing(false); }
  }

  return (
    <motion.section className="sm" aria-label="Workout summary" initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
      <Sfx className="sm-sfx">おつかれ!</Sfx>
      <span className="gothic-eyebrow">{done ? "Workout done" : `Finished with ${setsLeft} ${setsLeft === 1 ? "set" : "sets"} left`}</span>
      <div className="sm-big">{w.volume.toLocaleString()}<small>kg moved</small></div>
      <p className="sm-line">
        {delta === null ? (w.volume >= PLATE_KG ? `That's ${Math.round(w.volume / PLATE_KG)} big plates. This is the number to beat next time.` : "This is the workout to beat next time.")
          : delta === 0 ? "Exactly what you moved last time."
          : <><b className={delta > 0 ? "is-up" : "is-down"}>{delta > 0 ? "+" : "−"}{Math.abs(delta)}%</b> {delta > 0 ? "more" : "less"} than last {w.day.name}.</>}
      </p>
      <dl className="sm-grid">
        <div><dt>Sets</dt><dd>{w.sets.length}</dd></div>
        <div><dt>Minutes</dt><dd>{minutes}</dd></div>
        <div><dt>Records</dt><dd>{prs.length}</dd></div>
      </dl>
      {prs.length > 0 && (
        <ul className="sm-prs">
          {prs.map((s) => <li key={s.id}><button type="button" onClick={() => onEdit(s)}><TbTrophyFilled size={15} /> <span>{s.exerciseName}</span> <b>{say(s)}</b></button></li>)}
        </ul>
      )}
      <Input.TextArea value={note} autoSize={{ minRows: 1, maxRows: 4 }} maxLength={400} placeholder="Anything to remember? Shoulder felt off, new shoes…" aria-label="Workout note"
        onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note.trim() !== (w.session?.notes ?? "")) void actions.note(note); }} />
      <div className="sm-actions">
        <button type="button" className="z-go z-go--ink" disabled={sharing} onClick={() => void share()}><TbShare2 size={18} /> {sharing ? "Drawing…" : "Share picture"}</button>
        {!done && <button type="button" className="z-btn" onClick={() => void actions.reopen()}><TbArrowBackUp size={16} /> Reopen</button>}
      </div>
    </motion.section>
  );
}
