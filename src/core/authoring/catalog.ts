import type { CompiledDeck } from "../compile";
import type { Theme } from "../resources/theme";
import { type CONTROL, type DIRECTIVES, endName } from "../syntax/parser";
import { type Dict, isDict, toText } from "../types";

export interface Entry {
    name: string;
    detail: string;
}

export interface CommandEntry extends Entry {
    /** Slots to fill in, or null when the command has no end marker. */
    slots: string[] | null;
}

/** An argument, with its known values. */
export interface ArgumentEntry extends Entry {
    values: Entry[];
}

const COMMANDS: Record<
    (typeof DIRECTIVES)[number] | (typeof CONTROL)[number],
    string
> = {
    slide: "Template, theme, background and values of this slide",
    set: "Values for this slide and all after it",
    style: "Classes and styles for the element above",
    mermaid: "Options for the diagrams on this slide",
    if: "Show content when a condition is true",
    elseif: "Another condition",
    else: "Content for when no condition is true",
    for: "Repeat content for each item in a list",
    slot: "Start a named part of a component",
};
const BLOCKS = new Set<string>(["if", "for"]);

const STYLES = [
    "font-size",
    "color",
    "background",
    "width",
    "height",
    "text-align",
    "margin",
    "padding",
    "opacity",
];
const DIAGRAMS: ArgumentEntry[] = [
    argument("fontSize", "Text size, e.g. 24px"),
    argument("renderer", "Program that draws the diagram", ["pele", "mermaid"]),
    argument("theme", "Mermaid theme", [
        "default",
        "neutral",
        "dark",
        "forest",
        "base",
    ]),
    argument("look", "Drawing style", ["classic", "handDrawn"]),
    argument("primaryColor", "Fill of nodes"),
    argument("primaryBorderColor", "Border of nodes"),
    argument("primaryTextColor", "Text in nodes"),
    argument("lineColor", "Color of lines"),
];
const TRANSITIONS = ["none", "fade", "slide", "convex", "concave", "zoom"];

function argument(
    name: string,
    detail: string,
    values: (string | Entry)[] = [],
): ArgumentEntry {
    return {
        name,
        detail,
        values: values.map((value) =>
            typeof value === "string" ? { name: value, detail: "" } : value,
        ),
    };
}

/** Everything that can be written on a slide with a given theme. */
export class Catalog {
    constructor(
        private readonly deck: CompiledDeck,
        private readonly theme: Theme | null,
    ) {}

    commands(): CommandEntry[] {
        const components = this.deck.components.all(this.theme);
        return [
            ...Object.entries(COMMANDS).map(
                ([name, detail]): CommandEntry => ({
                    name,
                    detail,
                    slots: BLOCKS.has(name) ? [] : null,
                }),
            ),
            ...components.map(({ name, description, slots }) => ({
                name,
                detail: description,
                slots:
                    slots.length > 0
                        ? slots.filter((slot) => slot !== "default")
                        : null,
            })),
        ];
    }

    slots(component: string): string[] {
        return this.deck.components.get(component, this.theme)?.slots ?? [];
    }

    /** @param given Arguments that are already there. */
    arguments(command: string, given: Dict): ArgumentEntry[] {
        switch (command) {
            case "slide":
                return [
                    ...this.templateProps(given.template),
                    ...this.slideOptions(),
                    ...this.variables(),
                ];
            case "set":
                return this.variables();
            case "style":
                return this.styles();
            case "slot":
                return [argument("bg", "Background"), ...this.styles()];
            case "mermaid":
                return DIAGRAMS;
        }
        const component = this.deck.components.get(command, this.theme);
        return Object.entries(component?.props ?? {}).map(([name, prop]) =>
            argument(
                name,
                prop.description || describeDefault(prop.default),
                name === "class" ? this.classes() : prop.values,
            ),
        );
    }

    private styles(): ArgumentEntry[] {
        return [
            argument("class", "Classes of the theme", this.classes()),
            ...STYLES.map((name) => argument(name, "")),
        ];
    }

    private slideOptions(): ArgumentEntry[] {
        const { themes } = this.deck;
        const none = { name: "none", detail: "" };
        return [
            argument("template", "Layout", this.files("templates")),
            argument("theme", "Another theme for this slide", themes.names()),
            argument("overlay", "Bars above the slide", [
                ...this.files("overlays"),
                none,
            ]),
            argument("clear", "Forget headings from here on", [
                "h1",
                "h2",
                "h3",
            ]),
            argument("class", "Classes of the theme", this.classes()),
            argument("bg", "Background color"),
            argument("font-size", "Size of text on this slide, e.g. 28px"),
            argument("transition", "Change to this slide", TRANSITIONS),
            argument("visibility", "Leave the slide out", ["hidden"]),
        ];
    }

    private files(folder: "templates" | "overlays"): Entry[] {
        return this.deck.themes
            .list(this.theme, folder)
            .map(({ name, properties }) => ({
                name,
                detail: toText(properties.description),
            }));
    }

    private templateProps(template: unknown): ArgumentEntry[] {
        const file = this.deck.themes
            .list(this.theme, "templates")
            .find(({ name }) => name === toText(template));
        const props = file?.properties.props;
        return Object.entries(isDict(props) ? props : {}).map(([name, value]) =>
            argument(name, describeDefault(value)),
        );
    }

    private variables(): ArgumentEntry[] {
        const { vars } = this.deck.properties;
        return Object.entries({
            ...this.theme?.manifest.vars,
            ...(isDict(vars) ? vars : {}),
        }).map(([name, value]) => argument(name, describeDefault(value)));
    }

    private classes(): Entry[] {
        return Object.entries(this.theme?.manifest.classes ?? {}).flatMap(
            ([element, classes]) =>
                Object.entries(classes ?? {}).map(([name, detail]) => ({
                    name,
                    detail: `${element}: ${toText(detail)}`,
                })),
        );
    }
}

function describeDefault(value: unknown): string {
    const text = toText(value);
    return text ? `Default: ${text}` : "";
}

/** Text to insert for a command, with the caret where arguments go. */
export function commandText(
    { name, slots }: CommandEntry,
    tag: boolean,
): {
    text: string;
    caret: number;
} {
    const write = (text: string) => (tag ? `{% ${text} %}` : `<!--${text}-->`);
    // The opening mark is in the note already.
    const open = `${name} `;
    const body = slots?.map((slot) => `${write(`slot ${slot}`)}\n\n`).join("");
    const last = write(tag ? `end${name}` : endName(name));
    const end = slots ? `\n${body || "\n"}${last}` : "";
    return { text: `${open}${tag ? "%}" : "-->"}${end}`, caret: open.length };
}
