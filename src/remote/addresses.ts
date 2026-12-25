import { createSocket } from "node:dgram";
import { networkInterfaces } from "node:os";

/** Addresses of this computer in its networks, the most likely one first. */
export async function localAddresses(): Promise<string[]> {
    const own = Object.values(networkInterfaces())
        .flatMap((entries) => entries ?? [])
        .filter(({ family, internal }) => family === "IPv4" && !internal)
        .map(({ address }) => address)
        // These mean that a network gave no address.
        .filter((address) => !address.startsWith("169.254."));
    const main = await outgoingAddress();
    return main && own.includes(main)
        ? [main, ...own.filter((address) => address !== main)]
        : own;
}

/** The address that this computer uses towards the internet. Sends nothing. */
function outgoingAddress(): Promise<string | null> {
    return new Promise((resolve) => {
        const socket = createSocket("udp4");
        const finish = (address: string | null) => {
            socket.close();
            resolve(address);
        };
        socket.once("error", () => finish(null));
        // Reserved for documentation, so nobody has it.
        socket.connect(9, "192.0.2.1", () => finish(socket.address().address));
    });
}
