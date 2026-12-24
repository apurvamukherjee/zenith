import { useState } from "react";
import { Input, Modal } from "antd";
import type { MuscleGroup } from "../../db/types";
import { MusclePicker } from "../../components/BodyMap";
import { useBackClose } from "../../hooks/useBackClose";

// Mounted only while open, so each open starts from `initial`.
export function DayEditor({ title, okText, initial, nameOnly, onClose, onSave }: {
  title: string; okText: string; initial: { name: string; muscles: MuscleGroup[] }; nameOnly?: boolean;
  onClose: () => void; onSave: (name: string, muscles: MuscleGroup[]) => Promise<unknown>;
}) {
  const [name, setName] = useState(initial.name);
  const [muscles, setMuscles] = useState(initial.muscles);
  useBackClose(true, onClose);
  const save = async () => { if (!name.trim()) return; await onSave(name.trim(), muscles); onClose(); };
  return (
    <Modal open onCancel={onClose} title={title} okText={okText} okButtonProps={{ disabled: !name.trim() }} onOk={save}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
        <Input autoFocus placeholder="Day name, like Back day" aria-label="Day name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} onPressEnter={() => void save()} />
        {!nameOnly && <MusclePicker value={muscles} onChange={setMuscles} hint={muscles.length ? undefined : "Optional. Leave it empty and it lights up from the exercises."} />}
      </div>
    </Modal>
  );
}
