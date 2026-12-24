import { useEffect, useState } from "react";
import { App, Dropdown } from "antd";
import { Reorder, useDragControls } from "framer-motion";
import {
  TbArrowDown, TbArrowUp, TbChevronDown, TbCopy, TbDots, TbEdit, TbGripVertical, TbLink, TbLinkOff, TbPlus, TbTrash,
} from "react-icons/tb";
import type { DayExerciseDto, WorkoutDayDto } from "../../db/types";
import { BodyMap, MuscleGlyph, heatOf } from "../../components/BodyMap";
import { Sheet } from "../../components/Sheet";
import { Stepper } from "../../components/ui/Stepper";
import { MUSCLE_LABELS } from "../../config/exerciseLibrary";
import { useBackClose } from "../../hooks/useBackClose";
import { fmtLoadKg } from "../../lib/workout.utils";
import { repUnit } from "../../lib/training/exercise";
import { muscleLoad } from "./muscleLoad";
import { AddExerciseSheet } from "./AddExerciseSheet";
import { DayEditor } from "./DayEditor";
import { MoveTag } from "./Cockpit";
import { usePlanSlots } from "./session";
import type { Slot } from "./todayWorkout";
import {
  cloneDay, deleteWorkoutDay, removeDayExercise, reorderDay, restoreDayExercise, toggleSupersetLink, updateDayExercise, updateWorkoutDay,
  useDayExercises, useExerciseLibrary, useWeekSchedule,
} from "./useGym";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Row({ de, slot, linked, inGroup, onEdit, menu }: {
  de: DayExerciseDto; slot?: Slot; linked: boolean; inGroup: boolean; onEdit: () => void; menu: React.ReactNode;
}) {
  const controls = useDragControls();
  if (!slot) return null;
  const reps = de.repLow === de.repHigh ? de.repLow : `${de.repLow} to ${de.repHigh}`;
  return (
    <Reorder.Item value={de.id!} as="li" className={`dx-row${inGroup ? " is-ss" : ""}${linked ? " is-linked" : ""}`} dragListener={false} dragControls={controls}>
      <span className="dx-grip" aria-hidden onPointerDown={(e) => { e.preventDefault(); controls.start(e); }}><TbGripVertical size={18} /></span>
      <button type="button" className="dx-main" onClick={onEdit} aria-label={`Edit ${slot.ex.name}`}>
        <MuscleGlyph muscle={slot.ex.primaryMuscle} size={28} />
        <span className="xr-text">
          <span className="xr-name">{slot.ex.name}</span>
          <span className="xr-meta">{de.sets} × {reps}{repUnit(slot.ex) === "sec" ? " s" : ""} · {de.restSec} s rest</span>
        </span>
        <span className="dx-next">
          {slot.target.weightKg > 0 || slot.bodyweight ? <b>{fmtLoadKg(slot.target.weightKg, slot.bodyweight)}</b> : <small>no weight yet</small>}
          {slot.target.move === "up" && <MoveTag slot={slot} />}
        </span>
      </button>
      {menu}
    </Reorder.Item>
  );
}

