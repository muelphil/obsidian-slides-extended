import {
    type App,
    type MarkdownPostProcessorContext,
    MarkdownRenderChild,
    MarkdownRenderer,
} from "obsidian";
import type { AuthoredNote } from "./authoring";
import { chipText, pillClass } from "./pill";

export interface ReadingViewOptions {
    app: App;
    open(path: string, text: string): AuthoredNote | null;
    showResults(): boolean;
}

/**
 * Obsidian drops comments and leaves `{{ }}` as it is. Sections that contain
 * either are rendered again, with results and labels in their place.
 */
export function readingView(options: ReadingViewOptions) {
    return async (
        element: HTMLElement,
        context: MarkdownPostProcessorContext,
    ): Promise<void> => {
        if (!options.showResults()) return;
        // Null while rendering a section again, which ends the recursion.
        const section = context.getSectionInfo(element);
        if (!section) return;
        const { text, lineStart, lineEnd } = section;
        const source = text
            .split("\n")
            .slice(lineStart, lineEnd + 1)
            .join("\n");
        if (!source.includes("<!--") && !source.includes("{{")) return;
        const note = options.open(context.sourcePath, text);
        if (!note) return;
        const markdown = withResults(source, lineStart, note);
        if (markdown === source) return;
        element.empty();
        const child = new MarkdownRenderChild(element);
        context.addChild(child);
        await MarkdownRenderer.render(
            options.app,
            markdown,
            element,
            context.sourcePath,
            child,
        );
    };
}

function withResults(
    source: string,
    firstLine: number,
    note: AuthoredNote,
): string {
    let result = "";
    let cursor = 0;
    for (const token of note.tokens(source)) {
        const raw = source.slice(token.start, token.end);
        const line =
            firstLine + source.slice(0, token.start).split("\n").length - 1;
        const inline = token.type === "value" || note.isInline(token.name);
        const chip = inline ? chipText(token, raw, note.previewAt(line)) : null;
        const failed = !chip || chip.error !== undefined;
        const label = failed ? raw.replace(/^<!--|-->$/g, "") : chip.text;
        const classes = failed
            ? token.type === "command"
                ? pillClass(token)
                : "se-value se-invalid"
            : `se-chip se-chip-${token.type}`;
        result += `${source.slice(cursor, token.start)}<span class="${classes}">${escapeHtml(label.trim())}</span>`;
        cursor = token.end;
    }
    return result + source.slice(cursor);
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/[[\]*_`{}]/g, (char) => `&#${char.charCodeAt(0)};`);
}
