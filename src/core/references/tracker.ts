import type { Dict } from "../types";

export interface SlideLink {
    number: number;
    href: string;
}

/** What every tracked entry has, besides its own content. */
export interface Tracked extends Dict {
    /** Null when the text shows no number for it. */
    number: number | null;
    /** Pages or sections, as given on the slide. */
    locator: string;
    slides: SlideLink[];
}

/** What one slide does with an entry. */
interface Use {
    number: number | null;
    locators: string[];
}

interface Entry<T> {
    content: T;
    number: number | null;
    slides: SlideLink[];
}

/** Lists entries in the order in which a deck has them, and counts them. */
export class Tracker<T extends Dict> {
    private readonly entries = new Map<string, Entry<T>>();
    private readonly uses = new Map<number, Map<string, Use>>();
    private count = 0;
    /** Something in the deck shows all entries. */
    listed = false;

    /** @param numbering Whether numbers start again on each slide. */
    constructor(private readonly numbering: "slide" | "deck") {}

    /** The same entry keeps its number, so adding it again changes nothing. */
    add(
        slide: SlideLink,
        key: string,
        content: T,
        { numbered = true, locator = "" } = {},
    ): number | null {
        const entry = this.entries.get(key) ?? {
            content,
            number: null,
            slides: [],
        };
        this.entries.set(key, entry);
        entry.content = content;
        if (!entry.slides.some(({ number }) => number === slide.number)) {
            entry.slides.push(slide);
        }
        const uses = this.uses.get(slide.number) ?? new Map<string, Use>();
        this.uses.set(slide.number, uses);
        const use = uses.get(key) ?? { number: null, locators: [] };
        uses.set(key, use);
        if (locator && !use.locators.includes(locator)) {
            use.locators.push(locator);
        }
        if (!numbered) return null;
        if (this.numbering === "deck") {
            entry.number ??= ++this.count;
            use.number = entry.number;
        } else {
            use.number ??=
                1 + [...uses.values()].filter((item) => item.number).length;
        }
        return use.number;
    }

    onSlide(slide: number): (T & Tracked)[] {
        return [...(this.uses.get(slide) ?? [])].map(([key, use]) => ({
            ...this.describe(this.entries.get(key) as Entry<T>),
            number: use.number,
            locator: use.locators.join(", "),
        }));
    }

    all(): (T & Tracked)[] {
        return [...this.entries.values()].map((entry) => this.describe(entry));
    }

    private describe({ content, number, slides }: Entry<T>): T & Tracked {
        return { ...content, number, locator: "", slides };
    }
}
