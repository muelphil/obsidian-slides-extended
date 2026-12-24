import { linkText } from "../expression/filters";
import { blank, codeRanges } from "../syntax/ranges";

export interface SourceHeading {
    level: number;
    title: string;
}

export interface Heading extends SourceHeading {
    id: string;
    /** 1-based position among headings of this level in the deck. */
    index: number;
    /** 1-based position below its parent. */
    number: number;
    /** 1-based slide number, and Reveal link to it. */
    slide: number;
    href: string;
    /** Nearest heading one level up. */
    parent: Heading | null;
    children: Heading[];
}

/** A heading as seen from one slide. */
export interface ActiveHeading extends Heading {
    /** 1 on the slide that introduces it, then 2, 3, … */
    position: number;
    /** Slides since it was introduced. Always `position - 1`. */
    age: number;
    /** Number of slides it covers. */
    span: number;
}

export interface LevelView {
    current: ActiveHeading | null;
    count: number;
    items: (Heading & { active: boolean; past: boolean })[];
    /** Headings that share the current parent, e.g. all H3s of this H2. */
    siblings: (Heading & { active: boolean; past: boolean })[];
}

export type HeadingView = Record<string, LevelView>;

export interface HeadingSlide {
    href: string;
    headings: SourceHeading[];
    /** Level from which headings stop applying, from `clear="h3"`. */
    clear: number | null;
}

const HEADING = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/gm;
export const LEVELS = [1, 2, 3, 4, 5, 6];

export function findHeadings(source: string): SourceHeading[] {
    const masked = blank(source, codeRanges(source)).replace(
        /<!--[\s\S]*?-->/g,
        (comment) => comment.replace(/[^\n]/g, " "),
    );
    return [...masked.matchAll(HEADING)].map((match) => ({
        level: match[1].length,
        // Read the title from the source so inline code survives.
        title: plainText(
            source
                .slice(match.index, match.index + match[0].length)
                .replace(/^\s*#+\s*|\s*#*\s*$/g, ""),
        ),
    }));
}

/** Heading text without Markdown, HTML or comments. */
export function plainText(markdown: string): string {
    return linkText(
        markdown.replace(
            // Numbers of footnotes are not part of a title.
            /<sup class="se-ref"[\s\S]*?<\/sup>|<!--[\s\S]*?-->|<[^>]+>/g,
            "",
        ),
    )
        .replace(/(\*\*|__|~~|==)(.+?)\1/g, "$2")
        .replace(/(?<![\w*])\*([^*]+)\*(?![\w*])/g, "$1")
        .replace(/(?<!\w)_([^_]+)_(?!\w)/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\s+/g, " ")
        .trim();
}

export function slugify(title: string, used: Set<string>): string {
    const base =
        title
            .toLowerCase()
            .normalize("NFKD")
            .replace(/\p{M}/gu, "")
            .replace(/[^\p{L}\p{N}]+/gu, "-")
            .replace(/^-|-$/g, "") || "section";
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
}

interface Active {
    heading: Heading;
    from: number;
}

/** Indexes every heading once and answers "what applies on slide n?". */
export class HeadingIndex {
    readonly outline: Heading[] = [];
    readonly tree: Heading[] = [];
    private readonly active: (Active | null)[][] = [];
    private readonly spans = new Map<Heading, number>();

    constructor(slides: HeadingSlide[]) {
        const used = new Set<string>();
        const counts = LEVELS.map(() => 0);
        let open: (Active | null)[] = LEVELS.map((): Active | null => null);

        slides.forEach((slide, n) => {
            open = [...open];
            if (slide.clear !== null) open.fill(null, slide.clear - 1);
            for (const { level, title } of slide.headings) {
                const parent =
                    open.slice(0, level - 1).findLast(Boolean)?.heading ?? null;
                const heading: Heading = {
                    level,
                    title,
                    id: slugify(title, used),
                    index: ++counts[level - 1],
                    number: 0,
                    slide: n + 1,
                    href: slide.href,
                    parent,
                    children: [],
                };
                const family = parent ? parent.children : this.tree;
                family.push(heading);
                heading.number = family.length;
                this.outline.push(heading);
                open.fill(null, level - 1);
                open[level - 1] = { heading, from: n };
            }
            this.active.push(open);
            for (const entry of open) {
                if (!entry) continue;
                const span = this.spans.get(entry.heading) ?? 0;
                this.spans.set(entry.heading, span + 1);
            }
        });
    }

    /** Headings that apply on a 0-based slide, the highest level first. */
    path(slide: number): SourceHeading[] {
        return this.active[slide].flatMap((entry) =>
            entry
                ? [{ level: entry.heading.level, title: entry.heading.title }]
                : [],
        );
    }

    /** The heading that applies at a level on a 0-based slide. */
    at(slide: number, level: number): ActiveHeading | null {
        const entry = this.active[slide]?.[level - 1];
        if (!entry) return null;
        const age = slide - entry.from;
        return {
            ...entry.heading,
            age,
            position: age + 1,
            span: this.spans.get(entry.heading) ?? 1,
        };
    }

    view(slide: number): HeadingView {
        const view: HeadingView = {};
        for (const level of LEVELS) {
            const current = this.at(slide, level);
            const items = this.outline
                .filter((heading) => heading.level === level)
                .map((heading) => ({
                    ...heading,
                    active: heading.id === current?.id,
                    past:
                        heading.slide - 1 < slide && heading.id !== current?.id,
                }));
            const parent = this.parentAt(slide, level);
            // Before the first section there is nothing to be a sibling of.
            const inside =
                current !== null ||
                level === 1 ||
                this.at(slide, level - 1) !== null;
            view[`h${level}`] = {
                current,
                items,
                count: items.length,
                siblings: items.filter(
                    (item) => inside && (item.parent?.id ?? null) === parent,
                ),
            };
        }
        return view;
    }

    private parentAt(slide: number, level: number): string | null {
        const open = this.active[slide] ?? [];
        return open.slice(0, level - 1).findLast(Boolean)?.heading.id ?? null;
    }
}
