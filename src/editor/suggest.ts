import {
    type App,
    type Editor,
    type EditorPosition,
    EditorSuggest,
    type EditorSuggestContext,
    type EditorSuggestTriggerInfo,
    type TFile,
} from "obsidian";
import type { CompletionItem } from "../core/authoring/complete";
import type { AuthoredNote } from "./authoring";

export interface SuggestOptions {
    open(path: string, text: string): AuthoredNote | null;
    enabled(): boolean;
}

/** Completes commands, their arguments, values and citations. */
export class SlideSuggest extends EditorSuggest<CompletionItem> {
    private items: CompletionItem[] = [];

    constructor(
        app: App,
        private readonly options: SuggestOptions,
    ) {
        super(app);
    }

    onTrigger(
        cursor: EditorPosition,
        editor: Editor,
        file: TFile | null,
    ): EditorSuggestTriggerInfo | null {
        const line = editor.getLine(cursor.line);
        const typed = line.slice(0, cursor.ch);
        // Most keys are ordinary text, so look before reading the note.
        if (
            !file ||
            !this.options.enabled() ||
            !/<!--|\{[{%]|\[@/.test(typed)
        ) {
            return null;
        }
        const text = editor.getValue();
        const note = this.options.open(file.path, text);
        const offset = editor.posToOffset(cursor);
        const completion = note?.complete(
            text.slice(0, offset),
            line.slice(cursor.ch),
            cursor.line,
        );
        if (!completion) return null;
        const query = text.slice(completion.from, offset);
        const [only] = completion.items;
        // Nothing left to complete.
        if (completion.items.length === 1 && only.insert === query) return null;
        this.items = completion.items;
        return {
            start: editor.offsetToPos(completion.from),
            end: cursor,
            query,
        };
    }

    getSuggestions(_context: EditorSuggestContext): CompletionItem[] {
        return this.items;
    }

    renderSuggestion({ label, detail }: CompletionItem, el: HTMLElement): void {
        el.addClass("mod-complex", "se-suggestion");
        const content = el.createDiv({ cls: "suggestion-content" });
        content.createDiv({ cls: "suggestion-title", text: label });
        if (detail) content.createDiv({ cls: "suggestion-note", text: detail });
    }

    selectSuggestion({ insert, caret }: CompletionItem): void {
        if (!this.context) return;
        const { editor, start, end } = this.context;
        const from = editor.posToOffset(start);
        editor.replaceRange(insert, start, end, "slides-extended");
        editor.setCursor(editor.offsetToPos(from + (caret ?? insert.length)));
        this.close();
    }
}
