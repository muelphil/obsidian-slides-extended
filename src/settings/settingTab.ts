import {
    type App,
    PluginSettingTab,
    type SettingDefinition,
    type SettingDefinitionItem,
    type SettingDefinitionPage,
} from "obsidian";
import type { SlidesExtendedSettings } from "../@types";
import { type Origin, origins } from "../core/authoring/origins";
import type { CompiledDeck } from "../core/compile";
import { BUILTIN_EXTENSIONS } from "../core/extensions";
import {
    getThemeFiles,
    ThemeInputSuggest,
} from "../obsidian/suggesters/ThemeSuggester";
import { extensionFiles, extensionId } from "../platform/extensionLoader";
import type { SlidesExtendedPlugin } from "../slidesExtended-Plugin";
import { validateAssetsDirectory } from "../slidesExtended-SettingsData";
import { addImport, exportSettings } from "./backup";

type Key = keyof SlidesExtendedSettings;

/** Settings in `extensions` have keys such as `extensions.laser`. */
const EXTENSION = "extensions.";

/** Changing these changes which rows there are. */
const STRUCTURAL = new Set<string>([
    "theme",
    "themesDirectory",
    "defaultsFile",
    "extensionsDirectory",
    "slideNumber",
]);

/** Names for diagram options that are always listed. */
const DIAGRAM_NAMES: Record<string, string> = {
    "themeVariables.fontSize": "Font size",
    "themeVariables.primaryColor": "Node color",
    "themeVariables.primaryBorderColor": "Node border",
    "themeVariables.primaryTextColor": "Text color",
    "themeVariables.lineColor": "Line color",
    theme: "Mermaid theme",
};

export class SlidesExtendedSettingTab extends PluginSettingTab {
    constructor(
        app: App,
        private readonly slides: SlidesExtendedPlugin,
    ) {
        super(app, slides);
    }

    /** Settings show values from these files. */
    onFileChange(path: string): void {
        const { defaultsFile } = this.slides.settings;
        if (path === defaultsFile || /\/theme\.(ya?ml|md)$/.test(path)) {
            this.update();
        }
    }

    getControlValue(key: string): unknown {
        const { settings } = this.slides;
        return key.startsWith(EXTENSION)
            ? settings.extensions[key.slice(EXTENSION.length)] === true
            : settings[key as Key];
    }

    async setControlValue(key: string, value: unknown): Promise<void> {
        const { settings } = this.slides;
        await this.slides.update(
            key.startsWith(EXTENSION)
                ? {
                      ...settings,
                      extensions: {
                          ...settings.extensions,
                          [key.slice(EXTENSION.length)]: value === true,
                      },
                  }
                : { ...settings, [key]: value },
        );
        if (STRUCTURAL.has(key)) this.update();
    }

    getSettingDefinitions(): SettingDefinitionItem[] {
        // An empty deck has everything that decks inherit.
        const deck = this.slides.obsidianUtils.decks.compile("Settings.md", "");
        return [
            this.authoring(),
            this.themes(deck),
            this.diagrams(deck),
            this.extensions(),
            this.preview(),
            this.exporting(),
        ];
    }

