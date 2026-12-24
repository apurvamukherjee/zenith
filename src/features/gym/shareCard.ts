// The picture you share after a workout. Drawn on a canvas so it works offline
// and never sends anything anywhere.

export interface ShareCard {
  title: string;
  date: string;
  stats: { value: string; label: string }[];
  prs: { name: string; value: string }[];
  /** Used when no PR fell: the day's best lifts. */
  tops: { name: string; value: string }[];
  accent: string;
}

const W = 1080;
const H = 1350;
const M = 76;
const VOLT = "#c8ff2e";

const font = (px: number, weight: number, condensed = true) => `${weight} ${condensed ? "condensed " : ""}${px}px Archivo, Inter, sans-serif`;

/** Largest size, up to `max`, that keeps `text` inside `width`. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number, max: number, weight: number): number {
  ctx.font = font(max, weight);
  const w = ctx.measureText(text).width;
  return w <= width ? max : Math.floor((max * width) / w);
}

function clip(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

export async function drawShareCard(card: ShareCard): Promise<Blob> {
  await document.fonts?.load(font(80, 900)).catch(() => undefined);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the picture");

  ctx.fillStyle = "#050506"; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W, 0, 0, W, 0, 900);
  glow.addColorStop(0, `${card.accent}66`); glow.addColorStop(1, `${card.accent}00`);
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  // Speed stripes, cut on the same slant as the app's headers.
  ctx.save();
  ctx.beginPath(); ctx.moveTo(W - 330, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 420); ctx.lineTo(W - 520, 420); ctx.closePath(); ctx.clip();
  ctx.strokeStyle = card.accent; ctx.lineWidth = 12;
  for (let x = W - 640; x < W + 260; x += 34) { ctx.globalAlpha = Math.max(0, (x - (W - 600)) / 700); ctx.beginPath(); ctx.moveTo(x, 420); ctx.lineTo(x + 190, 0); ctx.stroke(); }
  ctx.restore();

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = card.accent;
  ctx.beginPath(); ctx.moveTo(M + 16, M + 6); ctx.lineTo(M + 62, M + 6); ctx.lineTo(M + 46, M + 36); ctx.lineTo(M, M + 36); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f6f6f7"; ctx.font = font(34, 800);
  ctx.fillText(card.date.toUpperCase(), M + 84, M + 34);

  const title = card.title.toUpperCase();
  const size = fit(ctx, title, W - M * 2, 250, 900);
  ctx.font = font(size, 900); ctx.fillStyle = "#ffffff";
  const titleY = 300 + size * 0.45;
  ctx.fillText(title, M - 4, titleY);
  ctx.fillStyle = VOLT; ctx.font = font(44, 800);
  ctx.fillText("WORKOUT DONE", M, titleY + 74);

  const y = titleY + 250;
  // Each number takes the room it needs: "13,170" is twice as wide as "17".
  const px = fit(ctx, card.stats.map((s) => s.value).join("  "), W - M * 2 - 60 * (card.stats.length - 1), 118, 900);
  let x = M;
  for (const s of card.stats) {
    ctx.font = font(px, 900); ctx.fillStyle = "#f6f6f7"; ctx.fillText(s.value, x, y);
    const vw = ctx.measureText(s.value).width;
    ctx.font = font(28, 800); ctx.fillStyle = "#9a9aa4"; ctx.fillText(s.label.toUpperCase(), x, y + 46);
    x += Math.max(vw, ctx.measureText(s.label.toUpperCase()).width) + 84;
  }

  const rows = (card.prs.length ? card.prs : card.tops).slice(0, 4);
  let ry = y + 150;
  if (rows.length) {
    ctx.fillStyle = card.prs.length ? "#ffb02e" : card.accent; ctx.font = font(34, 900);
    ctx.fillText(card.prs.length ? (card.prs.length === 1 ? "NEW RECORD" : `${card.prs.length} NEW RECORDS`) : "BEST LIFTS", M, ry);
    ry += 26;
  }
  for (const r of rows) {
    ctx.fillStyle = "#26262d"; ctx.fillRect(M, ry, W - M * 2, 2);
    ctx.font = font(50, 900); const vw = ctx.measureText(r.value).width;
    ctx.fillStyle = "#ffffff"; ctx.fillText(r.value, W - M - vw, ry + 62);
    ctx.font = font(44, 700); ctx.fillStyle = "#d9d9de"; ctx.fillText(clip(ctx, r.name, W - M * 2 - vw - 36), M, ry + 61);
    ry += 88;
  }

  ctx.fillStyle = card.accent; ctx.fillRect(M, H - M - 58, 6, 58);
  ctx.font = `900 expanded 40px Archivo, Inter, sans-serif`; ctx.fillStyle = "#ffffff"; ctx.fillText("ZENITH", M + 26, H - M - 26);
  ctx.font = font(26, 700); ctx.fillStyle = "#9a9aa4"; ctx.fillText("OWN THE PEAK", M + 26, H - M + 2);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("This browser can't save the picture"))), "image/png"));
}
