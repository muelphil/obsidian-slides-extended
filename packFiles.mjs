// Obsidian installs main.js, manifest.json and styles.css only, and a plugin
// may not download the rest. So main.js carries the other files as an archive.
import { createHash } from "node:crypto";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const RUNTIME = "reveal-dist/build";
const FOLDERS = [
    ...["css", "dist", "plugin", "template"].map((name) => [`${RUNTIME}/${name}`, name]),
    ...["components", "extensions", "builtin-themes", "skills"].map((name) => [name, name]),
];

function read(outdir) {
    const files = FOLDERS.flatMap(([source, name]) =>
        readdirSync(source, { recursive: true, withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => path.join(entry.parentPath, entry.name))
            .map((file) => [`${name}/${path.relative(source, file).split(path.sep).join("/")}`, file]),
    );
    return [...files, ["cli.js", path.join(outdir, "cli.js")]].sort(([a], [b]) => (a < b ? -1 : 1));
}

/** A line of JSON with names and sizes, then the contents. See unpackFiles. */
export function pack(files) {
    const index = files.map(([name, content]) => [name, content.length]);
    return Buffer.concat([Buffer.from(`${JSON.stringify(index)}\n`), ...files.map(([, content]) => content)]);
}

/** Provides the module "packed-files" and writes the files to the output, too. */
export function packFiles(outdir) {
    return {
        name: "pack-files",
        setup(build) {
            build.onResolve({ filter: /^packed-files$/ }, () => ({ path: "packed-files", namespace: "packed" }));
            build.onLoad({ filter: /.*/, namespace: "packed" }, async () => {
                if (!existsSync(`${RUNTIME}/template/reveal.html`)) {
                    return { errors: [{ text: "Build reveal-dist first: cd reveal-dist && pnpm install && pnpm build" }] };
                }
                const files = read(outdir).map(([name, file]) => [name, readFileSync(file)]);
                const archive = pack(files);
                const version = createHash("sha256").update(archive).digest("hex").slice(0, 16);
                for (const [source, name] of FOLDERS) {
                    rmSync(path.join(outdir, name), { recursive: true, force: true });
                    cpSync(source, path.join(outdir, name), { recursive: true });
                }
                writeFileSync(path.join(outdir, "distVersion.json"), `${JSON.stringify({ version })}\n`);
                const data = brotliCompressSync(archive, {
                    params: { [constants.BROTLI_PARAM_QUALITY]: 9 },
                }).toString("base64");
                return {
                    contents: `export const version = "${version}";\nexport const data = "${data}";`,
                    watchDirs: FOLDERS.map(([source]) => path.resolve(source)),
                };
            });
        },
    };
}
