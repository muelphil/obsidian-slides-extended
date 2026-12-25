import { defineConfig } from "vitepress";
import { argumentTables } from "./arguments.mjs";
import { liveSlides } from "./slides.mjs";

const REPO = "https://github.com/muelphil/obsidian-slides-plus";
const base = "/obsidian-slides-plus/";
const slides = liveSlides({ base, dev: !process.argv.includes("build") });

const page = (text, link) => ({ text, link });

export default defineConfig({
    base,
    title: "Slides++",
    description: "Write presentations in Markdown, in Obsidian or on the command line",
    lang: "en",
    cleanUrls: true,
    srcExclude: ["vault/**"],
    markdown: { config: slides.markdown },
    vite: { plugins: [argumentTables] },
    buildEnd: ({ outDir }) => slides.build(outDir),
    // The tour is made after the pages.
    ignoreDeadLinks: [/\/tour\//],
    themeConfig: {
        nav: [
            page("Guide", "/guide/getting-started"),
            page("Reference", "/reference/commands"),
            page("Example deck", "/example"),
        ],
        sidebar: [
            {
                text: "Start",
                items: [
                    page("Getting started", "/guide/getting-started"),
                    page("Example deck", "/example"),
                    page("Coming from Slides Extended", "/guide/migration"),
                ],
            },
            {
                text: "Write",
                items: [
                    page("Slides", "/guide/slides"),
                    page("Text, media and code", "/guide/content"),
                    page("Layout", "/guide/layout"),
                    page("Motion and backgrounds", "/guide/motion"),
                    page("Diagrams and charts", "/guide/diagrams"),
                    page("Footnotes and citations", "/guide/references"),
                    page("Values and logic", "/guide/values"),
                    page("Present and share", "/guide/presenting"),
                    page("Publish on GitHub", "/guide/github"),
                ],
            },
            {
                text: "Make it yours",
                items: [
                    page("Themes", "/extend/themes"),
                    page("Components", "/extend/components"),
                    page("Extensions", "/extend/extensions"),
                    page("Skills for AI agents", "/extend/skills"),
                ],
            },
            {
                text: "Reference",
                items: [
                    page("Commands", "/reference/commands"),
                    page("Components", "/reference/components"),
                    page("Values and filters", "/reference/values"),
                    page("Deck properties", "/reference/properties"),
                    page("Settings", "/reference/settings"),
                    page("Command line", "/reference/cli"),
                ],
            },
        ],
        search: { provider: "local" },
        outline: [2, 3],
        socialLinks: [{ icon: "github", link: REPO }],
        editLink: { pattern: `${REPO}/edit/main/docs/:path`, text: "Edit this page" },
        footer: {
            message: "MIT licensed. Builds on Slides Extended by Erin Schnabel and Advanced Slides by Matthäus Szturc.",
        },
    },
});
