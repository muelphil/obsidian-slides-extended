import { copyFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { UsageError } from "./options";

const START = "index";

/** Decks become `<name>.html` in one folder, so names have to differ. */
export function assertDifferentNames(decks: string[]): void {
    const names = decks.map((deck) => nameOf(deck).toLowerCase());
    const twice = names.find((name, index) => names.indexOf(name) !== index);
    if (twice) throw new UsageError(`Two decks are called ${twice}.md`);
}

/** The start page: the only deck, or a list of all. */
export async function writeStartPage(
    out: string,
    decks: { path: string; title: string }[],
): Promise<void> {
    const start = path.join(out, `${START}.html`);
    const pages = decks.map(({ path: deck, title }) => ({
        file: `${nameOf(deck)}.html`,
        title,
    }));
    if (pages.some(({ file }) => file === `${START}.html`)) return;
    if (pages.length === 1) {
        await copyFile(path.join(out, pages[0].file), start);
        return;
    }
    const links = pages.map(
        ({ file, title }) =>
            `<li><a href="${encodeURIComponent(file)}">${escapeHtml(title)}</a></li>`,
    );
    await writeFile(
        start,
        list.replace("LINKS", () => links.join("\n")),
    );
}

const nameOf = (deck: string) => path.basename(deck, path.extname(deck));

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/"/g, "&quot;");
}

const list = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Slides</title>
<style>
:root { color-scheme: light dark; }
body { max-width: 40rem; margin: 12vh auto; padding: 0 1.5rem; font: 18px/1.5 system-ui, sans-serif; }
ul { padding: 0; list-style: none; }
a { display: block; padding: 0.9rem 0; border-bottom: 1px solid #8884; color: inherit; text-decoration: none; }
a:hover { text-decoration: underline; }
</style>
</head>
<body>
<h1>Slides</h1>
<ul>
LINKS
</ul>
</body>
</html>
`;
