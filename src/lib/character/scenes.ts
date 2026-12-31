import { blend, cel } from "./cel";
import { bow, type BowPt } from "./geometry";
import type { Item } from "./catalog";

// Painted backdrops, 800 × 600, cropped from the bottom centre. `sky` follows
// the clock; the others are places the character has earned.
export type SceneId = "sky" | "rooftop" | "gym" | "sakura" | "bridge" | "festival" | "clouds" | "storm" | "dojo" | "stars";
export const SCENES: Item<SceneId>[] = [
  { id: "sky", name: "The summit", level: 0 }, { id: "rooftop", name: "Rooftop", level: 0 }, { id: "gym", name: "The gym", level: 0 }, { id: "bridge", name: "River bridge", level: 2 }, { id: "sakura", name: "Blossom road", level: 4 },
  { id: "festival", name: "Festival night", level: 7 }, { id: "clouds", name: "Sea of clouds", level: 9 }, { id: "storm", name: "Storm", level: 12 }, { id: "dojo", name: "The dojo", level: 15 }, { id: "stars", name: "Star field", level: 19 },
];

export type Hour = "dawn" | "day" | "dusk" | "night";
export const partOfDay = (h: number): Hour => (h >= 5 && h < 8 ? "dawn" : h >= 8 && h < 16 ? "day" : h >= 16 && h < 19 ? "dusk" : "night");

interface Paint { sky: string[]; cloud: [string, string]; far: string; mid: string; near: string; orb: [string, string]; at: [number, number, number] }
const PAINT: Record<Hour, Paint> = {
  dawn: { sky: ["#3f4fa8", "#8f78c8", "#f49ab0", "#ffd7a3"], cloud: ["#ffe9e0", "#e79bb6"], far: "#8e86c9", mid: "#5f5aa6", near: "#312c63", orb: ["#fff3d0", "#ffd08a"], at: [230, 400, 46] },
  day: { sky: ["#1670dc", "#3e9df0", "#8fd0fa", "#dff4ff"], cloud: ["#ffffff", "#a9cdf2"], far: "#7fb2e4", mid: "#4a86c9", near: "#24508c", orb: ["#ffffff", "#fff3b8"], at: [170, 110, 38] },
  dusk: { sky: ["#3b2b82", "#a13f8c", "#f0605f", "#ffb257", "#ffe08a"], cloud: ["#ffb08c", "#9c4685"], far: "#a04a86", mid: "#5e2f74", near: "#2b1a4c", orb: ["#fff0b0", "#ff8f4a"], at: [240, 390, 70] },
  night: { sky: ["#090824", "#17164a", "#2f2d78", "#5a4f9f"], cloud: ["#4a4a93", "#2a2a66"], far: "#2f2e6e", mid: "#211f55", near: "#0f0d2e", orb: ["#fffbe6", "#d9d4ff"], at: [190, 130, 42] },
};

