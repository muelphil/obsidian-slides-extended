import { spawn } from "node:child_process";
import { statSync, watch } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { type Diagnostic, toText } from "../core/types";
import { isDataFile } from "../platform/deckData";
import { RevealRenderer } from "../reveal/revealRenderer";
import { RevealServer } from "../reveal/revealServer";
import { install } from "./install";
import { NodeHost } from "./nodeHost";
import { type CliOptions, HELP, readOptions, UsageError } from "./options";
import { takePictures } from "./pictures";
import { print } from "./print";
import { assertDifferentNames, writeStartPage } from "./site";

async function main(argv: string[]): Promise<number> {
    if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
        print(HELP);
        return 0;
    }
    // Processing steps log for the developer console.
    console.debug = () => {};
    const options = readOptions(argv, __dirname);
    const host = new NodeHost(
        options.settings,
        options.root,
        options.assets,
        options.out,
        options.shared,
    );
    switch (options.command) {
        case "check":
            return check(options, host);
        case "build":
            return build(options, host);
        case "install":
            return install(options, host);
        case "serve":
            await serve(options, host);
            return 0;
        case "pictures":
            return pictures(options, host);
    }
}

function check({ decks, json }: CliOptions, host: NodeHost): number {
    const results = decks.map((deck) => {
        const { slides, firstLine, diagnostics } = host.compile(deck);
        const outline = slides.map(({ h, v, line }) => ({
            h,
            v,
            // Counted from 1, as in editors.
            line: firstLine + line + 1,
        }));
        return { deck, slides: slides.length, diagnostics, outline };
    });
    if (json) print(JSON.stringify(results, null, 2));
    else {
        for (const { deck, slides, diagnostics } of results) {
            print(`${deck}: ${slides} slides`);
            report(diagnostics);
        }
    }
    return results.some(({ diagnostics }) => hasErrors(diagnostics)) ? 1 : 0;
}

async function build(
    { decks, root, out, site }: CliOptions,
    host: NodeHost,
): Promise<number> {
    if (site) assertDifferentNames(decks);
    const pages: Parameters<typeof writeStartPage>[1] = [];
    const renderer = new RevealRenderer(host);
    let failed = false;
    for (const deck of decks) {
        const { diagnostics, properties } = host.compile(deck);
        const name = path.basename(deck, path.extname(deck));
        pages.push({ path: deck, title: toText(properties.title) || name });
        report(diagnostics);
        failed ||= hasErrors(diagnostics);
        await renderer.renderFile(path.join(root, deck), {
            export: true,
            embed: false,
        });
    }
    if (site) await writeStartPage(out, pages);
    return failed ? 1 : 0;
}

async function serve(
    { decks, root, open, settings }: CliOptions,
    host: NodeHost,
): Promise<void> {
    const port = Number(settings.port) || 3000;
    const url = new URL(`http://localhost:${port}`);
    const server = new RevealServer(host, port, "localhost", url);
    await server.start();
    if (!server.running) {
        process.exitCode = 1;
        return;
    }
    const [deck] = decks;
    const address = deck ? server.getTargetUrl({ path: deck }) : url;
    print(`Serving ${address}\nPress Ctrl+C to stop.`);
    const show = () => deck && report(host.compile(deck).diagnostics);
    show();
    if (open) openBrowser(String(address));

    // Editors write a file in several steps, so wait until they are done.
    let timer: NodeJS.Timeout | undefined;
    watch(root, { recursive: true }, (_event, file) => {
        if (!file || /(^|[\\/])\.|node_modules/.test(file)) return;
        // The page itself has saved these. Windows also reports their folder.
        if (isDataFile(file) || isFolder(path.join(root, file))) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
            host.refresh();
            show();
            server.reloadBrowsers();
        }, 80);
    });
}

function isFolder(file: string): boolean {
    return statSync(file, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

async function pictures(
    { decks: [deck], out, slides, browser }: CliOptions,
    host: NodeHost,
): Promise<number> {
    const { diagnostics } = host.compile(deck);
    report(diagnostics);
    const port = await freePort();
    const url = new URL(`http://localhost:${port}`);
    const server = new RevealServer(host, port, "localhost", url);
    await server.start();
    try {
        const address = String(server.getTargetUrl({ path: deck }));
        await takePictures(address, out, { slides, program: browser });
    } finally {
        await server.stop();
    }
    return hasErrors(diagnostics) ? 1 : 0;
}

/** Obsidian may be using the port from the settings. */
function freePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const probe = createServer().once("error", reject);
        probe.listen(0, "localhost", () => {
            const address = probe.address();
            const port = typeof address === "object" ? address?.port : 0;
            probe.close(() => resolve(port ?? 0));
        });
    });
}

function hasErrors(diagnostics: Diagnostic[]): boolean {
    return diagnostics.some(({ severity }) => severity === "error");
}

function report(diagnostics: Diagnostic[]): void {
    for (const { severity, slide, file, message } of diagnostics) {
        const place = [slide && `slide ${slide}`, file].filter(Boolean);
        console.error(
            `  ${severity}${place.length ? ` (${place.join(", ")})` : ""}: ${message}`,
        );
    }
}

function openBrowser(url: string): void {
    const [command, args]: [string, string[]] =
        process.platform === "win32"
            ? ["cmd", ["/c", "start", "", url]]
            : [process.platform === "darwin" ? "open" : "xdg-open", [url]];
    spawn(command, args, {
        detached: true,
        stdio: "ignore",
    }).unref();
}

main(process.argv.slice(2)).then(
    (code) => {
        process.exitCode ||= code;
    },
    (error) => {
        const usage = error instanceof UsageError;
        console.error(usage ? `${error.message}\n\n${HELP}` : error);
        process.exitCode = 2;
    },
);
