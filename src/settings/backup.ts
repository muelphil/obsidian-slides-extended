import { Notice, type Setting } from "obsidian";
import type { SlidesPlusSettings } from "../@types";
import { migrateSettings } from "../slidesPlus-SettingsData";

export function exportSettings(settings: SlidesPlusSettings): void {
    const blob = new Blob([JSON.stringify(settings, null, 2)], {
        type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    createEl("a", {
        href: url,
        attr: { download: "slides-plus-settings.json" },
    }).click();
    URL.revokeObjectURL(url);
}

/** Adds a button that reads a file made by `exportSettings`. */
export function addImport(
    setting: Setting,
    apply: (settings: SlidesPlusSettings) => Promise<void>,
): void {
    const input = setting.controlEl.createEl("input", {
        type: "file",
        cls: "slides-plus-hidden-file-input",
        attr: { accept: "application/json,.json" },
    });
    const load = async () => {
        const file = input.files?.item(0);
        input.value = "";
        if (!file) return;
        try {
            const saved = JSON.parse(
                await file.text(),
            ) as Partial<SlidesPlusSettings>;
            await apply(migrateSettings(saved).settings);
            new Notice("Slides++: settings imported.");
        } catch (error) {
            console.error("Slides++: cannot import settings", error);
            new Notice("Slides++: that file contains no valid settings.");
        }
    };
    input.addEventListener("change", () => void load());
    setting.addButton((button) =>
        button.setButtonText("Import").onClick(() => input.click()),
    );
}