let n = 0;
const gradient = (stops: string[]) => { const id = `s${(n = (n + 1) % 1e6).toString(36)}`; return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map((c, i) => `<stop offset="${(i / (stops.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join("")}</linearGradient><rect width="800" height="600" fill="url(#${id})"/>`; };

/** A heaped summer cloud: flat underside, round top, one hard shadow. */
function cloud(x: number, y: number, s: number, [base, shade]: [string, string], seed = 0): string {
  const tops: BowPt[] = [[-120, 0], [-112, -24, 0.45], [-84, -44, 0.42], [-58, -78 - (seed % 3) * 8, 0.42], [-14, -104 + (seed % 4) * 9, 0.4], [34, -84, 0.42], [58, -52 - (seed % 2) * 12, 0.42], [94, -40, 0.42], [122, -12, 0.45], [128, 0, 0.3]];
  return `<g transform="translate(${x} ${y}) scale(${s})">${cel(bow(tops), { base, shade }, { w: 0, dx: -10, dy: -20 })}</g>`;
}
const ridge = (pts: [number, number][], fill: string) => `<path d="M0 600L${pts.map((p) => p.join(" ")).join("L")}L800 600Z" fill="${fill}"/>`;
const stars = (count: number, h = 420) => Array.from({ length: count }, (_, i) => `<circle cx="${(i * i * 37 + i * 211 + 31) % 800}" cy="${(i * i * 53 + i * 97 + 17) % h}" r="${1 + (i % 4) * 0.6}" fill="#fff" opacity="${0.45 + (i % 5) * 0.12}"${i % 6 === 0 ? ` class="sc-star" style="animation-delay:${-(i % 7) * 0.6}s"` : ""}/>`).join("");
const moon = ([x, y, r]: [number, number, number], [a, b]: [string, string]) => `<circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="${b}" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r}" fill="${a}"/>`;
/** Peak with snow on it. */
const peak = (x: number, y: number, w: number, h: number, rock: string, snow: string) => {
  const top: BowPt[] = [[x - w, y], [x - w * 0.42, y - h * 0.56], [x - w * 0.12, y - h * 0.94], [x + w * 0.02, y - h], [x + w * 0.2, y - h * 0.86], [x + w * 0.5, y - h * 0.5], [x + w, y]];
  return cel(bow(top), { base: rock, shade: blend(rock, "#140f33", 0.3) }, { w: 0, dx: -w * 0.22, dy: 0 })
    + `<path d="M${x - w * 0.3} ${y - h * 0.71}L${x - w * 0.12} ${y - h * 0.94}L${x + w * 0.02} ${y - h}L${x + w * 0.2} ${y - h * 0.86}L${x + w * 0.38} ${y - h * 0.64}L${x + w * 0.24} ${y - h * 0.7}L${x + w * 0.16} ${y - h * 0.58}L${x + w * 0.04} ${y - h * 0.74}L${x - w * 0.08} ${y - h * 0.6}L${x - w * 0.16} ${y - h * 0.72}Z" fill="${snow}"/>`;
};
const drift = (inner: string, slow = false) => `<g class="sc-drift${slow ? " sc-drift--slow" : ""}">${inner}</g>`;
/** The heavy power lines of every back street. */
const wires = (c: string) => `<g stroke="${c}" fill="none" stroke-width="3"><path d="M-10 120Q300 200 640 96T820 110M-10 150Q300 236 640 124T820 140M-10 176Q320 262 640 150"/></g><path d="M632 600L638 60H650L656 600ZM600 92H690V101H600ZM610 126H680V134H610Z" fill="${c}"/>`;

const skyline = (fill: string, lit: string, base = 600, seed = 0) => {
  let x = -20, out = "", i = seed;
  while (x < 820) {
    const w = 46 + ((i * 37) % 52), h = 90 + ((i * 61) % 130);
    out += `<path d="M${x} ${base}V${base - h}H${x + w}V${base}Z" fill="${fill}"/>`;
    if (i % 3 === 0) out += `<path d="M${x + w * 0.4} ${base - h - 26}h14v26h-14z" fill="${fill}"/>`;
    for (let r = 0; r < Math.floor(h / 26); r++) for (let c = 0; c < Math.floor(w / 18); c++) if ((r * 7 + c * 5 + i * 3) % 4 === 0) out += `<path d="M${x + 7 + c * 18} ${base - h + 12 + r * 24}h7v10h-7z" fill="${lit}"/>`;
    x += w + 2; i++;
  }
  return out;
};

function sky(p: Paint, hour: Hour): string {
  return gradient(p.sky) + (hour === "night" ? stars(70) : "") + moon(p.at, p.orb)
    + drift(cloud(610, 330, 1.5, p.cloud, 1) + cloud(130, 300, 0.8, p.cloud, 2), true)
    + drift(cloud(400, 380, 1.15, p.cloud, 3) + cloud(760, 400, 0.9, p.cloud, 4));
}

const PETAL = (x: number, y: number, i: number) => `<g class="ch-petal" style="animation-delay:${-i * 0.9}s"><path transform="translate(${x} ${y}) rotate(${i * 47})" d="M0 -10C8 -8 9 3 2 11L0 7L-2 11C-9 3 -8 -8 0 -10Z" fill="${i % 2 ? "#ffd0e2" : "#ff9cc4"}"/></g>`;

const ART: Record<SceneId, (h: Hour) => string> = {
  sky: (h) => { const p = PAINT[h]; const snow = h === "day" ? "#ffffff" : p.cloud[0];
    return sky(p, h) + peak(620, 520, 250, 250, p.far, blend(snow, p.far, 0.15)) + peak(150, 540, 230, 190, p.mid, blend(snow, p.mid, 0.2)) + ridge([[0, 500], [90, 478], [170, 506], [260, 470], [360, 500], [470, 462], [560, 494], [680, 460], [800, 492]], p.near); },
  rooftop: (h) => { const p = PAINT[h];
    return sky(p, h) + skyline(p.mid, h === "day" ? p.far : "#ffe08a", 520, 2) + wires(p.near)
      + `<path d="M0 520H800V600H0Z" fill="${p.near}"/><path d="M0 470H800V478H0ZM0 500H800V506H0Z" fill="${p.near}"/>${Array.from({ length: 17 }, (_, i) => `<path d="M${i * 50} 470h6v56h-6z" fill="${p.near}"/>`).join("")}<path d="M60 520V400H180V520ZM74 400L84 356H156L166 400Z" fill="${blend(p.near, "#000000", 0.25)}"/>`; },
  gym: () => { const wall = "#3b3a63", floor = "#23213f";
    const rack = (x: number, y: number) => `<path d="M${x} ${y}h210v12h-210z" fill="#16142e"/>` + [0, 1, 2, 3].map((i) => `<path d="M${x + 12 + i * 50} ${y - 22}h12v22h-12zM${x + 36 + i * 50} ${y - 22}h12v22h-12zM${x + 22 + i * 50} ${y - 15}h16v8h-16z" fill="${["#e0263a", "#f7c531", "#4aa8e8", "#6ad08c"][i]}"/>`).join("");
    return `<rect width="800" height="600" fill="${wall}"/><path d="M0 0H800V80H0Z" fill="#2c2b50"/>${[0, 1, 2].map((i) => `<path d="M${60 + i * 260} 60h180v14h-180z" fill="#fff7c9"/><path d="M${60 + i * 260} 74h180l60 420h-300z" fill="#fff7c9" opacity=".07"/>`).join("")}`
      + `<path d="M40 130H300V330H40Z" fill="#6fc3f5"/>${cloud(170, 300, 0.6, ["#ffffff", "#a9cdf2"], 1)}<path d="M40 130H300V330H40ZM166 130V330M40 230H300" fill="none" stroke="#1b1930" stroke-width="12"/>` + rack(500, 250) + rack(500, 340) + rack(500, 430)
      + `<path d="M0 470H800V600H0Z" fill="${floor}"/><path d="M0 470H800V480H0Z" fill="#4c4a7d"/><path d="M60 600L200 480M260 600L330 480M480 600L460 480M700 600L600 480" stroke="#322f57" stroke-width="5"/>`; },
  bridge: (h) => { const p = PAINT[h]; const steel = blend(p.near, p.mid, 0.25);
    // A cantilever bridge over a wide river: two towers, a hung middle span.
    const truss = Array.from({ length: 21 }, (_, i) => { const x = i * 40; const y = 404 - 150 * Math.exp(-(((x - 210) / 120) ** 2)) - 150 * Math.exp(-(((x - 620) / 120) ** 2)); return [x, y] as const; });
    return sky(p, h) + skyline(p.far, h === "day" ? p.cloud[0] : "#ffe6a0", 430, 5)
      + `<path d="M0 430H800V600H0Z" fill="${blend(p.mid, p.sky[p.sky.length - 1], h === "day" ? 0.35 : 0.2)}"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${(i * 173) % 760} ${450 + (i * 29) % 140}h${50 + (i % 4) * 26}v4h-${50 + (i % 4) * 26}z" fill="${p.cloud[0]}" opacity=".5"/>`).join("")}`
      + `<g stroke="${steel}" stroke-width="7" fill="none"><path d="M${truss.map((t) => t.join(" ")).join("L")}"/>${truss.map(([x, y], i) => `<path d="M${x} ${y}V424${i ? `M${x} ${y}L${x - 40} 424` : ""}"/>`).join("")}</g><path d="M0 416H800V432H0Z" fill="${steel}"/><path d="M196 230H224V470H196ZM606 230H634V470H606Z" fill="${steel}"/>`; },
  sakura: (h) => { const p = PAINT[h === "night" ? "dawn" : h];
    const tree = (x: number, s: number) => `<g transform="translate(${x} 540) scale(${s})"><path d="M-14 0C-6 -90 -20 -130 -60 -190L-44 -196C-14 -150 0 -140 4 -170L16 -168C10 -120 18 -60 22 0Z" fill="#4a2f45"/>${[[-90, -230, 1], [0, -280, 1.25], [80, -220, 1.05], [-10, -210, 0.9]].map(([a, b, c], i) => `<g transform="translate(${a} ${b}) scale(${c})">${cel(bow([[-70, 20], [-86, -14, 0.4], [-56, -48, 0.4], [-10, -66, 0.4], [40, -54, 0.4], [80, -22, 0.4], [74, 22, 0.4], [20, 44, 0.35], [-30, 42, 0.35]]), { base: i % 2 ? "#ffc4dc" : "#ffafcf", shade: "#e97fae" }, { w: 0, dx: -8, dy: -12 })}</g>`).join("")}</g>`;
    return sky(p, "day") + ridge([[0, 470], [200, 440], [420, 468], [640, 436], [800, 460]], p.far) + tree(90, 1.15) + tree(720, 1.25) + `<path d="M0 520H800V600H0Z" fill="#7d9b6a"/><path d="M300 520H500L640 600H160Z" fill="#e6d3c4"/>` + Array.from({ length: 12 }, (_, i) => PETAL((i * 149) % 780, 60 + ((i * 83) % 400), i)).join(""); },
  festival: () => { const p = PAINT.night;
    const lantern = (x: number, y: number, s: number, i: number) => `<g class="sc-sway" style="animation-delay:${-i * 0.5}s"><g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -44V-30" stroke="#120e2a" stroke-width="3"/><circle r="52" fill="#ff8a3c" opacity=".16"/>${cel("M-24 -22Q-34 0 -24 22H24Q34 0 24 -22Z", { base: "#ff5a3c", shade: "#c92b36" }, { w: 2.6, dx: -5, dy: 0, inside: `<path d="M-32 -11H32M-34 0H34M-32 11H32" stroke="#ffb36b" stroke-width="2"/>` })}<path d="M-15 -30H15V-21H-15ZM-15 21H15V30H-15Z" fill="#1b1430"/></g></g>`;
    const burst = (x: number, y: number, r: number, c: string) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `<path d="M${x + Math.cos(a) * r * 0.34} ${y + Math.sin(a) * r * 0.34}L${x + Math.cos(a) * r} ${y + Math.sin(a) * r}" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="${x + Math.cos(a) * r * 1.13}" cy="${y + Math.sin(a) * r * 1.13}" r="4" fill="${c}"/>`; }).join("");
    return gradient(["#0b0930", "#231a5e", "#5b2f86", "#a8447f"]) + stars(50, 300) + `<g class="sc-burst">${burst(200, 150, 92, "#ffd23f")}</g><g class="sc-burst" style="animation-delay:-1.6s">${burst(590, 110, 70, "#ff8fc0")}</g><g class="sc-burst" style="animation-delay:-2.7s">${burst(420, 210, 48, "#7fe0ff")}</g>`
      + skyline(p.near, "#ffcf6b", 520, 7) + `<path d="M-10 250Q400 340 810 236" fill="none" stroke="#120e2a" stroke-width="4"/>` + [[70, 312, 1], [190, 336, 0.9], [610, 326, 0.9], [730, 304, 1.05]].map(([x, y, s], i) => lantern(x, y, s, i)).join("") + `<path d="M0 520H800V600H0Z" fill="#1a1238"/>`; },
  clouds: (h) => { const p = PAINT[h];
    return gradient(p.sky) + (h === "night" ? stars(70) : "") + moon([400, 220, 80], p.orb) + peak(180, 480, 150, 170, p.far, p.cloud[0]) + peak(640, 480, 120, 120, p.far, p.cloud[0])
      + drift([0, 1, 2, 3, 4].map((i) => cloud(40 + i * 180, 460 + (i % 2) * 14, 1.05, p.cloud, i)).join(""), true) + drift([0, 1, 2, 3].map((i) => cloud(-20 + i * 260, 590, 1.7, p.cloud, i + 2)).join("")); },
  storm: () => { const c: [string, string] = ["#5a5f8c", "#2f3158"];
    return gradient(["#14152f", "#2a2d57", "#4d5488"]) + cloud(120, 150, 1.8, c, 1) + cloud(420, 130, 2.1, c, 2) + cloud(720, 160, 1.8, c, 3)
      + `<g class="ch-bolt"><path d="M560 120L470 300H540L440 500L640 260H566L640 120Z" fill="#fff6b0" stroke="#ffd23f" stroke-width="6" stroke-linejoin="round"/></g><g class="ch-bolt" style="animation-delay:.9s"><path d="M170 130L120 260H160L100 400L220 230H176L220 130Z" fill="#fff6b0" stroke="#ffd23f" stroke-width="5" stroke-linejoin="round"/></g>`
      + peak(640, 560, 260, 190, "#34376a", "#8b92c4") + ridge([[0, 520], [120, 490], [260, 524], [400, 484], [560, 520], [700, 490], [800, 516]], "#12122b")
      + `<g class="sc-rain" stroke="#c6d0ff" stroke-width="2.4" opacity=".5">${Array.from({ length: 46 }, (_, i) => `<path d="M${(i * 71) % 840} ${(i * 127) % 640 - 40}l-14 44"/>`).join("")}</g>`; },
  dojo: () => { const wood = "#8a5433", dark = "#4b2a22", paper = "#fdf3dc";
    return `<rect width="800" height="600" fill="${wood}"/><path d="M0 0H800V70H0Z" fill="${dark}"/>` + [40, 290, 540].map((x) => `<path d="M${x} 110H${x + 220}V440H${x}Z" fill="${paper}"/>${[1, 2, 3].map((i) => `<path d="M${x + i * 55} 110V440" stroke="${dark}" stroke-width="5"/>`).join("")}${[1, 2, 3, 4].map((i) => `<path d="M${x} ${110 + i * 66}H${x + 220}" stroke="${dark}" stroke-width="5"/>`).join("")}<path d="M${x} 110H${x + 220}V440H${x}Z" fill="none" stroke="${dark}" stroke-width="12"/>`).join("")
      + `<path d="M330 84H470V104H330Z" fill="${dark}"/><circle cx="400" cy="250" r="92" fill="#e0263a"/><path d="M300 330L370 222L394 256L420 226L500 330Z" fill="#2a1b2c"/><path d="M0 460H800V600H0Z" fill="#d8c48f"/><path d="M0 460H800V470H0ZM0 540H800V546H0ZM260 470L220 540M540 470L580 540M400 546V600" stroke="#5b6b3c" stroke-width="8" fill="none"/>`; },
  stars: () => gradient(["#050418", "#1a1050", "#4b1f7f", "#b0408f"]) + stars(150, 600)
    + `<g fill="none" stroke-linecap="round"><path d="M-40 420Q260 160 860 90" stroke="#a78bff" stroke-width="60" opacity=".18"/><path d="M-40 440Q280 190 860 120" stroke="#7fe0ff" stroke-width="26" opacity=".2"/></g>`
    + cel("M660 210A84 84 0 1 1 492 210A84 84 0 1 1 660 210Z", { base: "#ffb86b", shade: "#d1507e" }, { w: 0, dx: -22, dy: -14, inside: `<path d="M480 190Q580 214 680 180V200Q580 236 480 212ZM480 240Q580 262 680 232V242Q580 276 480 254Z" fill="#ffe0a3" opacity=".8"/>` })
    + `<path d="M440 236Q576 268 716 176" fill="none" stroke="#ffe6b8" stroke-width="9"/><g class="sc-shoot"><path d="M120 90L260 150" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>` + ridge([[0, 520], [140, 500], [300, 530], [460, 496], [620, 528], [800, 500]], "#120a35"),
};

export function drawScene(id: SceneId, hour: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" class="sc" aria-hidden="true">${ART[id](partOfDay(hour))}</svg>`;
}
