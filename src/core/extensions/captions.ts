import { replaceOutsideCode } from "../syntax/replace";
import type { DeckExtension } from "./index";

const CAPTION =
    /^([ \t]*!(?:\[\[[^\]\n]+\]\]|\[[^\]\n]*\]\([^)\n]+\)))[ \t]*(?:—|--)[ \t]+(\S.*)$/dgm;

/** `![[plot.png]] — North plot` becomes a figure with a caption. */
export const captions: DeckExtension = {
    id: "captions",
    name: "Captions",
    description: "Turn “![[image.png]] — text” into an image with a caption.",
    before: (markdown) =>
        replaceOutsideCode(markdown, CAPTION, ([, image = "", text = ""]) =>
            [
                "<!--figure-->",
                image.trim(),
                "<!--slot caption-->",
                text.trim(),
                "<!--figure-end-->",
            ].join("\n"),
        ),
};
