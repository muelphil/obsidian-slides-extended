// Obsidian installs main.js, manifest.json and styles.css only, and a plugin
// may not download the rest. So main.js carries the other files as an archive.
import { createHash } from "node:crypto";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import JSZip from "@progress/jszip-esm";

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
                const zip = new JSZip();
                const hash = createHash("sha256");
                // A fixed date, so that the same files give the same archive.
                const date = new Date(Date.UTC(2020, 0, 1));
                for (const [name, file] of read(outdir)) {
                    const content = readFileSync(file);
                    hash.update(name).update(content);
                    zip.file(name, content, { date, createFolders: false });
                }
                const version = hash.digest("hex").slice(0, 16);
                for (const [source, name] of FOLDERS) {
                    rmSync(path.join(outdir, name), { recursive: true, force: true });
                    cpSync(source, path.join(outdir, name), { recursive: true });
                }
                writeFileSync(path.join(outdir, "distVersion.json"), `${JSON.stringify({ version })}\n`);
                const base64 = await zip.generateAsync({
                    type: "base64",
                    compression: "DEFLATE",
                    compressionOptions: { level: 9 },
                });
                return {
                    contents: `export const version = "${version}";\nexport const zip = "${base64}";`,
                    watchDirs: FOLDERS.map(([source]) => path.resolve(source)),
                };
            });
        },
    };
}