    private authoring(): SettingDefinitionPage {
        return {
            type: "page",
            name: "Authoring",
            desc: "Editor support, components, citations and slide separators",
            items: [
                {
                    name: "Show results while writing",
                    desc: "Replace {{ values }} and citations with their result, except where the cursor is.",
                    aliases: ["live preview", "reading view", "highlighting"],
                    control: { type: "toggle", key: "editorPreviews" },
                },
                {
                    ...toggle(
                        "editorColors",
                        "Color commands by kind",
                        "Commands are light gray when this is off. Values stay blue.",
                    ),
                    aliases: ["highlighting", "gray", "grey"],
                },
                {
                    name: "Auto complete",
                    desc: "Suggest commands, arguments, templates, classes and values. HTML tags are only suggested as chosen here.",
                    control: {
                        type: "dropdown",
                        key: "autoComplete",
                        options: {
                            always: "Always",
                            inPreview: "When slide preview is active",
                            never: "Never",
                        },
                    },
                },
                folder(
                    "componentsDirectory",
                    "Components folder",
                    "Notes in this folder are components for all themes. “stat.md” is used as <!--stat-->.",
                ),
                folder(
                    "citationsDirectory",
                    "Papers folder",
                    "Citations are only looked up in this folder. Leave empty to search the whole vault.",
                    ["citations", "bibliography", "cite"],
                ),
                {
                    type: "group",
                    heading: "Footnotes and citations",
                    items: [
                        dropdown("referenceNumbering", "Footnote numbers", {
                            slide: "Start at 1 on each slide",
                            deck: "Count through the deck",
                        }),
                        dropdown("citationStyle", "Citations", {
                            text: "Zang (2024)",
                            footnote: "Number, with the paper in the footer",
                            both: "Zang (2024) and a number",
                        }),
                        toggle(
                            "referenceFooter",
                            "Show footnotes on the slide",
                            "Decks can list them with <!--references--> as well, or instead. Decks and themes override these three with the property “references”.",
                        ),
                    ],
                },
                {
                    name: "Defaults file",
                    desc: "Note or YAML file with properties for all decks. Themes and decks can override them.",
                    aliases: ["global", "variables"],
                    control: { type: "file", key: "defaultsFile" },
                },
                {
                    type: "group",
                    heading: "Slide separators",
                    items: [
                        text(
                            "separator",
                            "Horizontal slides",
                            "Regular expression between slides.",
                            "\\r?\\n---\\r?\\n",
                        ),
                        text(
                            "verticalSeparator",
                            "Vertical slides",
                            "Regular expression between slides below each other.",
                            "\\r?\\n--\\r?\\n",
                        ),
                    ],
                },
            ],
        };
    }

    private themes(deck: CompiledDeck): SettingDefinitionPage {
        const { settings, obsidianUtils } = this.slides;
        return {
            type: "page",
            name: "Themes",
            desc: "Default theme, theme folders and the look of slides",
            displayValue: settings.theme,
            items: [
                folder(
                    "themesDirectory",
                    "Themes folder",
                    "Each subfolder with a theme.yaml is a theme with templates, components, overlays and styles.",
                ),
                this.choice(
                    "theme",
                    "Default slide theme",
                    "For decks without a “theme” property. A theme folder or a CSS file.",
                    () => [
                        ...deck.themes.names(),
                        ...getThemeFiles(obsidianUtils, "theme"),
                    ],
                ),
                this.choice(
                    "highlightTheme",
                    "Default highlight theme",
                    "Colors of code blocks.",
                    () => getThemeFiles(obsidianUtils, "highlight"),
                ),
                {
                    name: "Assets directory",
                    desc: "Folder with css/, js/ and html/ for decks that do not use a theme folder.",
                    control: {
                        type: "folder",
                        key: "assetsDirectory",
                        validate: (value: string) =>
                            validateAssetsDirectory(value) ?? undefined,
                    },
                },
                {
                    type: "group",
                    heading: "Slides",
                    items: [
                        toggle("center", "Center content", "Vertically."),
                        property(
                            "enableDrop",
                            "Drop layout",
                            "Wrap slides in a grid that fills them. Turn off for themes that arrange slides themselves.",
                        ),
                        dropdown("transition", "Transition style", [
                            "none",
                            "fade",
                            "slide",
                            "convex",
                            "concave",
                            "zoom",
                        ]),
                        dropdown("transitionSpeed", "Transition speed", [
                            "slow",
                            "default",
                            "fast",
                        ]),
                        dropdown("mathEngine", "Math engine", {
                            katex: "KaTeX",
                            mathjax: "MathJax",
                        }),
                    ],
                },
                this.inherited(
                    "Values of the default theme",
                    origins(deck, "vars"),
                    "{{ vars.… }}",
                ),
                this.inherited(
                    "Slide options of the default theme",
                    origins(deck, "options"),
                    "deck property",
                ),
            ],
        };
    }

