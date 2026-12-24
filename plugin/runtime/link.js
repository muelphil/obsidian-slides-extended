const NAME = "slides-plus";

/**
 * Messages between the windows of one deck. Pages from a folder cannot use a
 * channel, so there only windows that opened each other are connected.
 */
export function createLink(onMessage) {
    const topic = window.location.pathname;
    const isFile = window.location.protocol === "file:";
    const channel = isFile ? null : new BroadcastChannel(`${NAME}:${topic}`);
    const peers = new Set(window.opener ? [window.opener] : []);
    const receive = ({ data, source }) => {
        if (data?.[NAME] !== topic || source === window) return;
        if (source) peers.add(source);
        onMessage(data);
    };
    if (channel) channel.onmessage = receive;
    else window.addEventListener("message", receive);

    return {
        send(message) {
            const data = { ...message, [NAME]: topic };
            if (channel) channel.postMessage(data);
            else for (const peer of peers) peer.postMessage(data, "*");
        },
        /** Open another window of this deck. */
        open(address, name) {
            const peer = window.open(address, name);
            if (peer) peers.add(peer);
            return peer;
        },
    };
}

/** Address of this page with other parameters, and the current slide. */
export function addressWith(parameters) {
    const url = new URL(window.location.href);
    url.search = new URLSearchParams(parameters)
        .toString()
        .replace(/=(?=&|$)/g, "");
    return url.href;
}
