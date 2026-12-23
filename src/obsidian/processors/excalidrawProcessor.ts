import type { Processor } from "../../@types";
import type { SlidesHost } from "../../platform/slidesHost";

export class ExcalidrawProcessor implements Processor {
    private excalidrawImageRegex =
        /!\[\[(.*\.excalidraw)\|?([^\]]*)??\]\]\s?(<!--.*-->)?/i;

    private utils: SlidesHost;

    constructor(utils: SlidesHost) {
        this.utils = utils;
    }

    process(markdown: string) {
        return markdown
            .split("\n")
            .map((line) => {
                if (this.excalidrawImageRegex.test(line))
                    return this.transformLine(line);
                return line;
            })
            .join("\n");
    }

    private transformLine(line: string) {
        const [, image, ext, comment] = this.excalidrawImageRegex.exec(line);
        const imgFile = this.utils.findMediaFile(image);

        if (imgFile === null) {
            this.utils.notify(
                `Cannot find Image for ${image}. Make sure to activate Auto-export SVG/PNG in Excalidraw Settings.`,
                8000,
            );
            return line;
        }
        return `![[${imgFile}${ext === undefined ? "" : `|${ext}`}]] ${comment ?? ""}`;
    }
}
