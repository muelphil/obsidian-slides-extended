import type { MetadataCache } from "obsidian";
import type { SlidesPlusPlugin } from "../slidesPlus-Plugin";

/** Not in Obsidian's public API, so it can be missing. */
interface PropertyValues {
    getFrontmatterPropertyValuesForKey?: (key: string) => string[];
}

/**
 * Obsidian suggests each value that any note has for a property. For `theme`,
 * that leaves out unused themes and contains old names, so suggest what is
 * installed instead.
 */
export function suggestThemes(plugin: SlidesPlusPlugin): void {
    const cache: MetadataCache & PropertyValues = plugin.app.metadataCache;
    const original = cache.getFrontmatterPropertyValuesForKey;
    if (typeof original !== "function") return;
    let isActive = true;
    const replacement = (key: string) =>
        isActive && key === "theme"
            ? plugin.obsidianUtils.decks.themeNames()
            : (original.call(cache, key) as string[]);
    cache.getFrontmatterPropertyValuesForKey = replacement;
    plugin.register(() => {
        // Another plugin may have replaced it after this one.
        isActive = false;
        if (cache.getFrontmatterPropertyValuesForKey === replacement) {
            cache.getFrontmatterPropertyValuesForKey = original;
        }
    });
}
