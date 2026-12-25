/**
 * Edit mode: outlines what is on a slide and draws new grids. A drawn area goes
 * into the note in Obsidian, or to the clipboard in a browser.
 */
(() => {
    /** What gets an outline, and its name. The first match counts. */
    const PARTS = [
        ["[data-slides-grid]", "grid"],
        [".se-columns", "columns"],
        [".se-quadrants", "quadrants"],
        [".se-slot", "slot"],
        [".se-figure, figure", "figure"],
        [".block, .callout", "block"],
        ["h1, h2, h3, h4, h5, h6", "heading"],
        ["ul, ol", "list"],
        ["table", "table"],
        ["pre", "code"],
        ["blockquote", "quote"],
        ["img, video, iframe, canvas, svg", "media"],
        ["p, .katex-display", "text"],
    ];
    const LAYOUT = new Set(["grid", "columns", "quadrants", "slot", "figure"]);
    const ALL = PARTS.map(([selector]) => selector).join(", ");
    const IGNORED = "aside, .se-footer, .se-footnotes, .se-overlay, .katex";

    const round = (value) => Math.round(value * 10) / 10;
    const clamp = (value) => Math.min(100, Math.max(0, value));
    const contains = ({ left, top, right, bottom }, { clientX, clientY }) =>
        clientX >= left &&
        clientX <= right &&
        clientY >= top &&
        clientY <= bottom;

    function kindOf(element) {
        return PARTS.find(([selector]) => element.matches(selector))[1];
    }

    /** The grid around the whole slide is not something the author wrote. */
    function isWrapper(element) {
        return (
            element.getAttribute("absolute") === "true" &&
            element.parentElement?.tagName === "SECTION"
        );
    }

    /** Layout elements, and content that is not part of other content. */
    function findParts(slide) {
        return [...slide.querySelectorAll(ALL)].flatMap((element) => {
            if (isWrapper(element) || element.closest(IGNORED)) return [];
            const kind = kindOf(element);
            const parent = element.parentElement.closest(ALL);
            const isNested =
                parent && !isWrapper(parent) && !LAYOUT.has(kindOf(parent));
            const { width, height } = element.getBoundingClientRect();
            if ((isNested && !LAYOUT.has(kind)) || !width || !height) return [];
            return [{ element, kind }];
        });
    }

    /** The box that `drag` and `drop` of a new grid refer to. */
    function findArea(slide, parts) {
        const isOuter = ({ element }) =>
            !element.parentElement.closest(
                "[data-slides-grid]:not([absolute=true])",
            );
        const outer = parts.filter(isOuter);
        const model =
            outer.find(({ kind }) => kind === "grid") ??
            outer.findLast(({ kind }) => kind !== "slot");
        const box = model?.element.offsetParent;
        return box && slide.contains(box) && box !== slide
            ? box
            : (slide.querySelector("[data-slides-grid]") ?? slide);
    }

    function createElement(className, parent) {
        const element = document.createElement("div");
        element.className = className;
        parent.append(element);
        return element;
    }

    async function copy(text) {
        await navigator.clipboard.writeText(text);
        const toast = createElement("slides-plus-copied-toast", document.body);
        toast.textContent = "Copied. Paste it into your note.";
        requestAnimationFrame(() => toast.classList.add("is-visible"));
        setTimeout(() => toast.remove(), 1800);
    }

    window.GridEditor = {
        id: "GridEditor",

        init(deck) {
            if (!window.SlidesPlus.isPreview()) return;
            const slides = deck.getSlidesElement();
            const layer = createElement("slides-plus-edit-layer", slides);
            const readout = createElement(
                "slides-plus-coordinates",
                document.body,
            );
            document.body.classList.add("slides-plus-edit-mode");
            let outlines = [];
            let area = null;
            let drawing = null;

            /** Position in percent of a box. */
            const relative = (rect, box) => ({
                left: round(((rect.left - box.left) / box.width) * 100),
                top: round(((rect.top - box.top) / box.height) * 100),
                width: round((rect.width / box.width) * 100),
                height: round((rect.height / box.height) * 100),
            });
            const put = (element, rect) => {
                const box = relative(rect, layer.getBoundingClientRect());
                for (const [name, value] of Object.entries(box)) {
                    element.style[name] = `${value}%`;
                }
            };

            const refresh = () => {
                const slide = deck.getCurrentSlide();
                if (!slide || drawing) return;
                layer.replaceChildren();
                const parts = findParts(slide);
                area = findArea(slide, parts);
                put(
                    createElement("slides-plus-outline is-area", layer),
                    area.getBoundingClientRect(),
                );
                outlines = parts.map(({ element, kind }) => {
                    const outline = createElement("slides-plus-outline", layer);
                    outline.classList.add(
                        LAYOUT.has(kind) ? "is-layout" : "is-content",
                    );
                    outline.dataset.kind = kind;
                    const rect = element.getBoundingClientRect();
                    put(outline, rect);
                    return { outline, kind, rect };
                });
            };

            const pointAt = ({ clientX, clientY }) => {
                const box = area.getBoundingClientRect();
                return {
                    x: round(clamp(((clientX - box.left) / box.width) * 100)),
                    y: round(clamp(((clientY - box.top) / box.height) * 100)),
                };
            };
            /** The area between two points, in percent. */
            const between = (a, b) => ({
                left: Math.min(a.x, b.x),
                top: Math.min(a.y, b.y),
                width: round(Math.abs(a.x - b.x)),
                height: round(Math.abs(a.y - b.y)),
            });
            const describe = ({ left, top, width, height }) =>
                `drag="${Math.round(width)} ${Math.round(height)}" drop="${Math.round(left)} ${Math.round(top)}"`;

            const hover = (event) => {
                const size = ({ rect }) => rect.width * rect.height;
                const [active] = outlines
                    .filter(({ rect }) => contains(rect, event))
                    .sort((a, b) => size(a) - size(b));
                for (const item of outlines) {
                    item.outline.classList.toggle("is-active", item === active);
                }
                const { x, y } = pointAt(event);
                readout.textContent = active
                    ? `${active.kind}: ${describe(relative(active.rect, area.getBoundingClientRect()))}`
                    : `x: ${x}, y: ${y}`;
            };

            const onDown = (event) => {
                if (event.button !== 0 || !area) return;
                event.preventDefault();
                layer.setPointerCapture(event.pointerId);
                drawing = {
                    start: pointAt(event),
                    element: createElement("slides-plus-draw-rect", layer),
                };
            };
            const onMove = (event) => {
                if (!area) return;
                if (!drawing) {
                    hover(event);
                    return;
                }
                const box = between(drawing.start, pointAt(event));
                const outer = area.getBoundingClientRect();
                put(drawing.element, {
                    left: outer.left + (box.left / 100) * outer.width,
                    top: outer.top + (box.top / 100) * outer.height,
                    width: (box.width / 100) * outer.width,
                    height: (box.height / 100) * outer.height,
                });
                readout.textContent = `grid: ${describe(box)}`;
            };
            const stop = () => {
                drawing?.element.remove();
                drawing = null;
            };
            const onUp = (event) => {
                if (!drawing) return;
                const box = between(drawing.start, pointAt(event));
                stop();
                const isStandalone = window.parent === window;
                if (box.width < 1 || box.height < 1) {
                    // A click. The keys should go to the slides then.
                    if (!isStandalone) {
                        window.parent.postMessage(
                            { type: "slides-plus-focus-frame" },
                            "*",
                        );
                    }
                } else if (isStandalone) {
                    void copy(
                        `<!--grid ${describe(box)}-->\n\n<!--grid-end-->\n`,
                    );
                } else {
                    const { h, v } = deck.getIndices();
                    window.parent.postMessage(
                        {
                            type: "slides-plus-grid-draw",
                            ...box,
                            slide: `${h},${v}`,
                        },
                        "*",
                    );
                }
            };
            layer.addEventListener("pointerdown", onDown);
            layer.addEventListener("pointermove", onMove);
            layer.addEventListener("pointerup", onUp);
            layer.addEventListener("pointercancel", stop);

            for (const name of [
                ...["ready", "slidechanged", "slidetransitionend", "resize"],
                ...["fragmentshown", "fragmenthidden"],
            ]) {
                deck.on(name, refresh);
            }
            // Images, diagrams and fonts change the layout when they arrive.
            new ResizeObserver(refresh).observe(slides);
            slides.addEventListener("load", refresh, true);
            slides.addEventListener("animationend", refresh);
            document.fonts?.ready.then(refresh);
            deck.on("ready", () => setTimeout(refresh, 600));
        },
    };
})();
