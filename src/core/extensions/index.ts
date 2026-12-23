import type { Filters } from "../expression/evaluate";
import type { ComponentSource } from "../resources/components";
import type { Library } from "../resources/library";
import type { CompilerSettings, Report, ResourceHost } from "../types";

export interface ExtensionApi {
    host: ResourceHost;
    library: Library;
    settings: CompilerSettings;
    /** Vault path of the deck. */
    path: string;
    report: Report;
}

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
}
