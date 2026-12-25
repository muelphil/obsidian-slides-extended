import {
    type CompilerSettings,
    type Dict,
    mergeLayers,
    type Report,
    toText,
} from "../types";
import { type Library, normalize } from "./library";

/** Built-in theme of new installations. */
export const DEFAULT_THEME = "meridian";

export type ThemeFolder = "templates" | "components" | "overlays";

/** A folder with `theme.yaml` plus templates, components, overlays and CSS. */
export interface Theme {
    id: string;
    name: string;
    /** Folders from this theme to its furthest parent. */
    folders: string[];
    /** Stylesheets as vault paths, parents first. */
    css: string[];
    manifest: ThemeManifest;
}

export interface ThemeManifest extends Dict {
    name?: string;
    extends?: string;
    /** Bundled Reveal theme that the CSS builds on. */
    base?: string;
    css?: string | string[];
    /** Template for slides that do not choose one. */
    defaultTemplate?: string;
    /** Template for the first slide. */
    firstTemplate?: string;
    overlay?: string | false;
    vars?: Dict;
    /** Deck properties such as width and transition. */
    options?: Dict;
    mermaid?: Dict;
    /** Documented classes, by element: `table: {compact: "…"}`. */
    classes?: Record<string, Record<string, string>>;
}

const MANIFEST = /^(.+)\/theme\.(?:ya?ml|md)$/;

export class ThemeLibrary {
    private readonly themes = new Map<string, Theme | null>();
    /** Folder of each theme, by its name. */
    private readonly folders: Map<string, string>;

    constructor(
        private readonly library: Library,
        settings: Pick<CompilerSettings, "themesDirectory">,
        private readonly report: Report,
    ) {
        const root = normalize(settings.themesDirectory);
        const { host } = library;
        this.folders = new Map([
            ...themeFolders(host.builtinThemes()),
            // A theme in the vault takes the place of a built-in one. It can be
            // deeper, because a repository often has several.
            ...(root
                ? themeFolders(host.files()).filter(([, folder]) =>
                      folder.startsWith(`${root}/`),
                  )
                : []),
        ]);
    }

    /** Folder names of all installed themes. */
    ids(): string[] {
        return [...this.folders.keys()].sort((a, b) => a.localeCompare(b));
    }

    /** Find a theme by folder name or by the name in its manifest. */
    get(name: unknown): Theme | null {
        const key = toText(name).toLowerCase();
        if (!key) return null;
        const known = this.themes.get(key);
        if (known !== undefined) return known;
        const id = this.idOf(key);
        const theme = id ? this.load(id, []) : null;
        this.themes.set(key, theme);
        return theme;
    }

    /** Manifests of a theme and its parents, the theme's own first. */
    layers(theme: Theme | null): { file: string; manifest: ThemeManifest }[] {
        return (theme?.folders ?? []).flatMap((folder) => {
            const file = this.manifestFile(folder);
            return file ? [{ file, manifest: this.manifest(folder) }] : [];
        });
    }

    /** Names to use in `theme: …`. */
    names(): string[] {
        return this.ids().map(
            (id) => this.manifest(this.folderOf(id)).name ?? id,
        );
    }

    /** Files of one kind. A theme's own replace those of its parents. */
    list(
        theme: Theme | null,
        folder: ThemeFolder,
    ): { name: string; properties: Dict }[] {
        const files = new Map<string, string>();
        for (const root of theme?.folders ?? []) {
            const prefix = `${root}/${folder}/`;
            for (const path of this.library.list(`${root}/${folder}`, ".md")) {
                const name = path.slice(prefix.length, -".md".length);
                if (!files.has(name)) files.set(name, path);
            }
        }
        return [...files]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([name, path]) => ({
                name,
                properties: this.library.properties(path),
            }));
    }

    /** Vault path of a template, component or overlay in a theme. */
    find(
        theme: Theme | null,
        folder: ThemeFolder,
        name: string,
    ): string | null {
        for (const root of theme?.folders ?? []) {
            const path = `${root}/${folder}/${name}.md`;
            if (this.library.read(path)) return path;
        }
        return null;
    }

    private idOf(name: string): string | undefined {
        const key = name.toLowerCase();
        const ids = this.ids();
        return (
            ids.find((id) => id.toLowerCase() === key) ??
            ids.find(
                (id) =>
                    toText(
                        this.manifest(this.folderOf(id)).name,
                    ).toLowerCase() === key,
            )
        );
    }

    private folderOf(id: string): string {
        return this.folders.get(id);
    }

    private manifestFile(folder: string): string | undefined {
        return ["yaml", "yml", "md"]
            .map((extension) => `${folder}/theme.${extension}`)
            .find((path) => this.library.host.readFile(path) !== null);
    }

    private manifest(folder: string): ThemeManifest {
        const file = this.manifestFile(folder);
        try {
            return file ? this.library.yaml(file) : {};
        } catch (error) {
            this.report(`Cannot read theme: ${String(error)}`, "error", file);
            return {};
        }
    }

    private load(id: string, seen: string[]): Theme {
        const folder = this.folderOf(id);
        const manifest = this.manifest(folder);
        const css = [manifest.css ?? []]
            .flat()
            .map((file) => normalize(`${folder}/${file}`));
        let parent: Theme | null = null;
        if (manifest.extends) {
            const parentId = this.idOf(manifest.extends);
            if (!parentId || parentId === id || seen.includes(parentId)) {
                this.report(
                    `Theme "${id}" extends "${manifest.extends}", which is missing or circular`,
                    "error",
                );
            } else {
                parent = this.load(parentId, [...seen, id]);
            }
        }
        return {
            id,
            name: manifest.name ?? id,
            folders: [folder, ...(parent?.folders ?? [])],
            css: [...(parent?.css ?? []), ...css],
            manifest: mergeLayers(parent?.manifest, manifest),
        };
    }
}

/** Name and folder of each theme among files. */
function themeFolders(files: string[]): [string, string][] {
    return files.flatMap((file): [string, string][] => {
        const folder = MANIFEST.exec(file)?.[1];
        return folder
            ? [[folder.slice(folder.lastIndexOf("/") + 1), folder]]
            : [];
    });
}
