import { readFileSync } from "node:fs";
import { join } from "node:path";
import Mustache from "mustache";

const TEMPLATE_DIR = "./template";

describe("Script injection in templates", () => {
    describe("reveal.html", () => {
        const template = readFileSync(
            join(TEMPLATE_DIR, "reveal.html"),
            "utf-8",
        );

        it("loads and registers GridEditor only in edit mode", () => {
            const preview = Mustache.render(template, { base: "/", editMode: true });
            expect(preview).toContain('<script src="/plugin/grid-editor.js"></script>');
            expect(preview).toContain("GridEditor,");

            const normal = Mustache.render(template, {});
            expect(normal).not.toContain("grid-editor.js");
            expect(normal).not.toContain("GridEditor,");
            expect(normal).toContain("RevealHighlight,");
        });

        it("should render local script tags", () => {
            const context = {
                scriptPaths: ["my-plugin.js", "utils.js"],
                remoteScriptPaths: [] as string[],
                base: "/",
                slides: "",
                title: "Test",
                themeUrl: "dist/theme/black.css",
                highlightThemeUrl: "plugin/highlight/zenburn.css",
                revealOptionsStr: "{}",
            };

            const result = Mustache.render(template, context);

            expect(result).toContain(
                '<script src="/my-plugin.js"></script>',
            );
            expect(result).toContain(
                '<script src="/utils.js"></script>',
            );
        });

        it("should render remote script tags", () => {
            const context = {
                scriptPaths: [] as string[],
                remoteScriptPaths: [
                    "https://d3js.org/d3.v7.min.js",
                    "https://cdn.example.com/plugin.js",
                ],
                base: "/",
                slides: "",
                title: "Test",
                themeUrl: "dist/theme/black.css",
                highlightThemeUrl: "plugin/highlight/zenburn.css",
                revealOptionsStr: "{}",
            };

            const result = Mustache.render(template, context);

            expect(result).toContain(
                '<script src="https://d3js.org/d3.v7.min.js"></script>',
            );
            expect(result).toContain(
                '<script src="https://cdn.example.com/plugin.js"></script>',
            );
        });

        it("should render scripts before Reveal.initialize", () => {
            const context = {
                scriptPaths: ["my-plugin.js"],
                remoteScriptPaths: ["https://example.com/lib.js"],
                base: "/",
                slides: "",
                title: "Test",
                themeUrl: "dist/theme/black.css",
                highlightThemeUrl: "plugin/highlight/zenburn.css",
                revealOptionsStr: "{}",
            };

            const result = Mustache.render(template, context);

            const scriptPos = result.indexOf(
                '<script src="/my-plugin.js"></script>',
            );
            const remotePos = result.indexOf(
                '<script src="https://example.com/lib.js"></script>',
            );
            const initPos = result.indexOf("Reveal.initialize(options)");

            expect(scriptPos).toBeGreaterThan(-1);
            expect(remotePos).toBeGreaterThan(-1);
            expect(initPos).toBeGreaterThan(-1);
            expect(scriptPos).toBeLessThan(initPos);
            expect(remotePos).toBeLessThan(initPos);
        });

        it("should not render script tags when no scripts provided", () => {
            const context = {
                scriptPaths: [] as string[],
                remoteScriptPaths: [] as string[],
                base: "/",
                slides: "",
                title: "Test",
                themeUrl: "dist/theme/black.css",
                highlightThemeUrl: "plugin/highlight/zenburn.css",
                revealOptionsStr: "{}",
            };

            const result = Mustache.render(template, context);

            // Should not have any user script tags (only built-in ones)
            const scriptTags = result.match(
                /<script src="[^"]*"><\/script>/g,
            ) || [];
            const userScripts = scriptTags.filter(
                (tag) =>
                    !tag.includes("/dist/") &&
                    !tag.includes("/plugin/") &&
                    !tag.includes("fontawesome"),
            );
            expect(userScripts).toHaveLength(0);
        });
    });

    describe("embed.html", () => {
        const template = readFileSync(
            join(TEMPLATE_DIR, "embed.html"),
            "utf-8",
        );

        it("should render script tags in embed template", () => {
            const context = {
                scriptPaths: ["embed-script.js"],
                remoteScriptPaths: ["https://example.com/lib.js"],
                base: "/",
                slides: "",
                title: "Test",
                themeUrl: "dist/theme/black.css",
                highlightThemeUrl: "plugin/highlight/zenburn.css",
                revealOptionsStr: "{}",
            };

            const result = Mustache.render(template, context);

            expect(result).toContain(
                '<script src="/embed-script.js"></script>',
            );
            expect(result).toContain(
                '<script src="https://example.com/lib.js"></script>',
            );

            const scriptPos = result.indexOf(
                '<script src="/embed-script.js"></script>',
            );
            const initPos = result.indexOf("Reveal.initialize(options)");
            expect(scriptPos).toBeLessThan(initPos);
        });
    });
});

describe("Data from the compiler", () => {
    const context = {
        base: "/",
        generatedCss: ":root { --se-slides-total: 2; }",
        runtimeStr: '{"slides":[]}',
        pluginConfigStr: "{}",
        revealOptionsStr: "{}",
        pluginStyles: ["plugin/x/x.css"],
        pluginScripts: ["plugin/x/x.js"],
        pluginGlobals: ["RevealX"],
        behaviors: [
            { id: '"demo"', options: '{"a":1}', source: "function () {}" },
        ],
    };

    for (const file of ["reveal.html", "embed.html"]) {
        const template = readFileSync(join(TEMPLATE_DIR, file), "utf-8");

        it(`${file} passes values, slides and behaviors on`, () => {
            const page = Mustache.render(template, context);
            expect(page).toContain("--se-slides-total: 2;");
            expect(page).toContain('slidesExtended: {"slides":[]},');
            const use = page.indexOf('SlidesExtended.use({ id: "demo"');
            expect(use).toBeGreaterThan(-1);
            expect(use).toBeLessThan(page.indexOf("Reveal.initialize("));
        });

        it(`${file} is valid without them`, () => {
            const page = Mustache.render(template, { base: "/" });
            expect(page).toContain("slidesExtended: {},");
        });
    }

    it("reveal.html loads the selected plugins", () => {
        const template = readFileSync(
            join(TEMPLATE_DIR, "reveal.html"),
            "utf-8",
        );
        const page = Mustache.render(template, context);
        expect(page).toContain('href="/plugin/x/x.css"');
        expect(page).toContain('src="/plugin/x/x.js"');
        expect(page).toContain("RevealX,");
    });
});
