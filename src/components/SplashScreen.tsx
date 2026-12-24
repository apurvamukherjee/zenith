import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import "./splash.css";

// The start-up sequence: the lights fill, a trace climbs the ridge, and the
// name lands as it crosses the redline at the summit. Two and a bit seconds
// the first time, under one after that, and a tap ends it. People open this
// between sets.
const RIDGE = "M0 152 L34 134 L52 140 L84 102 L104 112 L136 64 L152 76 L190 20 L212 66 L230 56 L268 114 L286 106 L320 144";
const LIGHTS = 15;
const FIRST_MS = 2300;
const AGAIN_MS = 900;

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const [again] = useState(() => {
    try {
      const seen = localStorage.getItem("zenith:splash-seen") === "1";
      localStorage.setItem("zenith:splash-seen", "1");
      return seen;
    } catch { return false; } // storage blocked: the full one plays
  });

  useEffect(() => {
    const t = window.setTimeout(onDone, again ? AGAIN_MS : FIRST_MS);
    return () => window.clearTimeout(t);
  }, [onDone, again]);

  return (
    <motion.div className="sp" exit={{ opacity: 0 }} transition={{ duration: 0.22 }} onPointerDown={onDone}
      style={{ ["--k" as string]: again ? AGAIN_MS / FIRST_MS : 1 }}>
      <div className="sp-lights" aria-hidden>
        {Array.from({ length: LIGHTS }, (_, i) => (
          <i key={i} data-zone={i < 8 ? "a" : i < 12 ? "b" : "c"} style={{ ["--i" as string]: i }} />
        ))}
      </div>
      <div className="sp-graph" aria-hidden>
        <div className="sp-redline" />
        <svg className="sp-trace" viewBox="0 0 320 160" preserveAspectRatio="none">
          <defs>
            <linearGradient id="sp-under" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ff2a3c" stopOpacity="0.5" />
              <stop offset="1" stopColor="#ff2a3c" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path className="sp-under" d={`${RIDGE} V160 H0 Z`} fill="url(#sp-under)" />
          <path className="sp-line" d={RIDGE} />
        </svg>
      </div>
      <h1 className="sp-name">ZENITH</h1>
      <p className="sp-motto">Own the peak</p>
      <p className="sp-by">By Apurva</p>
      <div className="sp-flash" aria-hidden />
    </motion.div>
  );
}
