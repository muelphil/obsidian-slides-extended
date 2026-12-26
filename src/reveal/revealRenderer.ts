import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import Mustache from "mustache";
import type { Options, QueryString } from "../@types";
import type { CompiledDeck } from "../core/compile";
import { notesPattern } from "../core/deck/split";
import { toText } from "../core/types";
import type { MarkdownProcessor } from "../obsidian/markdownProcessor";
import { readDeckData } from "../platform/deckData";
import { getMediaCollector } from "../platform/mediaCollector";
import type { SlidesHost } from "../platform/slidesHost";
import { DEFAULTS } from "../slidesPlus-constants";
import { has, isEmpty } from "../util";
import { YamlParser } from "../yaml/yamlParser";
import {
    NodeFsAssetLookup,
    resolveAsset,
    resolveDeckRelativeAsset,
    withCssExtension,
} from "./assetResolver";
import { md } from "./markdown";
import { RevealExporter } from "./revealExporter";

/** Address of the event stream that asks browsers to reload. */
export const LIVE_RELOAD = "/slides-plus/live";
/** Address that extensions save their data to. */
export const DECK_DATA = "/slides-plus/data";

export class RevealRenderer {
    private processor: MarkdownProcessor;
    private yaml: YamlParser;
    private exporter: RevealExporter;
    private utils: SlidesHost;

    constructor(utils: SlidesHost) {
        this.processor = utils.markdownProcessor;
        this.yaml = new YamlParser(utils.getSettings());
        this.exporter = new RevealExporter(utils);
        this.utils = utils;
    }

    async renderFile(filePath: string, params: QueryString) {
        let renderForExport = false;
        let renderForPrint = false;
        let renderForEmbed = false;

        if (!isEmpty(params)) {
            if (has(params, "export")) {
                renderForExport = params?.export;
            }

            if (has(params, "print-pdf")) {
                renderForPrint = true;
            }

            if (has(params, "embed")) {
                renderForEmbed = params?.embed;
            }
        }

        if (renderForExport) {
            this.utils.resetImageCollection();
        }

        const content = (await readFile(filePath.toString())).toString().trim();
        const render = () =>
            this.render(content, renderForPrint, renderForEmbed, filePath);
        let { html, localAssetPaths } = await render();

        if (renderForExport) {
            this.utils.disableImageCollection();
            await this.exporter.export(
                filePath,
                html,
                getMediaCollector().getAll(),
                localAssetPaths,
            );
            ({ html } = await render());
        }

        return html;
    }

