import { matchElements } from "./animate.js";
import { createBehaviors } from "./behaviors.js";
import { renderDiagrams } from "./diagrams.js";
import { createOverlay } from "./overlay.js";
import { connectServer } from "./live.js";
import { createNoteSteps } from "./notes.js";
import { connectDeck, isPreview } from "./present.js";
import { showProblems } from "./preview.js";
import {
    isReceiver,
    isSpeakerFrame,
    move,
    receive,
    tell,
} from "./receiver.js";
import { isSpeakerView, showSpeakerView } from "./speaker.js";
import { createStore } from "./store.js";
import { createToolbar } from "./toolbar.js";

const ICONS = {
    overview:
        '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    speaker:
        '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8M7 8h6M7 11.5h3"/>',
};

/**
 * Browser half of Slides++. The page passes what the compiler knows
 * about each slide in `slidesPlus`, one of its options for Reveal.
 */
const behaviors = createBehaviors();
let toolbar = null;

window.SlidesPlus = {
    id: "slides-plus",

    /** Register `{ id, options, setup(context) }` before the deck starts. */
    use: (behavior) => behaviors.add(behavior),

    isPreview,

    /** Show the deck, or the speaker view when the address asks for it. */
    start(options) {
        // Small frames would only show a part of the slide otherwise.
        const settings = { minScale: 0.01, ...options };
        if (isSpeakerView()) showSpeakerView(settings, behaviors);
        else window.Reveal.initialize(settings);
    },

    async init(deck) {
        const settings = deck.getConfig();
        const config = settings.slidesPlus ?? {};
        const root = deck.getRevealElement();
        const printing = deck.isPrintView();
        const interactive = !printing && !isReceiver();
        settings.autoAnimateMatcher ??= matchElements;
        styleCharts(root);
        createOverlay(deck, config);
        root.classList.toggle("se-preview", isPreview());
        root.classList.toggle("se-still", config.transitions === false);
        const isEditing = settings.editMode && isPreview();
        if (interactive && config.toolbar && !isEditing) {
            toolbar = createToolbar(root);
        }
        deck.on("ready", () => {
            const steps = createNoteSteps(deck, config.noteSteps !== false);
            const shared = {
                store: createStore(config),
                slides: config.slides ?? [],
                live: config.live,
            };
            if (isReceiver()) {
                showInSpeakerView(deck, steps, shared);
                return;
            }
            const other = printing
                ? null
                : connectDeck(deck, steps, behaviors.deliver);
            behaviors.start(deck, {
                ...shared,
                addButton: (_id, button) => toolbar?.add(button) ?? null,
                send: (id, data) => other?.send(id, data),
            });
            if (!other) return;
            connectPhone(deck, config, other);
            deck.addKeyBinding(
                { keyCode: 83, key: "S", description: "Speaker view" },
                other.openSpeakerView,
            );
            toolbar?.add({
                icon: ICONS.overview,
                label: "Overview",
                key: "O",
                onClick: () => deck.toggleOverview(),
            });
            toolbar?.add({
                icon: ICONS.speaker,
                label: "Speaker view",
                key: "S",
                onClick: other.openSpeakerView,
            });
            showProblems(deck, config.diagnostics);
        });
        await renderDiagrams(root, config.diagrams, settings);
    },

    destroy() {
        behaviors.stop();
        toolbar?.remove();
    },
};

/** The current slide there has the extensions that a speaker can use. */
function showInSpeakerView(deck, steps, shared) {
    const actions = new Map();
    if (isSpeakerFrame()) {
        behaviors.start(deck, {
            ...shared,
            speaker: true,
            addButton(id, { onClick, ...button }) {
                actions.set(id, onClick);
                tell({ button: { id, ...button } });
                return null;
            },
            send: (to, data) => tell({ to, data }),
        });
    }
    receive(deck, {
        steps,
        deliver: behaviors.deliver,
        press: (id) => actions.get(id)?.(),
    });
}

/** A phone moves the slides, and points at them in both windows. */
function connectPhone(deck, config, other) {
    const role = isPreview() ? "preview" : "deck";
    const server = connectServer(config, role, ({ step, to, data }) => {
        if (step) move(deck, step);
        if (to) {
            behaviors.deliver(to, data);
            other.send(to, data);
        }
    });
    const report = () =>
        server.report({
            state: deck.getState(),
            number: deck.getSlidePastCount() + 1,
            total: deck.getTotalSlides(),
            laser: behaviors.has("laser"),
        });
    other.onChange(report);
    report();
}

/** Charts are drawn on a canvas, where the theme's CSS has no effect. */
function styleCharts(root) {
    if (!window.Chart) return;
    const { color, fontFamily, fontSize } = getComputedStyle(root);
    const { defaults } = window.Chart;
    defaults.color = color;
    defaults.font.family = fontFamily;
    defaults.font.size = Number.parseFloat(fontSize) * 0.6;
}
