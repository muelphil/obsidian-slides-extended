import {
    ItemView,
    MarkdownView,
    type Menu,
    type WorkspaceLeaf,
} from "obsidian";
import type { SlidesPlusSettings } from "../@types";
import { type GridBox, insertGrid } from "../editor/gridInsertion";
import { lineOfSlide, slideAtLine } from "../platform/deckService";
import type { SlidesPlusPlugin } from "../slidesPlus-Plugin";

export const REVEAL_PREVIEW_VIEW = "slides-plus-preview";

export class RevealPreviewView extends ItemView {
    url = "about:blank";
    private home: URL;
    private onCloseListener: () => void;
    private boundOnMessage = (ev: MessageEvent) => this.onMessage(ev);

    private urlRegex = /#\/(\d*)(?:\/(\d*))?(?:\/(\d*))?/;
    private plugin: SlidesPlusPlugin;
    private editAction: HTMLElement;
    private gridAction: HTMLElement;

    constructor(
        leaf: WorkspaceLeaf,
        home: URL,
        plugin: SlidesPlusPlugin,
        settings: SlidesPlusSettings,
        onCloseListener: () => void,
    ) {
        super(leaf);
        this.home = home;
        this.plugin = plugin;
        this.onCloseListener = onCloseListener;

        if (settings.paneMode !== "tab") {
            this.addAction("link", "Rebind view to current note", () => {
                void this.plugin.showView();
            });
        }

        if (settings.paneMode === "sidebar") {
            this.addAction("monitor-x", "Close preview", () => {
                this.leaf.detach();
            });
        }

        this.addAction("globe", "Open in browser", () => {
            this.openInBrowser();
        });

        this.addAction("speech", "Open speaker view", () => {
            this.openSpeakerView();
        });

        this.gridAction = this.addAction("grid", "Show grid", () => {
            settings.showGrid = !settings.showGrid;
            this.plugin.obsidianUtils.decks.invalidate();
            this.updateGridIcon();
            this.reloadIframe();
        });
        this.updateGridIcon();

        this.editAction = this.addAction(
            "square-dashed-mouse-pointer",
            "Toggle edit mode",
            () => void this.toggleEditMode(),
        );
        this.updateEditModeIcon();

        this.addAction("refresh", "Refresh slides", () => {
            this.reloadIframe();
        });

        window.addEventListener("message", this.boundOnMessage);
    }

    onPaneMenu(menu: Menu, source: string): void {
        super.onPaneMenu(menu, source);

        if (source !== "more-options") {
            return;
        }

        menu.addSeparator();
        if (this.plugin.hasPhoneRemote) {
            menu.addItem((item) => {
                item.setIcon("smartphone")
                    .setTitle("Connect phone as remote")
                    .onClick(() => void this.plugin.connectPhone());
            });
        }
        menu.addItem((item) => {
            item.setIcon("document")
                .setTitle("Print presentation")
                .onClick(() => this.printPresentation());
        });
        menu.addItem((item) => {
            item.setIcon("install")
                .setTitle("Export as HTML")
                .onClick(() => this.exportAsHtml());
        });
    }

    private get decks() {
        return this.plugin.obsidianUtils.decks;
    }

    openInBrowser() {
        window.open(this.deckUrl());
    }

    /**
     * Opens the slides and the speaker view as two windows, which follow each
     * other. A page that opens the second one itself would be a blocked popup.
     */
    openSpeakerView() {
        window.open(this.deckUrl());
        window.open(this.deckUrl("speaker"));
    }

    /** Address of the deck, at the slide that the preview shows. */
    private deckUrl(parameter = ""): URL {
        const url = new URL(this.home);
        url.search = parameter;
        url.hash = this.url.includes("#")
            ? this.url.slice(this.url.indexOf("#"))
            : "";
        return url;
    }

    async toggleEditMode() {
        this.plugin.settings.editMode = !this.plugin.settings.editMode;
        await this.plugin.saveSettings();
        this.updateEditModeIcon();
        this.reloadIframe();
    }

    updateEditModeIcon() {
        this.editAction.toggleClass("is-active", this.plugin.settings.editMode);
        this.editAction.setAttribute(
            "aria-pressed",
            this.plugin.settings.editMode ? "true" : "false",
        );
        this.editAction.setAttribute(
            "title",
            this.plugin.settings.editMode
                ? "Disable edit mode"
                : "Enable edit mode",
        );
    }

    updateGridIcon() {
        this.gridAction.toggleClass("is-active", this.plugin.settings.showGrid);
    }

    printPresentation() {
        window.open(`${this.home.toString()}?print-pdf`);
    }

    exportAsHtml() {
        const url = new URL(this.url);
        url.searchParams.set("export", "true");
        this.setUrl(url.toString());
    }

