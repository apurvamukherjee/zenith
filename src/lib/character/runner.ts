// The loader: a small runner in your colours, four drawings on a loop. It has
// to be on screen before any stylesheet, font or script has arrived, so it's
// one self-contained SVG string that the build writes straight into
// index.html (see vite.config.ts), and the app reuses as <Loading>.

const INK = "#06030f";
const HAIR = "var(--run-hair, #2b2540)", TIP = "var(--run-tip, #cf2e3c)", SKIN = "var(--run-skin, #d79c6c)", TOP = "var(--run-top, #e0263a)", LOW = "var(--run-low, #2a2540)", EYE = "var(--run-eye, #e79a22)";

type P = [number, number];
const path = (pts: P[]) => `M${pts[0].join(" ")}Q${pts[1].join(" ")} ${pts[2].join(" ")}`;
/** One limb: an ink line with paint inside it. */
const limb = (pts: P[], w: number, color: string) => `<path d="${path(pts)}" stroke="${INK}" stroke-width="${w + 5}"/><path d="${path(pts)}" stroke="${color}" stroke-width="${w}"/>`;
const shoe = ([x, y]: P, turn: number) => `<path transform="translate(${x} ${y}) rotate(${turn})" d="M-6 -5H2Q11 -3 11 4H-7Q-9 -2 -6 -5Z" fill="#fff" stroke="${INK}" stroke-width="2.6"/>`;
const leg = (knee: P, foot: P, turn: number) => limb([[59, 88], knee, foot], 9, LOW) + shoe(foot, turn);
const arm = (elbow: P, hand: P) => limb([[61, 68], elbow, hand], 7, SKIN) + `<circle cx="${hand[0]}" cy="${hand[1]}" r="5.4" fill="${SKIN}" stroke="${INK}" stroke-width="2.5"/>`;

interface Frame { near: [P, P, number]; far: [P, P, number]; nearArm: [P, P]; farArm: [P, P]; up: number; band: number }
const FRAMES: Frame[] = [
  { near: [[84, 86], [84, 107], -8], far: [[50, 104], [28, 97], 62], nearArm: [[40, 74], [34, 62]], farArm: [[80, 84], [92, 74]], up: 0, band: 0 },
  { near: [[74, 98], [62, 112], 6], far: [[62, 104], [41, 101], 48], nearArm: [[50, 84], [56, 86]], farArm: [[66, 84], [78, 82]], up: 3, band: 5 },
  { near: [[50, 104], [28, 97], 62], far: [[84, 86], [84, 107], -8], nearArm: [[80, 84], [92, 74]], farArm: [[40, 74], [34, 62]], up: 0, band: -3 },
  { near: [[62, 104], [41, 101], 48], far: [[74, 98], [62, 112], 6], nearArm: [[66, 84], [78, 82]], farArm: [[50, 84], [56, 86]], up: 3, band: 3 },
];

