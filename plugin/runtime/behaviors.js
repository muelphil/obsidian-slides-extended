/** Runs the browser parts of extensions and cleans up after them. */
export function createBehaviors() {
    const registered = [];
    const disposers = [];

    return {
        add: (behavior) => registered.push(behavior),

        /** `tools` has the toolbar and store of the page. */
        start(deck, tools) {
            for (const behavior of registered) {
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
        },
    };

    function addStyles({ styles }) {
        if (!styles) return;
        const element = document.createElement("style");
        element.textContent = styles;
        document.head.append(element);
        disposers.push(() => element.remove());
    }

    function createContext(deck, behavior, { toolbar, store, slides }) {
        const printing = deck.isPrintView();
        return {
            deck,
            options: behavior.options,
            slides,
            printing,
            data: store.load(behavior),
            save: (data) => {
                if (!printing) store.save(behavior, data);
            },
            addButton: (button) => toolbar?.add(button) ?? null,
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
