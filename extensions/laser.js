// A dot that follows the mouse, to point at something.
module.exports = {
    name: "Laser pointer",
    description: "Press Q while presenting to point at something.",

    settings: [
        { id: "color", name: "Color", type: "color", default: "#ff2d2d" },
        { id: "key", name: "Key", type: "text", default: "Q" },
    ],

    browser({ deck, options, printing, onKey }) {
        if (printing) return;
        const root = deck.getRevealElement();
        const dot = document.createElement("div");
        dot.className = "se-laser";
        dot.hidden = true;
        dot.style.setProperty("--se-laser-color", options.color);
        root.append(dot);
        const move = ({ clientX, clientY }) => {
            const { left, top } = root.getBoundingClientRect();
            dot.style.translate = `${clientX - left}px ${clientY - top}px`;
        };
        root.addEventListener("pointermove", move);
        onKey(options.key, "Laser pointer", () => {
            dot.hidden = !dot.hidden;
            root.classList.toggle("se-laser-active", !dot.hidden);
        });
        return () => {
            root.removeEventListener("pointermove", move);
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
