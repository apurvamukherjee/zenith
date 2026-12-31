import { useState, type CSSProperties } from "react";
import { App, Button, Modal } from "antd";
import {
  TbBarbell, TbCheck, TbDroplet, TbGasStation, TbInbox, TbMeat, TbMicrophone, TbMoon, TbSearch, TbWallet,
} from "react-icons/tb";
import type { IconType } from "react-icons";
import { useNavigate } from "react-router-dom";
import { addWater } from "../features/water/useWater";
import { useExpenseCategories, addExpense } from "../features/expenses/useExpenses";
import { expenseIconFor } from "../features/expenses/expenseIcons";
import { InboxCaptureModal } from "../features/tasks/InboxCaptureModal";
import { useBackClose } from "../hooks/useBackClose";
import { hapticLight } from "../lib/haptics";
import { todayKey } from "../lib/date.utils";
import { VoiceLogModal } from "./VoiceLogModal";
import { openSearch } from "./CommandPalette";
import { SmartInputNumber } from "./SmartInputNumber";
import { Sheet } from "./Sheet";

type Panel = "voice" | "expense" | "inbox";

const ACTIONS: { label: string; icon: IconType; c: string; to?: string; panel?: Panel }[] = [
  { label: "Set", icon: TbBarbell, c: "var(--accent)", to: "/workout" },
  { label: "Meal", icon: TbMeat, c: "var(--teal)", to: "/nutrition" },
  { label: "Sleep", icon: TbMoon, c: "var(--gold)", to: "/sleep" },
  { label: "Habit", icon: TbCheck, c: "var(--success)", to: "/habits" },
  { label: "Spend", icon: TbWallet, c: "var(--success)", panel: "expense" },
  { label: "Fuel", icon: TbGasStation, c: "var(--gold)", to: "/fuel" },
  { label: "Say it", icon: TbMicrophone, c: "var(--accent)", panel: "voice" },
  { label: "Note", icon: TbInbox, c: "var(--ink-soft)", panel: "inbox" },
];

/** The dock's bolt button opens this. Water logs right here; the rest is one tap away. */
export function QuickLog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const categories = useExpenseCategories();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [categoryId, setCategoryId] = useState<string>();
  const [amount, setAmount] = useState<number>();
  useBackClose(open, onClose);

  function pick(a: (typeof ACTIONS)[number]) {
    onClose();
    // Replaces the entry this sheet added, so Back skips it.
    if (a.to) { navigate(a.to, { replace: true }); return; }
    if (a.panel === "expense") { setCategoryId(categories[0]?.id); setAmount(undefined); }
    setPanel(a.panel ?? null);
  }

  async function water(ml: number) {
    await addWater(ml);
    hapticLight();
    message.success(`${ml} ml logged`);
    onClose();
  }

  async function logExpense() {
    if (!categoryId || !amount || amount <= 0) { message.warning("Pick a category and an amount"); return; }
    await addExpense({ date: todayKey(), categoryId, amount });
    hapticLight();
    message.success(`₹${amount} logged`);
    setPanel(null);
  }

  return (
    <>
      <Sheet open={open} onCancel={onClose} footer={null} title="Quick log">
        <div className="ql-water">
          <TbDroplet size={20} />
          {[250, 500, 750].map((ml) => <button key={ml} type="button" onClick={() => void water(ml)}>+{ml}<small>ml</small></button>)}
        </div>
        <div className="ql-grid">
          {ACTIONS.map((a) => (
            <button key={a.label} type="button" className="is-paint" onClick={() => pick(a)} style={{ "--c": a.c } as CSSProperties}><a.icon size={24} />{a.label}</button>
          ))}
        </div>
        <button type="button" className="ql-search" onClick={() => { onClose(); openSearch(); }}><TbSearch size={18} /> Search exercises, foods, pages</button>
      </Sheet>

      <VoiceLogModal open={panel === "voice"} onClose={() => setPanel(null)} />

      {/* Category and amount only. Notes and presets live on /expenses. */}
      <Modal open={panel === "expense"} onCancel={() => setPanel(null)} title="Log spending" onOk={logExpense} okText="Log">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0 10px" }}>
          {categories.map((c) => {
            const Icon = expenseIconFor(c.icon);
            const active = categoryId === c.id;
            return (
              <Button key={c.id} size="small" type={active ? "primary" : "default"} icon={<Icon />} onClick={() => setCategoryId(c.id)}
                style={active ? { background: c.color, borderColor: c.color } : undefined}>{c.name}</Button>
            );
          })}
        </div>
        <SmartInputNumber value={amount} onChange={(v) => setAmount(v == null ? undefined : Number(v))} min={0}
          prefix="₹" placeholder="Amount" style={{ width: "100%" }} />
      </Modal>

      <InboxCaptureModal open={panel === "inbox"} onClose={() => setPanel(null)} />
    </>
  );
}
