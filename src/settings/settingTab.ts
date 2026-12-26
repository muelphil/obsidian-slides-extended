import {
    type App,
    PluginSettingTab,
    type SettingDefinition,
    type SettingDefinitionGroup,
    type SettingDefinitionItem,
} from "obsidian";
import type { SlidesPlusSettings } from "../@types";
import { type Origin, origins } from "../core/authoring/origins";
import type { CompiledDeck } from "../core/compile";
import { DEFAULT_DATE_FORMAT } from "../core/expression/print";
import type { DeckExtension, ExtensionSetting } from "../core/extensions";

import { toText } from "../core/types";
import {
    getHighlightThemes,
    ThemeInputSuggest,
} from "../obsidian/suggesters/ThemeSuggester";
import {
    builtinScripts,
    describeScript,
    extensionFiles,
    type InstalledExtension,
    loadExtensions,
} from "../platform/extensionLoader";
import type { SlidesPlusPlugin } from "../slidesPlus-Plugin";
import { validateAssetsDirectory } from "../slidesPlus-SettingsData";
import { addImport, exportSettings } from "./backup";
import { type Tab, Tabs } from "./tabs";

type Key = keyof SlidesPlusSettings;

/** Settings in `extensions` have keys such as `extensions.laser`. */
const EXTENSION = "extensions.";
/** Options of extensions have keys such as `options.laser.color`. */
const OPTION = "options.";

