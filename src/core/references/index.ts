import type { Args } from "../syntax/args";
import { type Dict, isDict, toText } from "../types";
import type { Citation, CitationIndex } from "./citations";
import type { Footnotes } from "./footnotes";
import { type SlideLink, Tracker } from "./tracker";

export const CITATION_STYLES = ["text", "number", "footnote", "both"] as const;
/** `Zang (2024)`, `[1]`, a footnote about the paper, or text and footnote. */
export type CitationStyle = (typeof CITATION_STYLES)[number];

/** Authors in lists: all of them, or `Zang et al.` */
export type AuthorStyle = "all" | "short";

/** The deck properties `footnotes` and `citations`. */
export interface ReferenceOptions {
    footnotes: {
        numbering: "slide" | "deck";
        /** Show the footnotes of a slide at its bottom. */
        footer: boolean;
    };
    citations: { style: CitationStyle };
}

interface Footnote extends Dict {
    /** Markdown, or empty when the footnote is about a paper. */
    text: string;
    paper: Citation | null;
}

interface Cited extends Dict {
    paper: Citation;
}

export function referenceOptions(properties: Dict): ReferenceOptions {
    const footnotes = isDict(properties.footnotes) ? properties.footnotes : {};
    const citations = isDict(properties.citations) ? properties.citations : {};
    return {
        footnotes: {
            numbering: footnotes.numbering === "deck" ? "deck" : "slide",
            footer: footnotes.footer !== false,
        },
        citations: { style: citationStyle(citations.style) ?? "text" },
    };
}

function citationStyle(value: unknown): CitationStyle | null {
    return CITATION_STYLES.find((style) => style === value) ?? null;
}

/**
 * Footnotes and citations of a deck. Each has its own numbers and list. They
 * only meet where a citation is shown as a footnote.
 */
export class ReferenceIndex {
    readonly footnotes: Tracker<Footnote>;
    readonly citations = new Tracker<Cited>("deck");

    constructor(readonly options: ReferenceOptions) {
        this.footnotes = new Tracker(options.footnotes.numbering);
    }

    /** Slide with a footnote that nobody can read, which must be a mistake. */
    hiddenFootnote(): number | null {
        const { options, footnotes, citations } = this;
        if (options.footnotes.footer || footnotes.listed) return null;
        const hidden = footnotes
            .all()
            .find(({ paper }) => paper === null || !citations.listed);
        return hidden?.slides[0].number ?? null;
    }
}

/** A footnote that is nothing but a citation is the same as a citation. */
const ONLY_CITATION =
    /^(?:<!--|\{%-?)\s*(?:cite|citation)\s([\s\S]*?)(?:-->|-?%\})$/;

export interface SlideReferencesContext {
    index: ReferenceIndex;
    citations: CitationIndex;
    slide: SlideLink;
    /** Footnotes of the slide itself, then those of the whole deck. */
    definitions: Footnotes[];
    renderText: (markdown: string) => string;
    parseArgs: (source: string) => Args;
}

/** The references of one slide: gives numbers out and lists the result. */
export class SlideReferences {
    /** The slide shows its footnotes itself. */
    placed = false;

    constructor(private readonly context: SlideReferencesContext) {}

    /** `{{ footnotes.… }}` and `{{ citations.… }}`. Reading footnotes shows them. */
    get values(): Dict {
        const { index, slide } = this.context;
        const { footnotes, citations, options } = index;
        const ownFootnotes = () => {
            this.placed = true;
            return footnotes.onSlide(slide.number);
        };
        return {
            footnotes: {
                get slide() {
                    return ownFootnotes();
                },
                /** The same, but empty when a deck wants no footer. */
                get footer() {
                    return options.footnotes.footer ? ownFootnotes() : [];
                },
                get all() {
                    footnotes.listed = true;
                    return footnotes.all();
                },
            },
            citations: {
                get slide() {
                    return citations.onSlide(slide.number);
                },
                get all() {
                    citations.listed = true;
                    return citations.all();
                },
            },
        };
    }

    /** Names for the bodies of the `cite` and `footnote` components. */
    supply(component: string, props: Dict): Dict {
        if (component === "cite") {
            const { style } = this.context.index.options.citations;
            return this.cite(
                toText(props.source),
                toText(props.locator),
                citationStyle(props.style) ?? style,
            );
        }
        if (component === "footnote") return this.footnote(toText(props.id));
        return {};
    }

    private cite(source: string, locator: string, style: CitationStyle): Dict {
        const { index, citations, slide } = this.context;
        const paper = citations.find(source);
        const key = `citation ${paper.path ?? paper.key}`;
        const number = index.citations.add(
            slide,
            key,
            { paper },
            { numbered: style === "number", locator },
        );
        const footnote =
            style === "footnote" || style === "both"
                ? index.footnotes.add(
                      slide,
                      key,
                      { text: "", paper },
                      { locator },
                  )
                : null;
        return { paper, number, footnote, style };
    }

    private footnote(id: string): Dict {
        const { index, slide, definitions, renderText, parseArgs } =
            this.context;
        const note = definitions.find((notes) => notes.has(id))?.get(id) ?? "";
        const citation = ONLY_CITATION.exec(note);
        if (citation) {
            const { positional, named } = parseArgs(citation[1]);
            const value = (arg = named.source) =>
                arg?.kind === "literal" ? toText(arg.value) : "";
            const { paper, footnote } = this.cite(
                value(positional[0]),
                named.locator ? value(named.locator) : "",
                "footnote",
            );
            return { number: footnote, text: (paper as Citation).title };
        }
        // Slides can use the same name for different notes.
        const key = `footnote ${id} ${note}`;
        const text = renderText(note);
        const number = index.footnotes.add(slide, key, { text, paper: null });
        return { number, text };
    }
}
