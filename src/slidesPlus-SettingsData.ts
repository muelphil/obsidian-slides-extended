import type { SlidesPlusSettings } from "./@types";
import {
    DEFAULT_SETTINGS,
    RESERVED_ASSET_DIRECTORY_NAMES,
} from "./slidesPlus-constants";

export function validateAssetsDirectory(value: string): string | null {
    if (!value) {
        return "Assets directory is required and cannot be empty.";
    }
    if (RESERVED_ASSET_DIRECTORY_NAMES.includes(value)) {
        return `"${value}" is reserved and cannot be used as the assets directory.`;
    }
    return null;
}

/** Settings of plugins for reveal.js that extensions have replaced. */
const RETIRED = [
    "controls",
    "progress",
    "slideNumber",
    "showSlideNumber",
    "enableChalkboard",
    "enableMenu",
    "enableOverview",
    "enablePointer",
    "enableSpeakerView",
    "enableTimeBar",
];

/** Settings as an earlier version may have written them. */
export type SavedSettings = Partial<
    SlidesPlusSettings & { themeDirectory?: string }
>;

export interface MigrationResult {
    settings: SlidesPlusSettings;
    migratedAssetsDirectory: boolean;
}

/**
 * Merges saved data onto DEFAULT_SETTINGS and migrates legacy/absent
 * assetsDirectory values to the new default, reporting whether that
 * migration happened so the caller can show a one-time Notice.
 */
export function migrateSettings(data: SavedSettings | null): MigrationResult {
    const settings = Object.assign(
        {},
        DEFAULT_SETTINGS,
        data,
    ) as SlidesPlusSettings;
    for (const key of RETIRED) Reflect.deleteProperty(settings, key);
    // New extensions keep their default when others were changed before.
    settings.extensions = {
        ...DEFAULT_SETTINGS.extensions,
        ...data?.extensions,
    };

    if (data?.themeDirectory && !data?.assetsDirectory) {
        settings.assetsDirectory = data.themeDirectory;
    }

    const migratedAssetsDirectory =
        !data?.assetsDirectory && !data?.themeDirectory;
    if (migratedAssetsDirectory) {
        settings.assetsDirectory = DEFAULT_SETTINGS.assetsDirectory;
    }

    return { settings, migratedAssetsDirectory };
}
