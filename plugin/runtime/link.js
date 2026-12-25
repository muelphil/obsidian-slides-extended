const NAME = "slides-plus";

/**
 * Messages between the windows of one deck. `role` is what this one shows.
 * Pages from a folder cannot use a channel, so there only windows that opened
 * each other are connected.
 */
export function createLink(role, onMessage) {
    const topic = window.location.pathname;
    const isFile = window.location.protocol === "file:";
    const channel = isFile ? null : new BroadcastChannel(`${NAME}:${topic}`);
    const peers = new Set(window.opener ? [window.opener] : []);
    let onAnswer = () => {};
    const receive = ({ data, source }) => {
        if (data?.[NAME] !== topic || source === window) return;
        if (source) peers.add(source);
        if (data.ping) {
            if (data.ping !== role) send({ answer: role });
        } else if (data.answer) {
            if (data.answer !== role) onAnswer();
        } else onMessage(data);
    };
    if (channel) channel.onmessage = receive;
    else window.addEventListener("message", receive);

    function send(message) {
        const data = { ...message, [NAME]: topic };
        if (channel) channel.postMessage(data);
        else for (const peer of peers) peer.postMessage(data, "*");
    }

    return {
        send,
        /** Open the other window. Returns false when it is open already. */
        async open(address) {
            if (!channel) {
                const peer = window.open(address, NAME, "popup");
                if (peer) peers.add(peer);
                return true;
            }
            const isOpen = await new Promise((resolve) => {
                onAnswer = () => resolve(true);
                setTimeout(resolve, 200, false);
                send({ ping: role });
            });
            if (isOpen) return false;
            // With `noopener` it runs on its own, so it cannot slow this one.
            const size = "width=1280,height=800";
            window.open(address, "_blank", `popup,noopener,${size}`);
            return true;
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
