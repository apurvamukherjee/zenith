import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { TbHanger, TbSettings, TbShare2, TbTrophy } from "react-icons/tb";
import { Bubble } from "../../components/ui/Manga";
import { useXP } from "../../hooks/useXP";
import { homeLine, type HomeMoment } from "../../lib/character/lines";
import { Character, Scene } from "../character/Character";
import { PlayerFace } from "../character/PlayerFace";
import { useCharacter, useNewUnlocks } from "../character/useCharacter";

interface Props {
  name: string; greeting: string; date: string; moment: HomeMoment; reduced: boolean;
  /** An easter egg's own words, when one is on. */
  egg?: string;
  /** False while today's numbers are still being read. */
  known: boolean;
}

// Home opens on a shot of your character, wherever you put them, under
// whatever sky it is right now.
export function HomeScene({ name, greeting, date, moment, reduced, egg, known }: Props) {
  const c = useCharacter();
  const { level, next, totalXP, progress } = useXP();
  const say = homeLine(moment);
  const fresh = useNewUnlocks(level.level);
  return (
    <header className="hs home-full">
      <Scene id={c.place} hour={moment.hour} className="hs-scene" />
      <div className="hs-shade" aria-hidden />
      <Link to="/character" className="hs-chr" aria-label="Your character">
        <motion.span initial={reduced ? false : { y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22, delay: 0.05 }}>
          <Character look={c.look} build={c.build} pose={say.pose} mood={say.mood} crop="half" align="xMidYMax meet" />
        </motion.span>
      </Link>
      <div className="hs-top">
        <span className="gothic-eyebrow">{known && (moment.streak > 0 ? `Episode ${moment.streak} · ` : "Pilot episode · ")}{date}</span>
        <nav className="hs-actions" aria-label="Shortcuts">
          <Link to="/leaderboard" aria-label="Leaderboard"><TbTrophy size={18} /></Link>
          <Link to="/glance" aria-label="Share card"><TbShare2 size={18} /></Link>
          <Link to="/settings" aria-label="Settings"><TbSettings size={18} /></Link>
        </nav>
      </div>
      <h1 className="hs-name"><small>{greeting}</small>{name}</h1>
      {known ? (
        <motion.div key={say.line} className="hs-say" initial={reduced ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 20, delay: 0.28 }}>
          <Bubble>{egg ?? say.line}</Bubble>
          {!c.made && <Link to="/character" className="hs-make"><TbHanger size={16} /> Make me yours</Link>}
        </motion.div>
      ) : <div className="hs-say" />}
      <Link to="/character" className="hs-plate" aria-label={`Level ${level.level}, ${level.name}`}>
        <PlayerFace size={42} mood={say.mood} />
        <span className="hs-plate__text">
          <span><b>Lv. {level.level}</b> {level.name}</span>
          <span className="z-xp"><i style={{ transform: `scaleX(${progress})` }} /></span>
          <small>{fresh > 0 && c.made ? `${fresh} new ${fresh === 1 ? "thing" : "things"} to wear` : next ? `${(next.xpRequired - totalXP).toLocaleString()} XP to ${next.name}` : "The very top"}</small>
        </span>
      </Link>
    </header>
  );
}