    private diagrams(deck: CompiledDeck): SettingDefinitionPage {
        const known = origins(deck, "mermaid");
        const missing = Object.keys(DIAGRAM_NAMES)
            .filter((key) => !known.some((origin) => origin.key === key))
            .map((key) => ({ key, value: "", file: "", label: "" }));
        return {
            type: "page",
            name: "Diagrams",
            desc: "Mermaid renderer, fonts and colors",
            items: [
                dropdown("diagramRenderer", "Renderer", {
                    pele: "Pele",
                    mermaid: "Mermaid",
                }),
                this.inherited(
                    "Options for all diagrams",
                    [...known, ...missing],
                    "mermaid",
                    DIAGRAM_NAMES,
                ),
            ],
        };
    }

    private extensions(): SettingDefinitionPage {
        const { settings, obsidianUtils } = this.slides;
        const scripts = extensionFiles(
            obsidianUtils,
            settings.extensionsDirectory,
        );
        return {
            type: "page",
            name: "Extensions",
            desc: "Citations, captions, presentation tools and your own scripts",
            items: [
                {
                    type: "group",
                    heading: "Built-in",
                    items: BUILTIN_EXTENSIONS.map(
                        ({ id, name, description }) => ({
                            name,
                            desc: description,
                            aliases: [id],
                            control: { type: "toggle", key: EXTENSION + id },
                        }),
                    ),
                },
                {
                    type: "group",
                    heading: "Presentation tools",
                    items: [
                        property("controls", "Arrows", "Buttons to navigate."),
                        property("progress", "Progress bar", "Along the edge."),
                        property("enableMenu", "Menu", "List of slides."),
                        property(
                            "enableSpeakerView",
                            "Speaker view",
                            "Press S to open notes and a timer.",
                        ),
                        property(
                            "enableChalkboard",
                            "Chalkboard",
                            "Draw on a board (B) or on slides (C).",
                        ),
                        property(
                            "enableOverview",
                            "Overview",
                            "Button that shows all slides (O).",
                        ),
                        property(
                            "enableTimeBar",
                            "Elapsed time bar",
                            "Set “timeForPresentation” in seconds (500), minutes (55m) or hours (1h).",
                        ),
                        dropdown("slideNumber", "Slide numbers", {
                            false: "Off",
                            true: "On",
                            "h.v": "Horizontal.Vertical",
                            "h/v": "Horizontal/Vertical",
                            c: "Slide count",
                            "c/t": "Count/Total",
                        }),
                        {
                            ...dropdown(
                                "showSlideNumber",
                                "Show slide numbers in",
                                {
                                    all: "All slides",
                                    print: "Print only",
                                    speaker: "Speaker notes only",
                                },
                            ),
                            visible: () =>
                                this.slides.settings.slideNumber !== "false",
                        },
                    ],
                },
                {
                    type: "group",
                    heading: "Your scripts",
                    items: [
                        folder(
                            "extensionsDirectory",
                            "Extensions folder",
                            "Scripts here can change decks and run in Obsidian with full access. Only turn on scripts you trust.",
                        ),
                        ...scripts.map(
                            (path): SettingDefinition => ({
                                name: extensionId(path),
                                desc: path,
                                control: {
                                    type: "toggle",
                                    key: EXTENSION + extensionId(path),
                                },
                            }),
                        ),
                        text(
                            "scripts",
                            "Page scripts",
                            "Scripts from the assets directory to load in every deck, separated by commas.",
                            "my-plugin.js, utils.js",
                        ),
                        text(
                            "remoteScripts",
                            "Remote page scripts",
                            "Addresses of scripts to load in every deck, separated by commas.",
                            "https://cdn.example.com/lib.js",
                        ),
                    ],
                },
            ],
        };
    }

