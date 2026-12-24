import { useEffect, useRef, type CSSProperties } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { TbCalendar, TbChartLine, TbChevronLeft, TbDroplet, TbFlame, TbGasStation, TbMoon, TbWallet } from "react-icons/tb";
import { metaFor } from "../lib/routes";

const chips = [
  { to: "/water", label: "Water", icon: TbDroplet, c: "var(--info)" },
  { to: "/sleep", label: "Sleep", icon: TbMoon, c: "var(--gold)" },
  { to: "/fuel", label: "Fuel", icon: TbGasStation, c: "var(--gold)" },
  { to: "/expenses", label: "Spend", icon: TbWallet, c: "var(--success)" },
  { to: "/habits", label: "Habits", icon: TbFlame, c: "var(--accent)" },
  { to: "/progress", label: "Progress", icon: TbChartLine, c: "var(--teal)" },
  { to: "/calendar", label: "Calendar", icon: TbCalendar, c: "var(--accent)" },
];

// Module-level so it survives the bar unmounting between routes.
let savedScrollX = 0;

// One row on every screen but two: back (off the tabs) and the trackers that
// have no tab of their own. Home has its own shortcuts, and on Train nothing
// goes between you and the next set.
export function AppBar() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const strip = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    el.scrollLeft = savedScrollX;
    // Not scrollIntoView: that also scrolls every parent it can.
    const on = el.querySelector<HTMLElement>('[aria-current="page"]');
    if (!on) return;
    const x = on.offsetLeft - el.offsetLeft;
    if (x < el.scrollLeft) el.scrollLeft = x - 12;
    else if (x + on.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollLeft = x + on.offsetWidth - el.clientWidth + 12;
  }, [pathname]);

  if (pathname === "/" || pathname === "/workout") return null;
  return (
    <div className="z-appbar">
      {!metaFor(pathname).tab && (
        <button type="button" onClick={() => nav(-1)} aria-label="Go back" className="z-appbar__back"><TbChevronLeft size={22} /></button>
      )}
      <nav ref={strip} className="z-navstrip" aria-label="Trackers" onScroll={(e) => { savedScrollX = e.currentTarget.scrollLeft; }}>
        {chips.map((c) => (
          <NavLink key={c.to} to={c.to} replace={chips.some((x) => x.to === pathname)} className="z-navstrip__chip" style={{ "--c": c.c } as CSSProperties}>
            <c.icon size={15} /> {c.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
