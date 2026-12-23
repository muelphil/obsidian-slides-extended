import type { CompiledNote } from "../platform/deckService";
import { lineOfSlide, slideAtLine } from "../platform/deckService";

export interface GridBox {
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface GridInsertion {
    /** 0-based line that the text goes in front of. */
    line: number;
    text: string;
    /** 0-based line for the cursor, between the markers. */
    cursor: number;
}

const SEPARATOR = /^---?\s*$/;

/** Text for a drawn area, placed on the slide it was drawn on. */
export function insertGrid(
    deck: CompiledNote,
    text: string,
    cursorLine: number,
    box: GridBox,
    slide: { h: number; v: number } | null,
): GridInsertion {
    const size = `drag="${Math.round(box.width)} ${Math.round(box.height)}"`;
    const place = `drop="${Math.round(box.left)} ${Math.round(box.top)}"`;
    // Keep to one style in a note that already uses tags.
    const tags = /<grid\s/.test(text) && !/<!--\s*grid\s/.test(text);
    const [open, close] = tags
        ? [`<grid ${size} ${place}>`, "</grid>"]
        : [`<!--grid ${size} ${place}-->`, "<!--grid-end-->"];
    const lines = text.split("\n");
    const line = targetLine(deck, lines, cursorLine, slide);
    // One blank line on each side.
    const before = lines[line - 1]?.trim() ? "\n" : "";
    const after = lines[line]?.trim() ? "\n" : "";
    return {
        line,
        text: `${before}${open}\n\n${close}\n${after}`,
        cursor: line + before.length + 1,
    };
}

function targetLine(
    deck: CompiledNote,
    lines: string[],
    cursorLine: number,
    slide: { h: number; v: number } | null,
): number {
    const current = slideAtLine(deck, cursorLine);
    if (!slide || (current?.h === slide.h && current.v === slide.v)) {
        return Math.max(cursorLine, deck.firstLine);
    }
    const start = lineOfSlide(deck, slide.h, slide.v) ?? cursorLine;
    const next = deck.slides.find((item) => item.line + deck.firstLine > start);
    if (!next) return lines.length;
    let line = next.line + deck.firstLine;
    while (line > start && !SEPARATOR.test(lines[line] ?? "")) line--;
    return line > start ? line : cursorLine;
}
