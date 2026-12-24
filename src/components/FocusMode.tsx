import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TbX, TbCheck, TbBarbell, TbBook2 } from "react-icons/tb";
import { useNavigate } from "react-router-dom";
import { completeTask } from "../features/tasks/useTasks";
import type { TaskDto } from "../db/types";
import { hapticSuccess } from "../lib/haptics";
import { useLockScroll } from "../hooks/useLockScroll";

// Focus mode — fullscreen countdown for a time-block task.
// Links to Session Logger for gym blocks, Study for study blocks.
// "Done early" completes the task + records actual duration.
interface Props { task: TaskDto | null; onClose: () => void; }

export function FocusMode({ task, onClose }: Props) {
  const nav = useNavigate();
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
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        style={{
          position: "fixed", inset: 0, zIndex: 9998,
          background: "radial-gradient(circle at 50% 35%, #1a0509 0%, #08060a 70%)",
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          color: "#f3eef2", padding: 24,
        }}
      >
        {/* Close */}
        <button aria-label="Close focus mode" onClick={onClose} style={{
          position: "absolute", top: "calc(16px + var(--sat))", right: 16,
          background: "transparent", border: "none", color: "var(--ink-soft)", cursor: "pointer",
        }}>
          <TbX size={24} />
        </button>

        {/* Task title */}
        <div style={{
          fontFamily: "var(--font-display)", fontWeight: 700,
          fontSize: 14, letterSpacing: "0.2em", textTransform: "uppercase",
          color: "var(--ink-soft)", marginBottom: 24,
        }}>
          {task.title}
        </div>

        {/* Circular progress ring */}
        <div style={{ position: "relative", width: 200, height: 200, marginBottom: 24 }}>
          <svg viewBox="0 0 200 200" width="200" height="200">
            <circle cx="100" cy="100" r="90" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
            <circle cx="100" cy="100" r="90" fill="none"
              stroke="#ff2a3c" strokeWidth="6" strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 90}
              strokeDashoffset={2 * Math.PI * 90 * (1 - pct / 100)}
              transform="rotate(-90 100 100)"
              style={{ transition: "stroke-dashoffset 1s linear" }}
            />
          </svg>
          <div style={{
            position: "absolute", inset: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
          }}>
            <div className="display" style={{
              fontSize: 42, fontWeight: 800, lineHeight: 1,
              fontVariantNumeric: "tabular-nums",
            }}>
              {remH > 0 && `${remH}:`}{String(remM).padStart(2, "0")}:{String(remS).padStart(2, "0")}
            </div>
            <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 4 }}>remaining</div>
          </div>
        </div>

        {/* Description */}
        {task.description && (
          <div style={{
            fontSize: 13, color: "var(--ink-soft)", maxWidth: 300, textAlign: "center",
            marginBottom: 20, lineHeight: 1.5,
          }}>
            {task.description}
          </div>
        )}

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
          {isGym && (
            <button onClick={() => { onClose(); nav("/workout"); }} style={{
              background: "var(--accent)", color: "#fff", border: "none", borderRadius: 12,
              padding: "10px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer",
              display: "flex", alignItems: "center", gap: 6,
            }}>
              <TbBarbell size={16} /> Start workout
            </button>
          )}
          {isStudy && (
            <button onClick={() => { onClose(); nav("/study"); }} style={{
              background: "var(--accent)", color: "#fff", border: "none", borderRadius: 12,
              padding: "10px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer",
              display: "flex", alignItems: "center", gap: 6,
            }}>
              <TbBook2 size={16} /> Start studying
            </button>
          )}
          <button onClick={handleDoneEarly} style={{
            background: "rgba(255,255,255,0.1)", color: "#f3eef2", border: "1px solid rgba(255,255,255,0.2)",
            borderRadius: 12, padding: "10px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer",
            display: "flex", alignItems: "center", gap: 6,
          }}>
            <TbCheck size={16} /> Done early
          </button>
        </div>

        {remaining === 0 && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            style={{ marginTop: 24, fontWeight: 700, color: "var(--accent)", fontSize: 16 }}>
            Time's up — mark as done?
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
