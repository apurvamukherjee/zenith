import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Select } from "antd";
import { TbTrophy, TbChartLine, TbTrendingUp, TbTrendingDown, TbHistory } from "react-icons/tb";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { db } from "../../db/db";
import { PageTransition } from "../../components/PageTransition";
import { SectionTitle } from "../../components/SectionTitle";
import { EmptyState } from "../../components/EmptyState";
import { AnimatedNumber } from "../../components/AnimatedNumber";
import { ListGroup, ListRow } from "../../components/ui/List";
import { useExerciseHistory, useLoggedExercises, useRecentPRs } from "./useWorkoutProgress";
import { fmtLoadKg, progressionByDate, volumeLoad } from "../../lib/workout.utils";
import { isTimed } from "../../lib/training/exercise";
import { prettyDate } from "../../lib/date.utils";
import { useTokens } from "../../hooks/useTokens";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { Records } from "../gym/ExerciseSheet";
import { MuscleHeatCard } from "./MuscleHeatCard";
import "../gym/train.css";
import "./progress.css";

const QUICK = 6;
type Metric = "strength" | "volume";

// `?ex=` carries the lift, so search results and other pages can open one directly.
export function WorkoutProgressPage() {
  const t = useTokens();
  const reduced = useReducedMotion();
  const exercises = useLoggedExercises();
  const [params, setParams] = useSearchParams();
  const [metric, setMetric] = useState<Metric>("strength");
  const asked = params.get("ex");
  const active = exercises?.find((e) => e.name === asked) ?? exercises?.[0];
  const history = useExerciseHistory(active?.name) ?? [];
  const ex = useLiveQuery(() => (active ? db.exercises.get(active.exerciseId) : undefined), [active?.exerciseId]);
  const prs = useRecentPRs() ?? [];
  const pick = (name: string) => setParams({ ex: name }, { replace: true });

  const timed = isTimed(ex);
  const all = progressionByDate(history).map((p) => ({ ...p, label: prettyDate(p.date), best: timed || p.topE1rm === 0 ? p.topReps : p.topE1rm }));
  // Loaded and unloaded sessions of a bodyweight lift aren't on one scale; plot whichever kind is current.
  const loaded = !timed && (all[all.length - 1]?.topE1rm ?? 0) > 0;
  const points = all.filter((p) => (loaded ? p.topE1rm > 0 : true));
  const latest = points[points.length - 1]?.best ?? 0;
  const first = points[0]?.best ?? 0;
  const best = Math.max(0, ...points.map((p) => p.best));
  const gain = first ? Math.round(((latest - first) / first) * 100) : 0;
  const unit = timed ? "sec" : loaded ? "kg max" : "reps";
  const axis = { tick: { fontSize: 11, fill: t.ink }, axisLine: false, tickLine: false } as const;
  const tip = { background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--ink)", fontSize: 12 };

  return (
    <PageTransition>
      <SectionTitle eyebrow="Progress" title="Strength" right={<Link to="/history" className="z-btn"><TbHistory size={16} /> Workouts</Link>} />

      {exercises && exercises.length === 0 ? (
        <EmptyState icon={<TbChartLine size={40} />} title="Nothing to plot yet"
          hint="Log a few sets on Train and each lift gets its own curve here." />
      ) : active && (
        <>
          <section className="pg" aria-label={`${active.name} progress`}>
            <div className="pg-pick">
              <Select showSearch value={active.name} onChange={pick} aria-label="Exercise" optionFilterProp="label"
                options={exercises!.map((e) => ({ label: e.name, value: e.name }))} />
            </div>
            <div className="pg-chips">
              {exercises!.slice(0, QUICK).map((e) => (
                <button key={e.name} type="button" aria-pressed={e.name === active.name} onClick={() => pick(e.name)}>{e.name}</button>
              ))}
            </div>
            <div className="pg-top">
              <div className="pg-big"><AnimatedNumber value={Math.round(latest)} /><small>{unit}</small></div>
              <div className="pg-side">
                {points.length > 1 && <span className={`pg-gain${gain < 0 ? " is-down" : ""}`}>{gain >= 0 ? <TbTrendingUp size={14} /> : <TbTrendingDown size={14} />} {gain >= 0 ? "+" : "−"}{Math.abs(gain)}%</span>}
                <small>Best {Math.round(best)} over {points.length} {points.length === 1 ? "session" : "sessions"}</small>
              </div>
            </div>
            {!timed && (
              <div className="z-pick" role="radiogroup" aria-label="Chart">
                <button type="button" role="radio" aria-checked={metric === "strength"} onClick={() => setMetric("strength")}>{loaded ? "Estimated max" : "Best reps"}</button>
                <button type="button" role="radio" aria-checked={metric === "volume"} onClick={() => setMetric("volume")}>Kilos moved</button>
              </div>
            )}
            <div className="pg-chart">
              {points.length < 2 ? <p className="pg-empty">One more session and the line starts.</p> : (
                <ResponsiveContainer>
                  {metric === "volume" && !timed ? (
                    <BarChart data={points} margin={{ top: 10, right: 4, left: -16, bottom: 0 }}>
                      <CartesianGrid stroke={t.grid} vertical={false} />
                      <XAxis dataKey="label" {...axis} minTickGap={24} /><YAxis {...axis} />
                      <Tooltip cursor={{ fill: t.grid }} contentStyle={tip} formatter={(v: number) => [`${v.toLocaleString()} kg`, "Moved"]} />
                      <Bar dataKey="volume" fill={t.accent} radius={[2, 2, 0, 0]} isAnimationActive={!reduced} />
                    </BarChart>
                  ) : (
                    <LineChart data={points} margin={{ top: 10, right: 6, left: -22, bottom: 0 }}>
                      <CartesianGrid stroke={t.grid} vertical={false} />
                      <XAxis dataKey="label" {...axis} minTickGap={24} />
                      <YAxis {...axis} domain={["dataMin - 5", "dataMax + 5"]} tickFormatter={(v: number) => String(Math.round(v))} />
                      <Tooltip contentStyle={tip} formatter={(v: number, _n, p) => [`${v} ${unit} (${p.payload.topWeight} × ${p.payload.topReps})`, "Best set"]} />
                      <Line type="monotone" dataKey="best" stroke={t.accent} strokeWidth={3} dot={{ r: 3, fill: t.accent, strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={!reduced} />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              )}
            </div>
            {ex && history.length > 0 && <Records ex={ex} sets={history} />}
            <p className="pg-foot">{volumeLoad(history).toLocaleString()} kg moved on this lift so far. Estimated max goes up when you add weight or reps.</p>
          </section>
          <MuscleHeatCard />
        </>
      )}

      {prs.length > 0 && (
        <ListGroup title="Latest records">
          {prs.map((p) => (
            <ListRow key={p.id} icon={<TbTrophy size={15} />} color={t.gold} label={p.exerciseName} hint={prettyDate(p.date)} onClick={() => { pick(p.exerciseName); document.querySelector("main")?.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); }}
              value={<b style={{ color: "var(--ink)" }}>{fmtLoadKg(p.weightKg, p.bwKg !== undefined)} × {p.reps}</b>} />
          ))}
        </ListGroup>
      )}
    </PageTransition>
  );
}
