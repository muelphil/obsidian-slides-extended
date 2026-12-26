import type { Completion } from "./authoring/complete";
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
import { createFilters, linkText } from "./expression/filters";
import { createPrint, type Print } from "./expression/print";
import {
    type DeckExtension,
    type ExtensionApi,
    type ExtensionChoices,
    type FileLink,
    selectExtensions,
    TEXT_TOOLS,
} from "./extensions";
import { ReferenceIndex, referenceOptions } from "./references";
import { CitationIndex } from "./references/citations";
import {
    type Footnotes,
    markFootnotes,
    spellOutFootnotes,
    takeDefinitions,
} from "./references/footnotes";
import { classifySlideArgs, type SlideSettings } from "./render/attributes";
import { ComponentLibrary } from "./resources/components";
import { expandIncludes } from "./resources/includes";
import { Library, stripBrackets } from "./resources/library";
import { DEFAULT_THEME, type Theme, ThemeLibrary } from "./resources/theme";
import { missingTheme, readThemeSource } from "./resources/themeSource";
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
    /** Installed extensions, and what the user has chosen for them. */
    extensions?: DeckExtension[];
    choices?: ExtensionChoices;
}

/** What an extension does in the presentation. */
export interface Behavior {
    id: string;
    options: Dict;
    /** The function, as text. */
    source: string;
    styles: string;
    /** Data that it saves may be kept with the deck. */
    stores: boolean;
    /** It also runs in the speaker view. */
    speaker: boolean | "window";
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
    /** How values become text, such as dates. */
    print: Print;
    /** `{% name %}` is a command, as well as `<!--name-->`. */
    tags: boolean;
    /** Suggestions from extensions for text before the cursor. */
    completers: ((before: string) => Completion | null)[];
    /** Files that parts of the text refer to, according to extensions. */
    linkers: ((markdown: string) => FileLink[])[];
    citations: CitationIndex;
    /** Vault path of a link in the deck. */
    resolve: (link: string) => string | null;
    /** Browser parts of extensions. */
    behaviors: Behavior[];
}

export function compileDeck(input: DeckInput): CompiledDeck {
    return new DeckCompiler(input).run();
}

class DeckCompiler {
    private readonly diagnostics: Diagnostic[] = [];
    private readonly library: Library;
    private readonly themes: ThemeLibrary;
    private readonly citations: CitationIndex;
    private slideNumber: number | undefined;
    private defaultsPath: string | null = null;

    private readonly tags: boolean;

    constructor(private readonly input: DeckInput) {
        this.tags = input.settings.liquidTags ?? true;
        this.library = new Library(input.host);
        this.themes = new ThemeLibrary(
            this.library,
            input.settings,
            this.report,
        );
        this.citations = new CitationIndex({
            host: input.host,
            library: this.library,
            settings: input.settings,
            path: input.path,
            report: this.report,
        });
    }

