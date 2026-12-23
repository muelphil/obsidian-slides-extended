import type { Completion } from "./authoring/complete";
import { BUILTIN_COMPONENTS } from "./builtin/components";
import { DeckRenderer, type Draft, type SlideInfo } from "./deck/renderer";
import {
    joinSlides,
    neutralizeSeparators,
    type RawSlide,
    renumber,
    type Separators,
    splitNotes,
    splitSlides,
} from "./deck/split";
import type { Filters } from "./expression/evaluate";
import { createFilters } from "./expression/filters";
import {
    BUILTIN_EXTENSIONS,
    type DeckExtension,
    type ExtensionApi,
    selectExtensions,
} from "./extensions";
import { classifySlideArgs, type SlideSettings } from "./render/attributes";
import { ComponentLibrary } from "./resources/components";
import { expandIncludes } from "./resources/includes";
import { Library } from "./resources/library";
import { type Theme, ThemeLibrary } from "./resources/theme";
import { parse } from "./syntax/parser";
import {
    type CompilerSettings,
    type Diagnostic,
    type Dict,
    isDict,
    mergeLayers,
    type Report,
    type ResourceHost,
    toText,
} from "./types";

export interface DeckInput {
    /** Vault path of the deck. */
    path: string;
    markdown: string;
    properties: Dict;
    /** Prefix of links to vault files: `/`, or empty in exports. */
    base: string;
    host: ResourceHost;
    settings: CompilerSettings;
    /** Separators, resolved from properties that include every default. */
    separators: (properties: Dict) => Separators;
    /** Installed extensions. The built-in ones when left out. */
    extensions?: DeckExtension[];
    /** Extensions that are on unless a deck turns them off. */
    enabled?: Record<string, boolean>;
}

interface ActiveExtension {
    extension: DeckExtension;
    api: ExtensionApi;
}

export interface CompiledDeck {
    /** Markdown for the existing processors, with annotations on each slide. */
    markdown: string;
    /** Deck properties merged with defaults and theme options. */
    properties: Dict;
    /** Stylesheets of the deck's theme as vault paths. */
    stylesheets: string[];
    /** Files that the deck is made of, besides its own. */
    dependencies: ReadonlySet<string>;
    /** Generated custom properties and scoped styles of other themes. */
    css: string;
    slides: SlideInfo[];
    diagnostics: Diagnostic[];
    themes: ThemeLibrary;
    components: ComponentLibrary;
    theme: Theme | null;
    /** The defaults file, when there is one. */
    defaults: { file: string; values: Dict } | null;
    filters: Filters;
    /** Suggestions from extensions for text before the cursor. */
    completers: ((before: string) => Completion | null)[];
    /** Browser parts of extensions, as text. */
    behaviors: { id: string; options: Dict; source: string }[];
}

export function compileDeck(input: DeckInput): CompiledDeck {
    return new DeckCompiler(input).run();
}

class DeckCompiler {
    private readonly diagnostics: Diagnostic[] = [];
    private readonly library: Library;
    private readonly themes: ThemeLibrary;
    private slideNumber: number | undefined;
    private defaultsPath: string | null = null;

    constructor(private readonly input: DeckInput) {
        this.library = new Library(input.host);
        this.themes = new ThemeLibrary(
            this.library,
            input.settings,
            this.report,
        );
    }

    /** Pair each extension with its own options. */
    private activate(properties: Dict): ActiveExtension[] {
        const { host, settings, path, extensions, enabled } = this.input;
        return selectExtensions(
            extensions ?? BUILTIN_EXTENSIONS,
            enabled ?? {},
            properties.extensions,
        ).map(({ extension, options }) => ({
            extension,
            api: {
                host,
                settings,
                path,
                properties,
                options,
                library: this.library,
                report: this.report,
            },
        }));
    }

    private readonly report: Report = (message, severity, file) => {
        const slide = this.slideNumber;
        const known = this.diagnostics.some(
            (item) => item.message === message && item.slide === slide,
        );
        if (!known) {
            this.diagnostics.push({
                severity: severity ?? "warning",
                message,
                file,
                slide,
            });
        }
    };

