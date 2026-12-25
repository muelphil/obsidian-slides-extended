import { addIcon, Notice, Plugin, type TAbstractFile } from "obsidian";
import * as packedFiles from "packed-files";
import type { SlidesPlusSettings } from "./@types";
import type { DeckExtension } from "./core/extensions";
import { registerAuthoring } from "./editor";
import { EmbeddedSlideProcessor } from "./obsidian/embeddedSlideProcessor";
import { ObsidianUtils } from "./obsidian/obsidianUtils";
import { AutoCompleteSuggest } from "./obsidian/suggesters/AutoCompleteSuggester";
import { LineSelectionListener } from "./obsidian/suggesters/lineSelectionListener";
import { PhoneDialog } from "./remote/phoneDialog";
import {
    REVEAL_PREVIEW_VIEW,
    RevealPreviewView,
} from "./reveal/revealPreviewView";
import { RevealServer } from "./reveal/revealServer";
import { SlidesPlusSettingTab } from "./settings/settingTab";
import {
    DEFAULT_SETTINGS,
    ICON_DATA,
    REFRESH_ICON,
} from "./slidesPlus-constants";
import { unpackFiles } from "./slidesPlus-Files";
import { migrateSettings, type SavedSettings } from "./slidesPlus-SettingsData";

export class SlidesPlusPlugin extends Plugin {
    settings: SlidesPlusSettings;
    obsidianUtils: ObsidianUtils;
    /** Extensions of other plugins. They outlive a change of settings. */
    private readonly registered: DeckExtension[] = [];

    private revealServer: RevealServer;
    private settingTab: SlidesPlusSettingTab;
    private autoCompleteSuggester: AutoCompleteSuggest;
    private target: TAbstractFile;
    private slideProcessor: EmbeddedSlideProcessor;
    private port: number;
    private host: string;
    private serverUrl: URL;

    async onload() {
        await this.loadSettings();

        addIcon("slides", ICON_DATA);
        addIcon("refresh", REFRESH_ICON);

        const numPort = Number(this.settings.port);
        this.port = Number.isNaN(numPort) ? 3000 : numPort;
        this.host = this.settings.host || "localhost";
        this.serverUrl = new URL(`http://${this.host}:${this.port}`);

        this.obsidianUtils = new ObsidianUtils(
            this.app,
            this.settings,
            this.registered,
        );

        this.unpack();
        // Before the views, because they ask it for addresses.
        this.configureServer();

        this.registerView(
            REVEAL_PREVIEW_VIEW,
            (leaf) =>
                new RevealPreviewView(leaf, this.url, this, this.settings, () =>
                    this.hideView(),
                ),
        );
        const { vault } = this.app;
        this.registerEvent(vault.on("modify", (file) => this.onChange(file)));
        const invalidate = () => this.obsidianUtils.decks.invalidate();
        this.registerEvent(vault.on("create", invalidate));
        this.registerEvent(vault.on("delete", invalidate));
        this.registerEvent(
            vault.on("rename", (file, oldPath) => {
                invalidate();
                this.obsidianUtils.moveData(oldPath, file.path);
            }),
        );
        this.registerEditorSuggest(new LineSelectionListener(this.app, this));
        registerAuthoring(this);
        this.applyEditorColors();
        this.register(() => this.applyEditorColors(false));

        this.addRibbonIcon("slides", "Show slide preview", async () => {
            await this.showView();
        });

        this.addCommand({
            id: "open-preview",
            name: "Show slide preview",
            callback: async () => this.toggleView(),
        });
        this.addCommand({
            id: "reload-preview",
            name: "Reload slide preview",
            callback: () => {
                const instance = this.getViewInstance();
                if (!instance) {
                    return;
                }
                instance.onChange();
            },
        });
        this.addCommand({
            id: "print-active-presentation",
            name: "Print active presentation",
            callback: async () => {
                await this.showView();
                const instance = this.getViewInstance();
                if (!instance) {
                    return;
                }
                instance.printPresentation();
            },
        });
        this.addCommand({
            id: "export-active-presentation-html",
            name: "Export active presentation as HTML",
            callback: async () => {
                await this.showView();
                const instance = this.getViewInstance();
                if (!instance) {
                    return;
                }
                instance.exportAsHtml();
            },
        });
        this.addCommand({
            id: "stop-server-preview",
            name: "Stop slide preview server",
            callback: async () => this.revealServer.stop(),
        });
        this.addCommand({
            id: "start-server-preview",
            name: "Start slide preview server",
            callback: async () => this.revealServer.start(),
        });

        this.addCommand({
            id: "connect-phone",
            name: "Connect phone as remote",
            checkCallback: (checking) => {
                if (!this.revealServer.hasPhoneRemote) return false;
                if (!checking) void this.connectPhone();
                return true;
            },
        });

        this.settingTab = new SlidesPlusSettingTab(this.app, this);
        this.addSettingTab(this.settingTab);
        this.app.workspace.onLayoutReady(() => {
            void this.layoutReady();
        });

        this.slideProcessor = new EmbeddedSlideProcessor(this);
        this.registerMarkdownCodeBlockProcessor(
            "slide",
            this.slideProcessor.handler,
        );
        this.registerMarkdownPostProcessor(
            this.obsidianUtils.markdownProcessor.postProcess,
        );
        // Other plugins may have loaded before this one.
        this.app.workspace.trigger("slides-plus:ready", this);
    }

