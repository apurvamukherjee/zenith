import { useState } from "react";
import { Input } from "antd";
import { motion, AnimatePresence } from "framer-motion";
import { TbArrowRight, TbCheck, TbMinus, TbPlus, TbDroplet, TbMeat, TbSunrise } from "react-icons/tb";
import { setSetting } from "../../hooks/useSettings";
import { hapticLight } from "../../lib/haptics";
import { STARTERS } from "../../lib/character/look";
import type { PoseId } from "../../lib/character/body";
import type { Mood } from "../../lib/character/head";
import { Bubble } from "../../components/ui/Manga";
import { Character, Scene } from "../character/Character";
import { saveLook } from "../character/useCharacter";
import "./onboarding.css";

// Your character asks the questions, once you've picked who that is.
const steps: { says: string; sub: string; pose: PoseId; mood?: Mood }[] = [
  { says: "Hi! Pick who trains with you.", sub: "Just a start. You can change everything about them later.", pose: "peace", mood: "grin" },
  { says: "What should I call you?", sub: "It stays on this phone, like everything else here.", pose: "crossed", mood: "smirk" },
  { says: "When do you wake up?", sub: "Water pace and reminders start from here.", pose: "stand", mood: "tired" },
  { says: "What are we aiming for each day?", sub: "Change these any time in Settings, under Daily targets.", pose: "power", mood: "fired" },
];
const LAST = steps.length - 1;

function Stepper({ icon, label, value, unit, step, min, max, onChange }: {
  icon: React.ReactNode; label: string; value: number; unit: string; step: number; min: number; max: number; onChange: (v: number) => void;
}) {
  const set = (v: number) => { onChange(Math.min(max, Math.max(min, v))); void hapticLight(); };
  return (
    <div className="ob-stepper">
      <div className="ob-stepper__label">{icon}{label}</div>
      <div className="ob-stepper__row">
        <button type="button" aria-label={`Less ${label}`} disabled={value <= min} onClick={() => set(value - step)}><TbMinus size={18} /></button>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.b key={value} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}>{value.toLocaleString()}<small>{unit}</small></motion.b>
        </AnimatePresence>
        <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => set(value + step)}><TbPlus size={18} /></button>
      </div>
    </div>
  );
}

export function OnboardingFlow({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [who, setWho] = useState(0);
  const [name, setName] = useState("Apurva");
  const [wake, setWake] = useState(9);
  const [water, setWater] = useState(3500);
  const [protein, setProtein] = useState(100);
  const s = steps[step];

  async function finish() {
    await saveLook(STARTERS[who]);
    await setSetting("name", name.trim() || "Apurva");
    await setSetting("wakeHour", wake);
    await setSetting("waterGoalMl", water);
    await setSetting("proteinTargetG", protein);
    await setSetting("onboarded", 1);
    onDone();
  }

  return (
    <div className="ob">
      <div className="ob__stage">
        <Scene id="sky" hour={step === 2 ? 6 : 10} className="ob__scene" />
        <motion.div key={`${who}-${step}`} className="ob__who" initial={{ y: 18, scale: 0.96 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 18 }}>
          <Character look={STARTERS[who]} pose={s.pose} mood={s.mood} crop="half" align="xMidYMax meet" />
        </motion.div>
        <div className="ob__progress" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((_, i) => <i key={i} className={i <= step ? "is-on" : undefined} />)}
        </div>
        <motion.div key={step} className="ob__says" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 20, delay: 0.1 }}>
          <Bubble><h2 className="ob__title">{s.says}</h2></Bubble>
        </motion.div>
      </div>
      <div className="ob__inner">
        <AnimatePresence mode="wait">
          <motion.div key={step} className="ob__body" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }} transition={{ type: "spring", stiffness: 400, damping: 32 }}>
            <p className="ob__sub">{s.sub}</p>
            {step === 0 && (
              <div className="ob__cast" role="radiogroup" aria-label="Your character">
                {STARTERS.map((look, i) => (
                  <button key={i} type="button" role="radio" aria-checked={who === i} aria-label={`Character ${i + 1}`} onClick={() => { setWho(i); void hapticLight(); }}>
                    <Character look={look} crop="face" still />
                  </button>
                ))}
              </div>
            )}
            {step === 1 && (
              <Input size="large" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)}
                className="ob__name" autoFocus maxLength={24} onPressEnter={() => setStep(2)} />
            )}
            {step === 2 && (
              <div className="ob__hours" role="radiogroup" aria-label="Wake-up hour">
                {[5, 6, 7, 8, 9, 10, 11].map((h) => (
                  <button key={h} type="button" role="radio" aria-checked={wake === h} className={wake === h ? "is-on" : ""} onClick={() => { setWake(h); void hapticLight(); }}>
                    <TbSunrise size={14} /> {String(h).padStart(2, "0")}:00
                  </button>
                ))}
              </div>
            )}
            {step === LAST && (
              <div className="ob__targets">
                <Stepper icon={<TbDroplet size={15} />} label="Water" value={water} unit=" ml" step={250} min={1000} max={6000} onChange={setWater} />
                <Stepper icon={<TbMeat size={15} />} label="Protein" value={protein} unit=" g" step={5} min={30} max={300} onChange={setProtein} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="ob__nav">
          <button type="button" className="z-btn z-btn--ghost" onClick={() => { void setSetting("onboarded", 1); onDone(); }}>Skip</button>
          {step < LAST
            ? <button type="button" className="z-go" onClick={() => setStep(step + 1)}>Next <TbArrowRight size={19} /></button>
            : <button type="button" className="z-go" onClick={() => void finish()}><TbCheck size={19} /> Let's go</button>}
        </div>
      </div>
    </div>
  );
}
