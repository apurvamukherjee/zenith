import { useState } from "react";
import { Link } from "react-router-dom";
import { Select, App, Popconfirm } from "antd";
import { TbPlus, TbBarbell, TbSwitch3, TbRefresh, TbHistory } from "react-icons/tb";
import { PageTransition } from "../../components/PageTransition";
import { SectionTitle } from "../../components/SectionTitle";
import { EmptyState } from "../../components/EmptyState";
import { CoachTips } from "../../components/CoachMark";
import { Hero } from "../../components/ui/Hero";
import { addWorkoutDay, setWeekday, useWeekSchedule, useWorkoutDays } from "./useGym";
import { useActivePlan, planExerciseCount, resetBuiltInPlan } from "./usePlans";
import { useCurrentDayId } from "./session";
import { PlanSwitcherSheet } from "./PlanSwitcherSheet";
import { WeeklyVolumeCard } from "./WeeklyVolumeCard";
import { BlockCard } from "./BlockCard";
import { DayCard } from "./DayCard";
import { DayEditor } from "./DayEditor";
import "./train.css";

// Monday first, like the training week everywhere else. Values are JS weekdays.
const WEEK: [number, string][] = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];

// ---- Plan hero card: active plan identity + entry point to the switcher ----
function PlanHeroCard({ onOpenSwitcher }: { onOpenSwitcher: () => void }) {
  const { message } = App.useApp();
  const plan = useActivePlan();
  const days = useWorkoutDays();

  return (
    <Hero eyebrow="Active plan" className="pl-hero" style={{ marginBottom: 16 }}
      right={plan?.isBuiltIn === 1 ? <span className="z-pill">Built-in</span> : undefined}>
      <div className="pl-hero__row">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="z-hero__title">{plan?.name ?? "—"}</div>
          <div className="z-hero__sub">{days.length} day{days.length === 1 ? "" : "s"} · {plan ? planExerciseCount(plan) : 0} exercises</div>
        </div>
        <span className="z-ico z-ico--lg"><TbBarbell size={24} /></span>
      </div>
      <div className="pl-hero__actions">
        <button type="button" className="z-btn z-btn--solid" onClick={onOpenSwitcher}><TbSwitch3 size={16} /> Switch plan</button>
        {plan?.isBuiltIn === 1 && (
          <Popconfirm title="Reset to the default plan?" description="Your edits to this built-in plan are replaced." okText="Reset" okButtonProps={{ danger: true }}
            onConfirm={async () => { await resetBuiltInPlan(plan.id!); message.success(`"${plan.name}" reset to default`); }}>
            <button type="button" className="z-btn"><TbRefresh size={16} /> Reset to default</button>
          </Popconfirm>
        )}
      </div>
    </Hero>
  );
}
const TIPS = [
  { title: "Plan your week", body: "Pick a day for each weekday. The same day can come up twice." },
  { title: "Order and supersets", body: "Open a day, drag the handle to reorder, and use the ⋯ menu to pair an exercise with the next one." },
];

export function WorkoutPlanner() {
  const days = useWorkoutDays();
  const schedule = useWeekSchedule();
  const current = useCurrentDayId();
  const today = new Date().getDay();
  const [addOpen, setAddOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [open, setOpen] = useState<number | null | undefined>(undefined); // undefined = today's day, until you choose
  const openId = open === undefined ? current : open;

  return (
    <PageTransition>
      <SectionTitle eyebrow="Planner" title="Your week" right={
        <Link to="/history" className="z-btn"><TbHistory size={16} /> Past workouts</Link>
      } />

      <PlanHeroCard onOpenSwitcher={() => setSwitcherOpen(true)} />
      <PlanSwitcherSheet open={switcherOpen} onClose={() => setSwitcherOpen(false)} />
      <CoachTips settingKey="coachPlanner" steps={TIPS} />

      {days.length > 0 && (
        <div className="wk" role="group" aria-label="Weekly schedule">
          {WEEK.map(([wd, name]) => {
            const dayId = schedule.find((s) => s.weekday === wd)?.dayId ?? 0;
            const day = days.find((d) => d.id === dayId);
            return (
              <div key={wd} className={`wk-day${day ? " is-on" : ""}${wd === today ? " is-today" : ""}`}>
                <span>{name}</span>
                <Select variant="borderless" aria-label={`${name}: workout day`} value={day ? dayId : 0} onChange={(v) => void setWeekday(wd, v)}
                  options={[{ label: "Rest", value: 0 }, ...days.map((d) => ({ label: d.name, value: d.id! }))]} popupMatchSelectWidth={false} />
              </div>
            );
          })}
        </div>
      )}

      <div className="z-list-title"><span>Workout days</span>
        <button type="button" className="z-btn" onClick={() => setAddOpen(true)}><TbPlus size={15} /> New day</button>
      </div>
      {days.length === 0 ? (
        <EmptyState icon={<TbBarbell size={40} />} title="No workout days yet" hint="Make one for each kind of session you do, like Push or Legs." actionLabel="Make the first day" onAction={() => setAddOpen(true)} />
      ) : (
        <div className="dx-stack">
          {days.map((d) => <DayCard key={d.id} day={d} open={openId === d.id} onToggle={() => setOpen(openId === d.id ? null : d.id!)} />)}
        </div>
      )}

      <BlockCard />
      <WeeklyVolumeCard />

      {addOpen && (
        <DayEditor title="New workout day" okText="Create" initial={{ name: "", muscles: [] }} onClose={() => setAddOpen(false)}
          onSave={async (name, muscles) => setOpen(await addWorkoutDay(name, muscles))} />
      )}
    </PageTransition>
  );
}
