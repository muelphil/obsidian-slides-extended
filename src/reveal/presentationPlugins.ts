import type { Options } from "../@types";

/** A Reveal plugin from the distribution that can be switched on. */
interface PresentationPlugin {
    /** Global variable that the script defines. */
    global: string;
    script: string;
    css?: string;
    enabled(options: Partial<Options>): boolean;
    /** Reveal options that the plugin reads. */
    config?(options: Partial<Options>): Record<string, unknown>;
}

const PLUGINS: PresentationPlugin[] = [
    {
        global: "RevealNotes",
        script: "plugin/notes/notes.js",
        enabled: (options) => Boolean(options.enableSpeakerView),
    },
    {
        global: "RevealCustomControls",
        script: "plugin/customcontrols/plugin.js",
        css: "plugin/customcontrols/style.css",
        enabled: (options) => Boolean(options.enableCustomControls),
        config: (options) => ({ customcontrols: customControls(options) }),
    },
    {
        global: "RevealMenu",
        script: "plugin/menu/menu.js",
        enabled: (options) => Boolean(options.enableMenu),
        config: () => ({ menu: { loadIcons: false } }),
    },
    {
        global: "RevealPointer",
        script: "plugin/reveal-pointer/pointer.js",
        css: "plugin/reveal-pointer/pointer.css",
        enabled: (options) => Boolean(options.enablePointer),
    },
    {
        global: "RevealChalkboard",
        script: "plugin/chalkboard/plugin.js",
        css: "plugin/chalkboard/style.css",
        enabled: (options) => Boolean(options.enableChalkboard),
    },
    {
        global: "RevealAudioSlideshow",
        script: "plugin/audio-slideshow/plugin.js",
        enabled: (options) => Boolean(options.enableAudioSlideshow),
        config: () => ({ audio: { defaultAudios: false } }),
    },
    {
        global: "ElapsedTimeBar",
        script: "plugin/elapsed-time-bar/elapsed-time-bar.js",
        enabled: (options) =>
            Boolean(options.enableTimeBar && options.timeForPresentation),
    },
];

function customControls(options: Partial<Options>) {
    const button = (icon: string, title: string, action: string) => ({
        icon: `<i class="fa fa-${icon}"></i>`,
        title,
        action,
    });
    return {
        controls: [
            ...(options.enableOverview
                ? [
                      {
                          id: "toggle-overview",
                          ...button(
                              "th",
                              "Toggle overview (O)",
                              "Reveal.toggleOverview();",
                          ),
                      },
                  ]
                : []),
            ...(options.enableChalkboard
                ? [
                      button(
                          "pen-square",
                          "Toggle chalkboard (B)",
                          "RevealChalkboard.toggleChalkboard();",
                      ),
                      button(
                          "pen",
                          "Toggle notes canvas (C)",
                          "RevealChalkboard.toggleNotesCanvas();",
                      ),
                  ]
                : []),
        ],
    };
}

/** What the page template needs to load the selected plugins. */
export function presentationPlugins(options: Partial<Options>) {
    const active = PLUGINS.filter((plugin) => plugin.enabled(options));
    return {
        pluginStyles: active.flatMap(({ css }): string[] => (css ? [css] : [])),
        pluginScripts: active.map(({ script }) => script),
        pluginGlobals: active.map(({ global }) => global),
        pluginConfig: Object.assign(
            {},
            ...active.map((plugin) => plugin.config?.(options) ?? {}),
        ) as Record<string, unknown>,
    };
}
