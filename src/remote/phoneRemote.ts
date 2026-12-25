import { randomBytes, timingSafeEqual } from "node:crypto";
import {
    createServer as createHttpServer,
    type IncomingMessage,
    type RequestListener,
    type Server,
    type ServerResponse,
} from "node:http";
import { createServer as createHttpsServer } from "node:https";
import type { AddressInfo } from "node:net";
import { renderSVG } from "uqr";
import { isDict } from "../core/types";
import { localAddresses } from "./addresses";
import { createCertificate } from "./certificate";

/** What a phone asks the presentation to do. */
export type RemoteMessage =
    | { step: 1 | -1 }
    /** For an extension in the page, such as the laser pointer. */
    | { to: string; data: unknown }
    /** Tell what is shown from now on, or stop. */
    | { watch: boolean };

export interface LoadedFile {
    status: number;
    headers: Record<string, unknown>;
    body: Buffer;
}

/** The presentation, as the remote sees it. */
export interface Presentation {
    send(message: RemoteMessage): void;
    /** For people who are looking at the code. */
    onConnection(connected: boolean): void;
    /** A file that the presenter's own browser has already loaded, or null. */
    load(url: string, range?: string): Promise<LoadedFile | null>;
}

export interface Invitation {
    address: string;
    url: string;
    /** The link as an SVG. */
    qr: string;
}

export interface RemoteOptions {
    /** The page for the phone. */
    readPage: () => string;
    /** Port to try first. The next one is for https. */
    port: number;
    /** Whether the phone shows the slide. */
    hasPreview: () => boolean;
}

const COOKIE = "slides-plus-phone";
const CODE_LIFETIME = 10 * 60 * 1000;
const MAX_BODY = 1024;

/**
 * Lets a phone in the same network move the slides. It has its own server, so
 * the one that can read the vault stays on this computer. A code is for one
 * phone, which keeps its access until another one connects.
 */
export class PhoneRemote {
    private servers: Server[] = [];
    private code: { text: string; expires: number } | null = null;
    private session: string | null = null;
    private phone: ServerResponse | null = null;
    private state: unknown = null;

    constructor(
        private readonly presentation: Presentation,
        private readonly options: RemoteOptions,
    ) {}

    /** A link with a new code, for each network that this computer is in. */
    async invite(): Promise<Invitation[]> {
        const addresses = await localAddresses();
        if (addresses.length === 0) return [];
        if (this.servers.length === 0) await this.open(addresses);
        const text = randomBytes(9).toString("base64url");
        this.code = { text, expires: Date.now() + CODE_LIFETIME };
        const port = portOf(this.servers[0]);
        return addresses.map((address) => {
            const url = `http://${address}:${port}/?code=${text}`;
            return { address, url, qr: renderSVG(url, { border: 2 }) };
        });
    }

    /** The page has moved to another slide. */
    update(state: unknown): void {
        this.state = state;
        this.tell(state);
    }

    get isConnected(): boolean {
        return this.phone !== null;
    }

    async stop(): Promise<void> {
        this.code = null;
        this.session = null;
        this.phone?.end();
        const closing = this.servers.map(
            (server) =>
                new Promise<void>((resolve) => {
                    server.close(() => resolve());
                    server.closeAllConnections();
                }),
        );
        this.servers = [];
        await Promise.all(closing);
    }

    private async open(addresses: string[]): Promise<void> {
        const handle: RequestListener = (request, response) => {
            this.answer(request, response).catch((error: unknown) => {
                console.error("Slides++ remote", error);
                if (!response.headersSent) response.writeHead(500);
                response.end();
            });
        };
        const { port } = this.options;
        this.servers = [
            await listen(createHttpServer(handle), port),
            await listen(
                createHttpsServer(createCertificate(addresses), handle),
                port + 1,
            ),
        ];
    }

