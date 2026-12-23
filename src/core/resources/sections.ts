import { blank, fenceRanges } from "../syntax/ranges";

/** Obsidian ignores punctuation that is not allowed in links. */
const comparable = (heading: string) =>
    heading
        .replace(/[#|^\\:]|%%|\[\[|\]\]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();

/** Text below `Heading`, `Heading#Subheading` or `^block-id`. */
export function extractSection(body: string, subpath: string): string | null {
    const target = subpath.replace(/^#/, "");
    if (target.startsWith("^")) return extractBlock(body, target.slice(1));

    let section: string | null = body;
    for (const heading of target.split("#").filter(Boolean)) {
        section = section && extractHeading(section, heading);
    }
    return section;
}

function extractHeading(body: string, heading: string): string | null {
    const masked = blank(body, fenceRanges(body));
    const headings = [...masked.matchAll(/^ {0,3}(#{1,6})[ \t]+(.*)$/gm)];
    const wanted = comparable(heading);
    const start = headings.findIndex(
        (match) =>
            comparable(match[2].replace(/[ \t]#+[ \t]*$/, "")) === wanted,
    );
    if (start === -1) return null;
    const level = headings[start][1].length;
    const next = headings
        .slice(start + 1)
        .find((match) => match[1].length <= level);
    return body.slice(headings[start].index, next?.index).trimEnd();
}

function extractBlock(body: string, id: string): string | null {
    const marker = new RegExp(
        `(?:^|\\s)\\^${id.replace(/[^\w-]/g, "")}[ \\t]*$`,
    );
    const lines = body.split("\n");
    let end = lines.findIndex((line) => marker.test(line.trimEnd()));
    if (end === -1) return null;
    // An id on its own line belongs to the block above it.
    if (lines[end].trim() === `^${id}`) {
        end--;
        while (end > 0 && lines[end].trim() === "") end--;
    }
    if (/^\s*(?:[-*+]|\d+[.)])\s/.test(lines[end])) {
        return lines[end].replace(marker, "").trim();
    }
    let start = end;
    while (start > 0 && lines[start - 1].trim() !== "") start--;
    return lines
        .slice(start, end + 1)
        .join("\n")
        .replace(marker, "");
}