    /**
     * For other plugins. An extension with the id of a built-in one, such as
     * `citation-keys`, takes its place. Returns a function that removes it.
     */
    registerExtension(extension: DeckExtension): () => void {
        this.registered.push(extension);
        this.onExtensionsChange();
        return () => {
            this.registered.remove(extension);
            this.onExtensionsChange();
        };
    }

    private onExtensionsChange(): void {
        this.obsidianUtils.decks.invalidate();
        this.getViewInstance()?.onChange();
    }

    get hasPhoneRemote(): boolean {
        return this.revealServer.hasPhoneRemote;
    }

    /** Show a code, until a phone has used it. */
    async connectPhone(): Promise<void> {
        const server = this.revealServer;
        if (!server.running) await server.start();
        const links = await server.invitePhone();
        if (links.length === 0) {
            new Notice("This computer is not in a network");
            return;
        }
        const dialog = new PhoneDialog(this.app, links);
        server.onPhone = (connected) => {
            if (!connected) return;
            dialog.close();
            new Notice("Phone connected");
        };
        dialog.onClose = () => {
            server.onPhone = null;
        };
        dialog.open();
    }

    get url(): URL {
        return this.serverUrl;
    }

    private unpack(): void {
        try {
            unpackFiles(this.obsidianUtils.pluginDirectory, packedFiles);
        } catch (error) {
            console.error("Slides++: cannot write the plugin files", error);
            new Notice(
                "Slides++: cannot write to the plugin folder, so slides may not show. Check that it is not read-only, then restart Obsidian.",
                0,
            );
        }
    }

    layoutReady = async () => {
        try {
            await this.initServer();
        } catch (err) {
            console.error("Slides++ failed to start the preview server,", err);
        }

        this.autoCompleteSuggester = new AutoCompleteSuggest(this.app);

        if (this.settings.autoComplete !== "never") {
            this.autoCompleteSuggester.activate();
        }
        this.registerEditorSuggest(this.autoCompleteSuggester);
    };

    getViewInstance(): RevealPreviewView | null {
        for (const leaf of this.app.workspace.getLeavesOfType(
            REVEAL_PREVIEW_VIEW,
        )) {
            const view = leaf.view;
            if (view instanceof RevealPreviewView) {
                return view;
            }
        }
        return null;
    }

    getTargetName(): string {
        return this.target ? this.target.name : "";
    }

    getTargetFile(): TAbstractFile | null {
        return this.target ?? null;
    }

    onChange(file: TAbstractFile) {
        const { decks } = this.obsidianUtils;
        const affected =
            this.target && decks.dependsOn(this.target.path, file.path);
        decks.invalidate();
        this.settingTab.onFileChange(file.path);
        if (affected && this.settings.autoReload) {
            this.getViewInstance()?.onChange();
            this.revealServer.reloadBrowsers();
        }
    }

    async toggleView() {
        const instance = this.getViewInstance();
        if (instance) {
            this.app.workspace.detachLeavesOfType(REVEAL_PREVIEW_VIEW);
            if (this.settings.autoComplete === "inPreview") {
                this.autoCompleteSuggester.deactivate();
            }
        } else {
            if (this.settings.autoComplete !== "never") {
                this.autoCompleteSuggester.activate();
            }
            await this.showView();
        }
    }

