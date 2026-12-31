interface RouteMeta { title: string; rank: number; tab: boolean; /** One character for the page's red seal. Decoration: the title says it in words. */ kanji: string }

const ROUTE_META: Record<string, RouteMeta> = {
  "/":          { title: "Home",        rank: 0, tab: true, kanji: "家" },
  "/workout":   { title: "Train",       rank: 0, tab: true, kanji: "鍛" },
  "/planner":   { title: "Planner",     rank: 1, tab: false, kanji: "策" },
  "/history":   { title: "Past workouts", rank: 1, tab: false, kanji: "録" },
  "/nutrition":  { title: "Nutrition",   rank: 0, tab: true, kanji: "食" },
  "/study":     { title: "Learn",       rank: 0, tab: true, kanji: "学" },
  "/profile":   { title: "Stats",       rank: 0, tab: true, kanji: "力" },
  "/progress":  { title: "Progress",    rank: 1, tab: false, kanji: "昇" },
  "/water":     { title: "Water",       rank: 1, tab: false, kanji: "水" },
  "/sleep":     { title: "Sleep",       rank: 1, tab: false, kanji: "眠" },
  "/fuel":      { title: "Fuel",        rank: 1, tab: false, kanji: "走" },
  "/expenses":  { title: "War Chest",   rank: 1, tab: false, kanji: "銭" },
  "/habits":    { title: "Habits",      rank: 1, tab: false, kanji: "習" },
  "/calendar":  { title: "Calendar",    rank: 1, tab: false, kanji: "暦" },
  "/glance":    { title: "At a glance", rank: 1, tab: false, kanji: "今" },
  "/quotes":    { title: "Motivation",  rank: 1, tab: false, kanji: "言" },
  "/hall":      { title: "Hall of Frame", rank: 1, tab: false, kanji: "誉" },
  "/vault":     { title: "Reward Vault", rank: 1, tab: false, kanji: "宝" },
  "/settings":  { title: "Settings",    rank: 1, tab: false, kanji: "設" },
  "/character": { title: "Character",   rank: 1, tab: false, kanji: "己" },
  "/quick":     { title: "Quick log",   rank: 1, tab: false, kanji: "速" },
  "/leaderboard": { title: "Leaderboard", rank: 1, tab: false, kanji: "頂" },
  // Hidden from BottomNav (see components/BottomNav.tsx) but route/feature
  // stays live — tab:false so it now gets a normal back-arrow AppBar instead
  // of rendering as an orphaned tab page with no way back.
  "/tasks":       { title: "Tasks",       rank: 1, tab: false, kanji: "務" },
};

export function metaFor(pathname: string): RouteMeta {
  return ROUTE_META[pathname] ?? { title: "", rank: 0, tab: false, kanji: "" };
}
