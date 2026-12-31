import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { drawCharacter } from "../lib/character/draw";
import { parseLook } from "../lib/character/look";
import { drawScene } from "../lib/character/scenes";
import { cachedLook } from "../features/character/lookCache";
import { todayKey } from "../lib/date.utils";
import { SpeedLines } from "./ui/Manga";
import { Loading } from "./ui/Loading";
import "./opening.css";

// The opening: three cuts of your character slam down the page, a white frame,
// then the title over the summit at sunrise, and the page turns onto the app.
// The app is already there and loading underneath. The whole thing plays once a
// day; after that it's just the title, because people open this between sets.
// A tap ends it.
const FULL_MS = 1250;
const SHORT_MS = 420;
const SEEN = "zenith:opening-day";

const art = (html: string) => <div className="op-art" dangerouslySetInnerHTML={{ __html: html }} />;

export function Opening({ onDone, waiting }: { onDone: () => void; /** The title has had its time and the data still isn't ready. */ waiting: boolean }) {
  const [full] = useState(() => {
    try {
      const first = localStorage.getItem(SEEN) !== todayKey();
      localStorage.setItem(SEEN, todayKey());
      return first;
    } catch { return true; } // storage blocked: the whole one plays
  });
  const [still] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce");
  const shots = useMemo(() => {
    const look = parseLook(cachedLook());
    const close = { mood: "fired" as const, aura: false, align: "xMidYMid slice" };
    return {
      eyes: full && !still ? drawCharacter(look, { ...close, crop: "eyes" }) : "",
      guard: full && !still ? drawCharacter(look, { ...close, crop: "face", pose: "guard", align: "xMidYMid slice" }) : "",
      fists: full && !still ? drawCharacter(look, { ...close, crop: "torso", pose: "guard", align: "xMidYMid slice" }) : "",
      hero: drawCharacter(look, { crop: "half", pose: "crossed", mood: "smirk", aura: false, align: "xMidYMax meet" }),
      sky: drawScene("sky", 6),
    };
  }, [full, still]);

  useEffect(() => {
    const t = window.setTimeout(onDone, still ? 0 : full ? FULL_MS : SHORT_MS);
    return () => window.clearTimeout(t);
  }, [onDone, full, still]);

  return (
    <motion.div className={`op${full && !still ? " op--full" : ""}${still ? " op--still" : ""}`} onPointerDown={onDone} role="img" aria-label="Zenith"
      exit={still ? { opacity: 0, transition: { duration: 0 } } : { y: "-118%", transition: { duration: 0.36, ease: [0.6, 0, 0.9, 0.4] } }}>
      {full && !still && (
        <>
          <div className="op-cut op-cut--1">{art(shots.eyes)}<SpeedLines color="#fff" opacity={0.35} /></div>
          <div className="op-cut op-cut--2">{art(shots.fists)}<SpeedLines color="#fff" opacity={0.3} /></div>
          <div className="op-cut op-cut--3">{art(shots.guard)}<SpeedLines color="#fff" opacity={0.3} /></div>
        </>
      )}
      <div className="op-card">
        <div className="op-sky">{art(shots.sky)}</div>
        <div className="op-rays" aria-hidden />
        <div className="op-hero">{art(shots.hero)}</div>
        <span className="op-kana" lang="ja" aria-hidden>ゼニス</span>
        <h1 className="op-name">Zenith</h1>
        <p className="op-motto">Own the peak</p>
        <p className="op-by">By Apurva</p>
      </div>
      <div className="op-flash" aria-hidden />
      {waiting && <div className="op-wait"><Loading label="Getting your data" /></div>}
    </motion.div>
  );
}
