import {
    ItemView,
    MarkdownView,
    type Menu,
    type WorkspaceLeaf,
} from "obsidian";
import type { SlidesExtendedSettings } from "../@types";
import { lineOfSlide, slideAtLine } from "../platform/deckService";
import type { SlidesExtendedPlugin } from "../slidesExtended-Plugin";

export const REVEAL_PREVIEW_VIEW = "reveal-preview-view";

export class RevealPreviewView extends ItemView {
    url = "about:blank";
    private home: URL;
    private onCloseListener: () => void;
    private boundOnMessage = (ev: MessageEvent) => this.onMessage(ev);

    private urlRegex = /#\/(\d*)(?:\/(\d*))?(?:\/(\d*))?/;
    private plugin: SlidesExtendedPlugin;
    private editAction: HTMLElement;
    private gridAction: HTMLElement;

    constructor(
        leaf: WorkspaceLeaf,
        home: URL,
        plugin: SlidesExtendedPlugin,
        settings: SlidesExtendedSettings,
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

        if (settings.enableSpeakerView) {
            this.addAction("speech", "Open speaker view", () => {
                this.openSpeakerView();
            });
        }

        this.gridAction = this.addAction("grid", "Show grid", () => {
            settings.showGrid = !settings.showGrid;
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
        window.open(this.home);
    }

    openSpeakerView() {
        const url = new URL(this.home);
        url.searchParams.set("notes", "true");
        window.open(url);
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
        if (this.isFocusFrameMessage(msg.data)) {
            const frame = this.containerEl.querySelector("iframe");
            if (
                !this.plugin.settings.editMode ||
                !frame?.contentWindow ||
                msg.source !== frame.contentWindow
            ) {
                return;
            }
            frame.focus();
            return;
        }

        const data = String(msg.data);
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

    isFocusFrameMessage(data: unknown): boolean {
        return (
            typeof data === "object" &&
            data !== null &&
            (data as { type?: string }).type === "slides-extended-focus-frame"
        );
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
        viewContent.addClass("reveal-preview-view");
        viewContent.createEl("iframe", {
            attr: {
                src: this.url,
                sandbox: "allow-scripts allow-same-origin allow-popups",
            },
        });
    }
}
