import { theme as antdTheme, type ThemeConfig } from "antd";

// Redline: tighter radii than the old gothic theme (14 → 10) — harder edges
// read faster and more aggressive on a training app.
const shared = {
  borderRadius: 10,
  fontFamily: "Inter, system-ui, sans-serif",
  fontSizeHeading2: 26,
  controlHeight: 40,
};
const components = {
  Card: { borderRadiusLG: 14, paddingLG: 18 },
  Button: { fontWeight: 700, borderRadius: 10, controlHeight: 44 },
  InputNumber: { controlHeight: 44 },
  Segmented: { borderRadius: 10 },
};

export type Mode = "light" | "dark";

// `accentOverride`: Reward Vault equipped accent theme's resolved hex for the
// current mode (undefined/omitted = default Redline red). Only ever feeds
// colorPrimary/colorInfo — the brand-color tokens — never colorError/Success/
// Warning, which stay semantic.
export function getTheme(mode: Mode, accentOverride?: string): ThemeConfig {
  const base: ThemeConfig = {
    // CSS-variable mode: AntD writes tokens as real CSS custom properties instead
    // of baking hex values into per-theme class hashes. Combined with the CSS
    // transition rule in index.css, this is what makes dark/light actually
    // *animate* instead of instantly swapping ("blinking").
    cssVar: { key: "zenith" },
    hashed: false,
  };
  if (mode === "dark") {
    const accent = accentOverride ?? "#ff2a3c";
    return {
      ...base,
      algorithm: antdTheme.darkAlgorithm,
      token: {
        ...shared,
        colorPrimary: accent,
        colorInfo: accent,
        colorSuccess: "#c8ff2e",
        colorWarning: "#ffb02e",
        colorError: "#ff4d5e",
        colorBgLayout: "#050506",
        colorBgContainer: "#101013",
        colorBgElevated: "#17171b",
        colorBorderSecondary: "#232329",
        colorTextHeading: "#f6f6f7",
      },
      components,
    };
  }
  const accent = accentOverride ?? "#d40d26";
  return {
    ...base,
    token: {
      ...shared,
      colorPrimary: accent,
      colorInfo: accent,
      colorSuccess: "#356900",
      colorWarning: "#b86e00",
      colorError: "#c8102a",
      colorBgLayout: "#f3f3f4",
      colorTextHeading: "#0b0b0d",
    },
    components,
  };
}

// For style props (color/background) these CSS vars flip with [data-theme].
export const VIOLET = "var(--accent)";

// Concrete hexes for contexts where CSS vars don't resolve (recharts SVG attrs).
export const TOKENS = {
  light: { accent: "#d40d26", teal: "#c2410c", gold: "#935c00", danger: "#c8102a", info: "#2f62d6", success: "#356900", grid: "rgba(20,20,30,0.10)", ink: "#6b6b74" },
  dark: { accent: "#ff2a3c", teal: "#ff6a1f", gold: "#ffb02e", danger: "#ff4d5e", info: "#5b9dff", success: "#c8ff2e", grid: "rgba(255,255,255,0.08)", ink: "#8a8a94" },
};
