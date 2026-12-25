import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { MediaCollector, SlidesPlusSettings } from "../@types";
import type { DeckExtension } from "../core/extensions";
import { extractSection } from "../core/resources/sections";
import type { ResourceHost, SourceFile } from "../core/types";
import { MarkdownProcessor } from "../obsidian/markdownProcessor";
import {
    isValidUrl,
    NodeFsAssetLookup,
    resolveAsset,
    resolveDeckRelativeAsset,
    withCssExtension,
} from "../reveal/assetResolver";
import { YamlParser } from "../yaml/yamlParser";
import { moveDeckData } from "./deckData";
import { DeckService } from "./deckService";
import { getMediaCollector, setMediaCollector } from "./mediaCollector";
import { loadModule } from "./modules";

/** Where themes of the plugin are, on disk and in addresses. */
export const BUILTIN_THEMES = "builtin-themes";

export interface HostPaths {
    /** Folder that contains all notes. */
    vault: string;
    /** Folder with Reveal, its plugins and the page templates. */
    plugin: string;
}

/**
 * What rendering, serving and exporting need from their surroundings. Obsidian
 * and the command line each supply the few abstract members.
 */
export abstract class SlidesHost implements MediaCollector, ResourceHost {
    readonly decks: DeckService;
    private readonly processor: MarkdownProcessor;
    private readonly vaultDir: string;
    private readonly pluginDir: string;
    private readonly distDir: string;
    private readonly exportDir: string;
    private readonly cssSearchPath: string[];
    private readonly highlightSearchPath: string[];
    private readonly themeSearchPath: string[];
    private readonly htmlTemplateSearchPath: string[];
    private readonly scriptSearchPath: string[];

    private images = new Set<string>();
    private isCollecting = false;

    private yamlRegex = /^(---\n[\s\S]*?\n---\n)/;

    constructor(
        protected readonly settings: SlidesPlusSettings,
        paths: HostPaths,
        /** Extensions of other plugins. The list can grow. */
        readonly registered: DeckExtension[] = [],
    ) {
        this.vaultDir = paths.vault;
        this.pluginDir = paths.plugin;
        this.distDir = path.join(this.pluginDir, "dist/");
        this.exportDir = path.join(
            this.vaultDir,
            this.settings.exportDirectory,
        );

        this.cssSearchPath = [
            path.join(this.pluginDir, "css"), // plugin layouts
        ];
        this.highlightSearchPath = [
            path.join(this.pluginDir, "plugin/highlight"),
        ];
        this.themeSearchPath = [
            path.join(this.pluginDir, "css"), // plugin layouts
            path.join(this.distDir, "theme"), // reveal.js themes
        ];
        this.htmlTemplateSearchPath = [path.join(this.pluginDir, "template")];
        this.scriptSearchPath = [];

        if (this.settings.assetsDirectory) {
            const assetsDir = path.join(
                this.vaultDir,
                this.settings.assetsDirectory,
            );
            const cssSub = path.join(assetsDir, "css");
            this.cssSearchPath.unshift(cssSub);
            this.highlightSearchPath.unshift(cssSub);
            this.themeSearchPath.unshift(cssSub);
            this.htmlTemplateSearchPath.unshift(path.join(assetsDir, "html"));
            this.scriptSearchPath.unshift(path.join(assetsDir, "js"));
        }
        setMediaCollector(this);
        this.processor = new MarkdownProcessor(this);
        this.decks = new DeckService(this, new YamlParser(settings));
    }

    /** Vault-relative paths with forward slashes. */
    abstract files(): string[];
    abstract parseYaml(text: string): unknown;
    abstract formatDate(value: unknown, format: string): string | null;
    /** Content of a `file://` URL outside the vault, or null. */
    abstract fetchLocalFile(url: string): Promise<Buffer | null>;
    abstract notify(message: string, duration?: number): void;
    /** Show an exported deck to the user. */
    abstract openFolder(folder: string): void;
    abstract get vaultName(): string;

    readFile(relativePath: string): string | null {
        try {
            return readFileSync(this.locate(relativePath), "utf-8");
        } catch {
            return null;
        }
    }

    /** Built-in themes are used like files of the vault, but are elsewhere. */
    locate(relativePath: string): string {
        const isBuiltin = relativePath.startsWith(`${BUILTIN_THEMES}/`);
        return path.join(
            isBuiltin ? this.pluginDir : this.vaultDir,
            relativePath,
        );
    }

