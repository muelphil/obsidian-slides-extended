import { outsideCode, replaceOutsideCode } from "../syntax/replace";
import type { DeckExtension } from "./index";

/** `[@zang2024]`, `[@zang2024, p. 3; @hu2026]` */
const CITATION = /(?<!!)\[(@[\p{L}\w:.-]+[^[\]\n]*)\](?!\()/dgu;
const KEY = /^\s*@([\p{L}\w:.-]+?)[.,:]?(?:[\s,]+(.*))?$/u;

/** Citations look like Pandoc's. They become `<!--cite key-->`. */
export const citations: DeckExtension = {
    id: "citations",
    name: "Citation keys",
    description:
        "Write “[@key]” instead of “<!--cite [[Paper]]-->”, and complete keys.",
    before: (markdown) =>
        replaceOutsideCode(markdown, CITATION, ([, content]) => {
            const items = content.split(";").map((item) => {
                const match = KEY.exec(item);
                if (!match) return null;
                const [, key, locator] = match;
                const detail = locator?.trim().replace(/"/g, "&quot;");
                return `<!--cite "${key}"${detail ? ` locator="${detail}"` : ""}-->`;
            });
            return items.includes(null) ? null : items.join(" ");
        }),
    /** `[@` lists the papers. */
    complete: (before, api) => {
        const typed = /\[(?:[^[\]]*;\s*)?@([\p{L}\w:.-]*)$/u.exec(before)?.[1];
        if (typed === undefined) return null;
        const query = typed.toLowerCase();
        return {
            from: before.length - typed.length,
            items: api.citations
                .all()
                .filter(({ key, title }) =>
                    `${key} ${title}`.toLowerCase().includes(query),
                )
                .map(({ key, title }) => ({
                    label: key,
                    detail: title,
                    insert: key,
                })),
        };
    },
    /** Papers behind the keys, so the editor can link to them. */
    links: (markdown, api) =>
        [...outsideCode(markdown).matchAll(CITATION)].flatMap((match) => {
            const start = match.index + 1;
            return [...match[1].matchAll(/@([\p{L}\w:.-]*[\p{L}\w])/gu)].map(
                (key) => ({
                    start: start + key.index,
                    end: start + key.index + key[0].length,
                    path: api.citations.pathOf(key[1]),
                }),
            );
        }),
};
