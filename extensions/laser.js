// A dot that follows the mouse, to point at something. It is also in the other
// window: point in the speaker view, and the audience sees it.
module.exports = {
    name: "Laser pointer",
    description: "Press Q while presenting to point at something.",

    settings: [
        { id: "color", name: "Color", type: "color", default: "#ff2d2d" },
        { id: "key", name: "Key", type: "text", default: "Q" },
    ],

    /** The speaker view has it, too. */
    speaker: true,

    browser({ deck, options, printing, onKey, onMessage, send }) {
        if (printing) return;
        const root = deck.getRevealElement();
        const dot = document.createElement("div");
        dot.className = "se-laser";
        dot.hidden = true;
        dot.style.setProperty("--se-laser-color", options.color);
        root.append(dot);
        let isOn = false;

        /** A place on the slide, as shares of its width and height, or null. */
        const show = (place) => {
            dot.hidden = !place;
            if (!place) return;
            const page = root.getBoundingClientRect();
            const slide = deck.getSlidesElement().getBoundingClientRect();
            const x = slide.left - page.left + place[0] * slide.width;
            const y = slide.top - page.top + place[1] * slide.height;
            dot.style.translate = `${x}px ${y}px`;
        };
        let waiting = null;
        /** The other window needs no more than one place for each frame. */
        const point = (place) => {
            show(place);
            if (!waiting) requestAnimationFrame(() => {
                send(waiting.place);
                waiting = null;
            });
            waiting = { place };
        };
        const move = ({ clientX, clientY }) => {
            if (!isOn) return;
            const slide = deck.getSlidesElement().getBoundingClientRect();
            point([
                (clientX - slide.left) / slide.width,
                (clientY - slide.top) / slide.height,
            ]);
        };
        const leave = () => isOn && point(null);
        root.addEventListener("pointermove", move);
        root.addEventListener("pointerleave", leave);
        onMessage(show);
        onKey(options.key, "Laser pointer", () => {
            isOn = !isOn;
            root.classList.toggle("se-laser-active", isOn);
            if (!isOn) point(null);
        });
        return () => {
            root.removeEventListener("pointermove", move);
            root.removeEventListener("pointerleave", leave);
            root.classList.remove("se-laser-active");
            dot.remove();
        };
    },

    styles: `
        .se-laser-active { cursor: none; }
        .se-laser {
            position: absolute;
            top: 0;
            left: 0;
            z-index: 100;
            width: 16px;
            height: 16px;
            margin: -8px 0 0 -8px;
            border-radius: 50%;
            background: var(--se-laser-color);
            box-shadow: 0 0 12px 4px var(--se-laser-color);
            pointer-events: none;
        }
    `,
};
