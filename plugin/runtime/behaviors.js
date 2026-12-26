import { notify } from "./notice.js";

/** Runs the browser parts of extensions and cleans up after them. */
export function createBehaviors() {
    const registered = [];
    const disposers = [];
    /** What gets messages from the other window, by extension. */
    const receivers = new Map();

    return {
        add: (behavior) => registered.push(behavior),

        /** Pass on what the same extension sent in another window. */
        deliver: (id, data) => receivers.get(id)?.(data),

        has: (id) => registered.some((behavior) => behavior.id === id),

        /**
         * `tools` has the store of the page, and how to add buttons and send
         * messages. An extension says where it takes part in the speaker view:
         * on the current slide (`true`) or in the window around it.
         */
        start(deck, tools) {
            for (const behavior of registered) {
                if (tools.speaker && behavior.speaker !== tools.speaker) continue;
                try {
                    addStyles(behavior);
                    const context = createContext(deck, behavior, tools);
                    const dispose = behavior.setup(context);
                    if (typeof dispose === "function") disposers.push(dispose);
                } catch (error) {
                    // One broken extension must not stop the presentation.
                    console.error(`Extension "${behavior.id}" failed`, error);
                }
            }
        },

        stop() {
            for (const dispose of disposers.splice(0)) dispose();
            receivers.clear();
        },
    };

    function addStyles({ styles }) {
        if (!styles) return;
        const element = document.createElement("style");
        element.textContent = styles;
        document.head.append(element);
        disposers.push(() => element.remove());
    }

    function createContext(deck, behavior, tools) {
        const { store, slides, live, speaker, addButton, send } = tools;
        const printing = deck.isPrintView();
        return {
            deck,
            options: behavior.options,
            slides,
            printing,
            speaker: Boolean(speaker),
            live: live ?? null,
            notify,
            send: (data) => send(behavior.id, data),
            onMessage: (callback) => receivers.set(behavior.id, callback),
            data: store.load(behavior),
            save: (data) => {
                if (!printing) store.save(behavior, data);
            },
            addButton: (button) => addButton(behavior.id, button),
            onSlide(callback) {
                const current = deck.getCurrentSlide();
                if (current) callback(current);
                const listener = (event) => callback(event.currentSlide);
                deck.on("slidechanged", listener);
                disposers.push(() => deck.off("slidechanged", listener));
            },
            onKey(key, description, callback) {
                const label = String(key).toUpperCase();
                const keyCode = label.charCodeAt(0);
                deck.addKeyBinding(
                    { keyCode, key: label, description },
                    callback,
                );
                disposers.push(() => deck.removeKeyBinding(keyCode));
            },
        };
    }
}
