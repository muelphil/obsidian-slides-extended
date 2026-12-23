import type { Completion } from "../core/authoring/complete";
import { complete } from "../core/authoring/complete";
import { SlidePreview } from "../core/authoring/preview";
import type { SlideInfo } from "../core/deck/renderer";
import { isCommandName } from "../core/syntax/parser";
import { type Token, tokenize } from "../core/syntax/tokens";
import { type CompiledNote, slideAtLine } from "../platform/deckService";
import type { SlidesHost } from "../platform/slidesHost";

/** Notes that use slide syntax. A part is a template, component or overlay. */
export type NoteKind = "deck" | "part";

const DECK_PROPERTY = /^(slides|theme|defaultTemplate|overlay)[ \t]*:/m;
const SLIDE_DIRECTIVE = /<!--\s*\.?slide\b/;
const THEME_PART = /^([^/]+)\/(templates|components|overlays)\//;

export function noteKind(
    path: string,
    text: string,
    settings: { themesDirectory: string; componentsDirectory: string },
): NoteKind | null {
    const { themesDirectory: themes, componentsDirectory: components } =
        settings;
    if (themes && path.startsWith(`${themes}/`)) {
        if (THEME_PART.test(path.slice(themes.length + 1))) return "part";
    }
    if (components && path.startsWith(`${components}/`)) return "part";
    const properties = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
    return DECK_PROPERTY.test(properties) || SLIDE_DIRECTIVE.test(text)
        ? "deck"
        : null;
}

export type Mark = Exclude<Token, { type: "text" }> & {
    /** Inside a loop, where a value differs each time. */
    repeated: boolean;
};

/** One note, understood well enough to highlight, preview and complete it. */
export class AuthoredNote {
    private readonly previews = new Map<number, SlidePreview>();
    private readonly themes;
    private marked: { text: string; marks: Mark[] } | null = null;

    constructor(
        readonly kind: NoteKind,
        private readonly deck: CompiledNote,
    ) {
        const names = new Set(deck.slides.map(({ theme }) => theme));
        this.themes = [...names].map((name) => deck.themes.get(name));
    }

    /** Commands and values, without those in the properties. */
    marks(text: string): Mark[] {
        if (this.marked?.text === text) return this.marked.marks;
        const marks = this.findMarks(text);
        this.marked = { text, marks };
        return marks;
    }

    private findMarks(text: string): Mark[] {
        const start =
            /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)?.[0]
                .length ?? 0;
        const isCommand = isCommandName(
            (name) => this.component(name) !== undefined,
        );
        let loops = 0;
        return tokenize(text.slice(start), isCommand)
            .filter((token) => token.type !== "text")
            .map((token) => {
                if (token.type === "command" && token.name === "for") {
                    loops = Math.max(0, loops + (token.closes ? -1 : 1));
                }
                return {
                    ...token,
                    start: token.start + start,
                    end: token.end + start,
                    repeated: loops > 0,
                };
            });
    }

    /** Inline components stand for text, like a citation. */
    isInline(name: string): boolean {
        return this.component(name)?.inline === true;
    }

    /** Parts get their values from the slides that use them. */
    previewAt(line: number): SlidePreview | null {
        const slide = this.kind === "deck" ? this.slideAt(line) : undefined;
        if (!slide) return null;
        let preview = this.previews.get(slide.index);
        if (!preview) {
            preview = new SlidePreview(this.deck, slide);
            this.previews.set(slide.index, preview);
        }
        return preview;
    }

    complete(before: string, after: string, line: number): Completion | null {
        const slide = this.slideAt(line);
        return slide
            ? complete({ deck: this.deck, slide, before, after })
            : null;
    }

    private slideAt(line: number): SlideInfo | undefined {
        return slideAtLine(this.deck, line);
    }

    private component(name: string) {
        for (const theme of this.themes) {
            const found = this.deck.components.get(name, theme);
            if (found) return found;
        }
        return undefined;
    }
}

/** Reads a note for the editor, or returns null when it has no slides. */
export function openNote(
    host: SlidesHost,
    path: string,
    text: string,
): AuthoredNote | null {
    const settings = host.getSettings();
    const kind = noteKind(path, text, settings);
    if (!kind) return null;
    try {
        if (kind === "deck") {
            return new AuthoredNote(kind, host.decks.compile(path, text));
        }
        // A part is not a deck. An empty one with its theme has all names.
        const theme = path.startsWith(`${settings.themesDirectory}/`)
            ? path.slice(settings.themesDirectory.length + 1).split("/")[0]
            : settings.theme;
        const sample = `---\ntheme: ${JSON.stringify(theme)}\n---\n`;
        return new AuthoredNote(kind, host.decks.compile(path, sample));
    } catch (error) {
        console.error("Slides Extended: cannot read note", path, error);
        return null;
    }
}
