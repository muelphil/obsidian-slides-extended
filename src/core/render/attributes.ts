import { type Dict, toText } from "../types";

/** Names Reveal knows as `data-…`. */
const REVEAL = new Set([
    "background",
    "background-color",
    "background-gradient",
    "background-image",
    "background-size",
    "background-position",
    "background-repeat",
    "background-opacity",
    "background-video",
    "background-iframe",
    "background-transition",
    "transition",
    "transition-speed",
    "auto-animate",
    "auto-animate-id",
    "autoslide",
    "visibility",
    "state",
    "timing",
]);
/** Handled by the annotation syntax that slides already had. */
const PASSED = new Set([
    "bg",
    "class",
    "style",
    "id",
    "align",
    "align-content",
    "justify-content",
    "animate",
    "border",
    "filter",
    "opacity",
    "pad",
    "rotate",
    "skip",
]);
/** Short names, the same as on `<!--slide-->` and `<!--grid-->`. */
const STYLE_NAMES: Dict = { bg: "background", pad: "padding" };
/** Instructions for the compiler. */
const RESERVED = new Set(["template", "theme", "overlay", "clear"]);

export interface SlideSettings {
    attributes: Dict;
    /** Everything the compiler does not know is a variable. */
    vars: Dict;
    template?: unknown;
    theme?: unknown;
    overlay?: unknown;
    clear?: unknown;
}

export function classifySlideArgs(args: Dict): SlideSettings {
    const result: SlideSettings = { attributes: {}, vars: {} };
    for (const [key, value] of Object.entries(args)) {
        if (RESERVED.has(key)) result[key as "template"] = value;
        else if (REVEAL.has(key)) result.attributes[`data-${key}`] = value;
        else if (PASSED.has(key) || key.startsWith("data-")) {
            result.attributes[key] = value;
        } else result.vars[key] = value;
    }
    return result;
}

/** Combine attributes. Classes and styles add up, others are replaced. */
export function mergeAttributes(...layers: Dict[]): Dict {
    const result: Dict = {};
    for (const layer of layers) {
        for (const [key, value] of Object.entries(layer)) {
            const separator = { class: " ", style: "; " }[key];
            result[key] =
                separator && result[key]
                    ? [result[key], value].map(toText).join(separator)
                    : value;
        }
    }
    return result;
}

export function attributeText(attributes: Dict): string {
    return Object.entries(attributes)
        .filter(([, value]) => value !== undefined && value !== null)
        .map(([key, value]) => `${key}="${escapeAttribute(toText(value))}"`)
        .join(" ");
}

export function escapeAttribute(text: string): string {
    return text.replace(/"/g, "&quot;").replace(/\n/g, " ");
}

/** `<!--style class="compact" font-size="20px"-->` for the element before it. */
export function elementAnnotation(args: Dict): string {
    return `<!-- .element: ${attributeText(styleAttributes(args))} -->`;
}

/** `<!--slot left class="card" bg="#eee"-->` for the box around a slot. */
export function slotAttributes(args: Dict): string {
    return attributeText(
        mergeAttributes({ class: "se-slot" }, styleAttributes(args)),
    );
}

/** Attributes stay attributes, and everything else is CSS. */
function styleAttributes(args: Dict): Dict {
    const attributes: Dict = {};
    const styles: string[] = [];
    for (const [key, value] of Object.entries(args)) {
        if (/^(class|id|title|data-.+)$/.test(key)) attributes[key] = value;
        else if (key === "style") styles.push(toText(value));
        else styles.push(`${STYLE_NAMES[key] ?? key}: ${toText(value)}`);
    }
    if (styles.length > 0) attributes.style = styles.join("; ");
    // Headings and bold text have colors of their own in most themes.
    return args.color === undefined
        ? attributes
        : mergeAttributes(attributes, { class: "se-colored" });
}
