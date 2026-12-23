import { blank, codeRanges, mathRanges } from "../syntax/ranges";
import { replaceMasked } from "../syntax/replace";
import type { Report } from "../types";

/** `[^1]: Text`, continued by indented lines. */
const DEFINITION =
    /^ {0,3}\[\^([^\]\s]+)\]:[ \t]*(.*(?:\r?\n(?:[ \t]*\r?\n)*(?: {2,}|\t)[ \t]*\S.*)*)/dgm;
/** `[^1]`, or `^[text]` in which links and citations are allowed. */
const MARKER =
    /\[\^([^\]\s]+)\]|\^\[((?:[^[\]]|\[\[[^[\]]*\]\]|\[[^[\]]*\])+)\]/dg;

export type Footnotes = ReadonlyMap<string, string>;

/** Take the definitions out of the text. The first one of a name counts. */
export function takeDefinitions(source: string): {
    text: string;
    definitions: Footnotes;
} {
    const definitions = new Map<string, string>();
    const masked = blank(source, codeRanges(source));
    const text = replaceMasked(
        source,
        masked,
        DEFINITION,
        ([, id = "", note = ""]) => {
            if (!definitions.has(id)) definitions.set(id, note.trim());
            return "";
        },
    );
    return { text, definitions };
}

/** Names that inline footnotes get, which nobody can type. */
const INLINE = "^";

/** Turn the markers on a slide into `<!--footnote "1"-->`. */
export function markFootnotes(
    source: string,
    isDefined: (id: string) => boolean,
    report: Report,
): { text: string; inline: Footnotes } {
    const inline = new Map<string, string>();
    const text = replaceMarkers(source, (id, note) => {
        if (note !== undefined) {
            const name = INLINE + (inline.size + 1);
            inline.set(name, note.trim());
            return `<!--footnote "${name}"-->`;
        }
        if (isDefined(id)) return `<!--footnote "${id}"-->`;
        report(`Footnote [^${id}] has no text. Add “[^${id}]: …”`);
        return `[&#94;${id}]`;
    });
    return { text, inline };
}

/** Speaker notes have no list below them, so the text goes in parentheses. */
export function spellOutFootnotes(source: string, notes: Footnotes): string {
    return replaceMarkers(
        source,
        (id, note) => ` (${note ?? notes.get(id) ?? id})`,
    );
}

function replaceMarkers(
    source: string,
    replace: (id: string, note: string | undefined) => string,
): string {
    const visible = blank(source, codeRanges(source));
    const masked = blank(visible, mathRanges(visible)).replace(
        // Keep the brackets of `^[<!--cite [[Paper]]-->]` readable.
        /<!--[\s\S]*?-->/g,
        (comment) => comment.replace(/[^\n]/g, " "),
    );
    return replaceMasked(source, masked, MARKER, ([, id = "", note]) =>
        replace(id, note),
    );
}
