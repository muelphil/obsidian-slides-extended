import type { CompiledDeck } from "../compile";
import { type Dict, isDict, toText } from "../types";

/** A value that decks inherit, and the file to change it in. */
export interface Origin {
    /** `themeVariables.fontSize` */
    key: string;
    value: string;
    file: string;
    /** `theme meridian` or `defaults` */
    label: string;
}

/** Inherited values of one kind, for decks that use this deck's theme. */
export function origins(
    deck: CompiledDeck,
    kind: "vars" | "mermaid" | "options",
): Origin[] {
    const layers = deck.themes.layers(deck.theme).map(({ file, manifest }) => ({
        values: manifest[kind],
        file,
        label: `theme ${manifest.name ?? ""}`.trim(),
    }));
    if (deck.defaults) {
        const { file, values } = deck.defaults;
        layers.push({
            values: kind === "options" ? options(values) : values[kind],
            file,
            label: "defaults",
        } as (typeof layers)[number]);
    }
    const found = new Map<string, Origin>();
    for (const { values, file, label } of layers) {
        for (const [key, value] of flatten(values)) {
            if (!found.has(key)) {
                found.set(key, { key, value: toText(value), file, label });
            }
        }
    }
    return [...found.values()];
}

/** In a defaults file, options are next to the other settings. */
function options({
    vars: _vars,
    mermaid: _mermaid,
    theme: _theme,
    extensions: _extensions,
    ...rest
}: Dict): Dict {
    return rest;
}

function flatten(value: unknown, path: string[] = []): [string, unknown][] {
    if (!isDict(value)) return path.length > 0 ? [[path.join("."), value]] : [];
    return Object.entries(value).flatMap(([key, inner]) =>
        flatten(inner, [...path, key]),
    );
}
