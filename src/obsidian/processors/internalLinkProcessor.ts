import type { Options, Processor } from "../../@types";
import type { SlidesHost } from "../../platform/slidesHost";

export class InternalLinkProcessor implements Processor {
    private utils: SlidesHost;

    constructor(utils: SlidesHost) {
        this.utils = utils;
    }

    private regex = /(?<=[^!]|^)\[\[(?:([^\]]*?)\|)?([^\]]*)\]\]/gm;

    process(markdown: string, options: Options) {
        if (options.enableLinks) {
            return markdown.replaceAll(
                this.regex,
                (_sub, first: string | undefined, second: string) => {
                    return `[${second}](obsidian://open?vault=${encodeURI(this.utils.vaultName)}&file=${encodeURI(
                        first === undefined ? second : first,
                    )})`;
                },
            );
        }
        return markdown.replaceAll(this.regex, "$2");
    }
}
