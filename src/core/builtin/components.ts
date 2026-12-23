import type { ComponentSource } from "../resources/components";

/**
 * Components that work without a theme. They use the same format as component
 * files in a vault, and a file with the same name replaces them.
 */
export const BUILTIN_COMPONENTS: ComponentSource[] = [
    {
        name: "grid",
        properties: {
            description: "Place content freely on the slide",
            slots: ["default"],
            props: {
                drag: { description: "Width and height in %, e.g. 60 40" },
                drop: { description: "Left and top in %, or a named position" },
                flow: { values: ["col", "row"] },
                align: {
                    values: [
                        "left",
                        "right",
                        "center",
                        "justify",
                        "block",
                        "top",
                        "bottom",
                        "topleft",
                        "topright",
                        "bottomleft",
                        "bottomright",
                        "stretch",
                    ],
                },
                pad: { description: "Inner spacing, e.g. 20px" },
                bg: { description: "Background color" },
                border: { description: "CSS border" },
                class: { description: "CSS classes" },
            },
        },
        body: "<grid {{ attributes }}>\n\n{{ slots.default }}\n\n</grid>",
    },
    {
        name: "split",
        properties: {
            description: "Distribute paragraphs over columns",
            slots: ["default"],
            props: {
                even: { values: ["true"] },
                left: { description: "Share of the left column" },
                right: { description: "Share of the right column" },
                gap: { description: "Space between columns in em" },
            },
        },
        body: "<split {{ attributes }}>\n\n{{ slots.default }}\n\n</split>",
    },
    {
        name: "block",
        properties: {
            description: "Group content, for example to give it a class",
            slots: ["default"],
            props: { class: "", style: "" },
        },
        body: `<div class="block {{ props.class }}" style="{{ props.style }}">

{{ slots.default }}

</div>`,
    },
    {
        name: "columns",
        properties: {
            description: "Two or three columns",
            slots: ["left", "middle", "right"],
            props: {
                widths: { description: "Column widths, e.g. 2fr 1fr" },
                gap: { default: "1em" },
                align: {
                    default: "start",
                    values: ["start", "center", "end", "stretch"],
                },
                class: "",
            },
        },
        body: `<div class="se-columns {{ props.class }}" style="grid-template-columns: {{ props.widths | default(slots.middle ? '1fr 1fr 1fr' : '1fr 1fr') }}; gap: {{ props.gap }}; align-items: {{ props.align }}">
<div class="se-slot">

{{ slots.left | default(slots.default) }}

</div>
<!--if slots.middle-->
<div class="se-slot">

{{ slots.middle }}

</div>
<!--ifend-->
<div class="se-slot">

{{ slots.right }}

</div>
</div>`,
    },
    {
        name: "quadrants",
        properties: {
            description: "Two rows of two boxes",
            slots: ["nw", "ne", "sw", "se"],
            props: { gap: { default: "1em" }, class: "" },
        },
        body: `<div class="se-quadrants {{ props.class }}" style="gap: {{ props.gap }}">
<!--for name in ["nw", "ne", "sw", "se"]-->
<div class="se-slot">

{{ slots[name] }}

</div>
<!--forend-->
</div>`,
    },
    {
        name: "toc",
        properties: {
            description: "Table of contents",
            props: {
                depth: { default: 2, description: "Deepest heading level" },
                from: { default: 2, description: "First heading level" },
                current: {
                    default: false,
                    description: "Only entries of the active section",
                    values: ["true", "false"],
                },
                class: "",
            },
        },
        body: `<nav class="se-toc {{ props.class }}">
<!--for item in outline-->
<!--if item.level >= props.from and item.level <= props.depth and (not props.current or item.parent.id == headings.h2.current.id)-->
<a class="se-toc-item se-toc-{{ item.parent.level >= props.from ? item.level : props.from }}" href="{{ item.href }}"><span class="se-toc-index">{{ item.level == props.from ? item.index : item.number }}</span> <span class="se-toc-title">{{ item.title }}</span></a>
<!--ifend-->
<!--forend-->
</nav>`,
    },
    {
        name: "sections",
        properties: {
            description: "Bar with all headings of a level and the active one",
            props: { level: { default: 2, values: ["1", "2", "3"] } },
        },
        body: `<nav class="se-sections">
<!--for item in headings["h" ~ props.level].items-->
<a class="se-section{{ item.active ? ' active' : item.past ? ' past' : '' }}" href="{{ item.href }}">{{ item.title }}</a>
<!--forend-->
</nav>`,
    },
];
