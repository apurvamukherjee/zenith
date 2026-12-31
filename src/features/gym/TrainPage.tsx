import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { App, Dropdown, Popconfirm } from "antd";
import { AnimatePresence, motion } from "framer-motion";
import {
  TbArrowBackUp, TbArrowsExchange, TbArrowsShuffle, TbCalendarStats, TbCheck, TbChecks, TbChevronRight, TbDots, TbFlagCheck, TbFocus2,
  TbHistory, TbLink, TbMinus, TbPlayerSkipForward, TbPlayerTrackNext, TbPlus, TbQuote, TbTimeline, TbUnlink,
} from "react-icons/tb";
import type { DayExerciseDto, WorkoutSetDto } from "../../db/types";
import { PageTransition } from "../../components/PageTransition";
import { CoachTips } from "../../components/CoachMark";
import { SpeedLines } from "../../components/ui/Manga";
import { useSetting, setSetting } from "../../hooks/useSettings";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useWakeLock } from "../../hooks/useWakeLock";
import { prettyDate, todayKey } from "../../lib/date.utils";
import { fmtLoad, fmtLoadKg, prScore } from "../../lib/workout.utils";
import { toggleSupersetLink, useExerciseLibrary, useWeekSchedule, useWorkoutDays } from "./useGym";
import { useActivePlan } from "./usePlans";
import { useCurrentDayId, useWorkout, type LoadedWorkout } from "./session";
import { useWorkoutActions, type WorkoutActions } from "./useWorkoutActions";
import { flattenItems, itemKey, type Item } from "./groupExercises";
import { suggestSet, type Slot } from "./todayWorkout";
import { muscleLoad } from "./muscleLoad";
import { Cockpit, MoveTag } from "./Cockpit";
import { SetLane } from "./SetLane";
import { SetSheet } from "./SetSheet";
import { RestDock } from "./RestDock";
import { ReadinessChip, ReadinessStrip, useReadiness } from "./ReadinessStrip";
import { ExerciseSheet } from "./ExerciseSheet";
import { SwapSheet } from "./SwapSheet";
import { SupersetPicker } from "./SupersetPicker";
import { AddExerciseSheet } from "./AddExerciseSheet";
import { SessionSummary } from "./SessionSummary";
import { MuscleTargets } from "./MuscleTargets";
import { FocusMode } from "./FocusMode";
import { TrainFigure } from "./TrainFigure";
import { SetsBar } from "../dashboard/TrainingHeroArt";
import { Character } from "../character/Character";
import { useCharacter } from "../character/useCharacter";
import "./train.css";

const REST = 0; // the "Rest" tab; real day ids start at 1

type MenuEntry = { key: string; label: string; icon: ReactNode; run: () => void; danger?: boolean };
function Menu({ entries, label }: { entries: MenuEntry[]; label: string }) {
  return (
    <Dropdown trigger={["click"]} placement="bottomRight"
      menu={{
        items: entries.map(({ key, label: l, icon, danger }) => ({ key, label: l, icon, danger })),
        onClick: ({ key, domEvent }) => { domEvent.stopPropagation(); entries.find((e) => e.key === key)?.run(); },
      }}>
      <button type="button" className="z-iconbtn" aria-label={label}><TbDots size={20} /></button>
    </Dropdown>
  );
}

// The plan's days, plus Rest. The scheduled one carries a dot.
function DayStrip({ value, scheduled, onPick }: { value: number; scheduled: number; onPick: (id: number) => void }) {
  const days = useWorkoutDays();
  if (days.length === 0) return null;
  return (
    <div className="td" role="tablist" aria-label="Workout day">
      {[...days.map((d) => ({ id: d.id!, name: d.name })), { id: REST, name: "Rest" }].map((d) => (
        <button key={d.id} type="button" role="tab" aria-selected={value === d.id} onClick={() => onPick(d.id)}>
          <span>{d.name}</span>{scheduled === d.id && <i aria-label="scheduled today" />}
        </button>
      ))}
    </div>
  );
}

