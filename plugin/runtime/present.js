import { createFollower } from "./follow.js";
import { addressWith, createLink } from "./link.js";
import { notify } from "./notice.js";
import { isReceiver } from "./receiver.js";

/** The preview in Obsidian. Edit mode and grid lines are only for this one. */
export const isPreview = () => window !== window.parent && !isReceiver();

/** Connects a deck with its speaker view. */
export function connectDeck(deck, steps, deliver) {
    const { follow, onChange } = createFollower(deck);
    const link = createLink("deck", (message) => {
        // Clicks in the notes only matter while somebody can read them.
        if (message.speaker !== undefined) steps.set(message.speaker);
        if (message.hello) link.send({ state: deck.getState() });
        if (message.follow) follow(message.follow);
        if (message.to) deliver(message.to, message.data);
    });
    onChange((isFollowing) => {
        if (!isFollowing) link.send({ state: deck.getState() });
    });
    link.send({ hello: true });

    return {
        onChange,
        /** Give something to an extension in the speaker view. */
        send: (to, data) => link.send({ to, data }),
        async openSpeakerView() {
            if (isObsidian()) {
                // The browser that opens is not connected with this window.
                window.parent.postMessage({ type: "slides-plus-speaker" }, "*");
            } else if (!(await link.open(addressWith({ speaker: "" })))) {
                notify("The speaker view is already open in another window");
            }
        },
    };
}

function isObsidian() {
    return (
        window.parent !== window && /obsidian\//i.test(navigator.userAgent)
    );
}
