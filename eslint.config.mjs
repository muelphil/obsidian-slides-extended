// eslint.config.mjs
import globals from "globals";
import tsparser from "@typescript-eslint/parser";
import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
    globalIgnores([
        "dist/",
        "docs/",
        "reveal-dist/",
        "reveal-plugin/",
        "se-test-vault/",
        "test/",
        "**/*.js",
        "*.mjs",
        "package.json"
    ]),
    ...obsidianmd.configs.recommended,
    {
        files: ["src/**/*.ts"],
        languageOptions: {
            parser: tsparser,
            parserOptions: {
                project: "./tsconfig.json"
            },
            globals: { ...globals.node, ...globals.browser },
        },
        rules: {
            "obsidianmd/ui/sentence-case": [
                "warn",
                {
                    brands: ["Slides++", "reveal.js", "Markdown", "Obsidian"],
                    acronyms: ["CSS", "HTML", "Q"],
                    ignoreWords: [
                        "localhost",
                        "none", "fade", "slide", "convex", "concave", "zoom",
                        "slow", "default", "fast",
                        "black", "zenburn",
                        "progress",
                    ],
                },
            ],
        },
    },
    {
        // A program for Node, which never runs inside Obsidian.
        files: ["src/cli/**/*.ts"],
        rules: {
            "obsidianmd/rule-custom-message": "off",
            "obsidianmd/prefer-window-timers": "off",
            "obsidianmd/hardcoded-config-path": "off",
            "@typescript-eslint/no-restricted-imports": "off",
        },
    },
]);
