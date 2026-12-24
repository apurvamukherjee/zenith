import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { subscribeCelebrate, type CelebrationPayload } from "../lib/celebrate";
import "./celebration.css";

const SHOW_MS = 2600;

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

// A slab across the top third, clear of the log button. It takes no taps, so
// the next set never waits for it.
export function PRCelebration() {
  const [now, setNow] = useState<(CelebrationPayload & { quote: string }) | null>(null);

  useEffect(() => subscribeCelebrate((p) => setNow({ ...p, quote: PR_QUOTES[Math.floor(Math.random() * PR_QUOTES.length)] })), []);
  // Keyed on the payload, so a second record gets its own full showing.
  useEffect(() => {
    if (!now) return;
    const t = window.setTimeout(() => setNow(null), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [now]);

  return (
    <div className="pr" role="status">
      <AnimatePresence>
        {now && (
          <motion.div key={`${now.title}${now.value}`} className="pr-slab" data-kind={now.kind}
            initial={{ x: "-105%", skewX: -14 }} animate={{ x: 0, skewX: -5 }} exit={{ x: "105%", skewX: -14 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}>
            <div className="pr-in">
              <span className="pr-kind">{now.kind === "pr" ? "New record" : "Winter Arc"}</span>
              {now.value && <strong className="pr-value">{now.value}</strong>}
              <span className={now.value ? "pr-title" : "pr-value pr-value--text"}>{now.title}</span>
              {now.detail && <span className="pr-detail">{now.detail}</span>}
            </div>
            {now.kind === "pr" && <div className="pr-quote">{now.quote}</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
