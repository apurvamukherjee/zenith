// Five shift lights running left to right. The delay before it shows keeps a
// fast load from flashing a loader at you.
export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="z-loading" role="status" aria-label={label}>
      {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />)}
    </div>
  );
}
