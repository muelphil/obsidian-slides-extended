import fs from "node:fs";
import path from "node:path";
import type { FuzzyMatch } from "obsidian";
import { FuzzyInputSuggest } from "obsidian-utilities";
import type { SlidesHost } from "../../platform/slidesHost";

/** Stylesheets with colors for code. */
export function getHighlightThemes(host: SlidesHost): string[] {
    const files = host
        .getHighlightSearchPath()
        .filter((folder) => fs.existsSync(folder))
        .flatMap((folder) =>
            fs
                .readdirSync(folder)
                .filter(
                    (file) =>
                        file.endsWith(".css") &&
                        /highlight|hljs/.test(path.join(folder, file)),
                ),
        );
    return [...new Set(files)];
}

export class ThemeInputSuggest extends FuzzyInputSuggest<string> {
    getItemText(item: string): string {
        return item;
    }
    renderNote(_noteEL: HTMLElement, _result: FuzzyMatch<string>): void {
        //no-op
    }
    renderTitle(titleEl: HTMLElement, result: FuzzyMatch<string>): void {
        this.renderMatches(titleEl, result.item, result.match.matches);
    }
}
