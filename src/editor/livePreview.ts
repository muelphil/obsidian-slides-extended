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
import type { FileLink } from "../core/extensions";
import type { AuthoredNote, Mark } from "./authoring";
import type { OpenFile } from "./openFile";
import { chipText, linkAttributes, openLink, pillClass } from "./pill";

const REFRESH_DELAY = 400;
const refresh = StateEffect.define<null>();

export interface LivePreviewOptions {
    open(path: string, text: string): AuthoredNote | null;
    /** Show results in place of `{{ }}` and inline components. */
    showResults(): boolean;
    openFile: OpenFile;
}

class Chip extends WidgetType {
    constructor(
        private readonly text: string,
        private readonly source: string,
        private readonly kind: Mark["type"],
        /** File that a click opens. */
        private readonly path: string | null,
    ) {
        super();
    }

    eq(other: Chip): boolean {
        return (
            other.text === this.text &&
            other.source === this.source &&
            other.path === this.path
        );
    }

    toDOM(view: EditorView): HTMLElement {
        // Built apart from the page, which must not show a stray copy.
        const chip = view.dom.ownerDocument.createElement("span");
        const link = this.path === null ? {} : linkAttributes(this.path);
        chip.className = [`se-chip se-chip-${this.kind}`, link.class]
            .filter(Boolean)
            .join(" ");
        chip.setText(this.text || "∅");
        chip.setAttr("aria-label", this.source);
        if (this.path !== null) chip.setAttr("data-se-open", this.path);
        return chip;
    }

    /** A click opens the file, or puts the cursor there to show the source. */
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
            this.tokens = this.note?.marks(view.state.doc.toString()) ?? [];
        }

        private decorate(view: EditorView): DecorationSet {
            const { from, to } = view.viewport;
            const isVisible = ({
                start,
                end,
            }: {
                start: number;
                end: number;
            }) => end >= from && start <= to;
            return Decoration.set(
                [
                    ...this.tokens
                        .filter(isVisible)
                        .flatMap((token) => this.decorateToken(view, token)),
                    ...(this.note?.textLinks(view.state.doc.toString()) ?? [])
                        .filter(isVisible)
                        .map((link) => decorateLink(link)),
                ],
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
                const widget = new Chip(
                    result.text,
                    source,
                    token.type,
                    this.note?.subjectOf(token, line.number - 1) ?? null,
                );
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
                const length = /^[\w-]*?(?=-->|-?%\}|[^\w-]|$)/.exec(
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
                marks.push(
                    ...(this.note?.linksOf(token, line.number - 1) ?? []).map(
                        decorateLink,
                    ),
                );
                if (rendered) {
                    const hidden = Decoration.replace({});
                    marks.push(
                        hidden.range(start, start + token.open),
                        hidden.range(end - token.close, end),
                    );
                }
            }
            return marks;
        }
    }
    return ViewPlugin.fromClass(SlideSyntax, {
        decorations: (plugin) => plugin.decorations,
        eventHandlers: {
            mousedown: (event, view) =>
                openLink(event, options.openFile, (link) => {
                    // Like links in Obsidian: a click while reading, and with
                    // Ctrl or Cmd where the cursor is or in source mode.
                    if (event.ctrlKey || event.metaKey) return true;
                    if (!view.state.field(editorLivePreviewField, false)) {
                        return false;
                    }
                    const line = view.state.doc.lineAt(view.posAtDOM(link));
                    return !view.state.selection.ranges.some(
                        ({ head }) => line.from <= head && head <= line.to,
                    );
                }),
        },
    });
}

function decorateLink({ start, end, path }: FileLink): Range<Decoration> {
    return Decoration.mark({
        attributes: linkAttributes(path ?? ""),
    }).range(start, end);
}
