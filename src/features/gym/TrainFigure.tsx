import { useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sfx } from "../../components/ui/Manga";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { trainStance } from "../../lib/character/lines";
import { useRestTimer } from "../../lib/restTimerStore";
import { Character } from "../character/Character";
import { useCharacter } from "../character/useCharacter";
import { lastLogged } from "./RestDock";
import type { LoadedWorkout } from "./session";

// Your character trains with you: arms folded before the first set, lifting
// while you do, hands on knees while you rest, and a grunt for every set in.
export function TrainFigure({ w }: { w: LoadedWorkout }) {
  const { look, build } = useCharacter();
  const reduced = useReducedMotion();
  const resting = useRestTimer().active;
  const count = w.sets.length;
  const first = useRef(count);
  const { pose, mood } = trainStance({ doneSets: count, finished: w.finished, resting, record: resting && Boolean(lastLogged(w)?.isPR) });
  return (
    <div className="th-figure" aria-hidden>
      <AnimatePresence initial={false}>
        <motion.span key={pose} initial={reduced ? false : { scale: 0.94, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0 } }} transition={{ type: "spring", stiffness: 520, damping: 16 }}>
          <Character look={look} build={build} pose={pose} mood={mood} crop="half" align="xMidYMax meet" />
        </motion.span>
      </AnimatePresence>
      {!reduced && count > first.current && <Sfx key={count} className="th-grunt">フンッ!</Sfx>}
    </div>
  );
}
