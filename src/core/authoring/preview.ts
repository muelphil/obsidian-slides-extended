import type { CompiledDeck } from "../compile";
import type { SlideInfo } from "../deck/renderer";
import { evaluate } from "../expression/evaluate";
import { MarkdownRenderer } from "../render/renderer";

export interface Preview {
    text: string;
    /** Why the value cannot be shown. */
    error?: string;
}

/** Shows what values and inline components become on one slide. */
export class SlidePreview {
    private readonly known = new Map<string, Preview>();

    constructor(
        private readonly deck: CompiledDeck,
        private readonly slide: SlideInfo,
    ) {}

    /** Result of the expression between `{{` and `}}`. */
    value(source: string): Preview {
        return this.remember(`{{${source}`, () =>
            this.deck.print(
                evaluate(
                    source,
                    this.slide.scope,
                    this.deck.filters,
                    this.deck.print,
                ),
            ),
        );
    }

    /** Output of a command, such as `<!--cite [[Paper]]-->`. */
    markdown(source: string): Preview {
        return this.remember(source, () => {
            const errors: string[] = [];
            const { components, filters, print, tags, themes } = this.deck;
            const renderer = new MarkdownRenderer({
                components,
                filters,
                print,
                tags,
                theme: themes.get(this.slide.theme),
                base: "",
                report: (message) => errors.push(message),
                onDirective: () => {},
                supply: (name, props) =>
                    this.slide.references.supply(name, props),
            });
            const { nodes } = renderer.parse(source);
            const text = renderer.render(nodes, this.slide.scope);
            if (errors.length > 0) throw new Error(errors[0]);
            return text;
        });
    }

    private remember(key: string, compute: () => string): Preview {
        const known = this.known.get(key);
        if (known) return known;
        let result: Preview;
        try {
            result = { text: compute() };
        } catch (error) {
            result = { text: "", error: (error as Error).message };
        }
        this.known.set(key, result);
        return result;
    }
}
