import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TbX, TbCheck, TbBarbell, TbBook2 } from "react-icons/tb";
import { useNavigate } from "react-router-dom";
import { completeTask } from "../features/tasks/useTasks";
import type { TaskDto } from "../db/types";
import { hapticSuccess } from "../lib/haptics";
import { useLockScroll } from "../hooks/useLockScroll";
import { Character, Scene } from "../features/character/Character";
import { useCharacter } from "../features/character/useCharacter";

// Focus mode — fullscreen countdown for a time-block task.
// Links to Session Logger for gym blocks, Study for study blocks.
// "Done early" completes the task + records actual duration.
interface Props { task: TaskDto | null; onClose: () => void; }

export function FocusMode({ task, onClose }: Props) {
  const nav = useNavigate();
  const me = useCharacter();
  const [elapsed, setElapsed] = useState(0);

  const taskId = task?.id;
  useEffect(() => {
    if (taskId == null) return;
    setElapsed(0);
    // Wall-clock based: background tabs / a locked phone throttle intervals,
    // so counting ticks made the countdown fall behind real time.
    const started = Date.now();
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [taskId]);

  // Must run before the early return below — hooks can't follow a
  // conditional return, and this component never actually unmounts (the
  // parent renders it unconditionally; `task` just flips null/non-null).
  useLockScroll(Boolean(task && task.time));

  if (!task || !task.time) return null;

  const [h, m] = task.time.split(":").map(Number);
  const [eh, em] = (task.endTime ?? task.time).split(":").map(Number);
  const totalSec = Math.max(60, ((eh * 60 + em) - (h * 60 + m)) * 60);
  const remaining = Math.max(0, totalSec - elapsed);
  const pct = totalSec > 0 ? ((totalSec - remaining) / totalSec) * 100 : 0;

  const remH = Math.floor(remaining / 3600);
  const remM = Math.floor((remaining % 3600) / 60);
  const remS = remaining % 60;

  const isGym = task.listId === "gym";
  const isStudy = task.listId === "study" || task.listId === "learn";

  async function handleDoneEarly() {
    if (task?.id) { await completeTask(task.id); hapticSuccess(); }
    onClose();
  }

  return (
    <AnimatePresence>
      <motion.div className="tfm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <Scene id={me.place} hour={new Date().getHours()} className="tfm__scene" />
        <button type="button" className="tfm__close" aria-label="Close focus mode" onClick={onClose}><TbX size={22} /></button>
        <Character look={me.look} build={me.build} pose={remaining === 0 ? "victory" : isGym ? "guard" : "crossed"} mood={remaining === 0 ? "grin" : "focus"} crop="half" align="xMidYMax meet" className="tfm__who" />
        <div className="tfm__panel">
          <h2 className="tfm__title">{task.title}</h2>
          <div className="tfm__clock">
            {remH > 0 && `${remH}:`}{String(remM).padStart(2, "0")}:{String(remS).padStart(2, "0")}
          </div>
          <div className="z-xp" role="progressbar" aria-label="Time used" aria-valuenow={Math.round(pct)}><i style={{ width: `${pct}%` }} /></div>
          <p className="tfm__note">{remaining === 0 ? "Time's up. Mark it done?" : task.description || "Eyes on this one thing."}</p>
          <div className="tfm__acts">
            {isGym && <button type="button" className="z-btn z-btn--solid" onClick={() => { onClose(); nav("/workout"); }}><TbBarbell size={16} /> Start workout</button>}
            {isStudy && <button type="button" className="z-btn z-btn--solid" onClick={() => { onClose(); nav("/study"); }}><TbBook2 size={16} /> Start studying</button>}
            <button type="button" className={`z-btn${remaining === 0 ? " z-btn--solid" : ""}`} onClick={handleDoneEarly}><TbCheck size={16} /> {remaining === 0 ? "Done" : "Done early"}</button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
