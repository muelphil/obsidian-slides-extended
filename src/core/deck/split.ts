import { blank, fenceRanges } from "../syntax/ranges";

export interface Separators {
    separator: string;
    verticalSeparator: string;
    notesSeparator?: string;
}

export interface RawSlide {
    /** 0-based Reveal position. */
    h: number;
    v: number;
    source: string;
    /** Offset of `source` in the deck's Markdown. */
    offset: number;
    /** Separator that precedes the slide. Empty for the first one. */
    lead: string;
    /** Separator that precedes the slide's vertical group. */
    groupLead: string;
    /** Reveal's link to the slide. */
    href: string;
}

/** Split on separators outside code fences, keeping the original separators. */
export function splitSlides(
    markdown: string,
    { separator, verticalSeparator }: Separators,
): RawSlide[] {
    const masked = blank(markdown, fenceRanges(markdown));
    const slides: RawSlide[] = [];
    let h = 0;
    for (const group of cut(masked, separator, 0)) {
        let v = 0;
        for (const part of cut(group.text, verticalSeparator, group.offset)) {
            const end = part.offset + part.text.length;
            slides.push({
                h,
                v,
                source: markdown.slice(part.offset, end),
                offset: part.offset,
                lead: v === 0 ? group.lead : part.lead,
                groupLead: group.lead,
                href: "",
            });
            v++;
        }
        h++;
    }
    return slides;
}

/** Give the slides that are left their Reveal positions and links. */
export function renumber(slides: RawSlide[]): RawSlide[] {
    const groups = new Map<number, RawSlide[]>();
    for (const slide of slides) {
        const group = groups.get(slide.h);
        if (group) group.push(slide);
        else groups.set(slide.h, [slide]);
    }
    return [...groups.values()].flatMap((group, h) =>
        group.map((slide, v) => ({
            ...slide,
            h,
            v,
            lead: v > 0 ? slide.lead : h > 0 ? slide.groupLead : "",
            href: v > 0 ? `#/${h}/${v}` : `#/${h}`,
        })),
    );
}

export function joinSlides(slides: { lead: string; text: string }[]): string {
    return slides.map(({ lead, text }) => lead + text).join("");
}

/** Speaker notes start at a line that begins with the notes separator. */
export function notesPattern(notesSeparator = "note:"): string {
    return `^[ \\t]*(?:${notesSeparator})`;
}

export function splitNotes(
    source: string,
    notesSeparator?: string,
): { body: string; marker: string; notes: string } {
    const masked = blank(source, fenceRanges(source));
    const match = new RegExp(notesPattern(notesSeparator), "im").exec(masked);
    if (!match) return { body: source, marker: "", notes: "" };
    const end = match.index + match[0].length;
    return {
        body: source.slice(0, match.index),
        marker: source.slice(match.index, end),
        notes: source.slice(end),
    };
}

function cut(text: string, separator: string, base: number) {
    const parts: { text: string; offset: number; lead: string }[] = [];
    let cursor = 0;
    let lead = "";
    if (separator) {
        for (const match of text.matchAll(new RegExp(separator, "gmi"))) {
            if (match[0] === "") continue;
            parts.push({
                text: text.slice(cursor, match.index),
                offset: base + cursor,
                lead,
            });
            cursor = match.index + match[0].length;
            lead = match[0];
        }
    }
    parts.push({ text: text.slice(cursor), offset: base + cursor, lead });
    return parts;
}

/** Rules from templates must not be read as slide breaks. */
export function neutralizeSeparators(
    text: string,
    { separator, verticalSeparator }: Separators,
): string {
    const masked = blank(text, fenceRanges(text));
    let result = "";
    let cursor = 0;
    const pattern = [separator, verticalSeparator].filter(Boolean).join("|");
    if (!pattern) return text;
    for (const match of masked.matchAll(new RegExp(pattern, "gmi"))) {
        if (match[0] === "") continue;
        result += `${text.slice(cursor, match.index)}\n\n***\n\n`;
        cursor = match.index + match[0].length;
    }
    return result + text.slice(cursor);
}