    async render(
        input: string,
        renderForPrint: boolean,
        renderEmbedded: boolean,
        filePath: string,
    ): Promise<{ html: string; localAssetPaths: string[] }> {
        const deckDirectory = dirname(filePath);
        const base = getMediaCollector().shouldCollect() ? "" : "/";
        const deck = this.utils.decks.compile(
            this.toExternalPath(filePath),
            await this.utils.fetchRemoteMarkdown(input),
            base,
        );
        const options = this.yaml.getSlideOptions(
            deck.properties,
            renderForPrint,
        );
        // Slides already name their template.
        options.defaultTemplate = "";
        // A theme's first stylesheet takes the place of Reveal's own theme.
        const stylesheets = [...deck.stylesheets];
        if (deck.theme) {
            options.theme =
                deck.theme.manifest.base ?? stylesheets.shift() ?? "white";
        }
        const revealOptions = this.yaml.getRevealOptions(options);

        const { title } = options;
        const themeUrl = this.findAsset(
            withCssExtension(options.theme),
            this.utils.getThemeSearchPath(),
            deckDirectory,
        );
        const highlightThemeUrl = this.findAsset(
            withCssExtension(options.highlightTheme),
            this.utils.getHighlightSearchPath(),
            deckDirectory,
        );

        const slidifyOptions = {
            ...this.yaml.getSlidifyOptions(options),
            // Otherwise, Reveal finds "note:" in the middle of a sentence.
            notesSeparator: notesPattern(options.notesSeparator || undefined),
        };

        const processedMarkdown = this.processor.process(
            deck.markdown,
            options,
        );
        const rawSlides = this.slidify(processedMarkdown, slidifyOptions);
        // Stamp data-separator* attributes on every slide so reveal.js's
        // browser-side re-split (which runs unconditionally on page load)
        // uses the same separators as this server-side split.
        const separatorAttrs = this.buildSeparatorAttributes(slidifyOptions);
        // Matches both the single-space and two-space variants of
        // "<section data-markdown>" that md.slidify() emits for
        // top-level vs. vertically-nested slides.
        //
        // Fenced-code placeholders (src/obsidian/fencedCode.ts) are left
        // undecoded here on purpose — the browser's re-split would corrupt
        // real fence text containing separator-like content. Decoding
        // happens client-side instead, in reveal-dist's ObsidianMarkdown
        // plugin, after that re-split runs.
        const slides = separatorAttrs
            ? rawSlides.replace(
                  /<section\s*data-markdown>/g,
                  `<section ${separatorAttrs} data-markdown>`,
              )
            : rawSlides;

        const cssPaths = [
            ...stylesheets,
            ...this.getAssetPaths(
                options.css,
                this.utils.getLocalCssSearchPath(),
                deckDirectory,
            ),
        ];
        const remoteCSSPaths = this.getAssetPaths(
            options.remoteCSS,
            this.utils.getLocalCssSearchPath(),
            deckDirectory,
        );
        const scriptPaths = this.getAssetPaths(
            options.scripts,
            this.utils.getScriptSearchPath(),
            deckDirectory,
        );
        const remoteScriptPaths = this.getAssetPaths(
            options.remoteScripts,
            this.utils.getScriptSearchPath(),
            deckDirectory,
        );

        const { mathEngine } = options;
        const stored = readDeckData(filePath);

        const context: object = Object.assign(options, {
            title,
            slides,
            themeUrl,
            highlightThemeUrl,
            cssPaths,
            generatedCss: deck.css,
            remoteCSSPaths,
            scriptPaths,
            remoteScriptPaths,
            base,
            isKaTeX: mathEngine === "katex",
            isMathJax: mathEngine === "mathjax",
            runtimeStr: toScriptJson(
                this.runtimeConfig(deck, options, filePath),
            ),
            behaviors: deck.behaviors.map((behavior) => ({
                source: toExpression(behavior.source),
                rest: toScriptJson({
                    id: behavior.id,
                    options: behavior.options,
                    styles: behavior.styles,
                    stores: behavior.stores,
                    speaker: behavior.speaker,
                    data: behavior.stores ? stored[behavior.id] : null,
                }),
            })),
            revealOptionsStr: toScriptJson(revealOptions),
        });

        const localAssetPaths = [
            ...(themeUrl && !this.isValidUrl(themeUrl) ? [themeUrl] : []),
            ...(highlightThemeUrl && !this.isValidUrl(highlightThemeUrl)
                ? [highlightThemeUrl]
                : []),
            ...cssPaths.filter((p: string) => !this.isValidUrl(p)),
            ...scriptPaths.filter((p: string) => !this.isValidUrl(p)),
            // Themes refer to images and fonts next to their stylesheets.
            ...this.themeFolders(deck),
        ];

        const template = await this.getPageTemplate(renderEmbedded);
        const html = Mustache.render(template, context);
        return { html, localAssetPaths };
    }

    /** Data for reveal-dist/plugin/runtime. */
    private runtimeConfig(
        deck: CompiledDeck,
        options: Options,
        filePath: string,
    ) {
        return {
            theme: deck.theme?.id ?? null,
            diagrams: options.diagramRenderer,
            toolbar: options.toolbar !== false,
            noteSteps: options.noteSteps !== false,
            transitions: options.transitions !== false,
            duration: seconds(options.timeForPresentation),
            // Exported decks have no server and should not show problems.
            ...(getMediaCollector().shouldCollect()
                ? {}
                : {
                      live: LIVE_RELOAD,
                      data: DECK_DATA,
                      path: this.toExternalPath(filePath),
                      diagnostics: deck.diagnostics,
                  }),
            slides: deck.slides.map(({ overlay, theme, ...slide }) => ({
                index: slide.index,
                h: slide.h,
                v: slide.v,
                headings: slide.headings,
                overlay: this.processOverlay(overlay, options),
                theme,
            })),
        };
    }

    /** Links and images in overlays work like those on slides. */
    private processOverlay(overlay: string, options: Options): string {
        return overlay ? this.processor.process(overlay, options) : "";
    }

