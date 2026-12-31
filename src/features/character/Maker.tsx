import { memo, type CSSProperties, type ReactNode } from "react";
import { TbLock } from "react-icons/tb";
import type { Build } from "../../lib/character/body";
import { AURAS, BOTTOMS, BROWS, CLOTH, EYES, EYE_COLORS, FACES, FRAMES, HAIRS, HAIR_COLORS, HEADGEAR, MARKS, NECKGEAR, SKINS, TOPS, WRISTS, type Item, type Swatch } from "../../lib/character/catalog";
import type { Crop } from "../../lib/character/draw";
import { RESTING_MOODS, type Look } from "../../lib/character/look";
import { SCENES, type SceneId } from "../../lib/character/scenes";
import { Character, Scene } from "./Character";

// The maker: pictures for shapes, swatches for colours. A picture is always
// your own character with that one thing changed.

export type TabId = "hair" | "face" | "eyes" | "body" | "outfit" | "gear" | "aura" | "place";
/** `close`: the stage moves in on the face for these. */
export const TABS: { id: TabId; label: string; close: boolean }[] = [
  { id: "hair", label: "Hair", close: true }, { id: "eyes", label: "Eyes", close: true }, { id: "face", label: "Face", close: true }, { id: "body", label: "Body", close: false },
  { id: "outfit", label: "Outfit", close: false }, { id: "gear", label: "Gear", close: false }, { id: "aura", label: "Aura", close: false }, { id: "place", label: "Place", close: false },
];

interface Props {
  look: Look; place: SceneId; level: number; /** Anything opened after this level is marked new. */ newFrom: number;
  build: Build; hour: number; tab: TabId; onTab: (t: TabId) => void; onPick: (change: Partial<Look>) => void; onPlace: (id: SceneId) => void;
}

export function Maker(props: Props) {
  const { tab, onTab, look, level, newFrom, build, onPick } = props;
  const shapes = <K extends keyof Look>(title: string, key: K, items: Item<Look[K] & string>[], crop: Crop, wide = false) => (
    <Group title={title}>
      <div className={`mk-grid${wide ? " mk-grid--wide" : ""}`}>
        {items.map((it) => (
          <Tile key={it.id} item={it} on={look[key] === it.id} level={level} newFrom={newFrom} onClick={() => onPick({ [key]: it.id } as Partial<Look>)}>
            <Thumb look={look} change={key} value={it.id} crop={crop} build={build} />
          </Tile>
        ))}
      </div>
    </Group>
  );
  const colours = (title: string, key: keyof Look, list: readonly Swatch[], none = false) => (
    <Group title={title} value={list.find((s) => s.id === look[key])?.name ?? "None"}>
      <div className="mk-swatches">
        {none && <button type="button" className="mk-swatch mk-swatch--none" aria-label="None" aria-pressed={look[key] === "none"} onClick={() => onPick({ [key]: "none" } as Partial<Look>)} />}
        {list.map((s) => (
          <button key={s.id} type="button" className="mk-swatch" style={{ "--sw": s.hex } as CSSProperties} aria-label={s.level > level ? `${s.name}, opens at level ${s.level}` : s.name} aria-pressed={look[key] === s.id} onClick={() => onPick({ [key]: s.id } as Partial<Look>)}>
            {s.level > level && <TbLock size={15} />}
          </button>
        ))}
      </div>
    </Group>
  );

  return (
    <>
      <div className="mk-tabs" role="tablist" aria-label="What to change">
        {TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={(e) => { onTab(t.id); const el = e.currentTarget, row = el.parentElement!; row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.offsetWidth / 2, behavior: "smooth" }); }}>{t.label}</button>)}
      </div>
      {tab === "hair" && <>{shapes("Style", "hair", HAIRS, "face")}{colours("Colour", "hairColor", HAIR_COLORS)}{colours("Dyed tips", "hairTip", HAIR_COLORS, true)}</>}
      {tab === "eyes" && <>{shapes("Shape", "eyes", EYES, "eyes", true)}{colours("Colour", "eyeColor", EYE_COLORS)}{shapes("Brows", "brows", BROWS, "eyes", true)}</>}
      {tab === "face" && <>{colours("Skin", "skin", SKINS.map((s) => ({ id: s.id, name: s.name, hex: s.base, level: s.level })))}{shapes("Shape", "face", FACES, "face")}{shapes("Resting face", "mood", RESTING_MOODS, "face")}{shapes("Marks", "mark", MARKS, "face")}</>}
      {tab === "body" && <>{shapes("Frame", "frame", FRAMES, "half")}<p className="mk-note">Muscle isn't picked here. It grows from the sets you log: chest from chest days, legs from leg days.</p></>}
      {tab === "outfit" && <>{shapes("Top", "top", TOPS, "torso")}{colours("Main colour", "topColor", CLOTH)}{colours("Trim", "topTrim", CLOTH)}{shapes("Bottoms", "bottom", BOTTOMS, "legs")}{colours("Bottoms colour", "bottomColor", CLOTH)}</>}
      {tab === "gear" && <>{shapes("Head", "head", HEADGEAR, "face")}{shapes("Neck", "neck", NECKGEAR, "bust")}{shapes("Wrists", "wrist", WRISTS, "half")}{colours("Colour", "gearColor", CLOTH)}</>}
      {tab === "aura" && shapes("Aura", "aura", AURAS, "half")}
      {tab === "place" && (
        <Group title="Where you train">
          <div className="mk-grid mk-grid--wide">
            {SCENES.map((s) => (
              <Tile key={s.id} item={s} on={props.place === s.id} level={level} newFrom={newFrom} onClick={() => props.onPlace(s.id)}>
                <Scene id={s.id} hour={props.hour} className="mk-scene" />
              </Tile>
            ))}
          </div>
        </Group>
      )}
    </>
  );
}

function Group({ title, value, children }: { title: string; value?: string; children: ReactNode }) {
  return <section className="mk-group"><h3>{title}{value && <small>{value}</small>}</h3>{children}</section>;
}

function Tile({ item, on, level, newFrom, onClick, children }: { item: Item; on: boolean; level: number; newFrom: number; onClick: () => void; children: ReactNode }) {
  const locked = item.level > level;
  return (
    <button type="button" className={`mk-tile${locked ? " is-locked" : ""}`} aria-pressed={on} aria-label={locked ? `${item.name}, opens at level ${item.level}` : item.name} onClick={onClick}>
      <span className="mk-tile__pic">{children}</span>
      <span className="mk-tile__name">{item.name}</span>
      {locked && <span className="mk-tile__lock"><TbLock size={12} /> {item.level}</span>}
      {!locked && item.level > newFrom && <span className="mk-tile__new">New</span>}
    </button>
  );
}

/** Redrawn only when something it shows has changed. */
const Thumb = memo(function Thumb({ look, change, value, crop, build }: { look: Look; change: keyof Look; value: string; crop: Crop; build: Build }) {
  const l = { ...look, [change]: value } as Look;
  // Glasses hide eyes and a hood hides hair: show the thing being chosen.
  if (change !== "head" && (change === "eyes" || change === "brows" || change === "hair")) l.head = "none";
  return <Character look={l} build={build} crop={crop} aura={change === "aura"} mood={change === "mood" ? (value as Look["mood"]) : "calm"} still className="mk-thumb" />;
});
