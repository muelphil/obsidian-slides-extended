export interface EmbeddedSlideParameters {
    slide: string;
    page?: number;
}

export interface QueryString {
    embed: boolean;
    export: boolean;
}

export interface SlidesPlusSettings {
    port: string;
    host: string;
    autoReload: boolean;
    autoStart: boolean;
    exportDirectory: string;
    theme: string;
    highlightTheme: string;
    transition: string;
    transitionSpeed: string;
    enableDrop?: boolean;
    showGrid: boolean;
    editMode: boolean;
    autoComplete: string;
    paneMode: "split" | "tab" | "sidebar";
    assetsDirectory: string;
    center: boolean;
    mathEngine: "katex" | "mathjax";
    scripts: string;
    remoteScripts: string;
    separator: string;
    verticalSeparator: string;
    /** Folder with one subfolder for each theme. */
    themesDirectory: string;
    /** Folder with components that every theme can use. */
    componentsDirectory: string;
    /** Note or YAML file with properties for all decks. */
    defaultsFile: string;
    /** Folder that citations are looked up in. */
    citationsDirectory: string;
    /** Folder with scripts that add behavior. */
    extensionsDirectory: string;
    /** Extensions that are on unless a deck turns them off, by id. */
    extensions: Record<string, boolean>;
    /** Options of extensions, by id. */
    extensionOptions: Record<string, Record<string, unknown>>;
    /** Buttons that appear in a presentation when the mouse moves. */
    toolbar: boolean;
    /** `[click]` in speaker notes takes a click while they are open. */
    noteSteps: boolean;
    /** Off: slides change at once, whatever themes and slides ask for. */
    transitions: boolean;
    diagramRenderer: "pele" | "mermaid";
    /** Show results of values and citations while writing. */
    editorPreviews: boolean;
    /** Color commands in the editor by what they do. Gray when off. */
    editorColors: boolean;
    /** Moment format of dates that are printed without one. */
    dateFormat: string;
    /** Understand `{% if %}` as well as `<!--if-->`. */
    liquidTags: boolean;
    /** Defaults for the deck property `footnotes`. */
    footnoteNumbering: "slide" | "deck";
    footnoteFooter: boolean;
    /** Default for the deck property `citations`. */
    citationStyle: "text" | "number" | "footnote" | "both";
    referenceAuthors: "all" | "short";
}

export type ChartJsOptions = {
    elements?: unknown;
    plugins?: unknown;
    scales?: unknown;
};

export interface Processor {
    process: (markdown: string, options?: Options) => string;
}

export type Options = {
    bg: string;
    center: boolean;
    /** Colors of the series in charts, in turn. */
    chartColors?: string[];
    css: string | string[];
    defaultTemplate: string;
    enableLinks: boolean;
    height: number;
    highlightTheme: string;
    log: boolean;
    margin: number;
    notesSeparator: string;
    remoteCSS: string | string[];
    scripts: string | string[];
    remoteScripts: string | string[];
    slideYaml?: boolean;
    separator: string;
    enableDrop?: boolean;
    showGrid: boolean;
    editMode: boolean;
    template: string;
    theme: string;
    /** Length of the talk: seconds (500), minutes (45m) or hours (1h30m). */
    timeForPresentation?: string | number;
    title: string;
    verticalSeparator: string;
    width: number;
    toolbar?: boolean;
    noteSteps?: boolean;
    transitions?: boolean;
    transition: string;
    mathEngine: "katex" | "mathjax";
    slideNumberFormat?: string;
    [key: string]: unknown;
};

export interface MediaCollector {
    shouldCollect(): boolean;

    addMedia(value: string): void;

    getAll(): string[];
}

export type Alignment = string | undefined;
