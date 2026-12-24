import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { TbMinus, TbPlus } from "react-icons/tb";
import type { InputNumberProps } from "antd";
import { SmartInputNumber } from "../SmartInputNumber";
import { hapticLight } from "../../lib/haptics";

const HOLD_MS = 380;
const REPEAT_MS = 85;

// Tap steps once, hold keeps going. The tap is a plain click so a finger that
// lands here to scroll changes nothing, and Enter/Space work for free.
function StepButton({ dir, label, onStep }: { dir: 1 | -1; label: string; onStep: () => void }) {
  const step = useRef(onStep);
  useEffect(() => { step.current = onStep; });
  const timer = useRef<number | null>(null);
  const repeated = useRef(false);

  const stop = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; } };
  useEffect(() => stop, []);

  function hold() {
    repeated.current = false;
    const again = () => {
      repeated.current = true;
      step.current();
      timer.current = window.setTimeout(again, REPEAT_MS);
    };
    timer.current = window.setTimeout(again, HOLD_MS);
  }

  return (
    <button type="button" className="z-step__btn" aria-label={label}
      onPointerDown={hold} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={() => { if (repeated.current) { repeated.current = false; return; } hapticLight(); onStep(); }}>
      {dir === 1 ? <TbPlus size={20} /> : <TbMinus size={20} />}
    </button>
  );
}

const round = (n: number) => Math.round(n * 100) / 100;

/** A number you can nudge, hold or type. The big-number control of the Train screen. */
export function Stepper({ label, value, onChange, step, min = 0, max = 999, unit, inputRef, big }: {
  label: string; value: number; onChange: (v: number) => void; step: number; min?: number; max?: number;
  unit?: ReactNode; inputRef?: Ref<HTMLDivElement>; big?: boolean;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, round(v)));
  const typed: InputNumberProps["onChange"] = (v) => { if (typeof v === "number" && isFinite(v)) onChange(clamp(v)); };
  return (
    <div className={`z-step${big ? " z-step--big" : ""}`} ref={inputRef} role="group" aria-label={label}>
      <StepButton dir={-1} label={`${label}: ${step} less`} onStep={() => onChange(clamp(value - step))} />
      <div className="z-step__mid">
        <SmartInputNumber aria-label={label} value={value} min={min} max={max} controls={false} variant="borderless"
          onChange={typed} onFocus={(e) => e.target.select()} onPressEnter={(e) => e.currentTarget.blur()} />
        {unit && <span className="z-step__unit">{unit}</span>}
      </div>
      <StepButton dir={1} label={`${label}: ${step} more`} onStep={() => onChange(clamp(value + step))} />
    </div>
  );
}
