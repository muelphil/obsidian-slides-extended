import { blank, codeRanges } from "./ranges";

/** The text with spaces in place of code. Offsets stay the same. */
export function outsideCode(markdown: string): string {
    return blank(markdown, codeRanges(markdown));
}

/**
 * Replace matches of a pattern with the `d` flag, unless `masked` hides them.
 * The callback receives the groups as they are in the original text.
 */
export function replaceMasked(
    text: string,
    masked: string,
    pattern: RegExp,
    replace: (groups: (string | undefined)[]) => string | null,
): string {
    let result = "";
    let cursor = 0;
    for (const { indices } of masked.matchAll(pattern)) {
        if (!indices) throw new Error("The pattern needs the d flag");
        const groups = indices.map((range) => range && text.slice(...range));
        const replacement = replace(groups);
        if (replacement === null) continue;
        const [start, end] = indices[0];
        result += text.slice(cursor, start) + replacement;
        cursor = end;
    }
    return result + text.slice(cursor);
}

/** Replace matches outside code. */
export function replaceOutsideCode(
    markdown: string,
    pattern: RegExp,
    replace: (groups: (string | undefined)[]) => string | null,
): string {
    return replaceMasked(markdown, outsideCode(markdown), pattern, replace);
}
