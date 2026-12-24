import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { TbSparkles } from "react-icons/tb";
import { applyUpdate, useUpdateReady } from "../lib/offline";
import { useRestTimer } from "../lib/restTimerStore";

// A new version has downloaded and is waiting. Offered on Home, and not while
// you're resting between sets.
export function UpdateReady() {
  const ready = useUpdateReady();
  const onHome = useLocation().pathname === "/";
  const resting = useRestTimer().active;
  return (
    <AnimatePresence>
      {ready && onHome && !resting && (
        <motion.div className="up" role="status" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>
          <TbSparkles size={18} /><span>A new version is ready</span>
          <button type="button" className="z-btn z-btn--solid" onClick={applyUpdate}>Update</button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
