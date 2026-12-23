import { existsSync } from "node:fs";
import path from "node:path";
import { fastifyStatic, type ListDir, type ListFile } from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import type { QueryString } from "../@types";
import type { SlidesHost } from "../platform/slidesHost";
import { RevealRenderer } from "./revealRenderer";

export class RevealServer {
    private _server: FastifyInstance;
    private readonly _port: number;
    private readonly _host: string;
    private readonly _url: URL;
    private readonly _utils: SlidesHost;
    private _revealRenderer: RevealRenderer;
    private filePath: string;

    constructor(utils: SlidesHost, port: number, host: string, url: URL) {
        this._port = port;
        this._host = host;
        this._url = url;
        this._utils = utils;
        this._revealRenderer = new RevealRenderer(utils);
        this.filePath = null;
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

        for (const dir of ["plugin", "dist", "css"]) {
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

    async start() {
        if (this.running) {
            console.debug(
                "Slides Extended server is already running",
                this._server.listeningOrigin.replace(
                    /(127\.0\.0\.1|\[::1\])/,
                    "localhost",
                ),
            );
            return;
        }
        try {
            // Fastify cannot be restarted after close; create a fresh instance
            this.initServer();
            await this._server.listen({ host: this._host, port: this._port });
            console.debug(
                "Slides Extended is ready to go.",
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

    async stop() {
        if (this.running) {
            console.debug("stopping Slides Extended server");
            await this._server.close();
        } else {
            console.debug("Slides Extended server is not running");
        }
    }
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
