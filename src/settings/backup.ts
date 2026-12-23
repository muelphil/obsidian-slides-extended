import { Notice, type Setting } from "obsidian";
import type { SlidesExtendedSettings } from "../@types";
import { DEFAULT_SETTINGS } from "../slidesExtended-constants";

export function exportSettings(settings: SlidesExtendedSettings): void {
    const blob = new Blob([JSON.stringify(settings, null, 2)], {
        type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    createEl("a", {
        href: url,
        attr: { download: "slides-extended-settings.json" },
    }).click();
    URL.revokeObjectURL(url);
}

/** Adds a button that reads a file made by `exportSettings`. */
export function addImport(
    setting: Setting,
    apply: (settings: SlidesExtendedSettings) => Promise<void>,
): void {
    const input = setting.controlEl.createEl("input", {
        type: "file",
        cls: "slides-extended-hidden-file-input",
        attr: { accept: "application/json,.json" },
    });
    const load = async () => {
        const file = input.files?.item(0);
        input.value = "";
        if (!file) return;
        try {
            const saved = JSON.parse(
                await file.text(),
            ) as Partial<SlidesExtendedSettings>;
            await apply({ ...DEFAULT_SETTINGS, ...saved });
            new Notice("Slides Extended: settings imported.");
        } catch (error) {
            console.error("Slides Extended: cannot import settings", error);
            new Notice(
                "Slides Extended: that file contains no valid settings.",
            );
        }
    };
    input.addEventListener("change", () => void load());
    setting.addButton((button) =>
        button.setButtonText("Import").onClick(() => input.click()),
    );
}
