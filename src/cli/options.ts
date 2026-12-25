import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import type { SlidesPlusSettings } from "../@types";
import {
    migrateSettings,
    type SavedSettings,
} from "../slidesPlus-SettingsData";

export const HELP = `Present Markdown notes without Obsidian.

  slides-plus serve [deck.md]      Show a deck and reload it on changes
  slides-plus check <deck.md…>     List problems, exit with 1 on errors
  slides-plus build <deck.md…>     Write a folder that works offline
  slides-plus install <deck.md…>   Get the themes that decks name by their address
                                   on GitHub. Needs git
  slides-plus pictures <deck.md>   Save every slide as PNG, with overviews, and
                                   list what does not fit. Needs Chrome or Edge

Options
  --root <folder>       Folder that links are resolved in. The default is the
                        vault around the deck, or the current folder.
  --config <file>       JSON settings. The default is the plugin's data.json.
  --themes <folder>     Folder with themes, inside the root (Themes)
  --components <folder> Folder with components, inside the root
  --assets <folder>     Built reveal-dist folder
  --port <number>       Port for serve (3000)
  --open                Open the browser
  --out <folder>        Where build and pictures write to (export, pictures)
  --shared              Build all decks into one folder, as <deck>.html, with one
                        copy of the libraries. For websites
  --site                Like --shared, with a start page: the only deck, or a
                        list of all
  --slides <numbers>    Slides for pictures, such as 3 or 1,4-6 (all)
  --browser <file>      Chrome or Edge, when pictures cannot find it
  --json                Print the result of check as JSON
`;

export type Command = "serve" | "check" | "build" | "install" | "pictures";

export interface CliOptions {
    command: Command;
    root: string;
    assets: string;
    /** Deck paths relative to the root, with forward slashes. */
    decks: string[];
    out: string;
    open: boolean;
    shared: boolean;
    site: boolean;
    json: boolean;
    slides?: string;
    browser?: string;
    settings: SlidesPlusSettings;
}

export class UsageError extends Error {}

const COMMANDS: Command[] = ["serve", "check", "build", "install", "pictures"];
const PLUGIN = ".obsidian/plugins/slides-plus";

export function readOptions(argv: string[], scriptFolder: string): CliOptions {
    const { values, positionals } = parse(argv);
    const [command, ...files] = positionals;
    if (!COMMANDS.includes(command as Command)) {
        throw new UsageError(
            command ? `Unknown command "${command}"` : "Missing command",
        );
    }
    if (files.length === 0 && command !== "serve") {
        throw new UsageError(`${command} needs at least one deck`);
    }
    const { site = false } = values;
    const root = path.resolve(
        values.root ?? findVault(files[0] ? path.dirname(files[0]) : "."),
    );
    const settings = readSettings(values.config, root);
    return {
        command: command as Command,
        root,
        assets: findAssets(values.assets, root, scriptFolder),
        decks: files.map((file) => deckPath(file, root)),
        out: path.resolve(
            values.out ?? (command === "pictures" ? "pictures" : "export"),
        ),
        open: values.open ?? false,
        shared: site || (values.shared ?? false),
        site,
        json: values.json ?? false,
        slides: values.slides,
        browser: values.browser,
        settings: {
            ...settings,
            themesDirectory:
                values.themes || settings.themesDirectory || "Themes",
            ...(values.port ? { port: values.port } : {}),
            ...(values.components
                ? { componentsDirectory: values.components }
                : {}),
        },
    };
}

function parse(argv: string[]) {
    try {
        return parseArgs({
            args: argv,
            allowPositionals: true,
            options: {
                root: { type: "string" },
                config: { type: "string" },
                themes: { type: "string" },
                components: { type: "string" },
                assets: { type: "string" },
                port: { type: "string" },
                out: { type: "string" },
                open: { type: "boolean" },
                shared: { type: "boolean" },
                site: { type: "boolean" },
                json: { type: "boolean" },
                slides: { type: "string" },
                browser: { type: "string" },
            },
        });
    } catch (error) {
        throw new UsageError((error as Error).message);
    }
}

function findVault(start: string): string {
    let folder = path.resolve(start);
    while (!existsSync(path.join(folder, ".obsidian"))) {
        const parent = path.dirname(folder);
        if (parent === folder) return process.cwd();
        folder = parent;
    }
    return folder;
}

function findAssets(
    chosen: string | undefined,
    root: string,
    scriptFolder: string,
): string {
    const candidates = chosen
        ? [path.resolve(chosen)]
        : [scriptFolder, path.join(root, PLUGIN)];
    const found = candidates.find((folder) =>
        existsSync(path.join(folder, "template/reveal.html")),
    );
    if (!found) {
        throw new UsageError(
            "Cannot find the built reveal-dist folder. Name it with --assets",
        );
    }
    return found;
}

function deckPath(file: string, root: string): string {
    const absolute = [path.resolve(file), path.resolve(root, file)].find(
        (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
    );
    if (!absolute) throw new UsageError(`Cannot find ${file}`);
    const relative = path.relative(root, absolute);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
        throw new UsageError(`${file} is outside of ${root}`);
    }
    return relative.split(path.sep).join("/");
}

function readSettings(
    file: string | undefined,
    root: string,
): SlidesPlusSettings {
    const source = file
        ? path.resolve(file)
        : path.join(root, PLUGIN, "data.json");
    if (!existsSync(source)) {
        if (file) throw new UsageError(`Cannot find ${file}`);
        return migrateSettings(null).settings;
    }
    const data = JSON.parse(readFileSync(source, "utf-8")) as SavedSettings;
    return migrateSettings(data).settings;
}
