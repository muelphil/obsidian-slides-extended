import type { DeckExtension } from "../core/extensions";
import type { ResourceHost } from "../core/types";

export interface InstalledExtension extends DeckExtension {
    /** Vault path of the script. */
    path: string;
}

export interface LoadResult {
    extensions: InstalledExtension[];
    errors: { path: string; message: string }[];
}

export interface ScriptHost {
    /** Paths of the scripts that come with the plugin. */
    builtinScripts(): string[];
    /** What the script at a path exports. */
    loadScript(path: string): unknown;
}

/** Scripts that come with the plugin. They are loaded to show their names. */
export function builtinScripts(host: ScriptHost): InstalledExtension[] {
    return host.builtinScripts().map((path) => {
        const id = extensionId(path);
        return { name: id, ...asExtension(host.loadScript(path)), id, path };
    });
}

/** Scripts in the extensions folder. This only lists files and runs nothing. */
export function extensionFiles(host: ResourceHost, folder: string): string[] {
    if (!folder) return [];
    return host
        .files()
        .filter((path) => path.startsWith(`${folder}/`) && path.endsWith(".js"))
        .sort();
}

/** Name and first comment of a script, read without running it. */
export function describeScript(
    host: ResourceHost,
    path: string,
): InstalledExtension {
    const text = host.readFile(path) ?? "";
    const comment = /^\s*(?:\/\*\*?([\s\S]*?)\*\/|((?:[ \t]*\/\/.*\r?\n?)+))/;
    const [, block, lines] = comment.exec(text) ?? [];
    const description = (block ?? lines ?? "")
        .replace(/^\s*(?:\/\/|\*)\s?/gm, "")
        .replace(/\s+/g, " ")
        .trim();
    return {
        id: extensionId(path),
        name: extensionId(path),
        description,
        path,
    };
}

/** The id under which a script is enabled, known without running it. */
export function extensionId(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1).replace(/\.js$/, "");
}

/**
 * Run the scripts that the user has enabled. They have the same rights as a
 * plugin, so nothing runs before that decision.
 */
export function loadExtensions(
    host: ResourceHost & ScriptHost,
    folder: string,
    enabled: Record<string, boolean>,
): LoadResult {
    const result: LoadResult = { extensions: [], errors: [] };
    for (const path of extensionFiles(host, folder)) {
        const id = extensionId(path);
        if (enabled[id] !== true) continue;
        try {
            const extension = asExtension(host.loadScript(path));
            result.extensions.push({ name: id, ...extension, id, path });
        } catch (error) {
            result.errors.push({ path, message: String(error) });
        }
    }
    return result;
}

function asExtension(exported: unknown): Partial<DeckExtension> {
    if (typeof exported !== "object" || exported === null) {
        throw new Error("The script must set module.exports to an object");
    }
    return exported;
}
