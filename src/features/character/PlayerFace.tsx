import { Avatar } from "antd";
import { useSetting } from "../../hooks/useSettings";
import { AvatarFrame } from "../../components/AvatarFrame";
import { Character } from "./Character";
import { useCharacter } from "./useCharacter";
import type { Mood } from "../../lib/character/head";

/** Who you are, at avatar size: your photo if you set one, your character if you didn't, in the frame you've equipped. */
export function PlayerFace({ size, mood }: { size: number; mood?: Mood }) {
  const photo = String(useSetting("profilePic"));
  const frame = String(useSetting("equippedFrame"));
  const me = useCharacter();
  return (
    <AvatarFrame frameId={frame}>
      {photo
        ? <Avatar size={size} src={photo} />
        : <span className="player-face" style={{ width: size, height: size }}><Character look={me.look} build={me.build} crop="face" mood={mood} aura={false} still /></span>}
    </AvatarFrame>
  );
}