const slotsOf = (w: LoadedWorkout, item: Item) => flattenItems([item]).map((e) => w.slots.get(e.id!)!);
const isDone = (slots: readonly Slot[]) => slots.every((s) => s.done.length >= s.plan.sets);
const best = (sets: readonly WorkoutSetDto[]) => sets.reduce<WorkoutSetDto | undefined>((b, s) => (!b || prScore(s) > prScore(b) ? s : b), undefined);

function minutesIn(w: LoadedWorkout): number {
  if (w.sets.length === 0) return 0;
  const at = w.sets.map((s) => s.createdAt);
  const end = w.finished ? Math.max(...at) : Date.now();
  return Math.max(0, Math.round((end - Math.min(...at)) / 60_000));
}

function Head({ w, date, menu, onFocus }: { w: LoadedWorkout; date: string; menu: ReactNode; onFocus: () => void }) {
  const plan = useActivePlan();
  const min = minutesIn(w);
  return (
    <header className={`th${w.finished ? " is-done" : ""}`}>
      <SpeedLines color="#fff" opacity={0.16} className="th-speed" />
      <div className="th-main">
        <span className="gothic-eyebrow th-eyebrow">{plan?.name ?? "Session"} · {prettyDate(date)}</span>
        <h1>{w.day.name}</h1>
        <dl className="th-stats">
          <div><dt>Sets</dt><dd>{w.doneSets}<small>/ {w.totalSets}</small></dd></div>
          <div><dt>Moved</dt><dd>{w.volume.toLocaleString()}<small>kg</small></dd></div>
          {w.finished
            ? <div><dt>Time</dt><dd>{min}<small>min</small></dd></div>
            : <div><dt>Left</dt><dd>~{w.minutesLeft}<small>min</small></dd></div>}
        </dl>
        <div className="th-chips">
          {w.block && (
            <Link to="/planner" className="tr-chip" data-band={w.block.phase === "deload" ? "ease" : undefined}>
              <TbTimeline size={13} /> {w.block.phase === "done" ? "Block finished" : w.block.phase === "deload" ? "Deload week" : <>Week <b>{w.block.week}/{w.block.weeks}</b> · leave {w.block.rir}</>}
            </Link>
          )}
          <ReadinessChip date={date} />
        </div>
      </div>
      <TrainFigure w={w} />
      <div className="th-tools">
        {!w.finished && <button type="button" className="z-iconbtn" aria-label="Focus mode: one set at a time" title="Focus mode" onClick={onFocus}><TbFocus2 size={19} /></button>}
        {menu}
      </div>
      {w.totalSets > 0 && <div className="th-bar"><SetsBar done={w.doneSets} total={w.totalSets} /></div>}
    </header>
  );
}

