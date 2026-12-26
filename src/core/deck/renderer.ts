import type { Filters } from "../expression/evaluate";
import type { Print } from "../expression/print";
import type { ReferenceIndex } from "../references";
import { SlideReferences } from "../references";
import type { CitationIndex } from "../references/citations";
import type { Footnotes } from "../references/footnotes";
import {
    attributeText,
    classifySlideArgs,
    mergeAttributes,
    type SlideSettings,
} from "../render/attributes";
import {
    CssString,
    cssProperties,
    cssRule,
    rebaseUrls,
    scopeStylesheet,
} from "../render/css";
import { configureDiagrams, mermaidArgs } from "../render/mermaid";
import { MarkdownRenderer } from "../render/renderer";
import { LayeredScope } from "../render/scope";
import { type ComponentLibrary, slotNames } from "../resources/components";
import {
    folderOf,
    type Library,
    type Note,
    stripBrackets,
} from "../resources/library";
import type { Theme, ThemeFolder, ThemeLibrary } from "../resources/theme";
import { parseArgs } from "../syntax/args";
import { DEFAULT_SLOT, KEYWORDS, type Node } from "../syntax/parser";
import { blank, fenceRanges } from "../syntax/ranges";
import { replaceMasked } from "../syntax/replace";
import {
    type Dict,
    isDict,
    mergeLayers,
    type Report,
    type ResourceHost,
    toText,
} from "../types";
import {
    findHeadings,
    HeadingIndex,
    LEVELS,
    type SourceHeading,
} from "./headings";
import { findMistakes } from "./mistakes";
import type { RawSlide } from "./split";

/** A slide before it is rendered. */
export interface Draft {
    raw: RawSlide;
    body: string;
    /** The notes separator as written, and the speaker notes after it. */
    marker: string;
    notes: string;
    /** Footnotes that are written on this slide. */
    footnotes: Footnotes;
    settings: SlideSettings;
    theme: Theme | null;
    /** Line of the deck where the slide starts. */
    line: number;
}

export interface SlideInfo {
    index: number;
    h: number;
    v: number;
    line: number;
    title: string;
    /** Headings that apply to the slide, the highest level first. */
    headings: SourceHeading[];
    theme: string | null;
    /** Drawn above the slide. Equal text stays mounted between slides. */
    overlay: string;
    vars: Dict;
    /** Names available to `{{ }}` on this slide, for editor previews. */
    scope: LayeredScope;
    references: SlideReferences;
}

export interface DeckContext {
    drafts: Draft[];
    properties: Dict;
    theme: Theme | null;
    /** Values from the defaults file and the deck, around the theme's own. */
    defaults: { vars: Dict; mermaid: Dict };
    deck: { vars: Dict; mermaid: Dict };
    path: string;
    /** Prefix of links to vault files. */
    base: string;
    host: ResourceHost;
    library: Library;
    themes: ThemeLibrary;
    components: ComponentLibrary;
    filters: Filters;
    print: Print;
    /** Read `{% name %}` as well as `<!--name-->`. */
    tags: boolean;
    citations: CitationIndex;
    references: ReferenceIndex;
    /** Footnotes of all slides, also of those that are left out. */
    definitions: Footnotes;
    report: Report;
    /** Called with the 1-based number of the slide that is rendered next. */
    enter: (slide: number) => void;
}

interface SlideContent {
    draft: Draft;
    index: number;
    state: SlideState;
    slots: Record<string, string>;
    slotAttributes: Record<string, string>;
    scope: LayeredScope;
    references: SlideReferences;
    renderer: MarkdownRenderer;
}

/** Lines at every 10%, in the box that grids on the slide are placed in. */
const GRID_LINES = '\n\n<div class="slides-plus-gridlines"></div>\n';

/** Templates written for the original `<% %>` syntax. */
const LEGACY_TEMPLATE = /<%\??[^%]*%>/;

export class DeckRenderer {
    private headings: HeadingIndex;
    private slideList: Dict[] = [];
    /** From `<!--set-->`: applies from its slide onwards. */
    private sticky: Dict = {};
    private readonly now = new Date();

    constructor(private readonly context: DeckContext) {
        this.headings = this.indexHeadings(context.drafts.map((d) => d.body));
    }

    /**
     * Headings depend on content and content on headings. The first pass finds
     * the headings that are really shown, the second one uses them.
     */
    render(): { text: string; info: SlideInfo }[] {
        const { drafts, enter } = this.context;
        const first = drafts.map((draft, index) => {
            enter(index + 1);
            return this.renderContent(draft, index, () => {});
        });
        this.headings = this.indexHeadings(
            first.map(({ slots }) => Object.values(slots).join("\n\n")),
        );
        this.sticky = {};
        const slides = drafts.map((draft, index) => {
            enter(index + 1);
            this.checkMistakes(draft);
            return this.finish(
                this.renderContent(draft, index, this.context.report),
            );
        });
        this.checkReferences();
        return slides;
    }

