import { createFollower } from "./follow.js";
import { ownSteps } from "./notes.js";

/** What a copy of the deck in another page is for: `current`, `next` or `phone`. */
const role = () => new URLSearchParams(window.location.search).get("receiver");

/** This page is a slide in the speaker view or on a phone. */
export const isReceiver = () => role() !== null;

/** The slide in the speaker view that can be used. */
export const isSpeakerFrame = () => role() === "current";

/** Address parameters of such a copy. */
export const receiverOptions = (role) => ({
    receiver: role,
    controls: false,
    progress: false,
    history: false,
    transition: "none",
    backgroundTransition: "none",
    autoAnimate: false,
    autoSlide: 0,
    viewDistance: 1,
});

export const tell = (message) =>
    window.parent.postMessage({ slidesPlusFrame: message }, "*");

/** Shows what the page around it asks for, and tells what it shows. */
export function receive(deck, { steps, deliver, press }) {
    document.documentElement.classList.add("se-receiver");
    for (const slide of deck.getSlides()) {
        delete slide.dataset.transition;
        delete slide.dataset.backgroundTransition;
    }
    if (isSpeakerFrame()) steps.set(true);
    const { follow, onChange } = createFollower(deck);
    let last = "";
    const report = (followed) => {
        // The overview is only for the speaker. The audience sees the choice.
        if (deck.isOverview()) return;
        const slide = deck.getCurrentSlide();
        const state = deck.getState();
        // One movement can be several changes.
        const text = JSON.stringify(state);
        if (text === last) return;
        last = text;
        tell({
            slide: {
                state,
                followed,
                number: deck.getSlidePastCount() + 1,
                total: deck.getTotalSlides(),
                notes: notesOf(slide),
                step: (state.indexf ?? -1) + 1,
                clicks: steps.count(slide),
            },
        });
    };

    window.addEventListener("message", ({ data, source }) => {
        const message = data?.slidesPlusShow;
        if (source !== window.parent || !message) return;
        const { state, isNext, key, step, button, to, go, bind } = message;
        if (key) deck.triggerKey(key);
        if (step) move(deck, step);
        if (button) press(button);
        if (go) deck.slide(go.h, go.v);
        // The window has this key. It still works after a click on the slide.
        if (bind) deck.addKeyBinding(bind, () => tell({ pressed: bind.keyCode }));
        if (to) deliver(to, message.data);
        if (!state) return;
        const target = isNext ? stateAfter(deck, state) : state;
        if (isNext) tell({ hasNext: target !== null });
        if (!target) return;
        follow({ ...target, overview: false });
        if (!isNext) report(true);
    });
    // Only the current slide moves by itself, for example after a click.
    if (isSpeakerFrame()) onChange((isFollowing) => isFollowing || report(false));
    tell({ ready: true });
    if (isSpeakerFrame()) report(false);
}

export function move(deck, step) {
    if (step > 0) deck.next();
    else deck.prev();
}

function notesOf(slide) {
    const texts = [
        slide?.querySelector(".current-fragment[data-notes]")?.dataset.notes,
        slide?.dataset.notes,
        ...[...(slide?.querySelectorAll("aside.notes") ?? [])].map(
            (element) => element.innerHTML,
        ),
    ];
    return texts.filter(Boolean).join("\n");
}

/** What the audience sees after the next change, or null at the end. */
function stateAfter(deck, state) {
    const slide = deck.getSlide(state.indexh, state.indexv);
    const step = (state.indexf ?? -1) + 1;
    if (!slide) return null;
    if (step < ownSteps(slide)) return { ...state, indexf: step };
    const slides = deck.getSlides();
    const next = slides[slides.indexOf(slide) + 1];
    if (!next) return null;
    const { h, v } = deck.getIndices(next);
    return { ...state, indexh: h, indexv: v, indexf: -1 };
}
