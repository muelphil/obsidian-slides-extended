// Turns {{arguments:name}} into a table made from the component's own properties.
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const COMMON = { class: "CSS classes", style: "CSS for the outer element" };

function argumentTable(name) {
    const file = new URL(`../../components/${name}.md`, import.meta.url);
    const [, yaml] = readFileSync(file, "utf-8").split(/^---$/m);
    const rows = Object.entries(parse(yaml).props).map(([key, value]) => {
        const prop = value !== null && typeof value === "object" ? value : { default: value };
        const values = prop.values?.map((item) => `\`${item}\``).join(", ");
        const text = [prop.description ?? COMMON[key], values].filter(Boolean).join(": ");
        return `| \`${key}\` | ${text} | ${prop.default ? `\`${prop.default}\`` : ""} |`;
    });
    return ["| Argument | Meaning | Default |", "| --- | --- | --- |", ...rows].join("\n");
}

export const argumentTables = {
    name: "argument-tables",
    enforce: "pre",
    transform(code, id) {
        if (id.endsWith(".md")) return code.replace(/^\[\[arguments:([\w-]+)\]\]$/gm, (_, name) => argumentTable(name));
    },
};
