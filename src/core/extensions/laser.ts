import type { DeckExtension } from "./index";

/** Q shows a pointer that follows the mouse. */
export const laser: DeckExtension = {
    id: "laser",
    name: "Laser pointer",
    description: "Press Q while presenting to point at something.",
    // Sent to the page as text, so nothing imported can be used here.
    browser: ({ deck, options, onKey }) => {
        const root = deck.getRevealElement();
        const dot = document.createElement("div");
        dot.className = "se-laser";
        dot.hidden = true;
        const { color, key = "Q" } = options as Record<string, string>;
        if (color) {
            dot.style.setProperty("--se-laser-color", color);
        }
        root.append(dot);
        const move = (event: PointerEvent) => {
            const box = root.getBoundingClientRect();
            dot.style.translate = `${event.clientX - box.left}px ${event.clientY - box.top}px`;
        };
        root.addEventListener("pointermove", move);
        onKey(String(key), "Laser pointer", () => {
            dot.hidden = !dot.hidden;
            root.classList.toggle("se-laser-active", !dot.hidden);
        });
        return () => {
            root.removeEventListener("pointermove", move);
            root.classList.remove("se-laser-active");
            dot.remove();
        };
    },
};
