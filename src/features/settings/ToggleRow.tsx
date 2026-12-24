import type { ReactNode } from "react";
import { Switch } from "antd";
import { AnimatePresence, motion } from "framer-motion";
import { ListRow } from "../../components/ui/List";
import { useSetting, setSetting, type SettingKey } from "../../hooks/useSettings";

/** An on/off setting. `children` are its own options, shown while it's on. */
export function ToggleRow({ k, row, icon, color, label, hint, children }: {
  k: SettingKey; row: string; icon: ReactNode; color: string; label: string; hint: string; children?: ReactNode;
}) {
  const on = Number(useSetting(k)) === 1;
  return (
    <div data-row={row}>
      <ListRow icon={icon} color={color} label={label} hint={hint}
        right={<Switch checked={on} onChange={(v) => setSetting(k, v ? 1 : 0)} aria-label={label} />} />
      <AnimatePresence initial={false}>
        {on && children && (
          <motion.div className="zs-reveal" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 34 }}>
            <div className="z-row__body zs-reveal__inner">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
