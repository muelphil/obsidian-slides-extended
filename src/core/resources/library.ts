import { type Dict, isDict, type ResourceHost } from "../types";
import { splitFrontmatter } from "./frontmatter";
import { extractSection } from "./sections";

export interface Note {
    path: string;
    properties: Dict;
    body: string;
}

/** Finds and reads files the way Obsidian resolves links. */
export class Library {
    private readonly notes = new Map<string, Note | null>();
    private readonly byName = new Map<string, string[]>();
    private readonly paths = new Map<string, string>();

    /** Every file that was read, to know when a deck is out of date. */
    readonly used = new Set<string>();

    /** Links never lead here, so `[[title]]` is always a note in the vault. */
    private readonly builtin: string[];

    constructor(readonly host: ResourceHost) {
        this.builtin = host.builtinThemes();
        for (const path of host.files()) {
            this.paths.set(path.toLowerCase(), path);
            const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
            const known = this.byName.get(name);
            if (known) known.push(path);
            else this.byName.set(name, [path]);
        }
    }

    /** Vault path for `Note`, `folder/Note`, `./Note` or `image.png`. */
    resolve(link: string, from = "", within = ""): string | null {
        const target = decode(stripBrackets(link));
        if (!target) return null;
        const base = folderOf(from);
        const names = /\.[a-z0-9]{1,8}$/i.test(target)
            ? [target, `${target}.md`]
            : [`${target}.md`, target];
        for (const name of names) {
            for (const path of [
                normalize(`${base}/${name}`),
                normalize(name),
            ]) {
                const exact = this.paths.get(path.toLowerCase());
                if (exact && isWithin(exact, within)) return exact;
            }
            const clean = normalize(name).toLowerCase();
            const matches = (
                this.byName.get(clean.slice(clean.lastIndexOf("/") + 1)) ?? []
            ).filter(
                (path) =>
                    `/${path.toLowerCase()}`.endsWith(`/${clean}`) &&
                    isWithin(path, within),
            );
            if (matches.length > 0) return nearest(matches, base);
        }
        return null;
    }

    read(path: string): Note | null {
        const known = this.notes.get(path);
        if (known !== undefined) return known;
        const text = this.host.readFile(path);
        this.used.add(path);
        const note = text === null ? null : { path, ...this.split(text) };
        this.notes.set(path, note);
        return note;
    }

    /** Properties only, without marking the note as part of the deck. */
    properties(path: string): Dict {
        const known = this.notes.get(path);
        if (known) return known.properties;
        const text = this.host.readFile(path);
        return text ? this.split(text).properties : {};
    }

    /** The body, a `#Heading` section or a `#^block` of a note. */
    section(path: string, subpath: string): string | null {
        const note = this.read(path);
        if (!note) return null;
        return subpath ? extractSection(note.body, subpath) : note.body;
    }

    yaml(path: string): Dict {
        this.used.add(path);
        const text = this.host.readFile(path);
        if (text === null) return {};
        if (path.endsWith(".md")) return this.split(text).properties;
        const value = this.host.parseYaml(text);
        return isDict(value) ? value : {};
    }

    list(folder: string, extension: string): string[] {
        const prefix = `${normalize(folder)}/`;
        return [...this.paths.values(), ...this.builtin].filter(
            (path) => path.startsWith(prefix) && path.endsWith(extension),
        );
    }

    split(text: string): { properties: Dict; body: string } {
        return splitFrontmatter(text, (yaml) => this.host.parseYaml(yaml));
    }
}

export function stripBrackets(link: string): string {
    const inner = /^!?\[\[([\s\S]*)\]\]$/.exec(link.trim())?.[1] ?? link;
    return inner.split("|")[0].trim();
}

export function folderOf(path: string): string {
    const slash = path.lastIndexOf("/");
    return slash === -1 ? "" : path.slice(0, slash);
}

export function normalize(path: string): string {
    const parts: string[] = [];
    for (const part of path.replace(/\\/g, "/").split("/")) {
        if (part === "" || part === ".") continue;
        if (part === "..") parts.pop();
        else parts.push(part);
    }
    return parts.join("/");
}

function isWithin(path: string, folder: string): boolean {
    return folder === "" || path.startsWith(`${normalize(folder)}/`);
}

function decode(link: string): string {
    try {
        return decodeURIComponent(link);
    } catch {
        return link;
    }
}

/** Prefer the same folder tree, then the shortest path. */
function nearest(paths: string[], base: string): string {
    const shared = (path: string) => {
        const [a, b] = [path.split("/"), base.split("/")];
        let n = 0;
        while (n < b.length && a[n] === b[n]) n++;
        return n;
    };
    return [...paths].sort(
        (a, b) =>
            shared(b) - shared(a) || a.length - b.length || a.localeCompare(b),
    )[0];
}
