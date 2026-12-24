import { useState } from "react";
import dayjs from "dayjs";
import { Popconfirm } from "antd";
import { TbTimeline } from "react-icons/tb";
import { useSetting, setSetting } from "../../hooks/useSettings";
import { prettyDate, todayKey } from "../../lib/date.utils";
import { BLOCK_LENGTHS, blockInfo } from "../../lib/training/block";

// Weeks run Monday to Sunday like everything else in the app, so a block
// started on a Thursday already counts this week as its first.
const thisMonday = () => todayKey(dayjs().startOf("isoWeek").toDate());

/** A few weeks of building, then a planned light one. */
export function BlockCard() {
  const start = String(useSetting("blockStart"));
  const weeks = Number(useSetting("blockWeeks"));
  const block = blockInfo(start, weeks, todayKey());
  const [length, setLength] = useState(weeks);

  if (!block || block.phase === "done") {
    return (
      <section className="bk" aria-label="Training block">
        <div className="bk-head"><TbTimeline size={17} /><b>{block ? "Block finished. Go again?" : "Training block"}</b></div>
        <p>Push a little harder each week, then take one light week so it all sinks in. Train sets the targets for you.</p>
        <div className="z-pick" role="radiogroup" aria-label="Block length">
          {BLOCK_LENGTHS.map((n) => <button key={n} type="button" role="radio" aria-checked={length === n} onClick={() => setLength(n)}>{n} weeks</button>)}
        </div>
        <button type="button" className="z-btn z-btn--solid z-btn--block" onClick={async () => { await setSetting("blockWeeks", length); await setSetting("blockStart", thisMonday()); }}>
          Start a {length}-week block
        </button>
      </section>
    );
  }

  const ends = dayjs(start).add(block.weeks * 7 - 1, "day");
  return (
    <section className="bk" aria-label="Training block">
      <div className="bk-head"><TbTimeline size={17} /><b>Week {block.week} of {block.weeks}</b><span>Ends {prettyDate(todayKey(ends.toDate()))}</span></div>
      <div className="bk-weeks" aria-hidden>
        {Array.from({ length: block.weeks }, (_, i) => <i key={i} className={`${i + 1 < block.week ? "is-past" : i + 1 === block.week ? "is-now" : ""}${i + 1 === block.weeks ? " is-light" : ""}`} />)}
      </div>
      <p>{block.phase === "deload" ? "Light week: half the sets, 10% less weight, nothing hard. You come back stronger for it."
        : `Stop each set with about ${block.rir} ${block.rir === 1 ? "rep" : "reps"} left. The last week is the light one.`}</p>
      <Popconfirm title="End this block?" description="Your workouts stay. Targets go back to normal." okText="End block" cancelText="Keep it" onConfirm={() => void setSetting("blockStart", "")}>
        <button type="button" className="z-btn">End block</button>
      </Popconfirm>
    </section>
  );
}
