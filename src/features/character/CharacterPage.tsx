import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { TbArrowsShuffle, TbCameraRotate, TbLock } from "react-icons/tb";
import { SectionTitle } from "../../components/SectionTitle";
import { Sfx } from "../../components/ui/Manga";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useSetting } from "../../hooks/useSettings";
import { useXP } from "../../hooks/useXP";
import { hapticLight, hapticSuccess } from "../../lib/haptics";
import type { PoseId } from "../../lib/character/body";
import type { Mood } from "../../lib/character/head";
import { POOLS, randomLook, type Look } from "../../lib/character/look";
import { SCENES, type SceneId } from "../../lib/character/scenes";
import { Character, Scene } from "./Character";
import { Maker, TABS, type TabId } from "./Maker";
import { PowerPanel } from "./PowerPanel";
import { UnlockLadder } from "./UnlockLadder";
import { markLevelSeen, saveLook, savePlace, useCharacter } from "./useCharacter";
import "./character-page.css";

const POSES: { pose: PoseId; mood?: Mood }[] = [
  { pose: "stand" }, { pose: "crossed", mood: "smirk" }, { pose: "guard", mood: "focus" }, { pose: "curl", mood: "fired" }, { pose: "victory", mood: "grin" }, { pose: "power", mood: "fired" }, { pose: "peace", mood: "grin" },
];
const VIEWS = [{ id: "style", label: "Style" }, { id: "power", label: "Power" }, { id: "unlocks", label: "Unlocks" }] as const;
type View = (typeof VIEWS)[number]["id"];

const keys = Object.keys(POOLS) as (keyof Look)[];
const optionOf = (key: keyof Look, id: string) => POOLS[key].find((o) => o.id === id);

// Anything the level has open is saved the moment it's picked. Anything it
// hasn't can still be tried on: the character wears it here, and what's saved
// stays as it was.
export function CharacterPage() {
  const reduced = useReducedMotion();
  const { look: saved, place: savedPlace, build, stats, made } = useCharacter();
  const { level, next, totalXP, progress } = useXP();
  const lv = level.level;
  const seen = Number(useSetting("characterLevelSeen"));
  const [view, setView] = useState<View>("style");
  const [tab, setTab] = useState<TabId>("hair");
  const [tryOn, setTryOn] = useState<Partial<Look>>({});
  const [tryPlace, setTryPlace] = useState<SceneId | null>(null);
  const [pose, setPose] = useState(0);
  const [pop, setPop] = useState(0);

  const look = { ...saved, ...tryOn };
  const place = tryPlace ?? savedPlace;
  const trying = [
    ...keys.filter((k) => tryOn[k] !== undefined).map((k) => optionOf(k, tryOn[k]!)).filter((o) => o !== undefined),
    ...(tryPlace ? [SCENES.find((s) => s.id === tryPlace)!] : []),
  ];

  // What was new stays marked for this whole visit, then never again.
  const [newFrom] = useState(seen);
  const loaded = totalXP > 0 || lv === 0;
  const lvRef = useRef(lv);
  lvRef.current = lv;
  useEffect(() => () => { if (lvRef.current > 0) void markLevelSeen(lvRef.current); }, []);

  function pick(change: Partial<Look>) {
    const open: Partial<Record<keyof Look, string>> = {}, locked: Partial<Record<keyof Look, string>> = { ...tryOn };
    for (const k of Object.keys(change) as (keyof Look)[]) {
      const id = change[k]!;
      delete locked[k];
      if ((optionOf(k, id)?.level ?? 0) > lv) locked[k] = id; else open[k] = id;
    }
    setTryOn(locked as Partial<Look>);
    if (Object.keys(open).length) void saveLook({ ...saved, ...open } as Look);
    setPop((n) => n + 1);
    void hapticLight();
  }
  function pickPlace(id: SceneId) {
    const locked = (SCENES.find((s) => s.id === id)?.level ?? 0) > lv;
    setTryPlace(locked ? id : null);
    if (!locked) void savePlace(id);
    void hapticLight();
  }
  function shuffle() {
    setTryOn({});
    void saveLook(randomLook(lv));
    setPop((n) => n + 1);
    void hapticSuccess();
  }

  const close = view === "style" && TABS.find((t) => t.id === tab)!.close;
  const p = POSES[pose];
  const hour = new Date().getHours();

  return (
    <div className="z-page cp">
      <div className="cp-title"><SectionTitle eyebrow={made ? "Grows with every set" : "Make them yours"} title="Your character" /></div>
      <div className="cp-stage">
        <Scene id={place} hour={hour} className="cp-scene" />
        {tab === "aura" && view === "style" && <div className="cp-dim" aria-hidden />}
        <button type="button" className="cp-figure" aria-label="Change pose" onClick={() => { setPose((n) => (n + 1) % POSES.length); void hapticLight(); }}>
          <motion.span key={`${pop}-${close}-${pose}`} initial={reduced ? false : { scale: 0.965, y: 6 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 520, damping: 17 }}>
            <Character look={look} build={build} pose={close ? "stand" : p.pose} mood={view === "style" && tab === "face" ? look.mood : p.mood ?? look.mood} crop={close ? "bust" : "full"} align={close ? "xMidYMax meet" : "xMidYMax meet"} label="Your character" />
          </motion.span>
        </button>
        {p.pose === "power" && !close && <Sfx className="cp-sfx" key={pose}>ドン!</Sfx>}
        <div className="cp-tools">
          <button type="button" onClick={shuffle} aria-label="Surprise me"><TbArrowsShuffle size={19} /></button>
          <button type="button" onClick={() => setPose((n) => (n + 1) % POSES.length)} aria-label="Next pose"><TbCameraRotate size={19} /></button>
        </div>
        <div className="cp-plate">
          <span><b>Lv. {lv}</b> {level.name}</span>
          <span className="z-xp"><i style={{ transform: `scaleX(${progress})` }} /></span>
          <small>{next ? `${(next.xpRequired - totalXP).toLocaleString()} XP to go` : "The very top"}</small>
        </div>
        {trying.length > 0 && (
          <div className="cp-try" role="status">
            <TbLock size={16} />
            <span><b>{trying[0].name}</b> opens at level {trying[0].level}{trying.length > 1 ? `, and ${trying.length - 1} more` : ""}</span>
            <button type="button" onClick={() => { setTryOn({}); setTryPlace(null); }}>Take off</button>
          </div>
        )}
      </div>

      <div className="cp-panel">
        <div className="cp-views" role="tablist" aria-label="Character">
          {VIEWS.map((v) => <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
        </div>
        {view === "style" && <Maker look={look} place={place} level={lv} newFrom={loaded && newFrom > 0 ? newFrom : lv} build={build} tab={tab} onTab={setTab} onPick={pick} onPlace={pickPlace} hour={hour} />}
        {view === "power" && <PowerPanel stats={stats} />}
        {view === "unlocks" && <UnlockLadder level={lv} />}
      </div>
    </div>
  );
}
