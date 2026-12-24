import type { Completion } from "../authoring/complete";
import type { Filters } from "../expression/evaluate";
import type { CitationIndex } from "../references/citations";
import type { ComponentSource } from "../resources/components";
import type { Library } from "../resources/library";
import { outsideCode, replaceOutsideCode } from "../syntax/replace";
import type { CompilerSettings, Dict, Report, ResourceHost } from "../types";
import { captions } from "./captions";
import { laser } from "./laser";

export interface ExtensionApi {
    host: ResourceHost;
    library: Library;
    settings: CompilerSettings;
    citations: CitationIndex;
    /** Vault path of the deck. */
    path: string;
    /** The deck's properties. */
    properties: Dict;
    /** Options from `extensions: {id: {…}}` in the deck or its defaults. */
    options: Dict;
    report: Report;
    text: typeof TEXT_TOOLS;
}

/** For extensions that change Markdown, but should leave code alone. */
export const TEXT_TOOLS = { outsideCode, replaceOutsideCode };

/**
 * Adds behavior without touching the compiler. Every part is optional, and an
 * error in one extension never stops the others.
 */
export interface DeckExtension {
    id: string;
    name: string;
    description?: string;
    /** Rewrite the deck's Markdown before anything is interpreted. */
    before?(markdown: string, api: ExtensionApi): string;
    /** Rewrite the finished Markdown, before it becomes HTML. */
    after?(markdown: string, api: ExtensionApi): string;
    components?: ComponentSource[];
    filters?(api: ExtensionApi): Filters;
    /**
     * Suggestions for text that ends at the cursor, outside of commands. The
     * editor asks when there is an `@` before the cursor.
     */
    complete?(before: string, api: ExtensionApi): Completion | null;
    /** Parts of the text that refer to a file, for the editor. */
    links?(markdown: string, api: ExtensionApi): FileLink[];
    /**
     * Runs in the presentation. It is sent there as text, so it can only use
     * its argument and browser APIs. Return a function that cleans up.
     */
    browser?: (context: BrowserContext) => (() => void) | undefined;
}

export interface FileLink {
    start: number;
    end: number;
    path: string | null;
}

/** What `browser` receives. Implemented in reveal-dist/plugin/runtime. */
export interface BrowserContext {
    /** The Reveal deck, see https://revealjs.com/api. */
    deck: { getRevealElement(): HTMLElement } & Record<string, unknown>;
    options: Dict;
    /** Called now and whenever the slide changes. */
    onSlide: (callback: (slide: HTMLElement) => void) => void;
    /** Bind a key. It is ignored while typing, and shown in the help. */
    onKey: (key: string, description: string, callback: () => void) => void;
}

export const BUILTIN_EXTENSIONS: DeckExtension[] = [captions, laser];

/** Extensions that a deck uses, with the options it sets for them. */
export function selectExtensions(
    available: DeckExtension[],
    enabledByDefault: Record<string, boolean>,
    choice: unknown,
): { extension: DeckExtension; options: Dict }[] {
    const deck = (choice ?? {}) as Record<string, unknown>;
    return available.flatMap((extension) => {
        const own = deck[extension.id];
        const enabled =
            own === undefined
                ? (enabledByDefault[extension.id] ?? false)
                : own !== false;
        // Notes come from anywhere, so they cannot enable installed code.
        const allowed =
            BUILTIN_EXTENSIONS.includes(extension) ||
            enabledByDefault[extension.id] === true;
        if (!enabled || !allowed) return [];
        const options =
            typeof own === "object" && own !== null ? (own as Dict) : {};
        return [{ extension, options }];
    });
}