    /** Pair each extension with its own options. */
    private activate(properties: Dict): ActiveExtension[] {
        const { host, settings, path, extensions, choices } = this.input;
        return selectExtensions(
            extensions ?? [],
            choices ?? {},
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
                citations: this.citations,
                report: this.report,
                text: TEXT_TOOLS,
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

    /** The first name that is a theme or a stylesheet. */
    private chooseTheme(...names: unknown[]): {
        name?: string;
        theme: Theme | null;
    } {
        let isMissing = false;
        for (const name of names.map((value) => toText(value).trim())) {
            const theme = this.themes.get(name);
            if (theme) return { name, theme };
            // `default` and an empty value leave the choice to the settings.
            if (/^(default)?$/i.test(name)) continue;
            if (
                !readThemeSource(name) &&
                this.input.host.hasStylesheet(name, this.input.path)
            ) {
                return { name, theme: null };
            }
            isMissing = true;
            this.report(missingTheme(name));
        }
        return isMissing
            ? { name: DEFAULT_THEME, theme: this.themes.get(DEFAULT_THEME) }
            : { theme: null };
    }

    run(): CompiledDeck {
        const { input } = this;
        const defaults = this.loadDefaults();
        const { name: themeName, theme } = this.chooseTheme(
            input.properties.theme,
            defaults.theme,
            input.settings.defaultTheme,
        );
        const manifest = theme?.manifest ?? {};
        const { theme: _theme, ...defaultOptions } = defaults;
        const properties = mergeLayers(
            input.settings.deckDefaults,
            defaultOptions,
            manifest.options,
            input.properties,
        );
        if (themeName) properties.theme = themeName;
        else delete properties.theme;

        const separators = input.separators(properties);
        const included = expandIncludes(
            input.markdown,
            input.path,
            this.library,
            this.report,
        );
        const extensions = this.activate(properties);
        const components = new ComponentLibrary(this.library, input.settings, [
            ...extensions.flatMap(
                ({ extension }) => extension.components ?? [],
            ),
        ]);
        const print = createPrint(
            input.host,
            properties.dateFormat ?? input.settings.dateFormat,
        );
        const filters = Object.assign(
            {},
            createFilters(input.host, print),
            this.noteFilters(),
            ...extensions.map(
                ({ extension, api }) => extension.filters?.(api) ?? {},
            ),
        ) as Filters;
        const source = this.transform("before", included.text, extensions);
        const lineAt = lineCounter(included.text);
        // Extensions can add lines, but the editor needs those of the note.
        const original = splitSlides(included.text, separators);
        const { definitions } = takeDefinitions(source);
        const hasYaml = properties.slideYaml === true;
        const visible = splitSlides(source, separators)
            .map((raw, index) => ({
                ...this.draft(raw, theme, separators, definitions, hasYaml),
                line:
                    included.lines[
                        lineAt((original[index] ?? original[0]).offset)
                    ] ?? 0,
            }))
            .filter((draft) => !isHidden(draft.settings) && !isAppendix(draft));
        const positions = renumber(visible.map((draft) => draft.raw));
        const drafts = visible.map((draft, index) => ({
            ...draft,
            raw: positions[index],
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
            print,
            tags: this.tags,
            citations: this.citations,
            references: new ReferenceIndex(referenceOptions(properties)),
            definitions,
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
            print,
            tags: this.tags,
            completers: extensions.map(
                ({ extension, api }) =>
                    (before) =>
                        extension.complete?.(before, api) ?? null,
            ),
            linkers: extensions.map(
                ({ extension, api }) =>
                    (text) =>
                        extension.links?.(text, api) ?? [],
            ),
            citations: this.citations,
            resolve: (link) => this.library.resolve(link, input.path),
            behaviors: extensions
                .filter(({ extension }) => extension.browser)
                .map(({ extension, api: { options } }) => ({
                    id: extension.id,
                    options,
                    source: String(extension.browser),
                    styles: extension.styles ?? "",
                    stores: extension.stores?.(options) ?? false,
                    speaker: extension.speaker ?? false,
                })),
        };
    }

    /** Filters that look at other notes. */
    private noteFilters(): Filters {
        const { library, citations, input } = this;
        return {
            /** Properties of a linked note, plus `path` and `name`. */
            "obs.note": (link) => {
                const name = stripBrackets(toText(link));
                const path = library.resolve(name, input.path);
                const note = path ? library.read(path) : null;
                return note
                    ? {
                          ...note.properties,
                          path,
                          name: linkText(`[[${path}]]`),
                      }
                    : null;
            },
            "obs.cite": (source) => citations.find(toText(source)),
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

    /** Settings in a YAML block at the start of a slide, as a command. */
    private readYamlBlock(source: string): string {
        const match =
            /^(\s*(?:<!--\s*\.?slide\b[\s\S]*?-->\s*)?)(`{3,}|~{3,})ya?ml[ \t]*\r?\n([\s\S]*?)\r?\n\2[ \t]*(?=\r?\n|$)/.exec(
                source,
            );
        if (!match) return source;
        const [block, before, , text] = match;
        let values: unknown;
        try {
            values = this.input.host.parseYaml(text);
        } catch (error) {
            this.report(`Cannot read the YAML block: ${String(error)}`);
        }
        if (!isDict(values)) return source;
        const args = Object.entries(values).flatMap(
            ([name, value]): string[] => {
                const written = toText(value);
                if (!/^[a-z][\w-]*$/i.test(name) || /["<>\r\n]/.test(written)) {
                    this.report(`Cannot use "${name}" in the YAML block`);
                    return [];
                }
                return [`${name}="${written}"`];
            },
        );
        return `${before}<!--slide ${args.join(" ")}-->${source.slice(block.length)}`;
    }

    /** Read what is needed before any slide can be rendered. */
    private draft(
        raw: RawSlide,
        deckTheme: Theme | null,
        separators: Separators,
        definitions: Footnotes,
        hasYaml: boolean,
    ): Draft {
        const own = takeDefinitions(
            hasYaml ? this.readYamlBlock(raw.source) : raw.source,
        );
        const { marker, notes, ...source } = splitNotes(
            own.text,
            separators.notesSeparator,
        );
        const { text: body, inline } = markFootnotes(
            source.body,
            (id) => definitions.has(id),
            this.report,
        );
        const { nodes } = parse(body, {
            isComponent: () => false,
            tags: this.tags,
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
                this.report(missingTheme(toText(settings.theme)));
                theme = deckTheme;
            }
        }
        return {
            raw,
            body,
            marker,
            notes: spellOutFootnotes(notes, definitions),
            footnotes: new Map([...own.definitions, ...inline]),
            settings,
            theme,
            line: 0,
        };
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

/** Definitions of footnotes behind the last separator are not a slide. */
function isAppendix({ body, notes, footnotes }: Draft): boolean {
    return footnotes.size > 0 && `${body}${notes}`.trim() === "";
}

/** Hidden slides are left out, so slide numbers and links stay correct. */
function isHidden({ attributes }: SlideSettings): boolean {
    return (
        toText(attributes.skip) === "true" ||
        attributes["data-visibility"] === "hidden"
    );
}
