import {
    type App,
    Modal,
    Notice,
    type PaneType,
    Setting,
    TFile,
} from "obsidian";
import type { SlidesHost } from "../platform/slidesHost";

export type OpenFile = (path: string, newLeaf: PaneType | boolean) => void;

/** Opens notes in Obsidian. Built-in files are not notes, so they are shown. */
export function fileOpener(app: App, host: () => SlidesHost): OpenFile {
    return (path, newLeaf) => {
        if (app.vault.getAbstractFileByPath(path) instanceof TFile) {
            void app.workspace.openLinkText(path, "", newLeaf);
            return;
        }
        const text = host().readFile(path);
        if (text === null) new Notice(`Cannot find ${path}`);
        else new BuiltinModal(app, host(), path, text).open();
    };
}

/** Shows a component that comes with the plugin, and makes a copy to edit. */
class BuiltinModal extends Modal {
    constructor(
        app: App,
        private readonly host: SlidesHost,
        private readonly path: string,
        private readonly text: string,
    ) {
        super(app);
    }

    onOpen(): void {
        const name = this.path.slice(this.path.lastIndexOf("/") + 1);
        const folder = this.host.getSettings().componentsDirectory;
        this.setTitle(`Built-in component: ${name.replace(/\.md$/, "")}`);
        this.contentEl.createEl("p", {
            text: folder
                ? `Updates replace this file. A copy in “${folder}” is used instead of it, and a theme can have its own.`
                : "Updates replace this file. Choose a components folder in the settings to use a copy instead.",
        });
        this.contentEl.createEl("pre", {
            cls: "se-builtin-source",
            text: this.text,
        });
        new Setting(this.contentEl)
            .addButton((button) =>
                button
                    .setButtonText("Open file")
                    .onClick(() => openExternally(this.app, this.path)),
            )
            .addButton((button) =>
                button
                    .setButtonText("Customize")
                    .setCta()
                    .setDisabled(!folder)
                    .onClick(() => this.customize(`${folder}/${name}`, folder)),
            );
    }

    private async customize(copy: string, folder: string): Promise<void> {
        const { vault, workspace } = this.app;
        if (!vault.getAbstractFileByPath(folder)) {
            await vault.createFolder(folder);
        }
        if (!vault.getAbstractFileByPath(copy)) {
            await vault.create(copy, this.text);
        }
        this.close();
        await workspace.openLinkText(copy, "", true);
    }
}

/** Obsidian has this function, but does not document it. */
function openExternally(app: App, path: string): void {
    const { openWithDefaultApp } = app as App & {
        openWithDefaultApp?: (path: string) => void;
    };
    openWithDefaultApp?.call(app, path);
}
