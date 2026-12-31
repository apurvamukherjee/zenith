import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { TbHanger } from "react-icons/tb";
import { hapticSuccess } from "../lib/haptics";
import { unlocksAt } from "../lib/character/progress";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { Character } from "../features/character/Character";
import { useCharacter } from "../features/character/useCharacter";
import { Sfx, SpeedLines } from "./ui/Manga";
import "./celebration.css";

interface Props { level: number; name: string; onDone: () => void; }

const EARLY_LINES = [ // levels 1-6
  "I felt that one. Did you?",
  "Stronger than last week. That's the whole trick.",
  "We're only getting started.",
];
const MID_LINES = [ // levels 7-13
  "Most people stop before this number. We didn't.",
  "This is where it gets hard. Good.",
  "Look how far down that first level is.",
];
const LATE_LINES = [ // levels 14-20
  "Hardly anyone sees this level.",
  "I can see the top from here.",
  "Remember when the empty bar was heavy?",
];
function lineFor(level: number): string {
  const bank = level <= 6 ? EARLY_LINES : level <= 13 ? MID_LINES : LATE_LINES;
  return bank[Math.floor(Math.random() * bank.length)];
}

// Two frames of pure black and white, then the colour floods back in with the
// character powering up. Gone on a tap, or by itself.
export function LevelUpOverlay({ level, name, onDone }: Props) {
  const nav = useNavigate();
  const reduced = useReducedMotion();
  const { look, build } = useCharacter();
  const line = useMemo(() => lineFor(level), [level]);
  // Everyone burns when they level up, aura or not.
  const blazing = useMemo(() => (look.aura === "none" ? { ...look, aura: "ember" as const } : look), [look]);
  const opened = unlocksAt(level);
  useEffect(() => {
    void hapticSuccess();
    const t = window.setTimeout(onDone, 6500);
    return () => window.clearTimeout(t);
  }, [onDone]);

  const up = (delay: number) => (reduced ? {} : { initial: { opacity: 0, y: 26 }, animate: { opacity: 1, y: 0 }, transition: { delay, type: "spring" as const, stiffness: 380, damping: 24 } });
  return (
    <motion.div className={`lu${reduced ? " is-still" : ""}`} role="dialog" aria-modal="true" aria-label={`Level ${level}, ${name}`} onClick={onDone} exit={{ opacity: 0 }}>
      <div className="lu-burst" aria-hidden><SpeedLines color="#ffe08a" opacity={0.85} /></div>
      <Sfx className="lu-sfx">レベルアップ!</Sfx>
      <div className="lu-figure"><Character look={blazing} build={build} pose="power" mood="fired" crop="half" align="xMidYMax meet" /></div>
      <div className="lu-impact" aria-hidden />
      <div className="lu-text">
        <motion.span className="gothic-eyebrow lu-kind" {...up(0.55)}>Level up</motion.span>
        <motion.strong className="lu-num" {...(reduced ? {} : { initial: { scale: 3, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { delay: 0.62, type: "spring" as const, stiffness: 460, damping: 21 } })}>{level}</motion.strong>
        <motion.span className="lu-name" {...up(0.8)}>{name}</motion.span>
        <motion.p className="lu-line" {...up(0.95)}>{line}</motion.p>
        {opened.length > 0 && (
          <motion.div className="lu-open" {...up(1.15)}>
            <span>You opened</span>
            <ul>{opened.map((o) => <li key={o.kind + o.id}><b>{o.name}</b> {o.kind.toLowerCase()}</li>)}</ul>
            <button type="button" className="z-go" onClick={(e) => { e.stopPropagation(); onDone(); nav("/character"); }}><TbHanger size={19} /> Try it on</button>
          </motion.div>
        )}
        <motion.span className="lu-foot" {...up(1.5)}>Tap anywhere to carry on</motion.span>
      </div>
    </motion.div>
  );
}
