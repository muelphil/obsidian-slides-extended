import type { Completion } from "./authoring/complete";
import type { Filters } from "./expression/evaluate";
import type { CitationIndex } from "./references/citations";
import type { ComponentSource } from "./resources/components";
import type { Library } from "./resources/library";
import { outsideCode, replaceOutsideCode } from "./syntax/replace";
import {
    type CompilerSettings,
    type Dict,
    isDict,
    type Report,
    type ResourceHost,
} from "./types";

export interface ExtensionApi {
    host: ResourceHost;
    library: Library;
    settings: CompilerSettings;
    citations: CitationIndex;
    /** Vault path of the deck. */
    path: string;
    /** The deck's properties. */
    properties: Dict;
    /** From the settings, and `extensions: {id: {…}}` in the deck. */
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
    /** Options that people can change in the settings of Slides++. */
    settings?: ExtensionSetting[];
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
    /**
     * Run `browser` in the speaker view, too, where `context.speaker` is true:
     * for the current slide, or in the window around it.
     */
    speaker?: boolean | "window";
    /** CSS for what `browser` adds to the page. */
    styles?: string;
    /** Whether data that `browser` saves is kept in a file next to the deck. */
    stores?(options: Dict): boolean;
}

/** One row in the settings. Its `id` is the name of the option. */
export type ExtensionSetting = {
    id: string;
    name: string;
    description?: string;
} & (
    | { type: "toggle"; default: boolean }
    | { type: "text"; default: string }
    | { type: "number"; default: number; min?: number; max?: number }
    | { type: "color"; default: string }
    /** `options` has a label for each value. */
    | { type: "dropdown"; default: string; options: Record<string, string> }
);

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
    /** All slides in order, with the headings above and on each of them. */
    slides: {
        index: number;
        h: number;
        v: number;
        headings: { level: number; title: string }[];
    }[];
    /** Called now and whenever the slide changes. */
    onSlide: (callback: (slide: HTMLElement) => void) => void;
    /** Bind a key. It is ignored while typing, and shown in the help. */
    onKey: (key: string, description: string, callback: () => void) => void;
    /**
     * Add a button to the toolbar. `icon` has the paths of a 24 px SVG. With a
     * `description`, it is a large one in the window of the speaker view.
     */
    addButton: (button: {
        icon: string;
        label: string;
        key?: string;
        description?: string;
        onClick: () => void;
    }) => HTMLElement | null;
    /** The page is being printed. Nothing can be clicked. */
    printing: boolean;
    /** This is the speaker view. In its window, `deck` can only do little. */
    speaker: boolean;
    /** Show a short message. */
    notify: (text: string) => void;
    /** Talk to the same extension in the audience window or speaker view. */
    send: (data: unknown) => void;
    onMessage: (callback: (data: unknown) => void) => void;
    /** Address of the server, or null in an exported deck. */
    live: string | null;
    /** What `save` was called with last, also in an earlier session. */
    data: unknown;
    save: (data: unknown) => void;
}

/** What the user has chosen in the settings. */
export interface ExtensionChoices {
    /** Extensions that are on unless a deck turns them off. */
    enabled?: Record<string, boolean>;
    /** Options, by extension. A deck can set others. */
    options?: Record<string, Dict>;
    /** Ids that decks may turn on, because they come with the plugin. */
    trusted?: string[];
}

/** Extensions that a deck uses, with their options. */
export function selectExtensions(
    available: DeckExtension[],
    { enabled = {}, options = {}, trusted = [] }: ExtensionChoices,
    choice: unknown,
): { extension: DeckExtension; options: Dict }[] {
    const deck = isDict(choice) ? choice : {};
    return available.flatMap((extension) => {
        const { id, settings = [] } = extension;
        const own = deck[id];
        // Notes come from anywhere, so they cannot enable installed code.
        const allowed = trusted.includes(id) || enabled[id] === true;
        if (!allowed || !(own === undefined ? enabled[id] : own !== false)) {
            return [];
        }
        const defaults = settings.map((item) => [item.id, item.default]);
        return [
            {
                extension,
                options: {
                    ...(Object.fromEntries(defaults) as Dict),
                    ...options[id],
                    ...(isDict(own) ? own : {}),
                },
            },
        ];
    });
}
