const IDLE = 2500;

/** Draws an icon from the paths of a 24 px SVG. */
export function createIcon(paths) {
    const template = document.createElement("template");
    template.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
    return template.content.firstElementChild;
}

/** Buttons in the corner that show up when the mouse moves. */
export function createToolbar(root) {
    const bar = document.createElement("div");
    bar.className = "se-toolbar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "Presentation");
    let timer;
    const show = ({ pointerType }) => {
        if (pointerType === "touch") return;
        bar.classList.add("is-visible");
        clearTimeout(timer);
        timer = setTimeout(() => bar.classList.remove("is-visible"), IDLE);
    };
    root.addEventListener("pointermove", show);

    return {
        add({ icon, label, key, onClick }) {
            const button = document.createElement("button");
            button.type = "button";
            button.title = key ? `${label} (${key})` : label;
            button.setAttribute("aria-label", label);
            button.append(createIcon(icon));
            button.addEventListener("click", (event) => {
                event.stopPropagation();
                // Otherwise the space bar presses it again.
                button.blur();
                onClick();
            });
            bar.append(button);
            if (!bar.isConnected) root.append(bar);
            return button;
        },
        remove() {
            clearTimeout(timer);
            root.removeEventListener("pointermove", show);
            bar.remove();
        },
    };
}
