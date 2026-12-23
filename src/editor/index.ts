import type { SlidesExtendedPlugin } from "../slidesExtended-Plugin";
import { openNote } from "./authoring";
import { livePreview } from "./livePreview";
import { fileOpener } from "./openFile";
import { readingView } from "./readingView";
import { SlideSuggest } from "./suggest";

/** Support for slide syntax in Obsidian's editor and Reading View. */
export function registerAuthoring(plugin: SlidesExtendedPlugin): void {
    const open = (path: string, text: string) =>
        openNote(plugin.obsidianUtils, path, text);
    const showResults = () => plugin.settings.editorPreviews;
    const openFile = fileOpener(plugin.app, () => plugin.obsidianUtils);
    plugin.registerEditorExtension(
        livePreview({ open, showResults, openFile }),
    );
    plugin.registerMarkdownPostProcessor(
        readingView({ app: plugin.app, open, showResults, openFile }),
    );
    plugin.registerEditorSuggest(
        new SlideSuggest(plugin.app, {
            open,
            enabled: () => plugin.settings.autoComplete !== "never",
        }),
    );
}
