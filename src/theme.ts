import { theme as antdTheme, type ThemeConfig } from "antd";

const shared = {
  borderRadius: 10,
  fontFamily: "'M PLUS 1', system-ui, sans-serif",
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
// current mode (undefined/omitted = the default sun red). Only ever feeds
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
    const accent = accentOverride ?? "#ff4a5d";
    return {
      ...base,
      algorithm: antdTheme.darkAlgorithm,
      token: {
        ...shared,
        colorPrimary: accent,
        colorInfo: accent,
        colorSuccess: "#82f2a6",
        colorWarning: "#ffcb45",
        colorError: "#ff6b7a",
        colorBgLayout: "#181233",
        colorBgContainer: "#271f4b",
        colorBgElevated: "#31285c",
        colorBorderSecondary: "#40366f",
        colorTextHeading: "#fbf8ff",
      },
      components,
    };
  }
  const accent = accentOverride ?? "#d4102c";
  return {
    ...base,
    token: {
      ...shared,
      colorPrimary: accent,
      colorInfo: accent,
      colorSuccess: "#0f6b39",
      colorWarning: "#b86e00",
      colorError: "#c4102b",
      colorBgLayout: "#dbe6fb",
      colorTextHeading: "#17122b",
    },
    components,
  };
}

// For style props (color/background) these CSS vars flip with [data-theme].
export const VIOLET = "var(--accent)";

// Concrete hexes for contexts where CSS vars don't resolve (recharts SVG attrs).
export const TOKENS = {
  light: { accent: "#d4102c", teal: "#b8450a", gold: "#8a5700", danger: "#c4102b", info: "#1a5fc0", success: "#0f6b39", grid: "rgba(20,20,30,0.10)", ink: "#575072" },
  dark: { accent: "#ff4a5d", teal: "#ff9550", gold: "#ffcb45", danger: "#ff6b7a", info: "#6fcbff", success: "#82f2a6", grid: "rgba(255,255,255,0.08)", ink: "#bdb3df" },
};
