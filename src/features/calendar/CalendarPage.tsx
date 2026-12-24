import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Modal, Button, App, Segmented, Input } from "antd";
import { motion, AnimatePresence, PanInfo } from "framer-motion";
import {
  TbChevronLeft, TbChevronRight, TbFlag, TbCamera, TbShare, TbX,
  TbPlus, TbSearch,
  TbStack2, TbFileExport,
} from "react-icons/tb";
import { PageTransition } from "../../components/PageTransition";
import { SectionTitle } from "../../components/SectionTitle";
import { useMonthScores as useRawMonthScores } from "./useCalendar";
import { useSetting } from "../../hooks/useSettings";
import { useBackClose } from "../../hooks/useBackClose";
import { useTokens } from "../../hooks/useTokens";
import { DayTaskSheet } from "./DayTaskSheet";
import { DayTimeline } from "./DayTimeline";
import { WeekView } from "./WeekView";
import { useGymOverlay } from "./useGymOverlay";
import { useAllDayEvents } from "./useAllDayEvents";
import { EventEditorSheet } from "./EventEditorSheet";
import { useMealCompletion } from "./useMealCompletion";
import { CalendarLayersSheet } from "./CalendarLayersSheet";
import { CalendarSearchSheet } from "./CalendarSearchSheet";
import { FoodPickerModal } from "../nutrition/FoodPickerModal";
import { FocusMode } from "../../components/FocusMode";
import { spawnRecurring } from "../tasks/useRecurringSpawner";
import { useTaskLists } from "../tasks/useTasks";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import { todayKey } from "../../lib/date.utils";
import { filteredValue, type ScoreFilter } from "../../lib/dayScore";
import { useMonthSummary } from "./useMonthSummary";
import { useGoalsForMonth, useUpcomingGoals, addGoalDay, daysUntil, useMilestoneCounts } from "./useGoalDays";
import { GoalDetailSheet } from "./GoalDetailSheet";
import { usePhotoDatesInMonth } from "./useDayPhoto";
import { backfillSession } from "../gym/session";
import { buildICS, exportICS } from "../../lib/icsExport";
import { shareText } from "../../lib/saveFile";
import type { TaskDto, GoalDayDto } from "../../db/types";
import "./calendar.css";
import dayjs from "dayjs";
import { pressable } from "../../lib/a11y";
import { useArcStates } from "../winterArc/useWinterArc";
import type { ArcCellState } from "../../lib/arcCalendar";

function inferMealType() {
  const h = new Date().getHours();
  if (h < 11) return "breakfast" as const;
  if (h < 15) return "lunch" as const;
  if (h < 21) return "dinner" as const;
  return "snack" as const;
}

const WEEKDAY_HEADERS = ["S", "M", "T", "W", "T", "F", "S"];

// Frost layer: an inset ring per Winter Arc day state. Repaired reads as kept
// (amber, not red) on purpose — seeing the chain intact is what keeps people in.
const ARC_FROST: Record<ArcCellState, CSSProperties> = {
  done: { boxShadow: "inset 0 0 0 2px var(--info)" },
  repaired: { boxShadow: "inset 0 0 0 2px var(--gold)" },
  reserve: { boxShadow: "inset 0 0 0 2px color-mix(in srgb, var(--info) 40%, transparent)" },
  exempt: { boxShadow: "inset 0 0 0 2px var(--violet)" },
  owed: { outline: "1.5px dashed var(--danger)", outlineOffset: -3 },
  scar: { boxShadow: "inset 0 0 0 2px color-mix(in srgb, var(--danger) 65%, transparent)" },
};
const ARC_LEGEND: [ArcCellState, string, string][] = [
  ["done", "var(--info)", "Arc kept"], ["repaired", "var(--gold)", "Repaired"], ["reserve", "color-mix(in srgb, var(--info) 40%, transparent)", "Reserve"],
  ["exempt", "var(--violet)", "Paused"], ["owed", "var(--danger)", "Owed"], ["scar", "color-mix(in srgb, var(--danger) 65%, transparent)", "Scar"],
];
const FILTERS: { label: string; value: ScoreFilter }[] = [
  { label: "All", value: "blended" }, { label: "Water", value: "water" },
  { label: "Sleep", value: "sleep" }, { label: "Train", value: "session" }, { label: "Protein", value: "protein" },
];
type ViewMode = "month" | "week" | "day";
const VIEW_OPTIONS: { label: React.ReactNode; value: ViewMode }[] = [
  { label: "Month", value: "month" },
  { label: "Week", value: "week" },
  { label: "Day", value: "day" },
];
const SWIPE_THRESHOLD = 70;
const VELOCITY_THRESHOLD = 300;

