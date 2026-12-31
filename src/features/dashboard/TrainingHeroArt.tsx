import { motion } from "framer-motion";
import { SpeedLines } from "../../components/ui/Manga";

const MAX_SEGMENTS = 30;

/** Speed lines and one huge kanji: 鍛, to forge, or 休, rest. */
export function TrainingHeroBg({ rest = false }: { rest?: boolean }) {
  return (
    <>
      <SpeedLines color="#fff" opacity={rest ? 0.05 : 0.15} className="hb-train__speed" />
      <span className="hb-train__kanji" lang="ja" aria-hidden>{rest ? "休" : "鍛"}</span>
    </>
  );
}

// One inked block per set; each stamps down when it fills.
export function SetsBar({ done, total }: { done: number; total: number }) {
  const n = Math.min(total, MAX_SEGMENTS);
  const filled = Math.round((done / total) * n);
  return (
    <div className="hb-sets" role="progressbar" aria-label="Training progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      {Array.from({ length: n }, (_, i) => (
        <motion.i key={i} className={i < filled ? "is-on" : undefined} initial={false}
          animate={{ scaleY: i < filled ? [1, 1.7, 1] : 1 }} transition={{ duration: 0.32, delay: i < filled ? i * 0.03 : 0, ease: "easeOut" }} />
      ))}
    </div>
  );
}
