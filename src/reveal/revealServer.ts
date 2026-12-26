import { existsSync, readFileSync } from "node:fs";
import type { ServerResponse } from "node:http";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fastifyStatic, type ListDir, type ListFile } from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import type { QueryString } from "../@types";
import { writeDeckData } from "../platform/deckData";
import { BUILTIN_THEMES, type SlidesHost } from "../platform/slidesHost";
import {
    type Invitation,
    type LoadedFile,
    PhoneRemote,
    type RemoteMessage,
} from "../remote/phoneRemote";
import { DECK_DATA, LIVE_RELOAD, RevealRenderer } from "./revealRenderer";

/** The extension that has the button for it. */
const PHONE = "phone-remote";
/** Pages that a phone can move, the best one first. */
const ROLES = ["deck", "preview", "speaker"];

export class RevealServer {
    private _server: FastifyInstance;
    private readonly _port: number;
    private readonly _host: string;
    private readonly _url: URL;
    private readonly _utils: SlidesHost;
    private _revealRenderer: RevealRenderer;
    private filePath: string;
    /** Open pages, and what they show. They reload when a note changes. */
    private readonly listeners = new Map<ServerResponse, string>();
    /** What browsers on this computer have loaded. */
    private readonly loaded = new Set<string>();
    private readonly remote: PhoneRemote;

    constructor(utils: SlidesHost, port: number, host: string, url: URL) {
        this._port = port;
        this._host = host;
        this._url = url;
        this._utils = utils;
        this._revealRenderer = new RevealRenderer(utils);
        this.filePath = null;
        this.remote = new PhoneRemote(
            {
                send: (message) => this.sendRemote(message),
                onConnection: (connected) => this.announceConnection(connected),
                load: (url, range) => this.loadAgain(url, range),
            },
            {
                readPage: () =>
                    readFileSync(
                        path.join(utils.pluginDirectory, "template/phone.html"),
                        "utf-8",
                    ),
                port: port + 1,
                hasPreview: () =>
                    utils.getSettings().extensionOptions[PHONE]?.preview !==
                    false,
            },
        );
        this.initServer();
    }

