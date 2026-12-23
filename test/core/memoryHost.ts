import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { type CompiledDeck, compileDeck } from "../../src/core/compile";
import {
    BUILTIN_EXTENSIONS,
    type DeckExtension,
} from "../../src/core/extensions";
import type { CompilerSettings, ResourceHost } from "../../src/core/types";

const BUILTINS = readdirSync("components").map((name) => ({
    path: `.obsidian/plugins/slides-extended/components/${name}`,
    text: readFileSync(`components/${name}`, "utf-8"),
}));

export class MemoryHost implements ResourceHost {
    constructor(private readonly contents: Record<string, string>) {}
    files = () => Object.keys(this.contents);
    builtins = () => BUILTINS;
    readFile = (path: string) => this.contents[path] ?? null;
    parseYaml = (text: string) => parse(text);
    formatDate(value: unknown, format: string): string | null {
        const date = value instanceof Date ? value : new Date(String(value));
        if (Number.isNaN(date.getTime())) return null;
        return format
            .replace("YYYY", String(date.getUTCFullYear()))
            .replace("MM", String(date.getUTCMonth() + 1).padStart(2, "0"))
            .replace("DD", String(date.getUTCDate()).padStart(2, "0"));
    }
}

export const SETTINGS: CompilerSettings = {
    defaultTheme: "",
    themesDirectory: "Themes",
    componentsDirectory: "Components",
    defaultsFile: "",
    citationsDirectory: "",
};

export function compile(
    markdown: string,
    options: {
        properties?: Record<string, unknown>;
        files?: Record<string, string>;
        settings?: Partial<CompilerSettings>;
        extensions?: DeckExtension[];
        enabled?: Record<string, boolean>;
    } = {},
): CompiledDeck {
    return compileDeck({
        path: "Deck.md",
        base: "/",
        markdown,
        properties: options.properties ?? {},
        host: new MemoryHost({ "Deck.md": markdown, ...options.files }),
        settings: { ...SETTINGS, ...options.settings },
        separators: () => ({
            separator: "\r?\n---\r?\n",
            verticalSeparator: "\r?\n--\r?\n",
        }),
        extensions: options.extensions,
        enabled:
            options.enabled ??
            Object.fromEntries(
                (options.extensions ?? BUILTIN_EXTENSIONS).map(({ id }) => [
                    id,
                    true,
                ]),
            ),
    });
}

/** Slide bodies without the generated slide annotation. */
export function bodies(deck: CompiledDeck): string[] {
    return deck.markdown
        .split(/<!-- \.slide:.*-->\n/)
        .slice(1)
        .map((slide) => slide.replace(/\n--?-\n?$/, "").trim());
}