    private checkMistakes({ body, theme }: Draft): void {
        const { components, library, path, report } = this.context;
        const commands = [
            ...KEYWORDS,
            ...components.all(theme).map(({ name }) => name),
        ];
        for (const message of findMistakes(body, commands, library, path)) {
            report(message);
        }
    }

    /** Notes that nobody can read are most likely a mistake. */
    private checkReferences(): void {
        const { references, report, enter } = this.context;
        const slide = references.hiddenFootnote();
        if (slide === null) return;
        enter(slide);
        report(
            "Footnotes are not shown. Add <!--footnotes all=true--> to a slide, or set “footer: true” below “footnotes”",
        );
    }

    private indexHeadings(bodies: string[]): HeadingIndex {
        const { drafts } = this.context;
        const index = new HeadingIndex(
            drafts.map(({ raw, settings }, n) => ({
                href: raw.href,
                headings: findHeadings(bodies[n]),
                clear: clearLevel(settings.clear),
            })),
        );
        this.slideList = drafts.map(({ raw, theme }, n) => ({
            number: n + 1,
            href: raw.href,
            theme: theme?.id ?? null,
            title:
                LEVELS.map((level) => index.at(n, level)).findLast(
                    (heading) => heading !== null,
                )?.title ?? "",
        }));
        return index;
    }

    /** Everything the author wrote on the slide, before its template. */
    private renderContent(
        draft: Draft,
        index: number,
        report: Report,
    ): SlideContent {
        const { context } = this;
        const state = new SlideState(
            this.baseVars(draft.theme),
            this.baseMermaid(draft.theme),
        );
        const references: SlideReferences = new SlideReferences({
            index: context.references,
            citations: context.citations,
            slide: { number: index + 1, href: draft.raw.href },
            definitions: [draft.footnotes, context.definitions],
            renderText: (note) =>
                renderer.render(renderer.parse(note).nodes, scope).trim(),
            parseArgs,
        });
        const scope = this.createScope(draft.theme, index, state.vars).with(
            references.values,
        );
        const renderer = new MarkdownRenderer({
            components: context.components,
            filters: context.filters,
            print: context.print,
            tags: context.tags,
            theme: draft.theme,
            base: context.base,
            report,
            supply: (name, props) => references.supply(name, props),
            onDirective: (name, args) => {
                state.apply(name, args);
                if (name === "set") {
                    const { vars } = classifySlideArgs(args);
                    this.sticky = { ...this.sticky, ...vars };
                }
            },
        });
        const { nodes, slots } = renderer.parse(draft.body);
        // Directives apply to the whole slide, wherever they are written.
        renderer.render(nodes.filter(isSetup), scope);
        state.lock();
        const content = renderer
            .render(
                nodes.filter((node) => !isSetup(node)),
                scope,
            )
            .trim();
        const named = renderer.renderSlots(slots, scope);
        return {
            draft,
            index,
            state,
            scope,
            renderer,
            references,
            slots: {
                ...named.slots,
                [DEFAULT_SLOT]: context.properties.showGrid
                    ? content + GRID_LINES
                    : content,
            },
            slotAttributes: named.slotAttributes,
        };
    }

    private createScope(
        theme: Theme | null,
        index: number,
        vars: Dict,
    ): LayeredScope {
        const { drafts, properties } = this.context;
        const total = drafts.length;
        return new LayeredScope([
            {
                deck: properties,
                vars,
                slide: {
                    ...this.slideList[index],
                    total,
                    first: index === 0,
                    last: index === total - 1,
                    progress: (index + 1) / total,
                },
                headings: this.headings.view(index),
                outline: this.headings.outline,
                tree: this.headings.tree,
                slides: this.slideList,
                theme: {
                    id: theme?.id ?? null,
                    name: theme?.name ?? null,
                    path: theme ? this.context.base + theme.folders[0] : "",
                },
                calendar: { date: this.now, year: this.now.getFullYear() },
            },
            vars,
            properties,
        ]);
    }

    /** Lowest first: defaults, theme, deck, `set` directives. */
    private baseVars(theme: Theme | null): Dict {
        const { defaults, deck } = this.context;
        return mergeLayers(
            defaults.vars,
            theme?.manifest.vars,
            deck.vars,
            this.sticky,
        );
    }

