import { X509Certificate } from "node:crypto";
import { createServer, get as httpsGet } from "node:https";
import type { AddressInfo } from "node:net";
import { createCertificate } from "../../src/remote/certificate";
import {
    type Invitation,
    PhoneRemote,
    type RemoteMessage,
} from "../../src/remote/phoneRemote";

jest.mock("../../src/remote/addresses", () => ({
    localAddresses: async () => ["127.0.0.1"],
}));

describe("phone remote", () => {
    let sent: RemoteMessage[];
    let remote: PhoneRemote;
    let invitation: Invitation;

    beforeEach(async () => {
        sent = [];
        remote = new PhoneRemote(
            {
                send: (message) => sent.push(message),
                onConnection: () => {},
                load: async (url) =>
                    url === "/Talk.md"
                        ? {
                              status: 200,
                              headers: {
                                  "content-type": "text/html",
                                  "x-other": "a",
                              },
                              body: Buffer.from("deck"),
                          }
                        : null,
            },
            { readPage: () => "page", port: 0, hasPreview: () => true },
        );
        [invitation] = await remote.invite();
    });
    afterEach(() => remote.stop());

    const call = (path: string, init: RequestInit = {}) =>
        fetch(new URL(path, invitation.url), init);
    const put = (path: string, body: unknown, cookie = "") =>
        call(path, {
            method: "PUT",
            body: JSON.stringify(body),
            headers: { cookie },
        });
    const codeOf = ({ url }: Invitation) =>
        new URL(url).searchParams.get("code");
    const pair = async () => {
        const response = await put("/phone/pair", { code: codeOf(invitation) });
        return response.headers.get("set-cookie")?.split(";")[0] ?? "";
    };

    it("shows only its own page before a phone is connected", async () => {
        expect(invitation.qr).toContain("<svg");
        expect(await (await call("/")).text()).toBe("page");
        expect((await call("/Talk.md")).status).toBe(401);
        expect((await call("/phone/events")).status).toBe(401);
        expect((await put("/phone/send", { step: 1 })).status).toBe(401);
        expect((await put("/phone/pair", { code: "wrong" })).status).toBe(403);
        expect(sent).toEqual([]);
    });

    it("takes a code once, and a new phone replaces the old one", async () => {
        const first = await pair();
        expect(first).toMatch(/^slides-plus-phone=.{32}$/);
        expect(await pair()).toBe("");
        [invitation] = await remote.invite();
        const second = await pair();
        expect((await put("/phone/send", { step: 1 }, first)).status).toBe(401);
        expect((await put("/phone/send", { step: 1 }, second)).status).toBe(
            204,
        );
        expect(sent).toEqual([{ step: 1 }]);
    });

    it("forgets a code after ten minutes", async () => {
        const now = Date.now();
        const clock = jest
            .spyOn(Date, "now")
            .mockReturnValue(now + 11 * 60_000);
        expect(await pair()).toBe("");
        clock.mockRestore();
    });

    it("passes on steps and places, and nothing else", async () => {
        const cookie = await pair();
        const send = async (body: unknown) =>
            (await put("/phone/send", body, cookie)).status;
        expect(await send({ step: -1 })).toBe(204);
        expect(await send({ laser: [0.5, 1] })).toBe(204);
        expect(await send({ laser: null })).toBe(204);
        for (const body of [
            { step: 5 },
            { laser: ["a", 1] },
            { laser: [1e9, 0] },
            { to: "whiteboard", data: {} },
            "x".repeat(5000),
        ]) {
            expect(await send(body)).toBe(400);
        }
        expect(sent).toEqual([
            { step: -1 },
            { to: "laser", data: [0.5, 1] },
            { to: "laser", data: null },
        ]);
    });

    it("only serves what the presentation has loaded", async () => {
        const headers = { cookie: await pair() };
        const deck = await call("/Talk.md", { headers });
        expect(await deck.text()).toBe("deck");
        expect(deck.headers.get("x-other")).toBeNull();
        expect((await call("/Private.md", { headers })).status).toBe(404);
    });

    it("tells the phone what is shown", async () => {
        const headers = { cookie: await pair() };
        remote.update({ number: 3 });
        const stop = new AbortController();
        const events = await call("/phone/events", {
            headers,
            signal: stop.signal,
        });
        const reader = events.body.getReader();
        let text = "";
        while (!text.includes("data:")) {
            text += Buffer.from((await reader.read()).value).toString();
        }
        expect(text).toContain('"number":3');
        expect(sent).toEqual([{ watch: true }]);
        stop.abort();
    });
});

describe("certificate", () => {
    it("is valid for the addresses of the computer", async () => {
        const { key, cert } = createCertificate(["127.0.0.1", "10.0.0.7"]);
        const certificate = new X509Certificate(cert);
        expect(certificate.verify(certificate.publicKey)).toBe(true);
        expect(certificate.checkIP("10.0.0.7")).toBe("10.0.0.7");
        expect(certificate.checkIP("10.0.0.8")).toBeUndefined();
        expect(new Date(certificate.validTo).getTime()).toBeGreaterThan(
            Date.now(),
        );

        const server = createServer({ key, cert }, (_request, response) =>
            response.end("ok"),
        );
        await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
        const { port } = server.address() as AddressInfo;
        const status = await new Promise((resolve, reject) => {
            httpsGet(
                { host: "127.0.0.1", port, ca: cert, agent: false },
                ({ statusCode }) => resolve(statusCode),
            ).on("error", reject);
        });
        server.close();
        expect(status).toBe(200);
    });
});