    private preview(): SettingDefinitionPage {
        return {
            type: "page",
            name: "Preview",
            desc: "Preview pane and local server",
            items: [
                dropdown("paneMode", "Slide preview mode", {
                    tab: "As tab",
                    split: "Split workspace",
                    sidebar: "Right sidebar",
                }),
                toggle(
                    "autoReload",
                    "Auto reload",
                    "Update when the deck, its theme or an included note changes.",
                ),
                {
                    type: "group",
                    heading: "Server",
                    items: [
                        toggle("autoStart", "Start automatically"),
                        text("port", "Port", "", "3000"),
                        text(
                            "host",
                            "Host",
                            "Use 0.0.0.0 to allow other devices to connect.",
                            "localhost",
                        ),
                    ],
                },
            ],
        };
    }

    private exporting(): SettingDefinitionPage {
        return {
            type: "page",
            name: "Export",
            desc: "Where decks are exported to, and backups of these settings",
            items: [
                text(
                    "exportDirectory",
                    "Export directory",
                    "Folder in the vault for exported decks.",
                    "/export",
                ),
                {
                    type: "group",
                    heading: "Backup",
                    items: [
                        {
                            name: "Export settings",
                            desc: "Save the current settings to a JSON file.",
                            render: (setting) => {
                                setting.addButton((button) =>
                                    button
                                        .setButtonText("Export")
                                        .onClick(() =>
                                            exportSettings(
                                                this.slides.settings,
                                            ),
                                        ),
                                );
                            },
                        },
                        {
                            name: "Import settings",
                            desc: "Replace all settings with those from a JSON file.",
                            render: (setting) =>
                                addImport(setting, async (settings) => {
                                    await this.slides.update(settings);
                                    this.update();
                                }),
                        },
                    ],
                },
            ],
        };
    }

    /** Values from files. Choosing one opens the file it comes from. */
    private inherited(
        heading: string,
        values: Origin[],
        usage: string,
        names: Record<string, string> = {},
    ): SettingDefinitionItem {
        return {
            type: "group",
            heading,
            visible: values.length > 0,
            items: values.map(({ key, value, file, label }) => ({
                name: names[key] ?? key,
                desc: file
                    ? `${value} (from ${label})`
                    : "Not set. Add it to a theme, the defaults file or a deck.",
                aliases: [key, usage],
                disabled: !file,
                action: () => {
                    void this.app.workspace.openLinkText(file, "");
                },
            })),
        };
    }

    /** Text field that suggests values but accepts others. */
    private choice(
        key: Key,
        name: string,
        desc: string,
        options: () => string[],
    ): SettingDefinition {
        return {
            name,
            desc,
            render: (setting) => {
                setting.addSearch((search) => {
                    const save = (value: string) => {
                        void this.setControlValue(key, value);
                    };
                    search.setValue(String(this.slides.settings[key]));
                    search.inputEl.addEventListener("change", () =>
                        save(search.getValue()),
                    );
                    const suggest = new ThemeInputSuggest(
                        this.app,
                        search,
                        options(),
                    ).onSelect(({ item }) => {
                        search.setValue(item);
                        suggest.close();
                        save(item);
                    });
                });
            },
        };
    }
}

function folder(
    key: Key,
    name: string,
    desc: string,
    aliases: string[] = [],
): SettingDefinition {
    return { name, desc, aliases, control: { type: "folder", key } };
}

function text(
    key: Key,
    name: string,
    desc: string,
    placeholder: string,
): SettingDefinition {
    return { name, desc, control: { type: "text", key, placeholder } };
}

function toggle(key: Key, name: string, desc = ""): SettingDefinition {
    return { name, desc, control: { type: "toggle", key } };
}

/** A toggle that decks can override with a property of the same name. */
function property(key: Key, name: string, desc: string): SettingDefinition {
    return {
        ...toggle(key, name, `${desc} Deck property: ${key}.`),
        aliases: [key],
    };
}

function dropdown(
    key: Key,
    name: string,
    options: string[] | Record<string, string>,
): SettingDefinition {
    return {
        name,
        aliases: [key],
        control: {
            type: "dropdown",
            key,
            options: Array.isArray(options)
                ? Object.fromEntries(options.map((option) => [option, option]))
                : options,
        },
    };
}
