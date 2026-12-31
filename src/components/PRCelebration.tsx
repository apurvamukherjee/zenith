import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { subscribeCelebrate, type CelebrationPayload } from "../lib/celebrate";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { Character } from "../features/character/Character";
import { useCharacter } from "../features/character/useCharacter";
import { Sfx, SpeedLines } from "./ui/Manga";
import "./celebration.css";

const SHOW_MS = 2800;

const PR_QUOTES = [
  "You just broke something. Good.",
  "New number. Old you doesn't live here anymore.",
  "That's what happens when you stop negotiating with yourself.",
  "Now go find the next one.",
  "The bar didn't know what hit it.",
  "Numbers don't lie. You just got stronger.",
  "That weight used to be impossible. Not anymore.",
  "Somewhere, your excuses just got quieter.",
];

// A cut-in: your character's eyes across the top of the screen, then the
// number. It takes no taps, so the next set never waits for it.
export function PRCelebration() {
  const [now, setNow] = useState<(CelebrationPayload & { quote: string }) | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => subscribeCelebrate((p) => setNow({ ...p, quote: PR_QUOTES[Math.floor(Math.random() * PR_QUOTES.length)] })), []);
  // Keyed on the payload, so a second record gets its own full showing.
  useEffect(() => {
    if (!now) return;
    const t = window.setTimeout(() => setNow(null), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [now]);

  const slide = (from: number, delay: number) => reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { x: `${from}%` }, animate: { x: 0, transition: { type: "spring" as const, stiffness: 420, damping: 34, delay } }, exit: { x: `${-from}%`, transition: { duration: 0.2, ease: "easeIn" as const } } };

  return (
    <div className="pr" role="status">
      <AnimatePresence>
        {now && (
          <div key={`${now.title}${now.value}`} className="pr-cut">
            <motion.div className="pr-eyes" {...slide(-110, 0)}>
              <SpeedLines color="#fff" opacity={0.4} />
              <Eyes />
            </motion.div>
            <motion.div className="pr-slab" {...slide(110, 0.09)}>
              <div className="pr-in">
                <span className="gothic-eyebrow pr-kind">New record</span>
                {now.value && <strong className="pr-value">{now.value}</strong>}
                <span className={now.value ? "pr-title" : "pr-value pr-value--text"}>{now.title}{now.detail && <small> · {now.detail}</small>}</span>
              </div>
              <Sfx className="pr-sfx">ドン!</Sfx>
            </motion.div>
            <motion.div className="pr-quote" {...slide(-110, 0.18)}>{now.quote}</motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Eyes() {
  const { look } = useCharacter();
  return <Character look={look} crop="eyes" mood="fired" aura={false} align="xMidYMid slice" />;
}
