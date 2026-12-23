/** Helpers while a deck is being written. They are absent in exports. */

/** Reload the page when the server says that a note has changed. */
export function reloadOnChange(address) {
    // The preview pane in Obsidian reloads its frame itself.
    const printing = window.location.search.includes("print-pdf");
    if (!address || printing || window.parent !== window) return;
    const events = new EventSource(address);
    events.addEventListener("reload", () => window.location.reload());
}

/** List problems in the preview pane, never in front of an audience. */
export function showProblems(deck, diagnostics) {
    if (!diagnostics?.length || window.parent === window) return;
    const list = document.createElement("details");
    list.className = "se-problems";
    const summary = document.createElement("summary");
    summary.textContent =
        diagnostics.length === 1
            ? "1 problem"
            : `${diagnostics.length} problems`;
    list.append(summary);
    for (const { slide, severity, message, file } of diagnostics) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = `se-problem-${severity}`;
        item.textContent = [slide && `Slide ${slide}`, file, message]
            .filter(Boolean)
            .join(" · ");
        if (slide) {
            item.addEventListener("click", () => {
                const target = document.querySelector(
                    `section[data-se-index="${slide}"]`,
                );
                const { h, v } = deck.getIndices(target);
                deck.slide(h, v);
            });
        }
        list.append(item);
    }
    document.body.append(list);
}