    private baseMermaid(theme: Theme | null): Dict {
        const { defaults, deck } = this.context;
        return mergeLayers(
            defaults.mermaid,
            theme?.manifest.mermaid,
            deck.mermaid,
        );
    }

    /** Add the template, notes, annotations and overlay. */
    private finish(content: SlideContent): { text: string; info: SlideInfo } {
        const { draft, index, state, scope, renderer } = content;
        const { theme, raw } = draft;
        const template = this.applyTemplate(content);
        const overlay = this.renderOverlay(content);
        const footer = this.renderFooter(content, template.footnotes);
        const annotation = attributeText({
            ...state.attributes(),
            ...template.attributes,
            "data-se-index": index + 1,
            ...(theme ? { "data-se-theme": theme.id } : {}),
        });
        const body = configureDiagrams(
            showCode(template.text) + footer,
            state.mermaid,
            this.context.host,
        );
        const notes = draft.marker
            ? `\n\n${draft.marker}${renderer.renderFile(draft.notes, scope, null)}`
            : "";
        return {
            text: `<!-- .slide: ${annotation} -->\n${body}${notes}`,
            info: {
                index: index + 1,
                h: raw.h,
                v: raw.v,
                line: draft.line,
                title: toText(this.slideList[index].title),
                headings: this.headings.path(index),
                theme: theme?.id ?? null,
                overlay,
                vars: { ...state.vars },
                scope,
                references: content.references,
            },
        };
    }

    /** Footnotes go below the slide, unless its template shows them. */
    private renderFooter(
        { references, renderer, scope }: SlideContent,
        placeholder = false,
    ): string {
        if (references.placed) return "";
        const list = renderer
            .renderFile("<!--footnotes-->", scope, null)
            .trim();
        if (!list) return "";
        return placeholder
            ? `\n\n::: footnotes\n\n${list}\n\n:::\n\n`
            : `\n\n<div class="se-footer">\n\n${list}\n\n</div>`;
    }

    private applyTemplate(content: SlideContent): {
        text: string;
        attributes: Dict;
        /** An old template has a place for footnotes. */
        footnotes?: boolean;
    } {
        const { draft, index, state, slots, scope, renderer } = content;
        const { properties } = this.context;
        const manifest = draft.theme?.manifest ?? {};
        const plain = { text: slots[DEFAULT_SLOT], attributes: {} };
        const own =
            state.settings.template ??
            ((index === 0 && manifest.firstTemplate) || undefined);
        // An empty slide stays empty, unless its template brings the content.
        if (own === undefined && draft.body.trim() === "") return plain;
        const chosen =
            own ?? (properties.defaultTemplate || manifest.defaultTemplate);
        const note = this.findFile("templates", chosen, draft.theme);
        if (!note) return plain;
        if (LEGACY_TEMPLATE.test(note.body)) {
            const link = stripBrackets(toText(chosen));
            return {
                // Old templates rely on the blank line after the content.
                text: `${plain.text}\n\n`,
                attributes: { template: `[[${link}]]` },
                footnotes: /<%\??\s*footnotes\s*%>/.test(note.body),
            };
        }
        const { props } = note.properties;
        const { [DEFAULT_SLOT]: _content, ...named } = slots;
        renderer.checkSlots(
            `Template "${toText(chosen)}"`,
            named,
            slotNames(note),
        );
        const local = scope.with({
            props: { ...(isDict(props) ? props : {}), ...state.ownVars },
            slots: { ...slots, content: slots[DEFAULT_SLOT] },
            slotAttributes: content.slotAttributes,
        });
        return {
            text: renderer.renderFile(note.body, local, note.path).trim(),
            attributes: {},
        };
    }

    private renderOverlay({ draft, state, scope, renderer }: SlideContent) {
        const chosen =
            state.settings.overlay ??
            this.context.properties.overlay ??
            draft.theme?.manifest.overlay;
        const note = this.findFile("overlays", chosen, draft.theme);
        return note
            ? renderer.renderFile(note.body, scope, note.path).trim()
            : "";
    }

    /** A bare name comes from the theme. `[[Note]]` is any file in the vault. */
    private findFile(
        folder: ThemeFolder,
        chosen: unknown,
        theme: Theme | null,
    ): Note | null {
        const { library, themes, path: deck, report } = this.context;
        const value = toText(chosen);
        if (["", "none", "false"].includes(value)) return null;
        const link = stripBrackets(value);
        const themed = value.includes("[[")
            ? null
            : themes.find(theme, folder, link);
        const path = themed ?? library.resolve(link, deck);
        const note = path ? library.read(path) : null;
        if (!note) {
            report(`"${link}" was not found in the ${folder} folder`, "error");
        }
        return note;
    }

