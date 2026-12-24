import { Select } from "antd";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];

// Two plain <Select> dropdowns instead of antd's TimePicker. TimePicker's
// scrollable column panel has a known bug on touch devices: with a controlled
// `value` + `needConfirm={false}`, mid-scroll onChange events race the
// re-render and the picker snaps back to the last committed hour (looks
// "stuck"). Two Selects sidestep the whole scroll-panel mechanism — tap to
// choose, no keyboard, no scrolling, no race condition.
export function TimeSelect({ value, onChange, label, size = "middle" }: {
  value: string; // "HH:mm"
  onChange: (next: string) => void;
  label: string; // what the time is for, read out by screen readers
  size?: "small" | "middle" | "large";
}) {
  const [h, m] = value.split(":");

  return (
    <div role="group" aria-label={label} style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <Select
        aria-label={`${label}, hour`} size={size} value={h} popupMatchSelectWidth={false}
        onChange={(nh) => onChange(`${nh}:${m}`)}
        options={HOURS.map((x) => ({ label: x, value: x }))}
        style={{ flex: `0 1 ${size === "small" ? 62 : 76}px`, minWidth: 0 }}
      />
      <span style={{ fontWeight: 700, color: "var(--ink-soft)" }}>:</span>
      <Select
        aria-label={`${label}, minutes`} size={size} value={m} popupMatchSelectWidth={false}
        onChange={(nm) => onChange(`${h}:${nm}`)}
        options={MINUTES.map((x) => ({ label: x, value: x }))}
        style={{ flex: `0 1 ${size === "small" ? 62 : 76}px`, minWidth: 0 }}
      />
    </div>
  );
}
