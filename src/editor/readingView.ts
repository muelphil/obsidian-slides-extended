import {
    type App,
    type MarkdownPostProcessorContext,
    MarkdownRenderChild,
    MarkdownRenderer,
} from "obsidian";
import type { FileLink } from "../core/extensions";
import { attributeText } from "../core/render/attributes";
import type { AuthoredNote, Mark } from "./authoring";
import type { OpenFile } from "./openFile";
import { chipText, linkAttributes, openLink, pillClass } from "./pill";

export interface ReadingViewOptions {
    app: App;
    open(path: string, text: string): AuthoredNote | null;
    showResults(): boolean;
    openFile: OpenFile;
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
        const lines = text.split("\n");
        const source = lines.slice(lineStart, lineEnd + 1).join("\n");
        if (!/<!--|\{\{|\[[^\]]*@/.test(source)) return;
        const note = options.open(context.sourcePath, text);
        if (!note) return;
        const start = lines.slice(0, lineStart).join("\n").length;
        const from = lineStart === 0 ? 0 : start + 1;
        const markdown = withResults(text, from, from + source.length, note);
        if (markdown === source) return;
        element.empty();
        const child = new MarkdownRenderChild(element);
        context.addChild(child);
        element.addEventListener("click", (event) => {
            openLink(event, options.openFile);
        });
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
    text: string,
    from: number,
    to: number,
    note: AuthoredNote,
): string {
    // Marks of the whole note, because loops can span sections.
    const parts = [
        ...note.marks(text).map((mark) => ({
            ...mark,
            html: () => markHtml(text, mark, note),
        })),
        ...note.textLinks(text).map((link) => ({
            ...link,
            html: () => linkHtml(text, link),
        })),
    ]
        .filter(({ start, end }) => start >= from && end <= to)
        .sort((a, b) => a.start - b.start);
    return replaceParts(text, from, to, parts);
}

function replaceParts(
    text: string,
    from: number,
    to: number,
    parts: { start: number; end: number; html: () => string }[],
    keep: (text: string) => string = (part) => part,
): string {
    let result = "";
    let cursor = from;
    for (const { start, end, html } of parts) {
        if (start < cursor) continue;
        result += keep(text.slice(cursor, start)) + html();
        cursor = end;
    }
    return result + keep(text.slice(cursor, to));
}

function markHtml(text: string, mark: Mark, note: AuthoredNote): string {
    const raw = text.slice(mark.start, mark.end);
    const line = text.slice(0, mark.start).split("\n").length - 1;
    const inline = mark.type === "value" || note.isInline(mark.name);
    const chip = inline ? chipText(mark, raw, note.previewAt(line)) : null;
    if (chip && chip.error === undefined) {
        const path = note.subjectOf(mark, line);
        const classes = `se-chip se-chip-${mark.type}`;
        return element(classes, escapeHtml(chip.text), path);
    }
    if (mark.type === "value") {
        const classes = `se-value${chip ? " se-invalid" : ""}`;
        return element(classes, escapeHtml(raw));
    }
    const links = note.linksOf(mark, line).map((link) => ({
        ...link,
        html: () => linkHtml(text, link),
    }));
    const label = replaceParts(
        text,
        mark.start + "<!--".length,
        mark.end - "-->".length,
        links,
        escapeHtml,
    );
    return element(pillClass(mark), label.trim());
}

function linkHtml(text: string, { start, end, path }: FileLink): string {
    return element("", escapeHtml(text.slice(start, end)), path);
}

function element(classes: string, html: string, path: string | null = null) {
    const link = path === null ? {} : linkAttributes(path);
    const attributes = attributeText({
        ...link,
        class: [classes, link.class].filter(Boolean).join(" "),
    });
    return `<span ${attributes}>${html}</span>`;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/[[\]*_`{}]/g, (char) => `&#${char.charCodeAt(0)};`);
}
