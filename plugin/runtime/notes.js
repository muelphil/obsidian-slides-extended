/** Clicks in speaker notes: `first [click] second` takes one more step. */

const CLICK = /\[click\]/i;
/** These stay in one piece. */
const WHOLE = ".katex, mjx-container, svg, img, video, canvas";
const STEP = "se-note-step";

/** Tags the parts of all notes with their click. Clicks only take a step while they are on. */
export function createNoteSteps(deck, isEnabled) {
    const clicks = new Map();
    for (const notes of deck
        .getSlidesElement()
        .querySelectorAll("aside.notes")) {
        const slide = notes.closest("section");
        const before = clicks.get(slide)?.count ?? 0;
        const count = tagParts(notes, before);
        if (count > 0) clicks.set(slide, { notes, count });
    }

    return {
        /** Reveal then steps through empty fragments, in all windows alike. */
        set(isOn) {
            for (const [slide, { notes, count }] of clicks) {
                for (const step of slide.querySelectorAll(`.${STEP}`)) {
                    step.remove();
                }
                const missing = count - ownSteps(slide);
                for (let i = 0; isOn && isEnabled && i < missing; i++) {
                    const step = document.createElement("i");
                    step.className = `fragment ${STEP}`;
                    // Notes are hidden, so the slide keeps its layout.
                    notes.append(step);
                }
                deck.syncFragments(slide);
            }
        },
        /** How many clicks the notes of a slide have, or 0 if they do not matter. */
        count: (slide) =>
            isEnabled ? (clicks.get(slide)?.count ?? 0) : 0,
    };
}

/** Steps of a slide that change something on it. */
export function ownSteps(slide) {
    const fragments = slide.querySelectorAll(
        `.fragment:not(.disabled, .${STEP})`,
    );
    return new Set(
        [...fragments].map((element) => element.dataset.fragmentIndex),
    ).size;
}

/** Returns the click that the notes end with. */
function tagParts(notes, first) {
    if (!CLICK.test(notes.textContent)) return first;
    let step = first;
    const visit = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            if (node.data.trim() === "") return;
            const parts = node.data.split(new RegExp(CLICK, "gi"));
            const spans = parts.map((text, index) => {
                const span = document.createElement("span");
                span.dataset.seStep = step + index;
                // `one[click]two` are two words.
                span.textContent = index > 0 ? ` ${text.trimStart()}` : text;
                return span;
            });
            step += parts.length - 1;
            node.replaceWith(
                ...spans.filter((span) => span.textContent.trim()),
            );
        } else if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.matches(WHOLE)) {
                node.dataset.seStep = step;
                return;
            }
            for (const child of [...node.childNodes]) visit(child);
            // The number or bullet of an item.
            const [inner] = node.querySelectorAll("[data-se-step]");
            if (node.matches("li") && inner) {
                node.dataset.seStep = inner.dataset.seStep;
            }
        }
    };
    visit(notes);
    return step;
}
