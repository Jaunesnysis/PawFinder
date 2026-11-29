// Statinė analizė: ESLint rekomenduojamos taisyklės + SonarJS rekomenduojamos taisyklės.
// Naudojimas: npm run lint:static
import js from "@eslint/js";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";

export default [
  {
    ignores: [
      "node_modules/**",
      "metrics/**",
      "coverage/**",
      "**/tests/**",
      "**/*.test.js",
      "*.mjs",
      "testDb.js",
      "src/Modules/Users/**",
      "src/Modules/Achievements/**",
      "src/Modules/Reservations/**",
    ],
  },
  js.configs.recommended,
  sonarjs.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: { ...globals.node },
    },
    rules: {
      // argumentai su „_“ prefiksu – sąmoningai nenaudojami (išlaikoma funkcijos sąsaja)
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
];
