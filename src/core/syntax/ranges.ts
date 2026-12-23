export interface Range {
    start: number;
    end: number;
}

const FENCE = /^[ \t>]*(`{3,}|~{3,})[^\r\n]*$/gm;
const INLINE_CODE = /(?<!`)(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g;

/** Fenced code blocks. An unclosed fence runs to the end of the text. */
export function fenceRanges(text: string): Range[] {
    const ranges: Range[] = [];
    FENCE.lastIndex = 0;
    for (let open = FENCE.exec(text); open; open = FENCE.exec(text)) {
        const marker = open[1];
        const close = new RegExp(
            `^[ \\t>]*${marker[0]}{${marker.length},}[ \\t]*$`,
            "gm",
        );
        close.lastIndex = open.index + open[0].length + 1;
        const match = close.exec(text);
        const end = match ? match.index + match[0].length : text.length;
        ranges.push({ start: open.index, end });
        FENCE.lastIndex = end;
    }
    return ranges;
}

/** Fenced and inline code: text that must never be interpreted. */
export function codeRanges(text: string): Range[] {
    const fences = fenceRanges(text);
    const masked = blank(text, fences);
    const inline: Range[] = [];
    for (const match of masked.matchAll(INLINE_CODE)) {
        // Inline code cannot cross a blank line.
        if (/\n[ \t]*\n/.test(match[0])) continue;
        inline.push({ start: match.index, end: match.index + match[0].length });
    }
    return [...fences, ...inline].sort((a, b) => a.start - b.start);
}

/** LaTeX, where `{{` is ordinary grouping. */
export function mathRanges(text: string): Range[] {
    const pattern = /\$\$[\s\S]+?\$\$|(?<![\\$\w])\$(?=\S)[^$\n]*?\S\$(?!\d)/g;
    return [...text.matchAll(pattern)].map((match) => ({
        start: match.index,
        end: match.index + match[0].length,
    }));
}

/** Replace ranges with spaces, keeping offsets and line breaks. */
export function blank(text: string, ranges: Range[]): string {
    let result = "";
    let cursor = 0;
    for (const { start, end } of ranges) {
        if (start < cursor) continue;
        result +=
            text.slice(cursor, start) +
            text.slice(start, end).replace(/[^\r\n]/g, " ");
        cursor = end;
    }
    return result + text.slice(cursor);
}
