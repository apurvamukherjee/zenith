import { useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { LEVELS } from "../lib/xp";
import { hapticSuccess } from "../lib/haptics";
import { Tach } from "./ui/Tach";
import "./celebration.css";

interface Props { level: number; name: string; onDone: () => void; }

// Brutal per-tier line, banded by level range so a level 2 and a level 18
// don't get the same flavor text. Random within its band.
const EARLY_LINES = [ // levels 1-6
  "First blood. Barely anything. Keep going.",
  "You leveled up. That's the floor, not the ceiling.",
  "Cute. Come back when it's hard.",
];
const MID_LINES = [ // levels 7-13
  "Most people quit before this number. You didn't.",
  "This is where it stops being easy. Good.",
  "Halfway to something real. Don't get comfortable.",
];
const LATE_LINES = [ // levels 14-20
  "Almost nobody sees this level. Act like it.",
  "This is what showing up looks like, compounded.",
  "You're not chasing the peak anymore. You're near it.",
];
function lineFor(level: number): string {
  const bank = level <= 6 ? EARLY_LINES : level <= 13 ? MID_LINES : LATE_LINES;
  return bank[Math.floor(Math.random() * bank.length)];
}

// Full screen, gone on a tap or by itself. The dial shows how far up the whole
// ladder this level sits.
export function LevelUpOverlay({ level, name, onDone }: Props) {
  const line = useMemo(() => lineFor(level), [level]);
  useEffect(() => {
    void hapticSuccess();
    const t = window.setTimeout(onDone, 3200);
    return () => window.clearTimeout(t);
  }, [onDone]);

  const pop = (delay: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.3 } });
  return (
    <motion.button type="button" className="lu" onClick={onDone} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <motion.span initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }}>
        <Tach done={level} total={LEVELS.length} size={244} stroke={16} label={`Level ${level} of ${LEVELS.length}`}>
          <span className="lu-num">{level}</span>
        </Tach>
      </motion.span>
      <motion.span className="lu-kind" {...pop(0.12)}>Level up</motion.span>
      <motion.span className="lu-name" {...pop(0.18)}>{name}</motion.span>
      <motion.span className="lu-line" {...pop(0.3)}>{line}</motion.span>
      <span className="lu-foot">Tap to carry on</span>
    </motion.button>
  );
}