// Three-quarter view: one big eye, one cut by the edge of the face.
const HEAD = `<path d="M36 44C34 22 48 10 65 10C84 10 95 23 95 40C95 48 93 53 90 57C86 64 77 69 66 69C49 69 38 60 36 44Z" fill="${SKIN}" stroke="${INK}" stroke-width="3"/>`
  + `<ellipse cx="66" cy="59" rx="4.6" ry="2.2" fill="#ff5a5a" opacity=".55"/>`
  + `<path d="M64 38Q71 33 79 38L78 52Q71 57 65 52Z" fill="#fff"/><ellipse cx="72.5" cy="46.5" rx="5.2" ry="7.6" fill="${EYE}"/><ellipse cx="72.5" cy="45" rx="3" ry="5.2" fill="${INK}"/><path d="M69 41h4v4.4h-4zM74.4 49.6h2.4v2.4h-2.4z" fill="#fff"/><path d="M61.5 41Q70 33.5 80 38.5M65 53.4Q71 56 77 53.6" stroke="${INK}" stroke-width="3"/>`
  + `<path d="M87 38.5Q91 36 94 39V51Q91 54 88 51Z" fill="#fff"/><ellipse cx="91" cy="46" rx="2.9" ry="7" fill="${EYE}"/><ellipse cx="91.2" cy="45" rx="1.8" ry="4.8" fill="${INK}"/><path d="M89 41.4h2.6v3.6h-2.6z" fill="#fff"/><path d="M86.4 40Q90.5 36 95 39" stroke="${INK}" stroke-width="3"/>`
  + `<path d="M79 60Q84 66 88.5 59.5Q84 61 79 60Z" fill="#8d1f2c" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`
  + `<path d="M40 60C28 60 20 52 12 53C19 47 23 43 24 38C16 38 9 35 3 36C12 28 20 26 26 24C22 18 20 12 16 8C28 7 38 8 44 9C46 3 51 -2 58 -6C58 1 61 4 65 5C78 3 91 9 96 23C99 31 98 37 96 41L90 28L87 37L78 24L70 38L63 25C60 34 55 38 51 39C53 48 49 57 40 60Z" fill="${HAIR}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
  + `<path d="M16 8C28 7 38 8 44 9L33 19ZM58 -6C58 1 61 4 65 5L53 12ZM3 36C12 28 20 26 26 24L23 35ZM12 53C19 47 23 43 24 38L31 50Z" fill="${TIP}"/>`
  + `<path d="M35 27Q62 13 95 27L96 33Q64 19 36 34Z" fill="${TOP}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M50 15Q58 9 70 10L66 14Q57 14 52 18Z" fill="#fff" opacity=".32"/>`;

const draw = (f: Frame) => `<g transform="translate(0 ${-f.up})">`
  + arm(...f.farArm) + leg(...f.far)
  + `<path d="M50 62Q62 58 72 63L71 90Q60 94 49 89Z" fill="${TOP}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M50 62Q55 60 58 60L55 91Q51 90 49 89Z" fill="#000" opacity=".22"/>`
  + leg(...f.near) + arm(...f.nearArm)
  + `<path d="M36 30C24 ${25 + f.band} 18 ${32 + f.band} 6 ${27 - f.band}M36 32C26 ${34 + f.band} 20 ${40 - f.band} 10 ${39 + f.band}" stroke="${INK}" stroke-width="7.5"/><path d="M36 30C24 ${25 + f.band} 18 ${32 + f.band} 6 ${27 - f.band}M36 32C26 ${34 + f.band} 20 ${40 - f.band} 10 ${39 + f.band}" stroke="${TOP}" stroke-width="3.6"/>`
  + `<use href="#run-head"/></g>`;

/** Needs RUNNER_CSS on the page. */
export const RUNNER_SVG = `<svg class="run" viewBox="-14 -8 130 132" aria-hidden="true"><defs><g id="run-head">${HEAD}</g></defs><g fill="none" stroke-linecap="round">`
  + `<g class="run-dash" stroke="currentColor" stroke-width="4"><path d="M-10 60H8M-4 80H20M-12 98H4"/></g>`
  + `<path d="M-8 119H112" stroke="currentColor" stroke-width="4"/>`
  + FRAMES.map((f, i) => `<g class="run-f run-f${i}">${draw(f)}</g>`).join("") + `</g></svg>`;

export const RUNNER_CSS = `.run{display:block;overflow:visible}`
  + `.run-f{opacity:0;animation:run-f .52s steps(1) infinite}.run-f1{animation-delay:.13s}.run-f2{animation-delay:.26s}.run-f3{animation-delay:.39s}@keyframes run-f{0%{opacity:1}25%,to{opacity:0}}`
  + `.run-dash{animation:run-dash .39s steps(3) infinite}@keyframes run-dash{from{transform:translateX(20px)}to{transform:translateX(-14px)}}`
  + `@media (prefers-reduced-motion:reduce){.run-f,.run-dash{animation:none}.run-f0{opacity:1}}html[data-motion=reduce] .run-f,html[data-motion=reduce] .run-dash{animation:none}html[data-motion=reduce] .run-f0{opacity:1}`;

/** The custom properties that put the runner in your colours. */
export function runnerColors(c: { hair: string; tip: string; skin: string; eye: string; top: string; low: string }): string {
  return Object.entries(c).map(([k, v]) => `--run-${k}:${v}`).join(";");
}
