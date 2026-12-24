import {
    existsSync,
    mkdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";
import JSZip from "@progress/jszip-esm";

const VERSION_FILE = "distVersion.json";

/** Files that main.js carries, because Obsidian installs nothing else. */
export interface PackedFiles {
    /** Changes with the content. */
    version: string;
    /** Zip archive as base64. */
    zip: string;
}

/**
 * Write the libraries, components and themes next to main.js, once per
 * version. The browser and the command line read them from there.
 */
export async function unpackFiles(
    folder: string,
    { version, zip }: PackedFiles,
): Promise<boolean> {
    if (installedVersion(folder) === version) return false;
    const archive = await new JSZip().loadAsync(zip, { base64: true });
    const files = await Promise.all(
        Object.values(archive.files)
            .filter(({ dir }) => !dir)
            .map(async (file) => ({
                name: file.name,
                content: await file.async("uint8array"),
            })),
    );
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

function installedVersion(folder: string): string | null {
    const file = path.join(folder, VERSION_FILE);
    if (!existsSync(file)) return null;
    try {
        return (JSON.parse(readFileSync(file, "utf-8")) as PackedFiles).version;
    } catch {
        return null;
    }
}
