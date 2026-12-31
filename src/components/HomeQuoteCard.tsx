import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link } from "react-router-dom";
import { TbArrowsShuffle, TbQuote } from "react-icons/tb";
import { useQuotes, pickRandomIndex } from "../features/quotes/useQuotes";
import { hapticLight } from "../lib/haptics";

// Compact quote card for the bottom of the dashboard. Picks a random quote
// on mount, and the whole card (or the dedicated shuffle button) advances to
// a new one. Never shows the same quote twice in a row while there's another
// available. Falls back to a helpful empty state that links to /quotes if the
// user cleared out the seed set.
export function HomeQuoteCard() {
  const quotes = useQuotes("all");
  const [index, setIndex] = useState<number>(() => Math.floor(Math.random() * Math.max(1, quotes.length)));

  // Re-anchor once quotes finish loading (empty on first render).
  useEffect(() => {
    if (quotes.length && index >= quotes.length) setIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes.length]);

  const current = quotes[index];

  const shuffle = useMemo(() => () => {
    if (quotes.length < 2) return;
    setIndex((i) => pickRandomIndex(quotes.length, i));
    void hapticLight();
  }, [quotes.length]);

  if (quotes.length === 0) {
    return <Link to="/quotes" className="hb-quote"><TbQuote size={20} aria-hidden /><span className="hb-quote__text">Add your first motivation quote</span></Link>;
  }

  return (
    <div className="hb-quote" onClick={shuffle} style={{ cursor: quotes.length > 1 ? "pointer" : "default" }}>
      <TbQuote size={20} aria-hidden />
      {/* Keyed on the id, so two identical quotes in a row still animate. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.blockquote key={current?.id ?? index} className="hb-quote__text"
          initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: "easeOut" }}>
          {current?.text}
          {current?.author && <cite>{current.author}</cite>}
        </motion.blockquote>
      </AnimatePresence>
      <button type="button" className="hb-quote__next" onClick={(e) => { e.stopPropagation(); shuffle(); }} disabled={quotes.length < 2} aria-label="Shuffle quote">
        <TbArrowsShuffle size={16} />
      </button>
    </div>
  );
}
