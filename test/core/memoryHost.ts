import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { type CompiledDeck, compileDeck } from "../../src/core/compile";
import type {
    DeckExtension,
    ExtensionChoices,
} from "../../src/core/extensions";
import type { CompilerSettings, ResourceHost } from "../../src/core/types";
import { builtinScripts } from "../../src/platform/extensionLoader";
import { loadModule } from "../../src/platform/modules";

const pluginFiles = (folder: string) =>
    readdirSync(folder).map((name) => ({
        path: `.obsidian/plugins/slides-plus/${folder}/${name}`,
        text: readFileSync(`${folder}/${name}`, "utf-8"),
    }));
const BUILTINS = pluginFiles("components");
const THEMES = readdirSync("builtin-themes", {
    recursive: true,
    encoding: "utf-8",
}).map((name) => `builtin-themes/${name.replaceAll("\\", "/")}`);
/** Everything that a new installation has. */
export const EXTENSIONS: DeckExtension[] = builtinScripts({
    builtinScripts: () => readdirSync("extensions"),
    loadScript: (name) => loadModule(resolve("extensions", name)),
});

export class MemoryHost implements ResourceHost {
    constructor(private readonly contents: Record<string, string>) {}
    files = () => Object.keys(this.contents);
    builtins = () => BUILTINS;
    builtinThemes = () => THEMES;
    hasStylesheet = (name: string) => name.endsWith(".css");
    readFile = (path: string) =>
        this.contents[path] ??
        (path.startsWith("builtin-themes/")
            ? readFileSync(path, "utf-8")
            : null);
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
        choices?: ExtensionChoices;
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
        extensions: options.extensions ?? EXTENSIONS,
        choices: options.choices ?? {
            enabled: Object.fromEntries(
                (options.extensions ?? EXTENSIONS).map(({ id }) => [id, true]),
            ),
        },
    });
}

/** Slide bodies without the generated slide annotation. */
export function bodies(deck: CompiledDeck): string[] {
    return deck.markdown
        .split(/<!-- \.slide:.*-->\n/)
        .slice(1)
        .map((slide) => slide.replace(/\n--?-\n?$/, "").trim());
}
