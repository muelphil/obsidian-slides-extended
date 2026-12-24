// Citations as Pandoc writes them: "[@zang2024]" or "[@zang2024, p. 3; @hu2026]".
// Each becomes <!--cite "zang2024"-->. A script with the same name in your
// extensions folder, or an extension of another plugin, takes its place.
const CITATION = /(?<!!)\[(@[\p{L}\w:.-]+[^[\]\n]*)\](?!\()/dgu;
const KEY = /^\s*@([\p{L}\w:.-]+?)[.,:]?(?:[\s,]+(.*))?$/u;

// Numbers and footnote marks need nothing between them.
const SEPARATOR =
    "<!--if deck.citations.style != 'number' and deck.citations.style != 'footnote'-->;<!--ifend--> ";

module.exports = {
    name: "Citation keys",
    description:
        "Write “[@key]” instead of “<!--cite [[Paper]]-->”, and complete keys.",

    before(markdown, { text }) {
        return text.replaceOutsideCode(markdown, CITATION, ([, content]) => {
            const items = content.split(";").map((item) => {
                const match = KEY.exec(item);
                if (!match) return null;
                const [, key, locator] = match;
                const detail = locator?.trim().replace(/"/g, "&quot;");
                return `<!--cite "${key}"${detail ? ` locator="${detail}"` : ""}-->`;
            });
            return items.includes(null) ? null : items.join(SEPARATOR);
        });
    },

    // "[@" lists the papers.
    complete(before, { citations }) {
        const typed = /\[(?:[^[\]]*;\s*)?@([\p{L}\w:.-]*)$/u.exec(before)?.[1];
        if (typed === undefined) return null;
        const query = typed.toLowerCase();
        return {
            from: before.length - typed.length,
            items: citations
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

    // Papers behind the keys, so the editor can link to them.
    links(markdown, { text, citations }) {
        return [...text.outsideCode(markdown).matchAll(CITATION)].flatMap(
            (match) => {
                const start = match.index + 1;
                return [
                    ...match[1].matchAll(/@([\p{L}\w:.-]*[\p{L}\w])/gu),
                ].map((key) => ({
                    start: start + key.index,
                    end: start + key.index + key[0].length,
                    path: citations.pathOf(key[1]),
                }));
            },
        );
    },
};