/** Changing these changes which rows there are. */
const STRUCTURAL = new Set<string>([
    "theme",
    "themesDirectory",
    "defaultsFile",
    "extensionsDirectory",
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

export class SlidesPlusSettingTab extends PluginSettingTab {
    private readonly tabs = new Tabs(this.containerEl);

    constructor(
        app: App,
        private readonly slides: SlidesPlusPlugin,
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
        const { settings, obsidianUtils } = this.slides;
        if (key.startsWith(OPTION)) {
            const [id, name] = splitOption(key);
            return settings.extensionOptions[id]?.[name];
        }
        if (!key.startsWith(EXTENSION)) return settings[key as Key];
        const name = key.slice(EXTENSION.length);
        // Those of other plugins are on from the start.
        return (
            settings.extensions[name] ??
            obsidianUtils.registered.some(({ id }) => id === name)
        );
    }

    async setControlValue(key: string, value: unknown): Promise<void> {
        const settings = { ...this.slides.settings };
        if (key.startsWith(OPTION)) {
            const [id, name] = splitOption(key);
            const { extensionOptions } = settings;
            settings.extensionOptions = {
                ...extensionOptions,
                [id]: { ...extensionOptions[id], [name]: value },
            };
        } else if (key.startsWith(EXTENSION)) {
            settings.extensions = {
                ...settings.extensions,
                [key.slice(EXTENSION.length)]: value === true,
            };
        } else Object.assign(settings, { [key]: value });
        await this.slides.update(settings);
        // Options are only shown for extensions that are on.
        if (STRUCTURAL.has(key) || key.startsWith(EXTENSION)) this.update();
    }

    getSettingDefinitions(): SettingDefinitionItem[] {
        // An empty deck has everything that decks inherit.
        const deck = this.slides.obsidianUtils.decks.compile("Settings.md", "");
        return this.tabs.arrange([
            this.authoring(),
            this.themes(deck),
            this.diagrams(deck),
            this.extensions(),
            this.preview(),
            this.exporting(),
        ]);
    }

    private authoring(): Tab {
        return {
            id: "authoring",
            name: "Authoring",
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
                    ...toggle(
                        "liquidTags",
                        "Liquid tags",
                        "Write commands as {% if … %} … {% endif %} too. Unlike comments, other apps show these tags.",
                    ),
                    aliases: ["jinja", "nunjucks", "template", "syntax"],
                },
                this.dateFormat(),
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
                        dropdown("footnoteNumbering", "Footnote numbers", {
                            slide: "Start at 1 on each slide",
                            deck: "Count through the deck",
                        }),
                        toggle(
                            "footnoteFooter",
                            "Show footnotes on their slide",
                            "When off, list them elsewhere with <!--footnotes all=true-->.",
                        ),
                        dropdown(
                            "citationStyle",
                            "Citations",
                            {
                                text: "Zang (2024)",
                                number: "[1]",
                                footnote: "Footnote about the paper",
                                both: "Zang (2024) and a footnote",
                            },
                            "<!--references--> lists the cited papers. Decks and themes override these settings with the properties “footnotes” and “citations”.",
                        ),
                        dropdown(
                            "referenceAuthors",
                            "Authors in reference lists",
                            {
                                all: "All: Li Zang, Bo Hu, Cy Ek (2024)",
                                short: "Short: Zang et al. (2024)",
                            },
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

    private themes(deck: CompiledDeck): Tab {
        const { obsidianUtils } = this.slides;
        return {
            id: "themes",
            name: "Themes",
            items: [
                folder(
                    "themesDirectory",
                    "Themes folder",
                    "Each folder in it with a theme.yaml is a theme with templates, components, overlays and styles.",
                ),
                this.choice(
                    "theme",
                    "Default slide theme",
                    "For decks without a “theme” property, or with “theme: default”.",
                    () => deck.themes.names(),
                ),
                this.choice(
                    "highlightTheme",
                    "Default highlight theme",
                    "Colors of code blocks.",
                    () => getHighlightThemes(obsidianUtils),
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
                        toggle(
                            "transitions",
                            "Slide transitions",
                            "Off: slides change at once, also when the theme or a slide has a transition.",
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

    private diagrams(deck: CompiledDeck): Tab {
        const known = origins(deck, "mermaid");
        const missing = Object.keys(DIAGRAM_NAMES)
            .filter((key) => !known.some((origin) => origin.key === key))
            .map((key) => ({ key, value: "", file: "", label: "" }));
        return {
            id: "diagrams",
            name: "Diagrams",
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

    private extensions(): Tab {
        const { obsidianUtils } = this.slides;
        const { registered } = obsidianUtils;
        const replaced = new Set(registered.map(({ id }) => id));
        const builtin = builtinScripts(obsidianUtils).filter(
            ({ id }) => !replaced.has(id),
        );
        const installed: DeckExtension[] = [...builtin, ...registered];
        const isSimple = ({ settings }: DeckExtension) => !settings?.length;
        return {
            id: "extensions",
            name: "Extensions",
            items: [
                ...installed
                    .filter((extension) => !isSimple(extension))
                    .map((extension) => this.extensionGroup(extension)),
                {
                    type: "group",
                    heading: "More extensions",
                    items: installed
                        .filter(isSimple)
                        .map((extension) => extensionToggle(extension)),
                },
                this.scripts(),
            ],
        };
    }

    /** An extension with its options below it. */
    private extensionGroup(extension: DeckExtension): SettingDefinitionGroup {
        const { id, name, settings = [] } = extension;
        const isOn = () => this.getControlValue(EXTENSION + id) === true;
        return {
            type: "group",
            heading: name,
            items: [
                extensionToggle(extension),
                ...settings.map((setting) => ({
                    ...optionControl(id, setting),
                    visible: isOn,
                })),
            ],
        };
    }

    /** Scripts in the vault, with the options of those that are on. */
    private scripts(): SettingDefinitionGroup {
        const { settings, obsidianUtils } = this.slides;
        const loaded = new Map(
            loadExtensions(
                obsidianUtils,
                settings.extensionsDirectory,
                settings.extensions,
            ).extensions.map((extension) => [extension.path, extension]),
        );
        const rows = extensionFiles(
            obsidianUtils,
            settings.extensionsDirectory,
        ).flatMap((path): SettingDefinition[] => {
            const extension: InstalledExtension =
                loaded.get(path) ?? describeScript(obsidianUtils, path);
            const { id, settings: options = [] } = extension;
            return [
                extensionToggle(extension, path),
                ...options.map((setting) => optionControl(id, setting)),
            ];
        });
        return {
            type: "group",
            heading: "Your scripts",
            items: [
                folder(
                    "extensionsDirectory",
                    "Extensions folder",
                    "Each script here is an extension of your own. Scripts can change decks and run in Obsidian with full access, so only turn on those you trust.",
                ),
                ...rows,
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
        };
    }

    private dateFormat(): SettingDefinition {
        return {
            name: "Date format",
            desc: "For dates without a format of their own. A single one is set with {{ calendar.date | obs.format('D MMMM YYYY') }}, a deck sets “dateFormat”.",
            aliases: ["moment", "day", "month", "calendar"],
            render: (setting) => {
                const sample = setting.descEl.createDiv();
                sample.appendText("Today: ");
                setting.addMomentFormat((format) =>
                    format
                        .setDefaultFormat(DEFAULT_DATE_FORMAT)
                        .setValue(this.slides.settings.dateFormat)
                        .setSampleEl(sample.createEl("b"))
                        .onChange((value) => {
                            void this.setControlValue("dateFormat", value);
                        }),
                );
            },
        };
    }

    private preview(): Tab {
        return {
            id: "preview",
            name: "Preview",
            items: [
                dropdown("paneMode", "Slide preview mode", {
                    tab: "As tab",
                    split: "Split workspace",
                    sidebar: "Right sidebar",
                }),
                toggle(
                    "toolbar",
                    "Buttons in presentations",
                    "Slide menu, overview, whiteboard and speaker view, in the corner. They appear when the mouse moves.",
                ),
                toggle(
                    "noteSteps",
                    "Clicks in speaker notes",
                    "“[click]” in the notes takes a click while the speaker view is open, and highlights the next part.",
                ),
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

    private exporting(): Tab {
        return {
            id: "export",
            name: "Export",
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
    ): SettingDefinitionGroup {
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
                    search.setValue(toText(this.slides.settings[key]));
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

function extensionToggle(
    { id, name, description = "" }: DeckExtension,
    path = "",
): SettingDefinition {
    return {
        name,
        desc: [description, path].filter(Boolean).join(" · "),
        aliases: [id],
        control: { type: "toggle", key: EXTENSION + id },
    };
}

function optionControl(id: string, setting: ExtensionSetting) {
    const { id: option, name, description: desc = "", ...control } = setting;
    const { default: defaultValue, ...rest } = control;
    return {
        name,
        desc,
        aliases: [id, option],
        control: { ...rest, key: `${OPTION}${id}.${option}`, defaultValue },
    } as SettingDefinition;
}

/** `options.laser.color` is the option `color` of `laser`. */
function splitOption(key: string): [id: string, option: string] {
    const at = key.lastIndexOf(".");
    return [key.slice(OPTION.length, at), key.slice(at + 1)];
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
    desc = "",
): SettingDefinition {
    return {
        name,
        desc,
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
