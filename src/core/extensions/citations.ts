import { slugify } from "../deck/headings";
import { linkText } from "../expression/filters";
import { stripBrackets } from "../resources/library";
import { type Dict, toText } from "../types";
import type { DeckExtension, ExtensionApi } from "./index";
import { replaceOutsideCode } from "./text";

export interface Citation extends Dict {
    key: string;
    /** `Zang et al.` */
    label: string;
    year: string;
    title: string;
    authors: string[];
    url: string | null;
    path: string | null;
    found: boolean;
}

/** `[@zang2024]`, `[@zang2024, p. 3; @hu2026]` */
const CITATION = /(?<!!)\[(@[\p{L}\w:.-]+[^[\]\n]*)\](?!\()/gu;

/**
 * Citations look like Pandoc's. They become `<!--cite key-->`, so a theme can
 * decide how a citation looks by providing its own `cite` component.
 */
export const citations: DeckExtension = {
    id: "citations",
    name: "Citations",
    description:
        "Turn “[@key]” and “<!--cite [[Paper]]-->” into citations of notes.",
    before: (markdown) =>
        replaceOutsideCode(markdown, CITATION, ([, content]) => {
            const items = content.split(";").map((item) => {
                const match =
                    /^\s*@([\p{L}\w:.-]+?)[.,:]?(?:[\s,]+(.*))?$/u.exec(item);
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
            items: new CitationIndex(api)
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
    filters: (api) => {
        const index = new CitationIndex(api);
        return {
            /** Properties of a linked note, plus `path` and `name`. */
            "obs.note": (link) => noteProperties(api, toText(link)),
            "obs.cite": (source) => index.find(toText(source)),
        };
    },
    components: [
        {
            name: "cite",
            properties: {
                description: "Citation of a paper note",
                aliases: ["citation"],
                positional: "source",
                inline: true,
                props: {
                    source: { description: "Link to a note, or its key" },
                    locator: { description: "Page or section" },
                },
                inject: { paper: "props.source | obs.cite" },
            },
            body: `<span class="se-cite{{ paper.found ? '' : ' se-cite-missing' }}" data-cite="{{ paper.key }}" title="{{ paper.title }}">{{ paper.label }}{{ paper.year ? ' (' ~ paper.year ~ ')' : '' }}{{ props.locator ? ', ' ~ props.locator : '' }}</span>`,
        },
    ],
};

function noteProperties(api: ExtensionApi, link: string): Dict | null {
    const path = api.library.resolve(stripBrackets(link), api.path);
    const note = path ? api.library.read(path) : null;
    return note
        ? { ...note.properties, path, name: linkText(`[[${path}]]`) }
        : null;
}

/** Finds paper notes by link, `citekey`, alias or author and year. */
class CitationIndex {
    private keys: Map<string, string> | null = null;

    constructor(private readonly api: ExtensionApi) {}

    find(source: string): Citation {
        const { library, settings, path: deck, report } = this.api;
        const folder = settings.citationsDirectory;
        const name = stripBrackets(source);
        const isLink = source.includes("[[");
        const path =
            (isLink ? library.resolve(name, deck, folder) : null) ??
            this.byKey().get(name.toLowerCase()) ??
            library.resolve(name, deck, folder);
        if (!path) {
            report(
                `No paper found for "${name}"${folder ? ` in ${folder}` : ""}`,
            );
            return {
                key: name,
                label: name,
                year: "",
                title: "",
                authors: [],
                url: null,
                path: null,
                found: false,
            };
        }
        return { ...describe(path, library.read(path)?.properties ?? {}) };
    }

    /** Every paper that a key can refer to. */
    all(): Citation[] {
        const paths = new Set(this.byKey().values());
        return [...paths]
            .map((path) => describe(path, this.api.library.properties(path)))
            .sort((a, b) => a.key.localeCompare(b.key));
    }

    /** Built on the first use of a key, because it reads every paper note. */
    private byKey(): Map<string, string> {
        if (this.keys) return this.keys;
        const { host, library, settings } = this.api;
        const folder = settings.citationsDirectory;
        const paths = folder
            ? library.list(folder, ".md")
            : host.files().filter((path) => path.endsWith(".md"));
        const keys = new Map<string, string>();
        const add = (key: unknown, path: string) => {
            const name = toText(key).toLowerCase();
            if (name && !keys.has(name)) keys.set(name, path);
        };
        const notes = paths.map((path) => ({
            path,
            properties: library.properties(path),
        }));
        for (const { path, properties } of notes) {
            add(properties.citekey, path);
        }
        for (const { path, properties } of notes) {
            if (!properties.authors && !properties.citekey) continue;
            for (const alias of [properties.aliases ?? []].flat()) {
                add(alias, path);
            }
            const { authors, year } = describe(path, properties);
            if (authors[0] && year) add(surname(authors[0]) + year, path);
        }
        this.keys = keys;
        return keys;
    }
}

function describe(path: string, properties: Dict): Citation {
    const raw = properties.authors ?? properties.author ?? [];
    const authors = (Array.isArray(raw) ? raw : toText(raw).split(/;| and /))
        .map((author) => linkText(toText(author)).trim())
        .filter(Boolean);
    const names = authors.map(surname);
    const title = linkText(toText(properties.title) || linkText(`[[${path}]]`));
    const year =
        /\d{4}/.exec(toText(properties.year ?? properties.date))?.[0] ?? "";
    const label =
        names.length > 2
            ? `${names[0]} et al.`
            : names.length > 0
              ? names.join(" & ")
              : title;
    return {
        ...properties,
        key:
            toText(properties.citekey) ||
            slugify((names[0] ?? title) + year, new Set()),
        label,
        year,
        title,
        authors,
        url: toText(properties.url) || null,
        path,
        found: true,
    };
}

/** `Zang, Li` and `Li Zang` are both Zang. */
function surname(author: string): string {
    return author.includes(",")
        ? author.split(",")[0].trim()
        : (author.split(/\s+/).at(-1) ?? author);
}
