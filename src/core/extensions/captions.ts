import type { DeckExtension } from "./index";
import { replaceOutsideCode } from "./text";

const CAPTION =
    /^([ \t]*!(?:\[\[[^\]\n]+\]\]|\[[^\]\n]*\]\([^)\n]+\)))[ \t]*(?:—|--)[ \t]+(\S.*)$/gm;

/** `![[plot.png]] — North plot` becomes a figure with a caption. */
export const captions: DeckExtension = {
    id: "captions",
    name: "Captions",
    description: "Turn “![[image.png]] — text” into an image with a caption.",
    before: (markdown) =>
        replaceOutsideCode(
            markdown,
            CAPTION,
            ([, image, text]) =>
                `<!--figure caption="${text.trim().replace(/"/g, "&quot;")}"-->\n${image.trim()}\n<!--figure-end-->`,
        ),
    components: [
        {
            name: "figure",
            properties: {
                description: "Image or diagram with a caption",
                slots: ["default"],
                props: { caption: "", class: "" },
            },
            body: `<figure class="se-figure {{ props.class }}">

{{ slots.default }}

<figcaption>

{{ props.caption }}

</figcaption>
</figure>`,
        },
    ],
};
