import { slugify } from "../deck/headings";
import { linkText } from "../expression/filters";
import { type Library, stripBrackets } from "../resources/library";
import {
    type CompilerSettings,
    type Dict,
    type Report,
    type ResourceHost,
    toText,
} from "../types";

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

export interface CitationContext {
    host: ResourceHost;
    library: Library;
    settings: Pick<CompilerSettings, "citationsDirectory">;
    /** Vault path of the deck. */
    path: string;
    report: Report;
}

/** Finds paper notes by link, `citekey`, alias or author and year. */
export class CitationIndex {
    private keys: Map<string, string> | null = null;

    constructor(private readonly context: CitationContext) {}

    /** Note of a paper, from a link or a key. */
    pathOf(source: string): string | null {
        const { library, settings, path: deck } = this.context;
        const folder = settings.citationsDirectory;
        const name = stripBrackets(source);
        const isLink = source.includes("[[");
        return (
            (isLink ? library.resolve(name, deck, folder) : null) ??
            this.byKey().get(name.toLowerCase()) ??
            library.resolve(name, deck, folder)
        );
    }

    find(source: string): Citation {
        const { library, settings, report } = this.context;
        const folder = settings.citationsDirectory;
        const name = stripBrackets(source);
        const path = this.pathOf(source);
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
            .map((path) =>
                describe(path, this.context.library.properties(path)),
            )
            .sort((a, b) => a.key.localeCompare(b.key));
    }

    /** Built on the first use of a key, because it reads every paper note. */
    private byKey(): Map<string, string> {
        if (this.keys) return this.keys;
        const { host, library, settings } = this.context;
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
