import { type CompiledDeck, compileDeck } from "../core/compile";
import type { SlideInfo } from "../core/deck/renderer";
import type { DeckExtension, ExtensionChoices } from "../core/extensions";
import { splitFrontmatter } from "../core/resources/frontmatter";
import { DEFAULT_THEME } from "../core/resources/theme";
import type { CompilerSettings } from "../core/types";
import type { YamlParser } from "../yaml/yamlParser";
import {
    builtinScripts,
    type LoadResult,
    loadExtensions,
} from "./extensionLoader";
import type { SlidesHost } from "./slidesHost";

export interface CompiledNote extends CompiledDeck {
    /** Lines that the properties take up above the Markdown. */
    firstLine: number;
}

/** Compiles notes for the preview, export and editor, and keeps the latest. */
export class DeckService {
    private installed: LoadResult | null = null;
    /** The latest result of each note. */
    private readonly cached = new Map<
        string,
        { key: string; deck: CompiledNote }
    >();

    constructor(
        private readonly host: SlidesHost,
        private readonly yaml: YamlParser,
    ) {}

    /** Forget results, because a template, theme or included note changed. */
    invalidate(): void {
        this.cached.clear();
        this.installed = null;
    }

    /**
     * Built-in extensions, enabled scripts from the vault, and what other
     * plugins add. A later one takes the place of an earlier one.
     */
    private extensions(): DeckExtension[] {
        const { extensionsDirectory, extensions } = this.host.getSettings();
        if (!this.installed) {
            this.installed = loadExtensions(
                this.host,
                extensionsDirectory,
                extensions,
            );
            for (const { path, message } of this.installed.errors) {
                this.host.notify(`Cannot load extension ${path}: ${message}`);
            }
        }
        const all: DeckExtension[] = [
            ...builtinScripts(this.host),
            ...this.installed.extensions,
            ...this.host.registered,
        ];
        return [...new Map(all.map((item) => [item.id, item])).values()];
    }

    /** Names of installed themes, for `theme: …`. */
    themeNames(): string[] {
        // An empty deck knows everything that decks can use.
        return this.compile("Settings.md", "").themes.names();
    }

    /** Whether a change to a file can change a compiled note. */
    dependsOn(deck: string, file: string): boolean {
        const { themesDirectory, assetsDirectory, extensionsDirectory } =
            this.host.getSettings();
        return (
            deck === file ||
            this.cached.get(deck)?.deck.dependencies.has(file) === true ||
            [themesDirectory, assetsDirectory, extensionsDirectory].some(
                (folder) => folder !== "" && file.startsWith(`${folder}/`),
            )
        );
    }

    /** @param base Prefix of links to vault files: `/`, or empty in exports. */
    compile(path: string, text: string, base = "/"): CompiledNote {
        const key = [base, text].join("\0");
        const known = this.cached.get(path);
        if (known?.key === key) return known.deck;
        const { properties, body, offset } = splitFrontmatter(text, (yaml) =>
            this.host.parseYaml(yaml),
        );
        const deck: CompiledNote = {
            ...compileDeck({
                path,
                markdown: this.trim(body, properties),
                properties,
                base,
                host: this.host,
                settings: this.settings(),
                separators: (merged) => this.yaml.getSlideOptions(merged),
                extensions: this.extensions(),
                choices: this.choices(),
            }),
            firstLine: text.slice(0, offset).split("\n").length - 1,
        };
        this.cached.set(path, { key, deck });
        return deck;
    }

    private choices(): ExtensionChoices {
        const { extensions, extensionOptions } = this.host.getSettings();
        // Those of other plugins are on from the start.
        const added = this.host.registered.map(({ id }) => [id, true] as const);
        return {
            enabled: { ...Object.fromEntries(added), ...extensions },
            options: extensionOptions,
            trusted: builtinScripts(this.host).map(({ id }) => id),
        };
    }

    /** A separator at the very end does not start another slide. */
    private trim(markdown: string, properties: unknown): string {
        const options = this.yaml.getSlideOptions(properties);
        return this.host.markdownProcessor.trimEnding(markdown, options);
    }

    private settings(): CompilerSettings {
        const settings = this.host.getSettings();
        return {
            defaultTheme: settings.theme || DEFAULT_THEME,
            themesDirectory: settings.themesDirectory,
            componentsDirectory: settings.componentsDirectory,
            defaultsFile: settings.defaultsFile,
            citationsDirectory: settings.citationsDirectory,
            deckDefaults: {
                showGrid: settings.showGrid,
                footnotes: {
                    numbering: settings.footnoteNumbering,
                    footer: settings.footnoteFooter,
                },
                citations: {
                    style: settings.citationStyle,
                    authors: settings.referenceAuthors,
                },
            },
            liquidTags: settings.liquidTags,
            dateFormat: settings.dateFormat,
        };
    }
}

/** 0-based line in the note where a slide starts, and the reverse. */
export function lineOfSlide(
    deck: CompiledNote,
    h: number,
    v: number,
): number | null {
    const slide = deck.slides.find((item) => item.h === h && item.v === v);
    return slide ? slide.line + deck.firstLine : null;
}

export function slideAtLine(
    deck: CompiledNote,
    line: number,
): SlideInfo | undefined {
    const target = line - deck.firstLine;
    const best = deck.slides.findLast((slide) => slide.line <= target);
    // Slides from one include share a line. Show the first of them.
    return best
        ? deck.slides.find((slide) => slide.line === best.line)
        : deck.slides[0];
}