    run(): CompiledDeck {
        const { input } = this;
        const defaults = this.loadDefaults();
        const theme = this.themes.get(
            input.properties.theme ??
                defaults.theme ??
                input.settings.defaultTheme,
        );
        const manifest = theme?.manifest ?? {};
        const { theme: _theme, ...defaultOptions } = defaults;
        const properties = mergeLayers(
            defaultOptions,
            manifest.options,
            input.properties,
        );
        if (!theme && defaults.theme) properties.theme ??= defaults.theme;

        const separators = input.separators(properties);
        const included = expandIncludes(
            input.markdown,
            input.path,
            this.library,
            this.report,
        );
        const extensions = this.activate(properties);
        const components = new ComponentLibrary(this.library, input.settings, [
            ...BUILTIN_COMPONENTS,
            ...extensions.flatMap(
                ({ extension }) => extension.components ?? [],
            ),
        ]);
        const filters: Filters = Object.assign(
            createFilters(input.host),
            ...extensions.map(
                ({ extension, api }) => extension.filters?.(api) ?? {},
            ),
        );
        const source = this.transform("before", included.text, extensions);
        const lineAt = lineCounter(source);
        const visible = splitSlides(source, separators)
            .map((raw) => this.draft(raw, theme, separators))
            .filter(({ settings }) => !isHidden(settings));
        const positions = renumber(visible.map((draft) => draft.raw));
        const drafts = visible.map((draft, index) => ({
            ...draft,
            raw: positions[index],
            line: included.lines[lineAt(draft.raw.offset)] ?? 0,
        }));

        const deck = new DeckRenderer({
            drafts,
            properties,
            theme,
            defaults: layersOf(defaults),
            deck: layersOf(input.properties),
            path: input.path,
            base: input.base,
            host: input.host,
            library: this.library,
            themes: this.themes,
            components,
            filters,
            report: this.report,
            enter: (slide) => {
                this.slideNumber = slide;
            },
        });
        const slides = deck.render();
        this.slideNumber = undefined;

        const markdown = joinSlides(
            slides.map(({ text }, index) => ({
                lead: drafts[index].raw.lead,
                text: neutralizeSeparators(text, separators),
            })),
        );
        return {
            markdown: this.transform("after", markdown, extensions),
            properties,
            stylesheets: theme?.css ?? [],
            dependencies: this.library.used,
            css: deck.css(slides.map((slide) => slide.info)),
            slides: slides.map((slide) => slide.info),
            // A copy, because editor previews keep using the extensions.
            diagnostics: [...this.diagnostics],
            themes: this.themes,
            components,
            theme,
            defaults: this.defaultsPath
                ? { file: this.defaultsPath, values: defaults }
                : null,
            filters,
            completers: extensions.map(
                ({ extension, api }) =>
                    (before) =>
                        extension.complete?.(before, api) ?? null,
            ),
            behaviors: extensions
                .filter(({ extension }) => extension.browser)
                .map(({ extension, api }) => ({
                    id: extension.id,
                    options: api.options,
                    source: String(extension.browser),
                })),
        };
    }

    private loadDefaults(): Dict {
        const { defaultsFile } = this.input.settings;
        if (!defaultsFile) return {};
        const path = this.library.resolve(defaultsFile);
        this.defaultsPath = path;
        if (!path) {
            this.report(`Defaults file "${defaultsFile}" was not found`);
            return {};
        }
        try {
            return this.library.yaml(path);
        } catch (error) {
            this.report(
                `Cannot read defaults: ${String(error)}`,
                "error",
                path,
            );
            return {};
        }
    }

    /** Run an extension step. A failing extension is skipped and reported. */
    private transform(
        step: "before" | "after",
        markdown: string,
        extensions: ActiveExtension[],
    ): string {
        return extensions.reduce((text, { extension, api }) => {
            try {
                return extension[step]?.(text, api) ?? text;
            } catch (error) {
                this.report(
                    `Extension "${extension.id}" failed: ${String(error)}`,
                    "error",
                );
                return text;
            }
        }, markdown);
    }

    /** Read what is needed before any slide can be rendered. */
    private draft(
        raw: RawSlide,
        deckTheme: Theme | null,
        separators: Separators,
    ): Draft {
        const { body, marker, notes } = splitNotes(
            raw.source,
            separators.notesSeparator,
        );
        const { nodes } = parse(body, {
            isComponent: () => false,
            report: () => {},
        });
        const args: Dict = {};
        for (const node of nodes) {
            if (node.type !== "directive" || node.name !== "slide") continue;
            for (const [key, value] of Object.entries(node.args.named)) {
                if (value.kind === "literal") args[key] = value.value;
            }
        }
        const settings = classifySlideArgs(args);
        let theme = deckTheme;
        if (settings.theme) {
            theme = this.themes.get(settings.theme);
            if (!theme) {
                this.report(`Theme "${toText(settings.theme)}" was not found`);
                theme = deckTheme;
            }
        }
        return { raw, body, marker, notes, settings, theme, line: 0 };
    }
}

function layersOf({ vars, mermaid }: Dict): { vars: Dict; mermaid: Dict } {
    return {
        vars: isDict(vars) ? vars : {},
        mermaid: isDict(mermaid) ? mermaid : {},
    };
}

/** Line of increasing offsets, without rescanning the text. */
function lineCounter(text: string): (offset: number) => number {
    let line = 0;
    let cursor = 0;
    return (offset) => {
        for (; cursor < offset; cursor++) {
            if (text[cursor] === "\n") line++;
        }
        return line;
    };
}

/** Hidden slides are left out, so slide numbers and links stay correct. */
function isHidden({ attributes }: SlideSettings): boolean {
    return (
        toText(attributes.skip) === "true" ||
        attributes["data-visibility"] === "hidden"
    );
}