    onMessage(msg: MessageEvent) {
        if (
            isMessage(msg.data, "slides-plus-grid-draw") ||
            isMessage(msg.data, "slides-plus-focus-frame")
        ) {
            const frame = this.containerEl.querySelector("iframe");
            if (
                !this.plugin.settings.editMode ||
                !frame?.contentWindow ||
                msg.source !== frame.contentWindow
            ) {
                return;
            }
            if (isMessage(msg.data, "slides-plus-focus-frame")) {
                frame.focus();
                return;
            }
            const { left, top, width, height, slide } = msg.data as Record<
                "left" | "top" | "width" | "height",
                number
            > & { slide?: string };
            if (
                ![left, top, width, height].every(Number.isFinite) ||
                width <= 0 ||
                height <= 0
            ) {
                return;
            }
            // Resolve the editor after any pending slide-change render.
            const source = this.plugin.getTargetFile();
            window.setTimeout(() => {
                if (source && source === this.plugin.getTargetFile()) {
                    this.insertDrawnGrid(
                        { left, top, width, height },
                        parseSlide(slide),
                    );
                }
            }, 0);
            return;
        }

        if (isMessage(msg.data, "slides-plus-speaker")) {
            this.openSpeakerView();
            return;
        }
        // Pages also send objects, for example to a speaker view.
        if (typeof msg.data !== "string") return;
        const data = msg.data;
        if (!URL.canParse(data)) return;
        if (data.includes("?export")) {
            this.setUrl(data.split("?")[0]);
            return;
        }

        this.setUrl(data, false);

        const url = new URL(data);
        let filename = decodeURI(url.pathname);
        filename = filename.substring(filename.lastIndexOf("/") + 1);

        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (view?.file.name.includes(filename)) {
            const [, h, v] = this.urlRegex.exec(url.hash) ?? [];
            const line = lineOfSlide(
                this.decks.compile(view.file.path, view.data),
                Number(h) || 0,
                Number(v) || 0,
            );
            if (line !== null) {
                view.editor.setCursor(view.editor.lastLine());
                view.editor.setCursor({ line: line, ch: 0 });
            }
        }
    }

    /** Adds the drawn area to the slide it was drawn on. */
    insertDrawnGrid(box: GridBox, slide: { h: number; v: number } | null) {
        const view = this.getSourceMarkdownView();
        if (!view) {
            return;
        }

        // Defer to a task after the current focus/blur settle, so the
        // markdown editor is focused only at the moment of insertion and
        // does not steal focus during edit-mode navigation.
        window.setTimeout(() => {
            if (
                view.file?.path !== this.plugin.getTargetFile()?.path ||
                !view.file
            )
                return;
            const { editor } = view;
            const text = editor.getValue();
            const insertion = insertGrid(
                this.decks.compile(view.file.path, text),
                text,
                editor.getCursor().line,
                box,
                slide,
            );
            const last = editor.lastLine();
            const at =
                insertion.line > last
                    ? { line: last, ch: editor.getLine(last).length }
                    : { line: insertion.line, ch: 0 };
            const lead = insertion.line > last ? "\n" : "";
            editor.focus();
            editor.replaceRange(lead + insertion.text, at);
            editor.setCursor({ line: insertion.cursor, ch: 0 });
        }, 0);
    }

    getSourceMarkdownView(): MarkdownView | null {
        const target = this.plugin.getTargetFile();
        if (!target) {
            return null;
        }

        for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
            const view = leaf.view as MarkdownView | undefined;
            if (view?.file && view.file.path === target.path) {
                return view;
            }
        }

        return null;
    }

    onLineChanged(line: number) {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        const viewContent = this.containerEl.children[1];
        const iframe = viewContent.getElementsByTagName("iframe")[0];

        if (view && iframe) {
            const deck = this.decks.compile(view.file.path, view.data);
            const { h, v } = slideAtLine(deck, line) ?? { h: 0, v: 0 };
            iframe.contentWindow.postMessage(
                `{"method":"setState","args":[{"indexh":${h},"indexv":${v},"paused":false}]}`,
                this.url,
            );
        }
    }

    getViewType() {
        return REVEAL_PREVIEW_VIEW;
    }

    getDisplayText() {
        const name = this.plugin.getTargetName();
        return name ? `Preview: ${name}` : "Slide preview";
    }

    getIcon() {
        return "slides";
    }

    setUrl(url: string, rerender = true) {
        this.url = url;
        if (rerender) {
            this.renderView();
        }
    }

    onChange() {
        this.reloadIframe();
    }

    async onClose() {
        window.removeEventListener("message", this.boundOnMessage);
        this.onCloseListener();
    }

    private reloadIframe() {
        const viewContent = this.containerEl.children[1];
        const iframe = viewContent.getElementsByTagName("iframe")[0];
        // A tab that was never shown has no page yet.
        iframe?.contentWindow?.postMessage("reload", this.url);
    }

    private renderView() {
        const viewContent = this.containerEl.children[1];

        viewContent.empty();
        viewContent.addClass("slides-plus-preview");
        viewContent.createEl("iframe", {
            attr: {
                src: this.url,
                sandbox: "allow-scripts allow-same-origin allow-popups",
            },
        });
    }
}

/** Whether a page of a deck has sent a message of this type. */
function isMessage(data: unknown, type: string): boolean {
    return (
        typeof data === "object" &&
        data !== null &&
        (data as { type?: string }).type === type
    );
}

/** Reveal's position of a slide, `"h,v"`. */
function parseSlide(
    value: string | undefined,
): { h: number; v: number } | null {
    const [, h, v] = /^(\d+)(?:[,/](\d+))?$/.exec(String(value ?? "")) ?? [];
    return h === undefined ? null : { h: Number(h), v: Number(v ?? 0) };
}
