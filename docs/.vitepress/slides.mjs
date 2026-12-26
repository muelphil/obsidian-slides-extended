// Turns ```slides blocks into live decks with their source below.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const DOCS = fileURLToPath(new URL("..", import.meta.url));
const REPO = path.dirname(path.resolve(DOCS));
const CLI = path.join(REPO, "build/cli.js");
const CACHE = path.join(DOCS, ".vitepress/cache/vault");
const TOUR = "Feature Tour/Feature Tour.md";
const PORT = 3921;

/** A vault with the notes that the snippets refer to. */
function prepareVault() {
    if (!existsSync(CLI)) throw new Error("Build the plugin first: pnpm build");
    rmSync(CACHE, { recursive: true, force: true });
    mkdirSync(path.join(CACHE, "Snippets"), { recursive: true });
    cpSync(path.join(REPO, "examples"), CACHE, { recursive: true });
    cpSync(path.join(DOCS, "vault"), CACHE, { recursive: true });
}

/** The text of each slide by its position, such as `3/0`, as highlighted HTML. */
function slideSources(note, outline, highlight) {
    const lines = note.split(/\r?\n/);
    const endOf = (start) => {
        let fence = "";
        for (let line = start; line < lines.length; line++) {
            const [, mark] = /^\s*(`{3,}|~{3,})/.exec(lines[line]) ?? [];
            if (!fence && /^---?\s*$/.test(lines[line])) return line;
            if (!mark) continue;
            if (!fence) fence = mark;
            else if (mark.startsWith(fence) && lines[line].trim() === mark) fence = "";
        }
        return lines.length;
    };
    return Object.fromEntries(
        outline.map(({ h, v, line }, index) => {
            const text = lines.slice(line - 1, endOf(line - 1)).join("\n").trim();
            // The properties of the deck belong to its first slide.
            const properties = index === 0 ? lines.slice(0, line - 1).join("\n") : "";
            return [`${h}/${v}`, highlight(`${properties}\n${text}`.trim())];
        }),
    );
}

const cli = (...args) => [CLI, ...args, "--root", CACHE, "--config", path.join(CACHE, "settings.json")];

export function liveSlides({ base, dev }) {
    prepareVault();
    const decks = new Set();
    let highlight;
    if (dev) spawn(process.execPath, cli("serve", "--port", String(PORT)), { stdio: "inherit" });

    // Reveal takes settings from the address, so the snippets can stay short.
    const address = (name) =>
        `${dev ? `http://localhost:${PORT}/Snippets/${name}.md` : `${base}slides/${name}.html`}?controls=true&history=false`;

    return {
        markdown(md) {
            // Vue would read {{ values }} in the text.
            const { code_inline } = md.renderer.rules;
            md.renderer.rules.code_inline = (tokens, index, ...rest) => {
                tokens[index].attrSet("v-pre", "");
                return code_inline(tokens, index, ...rest);
            };
            const fence = md.renderer.rules.fence;
            // Commands are comments in Markdown, but not something to skip here.
            highlight = (text) =>
                md.options
                    .highlight(text, "markdown", "")
                    .replace(/<span style="[^"]*">(?=\s*&#x3C;!--)/g, '<span class="command">');
            md.renderer.rules.fence = (tokens, index, options, env, self) => {
                const token = tokens[index];
                const [language, ...title] = token.info.trim().split(" ");
                if (language !== "slides") return fence(tokens, index, options, env, self);
                const name = createHash("sha1").update(token.content).digest("hex").slice(0, 10);
                writeFileSync(path.join(CACHE, "Snippets", `${name}.md`), token.content);
                decks.add(`Snippets/${name}.md`);
                token.info = "markdown";
                const label = md.utils.escapeHtml(title.join(" ") || "Live slides");
                return `<div class="live-slides"><iframe src="${md.utils.escapeHtml(address(name))}" title="${label}" loading="lazy" allowfullscreen></iframe>${fence(tokens, index, options, env, self)}</div>`;
            };
        },
        /** Fails when a snippet has a problem, so the pages stay correct. */
        async build(out) {
            const run = async (...args) =>
                (await promisify(execFile)(process.execPath, cli(...args), { maxBuffer: 1e8 })).stdout;
            const exported = path.join(CACHE, "export");
            const [checked] = await Promise.all([
                run("check", ...decks, TOUR, "--json"),
                run("build", ...decks, "--shared", "--out", path.join(out, "slides")),
                run("build", TOUR, "--out", exported),
            ]);
            const results = JSON.parse(checked);
            const problems = results.filter(({ diagnostics }) => diagnostics.length > 0);
            if (problems.length > 0) throw new Error(JSON.stringify(problems, null, 2));
            cpSync(path.join(exported, "Feature Tour"), path.join(out, "tour"), { recursive: true });
            const { outline } = results.find(({ deck }) => deck === TOUR);
            const note = readFileSync(path.join(CACHE, TOUR), "utf8");
            writeFileSync(
                path.join(out, "tour/source.json"),
                JSON.stringify(slideSources(note, outline, highlight)),
            );
            console.log(`${decks.size} snippets and the feature tour`);
        },
    };
}