    /** A deck has another path, so what extensions saved goes there too. */
    moveData(from: string, to: string): void {
        if (from.endsWith(".md"))
            moveDeckData(this.locate(from), this.locate(to));
    }

    builtins(): SourceFile[] {
        return this.pluginFiles("components", ".md");
    }

    builtinScripts(): string[] {
        return this.pluginFiles("extensions", ".js").map(({ path }) => path);
    }

    loadScript(vaultPath: string): unknown {
        return loadModule(path.resolve(this.vaultDir, vaultPath));
    }

    builtinThemes(): string[] {
        this.themeFiles ??= this.listPlugin(BUILTIN_THEMES).map(
            (file) => `${BUILTIN_THEMES}/${file}`,
        );
        return this.themeFiles;
    }

    private themeFiles: string[] | null = null;

    hasStylesheet(name: string, deck: string): boolean {
        const file = withCssExtension(name);
        const found = file.startsWith("./")
            ? resolveDeckRelativeAsset(
                  file,
                  path.dirname(this.locate(deck)),
                  NodeFsAssetLookup,
              )
            : resolveAsset(file, this.themeSearchPath, NodeFsAssetLookup);
        return found !== null || isValidUrl(file);
    }

    /** Files in the plugin's own folder, as vault paths. */
    private pluginFiles(folder: string, extension: string): SourceFile[] {
        const root = path.join(this.pluginDir, folder);
        const link = path
            .relative(this.vaultDir, root)
            .split(path.sep)
            .join("/");
        return this.listPlugin(folder)
            .filter((name) => name.endsWith(extension))
            .map((name) => ({
                path: `${link}/${name}`,
                text: readFileSync(path.join(root, name), "utf-8"),
            }));
    }

    private listPlugin(folder: string): string[] {
        try {
            return readdirSync(path.join(this.pluginDir, folder), {
                recursive: true,
                encoding: "utf-8",
            }).map((name) => name.split(path.sep).join("/"));
        } catch {
            this.notify(`The plugin has no “${folder}” folder. Reinstall it`);
            return [];
        }
    }

    get markdownProcessor(): MarkdownProcessor {
        return this.processor;
    }

    get vaultDirectory(): string {
        return this.vaultDir;
    }

    get pluginDirectory(): string {
        return this.pluginDir;
    }

    get distDirectory(): string {
        return this.distDir;
    }

    /** Put all decks into one folder, instead of one folder for each. */
    get sharedExport(): boolean {
        return false;
    }

    get exportDirectory(): string {
        return this.exportDir;
    }

    getLocalCssSearchPath(): string[] {
        return this.cssSearchPath;
    }

    getThemeSearchPath(): string[] {
        return this.themeSearchPath;
    }
    getHighlightSearchPath(): string[] {
        return this.highlightSearchPath;
    }
    getHtmlTemplateSearchPath(): string[] {
        return this.htmlTemplateSearchPath;
    }
    getScriptSearchPath(): string[] {
        return this.scriptSearchPath;
    }

    getSettings(): SlidesPlusSettings {
        return this.settings;
    }

