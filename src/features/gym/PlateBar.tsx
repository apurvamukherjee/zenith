import type { BarLoad } from "../../lib/training/loading";

// Standard competition colours, so the picture matches the plates in your hand.
const TONE: Record<string, string> = { "25": "red", "20": "blue", "15": "yellow", "10": "green", "5": "white", "2.5": "ink", "1.25": "steel" };

export const sayPlates = (load: BarLoad) =>
  load.perSide.length ? load.perSide.map((p) => (p.count > 1 ? `${p.count}×${p.kg}` : p.kg)).join(" + ") : "empty bar";

/** One side of the bar, loaded. */
export function PlateBar({ load }: { load: BarLoad }) {
  const plates = load.perSide.flatMap((p) => Array.from({ length: p.count }, () => p.kg));
  return (
    <span className="pb" aria-hidden>
      <i className="pb-shaft" /><i className="pb-collar" />
      {plates.map((kg, i) => <i key={i} className="pb-plate" data-tone={TONE[kg] ?? "steel"} style={{ height: `${36 + Math.min(kg, 25) * 2.4}%`, width: kg >= 10 ? 7 : 5 }} />)}
      <i className="pb-sleeve" />
    </span>
  );
}