// One line of the rundown: what it is, what's asked of you, how much is in.
function PlanRow({ w, item, order, menu, onOpen, done, open, children }: {
  w: LoadedWorkout; item: Item; order: number; menu?: ReactNode; onOpen: () => void; done?: boolean; open?: boolean; children?: ReactNode;
}) {
  const slots = slotsOf(w, item);
  const first = slots[0];
  const name = slots.map((s) => s.ex.name).join(" + ");
  const next = suggestSet(first, first.done.length + 1);
  const top = best(first.done);
  return (
    <div className={`xr${done ? " is-done" : ""}${open ? " is-open" : ""}`}>
      <button type="button" className="xr-main" onClick={onOpen} aria-expanded={done ? open : undefined}
        aria-label={done ? `${name}, done. ${open ? "Hide" : "Show"} sets` : `Do ${name} now`}>
        <span className="xr-no">{done ? <TbCheck size={16} /> : String(order).padStart(2, "0")}</span>
        <span className="xr-text">
          <span className="xr-name">{name}</span>
          <span className="xr-meta">
            {done
              ? slots.length > 1 ? `${first.plan.sets} rounds` : top ? `${first.done.length} sets · best ${fmtLoad(top.weightKg, first.bodyweight)} × ${top.reps}` : "No sets"
              : slots.length > 1 ? `Superset · ${first.plan.sets} rounds`
              : <>{first.plan.sets} × {first.target.reps[0]} · {needsNumber(first) ? "pick a weight" : fmtLoadKg(next.weightKg, first.bodyweight)}</>}
          </span>
        </span>
        {!done && slots.length === 1 && first.target.move !== "hold" && first.target.move !== "reps" && <MoveTag slot={first} />}
        {!done && slots.some((s) => s.done.length > 0) && <span className="xr-part">{slots.reduce((n, s) => n + s.done.length, 0)}/{slots.reduce((n, s) => n + s.plan.sets, 0)}</span>}
      </button>
      {menu}
      {children}
    </div>
  );
}
const needsNumber = (s: Slot) => !s.bodyweight && s.target.weightKg <= 0;

function RestDay({ dayPicked }: { dayPicked: boolean }) {
  const { look, build } = useCharacter();
  const days = useWorkoutDays();
  const schedule = useWeekSchedule();
  const wd = new Date().getDay();
  const next = [1, 2, 3, 4, 5, 6, 7].map((i) => (wd + i) % 7)
    .map((weekday) => ({ weekday, day: days.find((d) => d.id === schedule.find((s) => s.weekday === weekday)?.dayId) }))
    .find((x) => x.day);
  const when = next && (next.weekday === (wd + 1) % 7 ? "Tomorrow" : ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][next.weekday]);
  return (
    <section className="rest-day">
      <Character look={look} build={build} pose="peace" mood="calm" crop="half" align="xMidYMax meet" className="rest-day__figure" />
      <h1>Rest day</h1>
      <p>{days.length === 0 ? "No workout days yet. Build your week in the planner and today's session shows up here."
        : dayPicked ? "Nothing to log. Pick a day above whenever you want to train."
        : "Muscle is built between sessions. Eat, drink, sleep. Pick a day above to train anyway."}</p>
      {next && <div className="rest-day__next"><small>Next up</small><b>{next.day!.name}</b><span>{when}</span></div>}
      <div className="rest-day__links">
        <Link className="z-btn" to="/planner"><TbCalendarStats size={16} /> Planner</Link>
        <Link className="z-btn" to="/history"><TbHistory size={16} /> Past workouts</Link>
      </div>
    </section>
  );
}

const TIPS = [
  { title: "Log a set", body: "The weight and reps are already worked out from your last session. Change them if you need to, then press Log set. Rest starts by itself." },
  { title: "Machine taken?", body: "Open the ⋯ menu to swap the exercise, do another one first, link a superset or skip. It only changes today, never your plan." },
  { title: "Fix a mistake", body: "Tap any finished set to correct it or delete it." },
];

export function TrainPage() {
  const current = useCurrentDayId();
  const [picked, setPicked] = useState<number | null>(null);
  // A day you tapped wins; otherwise whatever is already under way, or scheduled.
  const dayId = picked ?? current;
  const w = useWorkout(dayId === undefined ? undefined : dayId || null);
  const schedule = useWeekSchedule();
  const scheduled = schedule.find((s) => s.weekday === new Date().getDay())?.dayId ?? REST;
  const focusOn = Number(useSetting("gymFocusMode")) === 1;
  const keepAwake = Number(useSetting("keepAwake")) === 1;
  useWakeLock(keepAwake && !!w && w.sets.length > 0 && !w.finished);

  if (dayId === undefined || w === undefined) return <PageTransition><div className="th th--loading" /></PageTransition>;
  return (
    <>
      <PageTransition>
        <DayStrip value={dayId ?? REST} scheduled={scheduled} onPick={setPicked} />
        {w ? <Session key={w.day.id} w={w} focusOn={focusOn} /> : <RestDay dayPicked={picked === REST} />}
      </PageTransition>
      {!focusOn && <RestDock w={w} />}
    </>
  );
}

