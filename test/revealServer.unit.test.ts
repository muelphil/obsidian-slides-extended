import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { SlidesHost } from "../src/platform/slidesHost";
import { RevealServer } from "../src/reveal/revealServer";

// Nothing is shown here, and loading these takes long or fails in Jest.
jest.mock("@fastify/static", () => ({ fastifyStatic: async () => {} }));
jest.mock("../src/reveal/revealRenderer", () => ({
    RevealRenderer: class {},
    DECK_DATA: "/data",
    LIVE_RELOAD: "/live",
}));

describe("server", () => {
    const occupy = (port = 0) =>
        new Promise<Server>((resolve, reject) => {
            const server = createServer().once("error", reject);
            server.listen(port, "localhost", () => resolve(server));
        });
    const close = (server: Server) =>
        new Promise((resolve) => server.close(resolve));

    let blocker: Server;
    let port: number;
    let server: RevealServer;
    beforeEach(async () => {
        blocker = await occupy();
        ({ port } = blocker.address() as AddressInfo);
        const host = {
            vaultDirectory: ".",
            pluginDirectory: ".",
            notify: () => {},
        } as unknown as SlidesHost;
        const url = new URL(`http://localhost:${port}`);
        server = new RevealServer(host, port, "localhost", url);
    });
    afterEach(() => server.stop());

    it("frees its port when it is stopped while it starts", async () => {
        await close(blocker);
        void server.start();
        await server.stop();
        expect(server.running).toBe(false);
        await close(await occupy(port));
    });

    it("waits for a port that is about to be free", async () => {
        const starting = server.start();
        setTimeout(() => blocker.close(), 300);
        await starting;
        expect(server.running).toBe(true);
    });
});
