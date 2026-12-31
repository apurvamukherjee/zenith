import { memo, useMemo } from "react";
import { drawCharacter, type DrawOptions } from "../../lib/character/draw";
import { drawScene, type SceneId } from "../../lib/character/scenes";
import type { Look } from "../../lib/character/look";
import "./character.css";

interface Props extends DrawOptions { look: Look; className?: string; /** Holds still: thumbnails, and anywhere more than one is on screen. */ still?: boolean; label?: string }

// The drawing is one SVG string made only from catalogue ids (see parseLook),
// so nothing a person typed or imported ever reaches the markup.
export const Character = memo(function Character({ look, className = "", still, label, pose, mood, build, crop, aura, align }: Props) {
  const html = useMemo(() => ({ __html: drawCharacter(look, { pose, mood, build, crop, aura, align }) }), [look, pose, mood, build, crop, aura, align]);
  return <div className={`chr${still ? " chr--still" : ""} ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} dangerouslySetInnerHTML={html} />;
});

export const Scene = memo(function Scene({ id, hour, className = "" }: { id: SceneId; hour: number; className?: string }) {
  const html = useMemo(() => ({ __html: drawScene(id, hour) }), [id, hour]);
  return <div className={`scn ${className}`} aria-hidden dangerouslySetInnerHTML={html} />;
});
