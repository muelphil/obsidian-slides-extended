import type { DeckExtension } from "../core/extensions";
import type { ResourceHost, SourceFile } from "../core/types";

export interface InstalledExtension extends DeckExtension {
    /** Vault path of the script. */
    path: string;
}

export interface LoadResult {
    extensions: InstalledExtension[];
    errors: { path: string; message: string }[];
}

/** Scripts that come with the plugin. They are read to show their names. */
export function builtinScripts(host: {
    builtinScripts(): SourceFile[];
}): InstalledExtension[] {
    return host.builtinScripts().map(({ path, text }) => {
        const id = extensionId(path);
        return { name: id, ...evaluateScript(text), id, path };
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

/** The id under which a script is enabled, known without running it. */
export function extensionId(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1).replace(/\.js$/, "");
}

/**
 * Run the scripts that the user has enabled. They have the same rights as a
 * plugin, so nothing runs before that decision.
 */
export function loadExtensions(
    host: ResourceHost,
    folder: string,
    enabled: Record<string, boolean>,
): LoadResult {
    const result: LoadResult = { extensions: [], errors: [] };
    for (const path of extensionFiles(host, folder)) {
        const id = extensionId(path);
        if (enabled[id] !== true) continue;
        try {
            const extension = evaluateScript(host.readFile(path) ?? "");
            result.extensions.push({ name: id, ...extension, id, path });
        } catch (error) {
            result.errors.push({ path, message: String(error) });
        }
    }
    return result;
}

function evaluateScript(source: string): Partial<DeckExtension> {
    const module: { exports: unknown } = { exports: {} };
    new Function("module", "exports", source)(module, module.exports);
    if (typeof module.exports !== "object" || module.exports === null) {
        throw new Error("The script must set module.exports to an object");
    }
    return module.exports as Partial<DeckExtension>;
}
