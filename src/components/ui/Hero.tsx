import type { CSSProperties, ReactNode } from "react";

interface Props {
  /** "surface": the panel's own paper. "ember": solid hero red with white lettering. */
  tone?: "surface" | "ember";
  /** Tint for the paper and its speed lines, e.g. `var(--info)` on Water. */
  color?: string;
  eyebrow?: ReactNode;
  right?: ReactNode;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function Hero({ tone = "surface", color, eyebrow, right, className, style, children }: Props) {
  const vars = { ...(color ? { "--hc": color } : {}), ...style } as CSSProperties;
  return (
    <section className={`z-hero${tone === "ember" ? " z-hero--ember" : ""}${className ? ` ${className}` : ""}`} style={vars}>
      {(eyebrow || right) && (
        <div className="z-hero__head">
          {eyebrow ? <span className="gothic-eyebrow">{eyebrow}</span> : <span />}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}