    private initServer() {
        this._server = Fastify({});
        this._server.register(fastifyStatic, {
            root: this._utils.vaultDirectory,
            decorateReply: true,
            serve: false,
        });

        this._server.get<{ Querystring: QueryString }>(
            "/",
            async (request, reply) => {
                if (this.filePath === null) {
                    reply.type("text/html").send(chooseSlides);
                } else {
                    const markup = await this._revealRenderer.renderFile(
                        this.filePath,
                        request.query,
                    );
                    reply.type("text/html").send(markup);
                }
                return reply;
            },
        );

        this._server.addHook("onResponse", async (request, reply) => {
            const isOwn = request.method === "GET" && isLocal(request);
            const isFile = !request.url.startsWith(LIVE_RELOAD);
            if (isOwn && isFile && reply.statusCode < 400) {
                this.loaded.add(pathOf(request.url));
            }
        });

        this._server.get<{ Querystring: { role?: string } }>(
            LIVE_RELOAD,
            (request, reply) => {
                reply.hijack();
                const response = reply.raw;
                response.writeHead(200, {
                    "Content-Type": "text/event-stream",
                    "Cache-Control": "no-cache",
                });
                response.write("retry: 1000\n\n");
                const role = request.query.role ?? "deck";
                this.listeners.set(response, role);
                if (role === "speaker" && this.remote.isConnected) {
                    writeConnection(response, true);
                }
                response.on("close", () => {
                    this.listeners.delete(response);
                    this.watchPage();
                });
                this.watchPage();
            },
        );

        this._server.put(`${LIVE_RELOAD}/state`, async (request, reply) => {
            if (!isLocal(request)) return reply.status(403).send();
            this.remote.update(request.body);
            return reply.status(204).send();
        });

        this._server.put(`${LIVE_RELOAD}/phone`, async (request, reply) => {
            if (!isLocal(request) || !this.hasPhoneRemote) {
                return reply.status(403).send();
            }
            return this.invitePhone();
        });

        // Only this computer may save, and only as JSON, which browsers do not
        // let other websites send.
        this._server.put<{ Params: { id: string; "*": string } }>(
            `${DECK_DATA}/:id/*`,
            { bodyLimit: 32 * 1024 * 1024 },
            async (request, reply) => {
                const { id, "*": deck } = request.params;
                const file = this.deckFile(deck);
                if (!file || !isLocal(request)) {
                    return reply.status(403).send();
                }
                writeDeckData(file, id, request.body);
                return reply.status(204).send();
            },
        );

        for (const dir of ["plugin", "dist", "css", BUILTIN_THEMES]) {
            this._server.register(fastifyStatic, {
                root: path.join(this._utils.pluginDirectory, dir),
                prefix: `/${dir}`,
                wildcard: true,
                index: false,
                decorateReply: false,
                list: {
                    format: "html",
                    render: renderIndex,
                },
            });
        }

        this._server.get<{ Querystring: QueryString }>(
            "/*",
            async (request, reply) => {
                const file = (request.params as Record<string, string>)["*"];

                const renderMarkdownFile = async (filePath: string) => {
                    const markup = await this._revealRenderer.renderFile(
                        filePath,
                        request.query,
                    );
                    reply.type("text/html").send(markup);
                };

                if (file.startsWith("local-file-url")) {
                    const content = await this._utils.fetchLocalFile(
                        file.replace("local-file-url", "file://"),
                    );
                    if (content) {
                        reply.send(content);
                    } else {
                        reply.status(404).send();
                    }
                } else if (file.startsWith("embed/") && file.endsWith(".md")) {
                    console.debug("fetching embed file", file);
                    const embedFilePath = path.resolve(
                        this._utils.vaultDirectory,
                        file.replace("embed/", ""),
                    );
                    if (
                        !embedFilePath.startsWith(
                            path.normalize(this._utils.vaultDirectory),
                        )
                    ) {
                        reply.status(403).send();
                        return reply;
                    }
                    await renderMarkdownFile(embedFilePath);
                } else if (file.endsWith(".md")) {
                    // top-level slide
                    const resolvedPath = path.resolve(
                        this._utils.vaultDirectory,
                        file,
                    );
                    if (
                        !resolvedPath.startsWith(
                            path.normalize(this._utils.vaultDirectory),
                        )
                    ) {
                        reply.status(403).send();
                        return reply;
                    }
                    this.filePath = resolvedPath;
                    console.debug("New presentation: ", file, this.filePath);
                    await renderMarkdownFile(this.filePath);
                } else {
                    let serveFile = file;
                    const sourceDir = path.dirname(this.filePath);
                    if (sourceDir !== this._utils.vaultDirectory) {
                        const srcPath = path.join(sourceDir, file);
                        if (existsSync(srcPath)) {
                            serveFile = path
                                .relative(this._utils.vaultDirectory, srcPath)
                                .split(path.sep)
                                .join("/");
                        }
                    }
                    console.debug(
                        "Serve file",
                        file,
                        sourceDir,
                        this._utils.vaultDirectory,
                        serveFile,
                    );
                    reply.sendFile(serveFile);
                }
                return reply;
            },
        );
    }

    /** A note in the vault, or null for anything else. */
    private deckFile(link: string): string | null {
        const vault = path.resolve(this._utils.vaultDirectory);
        const file = path.resolve(vault, link);
        const isDeck =
            file.startsWith(vault + path.sep) &&
            file.endsWith(".md") &&
            existsSync(file);
        return isDeck ? file : null;
    }

    /** Reload pages in browsers. The preview pane reloads itself. */
    reloadBrowsers(): void {
        for (const response of this.listeners.keys()) {
            response.write("event: reload\ndata: \n\n");
        }
    }

    get hasPhoneRemote(): boolean {
        return this._utils.getSettings().extensions[PHONE] === true;
    }

    /** Links for a phone. They open a port to the network. */
    invitePhone(): Promise<Invitation[]> {
        return this.remote.invite();
    }

    /** The page that a phone moves. The others follow it. */
    private get presentingPage(): ServerResponse | undefined {
        const pages = [...this.listeners].reverse();
        return ROLES.map(
            (role) => pages.find(([, own]) => own === role)?.[0],
        ).find(Boolean);
    }

    private sendRemote(message: RemoteMessage): void {
        const page = this.presentingPage;
        if (page) writeEvent(page, "remote", message);
    }

