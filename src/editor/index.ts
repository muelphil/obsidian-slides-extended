import type { SlidesPlusPlugin } from "../slidesPlus-Plugin";
import { openNote } from "./authoring";
import { livePreview } from "./livePreview";
import { fileOpener } from "./openFile";
import { readingView } from "./readingView";
import { SlideSuggest } from "./suggest";
import { suggestThemes } from "./themeProperty";

/** Support for slide syntax in Obsidian's editor and Reading View. */
export function registerAuthoring(plugin: SlidesPlusPlugin): void {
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
    suggestThemes(plugin);
    plugin.registerEditorSuggest(
        new SlideSuggest(plugin.app, {
            open,
            enabled: () => plugin.settings.autoComplete !== "never",
        }),
    );
}
