import { matchElements } from "./animate.js";
import { createBehaviors } from "./behaviors.js";
import { renderDiagrams } from "./diagrams.js";
import { createOverlay } from "./overlay.js";
import { connectDeck, isPreview, isReceiver } from "./present.js";
import { reloadOnChange, showProblems } from "./preview.js";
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
        if (isSpeakerView()) showSpeakerView(options);
        else window.Reveal.initialize(options);
    },

    async init(deck) {
        const settings = deck.getConfig();
        const config = settings.slidesPlus ?? {};
        const root = deck.getRevealElement();
        const interactive = !deck.isPrintView() && !isReceiver();
        settings.autoAnimateMatcher ??= matchElements;
        styleCharts(root);
        createOverlay(deck, config);
        reloadOnChange(config.live);
        const openSpeakerView = deck.isPrintView()
            ? () => {}
            : connectDeck(deck);
        root.classList.toggle("se-preview", isPreview());
        const isEditing = settings.editMode && isPreview();
        if (interactive && config.toolbar && !isEditing) {
            toolbar = createToolbar(root);
        }
        if (interactive) {
            deck.addKeyBinding(
                { keyCode: 83, key: "S", description: "Speaker view" },
                openSpeakerView,
            );
        }
        deck.on("ready", () => {
            if (!isReceiver()) {
                behaviors.start(deck, {
                    toolbar,
                    store: createStore(config),
                    slides: config.slides ?? [],
                });
            }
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
                onClick: openSpeakerView,
            });
            if (!isReceiver()) showProblems(deck, config.diagnostics);
        });
        await renderDiagrams(root, config.diagrams, settings);
    },

    destroy() {
        behaviors.stop();
        toolbar?.remove();
    },
};

/** Charts are drawn on a canvas, where the theme's CSS has no effect. */
function styleCharts(root) {
    if (!window.Chart) return;
    const { color, fontFamily, fontSize } = getComputedStyle(root);
    const { defaults } = window.Chart;
    defaults.color = color;
    defaults.font.family = fontFamily;
    defaults.font.size = Number.parseFloat(fontSize) * 0.6;
}