function Session({ w, focusOn }: { w: LoadedWorkout; focusOn: boolean }) {
  const actions = useWorkoutActions(w) as WorkoutActions & object;
  const { message } = App.useApp();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const library = useExerciseLibrary();
  const date = w.session?.date ?? todayKey();
  const ready = useReadiness(date);
  const askReadiness = Number(useSetting("readinessAsk")) === 1;

  const [open, setOpen] = useState<number | null>(null);   // the exercise you jumped to
  // The superset partner you tapped. Good for one set, then the round decides again.
  const [partner, setPartner] = useState<{ id: number; at: number } | null>(null);
  const [peek, setPeek] = useState<number | null>(null);   // a finished one, unfolded
  const [details, setDetails] = useState<Slot | null>(null);
  const [swapping, setSwapping] = useState<Slot | null>(null);
  const [editing, setEditing] = useState<WorkoutSetDto | null>(null);
  const [linkAnchor, setLinkAnchor] = useState<DayExerciseDto | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const order = useMemo(() => new Map(w.items.map((i, n) => [itemKey(i), n + 1])), [w.items]);
  const byKey = (key: number | null | undefined) => w.items.find((i) => itemKey(i) === key);
  const jumped = byKey(open);
  const now = jumped && !isDone(slotsOf(w, jumped)) ? jumped : byKey(w.next?.key);
  const rest = w.items.filter((i) => i !== now);
  const upcoming = rest.filter((i) => !isDone(slotsOf(w, i)));
  const finished = rest.filter((i) => isDone(slotsOf(w, i)));
  const load = muscleLoad(w.day.muscles, [...w.slots.values()].map((s) => s.plan), library, w.sets);
  const names = useMemo(() => new Map(library.map((e) => [e.id ?? -1, e.name])), [library]);

  const nowSlots = now ? slotsOf(w, now) : [];
  // In a superset the partner that's due is up, unless you tapped the other one.
  const due = nowSlots.reduce<Slot | undefined>((b, s) => (s.done.length < s.plan.sets && (!b || s.done.length < b.done.length) ? s : b), undefined);
  const chosen = partner?.at === w.sets.length ? nowSlots.find((s) => s.plan.id === partner.id) : undefined;
  const slot = chosen ?? due ?? nowSlots[0];

  async function unlink(item: Item) {
    if (item.type !== "group" || !item.exs[0].id || !item.exs[1].id) return;
    await toggleSupersetLink(item.exs[0].id, item.exs[1].id);
    message.info("Superset unlinked");
  }

  function menuFor(item: Item, isNow: boolean) {
    const key = itemKey(item);
    const slots = slotsOf(w, item);
    const s = isNow && slot ? slot : slots[0];
    const inPlan = (s.plan.id ?? 0) > 0;
    const swapped = w.session?.swaps?.[s.plan.id!] !== undefined;
    const left = s.plan.sets - s.done.length;
    return (
      <Menu label={`${slots.map((x) => x.ex.name).join(" and ")}: options`} entries={[
        ...(isNow ? [] : [{ key: "next", label: "Do this next", icon: <TbPlayerTrackNext />, run: () => void actions.doNext(key).then(() => setOpen(null)) }]),
        { key: "swap", label: "Swap exercise", icon: <TbArrowsExchange />, run: () => setSwapping(s) },
        ...(swapped ? [{ key: "unswap", label: "Back to the planned one", icon: <TbArrowBackUp />, run: () => void actions.unswap(s) }] : []),
        ...(left > 1 ? [{ key: "less", label: "One set fewer", icon: <TbMinus />, run: () => void actions.setCount(s, s.plan.sets - 1) }] : []),
        ...(inPlan ? [{ key: "link", label: item.type === "group" ? "Add to superset" : "Superset with…", icon: <TbLink />, run: () => setLinkAnchor(flattenItems([item]).slice(-1)[0]) }] : []),
        ...(item.type === "group" ? [{ key: "unlink", label: "Unlink superset", icon: <TbUnlink />, run: () => void unlink(item) }] : []),
        ...(left > 0 ? [{ key: "all", label: `Log all ${left} remaining`, icon: <TbChecks />, run: () => void actions.completeSlot(s) }] : []),
        { key: "skip", label: "Skip today", icon: <TbPlayerSkipForward />, run: () => { setOpen(null); void actions.skip(key); }, danger: true },
      ]} />
    );
  }

  const [confirmAll, setConfirmAll] = useState(false);
  const headMenu = (
    <Popconfirm title="Log every remaining set?" description="They go in at the suggested weights and reps." okText="Log them all" cancelText="Cancel"
      open={confirmAll} onOpenChange={(v) => { if (!v) setConfirmAll(false); }} onConfirm={() => void actions.completeAll()} placement="bottomRight">
      <span>
        <Menu label="Workout options" entries={[
          ...(w.finished ? [] : [{ key: "all", label: "Log every remaining set", icon: <TbChecks />, run: () => setConfirmAll(true) }]),
          { key: "history", label: "Past workouts", icon: <TbHistory />, run: () => navigate("/history") },
          { key: "plan", label: "Edit the plan", icon: <TbCalendarStats />, run: () => navigate("/planner") },
          { key: "quotes", label: "Motivation", icon: <TbQuote />, run: () => navigate("/quotes") },
        ]} />
      </span>
    </Popconfirm>
  );

  const started = w.sets.length > 0;
  const setsLeft = w.totalSets - w.doneSets;

  return (
    <div className="tp">
      <div className="tp-col">
      <Head w={w} date={date} menu={headMenu} onFocus={() => void setSetting("gymFocusMode", 1)} />

      {w.finished && <SessionSummary w={w} minutes={minutesIn(w)} setsLeft={setsLeft} actions={actions} onEdit={setEditing} />}
      {!w.finished && !started && askReadiness && !ready && <ReadinessStrip date={date} />}
      <CoachTips settingKey="coachLogger" steps={TIPS} hidden={!now || w.finished} />

      {!w.finished && now && slot && (
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={itemKey(now)} className="ck-wrap"
            initial={reduced ? false : { opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0, x: -40 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}>
            <Cockpit slot={slot} group={now.type === "group" ? nowSlots : undefined} actions={actions}
              order={order.get(itemKey(now))!} total={w.items.length} menu={menuFor(now, true)}
              onDetails={setDetails} onEdit={setEditing} onPartner={(s) => setPartner({ id: s.plan.id!, at: w.sets.length })} />
          </motion.div>
        </AnimatePresence>
      )}

      {w.items.length === 0 && w.skipped.length === 0 && (
        <div className="z-empty">
          <div className="z-empty__title">{w.day.name} is empty</div>
          <div className="z-empty__hint">Add the exercises you do on this day and they'll be waiting here every time.</div>
        </div>
      )}

      </div>
      <div className="tp-col">
      {!w.finished && upcoming.length > 0 && (
        <section aria-label="Up next">
          <div className="z-list-title"><span>Up next</span></div>
          <div className="xr-list">
            {upcoming.map((i) => (
              <PlanRow key={itemKey(i)} w={w} item={i} order={order.get(itemKey(i))!} menu={menuFor(i, false)}
                onOpen={() => { setOpen(itemKey(i)); document.querySelector("main")?.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); }} />
            ))}
          </div>
        </section>
      )}

      {(w.finished ? w.items : finished).length > 0 && (
        <section aria-label="Done">
          <div className="z-list-title"><span>{w.finished ? "What you did" : "Done"}</span></div>
          <div className="xr-list">
            {(w.finished ? w.items.filter((i) => slotsOf(w, i).some((s) => s.done.length > 0)) : finished).map((i) => {
              const key = itemKey(i);
              return (
                <PlanRow key={key} w={w} item={i} order={order.get(key)!} done open={peek === key} onOpen={() => setPeek(peek === key ? null : key)}>
                  {peek === key && slotsOf(w, i).map((s) => (
                    <div key={s.plan.id} className="xr-lane">
                      {i.type === "group" && <span className="xr-lane__name">{s.ex.name}</span>}
                      <SetLane slot={s} current={null} onEdit={setEditing} onPick={() => {}}
                        onAdd={() => { setOpen(key); setPeek(null); void actions.setCount(s, Math.max(s.plan.sets, s.done.length) + 1); }} />
                      <button type="button" className="xr-more" onClick={() => setDetails(s)}>History and records <TbChevronRight size={14} /></button>
                    </div>
                  ))}
                </PlanRow>
              );
            })}
          </div>
        </section>
      )}

      {w.skipped.length > 0 && !w.finished && (
        <section aria-label="Skipped today">
          <div className="z-list-title"><span>Skipped today</span></div>
          <div className="xr-list">
            {w.skipped.map((i) => (
              <div key={itemKey(i)} className="xr is-skipped">
                <span className="xr-main"><span className="xr-text"><span className="xr-name">{flattenItems([i]).map((e) => names.get(e.exerciseId) ?? "").join(" + ")}</span></span></span>
                <button type="button" className="z-btn" onClick={() => void actions.restore(itemKey(i))}><TbArrowBackUp size={15} /> Bring back</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="tr-actions">
        <button type="button" className="z-btn" onClick={() => setAddOpen(true)}><TbPlus size={16} /> Add exercise</button>
        {started && !w.finished && (
          <Popconfirm title="Finish the workout?" description={`${setsLeft} ${setsLeft === 1 ? "set" : "sets"} not logged. You can reopen it after.`}
            okText="Finish" cancelText="Keep going" onConfirm={() => void actions.finish()}>
            <button type="button" className="z-btn"><TbFlagCheck size={16} /> Finish early</button>
          </Popconfirm>
        )}
        {!started && w.items.length > 1 && (
          <Link className="z-btn" to="/planner"><TbArrowsShuffle size={16} /> Edit plan</Link>
        )}
      </div>

      {w.items.length > 0 && <MuscleTargets load={load} picked={w.day.muscles.length > 0} />}
      </div>

      <SetSheet set={editing} ex={editing ? library.find((e) => e.id === editing.exerciseId) : undefined} onClose={() => setEditing(null)} />
      <ExerciseSheet exerciseId={details?.ex.id ?? null} weightKg={details ? suggestSet(details, details.done.length + 1).weightKg : undefined}
        cold={details?.cold} onClose={() => setDetails(null)} />
      <SwapSheet slot={swapping} w={w} onClose={() => setSwapping(null)}
        onPick={(ex) => { if (swapping) void actions.swap(swapping, ex.id!); setSwapping(null); message.success(`${ex.name} is in for today`); }} />
      <SupersetPicker anchor={linkAnchor} day={flattenItems(w.items).filter((e) => (e.id ?? 0) > 0)} names={names} onClose={() => setLinkAnchor(null)} />
      <AddExerciseSheet open={addOpen} onClose={() => setAddOpen(false)} dayId={w.day.id!} dayMuscles={load.hot}
        day={[...w.slots.values()].map((s) => s.plan)} onAddToday={(id, plan) => actions.addForToday(id, plan)} />
      {focusOn && !w.finished && slot && <FocusMode w={w} actions={actions} onClose={() => void setSetting("gymFocusMode", 0)} />}
    </div>
  );
}
