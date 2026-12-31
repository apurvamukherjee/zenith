import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { metaFor } from "../lib/routes";
import { Stamp } from "./ui/Manga";

// The page title on every feature page: the page's red seal, a caption, and
// the name in the poster face.
export function SectionTitle({ eyebrow, title, right }: {
  eyebrow?: string; title: string; right?: ReactNode;
}) {
  const { kanji } = metaFor(useLocation().pathname);
  return (
    <div className="z-section-title">
      <div className="z-section-title__name">
        {kanji && <Stamp>{kanji}</Stamp>}
        <div style={{ minWidth: 0 }}>
          {eyebrow && <span className="z-section-title__eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
        </div>
      </div>
      {right && <div className="z-section-title__right">{right}</div>}
    </div>
  );
}
