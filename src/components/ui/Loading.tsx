import { RUNNER_SVG } from "../../lib/character/runner";

const ART = { __html: RUNNER_SVG };

// A small you, running, until the page is here. The delay before it shows
// keeps a fast load from flashing a loader at you.
export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="z-loading" role="status">
      <div dangerouslySetInnerHTML={ART} />
      <span>{label}<i /><i /><i /></span>
    </div>
  );
}
