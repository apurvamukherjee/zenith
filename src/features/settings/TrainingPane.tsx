import { TbActivityHeartbeat, TbBarbell, TbBell, TbDeviceMobile, TbDisc, TbStairsUp } from "react-icons/tb";
import { ListGroup, ListRow } from "../../components/ui/List";
import { useSetting, setSetting } from "../../hooks/useSettings";
import { ToggleRow } from "./ToggleRow";

const BARS = [20, 15, 10, 7.5];
const PLATES = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5];
const STEPS = [1, 2, 2.5, 5];

function Choices({ label, options, value, onPick }: { label: string; options: number[]; value: number; onPick: (v: number) => void }) {
  return (
    <div className="z-pick" role="radiogroup" aria-label={label}>
      {options.map((o) => <button key={o} type="button" role="radio" aria-checked={o === value} onClick={() => onPick(o)}>{o}</button>)}
    </div>
  );
}

/** What your gym has, and how Train behaves while you're in it. */
export function TrainingPane() {
  const bar = Number(useSetting("barKg"));
  const step = Number(useSetting("dumbbellStepKg"));
  const plates = new Set(String(useSetting("plates")).split(",").map(Number).filter((n) => n > 0));

  function toggle(kg: number) {
    const next = new Set(plates);
    if (!next.delete(kg)) next.add(kg);
    if (next.size > 0) void setSetting("plates", [...next].sort((a, b) => b - a).join(","));
  }

  return (
    <>
      <ListGroup title="Your gym" footer="Train uses these to work out plates, warm-ups and how much weight to add. A lift with a different bar, like an EZ curl, can have its own: tap the ⓘ on it.">
        <div data-row="bar">
          <ListRow icon={<TbBarbell size={16} />} color="var(--accent)" label="Bar weight" hint="In kg">
            <Choices label="Bar weight" options={BARS} value={bar} onPick={(v) => void setSetting("barKg", v)} />
          </ListRow>
        </div>
        <div data-row="plates">
          <ListRow icon={<TbDisc size={16} />} color="var(--info)" label="Plates" hint="Tap the ones your gym has">
            <div className="z-pick z-pick--wrap" role="group" aria-label="Plates your gym has">
              {PLATES.map((kg) => <button key={kg} type="button" aria-pressed={plates.has(kg)} onClick={() => toggle(kg)}>{kg}</button>)}
            </div>
          </ListRow>
        </div>
        <div data-row="dumbbell">
          <ListRow icon={<TbStairsUp size={16} />} color="var(--gold)" label="Dumbbell jumps" hint="The gap between pairs on the rack, in kg">
            <Choices label="Dumbbell jumps" options={STEPS} value={step} onPick={(v) => void setSetting("dumbbellStepKg", v)} />
          </ListRow>
        </div>
      </ListGroup>
      <ListGroup title="During a workout">
        <ToggleRow k="restSound" row="sound" icon={<TbBell size={16} />} color="var(--teal)" label="Rest timer sound" hint="Ticks the last 3 seconds, rings at zero" />
        <ToggleRow k="keepAwake" row="awake" icon={<TbDeviceMobile size={16} />} color="var(--success)" label="Keep screen on" hint="From your first set to your last" />
        <ToggleRow k="readinessAsk" row="readiness" icon={<TbActivityHeartbeat size={16} />} color="var(--accent)" label="Ask how I feel" hint="Two taps before the first set, so the weights fit the day" />
      </ListGroup>
    </>
  );
}
