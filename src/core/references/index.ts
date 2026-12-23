import type { Args } from "../syntax/args";
import { type Dict, isDict, toText } from "../types";
import type { Citation, CitationIndex } from "./citations";
import type { Footnotes } from "./footnotes";

/** Properties below `references` in a deck, theme or the defaults file. */
export interface ReferenceOptions {
    /** Whether numbers start again on each slide. */
    numbering: "slide" | "deck";
    /** `Zang (2024)` in the text, a numbered footnote, or both. */
    citations: "text" | "footnote" | "both";
    /** Show what a slide refers to at its bottom. */
    footer: boolean;
}

/** One paper or footnote, as `references.slide` and `references.all` have it. */
export interface Reference extends Dict {
    kind: "citation" | "footnote";
    /** Null when the text says who is cited. */
    number: number | null;
    /** Markdown of a footnote. Empty for citations. */
    text: string;
    paper: Citation | null;
    locator: string;
    slides: SlideLink[];
}

interface SlideLink {
    number: number;
    href: string;
}

type Source = Pick<Reference, "kind" | "text" | "paper">;

interface Entry {
    source: Source;
    number: number | null;
    slides: SlideLink[];
}

/** What one slide does with an entry. */
interface Use {
    number: number | null;
    locators: string[];
}

export function referenceOptions(value: unknown): ReferenceOptions {
    const given = isDict(value) ? value : {};
    const { numbering, citations } = given;
    return {
        numbering: numbering === "deck" ? "deck" : "slide",
        citations:
            citations === "footnote" || citations === "both"
                ? citations
                : "text",
        footer: given.footer !== false,
    };
}

/** Numbers footnotes and citations in the order in which a deck has them. */
export class ReferenceIndex {
    private readonly entries = new Map<string, Entry>();
    private readonly uses = new Map<number, Map<string, Use>>();
    private count = 0;
    /** Something in the deck shows all entries. */
    listed = false;

    constructor(readonly options: ReferenceOptions) {}

    /** The same entry keeps its number, so adding it again changes nothing. */
    add(
        slide: SlideLink,
        key: string,
        source: Source,
        { numbered, locator = "" }: { numbered: boolean; locator?: string },
    ): number | null {
        const entry = this.entries.get(key) ?? {
            source,
            number: null,
            slides: [],
        };
        this.entries.set(key, entry);
        entry.source = source;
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
        if (this.options.numbering === "deck") {
            entry.number ??= ++this.count;
            use.number = entry.number;
        } else {
            use.number ??=
                1 + [...uses.values()].filter((item) => item.number).length;
        }
        return use.number;
    }

    onSlide(slide: number): Reference[] {
        return [...(this.uses.get(slide) ?? [])].map(([key, use]) => ({
            ...this.describe(this.entries.get(key) as Entry),
            number: use.number,
            locator: use.locators.join(", "),
        }));
    }

    all(): Reference[] {
        return [...this.entries.values()].map((entry) => this.describe(entry));
    }

    private describe({ source, number, slides }: Entry): Reference {
        return { ...source, number, locator: "", slides };
    }
}

/** A footnote that is nothing but a citation is the same as a citation. */
const ONLY_CITATION = /^<!--\s*(?:cite|citation)\s([\s\S]*?)-->$/;

export interface SlideReferencesContext {
    index: ReferenceIndex;
    citations: CitationIndex;
    slide: SlideLink;
    /** Footnotes of the slide itself, then those of the whole deck. */
    footnotes: Footnotes[];
    renderText: (markdown: string) => string;
    parseArgs: (source: string) => Args;
}

/** The references of one slide: gives numbers out and lists the result. */
export class SlideReferences {
    /** The slide shows its references itself. */
    placed = false;

    constructor(private readonly context: SlideReferencesContext) {}

    /** Values for `{{ references.… }}`. Reading them counts as showing them. */
    get values(): Dict {
        const { index, slide } = this.context;
        const { options } = index;
        const own = () => {
            this.placed = true;
            return index.onSlide(slide.number);
        };
        return {
            get slide() {
                return own();
            },
            get footer() {
                return options.footer
                    ? own().filter(({ number }) => number !== null)
                    : [];
            },
            get all() {
                index.listed = true;
                return index.all();
            },
        };
    }

    /** Names for the bodies of the `cite` and `footnote` components. */
    supply(component: string, props: Dict): Dict {
        if (component === "cite") {
            const chosen = toText(props.style) as ReferenceOptions["citations"];
            const style = chosen || this.context.index.options.citations;
            return this.cite(
                toText(props.source),
                toText(props.locator),
                style,
            );
        }
        if (component === "footnote") return this.footnote(toText(props.id));
        return {};
    }

    private cite(
        source: string,
        locator: string,
        style: ReferenceOptions["citations"],
    ): Dict {
        const { index, citations, slide } = this.context;
        const paper = citations.find(source);
        const key = `citation ${paper.path ?? paper.key}`;
        const number = index.add(
            slide,
            key,
            { kind: "citation", text: "", paper },
            { numbered: style !== "text", locator },
        );
        return { paper, number, style };
    }

    private footnote(id: string): Dict {
        const { index, slide, footnotes, renderText, parseArgs } = this.context;
        const note = footnotes.find((notes) => notes.has(id))?.get(id) ?? "";
        const citation = ONLY_CITATION.exec(note);
        if (citation) {
            const { positional, named } = parseArgs(citation[1]);
            const value = (arg = named.source) =>
                arg?.kind === "literal" ? toText(arg.value) : "";
            const { paper, number } = this.cite(
                value(positional[0]),
                named.locator ? value(named.locator) : "",
                "footnote",
            );
            return { number, text: (paper as Citation).title };
        }
        // Slides can use the same name for different notes.
        const key = `footnote ${id} ${note}`;
        const text = renderText(note);
        const number = index.add(
            slide,
            key,
            { kind: "footnote", text, paper: null },
            { numbered: true },
        );
        return { number, text };
    }
}
