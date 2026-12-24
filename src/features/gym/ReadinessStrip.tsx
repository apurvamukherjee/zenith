import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { TbActivityHeartbeat } from "react-icons/tb";
import { db } from "../../db/db";
import { useSetting } from "../../hooks/useSettings";
import { fmtDuration } from "../../lib/date.utils";
import { BAND_COPY, scoreReadiness, type Level } from "../../lib/training/readiness";

const SORENESS = ["Fresh", "Bit sore", "Wrecked"];
const ENERGY = ["Flat", "Normal", "Charged"];

export function useReadiness(date: string) {
  return useLiveQuery(() => db.readiness.get(date), [date]);
}

// Two taps before the first set, one question at a time so the set itself
// stays on screen. Last night's sleep is read from the Sleep log if it's there.
export function ReadinessStrip({ date }: { date: string }) {
  const target = Number(useSetting("sleepTargetMin"));
  const sleep = useLiveQuery(() => db.sleep.where({ date }).first(), [date]);
  const [soreness, setSoreness] = useState<Level | null>(null);

  function answer(level: Level) {
    if (soreness === null) { setSoreness(level); return; }
    const r = scoreReadiness({ soreness, energy: level, sleepMin: sleep?.durationMin ?? null, sleepTargetMin: target });
    void db.readiness.put({ date, soreness, energy: level, ...r, at: Date.now() });
  }

  const [question, answers] = soreness === null ? ["How's the body?", SORENESS] : ["And the energy?", ENERGY];
  return (
    <section className="rs" aria-label="How do you feel today?">
      <div className="rs-head">
        <TbActivityHeartbeat size={15} /> {question}
        <span>{sleep ? `Slept ${fmtDuration(sleep.durationMin)}` : "Two taps, and today's weights adjust"}</span>
      </div>
      <div className="z-pick" role="group" aria-label={question} key={question}>
        {answers.map((label, i) => <button key={label} type="button" onClick={() => answer(i as Level)}>{label}</button>)}
      </div>
    </section>
  );
}

/** The answer, once given. Tap to answer again. */
export function ReadinessChip({ date }: { date: string }) {
  const r = useReadiness(date);
  if (!r) return null;
  return (
    <button type="button" className="tr-chip" data-band={r.band} title={BAND_COPY[r.band].line}
      aria-label={`Readiness ${r.score}, ${BAND_COPY[r.band].label}. Answer again`} onClick={() => void db.readiness.delete(date)}>
      <TbActivityHeartbeat size={13} /> <b>{r.score}</b> {BAND_COPY[r.band].label}
    </button>
  );
}
