/** Everything the compiler needs from its surroundings. Implemented by the plugin and the CLI. */
export interface ResourceHost {
    /** Vault-relative paths (forward slashes) of all files. */
    files(): string[];
    /** Text of a vault-relative file, or null. */
    readFile(path: string): string | null;
    parseYaml(text: string): unknown;
    /** Format a date with Moment tokens. Returns null for invalid dates. */
    formatDate(value: unknown, format: string): string | null;
    /** Component notes that come with the engine. */
    builtins(): SourceFile[];
    /** Paths of themes that come with the engine. `readFile` can read them. */
    builtinThemes(): string[];
    /** Whether a deck can use this name as a stylesheet, instead of a theme. */
    hasStylesheet(name: string, deck: string): boolean;
}

export interface SourceFile {
    path: string;
    text: string;
}

export type Dict = Record<string, unknown>;

export interface CompilerSettings {
    /** Theme of decks that do not name one. */
    defaultTheme: string;
    themesDirectory: string;
    componentsDirectory: string;
    defaultsFile: string;
    /** Folder that citations resolve in. Empty means the whole vault. */
    citationsDirectory: string;
    /** Lowest layer of deck properties, such as `footnotes` and `citations`. */
    deckDefaults?: Dict;
    /** Understand `{% if %}` as well as `<!--if-->`. */
    liquidTags?: boolean;
    /** Moment format of dates that are printed without one. */
    dateFormat?: string;
}

export type Severity = "error" | "warning";

export interface Diagnostic {
    severity: Severity;
    message: string;
    /** File the problem is in, when it is not the deck itself. */
    file?: string;
    /** 1-based slide number. */
    slide?: number;
}

export type Report = (
    message: string,
    severity?: Severity,
    file?: string,
) => void;

/** Plain objects only. Dates and class instances are values. */
export function isDict(value: unknown): value is Dict {
    if (typeof value !== "object" || value === null) return false;
    const prototype = Object.getPrototypeOf(value) as object | null;
    return prototype === null || prototype.constructor?.name === "Object";
}

/** Merge objects recursively. Later layers win, lists are replaced. */
export function mergeLayers(...layers: unknown[]): Dict {
    const result: Dict = {};
    for (const layer of layers) {
        if (!isDict(layer)) continue;
        for (const [key, value] of Object.entries(layer)) {
            if (value === undefined || key === "__proto__") continue;
            result[key] =
                isDict(value) && isDict(result[key])
                    ? mergeLayers(result[key], value)
                    : value;
        }
    }
    return result;
}

/** Text form of a value inside Markdown. */
export function toText(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (Array.isArray(value)) return value.map(toText).join(", ");
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === "object") return JSON.stringify(value);
    return `${value as string}`;
}
