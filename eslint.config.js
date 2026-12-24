import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

// Correctness only. Layout and naming are left to whoever is typing.
export default tseslint.config(
  { ignores: ["dist", "android", "ios", "convex/_generated", "scripts/cinematic", "cinematic-out"] },
  ...tseslint.configs.recommended,
  {
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      // `_id` in a destructure means "take this out"; that's the point of it.
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
    },
  },
);
