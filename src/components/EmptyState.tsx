import type { ReactNode } from "react";
import { TbArrowRight } from "react-icons/tb";
import { Character } from "../features/character/Character";
import { useCharacter } from "../features/character/useCharacter";

// Every empty state should tell the user what to do next. No more silent
// "No data yet" walls — always show the exact button that fixes it.
interface Props {
  icon?: ReactNode;
  title: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
}
export function EmptyState({ icon, title, hint, actionLabel, onAction }: Props) {
  const me = useCharacter();
  return (
    <div className="z-empty">
      <div className="z-empty__who">
        <span className="z-empty__face"><Character look={me.look} build={me.build} crop="face" mood="smirk" aura={false} still /></span>
        {icon && <span className="z-empty__icon">{icon}</span>}
      </div>
      <div className="z-empty__title">{title}</div>
      {hint && <div className="z-empty__hint">{hint}</div>}
      {actionLabel && onAction && (
        <button type="button" className="z-btn z-btn--solid" onClick={onAction} style={{ marginTop: 8 }}>
          {actionLabel} <TbArrowRight size={16} />
        </button>
      )}
    </div>
  );
}
