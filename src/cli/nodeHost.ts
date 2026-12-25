import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import moment from "moment";
import { parse } from "yaml";
import type { SlidesPlusSettings } from "../@types";
import { formatWithMoment } from "../platform/dates";
import { SlidesHost } from "../platform/slidesHost";
import { print } from "./print";

const IGNORED = new Set(["node_modules"]);

/** Reads a folder of notes without Obsidian. */
export class NodeHost extends SlidesHost {
    private index: string[] | null = null;

    constructor(
        settings: SlidesPlusSettings,
        private readonly root: string,
        plugin: string,
        private readonly out: string,
        private readonly shared = false,
    ) {
        super(settings, { vault: `${root}/`, plugin: `${plugin}/` });
    }

    override get sharedExport(): boolean {
        return this.shared;
    }

    override get exportDirectory(): string {
        return this.out;
    }

    get vaultName(): string {
        return path.basename(this.root);
    }

    files(): string[] {
        this.index ??= this.scan("");
        return this.index;
    }

    /** Look at the folder again, because files came or went. */
    refresh(): void {
        this.index = null;
        this.decks.invalidate();
    }

    compile(deck: string) {
        return this.decks.compile(deck, this.readFile(deck) ?? "");
    }

    parseYaml(text: string): unknown {
        return parse(text);
    }

    formatDate(value: unknown, format: string): string | null {
        return formatWithMoment(moment, value, format);
    }

    async fetchLocalFile(url: string): Promise<Buffer | null> {
        try {
            return await readFile(fileURLToPath(url));
        } catch {
            return null;
        }
    }

    notify(message: string): void {
        console.error(message);
    }

    openFolder(folder: string): void {
        print(folder);
    }

    /** Hidden folders hold settings and caches, not notes. */
    private scan(folder: string): string[] {
        return readdirSync(path.join(this.root, folder), {
            withFileTypes: true,
        }).flatMap((entry) => {
            if (entry.name.startsWith(".") || IGNORED.has(entry.name)) {
                return [];
            }
            const file = folder ? `${folder}/${entry.name}` : entry.name;
            return entry.isDirectory() ? this.scan(file) : [file];
        });
    }
}
