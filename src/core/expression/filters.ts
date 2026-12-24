import { type ResourceHost, toText } from "../types";
import { compare, type Filters, truthy } from "./evaluate";
import type { Print } from "./print";

/** Wikilinks and Markdown links reduced to what a reader sees. */
export function linkText(value: string): string {
    return value
        .replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2")
        .replace(/!?\[\[([^\]]*)\]\]/g, (_, target: string) =>
            fileName(target.split("#")[0] || target),
        )
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
}

export function fileName(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
}

const list = (value: unknown): unknown[] =>
    Array.isArray(value)
        ? value
        : value === null || value === undefined || value === ""
          ? []
          : [value];

const property = (item: unknown, key: unknown): unknown =>
    typeof item === "object" &&
    item !== null &&
    Object.hasOwn(item, toText(key))
        ? (item as Record<string, unknown>)[toText(key)]
        : undefined;

export function createFilters(host: ResourceHost, print: Print): Filters {
    return {
        default: (value, fallback) =>
            truthy(value) || value === 0 || value === false ? value : fallback,
        upper: (value) => toText(value).toUpperCase(),
        lower: (value) => toText(value).toLowerCase(),
        capitalize: (value) => {
            const text = toText(value);
            return text.charAt(0).toUpperCase() + text.slice(1);
        },
        /** Safe between the quotes of an HTML attribute. */
        attribute: (value) =>
            linkText(toText(value))
                .replace(/<[^>]*>/g, "")
                .replace(/\s+/g, " ")
                .replace(/"/g, "&quot;")
                .replace(/</g, "&lt;"),
        trim: (value) => toText(value).trim(),
        replace: (value, from, to) =>
            toText(value).replaceAll(toText(from), toText(to)),
        truncate: (value, length, end = "…") => {
            const text = toText(value);
            return text.length > Number(length)
                ? text.slice(0, Number(length)).trimEnd() + toText(end)
                : text;
        },
        split: (value, separator) => toText(value).split(toText(separator)),
        join: (value, separator = ", ") =>
            list(value).map(print).join(toText(separator)),
        /** Without empty items: `[a, b] | present | join(", ")`. */
        present: (value) => list(value).filter(truthy),
        /** `unique("title")` keeps the first item with each title. */
        unique: (value, key) => {
            const seen = new Set<string>();
            return list(value).filter((item) => {
                const id = toText(
                    key === undefined ? item : property(item, key),
                );
                return !seen.has(id) && seen.add(id);
            });
        },
        first: (value) => list(value)[0],
        last: (value) => list(value).at(-1),
        length: (value) =>
            typeof value === "string" ? value.length : list(value).length,
        slice: (value, start, end) => {
            const to = end === undefined ? undefined : Number(end);
            return typeof value === "string"
                ? value.slice(Number(start), to)
                : list(value).slice(Number(start), to);
        },
        reverse: (value) => [...list(value)].reverse(),
        sort: (value, key) =>
            [...list(value)].sort((a, b) =>
                key === undefined
                    ? compare(a, b)
                    : compare(property(a, key), property(b, key)),
            ),
        map: (value, key) => list(value).map((item) => property(item, key)),
        where: (value, key, expected) =>
            list(value).filter((item) =>
                expected === undefined
                    ? truthy(property(item, key))
                    : toText(property(item, key)) === toText(expected),
            ),
        round: (value, digits = 0) =>
            Number(Number(value).toFixed(Number(digits))),
        percent: (value, total = 1) =>
            `${Math.round((Number(value) / Number(total)) * 100)}%`,
        json: (value) => JSON.stringify(value ?? null),
        /** Moment tokens, like Obsidian's own templates. */
        "obs.format": (value, format) =>
            (format === undefined
                ? null
                : host.formatDate(value, toText(format))) ?? print(value),
        /** `[[Note|Label]]` → `Label`. */
        "obs.text": (value) =>
            Array.isArray(value)
                ? value.map((item) => linkText(toText(item)))
                : linkText(toText(value)),
    };
}
