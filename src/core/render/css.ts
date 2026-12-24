import { type Dict, isDict, toText } from "../types";

const PREFIX = "--se-";

/** `{h2: {title: "Results"}}` → `--se-h2-title`. */
export function cssProperties(values: Dict, path: string[] = []): string[] {
    const result: string[] = [];
    for (const [key, value] of Object.entries(values)) {
        const name = [...path, key];
        if (isDict(value)) result.push(...cssProperties(value, name));
        else if (value !== null && value !== undefined && value !== "") {
            result.push(
                `${PREFIX}${cssName(name.join("-"))}: ${cssValue(value)};`,
            );
        }
    }
    return result;
}

export function cssName(name: string): string {
    return name.replace(/[^\w-]+/g, "-");
}

/** A CSS string that is safe inside a `<style>` element. */
export class CssString {
    constructor(readonly text: string) {}
}

function cssValue(value: unknown): string {
    if (value instanceof CssString) {
        const escaped = value.text.replace(
            /["\\\n\r<>]/g,
            (char) => `\\${char.charCodeAt(0).toString(16)} `,
        );
        return `"${escaped}"`;
    }
    // Variables stay usable as lengths, colors and keywords.
    return toText(value)
        .replace(/[;{}<>\n\r]/g, " ")
        .trim();
}

export function cssRule(selector: string, declarations: string[]): string {
    return declarations.length > 0
        ? `${selector} {\n  ${declarations.join("\n  ")}\n}\n`
        : "";
}

/**
 * Limit a theme's stylesheet to slides that use it. Rules for the page itself
 * are moved to the slide.
 */
export function scopeStylesheet(css: string, selector: string): string {
    /** Rules that only work at the top level. */
    const outside: string[] = [];
    const body = css
        .replace(/@import[^;]+;|@charset[^;]+;/g, (rule) => {
            if (rule.startsWith("@import")) outside.push(rule);
            return "";
        })
        .replace(/@(?:font-face|property)[^{}]*\{[^{}]*\}/g, (rule) => {
            outside.push(rule);
            return "";
        })
        .replace(
            /(^|[},\s/])(?::root|html|body|\.reveal-viewport|\.reveal)(?=\s*[,{])/g,
            "$1:scope",
        )
        // It is outside the scope. A selector without `:scope` would look for
        // it inside the slide.
        .replace(/\.reveal(?![\w-])/g, ".reveal:where(:not(:scope))");
    return `${outside.join("\n")}\n@scope (${selector}) {\n${body}\n}\n`;
}

/** Point relative `url()` references at the stylesheet's own folder. */
export function rebaseUrls(css: string, folder: string): string {
    return css.replace(
        /url\(\s*(["']?)(?!data:|https?:|\/|#)([^"')]+)\1\s*\)/g,
        (_, _quote, url: string) =>
            `url("${`${folder}/${url}`
                .replace(/\/\.\//g, "/")
                .split("/")
                .map(encodeURIComponent)
                .join("/")}")`,
    );
}
