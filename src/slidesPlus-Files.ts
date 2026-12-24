import {
    existsSync,
    mkdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";

const VERSION_FILE = "distVersion.json";

/** Files that main.js carries, because Obsidian installs nothing else. */
export interface PackedFiles {
    /** Changes with the content. */
    version: string;
    /** What `packFiles.mjs` wrote: Brotli, as base64. */
    data: string;
}

/**
 * Write the libraries, components and themes next to main.js, once per
 * version. The browser and the command line read them from there.
 */
export function unpackFiles(
    folder: string,
    { version, data }: PackedFiles,
): boolean {
    if (installedVersion(folder) === version) return false;
    const files = readArchive(data);
    const folders = files.flatMap(({ name }) =>
        name.includes("/") ? [name.slice(0, name.indexOf("/"))] : [],
    );
    for (const name of new Set(folders)) {
        rmSync(path.join(folder, name), { recursive: true, force: true });
    }
    for (const { name, content } of files) {
        const target = path.join(folder, name);
        mkdirSync(path.dirname(target), { recursive: true });
        writeFileSync(target, content);
    }
    // Last, so that an interrupted start tries again.
    writeFileSync(
        path.join(folder, VERSION_FILE),
        `${JSON.stringify({ version })}\n`,
    );
    return true;
}

/** A line of JSON with names and sizes, then the contents. */
function readArchive(data: string): { name: string; content: Buffer }[] {
    const archive = brotliDecompressSync(Buffer.from(data, "base64"));
    let start = archive.indexOf("\n") + 1;
    const index = JSON.parse(archive.toString("utf-8", 0, start)) as [
        string,
        number,
    ][];
    return index.map(([name, size]) => {
        const content = archive.subarray(start, start + size);
        start += size;
        return { name, content };
    });
}

function installedVersion(folder: string): string | null {
    const file = path.join(folder, VERSION_FILE);
    if (!existsSync(file)) return null;
    try {
        return (JSON.parse(readFileSync(file, "utf-8")) as PackedFiles).version;
    } catch {
        return null;
    }
}