    /** Vault path that matches a link best. */
    private lookup(link: string): string | null {
        const filename = link
            .replace(/^\[\[([\s\S]*)\]\]$/, (_, inner: string) => inner.trim())
            .replaceAll("%20", " ");
        const exports = this.settings.exportDirectory.replace(/^\//, "");
        const candidates = this.files().filter(
            (file) => !file.includes(exports),
        );
        const hits = candidates.filter((file) => file.includes(filename));
        if (hits.length === 0) return null;
        if (hits.length === 1) return hits[0];

        if (filename.toLowerCase().endsWith(".excalidraw")) {
            // Prefer the images that Excalidraw exports next to the drawing.
            const image = [".svg", ".png"]
                .map((ext) =>
                    candidates.find((file) => file.includes(filename + ext)),
                )
                .find(Boolean);
            if (image) return image;
        }
        let best = hits[0];
        let score = 0;
        for (const hit of hits) {
            const current = this.similarity(filename, hit);
            if (current > score) {
                score = current;
                best = hit;
            }
        }
        return best;
    }

    getAbsolutePath(relativePath: string): string | null {
        return this.absolute(this.lookup(relativePath));
    }

    getRelativePath(path: string): string | null {
        if (path == null) {
            return null;
        }
        return this.lookup(path);
    }

    absolute(relativePath: string | null | undefined): string | null {
        return relativePath ? path.join(this.vaultDir, relativePath) : null;
    }

    findFile(path: string) {
        return this.lookup(path) ?? path;
    }

    findMediaFile(path: string) {
        let base = "";
        if (!getMediaCollector().shouldCollect()) {
            base = "/";
        }
        const file = this.lookup(path);
        return file ? base + file : path;
    }

    /** Text of a note, or of the section below `header`. */
    parseFile(filename: string, header: string | null): string | null {
        const file = this.lookup(filename);
        const text = file && this.readFile(file);
        if (typeof text !== "string") {
            return null;
        }
        const content = text.replace(this.yamlRegex, "");
        return header === null
            ? content
            : (extractSection(content, header) ?? `![[${filename}#${header}]]`);
    }

    async fetchRemoteMarkdown(markdown: string): Promise<string> {
        const wikilinkFileRegex = /!\[\[(file:.+?\.md)(\|[^\]]+)?\]\]/gi;
        const fileUrlRegex = /(!\[[^\]]*?\]\()(file:.+?\.md(?:#.+?)?)(\))/i;

        // Replace wikilinks with markdown links
        markdown = markdown.replace(
            wikilinkFileRegex,
            (_match, p1: string, p2: string) => {
                const alias = p2 ? p2.slice(1) : "";
                const url = new URL(p1);
                return `![${alias}](${url})`;
            },
        );

        // Replace markdown links with markdown content
        if (fileUrlRegex.test(markdown)) {
            const lines = markdown.split("\n");
            for (let index = 0; index < lines.length; index++) {
                const line = lines[index];
                const match = fileUrlRegex.exec(line);
                // one per line (as embed, should be fine)
                if (match) {
                    const fullMatch = match[0];
                    const fileUrl = match[2];
                    const content = await this.readRemoteFile(fileUrl);
                    if (content) {
                        lines[index] = line.replace(fullMatch, content);
                    }
                }
            }
            markdown = lines.join("\n");
        }

        return markdown;
    }

    async readRemoteFile(fileUrl: string): Promise<string | null> {
        const anchorIndex = fileUrl.indexOf("#");
        if (anchorIndex > -1) {
            fileUrl = fileUrl.substring(0, anchorIndex);
        }

        const content = (await this.fetchLocalFile(fileUrl))?.toString();
        if (!content) {
            return null;
        }
        return this.yamlRegex.exec(content)?.[1] ?? content;
    }

    similarity(s1: string, s2: string): number {
        let longer = s1;
        let shorter = s2;
        if (s1.length < s2.length) {
            longer = s2;
            shorter = s1;
        }
        const longerLength = longer.length;
        if (longerLength === 0) {
            return 1.0;
        }
        return (
            (longerLength - this.editDistance(longer, shorter)) / longerLength
        );
    }

    editDistance(s1: string, s2: string): number {
        s1 = s1.toLowerCase();
        s2 = s2.toLowerCase();

        const costs = [];
        for (let i = 0; i <= s1.length; i++) {
            let lastValue = i;
            for (let j = 0; j <= s2.length; j++) {
                if (i === 0) costs[j] = j;
                else {
                    if (j > 0) {
                        let newValue = costs[j - 1];
                        if (s1.charAt(i - 1) !== s2.charAt(j - 1))
                            newValue =
                                Math.min(
                                    Math.min(newValue, lastValue),
                                    costs[j],
                                ) + 1;
                        costs[j - 1] = lastValue;
                        lastValue = newValue;
                    }
                }
            }
            if (i > 0) costs[s2.length] = lastValue;
        }
        return costs[s2.length];
    }

    resetImageCollection() {
        console.debug(
            "enable image collection for exported slides, start collecting",
        );
        this.images.clear();
        this.isCollecting = true;
    }

    disableImageCollection() {
        console.debug("stop collecting images", this.images);
        this.isCollecting = false;
    }

    // MediaCollector
    addMedia(filePath: string): void {
        this.images.add(filePath);
    }

    getAll(): string[] {
        return Array.of(...this.images);
    }

    shouldCollect(): boolean {
        return this.isCollecting;
    }
}
