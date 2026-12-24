import type { Library } from "../resources/library";
import { blank, codeRanges } from "../syntax/ranges";
import { isDict } from "../types";

const COMMENT = /<!--\s*(?:end-?|\/)?([a-z][\w-]*?)(?:-?end)?(?=\s|-->)/gi;
const MEDIA =
    /\[\[([^\]|#{}]+\.(?:png|jpe?g|gif|webp|svg|bmp|mp4|webm|mov|mp3|wav|ogg|m4a))(?:\|[^\]]*)?\]\]/gi;
const CHART = /^(`{3,}|~{3,})[ \t]*chart[ \t]*\r?\n([\s\S]*?)^\1/gm;

/** Mistakes that leave a gap on the slide, and nothing else to notice. */
export function findMistakes(
    markdown: string,
    commands: string[],
    library: Library,
    path: string,
): string[] {
    const text = blank(markdown, codeRanges(markdown));
    return [
        ...unique(text, COMMENT).flatMap((name) => {
            const meant = !commands.includes(name) && similar(name, commands);
            return meant
                ? [`<!--${name}--> is no command. Did you mean “${meant}”?`]
                : [];
        }),
        ...unique(text, MEDIA)
            .filter((link) => !isUrl(link) && !library.resolve(link, path))
            .map((link) => `File "${link}" was not found`),
        ...[...markdown.matchAll(CHART)].flatMap(([, , source]) => {
            const problem = chartProblem(source, library);
            return problem ? [`Chart: ${problem}`] : [];
        }),
    ];
}

/** The name that differs in one letter, or in the order of two. */
export function similar(name: string, known: string[]): string | undefined {
    return known.find((other) => {
        if (Math.min(name.length, other.length) < 4) return false;
        let start = 0;
        while (start < name.length && name[start] === other[start]) start++;
        let end = 0;
        const longest = Math.min(name.length, other.length) - start;
        while (end < longest && name.at(-end - 1) === other.at(-end - 1)) end++;
        const [a, b] = [name, other].map((text) =>
            text.slice(start, text.length - end),
        );
        const swapped = a.length === 2 && a === [...b].reverse().join("");
        return swapped || Math.max(a.length, b.length) === 1;
    });
}

function chartProblem(source: string, library: Library): string | null {
    try {
        const chart = library.host.parseYaml(source);
        if (!isDict(chart)) return "has no data";
        const missing = ["type", "labels", "series"].filter(
            (key) => !chart[key],
        );
        return missing.length > 0
            ? `“${missing.join("”, “")}” is missing`
            : null;
    } catch (error) {
        return error instanceof Error
            ? error.message.split("\n")[0]
            : String(error);
    }
}

function isUrl(link: string): boolean {
    return /^[a-z]+:/i.test(link);
}

/** First groups of all matches, each once. */
function unique(text: string, pattern: RegExp): string[] {
    return [...new Set([...text.matchAll(pattern)].map((match) => match[1]))];
}
