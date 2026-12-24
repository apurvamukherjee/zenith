import { registerHooks } from "node:module";

// App code imports its own files without an extension (Vite resolves them).
// Node wants the extension, so try `.ts` when a relative import isn't found.
registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context); } catch (err) {
      if (specifier.startsWith(".") && !specifier.endsWith(".ts")) return next(`${specifier}.ts`, context);
      throw err;
    }
  },
});
