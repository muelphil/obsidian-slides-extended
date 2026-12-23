/** Runs the browser parts of extensions and cleans up after them. */
export function createBehaviors() {
    const registered = [];
    const disposers = [];

    return {
        add: (behavior) => registered.push(behavior),

        start(deck) {
            for (const { id, options, setup } of registered) {
                try {
                    const dispose = setup(createContext(deck, options));
                    if (typeof dispose === "function") disposers.push(dispose);
                } catch (error) {
                    // One broken extension must not stop the presentation.
                    console.error(`Extension "${id}" failed`, error);
                }
            }
        },

        stop() {
            for (const dispose of disposers.splice(0)) dispose();
        },
    };

    function createContext(deck, options) {
        return {
            deck,
            options,
            onSlide(callback) {
                const current = deck.getCurrentSlide();
                if (current) callback(current);
                const listener = (event) => callback(event.currentSlide);
                deck.on("slidechanged", listener);
                disposers.push(() => deck.off("slidechanged", listener));
            },
            onKey(key, description, callback) {
                const keyCode = key.toUpperCase().charCodeAt(0);
                deck.addKeyBinding({ keyCode, key, description }, callback);
                disposers.push(() => deck.removeKeyBinding(keyCode));
            },
        };
    }
}