    private themeFolders({ slides, themes }: CompiledDeck): string[] {
        const names = new Set(slides.map((slide) => slide.theme));
        return [
            ...new Set(
                [...names].flatMap((name) => themes.get(name)?.folders ?? []),
            ),
        ];
    }

    private isValidUrl(input: string): boolean {
        try {
            new URL(input);
            return true;
        } catch {
            return false;
        }
    }

    private findAsset(
        name: string,
        searchPath: string[],
        deckDirectory: string,
    ) {
        if (this.isValidUrl(name)) {
            return name;
        }

        if (name.startsWith("./")) {
            const resolved = resolveDeckRelativeAsset(
                name,
                deckDirectory,
                NodeFsAssetLookup,
            );
            if (!resolved) {
                console.debug(
                    `[slides-plus] Could not resolve deck-relative asset "${name}" against deck directory "${deckDirectory}".`,
                );
                return name;
            }
            return this.toExternalPath(resolved);
        }

        const resolved = resolveAsset(name, searchPath, NodeFsAssetLookup);
        if (!resolved) {
            console.debug(
                `[slides-plus] Could not resolve asset "${name}" in search path: ${searchPath.join(", ")}.`,
            );
            return name;
        }
        return this.toExternalPath(resolved);
    }

    private toExternalPath(urlPath: string): string {
        // On Windows, path.join() uses '\' but vaultDirectory has a trailing '/';
        // normalize both sides so the replace always matches.
        return urlPath
            .replace(/\\/g, "/")
            .replace(this.utils.pluginDirectory.replace(/\\/g, "/"), "")
            .replace(this.utils.vaultDirectory.replace(/\\/g, "/"), "");
    }

    private async getPageTemplate(embed = false) {
        const relativePath = embed ? "embed.html" : DEFAULTS.template;

        const searchPath = this.utils.getHtmlTemplateSearchPath();
        for (const dir of searchPath) {
            const templateFile = join(dir, relativePath);
            try {
                return (await readFile(templateFile.toString())).toString();
            } catch {
                // file not found in this dir, try next
            }
        }

        console.error(
            `Template file ${relativePath} not found in search path: ${searchPath.join(", ")}.`,
        );
        return "";
    }

    private buildSeparatorAttributes(slidifyOptions: Partial<Options>): string {
        const attrs: string[] = [];
        if (slidifyOptions.separator) {
            attrs.push(
                `data-separator="${slidifyOptions.separator.replace(/"/g, "&quot;")}"`,
            );
        }
        if (slidifyOptions.verticalSeparator) {
            attrs.push(
                `data-separator-vertical="${slidifyOptions.verticalSeparator.replace(/"/g, "&quot;")}"`,
            );
        }
        if (slidifyOptions.notesSeparator) {
            attrs.push(
                `data-separator-notes="${slidifyOptions.notesSeparator.replace(/"/g, "&quot;")}"`,
            );
        }
        return attrs.join(" ");
    }

    private slidify(markdown: string, slidifyOptions: unknown): string {
        return md.slidify(markdown, slidifyOptions);
    }

    private getAssetPaths(
        assets: string | string[],
        searchPath: string[],
        deckDirectory: string,
    ) {
        let input: string[] = [];
        if (!assets) {
            return input;
        }
        if (typeof assets === "string") {
            input = assets.split(",");
        } else {
            input = assets;
        }

        return input.map((asset) => {
            if (this.isValidUrl(asset)) {
                return asset;
            }
            return this.findAsset(asset, searchPath, deckDirectory);
        });
    }
}

/** `500`, `45m` or `1h30m` in seconds. Null when it is something else. */
export function seconds(value: unknown): number | null {
    const text = toText(value).replace(/\s/g, "").toLowerCase();
    const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(text);
    if (!match) return null;
    const [hours, minutes, rest] = match.slice(1).map((n) => Number(n ?? 0));
    return hours * 3600 + minutes * 60 + rest || null;
}

/** JSON that cannot end the surrounding script element. */
function toScriptJson(value: unknown): string {
    return JSON.stringify(value ?? null).replace(/</g, "\\u003c");
}

/** `browser() {…}` in an object is a method. Alone it needs `function`. */
function toExpression(source: string): string {
    const isMethod =
        /^(?!async\s*\(|function\b|async function\b)[\w$ ]+\(/.test(source);
    const expression = isMethod ? `({ ${source} }).browser` : source;
    return expression.replace(/<\/script/gi, "<\\/script");
}