    private async answer(
        request: IncomingMessage,
        response: ServerResponse,
    ): Promise<void> {
        const { method, headers } = request;
        const { pathname } = new URL(request.url ?? "/", "http://phone");
        const finish = (status: number, extra: Record<string, string> = {}) =>
            response.writeHead(status, extra).end();
        if (method === "GET" && pathname === "/") {
            response
                .writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8",
                    "Cache-Control": "no-store",
                    "Referrer-Policy": "no-referrer",
                })
                .end(this.options.readPage());
            return;
        }
        if (method === "PUT" && pathname === "/phone/pair") {
            const body = await readJson(request);
            if (!this.accept(body?.code)) return void finish(403);
            this.session = randomBytes(24).toString("base64url");
            // The other phone has to go.
            this.phone?.end();
            finish(204, {
                "Set-Cookie": `${COOKIE}=${this.session}; Path=/; HttpOnly; SameSite=Strict`,
            });
            return;
        }
        if (!this.isPaired(headers.cookie)) return void finish(401);
        if (method === "GET" && pathname === "/phone/events") {
            this.connect(response);
        } else if (method === "PUT" && pathname === "/phone/send") {
            const message = readMessage(await readJson(request));
            if (message) this.presentation.send(message);
            finish(message ? 204 : 400);
        } else if (method === "GET" && this.options.hasPreview()) {
            const file = await this.presentation.load(
                request.url ?? "/",
                headers.range,
            );
            if (!file) return void finish(404);
            const { status, body } = file;
            response.writeHead(status, copyHeaders(file.headers)).end(body);
        } else finish(404);
    }

    /** A code works once, so nobody can use a photo of it. */
    private accept(value: unknown): boolean {
        const { code } = this;
        const isRight =
            code !== null &&
            typeof value === "string" &&
            Date.now() < code.expires &&
            isSame(value, code.text);
        if (isRight) this.code = null;
        return isRight;
    }

    private isPaired(cookies = ""): boolean {
        const [, value] =
            new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(cookies) ?? [];
        return (
            this.session !== null &&
            value !== undefined &&
            isSame(value, this.session)
        );
    }

    private connect(response: ServerResponse): void {
        // The same phone, after it was asleep.
        this.phone?.end();
        this.phone = response;
        response.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
        });
        response.write("retry: 1000\n\n");
        this.tell(this.state);
        this.presentation.send({ watch: true });
        this.presentation.onConnection(true);
        response.on("close", () => {
            if (this.phone !== response) return;
            this.phone = null;
            this.presentation.send({ watch: false });
            this.presentation.onConnection(false);
        });
    }

    private tell(state: unknown): void {
        const message = {
            ...(isDict(state) ? state : {}),
            preview: this.options.hasPreview(),
            securePort: this.servers[1] ? portOf(this.servers[1]) : null,
        };
        this.phone?.write(`data: ${JSON.stringify(message)}\n\n`);
    }
}

/** Only what the buttons of the page can do. */
function readMessage(
    body: Record<string, unknown> | null,
): RemoteMessage | null {
    if (body?.step === 1 || body?.step === -1) return { step: body.step };
    const place = body?.laser;
    if (place === null) return { to: "laser", data: null };
    const isPlace =
        Array.isArray(place) && place.length === 2 && place.every(isShare);
    return isPlace ? { to: "laser", data: place } : null;
}

const isShare = (value: unknown) =>
    typeof value === "number" && value >= -1 && value <= 2;

async function readJson(
    request: IncomingMessage,
): Promise<Record<string, unknown> | null> {
    let text = "";
    for await (const chunk of request) {
        text += String(chunk);
        if (text.length > MAX_BODY) return null;
    }
    try {
        const value: unknown = JSON.parse(text);
        return isDict(value) ? value : null;
    } catch {
        return null;
    }
}

/** What a browser needs to show a file, or to play a part of it. */
function copyHeaders(headers: Record<string, unknown>): Record<string, string> {
    const names = ["content-type", "content-range", "accept-ranges"];
    return Object.fromEntries(
        names
            .filter((name) => typeof headers[name] === "string")
            .map((name) => [name, headers[name] as string]),
    );
}

function isSame(a: string, b: string): boolean {
    const [left, right] = [Buffer.from(a), Buffer.from(b)];
    return left.length === right.length && timingSafeEqual(left, right);
}

const portOf = (server: Server) => (server.address() as AddressInfo).port;

/** Another program may use the port, so take any other then. */
function listen<T extends Server>(server: T, port: number): Promise<T> {
    return new Promise((resolve, reject) => {
        server.once("error", () => {
            server.once("error", reject);
            server.listen(0, "0.0.0.0", () => resolve(server));
        });
        server.listen(port, "0.0.0.0", () => resolve(server));
    });
}