function colorFor(pct: number): string {
  return pct >= 75 ? "var(--volt-fill)" : pct >= 40 ? "var(--gold-fill)" : "var(--danger)";
}

const slideVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir >= 0 ? 28 : -28 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir >= 0 ? -28 : 28 }),
};

export function CalendarPage() {
  const { message, modal } = App.useApp();
  const t = useTokens();
  const nav = useNavigate();
  const waterGoal = useSetting("waterGoalMl");
  const proteinTarget = useSetting("proteinTargetG");
  const now = new Date();
  const location = useLocation();
  const navState = location.state as { year?: number; month?: number } | null;
  const [year, setYear] = useState(navState?.year ?? now.getFullYear());
  const [month, setMonth] = useState(navState?.month ?? now.getMonth());
  const [view, setView] = useState<ViewMode>("month");
  const [viewDate, setViewDate] = useState(todayKey());
  const [direction, setDirection] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<ScoreFilter>("blended");
  const [showSummary, setShowSummary] = useState(false);
  const [showGoalAdd, setShowGoalAdd] = useState(false);
  const [goalDetail, setGoalDetail] = useState<GoalDayDto | null>(null);

  // Range select (long-press start, tap end) — Month view only
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);
  const pressTimer = useRef<number | null>(null);

  const rawCells = useRawMonthScores(year, month, waterGoal, proteinTarget);
  const dates = useMemo(() => rawCells.map((c) => c.date), [rawCells]);
  const scoreMap = useMemo(() => new Map(rawCells.map((c) => [c.date, { score: c.score, hasAny: c.hasAny }])), [rawCells]);
  const goals = useGoalsForMonth(dates);
  const photoDates = usePhotoDatesInMonth(dates);
  const summary = useMonthSummary(dates, scoreMap);
  const upcomingGoals = useUpcomingGoals(3);
  const milestoneCounts = useMilestoneCounts(upcomingGoals.map((g) => g.id!).filter(Boolean));
  const gymOverlay = useGymOverlay(dates);
  const allDayEvents = useAllDayEvents(dates);

  // Phase 6B — focus mode + task dots + recurring spawner
  const [focusTask, setFocusTask] = useState<TaskDto | null>(null);
  // Phase 8 — unified event editor + meal-plan-to-log completion
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTask, setEditorTask] = useState<TaskDto | undefined>(undefined);
  const [editorDefaults, setEditorDefaults] = useState<{ date?: string; time?: string; endTime?: string }>({});
  const mealFlow = useMealCompletion();

  // Phase 9 — layers (show/hide by list + gym + discipline score) + search
  const taskLists = useTaskLists();
  const [hiddenLists, setHiddenLists] = useState<Set<string>>(new Set());
  const [showGymLayer, setShowGymLayer] = useState(true);
  const [showScoreLayer, setShowScoreLayer] = useState(true);
  const [showArcLayer, setShowArcLayer] = useState(true);
  const arcStates = useArcStates();
  const [layersOpen, setLayersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const visibleListIds = useMemo(
    () => new Set(taskLists.map((l) => l.id).filter((id) => !hiddenLists.has(id))),
    [taskLists, hiddenLists],
  );
  const listColorMap = useMemo(() => new Map(taskLists.map((l) => [l.id, l.color])), [taskLists]);
  function toggleListLayer(id: string) {
    setHiddenLists((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function jumpToSearchResult(task: TaskDto) {
    setSearchOpen(false);
    if (!task.date) return;
    setViewDate(task.date);
    setView("day");
  }
  async function handleExportICS() {
    const start = todayKey();
    const end = dayjs().add(180, "day").format("YYYY-MM-DD");
    const tasks = await db.tasks.where("date").between(start, end, true, true).toArray();
    const ics = buildICS(tasks.filter((tsk) => tsk.status !== "cancelled"));
    try {
      if (await exportICS("zenith-calendar.ics", ics) === "done") message.success("Calendar exported");
    } catch (err) {
      message.error(`Couldn't export the calendar: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function openEditor(task?: TaskDto, defaults?: { date?: string; time?: string; endTime?: string }) {
    setEditorTask(task);
    setEditorDefaults(defaults ?? {});
    setEditorOpen(true);
  }
  function handleCreateAt(date: string, time: string, endTime: string) {
    openEditor(undefined, { date, time, endTime });
  }

  // Spawn recurring task instances for the visible month
  useEffect(() => {
    const firstDay = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    const lastDay = `${year}-${String(month + 1).padStart(2, "0")}-${new Date(year, month + 1, 0).getDate()}`;
    spawnRecurring(firstDay, lastDay).catch(() => {});
  }, [year, month]);

  // Task dots per day — grouped by list color (max 4 dots)
  const taskDots = useLiveQuery(async () => {
    const monthTasks = await db.tasks.where("date").between(
      `${year}-${String(month + 1).padStart(2, "0")}-01`,
      `${year}-${String(month + 1).padStart(2, "0")}-31`,
      true, true,
    ).toArray();
    const lists = await db.taskLists.toArray();
    const colorMap = new Map(lists.map((l) => [l.id, l.color]));
    const dots = new Map<string, string[]>(); // date → unique colors
    for (const t of monthTasks) {
      if (!t.date || t.status === "cancelled" || t.allDay) continue;
      if (!visibleListIds.has(t.listId)) continue;
      const arr = dots.get(t.date) ?? [];
      const c = colorMap.get(t.listId) ?? "var(--accent)";
      if (!arr.includes(c)) arr.push(c);
      dots.set(t.date, arr.slice(0, 4)); // max 4 dots
    }
    return dots;
  }, [year, month, visibleListIds]) ?? new Map();

  const firstDow = new Date(year, month, 1).getDay();
  const monthLabel = dayjs(new Date(year, month, 1)).format("MMMM YYYY");
  const weekStart = useMemo(() => {
    const d = dayjs(viewDate);
    return d.subtract(d.day(), "day").format("YYYY-MM-DD");
  }, [viewDate]);

  function prevMonth() { setDirection(-1); if (month === 0) { setYear(year - 1); setMonth(11); } else setMonth(month - 1); }
  function nextMonth() { setDirection(1); if (month === 11) { setYear(year + 1); setMonth(0); } else setMonth(month + 1); }
  function stepPeriod(dir: 1 | -1) {
    setDirection(dir);
    if (view === "month") (dir === 1 ? nextMonth : prevMonth)();
    else if (view === "week") setViewDate((d) => dayjs(d).add(dir * 7, "day").format("YYYY-MM-DD"));
    else setViewDate((d) => dayjs(d).add(dir, "day").format("YYYY-MM-DD"));
  }
  function changeView(v: ViewMode) {
    if (v !== "month" && selected) setViewDate(selected);
    setView(v);
  }

  function handlePressStart(date: string) {
    pressTimer.current = window.setTimeout(() => {
      setRangeStart(date); setRangeEnd(date);
      message.info("Range select started — tap an end date");
    }, 500);
  }
  function handlePressEnd() {
    if (pressTimer.current) { window.clearTimeout(pressTimer.current); pressTimer.current = null; }
  }
  function handleTap(date: string, isFuture: boolean) {
    if (isFuture) return;
    if (rangeStart && !rangeEnd) { setRangeEnd(date); return; }
    if (rangeStart && rangeEnd) { setRangeStart(null); setRangeEnd(null); }
    setSelected(date);
  }

  // Drag-to-swipe for Week/Day views (Month view keeps its own long-press
  // range-select gesture, so it isn't wrapped in a competing drag handler).
  function handlePeriodDrag(_: unknown, info: PanInfo) {
    if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -VELOCITY_THRESHOLD) stepPeriod(1);
    else if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > VELOCITY_THRESHOLD) stepPeriod(-1);
  }

  async function handleGymTap(date: string, dayId: number, done: boolean) {
    if (done) { message.success("Session already logged for this day"); return; }
    const today = todayKey();
    if (date > today) { message.info("Planned — nothing to log yet."); return; }
    if (date === today) { nav("/workout"); return; }
    modal.confirm({
      title: "Backfill this session?",
      content: "Logs all planned sets at your program's target weight/reps for this date.",
      okText: "Backfill",
      onOk: async () => { await backfillSession(date, dayId); message.success("Session backfilled"); },
    });
  }

  const rangeStats = useMemo(() => {
    if (!rangeStart || !rangeEnd) return null;
    const [a, b] = [rangeStart, rangeEnd].sort();
    const inRange = dates.filter((d) => d >= a && d <= b);
    const active = inRange.filter((d) => scoreMap.get(d)?.hasAny);
    const avg = active.length ? Math.round(active.reduce((s, d) => s + (scoreMap.get(d)?.score ?? 0), 0) / active.length) : 0;
    return { from: a, to: b, days: inRange.length, activeDays: active.length, avg };
  }, [rangeStart, rangeEnd, dates, scoreMap]);

  async function exportMonth() {
    const text = `Zenith — ${monthLabel}\nAvg discipline: ${summary.avgScore}%\nBest week: ${summary.bestWeek?.weekLabel ?? "–"} (${summary.bestWeek?.avg ?? 0}%)\nTraining volume: ${summary.totalVolume}kg across ${summary.totalSets} sets\nStudy time: ${summary.totalStudyMin} min\nActive days: ${summary.daysActive}/${dates.length}`;
    try {
      if (await shareText(`Zenith — ${monthLabel}`, text) === "copied") message.success("Summary copied to clipboard");
    } catch (err) {
      message.error(`Couldn't share: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const periodKey = view === "month" ? `month-${year}-${month}` : view === "week" ? `week-${weekStart}` : `day-${viewDate}`;
  // Short, so it fits beside the view switch.
  const headerLabel = view === "month" ? dayjs(new Date(year, month, 1)).format("MMM YYYY")
    : view === "week" ? `${dayjs(weekStart).format("D")}–${dayjs(weekStart).add(6, "day").format("D MMM")}` : dayjs(viewDate).format("ddd, D MMM");

  return (
    <PageTransition>
      <SectionTitle eyebrow="Every day counts" title="Calendar" right={<>
        <button type="button" className="z-iconbtn" aria-label="Search" onClick={() => setSearchOpen(true)}><TbSearch size={20} /></button>
        <button type="button" className="z-iconbtn" aria-label="Layers" onClick={() => setLayersOpen(true)}><TbStack2 size={20} /></button>
        <Button type="primary" icon={<TbPlus size={18} />} aria-label="New event"
          onClick={() => openEditor(undefined, { date: view === "day" ? viewDate : view === "week" ? weekStart : (selected ?? todayKey()) })} />
      </>} />

      {/* Upcoming goal countdown */}
      {upcomingGoals.length > 0 && (
        <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 12, paddingBottom: 2 }}>
          {upcomingGoals.map((g) => {
            const counts = g.id ? milestoneCounts.get(g.id) : undefined;
            return (
              <div key={g.id} {...pressable(() => setGoalDetail(g))}
                style={{ background: "var(--surface)", borderRadius: 12, padding: "8px 12px", whiteSpace: "nowrap", border: "1px solid var(--border)", cursor: "pointer" }}>
                <div style={{ fontSize: 12, color: "var(--ink-soft)", display: "flex", alignItems: "center", gap: 4 }}><TbFlag size={12} />{g.title}</div>
                <div style={{ fontWeight: 800, color: "var(--accent)", fontSize: 14 }}>
                  {daysUntil(g.date) === 0 ? "Today!" : `${daysUntil(g.date)}d away`}
                </div>
                {counts && counts.total > 0 && (
                  <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 1 }}>{counts.done}/{counts.total} milestones</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="cal-nav">
        <button type="button" onClick={() => stepPeriod(-1)} aria-label="Previous"><TbChevronLeft size={20} /></button>
        <button type="button" className="cal-nav__label" disabled={view !== "month"} onClick={() => setShowSummary(true)}>{headerLabel}</button>
        <button type="button" onClick={() => stepPeriod(1)} aria-label="Next"><TbChevronRight size={20} /></button>
        <Segmented value={view} onChange={(v) => changeView(v as ViewMode)} options={VIEW_OPTIONS} />
      </div>

      <AnimatePresence mode="wait" custom={direction} initial={false}>
        <motion.div
          key={periodKey}
          custom={direction}
          variants={slideVariants}
          initial="enter" animate="center" exit="exit"
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          drag={view !== "month" ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.3}
          onDragEnd={view !== "month" ? handlePeriodDrag : undefined}
        >
          {view === "month" && (
            <>
              <Segmented block value={filter} onChange={(v) => setFilter(v as ScoreFilter)}
                options={FILTERS} style={{ marginBottom: 10 }} />

              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 6 }}>
                {WEEKDAY_HEADERS.map((d, i) => (
                  <div key={i} style={{ textAlign: "center", fontSize: 12, fontWeight: 700, color: "var(--ink-soft)" }}>{d}</div>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
                {Array.from({ length: firstDow }, (_, i) => <div key={`pad-${i}`} />)}
                {rawCells.map((c) => {
                  const dayNum = Number(c.date.slice(-2));
                  const pct = filteredValue(c, filter);
                  const inRange = rangeStart && rangeEnd && c.date >= [rangeStart, rangeEnd].sort()[0] && c.date <= [rangeStart, rangeEnd].sort()[1];
                  const hasGoal = goals.some((g) => g.date === c.date);
                  const hasPhoto = photoDates.has(c.date);
                  const gym = showGymLayer ? gymOverlay.get(c.date) : undefined;
                  const arc = showArcLayer ? arcStates.get(c.date) : undefined;
                  const barColor = showScoreLayer && c.hasAny ? colorFor(pct) : undefined;
                  const allDayHere = (allDayEvents.get(c.date) ?? []).filter((tk) => visibleListIds.has(tk.listId));
                  return (
                    <motion.button
                      key={c.date}
                      whileTap={{ scale: 0.94 }}
                      onPointerDown={() => !c.isFuture && handlePressStart(c.date)}
                      onPointerUp={handlePressEnd}
                      onPointerLeave={handlePressEnd}
                      onClick={() => handleTap(c.date, c.isFuture)}
                      disabled={c.isFuture}
                      className={`cal-day${c.isToday ? " is-today" : ""}${inRange ? " is-ranged" : ""}`}
                      style={{ "--c": barColor, "--pct": `${Math.max(12, pct)}%`, ...(arc && ARC_FROST[arc]) } as CSSProperties}
                    >
                      {gym && <i className={`cal-day__gym${gym.done ? " is-done" : ""}`} />}
                      {allDayHere.length > 0 && (
                        <div style={{
                          position: "absolute", top: 2, left: 10, right: 10, height: 3, borderRadius: 2,
                          background: listColorMap.get(allDayHere[0].listId) ?? t.accent,
                        }} />
                      )}
                      {dayNum}
                      {hasGoal && <TbFlag size={9} style={{ position: "absolute", top: 2, right: 2 }} />}
                      {hasPhoto && <TbCamera size={9} style={{ position: "absolute", bottom: 2, right: 2 }} />}
                      {/* Task dots — colored by list, max 4 */}
                      {(taskDots.get(c.date) ?? []).length > 0 && (
                        <div style={{ position: "absolute", bottom: 6, left: "50%", transform: "translateX(-50%)",
                          display: "flex", gap: 2 }}>
                          {(taskDots.get(c.date) ?? []).map((color: string, i: number) => (
                            <div key={i} style={{ width: 4, height: 4, borderRadius: "50%", background: color }} />
                          ))}
                        </div>
                      )}
                      {barColor && <i className="cal-day__score" />}
                    </motion.button>
                  );
                })}
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 16, fontSize: 12, color: "var(--ink-soft)", flexWrap: "wrap" }}>
                <Legend color="var(--volt-fill)" label="Strong (75%+)" />
                <Legend color="var(--gold-fill)" label="Okay (40–74%)" />
                <Legend color="var(--danger)" label="Rough (<40%)" />
              </div>
              {showArcLayer && arcStates.size > 0 && (
                <div style={{ display: "flex", gap: 12, marginTop: 8, fontSize: 12, color: "var(--ink-soft)", flexWrap: "wrap" }}>
                  {ARC_LEGEND.filter(([k]) => [...arcStates.values()].includes(k)).map(([k, c, label]) => <Legend key={k} color={c} label={label} />)}
                </div>
              )}
              <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 6 }}>
                Hold a day, then tap another to see stats for that range.
              </div>
              <div className="cal-foot">
                <Button icon={<TbFlag />} onClick={() => setShowGoalAdd(true)}>Add goal</Button>
                <Button icon={<TbShare />} onClick={exportMonth}>Share</Button>
                <Button icon={<TbFileExport />} onClick={handleExportICS}>Export</Button>
              </div>
            </>
          )}

          {view === "week" && (
            <WeekView weekStart={weekStart} onDayTap={(d) => { setViewDate(d); setView("day"); }} onFocus={setFocusTask}
              onTapTask={(task) => openEditor(task)} onToggleDone={mealFlow.tryComplete} onCreateAt={handleCreateAt}
              visibleListIds={visibleListIds} showGym={showGymLayer} />
          )}

          {view === "day" && (
            <DayTimeline date={viewDate} onFocus={setFocusTask} onGymTap={handleGymTap}
              onTapTask={(task) => openEditor(task)} onToggleDone={mealFlow.tryComplete} onCreateAt={handleCreateAt}
              visibleListIds={visibleListIds} showGym={showGymLayer} />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Day task sheet — bottom sheet with tasks, quick-add, swipe between days (Month view peek) */}
      {view === "month" && (
        <DayTaskSheet
          date={selected}
          onClose={() => setSelected(null)}
          onDateChange={(d) => setSelected(d)}
          onFocus={setFocusTask}
          onGymTap={handleGymTap}
        />
      )}

      {/* Focus mode overlay */}
      <FocusMode task={focusTask} onClose={() => setFocusTask(null)} />

      {/* Unified event editor + meal-plan-to-log completion */}
      <EventEditorSheet
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        task={editorTask}
        defaultDate={editorDefaults.date}
        defaultTime={editorDefaults.time}
        defaultEndTime={editorDefaults.endTime}
        onComplete={mealFlow.tryComplete}
      />
      <FoodPickerModal
        open={!!mealFlow.foodPickerTask}
        onClose={mealFlow.closeFoodPicker}
        date={mealFlow.foodPickerTask?.date}
        defaultMealType={inferMealType()}
        title="Log this meal"
      />

      <CalendarLayersSheet
        open={layersOpen}
        onClose={() => setLayersOpen(false)}
        lists={taskLists}
        visibleLists={visibleListIds}
        onToggleList={toggleListLayer}
        showGym={showGymLayer}
        onToggleGym={() => setShowGymLayer((v) => !v)}
        showScore={showScoreLayer}
        onToggleScore={() => setShowScoreLayer((v) => !v)}
        showArc={showArcLayer}
        onToggleArc={() => setShowArcLayer((v) => !v)}
      />
      <CalendarSearchSheet open={searchOpen} onClose={() => setSearchOpen(false)} onJumpTo={jumpToSearchResult} />

      {view === "month" && rangeStats && (
        <div style={{ position: "fixed", bottom: "calc(var(--nav-offset) + 4px)", left: 16, right: 16, background: "var(--surface)", borderRadius: 14,
          padding: "12px 16px", boxShadow: "0 8px 30px rgba(0,0,0,0.25)", border: "1px solid var(--border)", zIndex: 40 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>{dayjs(rangeStats.from).format("D MMM")} – {dayjs(rangeStats.to).format("D MMM")}</div>
              <div style={{ fontWeight: 700 }}>Avg {rangeStats.avg}% · {rangeStats.activeDays}/{rangeStats.days} active days</div>
            </div>
            <Button type="text" icon={<TbX />} onClick={() => { setRangeStart(null); setRangeEnd(null); }} aria-label="Close" />
          </div>
        </div>
      )}

      {/* DayDetailModal replaced by DayTaskSheet above */}

      <Modal open={showSummary} onCancel={() => setShowSummary(false)} footer={null} title={`${monthLabel} summary`}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>
          <SummaryTile label="Avg discipline" value={`${summary.avgScore}%`} />
          <SummaryTile label="Best week" value={summary.bestWeek ? `${summary.bestWeek.weekLabel} (${summary.bestWeek.avg}%)` : "–"} />
          <SummaryTile label="Training volume" value={`${summary.totalVolume}kg`} />
          <SummaryTile label="Total sets" value={String(summary.totalSets)} />
          <SummaryTile label="Study time" value={`${summary.totalStudyMin}m`} />
          <SummaryTile label="Active days" value={`${summary.daysActive}/${dates.length}`} />
        </div>
      </Modal>

      <AddGoalModal open={showGoalAdd} onClose={() => setShowGoalAdd(false)} />
      <GoalDetailSheet open={!!goalDetail} goal={goalDetail} onClose={() => setGoalDetail(null)} />
    </PageTransition>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: "var(--bg)", borderRadius: 10, padding: "10px 12px" }}>
      <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>{label}</div>
      <div className="display" style={{ fontSize: 17, fontWeight: 800 }}>{value}</div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
      <div style={{ width: 10, height: 10, borderRadius: 3, background: color }} />
      {label}
    </div>
  );
}

function AddGoalModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(dayjs().add(7, "day").format("YYYY-MM-DD"));
  useBackClose(open, onClose);
  async function submit() {
    if (!title.trim()) return;
    await addGoalDay(date, title.trim());
    setTitle(""); onClose();
  }
  return (
    <Modal open={open} onCancel={onClose} onOk={submit} okText="Add goal" title="New goal day">
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
        <Input placeholder="e.g. Half marathon, Final exam" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          style={{ padding: 8, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--ink)" }} />
      </div>
    </Modal>
  );
}

