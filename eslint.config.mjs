import js from "@eslint/js";
import globals from "globals";

/**
 * Source lint policy for the browser UI, Cloudflare Worker, and Node test tools.
 * Keeps the build dependency-free while enforcing static checks in CI.
 */
export default [
  { ignores: ["dist/**"] },
  {
    files: ["**/*.mjs", "_worker.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.serviceworker,
        SAANSSETU_STATIC_FILES: "readonly",
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      "no-eval": "error",
      "no-implied-eval": "error",
      "eqeqeq": ["error", "always"],
      "no-var": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
];
