import { createBehaviors } from "./behaviors.js";
import { renderDiagrams } from "./diagrams.js";
import { createOverlay } from "./overlay.js";
import { reloadOnChange, showProblems } from "./preview.js";

/**
 * Browser half of Slides++. The page passes what the compiler knows
 * about each slide in `Reveal.initialize({ slidesPlus })`.
 */
const behaviors = createBehaviors();

window.SlidesPlus = {
    id: "slides-plus",

    /** Register `{ id, options, setup(context) }` before Reveal starts. */
    use: (behavior) => behaviors.add(behavior),

    async init(deck) {
        const config = deck.getConfig().slidesPlus ?? {};
        const root = deck.getRevealElement();
        styleCharts(root);
        createOverlay(deck, config);
        reloadOnChange(config.live);
        deck.on("ready", () => {
            behaviors.start(deck);
            showProblems(deck, config.diagnostics);
        });
        await renderDiagrams(root, config.diagrams, deck.getConfig());
    },

    destroy: () => behaviors.stop(),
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
