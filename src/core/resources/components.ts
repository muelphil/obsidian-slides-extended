import { fileName } from "../expression/filters";
import { codeRanges } from "../syntax/ranges";
import { type CompilerSettings, type Dict, isDict, toText } from "../types";
import type { Library } from "./library";
import type { Theme } from "./theme";

export interface ComponentDefinition {
    name: string;
    description: string;
    /** Props with their default values, or null when there is none. */
    props: Record<string, PropDefinition>;
    /** Prop that receives the first unnamed argument. */
    positional: string | null;
    slots: string[];
    /** Extra names computed from props: `{paper: "source | obs.note"}`. */
    inject: Record<string, string>;
    /** Shown as a chip in the editor, because it stands for text. */
    inline: boolean;
    body: string;
    /** File the component comes from, or null when an extension has it. */
    path: string | null;
}

export interface PropDefinition {
    default: unknown;
    description: string;
    /** Allowed values, for completion. */
    values: string[];
}

/** Text of a component file: properties and a Markdown body. */
export interface ComponentSource {
    name: string;
    properties: Dict;
    body: string;
    path?: string;
}

export function componentName(path: string): string {
    return fileName(path).toLowerCase().replace(/\s+/g, "-");
}

export function defineComponent(source: ComponentSource): ComponentDefinition {
    const { properties, body } = source;
    const props: Record<string, PropDefinition> = {};
    if (isDict(properties.props)) {
        for (const [name, value] of Object.entries(properties.props)) {
            const detailed = isDict(value);
            props[name] = {
                default: detailed ? value.default : value,
                description: detailed ? toText(value.description) : "",
                values:
                    detailed && Array.isArray(value.values)
                        ? value.values.map(String)
                        : [],
            };
        }
    }
    return {
        name: source.name,
        description: toText(properties.description),
        props,
        positional:
            typeof properties.positional === "string"
                ? properties.positional
                : (Object.keys(props)[0] ?? null),
        slots: slotNames(source),
        inject: isDict(properties.inject)
            ? (properties.inject as Record<string, string>)
            : {},
        inline: properties.inline === true,
        body: unindentHtml(body.trim()),
        path: source.path ?? null,
    };
}

/** Slots of a component or template: listed in `slots`, or used in the text. */
export function slotNames({
    properties,
    body,
}: Pick<ComponentSource, "properties" | "body">): string[] {
    const declared = Array.isArray(properties.slots)
        ? properties.slots.map(String)
        : [];
    const used = [...body.matchAll(/slots\.([A-Za-z][\w-]*)/g)];
    return [...new Set([...declared, ...used.map((match) => match[1])])];
}

/** Indented HTML after a blank line would be a Markdown code block. */
function unindentHtml(body: string): string {
    const code = codeRanges(body);
    return body.replace(/^[ \t]+(?=<)/gm, (indent, offset: number) =>
        code.some((range) => range.start <= offset && offset < range.end)
            ? indent
            : "",
    );
}

/** Looks in the theme, then the vault's component folder, then built-ins. */
export class ComponentLibrary {
    private readonly cache = new Map<string, ComponentDefinition>();
    private readonly shared = new Map<string, ComponentDefinition>();
    private readonly aliases = new Map<string, string>();

    constructor(
        private readonly library: Library,
        settings: Pick<CompilerSettings, "componentsDirectory">,
        extras: ComponentSource[],
    ) {
        const builtins = library.host.builtins().map(({ path, text }) => ({
            name: componentName(path),
            path,
            ...library.split(text),
        }));
        for (const source of [...builtins, ...extras]) {
            this.shared.set(source.name, defineComponent(source));
            for (const alias of [source.properties.aliases ?? []].flat()) {
                this.aliases.set(toText(alias), source.name);
            }
        }
        if (settings.componentsDirectory) {
            for (const [name, path] of this.scan(
                settings.componentsDirectory,
            )) {
                this.shared.set(name, this.load(path));
            }
        }
    }

    get(rawName: string, theme: Theme | null): ComponentDefinition | null {
        const name = this.aliases.get(rawName) ?? rawName;
        for (const folder of theme?.folders ?? []) {
            const path = this.themed(folder).get(name);
            if (path) return this.load(path);
        }
        return this.shared.get(name) ?? null;
    }

    all(theme: Theme | null): ComponentDefinition[] {
        const names = new Set(this.shared.keys());
        for (const folder of theme?.folders ?? []) {
            for (const name of this.themed(folder).keys()) names.add(name);
        }
        return [...names]
            .sort()
            .map((name) => this.get(name, theme))
            .filter((item) => item !== null);
    }

    private readonly folders = new Map<string, Map<string, string>>();

    private themed(folder: string): Map<string, string> {
        const known = this.folders.get(folder);
        if (known) return known;
        const found = this.scan(`${folder}/components`);
        this.folders.set(folder, found);
        return found;
    }

    private scan(folder: string): Map<string, string> {
        return new Map(
            this.library
                .list(folder, ".md")
                .map((path) => [componentName(path), path]),
        );
    }

    private load(path: string): ComponentDefinition {
        const known = this.cache.get(path);
        if (known) return known;
        const note = this.library.read(path);
        const component = defineComponent({
            name: componentName(path),
            properties: note?.properties ?? {},
            body: note?.body ?? "",
            path,
        });
        this.cache.set(path, component);
        return component;
    }
}
