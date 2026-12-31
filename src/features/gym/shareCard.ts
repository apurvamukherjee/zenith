import { speedPath } from "../../lib/ink";

// The picture you share after a workout: your character, where they train, and
// the numbers, laid out like a title card. Drawn on a canvas so it works
// offline and never sends anything anywhere.

export interface ShareCard {
  title: string;
  date: string;
  stats: { value: string; label: string }[];
  prs: { name: string; value: string }[];
  /** Used when no PR fell: the day's best lifts. */
  tops: { name: string; value: string }[];
  accent: string;
  /** SVG markup, from lib/character. */
  figure: string;
  scene: string;
}

const W = 1080;
const H = 1350;
const M = 64;
const INK = "#06030f";
const TOP = 690; // where the picture ends and the numbers start

const num = (px: number, weight = 900) => `${weight} condensed ${px}px Archivo, "M PLUS 1", sans-serif`;
const title = (px: number) => `400 ${px}px "Dela Gothic One", Archivo, sans-serif`;
const body = (px: number, weight = 800) => `${weight} ${px}px "M PLUS 1", sans-serif`;

/** Largest size, up to `max`, that keeps `text` inside `width`. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number, max: number, font: (px: number) => string): number {
  ctx.font = font(max);
  const w = ctx.measureText(text).width;
  return w <= width ? max : Math.floor((max * width) / w);
}

function clip(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** White lettering in its own ink line. */
function inked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, line: number, fill = "#fff") {
  ctx.lineJoin = "round"; ctx.strokeStyle = INK; ctx.lineWidth = line;
  ctx.strokeText(text, x, y + line * 0.22); ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

function picture(svg: string, w: number, h: number): Promise<HTMLImageElement> {
  const sized = svg.startsWith("<svg ") ? svg.replace("<svg ", `<svg width="${w}" height="${h}" `) : `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${svg}</svg>`;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This browser can't draw the character"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
  });
}

export async function drawShareCard(card: ShareCard): Promise<Blob> {
  await Promise.all([num(80), title(80), body(40)].map((f) => document.fonts?.load(f))).catch(() => undefined);
  const [scene, figure] = await Promise.all([picture(card.scene, W, TOP), picture(card.figure, 640, 700)]);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the picture");

  // Bottom half first: hero red under speed lines.
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  const red = ctx.createLinearGradient(0, TOP, 0, H);
  red.addColorStop(0, card.accent); red.addColorStop(1, "#5a0c3c");
  ctx.fillStyle = red; ctx.beginPath(); ctx.moveTo(0, TOP); ctx.lineTo(W, TOP - W * 0.025); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  ctx.save(); ctx.translate(0, TOP); ctx.beginPath(); ctx.rect(0, 0, W, H - TOP); ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,.09)"; ctx.fill(new Path2D(speedPath(W, H - TOP, W * 0.72, -60, 70, 240, 4))); ctx.restore();

  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, TOP); ctx.clip();
  ctx.drawImage(scene, 0, 0, W, TOP);
  ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.fill(new Path2D(speedPath(W, TOP, 770, 330, 60, 330, 7)));
  ctx.drawImage(figure, 450, TOP - 690, 640, 700);
  ctx.restore();
  ctx.fillStyle = INK; ctx.save(); ctx.translate(0, TOP); ctx.rotate(-0.025); ctx.fillRect(-20, -8, W + 60, 26); ctx.restore();

  ctx.textBaseline = "alphabetic";
  ctx.font = body(32); const dw = ctx.measureText(card.date).width;
  ctx.fillStyle = "#fff"; ctx.fillRect(M, M, dw + 40, 58); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.strokeRect(M, M, dw + 40, 58);
  ctx.fillStyle = "#17122b"; ctx.fillText(card.date, M + 20, M + 41);
  const words = card.title.split(" ");
  const lines = words.length > 1 && card.title.length > 7 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [card.title];
  const size = Math.min(...lines.map((l) => fit(ctx, l, 470, 128, title)));
  ctx.font = title(size);
  lines.forEach((l, i) => inked(ctx, l, M - 2, M + 110 + size * (0.95 + i * 1.12), 22));
  ctx.font = title(46); inked(ctx, "Workout done", M, M + 178 + size * (0.95 + (lines.length - 1) * 1.12), 14, "#ffcb2e");

  // Each number takes the room it needs: "13,170" is twice as wide as "17".
  const y = TOP + 176;
  const px = fit(ctx, card.stats.map((s) => s.value).join("  "), W - M * 2 - 60 * (card.stats.length - 1), 132, num);
  let x = M;
  for (const s of card.stats) {
    ctx.font = num(px); inked(ctx, s.value, x, y, 16);
    const vw = ctx.measureText(s.value).width;
    ctx.font = body(32); ctx.fillStyle = "#fff"; ctx.fillText(s.label, x, y + 52);
    x += Math.max(vw, ctx.measureText(s.label).width) + 76;
  }

  const rows = (card.prs.length ? card.prs : card.tops).slice(0, 3);
  if (rows.length) {
    const top = y + 104, h = 78 + rows.length * 74;
    ctx.fillStyle = INK; ctx.fillRect(M + 8, top + 10, W - M * 2, h);
    ctx.fillStyle = "#fff"; ctx.fillRect(M, top, W - M * 2, h); ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.strokeRect(M, top, W - M * 2, h);
    ctx.font = title(34); ctx.fillStyle = card.prs.length ? "#c4102b" : "#17122b";
    ctx.fillText(card.prs.length ? (card.prs.length === 1 ? "New record" : `${card.prs.length} new records`) : "Best lifts", M + 28, top + 56);
    rows.forEach((r, i) => {
      const ry = top + 78 + i * 74;
      ctx.fillStyle = "#d9def0"; ctx.fillRect(M + 28, ry, W - M * 2 - 56, 3);
      ctx.fillStyle = "#17122b"; ctx.font = num(48); const vw = ctx.measureText(r.value).width;
      ctx.fillText(r.value, W - M - 28 - vw, ry + 54);
      ctx.font = body(34, 700); ctx.fillText(clip(ctx, r.name, W - M * 2 - vw - 90), M + 28, ry + 51);
    });
  }

  ctx.font = title(38); inked(ctx, "Zenith", M, H - 44, 12);
  const nw = ctx.measureText("Zenith").width;
  ctx.font = body(28, 700); ctx.fillStyle = "#ffd9de"; ctx.fillText("Own the peak", M + nw + 24, H - 46);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("This browser can't save the picture"))), "image/png"));
}
