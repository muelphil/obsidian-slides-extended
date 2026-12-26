// A dot that follows the mouse, to point at something. It is also in the other
// window: point in the speaker view, and the audience sees it.
module.exports = {
    name: "Laser pointer",
    description: "Press Q while presenting to point at something.",

    settings: [
        {
            id: "size",
            name: "Size",
            type: "dropdown",
            default: "medium",
            options: { small: "Small", medium: "Medium", large: "Large" },
        },
        { id: "color", name: "Color", type: "color", default: "#ff2d2d" },
        { id: "key", name: "Key", type: "text", default: "Q" },
    ],

    /** The speaker view has it, too. */
    speaker: true,

    browser({ deck, options, printing, notify, onKey, onMessage, send }) {
        if (printing) return;
        const root = deck.getRevealElement();
        const dot = document.createElement("div");
        dot.className = "se-laser";
        dot.hidden = true;
        dot.style.setProperty("--se-laser-color", options.color);
        const size = { small: 6, large: 16 }[options.size] ?? 10;
        dot.style.setProperty("--se-laser-size", `${size}px`);
        root.append(dot);
        let isOn = false;
        /** The mouse is a pen then. */
        const isDrawing = () => root.classList.contains("se-drawing");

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
            if (isDrawing()) {
                if (!dot.hidden) point(null);
                return;
            }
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
            if (isDrawing()) {
                notify("The laser pointer is off while you draw");
                return;
            }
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
        .se-laser-active:not(.se-drawing) { cursor: none; }
        .se-drawing .se-laser { display: none; }
        .se-laser {
            position: absolute;
            top: 0;
            left: 0;
            z-index: 100;
            width: var(--se-laser-size);
            height: var(--se-laser-size);
            margin: calc(var(--se-laser-size) / -2);
            border-radius: 50%;
            background: var(--se-laser-color);
            box-shadow: 0 0 calc(var(--se-laser-size) * 0.75) calc(var(--se-laser-size) / 4) var(--se-laser-color);
            pointer-events: none;
        }
    `,
};
