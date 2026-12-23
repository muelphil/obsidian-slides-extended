import { blank, codeRanges } from "../syntax/ranges";

/** Replace matches outside code. The callback receives the original text. */
export function replaceOutsideCode(
    markdown: string,
    pattern: RegExp,
    replace: (match: RegExpMatchArray) => string | null,
): string {
    const masked = blank(markdown, codeRanges(markdown));
    let result = "";
    let cursor = 0;
    for (const match of masked.matchAll(pattern)) {
        const end = match.index + match[0].length;
        const replacement = replace(match);
        if (replacement === null) continue;
        result += markdown.slice(cursor, match.index) + replacement;
        cursor = end;
    }
    return result + markdown.slice(cursor);
}
