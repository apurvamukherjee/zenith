import { App } from "antd";
import { motion } from "framer-motion";
import { TbShare, TbDroplet, TbMeat, TbBarbell, TbMoon } from "react-icons/tb";
import type { CSSProperties } from "react";
import { SpeedLines } from "../../components/ui/Manga";
import { useXP } from "../../hooks/useXP";
import { Character, Scene } from "../character/Character";
import { useCharacter } from "../character/useCharacter";
import { AnimatedNumber } from "../../components/AnimatedNumber";
import { useSetting } from "../../hooks/useSettings";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { shareText } from "../../lib/saveFile";
import { useTodayScore, useStreak, useLast7, useTrainingToday } from "../dashboard/useHomeData";
import "./glance.css";

const PILLARS = [
  { key: "water", label: "Water", icon: TbDroplet, color: "#6fcbff" },
  { key: "protein", label: "Protein", icon: TbMeat, color: "#ff9550" },
  { key: "train", label: "Train", icon: TbBarbell, color: "#ff6b7a" },
  { key: "sleep", label: "Sleep", icon: TbMoon, color: "#ffcb45" },
] as const;

// Screenshot-friendly "today at a glance" card — fixed brand colours (not
// theme tokens) so a shared image looks the same whatever theme it came from.
export function GlancePage() {
  const { message } = App.useApp();
  const reduced = useReducedMotion();
  const name = String(useSetting("name"));
  const waterGoal = Number(useSetting("waterGoalMl"));
  const proteinTarget = Number(useSetting("proteinTargetG"));
  const score = useTodayScore(waterGoal, proteinTarget) ?? { score: 0, waterPct: 0, sessionDone: false, sleepLogged: false, proteinPct: 0 };
  const streak = useStreak();
  const week = useLast7(waterGoal, proteinTarget);
  const training = useTrainingToday();
  const rest = training !== undefined && !training.day;
  const me = useCharacter();
  const { level } = useXP();
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
  const pct = { water: score.waterPct, protein: score.proteinPct, train: score.sessionDone || rest ? 100 : 0, sleep: score.sleepLogged ? 100 : 0 };

  async function share() {
    const text = `Zenith — ${today}\nDiscipline ${score.score}% · ${streak}-day streak · ${name}`;
    try {
      if (await shareText("Zenith", text) === "copied") message.success("Copied to clipboard");
    } catch (err) {
      message.error(`Couldn't share: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <div className="gl-page">
      <motion.article className="gl-card" initial={reduced ? false : { opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 24 }}>
        <div className="gl-shot">
          <Scene id={me.place} hour={new Date().getHours()} className="gl-scene" />
          <Character look={me.look} build={me.build} crop="half" align="xMidYMax meet" className="gl-chr"
            pose={score.score >= 80 ? "victory" : score.score >= 40 ? "guard" : "crossed"} mood={score.score >= 80 ? "grin" : "focus"} />
          <span className="gl-date">{today}</span>
          <h1 className="gl-name">{name}</h1>
          <span className="gl-level">Lv. {level.level} {level.name}</span>
        </div>
        <div className="gl-body">
          <SpeedLines color="#fff" opacity={0.12} />
          <div className="gl-score"><b><AnimatedNumber value={score.score} /><small>%</small></b><span>discipline</span></div>
          <div className="gl-streak"><b><AnimatedNumber value={streak} /></b><span>day streak</span></div>
          <ul className="gl-pillars">
            {PILLARS.map((p) => (
              <li key={p.key} style={{ "--c": p.color } as CSSProperties}>
                <span><p.icon size={14} /> {p.label}</span>
                <i><em style={{ width: `${Math.min(100, pct[p.key])}%` }} /></i>
              </li>
            ))}
          </ul>
          <div className="gl-week" aria-label="Last 7 days">
            {week.map((d) => <i key={d.date} className={!d.hasAny ? "" : d.score >= 75 ? "is-high" : d.score >= 40 ? "is-mid" : "is-low"} />)}
          </div>
          <div className="gl-brand"><b>Zenith</b> Own the peak</div>
        </div>
      </motion.article>

      <button type="button" className="z-btn z-btn--solid gl-share" onClick={share}><TbShare size={17} /> Share</button>
    </div>
  );
}