    /** Pages come and go while a phone is connected. */
    private watchPage(): void {
        if (this.remote.isConnected) this.sendRemote({ watch: true });
    }

    /** Pages that show the code close it. */
    private announceConnection(connected: boolean): void {
        this.onPhone?.(connected);
        for (const [page, role] of this.listeners) {
            if (role !== "speaker") continue;
            writeConnection(page, connected);
        }
    }

    /** For the window in Obsidian that shows the code. */
    onPhone: ((connected: boolean) => void) | null = null;

    /**
     * A phone only gets what the presentation has loaded on this computer, not
     * every file in the vault.
     */
    private async loadAgain(
        url: string,
        range?: string,
    ): Promise<LoadedFile | null> {
        if (!this.loaded.has(pathOf(url))) return null;
        const { statusCode, headers, rawPayload } = await this._server.inject({
            method: "GET",
            url,
            headers: range ? { range } : {},
        });
        return { status: statusCode, headers, body: rawPayload };
    }

    get running(): boolean {
        return !!this._server.addresses().slice(-1).pop();
    }

    getTargetUrl(target: { path: string }): URL {
        const url = this._url;
        url.pathname = this.fixedEncodeURIComponent(target.path);
        return url;
    }

    private fixedEncodeURIComponent(str: string) {
        return str.replace(
            /[!'()*]/g,
            (c) => `%${c.charCodeAt(0).toString(16)}`,
        );
    }

    /** The latest start or stop. The next one waits for it. */
    private change: Promise<void> = Promise.resolve();

    start(): Promise<void> {
        this.change = this.change.then(() => this.open());
        return this.change;
    }

    /** Also while it is still starting. Otherwise it would keep the port. */
    stop(): Promise<void> {
        this.change = this.change.then(() => this.close());
        return this.change;
    }

    private async open(): Promise<void> {
        if (this.running) {
            console.debug(
                "Slides++ server is already running",
                this._server.listeningOrigin.replace(
                    /(127\.0\.0\.1|\[::1\])/,
                    "localhost",
                ),
            );
            return;
        }
        try {
            await this.listen();
            console.debug(
                "Slides++ is ready to go.",
                this._server.listeningOrigin.replace(
                    /(127\.0\.0\.1|\[::1\])/,
                    "localhost",
                ),
            );
        } catch (err) {
            this._utils.notify(
                `Unable to start server. Is ${this._port} already in use?`,
            );
            console.error("Unable to start server", err);
        }
    }

    /** After a reload of the plugin, the old server may still be closing. */
    private async listen(attempts = 8): Promise<void> {
        // Fastify cannot be restarted after close; create a fresh instance
        this.initServer();
        try {
            await this._server.listen({ host: this._host, port: this._port });
        } catch (error) {
            const { code } = error as NodeJS.ErrnoException;
            if (code !== "EADDRINUSE" || attempts <= 1) throw error;
            await sleep(250);
            await this.listen(attempts - 1);
        }
    }

    private async close(): Promise<void> {
        await this.remote.stop();
        if (this.running) {
            console.debug("stopping Slides++ server");
            // Open event streams would keep the server from closing.
            for (const response of this.listeners.keys()) response.end();
            await this._server.close();
        } else {
            console.debug("Slides++ server is not running");
        }
    }
}

/** Whether a request comes from this computer. */
function isLocal({ ip }: { ip: string }): boolean {
    return ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip);
}

const pathOf = (url: string) => new URL(url, "http://slides").pathname;

function writeEvent(page: ServerResponse, name: string, data: unknown): void {
    page.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
}

function writeConnection(page: ServerResponse, connected: boolean): void {
    writeEvent(page, "remote", { to: PHONE, data: { connected } });
}

const chooseSlides = `
<html lang='en'><body>
<p>Open Presentation Preview in Obsidian first</p>
</body></html>`;

const renderIndex = (dirs: ListDir[], files: ListFile[]) => {
    return `
<html lang='en'><body>
<ul>
  ${dirs.map((dir) => `<li><a href="${dir.href}">${dir.name}</a></li>`).join("\n  ")}
</ul>
<ul>
  ${files.map((file) => `<li><a href="${file.href}" target="_blank">${file.name}</a></li>`).join("\n  ")}
</ul>
</body></html>`;
};
