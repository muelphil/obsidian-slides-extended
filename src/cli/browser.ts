import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { get, type IncomingMessage } from "node:http";
import os from "node:os";
import path from "node:path";

type Reply = { result?: Record<string, unknown>; error?: { message: string } };

const { env } = process;
const PLACES = [
    ...[env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].flatMap(
        (root) =>
            root
                ? [
                      `${root}/Google/Chrome/Application/chrome.exe`,
                      `${root}/Microsoft/Edge/Application/msedge.exe`,
                  ]
                : [],
    ),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
];

/** Chrome or Edge without a window, in a profile of its own. */
export class Browser {
    private id = 0;
    private readonly waiting = new Map<number, (reply: Reply) => void>();

    private constructor(
        private readonly process: ChildProcess,
        private readonly profile: string,
        private readonly socket: WebSocket,
    ) {
        socket.onmessage = ({ data }) => {
            const reply = JSON.parse(String(data)) as Reply & { id?: number };
            if (reply.id === undefined) return;
            this.waiting.get(reply.id)?.(reply);
            this.waiting.delete(reply.id);
        };
    }

    static async open(chosen?: string): Promise<Browser> {
        const program = chosen ?? PLACES.find((place) => existsSync(place));
        if (!program || !existsSync(program)) {
            throw new Error(
                "Cannot find Chrome or Edge. Name one with --browser <file>",
            );
        }
        const profile = await mkdtemp(path.join(os.tmpdir(), "slides-plus-"));
        const child = spawn(
            program,
            [
                "--headless=new",
                "--remote-debugging-port=0",
                `--user-data-dir=${profile}`,
                "--hide-scrollbars",
                "--mute-audio",
                "--no-first-run",
                // Their processes can outlive the browser by half a minute.
                "--disable-gpu",
                "--disable-crashpad-for-testing",
                "--disable-extensions",
                "--disable-background-networking",
                "about:blank",
            ],
            { stdio: "ignore" },
        );
        const socket = await connect(profile);
        return new Browser(child, profile, socket);
    }

    async send(
        method: string,
        params: Record<string, unknown> = {},
    ): Promise<Record<string, unknown>> {
        const id = ++this.id;
        const reply = await new Promise<Reply>((resolve) => {
            this.waiting.set(id, resolve);
            this.socket.send(JSON.stringify({ id, method, params }));
        });
        if (reply.error) throw new Error(`${method}: ${reply.error.message}`);
        return reply.result ?? {};
    }

    async evaluate<T>(expression: string): Promise<T> {
        const { result } = await this.send("Runtime.evaluate", {
            expression,
            awaitPromise: true,
            returnByValue: true,
        });
        return (result as { value: T }).value;
    }

    async picture(): Promise<Buffer> {
        const { data } = await this.send("Page.captureScreenshot");
        return Buffer.from(data as string, "base64");
    }

    async close(): Promise<void> {
        const closed = new Promise((resolve) => {
            this.process.once("exit", resolve);
        });
        await this.send("Browser.close").catch(() => {});
        await Promise.race([closed, sleep(3000)]);
        this.process.kill();
        await rm(this.profile, {
            recursive: true,
            force: true,
            maxRetries: 3,
            retryDelay: 200,
        }).catch(() => {});
    }
}

/** The browser writes its port to a file in the profile once it is ready. */
async function connect(profile: string): Promise<WebSocket> {
    for (let attempt = 0; attempt < 100; attempt++) {
        await sleep(100);
        try {
            const file = path.join(profile, "DevToolsActivePort");
            const [port] = (await readFile(file, "utf-8")).split("\n");
            const pages = (await readJson(`http://127.0.0.1:${port}/json`)) as {
                type: string;
                webSocketDebuggerUrl: string;
            }[];
            const page = pages.find(({ type }) => type === "page");
            if (!page) continue;
            const socket = new WebSocket(page.webSocketDebuggerUrl);
            await new Promise((resolve, reject) => {
                socket.onopen = resolve;
                socket.onerror = reject;
            });
            return socket;
        } catch {
            // Not ready yet.
        }
    }
    throw new Error("The browser did not start");
}

async function readJson(url: string): Promise<unknown> {
    const response = await new Promise<IncomingMessage>((resolve, reject) => {
        get(url, resolve).once("error", reject);
    });
    let text = "";
    for await (const chunk of response) text += String(chunk);
    return JSON.parse(text);
}

export function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