function ExerciseEditor({ de, slot, onClose }: { de: DayExerciseDto; slot: Slot; onClose: () => void }) {
  const [d, setD] = useState(de);
  const sec = repUnit(slot.ex) === "sec";
  const patch = (p: Partial<DayExerciseDto>) => setD((x) => ({ ...x, ...p }));
  return (
    <div className="ss">
      <div className="ss-pair">
        <label className="dx-field"><span>Sets</span><Stepper label="Sets" value={d.sets} step={1} min={1} max={20} onChange={(sets) => patch({ sets: Math.round(sets) })} /></label>
        <label className="dx-field"><span>Rest, seconds</span><Stepper label="Rest" value={d.restSec} step={15} min={0} max={900} onChange={(restSec) => patch({ restSec: Math.round(restSec) })} /></label>
        <label className="dx-field"><span>{sec ? "Seconds, from" : "Reps, from"}</span><Stepper label="Lowest reps" value={d.repLow} step={sec ? 5 : 1} min={1}
          onChange={(v) => patch({ repLow: Math.round(v), repHigh: Math.max(d.repHigh, Math.round(v)) })} /></label>
        <label className="dx-field"><span>up to</span><Stepper label="Highest reps" value={d.repHigh} step={sec ? 5 : 1} min={1}
          onChange={(v) => patch({ repHigh: Math.round(v), repLow: Math.min(d.repLow, Math.round(v)) })} /></label>
      </div>
      {slot.target.move === "start" && !slot.bodyweight && (
        <label className="dx-field"><span>Starting weight</span><Stepper label="Starting weight" value={d.weightKg} step={slot.step} min={0} unit="kg" onChange={(weightKg) => patch({ weightKg })} /></label>
      )}
      <p className="sp-hint">{slot.target.move === "start" ? "Fill the rep range and Train adds weight for you."
        : slot.target.why}</p>
      <button type="button" className="z-go" onClick={() => { void updateDayExercise(de.id!, d); onClose(); }}>Save</button>
    </div>
  );
}

