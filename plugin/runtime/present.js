import { addressWith, createLink } from "./link.js";

const CHANGES = [
    "slidechanged",
    "fragmentshown",
    "fragmenthidden",
    "paused",
    "resumed",
    "overviewshown",
    "overviewhidden",
];

/** This page is one of the slides in the speaker view. */
export const isReceiver = () =>
    new URLSearchParams(window.location.search).has("receiver");

/** The preview in Obsidian. Edit mode and grid lines are only for this one. */
export const isPreview = () => window !== window.parent && !isReceiver();

/** Connects a deck with its speaker view. Returns how to open one. */
export function connectDeck(deck) {
    // Following a message must not send another one.
    let following = false;
    const follow = (state) => {
        following = true;
        deck.setState(state);
        following = false;
    };
    const onChange = (callback) => {
        for (const name of CHANGES) {
            deck.on(name, () => !following && callback());
        }
    };
    if (isReceiver()) {
        receive(deck, follow, onChange);
        return () => {};
    }

    const link = createLink(({ follow: state, hello }) => {
        if (state) follow(state);
        if (hello === "speaker") link.send({ state: deck.getState() });
    });
    onChange(() => link.send({ state: deck.getState() }));
    link.send({ hello: "deck" });
    return () => {
        if (isObsidian()) {
            // The browser that opens is not connected with this window.
            window.parent.postMessage({ type: "slides-plus-speaker" }, "*");
        } else link.open(addressWith({ speaker: "" }), "slides-plus-speaker");
    };
}

function isObsidian() {
    return (
        window.parent !== window && /obsidian\//i.test(navigator.userAgent)
    );
}

/** The speaker view tells its slides what to show and asks what they show. */
function receive(deck, follow, onChange) {
    const report = (followed) => {
        const slide = deck.getCurrentSlide();
        const notes = [
            slide?.querySelector(".current-fragment")?.dataset.notes,
            slide?.dataset.notes,
            ...[...(slide?.querySelectorAll("aside.notes") ?? [])].map(
                (element) => element.innerHTML,
            ),
        ];
        window.parent.postMessage(
            {
                slidesPlusSlide: {
                    state: deck.getState(),
                    number: deck.getSlidePastCount() + 1,
                    total: deck.getTotalSlides(),
                    notes: notes.filter(Boolean).join("\n"),
                    followed,
                },
            },
            "*",
        );
    };
    window.addEventListener("message", ({ data, source }) => {
        const message = data?.slidesPlusShow;
        if (source !== window.parent || !message) return;
        const { state, advance, key } = message;
        if (key) {
            deck.triggerKey(key);
            return;
        }
        follow({ ...state, overview: false });
        if (!advance) {
            report(true);
            return;
        }
        const before = JSON.stringify(deck.getState());
        deck.next();
        window.parent.postMessage(
            { slidesPlusEnd: before === JSON.stringify(deck.getState()) },
            "*",
        );
    });
    onChange(() => report(false));
    deck.on("ready", () => report(false));
}
