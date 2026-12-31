import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { RUNNER_CSS, RUNNER_SVG } from "./src/lib/character/runner";

const { version } = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8")) as { version: string };

// Writes the list of built files into dist/sw.js, which is what lets the web
// app open with no signal. The version is a hash of that list plus the page
// itself, so any change at all produces a new service worker and a clean cache.
function offline(): Plugin {
  // Install icons are the OS's to keep; the two old fonts are only for scripts/cinematic.
  const NOT_CACHED = /\.map$|^sw\.js$|^icons\/icon-(maskable-)?(192|512)\.png$|^fonts\/(cinzel|plus-jakarta)/;
  return {
    name: "zenith-offline",
    apply: "build",
    writeBundle({ dir }) {
      if (!dir) return;
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => join(f.parentPath, f.name).slice(dir.length + 1).replaceAll("\\", "/"))
        .filter((f) => !NOT_CACHED.test(f))
        .sort();
      const hash = createHash("sha256");
      for (const f of files) hash.update(f).update(readFileSync(join(dir, f)));
      const sw = join(dir, "sw.js");
      const line = /^const BUILD = .*$/m;
      const source = readFileSync(sw, "utf8");
      if (!line.test(source)) throw new Error("public/sw.js lost its `const BUILD` line");
      const build = { version: hash.digest("hex").slice(0, 12), files: files.map((f) => `/${f}`) };
      writeFileSync(sw, source.replace(line, () => `const BUILD = ${JSON.stringify(build)};`));
    },
  };
}

// The loader has to show before any file of ours has arrived, so it's written
// into the page itself. It waits a moment: a warm start never sees it.
function bootLoader(): Plugin {
  const css = `${RUNNER_CSS}.boot{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:14px;color:#fff;font:800 14px system-ui,sans-serif;animation:boot-in .15s .2s both}.boot .run{width:132px}html[data-theme=light] .boot{color:#17122b}@keyframes boot-in{from{opacity:0}}`;
  return {
    name: "zenith-boot-loader",
    transformIndexHtml: (html) => html.replace("</style>", `</style><style>${css}</style>`).replace("<!--boot-->", `<div class="boot" role="status">${RUNNER_SVG}<span>Now loading</span></div>`),
  };
}

export default defineConfig({
  plugins: [react(), bootLoader(), offline()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  // Expose dev server on the LAN so you can open it on your phone.
  server: { host: true, port: 5173 },
  build: {
    // Broad target so older Safari/Chrome/WebViews run the bundle.
    target: ["es2019", "safari14", "chrome80", "firefox78", "edge88"],
    rollupOptions: {
      output: {
        // Function form: the object form only matches each package's bare
        // entry, so react-dom/client + scheduler leaked into the app chunk.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return "react";
          if (/node_modules\/(antd|@ant-design|rc-[^/]+|@rc-component)\//.test(id)) return "antd";
          if (/node_modules\/(recharts|d3-[^/]+|victory-vendor)\//.test(id)) return "charts";
          if (/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(id)) return "motion";
          return undefined;
        },
      },
    },
  },
});
