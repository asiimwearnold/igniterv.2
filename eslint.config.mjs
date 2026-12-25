import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Throwaway Chrome profiles created by the CDP smoke tests.
    "tmp-*/**",
  ]),
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      // Em dashes read as AI filler in UI copy. Keep the single-cell "—"
      // placeholder, but ban " — " in strings, templates and JSX text.
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/ — /]",
          message: "No em dashes in copy. Rewrite with a comma, colon or full stop.",
        },
        {
          selector: "JSXText[value=/ — /]",
          message: "No em dashes in copy. Rewrite with a comma, colon or full stop.",
        },
        {
          selector: "TemplateElement[value.raw=/ — /]",
          message: "No em dashes in copy. Rewrite with a comma, colon or full stop.",
        },
      ],
    },
  },
]);

export default eslintConfig;
