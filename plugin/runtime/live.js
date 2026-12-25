import { isPreview } from "./present.js";
import { isReceiver } from "./receiver.js";

/**
 * Connects a page with the server, which tells when a note has changed and
 * what a phone does. Exported decks have no server.
 */
export function connectServer({ live, path }, role, onRemote) {
    const { search, pathname } = window.location;
    // Slides inside of notes are only pictures.
    const isStill =
        search.includes("print-pdf") || pathname.startsWith("/embed/");
    if (!live || isStill || isReceiver()) return { report() {} };
    const events = new EventSource(`${live}?role=${role}`);
    events.addEventListener("reload", () => {
        // The preview pane in Obsidian reloads its frame itself.
        if (!isPreview()) window.location.reload();
    });
    let isWatched = false;
    let state = null;
    const send = () => {
        if (!isWatched || !state) return;
        fetch(`${live}/state`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path, ...state }),
        }).catch((error) => console.error("Cannot reach the server", error));
    };
    events.addEventListener("remote", ({ data }) => {
        const message = JSON.parse(data);
        if (message.watch !== undefined) {
            isWatched = message.watch;
            send();
        } else onRemote(message);
    });
    return {
        /** Tell a connected phone what is shown. */
        report(next) {
            state = next;
            send();
        },
    };
}
