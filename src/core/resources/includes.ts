import { blank, codeRanges } from "../syntax/ranges";
import type { Report } from "../types";
import type { Library } from "./library";

const EMBED = /!\[\[([^\]|#]*)(#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;
const OTHER_MEDIA =
    /\.(?!md$)[a-z0-9]{2,8}$|^(?:https?|file|app|data|icon):|\.excalidraw/i;

export interface Expanded {
    text: string;
    /** Line in the deck for each line of `text`. */
    lines: number[];
}

/** Replace `![[Note]]` and `![[Note#Section]]` with the note's text. */
export function expandIncludes(
    markdown: string,
    from: string,
    library: Library,
    report: Report,
    stack: string[] = [from],
): Expanded {
    const masked = blank(markdown, codeRanges(markdown));
    const result: Expanded = { text: "", lines: [0] };
    let cursor = 0;
    let line = 0;
    /** Text from the deck advances the line. Included text does not. */
    const append = (text: string, advances: boolean) => {
        result.text += text;
        for (
            let i = text.indexOf("\n");
            i >= 0;
            i = text.indexOf("\n", i + 1)
        ) {
            if (advances) line++;
            result.lines.push(line);
        }
    };
    for (const match of masked.matchAll(EMBED)) {
        const [raw, link, subpath = ""] = match;
        if (OTHER_MEDIA.test(link.trim())) continue;
        const text = include(link.trim(), subpath);
        if (text === null) continue;
        append(markdown.slice(cursor, match.index), true);
        append(text, false);
        cursor = match.index + raw.length;
    }
    append(markdown.slice(cursor), true);
    return result;

    function include(link: string, subpath: string): string | null {
        const path = link === "" ? from : library.resolve(link, from);
        if (!path) {
            report(`Note "${link}" was not found`, "error", from);
            return null;
        }
        if (!path.endsWith(".md")) return null;
        const key = path + subpath;
        if (stack.includes(key)) {
            report(`"${key}" includes itself`, "error", from);
            return "";
        }
        const text = library.section(path, subpath);
        if (text === null) {
            report(`"${path}" has no section "${subpath}"`, "error", from);
            return null;
        }
        return expandIncludes(text.trim(), path, library, report, [
            ...stack,
            key,
        ]).text;
    }
}