/** One day of the plan. Folded to a line until you open it. */
export function DayCard({ day, open, onToggle }: { day: WorkoutDayDto; open: boolean; onToggle: () => void }) {
  const { message, modal } = App.useApp();
  const dayId = day.id!;
  const exercises = useDayExercises(dayId);
  const library = useExerciseLibrary();
  const schedule = useWeekSchedule();
  const slots = usePlanSlots(dayId);
  const [addOpen, setAddOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<"edit" | "copy" | null>(null);
  useBackClose(editId !== null, () => setEditId(null));

  // Local copy of the order so a drag is smooth; the database gets it on drop.
  const [order, setOrder] = useState<number[]>([]);
  const stored = exercises.map((e) => e.id!).join();
  useEffect(() => { setOrder(stored ? stored.split(",").map(Number) : []); }, [stored]);
  const rows = order.map((id) => exercises.find((e) => e.id === id)).filter((e) => e !== undefined);

  const { hot, warm } = muscleLoad(day.muscles, exercises, library);
  const totalSets = exercises.reduce((s, e) => s + e.sets, 0);
  const on = schedule.filter((s) => s.dayId === dayId).map((s) => WEEKDAY_NAMES[s.weekday]);
  const editing = exercises.find((e) => e.id === editId);

  function commit(ids: number[]) { setOrder(ids); void reorderDay(ids); }
  function move(i: number, by: 1 | -1) {
    const next = [...order];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    commit(next);
  }
  async function remove(de: DayExerciseDto, name: string) {
    await removeDayExercise(de.id!);
    const key = `undo-ex-${de.id}`;
    message.open({
      type: "info", duration: 6, key,
      content: <span>{name} removed <button type="button" className="st-undo" onClick={() => { void restoreDayExercise(de); message.destroy(key); }}>Undo</button></span>,
    });
  }

  return (
    <section className={`dx${open ? " is-open" : ""}`} aria-label={day.name}>
      <header className="dx-head">
        <button type="button" className="dx-toggle" aria-expanded={open} onClick={onToggle}>
          <span className="dx-map" aria-hidden><BodyMap heat={heatOf(hot, warm)} /></span>
          <span className="xr-text">
            <span className="dx-name">{day.name}</span>
            <span className="xr-meta">{exercises.length} exercises · {totalSets} sets{on.length ? ` · ${on.join(", ")}` : " · not scheduled"}</span>
          </span>
          <TbChevronDown size={18} className="hx-chev" />
        </button>
      </header>
      {open && (
        <div className="dx-body">
          {hot.length > 0 && <div className="bm-chips">{hot.map((m) => <span key={m} className={`bm-chip${day.muscles.includes(m) ? " is-on" : " is-assist"}`}>{MUSCLE_LABELS[m]}</span>)}</div>}
          {exercises.length === 0 && <p className="sp-empty">No exercises yet. Add the first one below.</p>}
          {/* onReorder fires on every crossing; the write waits for the drop. */}
          <Reorder.Group axis="y" as="ul" values={order} onReorder={setOrder} className="dx-list" onPointerUp={() => { if (order.join() !== stored) void reorderDay(order); }}>
            {rows.map((de, i) => {
              const next = rows[i + 1];
              const linked = !!next && de.supersetGroupId != null && de.supersetGroupId === next.supersetGroupId;
              const name = slots?.get(de.id!)?.ex.name ?? "Exercise";
              return (
                <Row key={de.id} de={de} slot={slots?.get(de.id!)} linked={linked} inGroup={de.supersetGroupId != null} onEdit={() => setEditId(de.id!)}
                  menu={
                    <Dropdown trigger={["click"]} placement="bottomRight" menu={{
                      items: [
                        { key: "edit", label: "Sets, reps, rest", icon: <TbEdit /> },
                        ...(next ? [{ key: "link", label: linked ? "Unlink superset" : "Superset with the next one", icon: linked ? <TbLinkOff /> : <TbLink /> }] : []),
                        ...(i > 0 ? [{ key: "up", label: "Move up", icon: <TbArrowUp /> }] : []),
                        ...(next ? [{ key: "down", label: "Move down", icon: <TbArrowDown /> }] : []),
                        { key: "del", label: "Remove", icon: <TbTrash />, danger: true },
                      ],
                      onClick: ({ key }) => {
                        if (key === "edit") setEditId(de.id!);
                        else if (key === "link" && next) void toggleSupersetLink(de.id!, next.id!);
                        else if (key === "up") move(i, -1);
                        else if (key === "down") move(i, 1);
                        else if (key === "del") void remove(de, name);
                      },
                    }}>
                      <button type="button" className="z-iconbtn" aria-label={`${name}: options`}><TbDots size={19} /></button>
                    </Dropdown>
                  } />
              );
            })}
          </Reorder.Group>
          <div className="dx-actions">
            <button type="button" className="z-btn" onClick={() => setAddOpen(true)}><TbPlus size={16} /> Add exercise</button>
            <button type="button" className="z-iconbtn" aria-label={`Rename ${day.name} or pick muscles`} onClick={() => setDialog("edit")}><TbEdit size={19} /></button>
            <button type="button" className="z-iconbtn" aria-label={`Copy ${day.name}`} onClick={() => setDialog("copy")}><TbCopy size={19} /></button>
            <button type="button" className="z-iconbtn is-danger" aria-label={`Delete ${day.name}`}
              onClick={() => modal.confirm({
                title: `Delete ${day.name}?`, content: "It leaves your week and its exercises go with it. Workouts you've logged stay.",
                okText: "Delete day", cancelText: "Keep it", okButtonProps: { danger: true }, onOk: () => deleteWorkoutDay(dayId),
              })}><TbTrash size={19} /></button>
          </div>
        </div>
      )}
      {dialog === "edit" && <DayEditor title="Edit day" okText="Save" initial={day} onClose={() => setDialog(null)} onSave={(name, muscles) => updateWorkoutDay(dayId, { name, muscles })} />}
      {dialog === "copy" && <DayEditor title={`Copy ${day.name}`} okText="Make a copy" nameOnly initial={{ ...day, name: `${day.name} 2` }} onClose={() => setDialog(null)} onSave={(name) => cloneDay(dayId, name)} />}
      <AddExerciseSheet open={addOpen} onClose={() => setAddOpen(false)} dayId={dayId} dayMuscles={hot} day={exercises} />
      <Sheet open={!!editing} onCancel={() => setEditId(null)} footer={null} destroyOnHidden title={<div className="ss-title">{editing && slots?.get(editing.id!)?.ex.name}</div>}>
        {editing && slots?.get(editing.id!) && <ExerciseEditor key={editing.id} de={editing} slot={slots.get(editing.id!)!} onClose={() => setEditId(null)} />}
      </Sheet>
    </section>
  );
}
