import { fenceRanges } from "../syntax/ranges";
import { type Dict, isDict, mergeLayers, type ResourceHost } from "../types";

const TOP_LEVEL = new Set([
    "theme",
    "look",
    "layout",
    "darkMode",
    "themeCSS",
    "fontFamily",
    "handDrawnSeed",
    // Read by the page: draws one diagram with another program.
    "renderer",
]);
const FENCE =
    /^(`{3,}|~{3,})[ \t]*mermaid[^\r\n]*\r?\n([\s\S]*?)\r?\n?\1[`~]*[ \t]*$/;
const FRONTMATTER = /^\s*---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** `fontSize="22px" flowchart.curve="linear"` → Mermaid configuration. */
export function mermaidArgs(args: Dict): Dict {
    let config: Dict = {};
    for (const [key, value] of Object.entries(args)) {
        const path = key.split(".");
        if (path.length === 1 && !TOP_LEVEL.has(key)) {
            path.unshift("themeVariables");
        }
        const layer = path.reduceRight<unknown>(
            (inner, part) => ({ [part]: inner }),
            value,
        );
        config = mergeLayers(config, layer);
    }
    return config;
}

/**
 * Write the merged configuration into every Mermaid fence. A diagram then
 * carries its full configuration and cannot affect the next one.
 */
export function configureDiagrams(
    markdown: string,
    inherited: Dict,
    host: ResourceHost,
): string {
    let result = "";
    let cursor = 0;
    for (const { start, end } of fenceRanges(markdown)) {
        const match = FENCE.exec(markdown.slice(start, end));
        if (!match) continue;
        const [, fence, source] = match;
        const { properties, body } = splitDiagram(source, host);
        const config = mergeLayers(
            inherited,
            isDict(properties.config) ? properties.config : {},
        );
        if (Object.keys(config).length === 0) continue;
        const head = Object.entries({ ...properties, config }).map(
            ([key, value]) => `${key}: ${JSON.stringify(value)}`,
        );
        result += `${markdown.slice(cursor, start)}${fence}mermaid\n---\n${head.join("\n")}\n---\n${body}\n${fence}`;
        cursor = end;
    }
    return result + markdown.slice(cursor);
}

function splitDiagram(source: string, host: ResourceHost) {
    const match = FRONTMATTER.exec(source);
    if (!match) return { properties: {} as Dict, body: source };
    try {
        const properties = host.parseYaml(match[1]);
        if (isDict(properties)) {
            return { properties, body: source.slice(match[0].length) };
        }
    } catch {
        // Let the diagram renderer report invalid configuration.
    }
    return { properties: {} as Dict, body: source };
}
