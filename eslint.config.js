import eslint from "@eslint/js";
import { configs } from "typescript-eslint";
import { defineConfig } from "eslint/config";
import { jsdoc } from "eslint-plugin-jsdoc";
import tsdoc from "eslint-plugin-tsdoc";

const importRules = [
  {
    selector: "ImportDeclaration[specifiers.length>1]",
    message: "One name per import statement.",
  },
  {
    selector: "ImportNamespaceSpecifier",
    message: "Use named imports, not import * as.",
  },
];

const noDefaultImport = {
  selector: "ImportDeclaration:not([source.value=/\\.json$/]) > ImportDefaultSpecifier",
  message: "Use named imports, not default imports.",
};

const errorClassesOnly = {
  selector: ":matches(ClassDeclaration, ClassExpression):not([superClass.name=/Error$/])",
  message: "Use plain objects and functions; classes are for errors.",
};

export default defineConfig(
  {
    ignores: ["coverage", "node_modules", "out", ".*/"],
  },
  eslint.configs.recommended,
  configs.strictTypeChecked,
  {
    linterOptions: { noInlineConfig: true },
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.json", "./tsconfig.test.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      curly: ["error", "multi-line"],
      "no-inline-comments": "error",
      "no-warning-comments": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true },
      ],
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/explicit-function-return-type": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/no-shadow": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { allowDefaultCaseForExhaustiveSwitch: false, requireDefaultForNonUnion: true },
      ],
      "no-restricted-syntax": ["error", ...importRules, noDefaultImport],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "react/*", "react-*", "react-dom/*", "three", "three/*"],
              message: "The tool runs in a terminal, without React or three.js.",
            },
            {
              regex: "^dovetail-designer(?!/core$)",
              message: "Take the designer only through dovetail-designer/core.",
            },
            {
              regex: "^dtaw-common",
              message: "Take the designer only through dovetail-designer/core.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "config files importing packages that only have a default export",
    files: ["*.config.{js,ts}"],
    rules: { "no-restricted-syntax": ["error", ...importRules] },
  },
  jsdoc({
    name: "TSDoc on exported names",
    files: ["src/**/*.ts", "tests/**/*.ts"],
    plugins: { tsdoc },
    rules: {
      "jsdoc/require-jsdoc": [
        "error",
        {
          publicOnly: true,
          enableFixer: false,
          require: { ClassDeclaration: true, FunctionDeclaration: true },
          contexts: [
            "ExportNamedDeclaration > VariableDeclaration",
            "TSEnumDeclaration",
            "TSInterfaceDeclaration",
            "TSTypeAliasDeclaration",
          ],
        },
      ],
      "tsdoc/syntax": "error",
    },
  }),
  {
    name: "source modules",
    files: ["src/**/*.ts"],
    rules: {
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 80, skipBlankLines: true, skipComments: true }],
      "no-restricted-syntax": ["error", ...importRules, noDefaultImport, errorClassesOnly],
    },
  },
  {
    name: "the PDF writer, as pdfkit has only a default export",
    files: ["src/pdf/pdfDocument.ts"],
    rules: { "no-restricted-syntax": ["error", ...importRules, errorClassesOnly] },
  },
);
