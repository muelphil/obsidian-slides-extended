import { type Extension, type Range, StateEffect } from "@codemirror/state";
import {
    Decoration,
    type DecorationSet,
    type EditorView,
    ViewPlugin,
    type ViewUpdate,
    WidgetType,
} from "@codemirror/view";
import { debounce, editorInfoField, editorLivePreviewField } from "obsidian";
import type { Token } from "../core/syntax/tokens";
import type { AuthoredNote } from "./authoring";
import { chipText, pillClass } from "./pill";

const REFRESH_DELAY = 400;
const refresh = StateEffect.define<null>();

type Mark = Exclude<Token, { type: "text" }>;

export interface LivePreviewOptions {
    open(path: string, text: string): AuthoredNote | null;
    /** Show results in place of `{{ }}` and inline components. */
    showResults(): boolean;
}

class Chip extends WidgetType {
    constructor(
        private readonly text: string,
        private readonly source: string,
        private readonly kind: Mark["type"],
    ) {
        super();
    }

    eq(other: Chip): boolean {
        return other.text === this.text && other.source === this.source;
    }

    toDOM(view: EditorView): HTMLElement {
        return view.dom.ownerDocument.body.createSpan({
            cls: `se-chip se-chip-${this.kind}`,
            text: this.text || "∅",
            attr: { "aria-label": this.source },
        });
    }

    /** Clicking puts the cursor there, which shows the source. */
    ignoreEvent(): boolean {
        return false;
    }
}

/** Highlights commands, and shows results until the cursor is on them. */
export function livePreview(options: LivePreviewOptions): Extension {
    class SlideSyntax {
        decorations: DecorationSet = Decoration.none;
        private note: AuthoredNote | null = null;
        private tokens: Mark[] = [];
        private readonly refreshLater = debounce(
            (view: EditorView) => {
                if (view.dom.isConnected) {
                    view.dispatch({ effects: refresh.of(null) });
                }
            },
            REFRESH_DELAY,
            true,
        );

        constructor(view: EditorView) {
            this.read(view);
            this.decorations = this.decorate(view);
        }

        update(update: ViewUpdate) {
            const { view, startState, state } = update;
            const refreshed = update.transactions.some((transaction) =>
                transaction.effects.some((effect) => effect.is(refresh)),
            );
            const renamed =
                startState.field(editorInfoField, false)?.file !==
                state.field(editorInfoField, false)?.file;
            if (refreshed || renamed) this.read(view);
            else if (update.docChanged) {
                this.tokenize(view);
                this.refreshLater(view);
            }
            const modeChanged =
                startState.field(editorLivePreviewField, false) !==
                state.field(editorLivePreviewField, false);
            if (
                refreshed ||
                renamed ||
                modeChanged ||
                update.docChanged ||
                update.selectionSet ||
                update.viewportChanged
            ) {
                this.decorations = this.decorate(view);
            }
        }

        destroy() {
            this.refreshLater.cancel();
        }

        /** Compiling is too slow for every key press. */
        private read(view: EditorView) {
            const path = view.state.field(editorInfoField, false)?.file?.path;
            this.note = path
                ? options.open(path, view.state.doc.toString())
                : null;
            this.tokenize(view);
        }

        private tokenize(view: EditorView) {
            this.tokens = this.note?.tokens(view.state.doc.toString()) ?? [];
        }

        private decorate(view: EditorView): DecorationSet {
            const { from, to } = view.viewport;
            return Decoration.set(
                this.tokens
                    .filter(({ start, end }) => end >= from && start <= to)
                    .flatMap((token) => this.decorateToken(view, token)),
                true,
            );
        }

        private decorateToken(
            { state }: EditorView,
            token: Mark,
        ): Range<Decoration>[] {
            const { start, end } = token;
            const source = state.sliceDoc(start, end);
            const line = state.doc.lineAt(start);
            const editing = state.selection.ranges.some(
                (range) => range.from <= end && range.to >= start,
            );
            // Editor plugins may only replace text within a line.
            const rendered =
                state.field(editorLivePreviewField, false) === true &&
                !editing &&
                end <= line.to;
            const inline =
                token.type === "value" || this.note?.isInline(token.name);
            const result =
                inline && (rendered || token.type === "value")
                    ? chipText(
                          token,
                          source,
                          this.note?.previewAt(line.number - 1) ?? null,
                      )
                    : null;
            if (rendered && result && !result.error && options.showResults()) {
                const widget = new Chip(result.text, source, token.type);
                return [Decoration.replace({ widget }).range(start, end)];
            }
            const classes =
                token.type === "value" ? "se-value" : pillClass(token);
            const title = result?.error;
            const marks = [
                Decoration.mark({
                    class: title ? `${classes} se-invalid` : classes,
                    attributes: title ? { "aria-label": title } : {},
                }).range(start, end),
            ];
            if (token.type === "command") {
                const name = start + source.search(/[A-Za-z]/);
                const length = /^[\w-]*?(?=-->|[^\w-]|$)/.exec(
                    state.sliceDoc(name, end),
                )?.[0].length;
                if (length) {
                    marks.push(
                        Decoration.mark({ class: "se-command-name" }).range(
                            name,
                            name + length,
                        ),
                    );
                }
                if (rendered) {
                    const hidden = Decoration.replace({});
                    marks.push(
                        hidden.range(start, start + 4),
                        hidden.range(end - 3, end),
                    );
                }
            }
            return marks;
        }
    }
    return ViewPlugin.fromClass(SlideSyntax, {
        decorations: (plugin) => plugin.decorations,
    });
}