    /** Custom properties of each slide, and styles of additional themes. */
    css(slides: SlideInfo[]): string {
        const { drafts, theme: deckTheme } = this.context;
        const others = new Set(
            drafts
                .map(({ theme }) => theme)
                .filter((theme) => theme !== null && theme !== deckTheme),
        );
        return [
            this.deckRule(slides.length),
            ...slides.map((slide) => this.slideRule(slide)),
            ...[...others].map((theme) => this.scopedTheme(theme)),
        ].join("");
    }

    private deckRule(total: number): string {
        const { title, subtitle, author, date } = this.context.properties;
        return cssRule(
            ":root",
            cssProperties({
                deck: {
                    title: cssText(title),
                    subtitle: cssText(subtitle),
                    author: cssText(author),
                    date: cssText(date && this.context.print(date)),
                },
                slides: { total },
            }),
        );
    }

    private slideRule(slide: SlideInfo): string {
        const levels: Dict = {};
        for (const level of LEVELS) {
            const heading = this.headings.at(slide.index - 1, level);
            if (!heading) continue;
            const { title, index, age, position, span } = heading;
            levels[`h${level}`] = {
                title: cssText(title),
                index,
                age,
                position,
                span,
            };
        }
        return cssRule(
            `[data-se-index="${slide.index}"]`,
            cssProperties({
                ...withUnits(slide.vars),
                slide: { number: slide.index, theme: cssText(slide.theme) },
                ...levels,
            }),
        );
    }

    private scopedTheme(theme: Theme): string {
        const { host, report, base } = this.context;
        return theme.css
            .map((path) => {
                const css = host.readFile(path);
                if (css === null) {
                    report(`Stylesheet "${path}" was not found`, "error");
                    return "";
                }
                return scopeStylesheet(
                    rebaseUrls(css, base + folderOf(path)),
                    `[data-se-theme="${theme.id}"]`,
                );
            })
            .join("");
    }
}

/** What directives have changed. The slide's own choices beat its template's. */
class SlideState {
    settings: Omit<SlideSettings, "attributes" | "vars"> = {};
    /** Variables set on the slide itself. They become template props. */
    ownVars: Dict = {};
    private own: Dict[] = [];
    private inherited: Dict[] = [];
    private locked = false;

    constructor(
        readonly vars: Dict,
        public mermaid: Dict,
    ) {}

    lock(): void {
        this.locked = true;
    }

    apply(name: string, args: Dict): void {
        if (name === "mermaid") {
            this.mermaid = mergeLayers(this.mermaid, mermaidArgs(args));
            return;
        }
        const { attributes, vars, ...settings } = classifySlideArgs(args);
        if (this.locked) {
            this.inherited.push(attributes);
            this.settings = { ...settings, ...this.settings };
            for (const [key, value] of Object.entries(vars)) {
                if (!Object.hasOwn(this.ownVars, key)) this.vars[key] = value;
            }
            return;
        }
        this.own.push(attributes);
        Object.assign(this.settings, settings);
        Object.assign(this.vars, vars);
        Object.assign(this.ownVars, vars);
    }

    attributes(): Dict {
        return mergeAttributes(...this.inherited, ...this.own);
    }
}

/** Later steps also read syntax in inline code, so it becomes HTML already. */
function showCode(markdown: string): string {
    return replaceMasked(
        markdown,
        blank(markdown, fenceRanges(markdown)),
        // All code, or the end of one could look like the start of the next.
        /(?<!`)(`+)(?!`)((?:(?!\1)[^\n])+)\1(?!`)/dg,
        ([, , code = ""]) => {
            if (!/<!--|\[|==|%%|:/.test(code)) return null;
            return `<code>${code
                .trim()
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(
                    /[{[=%:]/g,
                    (sign) => `&#${sign.charCodeAt(0)};`,
                )}</code>`;
        },
    );
}

/** `font-size=28` means pixels. */
function withUnits(vars: Dict): Dict {
    const size = toText(vars["font-size"]);
    return /^[\d.]+$/.test(size) ? { ...vars, "font-size": `${size}px` } : vars;
}

function isSetup(node: Node): boolean {
    return node.type === "directive" && node.name !== "style";
}

function cssText(value: unknown): CssString | null {
    return value ? new CssString(toText(value)) : null;
}

/** `clear="h3"` or `clear=3`. */
function clearLevel(value: unknown): number | null {
    const level = Number(toText(value).replace(/^h/i, ""));
    return value !== undefined && level >= 1 && level <= 6 ? level : null;
}