    hideView() {
        if (this.settings.autoComplete === "inPreview") {
            this.autoCompleteSuggester?.deactivate();
        }
    }

    async showView() {
        const targetDocument = this.app.workspace.getActiveFile();
        if (!targetDocument) {
            return;
        }
        if (
            targetDocument === this.target &&
            this.app.workspace.getLeavesOfType(REVEAL_PREVIEW_VIEW).length > 0
        ) {
            return;
        }
        this.target = targetDocument;
        await this.activateView();

        const url = this.revealServer.getTargetUrl(this.target);
        await this.openUrl(url);
    }

    configureServer = () => {
        this.revealServer = new RevealServer(
            this.obsidianUtils,
            this.port,
            this.host,
            this.url,
        );
    };

    initServer = async () => {
        if (this.settings.autoStart) {
            await this.revealServer.start();
        }

        const instance = this.getViewInstance();
        if (instance) {
            if (instance.url === "about:blank") {
                await this.showView();
            }
        }
    };

    stopServer = async () => {
        if (this.revealServer) {
            await this.revealServer.stop();
        }
        const instance = this.getViewInstance();
        if (instance) {
            await instance.onClose();
        }
    };

    private async openUrl(url: URL) {
        const instance = this.getViewInstance();
        instance?.setUrl(url.toString());
    }

    async activateView() {
        this.app.workspace.detachLeavesOfType(REVEAL_PREVIEW_VIEW);
        if (this.settings.paneMode === "sidebar") {
            await this.app.workspace.getRightLeaf(true)?.setViewState({
                type: REVEAL_PREVIEW_VIEW,
                active: true,
            });
        } else {
            await this.app.workspace
                .getLeaf(this.settings.paneMode)
                .setViewState({
                    type: REVEAL_PREVIEW_VIEW,
                    active: false,
                });
        }
        void this.app.workspace.revealLeaf(
            this.app.workspace.getLeavesOfType(REVEAL_PREVIEW_VIEW)[0],
        );
    }

    onunload() {
        console.debug("unloading Slides++");
        void this.stopServer();
    }

    async loadSettings() {
        const own = (await this.loadData()) as SavedSettings | null;
        const previous = own ? null : await this.loadPreviousSettings();
        const { settings, migratedAssetsDirectory } = migrateSettings(
            own ?? previous,
        );
        this.settings = settings;
        // The previous plugin may be uninstalled, with its file.
        if (previous) await this.saveData(settings);
        if (migratedAssetsDirectory) {
            new Notice(
                `Slides++: assets directory was not set — defaulting to "${DEFAULT_SETTINGS.assetsDirectory}"`,
            );
        }
    }

    /** This plugin grew out of Slides Extended. Its settings still fit. */
    private async loadPreviousSettings(): Promise<SavedSettings | null> {
        const { adapter, configDir } = this.app.vault;
        const file = `${configDir}/plugins/slides-extended/data.json`;
        try {
            if (!(await adapter.exists(file))) return null;
            return JSON.parse(await adapter.read(file)) as SavedSettings;
        } catch (error) {
            console.error("Slides++: cannot read", file, error);
            return null;
        }
    }

    async saveSettings() {
        await this.saveData(this.settings);
        console.debug("Slides++: settings saved");

        await this.stopServer();

        const numPort = Number(this.settings.port);
        this.port = Number.isNaN(numPort) ? 3000 : numPort;
        this.host = this.settings.host || "localhost";
        this.serverUrl = new URL(`http://${this.host}:${this.port}`);

        this.obsidianUtils = new ObsidianUtils(
            this.app,
            this.settings,
            this.registered,
        );
        this.configureServer();
        await this.initServer();
        const instance = this.getViewInstance();
        if (instance) {
            instance.onChange();
        }
    }

    async update(newSettings: SlidesPlusSettings) {
        this.settings = newSettings;
        this.applyEditorColors();
        await this.saveSettings();
    }

    private applyEditorColors(colorful = this.settings.editorColors): void {
        activeDocument.body.toggleClass("se-colorful", colorful);
    }
}
